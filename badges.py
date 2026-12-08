"""QuizDex badges: what each player has done in the games, as badges to collect.

Every badge is a counter about one player and how far it must go: games finished, stars won (a
score of 30 is one star, 60 two, 90 three, as the end of a game shows them), different games
tried, days played in a row, and a few that belong to one game (a bridge in the hall of fame, a
doodle kept, a case file filed). The counters are worked out here from what the app keeps
already (every game played, the hall of fame, the doodles and tunes kept, the weather guesses
won), afresh each time: a badge added later lights up for everything played before it.

Once earned a badge stays earned (the database stamps it, `game_badges`), whatever a counter
says later. The first time a player's badges are looked at, what they had done before is stamped
quietly: it is not news, so nothing announces it and the ticker under the games does not list it.
From then on a badge that a game earns is announced at the end of that game.

Nothing here is sent anywhere; the names are the household's own (SKYDEX_FAMILY).
"""

from __future__ import annotations

import time
from typing import Any, Dict, Iterable, List, Mapping, Optional, Sequence, Tuple

# The games' subjects, as the games' own shelf has them (static/js/quizdex.js and each game's
# register(); tests/test_quizdex.py holds the two the same).
SUBJECT_OF: Dict[str, str] = {
    "sounds": "letters", "letters": "letters", "trace": "letters", "words": "letters", "race": "letters",
    "cryptid": "letters", "morse": "letters",
    "count": "numbers", "next": "numbers", "math": "numbers", "dots": "numbers",
    "ttt": "numbers", "four": "numbers", "boxes": "numbers", "checkers": "numbers", "reversi": "numbers",
    "science": "science", "bridge": "science", "circuit": "science", "namethat": "science",
    "colorlab": "science", "mutants": "science", "fieldguide": "science", "calm": "world",
    "clouds": "science", "storm": "science", "years": "science",
    "what": "world", "match": "world", "flags": "world", "lang": "world", "mapm": "world", "tune": "world",
    "post": "world", "paint": "world", "bug": "world", "tunes": "world",
    "plane": "sky", "quiz": "sky",
}
SUBJECTS = ("letters", "numbers", "science", "world", "sky")
BOARD_GAMES = ("ttt", "four", "boxes", "checkers", "reversi")

GROUPS: Tuple[Tuple[str, str], ...] = (
    ("start", "Getting going"), ("stars", "Stars"), ("subjects", "Subjects"),
    ("days", "Day by day"), ("games", "Game by game"), ("cryptid", "Cryptid Corner"),
)

# (id, title, emoji, what to do, counter, how far, group)
BADGES: Tuple[Tuple[str, str, str, str, str, int, str], ...] = (
    ("first_game", "First Game", "🎮", "Finish a game.", "plays", 1, "start"),
    ("ten_games", "Ten Games", "🔟", "Finish ten games.", "plays", 10, "start"),
    ("fifty_games", "Fifty Games", "🎯", "Finish fifty games.", "plays", 50, "start"),
    ("hundred_club", "Hundred Club", "💯", "Finish a hundred games.", "plays", 100, "start"),
    ("explorer", "Explorer", "🧭", "Play five different games.", "games", 5, "start"),
    ("adventurer", "Adventurer", "🗺️", "Play fifteen different games.", "games", 15, "start"),
    ("try_everything", "Try Everything", "🎪", "Play twenty-five different games.", "games", 25, "start"),

    ("first_star", "First Star", "⭐", "Win a star.", "stars", 1, "stars"),
    ("three_stars", "Three Stars!", "🌟", "Get three stars in a game.", "three_star_games", 1, "stars"),
    ("star_collector", "Star Collector", "✨", "Win fifty stars.", "stars", 50, "stars"),
    ("superstar", "Superstar", "🌠", "Win two hundred stars.", "stars", 200, "stars"),
    ("perfect", "Perfect!", "🎉", "Score a hundred in a game.", "perfect_games", 1, "stars"),
    ("perfect_ten", "Perfect Ten", "🏆", "Score a hundred in ten games.", "perfect_games", 10, "stars"),
    ("never_give_up", "Never Give Up", "💪", "Get three stars in a game that once gave you none.", "comebacks", 1, "stars"),
    ("practice", "Practice Makes Perfect", "🔁", "Play one game ten times.", "most_one_game", 10, "stars"),

    ("word_wizard", "Word Wizard", "🧙", "Win fifteen stars in letters games.", "stars_letters", 15, "subjects"),
    ("number_ninja", "Number Ninja", "🥷", "Win fifteen stars in numbers games.", "stars_numbers", 15, "subjects"),
    ("super_scientist", "Super Scientist", "🔬", "Win fifteen stars in science games.", "stars_science", 15, "subjects"),
    ("globetrotter", "Globetrotter", "🌍", "Win fifteen stars in world games.", "stars_world", 15, "subjects"),
    ("sky_captain", "Sky Captain", "✈️", "Win fifteen stars in sky games.", "stars_sky", 15, "subjects"),
    ("all_rounder", "All-Rounder", "🎓", "Win a star in every subject.", "subjects_starred", len(SUBJECTS), "subjects"),

    ("three_days", "Three Days in a Row", "📅", "Play on three days in a row.", "best_streak", 3, "days"),
    ("whole_week", "A Whole Week", "🗓️", "Play on seven days in a row.", "best_streak", 7, "days"),
    ("busy_bee", "Busy Bee", "🐝", "Finish eight games in one day.", "best_day", 8, "days"),
    ("regular", "Regular", "🏡", "Play on twenty different days.", "days_played", 20, "days"),

    ("board_champ", "Board Champ", "♟️", "Win every round of a board game.", "board_wins", 1, "games"),
    ("first_bridge", "First Bridge", "🌉", "Get something across a bridge you built.", "bridges", 1, "games"),
    ("master_builder", "Master Builder", "🏗️", "Have bridges at eight places in the hall of fame.", "bridges", 8, "games"),
    ("artist", "Artist", "🎨", "Keep five doodles in the gallery.", "doodles", 5, "games"),
    ("composer", "Composer", "🎵", "Keep a tune you made.", "tunes", 1, "games"),
    ("weather_wizard", "Weather Wizard", "🌡️", "Win the weather guess.", "wx_wins", 1, "games"),
    ("bright_spark", "Bright Spark", "💡", "Do half of the tasks in Circuit Builder.", "circuit_best", 50, "games"),
    ("quiz_champion", "Quiz Champion", "🦕", "Get three stars in Name That!", "namethat_best", 90, "games"),
    ("steady_hand", "Steady Hand", "✏️", "Get three stars in Trace It.", "trace_best", 90, "games"),

    ("cryptid_hunter", "Cryptid Hunter", "👣", "File a case file in Cryptid Corner.", "cryptid_cases", 1, "cryptid"),
    ("case_closed", "Case Closed", "🗄️", "File ten case files.", "cryptid_cases", 10, "cryptid"),
    ("professors_friend", "Friend of the Professor", "🎩", "Meet one of the professor's real cryptid friends.", "cryptid_friends", 1, "cryptid"),
    ("old_friends", "Old Friends", "🤝", "Meet five of the professor's friends.", "cryptid_friends", 5, "cryptid"),
    ("cryptid_expert", "Cryptid Expert", "🔍", "Meet twelve of the professor's friends.", "cryptid_friends", 12, "cryptid"),
)
BY_ID: Dict[str, Tuple[str, str, str, str, str, int, str]] = {b[0]: b for b in BADGES}

# What the app keeps besides the games played, one count each (database.game_badge_rows):
# Cryptid Corner's two are read from its cabinet once there is one, and are 0 until then.
KEPT = ("doodles", "tunes", "bridges", "wx_wins", "cryptid_cases", "cryptid_friends")


def stars_of(score: float) -> int:
    """The stars a score is worth, as the end of a game shows them."""
    return 3 if score >= 90 else (2 if score >= 60 else (1 if score >= 30 else 0))


def _day(at: float) -> int:
    """The day a game was played on, by this machine's own clock, as a number that goes up by one a day."""
    t = time.localtime(at)
    return int(time.mktime((t.tm_year, t.tm_mon, t.tm_mday, 12, 0, 0, 0, 0, -1)) // 86400)


def count(plays: Iterable[Sequence[Any]], kept: Optional[Mapping[str, Any]] = None) -> Dict[str, int]:
    """The counters of one player. `plays`: (game, score, played_at) for every game they finished,
    in the order played; `kept`: the counts in KEPT (any missing is 0)."""
    stats: Dict[str, int] = {k: int((kept or {}).get(k) or 0) for k in KEPT}
    games: Dict[str, int] = {}
    per_subject = {s: 0 for s in SUBJECTS}
    days: Dict[int, int] = {}
    lowest: Dict[str, float] = {}               # each game's lowest score so far
    came_back = set()
    best: Dict[str, float] = {}
    stars = three = perfect = board = 0
    for game, score, at in plays:
        game, score = str(game), float(score)
        won = stars_of(score)
        stars += won
        three += score >= 90
        perfect += score >= 99.5
        board += game in BOARD_GAMES and score >= 99.5
        games[game] = games.get(game, 0) + 1
        if game in SUBJECT_OF:
            per_subject[SUBJECT_OF[game]] += won
        if score >= 90 and lowest.get(game, 100.0) < 30:
            came_back.add(game)
        lowest[game] = min(lowest.get(game, 100.0), score)
        best[game] = max(best.get(game, 0.0), score)
        day = _day(float(at))
        days[day] = days.get(day, 0) + 1
    streak = longest = 0
    last = None
    for day in sorted(days):
        streak = streak + 1 if last is not None and day == last + 1 else 1
        longest = max(longest, streak)
        last = day
    stats.update({
        "plays": sum(games.values()), "games": len(games), "stars": stars, "three_star_games": three,
        "perfect_games": perfect, "comebacks": len(came_back), "most_one_game": max(games.values(), default=0),
        "subjects_starred": sum(1 for s in SUBJECTS if per_subject[s] > 0),
        "best_streak": longest, "best_day": max(days.values(), default=0), "days_played": len(days),
        "board_wins": board, "circuit_best": int(best.get("circuit", 0)), "namethat_best": int(best.get("namethat", 0)),
        "trace_best": int(best.get("trace", 0)),
    })
    stats.update({"stars_" + s: per_subject[s] for s in SUBJECTS})
    return stats


def one(badge_id: str) -> Optional[Dict[str, Any]]:
    """A badge's own words: {id, title, emoji, what, group}."""
    b = BY_ID.get(badge_id)
    return None if b is None else {"id": b[0], "title": b[1], "emoji": b[2], "what": b[3], "group": b[6]}


def compute(stats: Mapping[str, Any], earned: Optional[Mapping[str, Any]] = None) -> List[Dict[str, Any]]:
    """Every badge, in its order, with how far along it is. `earned`: id -> when it was stamped
    (None where that is not known): those are earned whatever the counter says now."""
    earned = earned or {}
    out = []
    for bid, title, emoji, what, key, need, group in BADGES:
        have = int(stats.get(key, 0) or 0)
        got = have >= need or bid in earned
        at = earned.get(bid)
        out.append({"id": bid, "title": title, "emoji": emoji, "what": what, "group": group, "need": need,
                    "have": need if got else max(0, min(have, need)), "earned": got,
                    "at": (at.get("at") if isinstance(at, Mapping) else at) if got else None})
    return out


def unlocked(stats: Mapping[str, Any]) -> List[str]:
    """The ids of the badges these counters earn."""
    return [b["id"] for b in compute(stats) if b["earned"]]
