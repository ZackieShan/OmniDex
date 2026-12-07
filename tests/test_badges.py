"""QuizDex badges and the ticker under the games: what earns a badge, that an earned badge stays
earned, that what was played before badges were kept is not announced, and what the ticker is
told. The players and their games here are made up."""
import asyncio
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import api  # noqa: E402
import badges as B  # noqa: E402
from database import Database  # noqa: E402


class Sent:
    def __init__(self, body):
        self.body_ = body

    async def json(self):
        return self.body_


def routes(tmp_path, monkeypatch, family=("Kid 1", "Kid 2", "Kid 3")):
    db = Database(str(tmp_path / "skydex.db"))
    monkeypatch.setattr(api, "_db", db)
    monkeypatch.setattr(api, "FAMILY", list(family))
    return db


def day(n, hour=10):
    """A made-up day by this machine's own clock: day 0 is the first of March, 2027."""
    return time.mktime((2027, 3, 1 + n, hour, 0, 0, 0, 0, -1))


def score(name, game, value):
    return asyncio.run(api.api_game_score(Sent({"name": name, "game": game, "score": value})))


# ---- the counters ---------------------------------------------------------------------

def test_stars_are_counted_as_the_end_of_a_game_shows_them():
    assert [B.stars_of(s) for s in (0, 29, 30, 59, 60, 89, 90, 100)] == [0, 0, 1, 1, 2, 2, 3, 3]
    got = B.count([("math", 95, day(0)), ("sounds", 64, day(0, 11)), ("flags", 31, day(0, 12)), ("flags", 10, day(0, 13)),
                   ("checkers", 100, day(0, 14)), ("bridge", 100, day(0, 15))])
    assert got["plays"] == 6 and got["games"] == 5 and got["stars"] == 3 + 2 + 1 + 0 + 3 + 3
    assert got["three_star_games"] == 3 and got["perfect_games"] == 2
    assert got["board_wins"] == 1                                 # a hundred in a board game is every round won; a bridge is not a board game
    assert (got["stars_numbers"], got["stars_letters"], got["stars_world"], got["stars_science"], got["stars_sky"]) == (6, 2, 1, 3, 0)
    assert got["subjects_starred"] == 4 and got["most_one_game"] == 2


def test_never_give_up_is_three_stars_after_none_in_the_same_game():
    assert B.count([("math", 10, day(0)), ("math", 95, day(1))])["comebacks"] == 1
    assert B.count([("math", 95, day(0)), ("math", 10, day(1))])["comebacks"] == 0      # the other way round is not one
    assert B.count([("math", 10, day(0)), ("words", 95, day(1))])["comebacks"] == 0     # nor in another game
    assert B.count([("math", 45, day(0)), ("math", 95, day(1))])["comebacks"] == 0      # a star was won the first time


def test_days_in_a_row_are_days_by_this_machines_clock():
    plays = [("math", 50, day(n)) for n in (0, 1, 2, 4, 5, 6, 7, 8, 9, 10)] + [("words", 50, day(10, h)) for h in (8, 9, 12, 13, 18, 20)]
    got = B.count(plays)
    assert got["best_streak"] == 7 and got["days_played"] == 10 and got["best_day"] == 7
    assert B.count([("math", 50, day(0, 23)), ("math", 50, day(1, 1))])["best_streak"] == 2         # late, then early: two days
    assert B.count([])["best_streak"] == 0 and B.count([])["best_day"] == 0


def test_what_is_kept_besides_the_games_is_passed_through_and_cryptid_corner_is_nothing_yet():
    got = B.count([], {"doodles": 6, "tunes": 1, "bridges": 3, "wx_wins": 2})
    assert (got["doodles"], got["tunes"], got["bridges"], got["wx_wins"]) == (6, 1, 3, 2)
    assert got["cryptid_cases"] == 0 and got["cryptid_friends"] == 0
    got = B.count([("circuit", 40, day(0)), ("circuit", 55, day(1)), ("namethat", 91, day(1)), ("trace", 89, day(2))])
    assert (got["circuit_best"], got["namethat_best"], got["trace_best"]) == (55, 91, 89)


def test_every_badge_reads_a_counter_there_is_and_has_its_words():
    counters = set(B.count([], {}))
    assert {b[4] for b in B.BADGES} <= counters                  # no badge waits on a counter nobody counts
    ids = [b[0] for b in B.BADGES]
    assert len(ids) == len(set(ids)) and 30 <= len(ids) <= 40
    assert len({b[2] for b in B.BADGES}) == len(ids)             # each its own picture
    groups = [g for g, _ in B.GROUPS]
    for bid, title, emoji, what, key, need, group in B.BADGES:
        assert group in groups and need >= 1 and not bid.startswith("_"), bid
        assert title and len(title) <= 24 and what.endswith((".", "!")) and len(what) <= 60, bid
    assert sorted(B.SUBJECT_OF.values()) and set(B.SUBJECT_OF.values()) == set(B.SUBJECTS)
    assert set(B.SUBJECT_OF) == api.GAMES - {"ispy"}             # every game that keeps a score has its subject
    assert set(B.BOARD_GAMES) <= set(B.SUBJECT_OF)


def test_a_badge_once_earned_stays_earned():
    nothing = B.compute(B.count([]))
    assert not any(b["earned"] for b in nothing) and all(b["have"] == 0 for b in nothing)
    kept = B.compute(B.count([]), {"first_game": {"at": 123.0}})
    first = next(b for b in kept if b["id"] == "first_game")
    assert first["earned"] and first["at"] == 123.0 and first["have"] == first["need"]
    half = next(b for b in B.compute(B.count([("math", 50, day(n)) for n in range(5)])) if b["id"] == "ten_games")
    assert not half["earned"] and (half["have"], half["need"]) == (5, 10)
    assert B.unlocked(B.count([("math", 50, day(0))])) == ["first_game", "first_star"]
    assert B.one("nothing such") is None and B.one("three_stars")["emoji"] == "🌟"


# ---- kept in the database, and said at the end of a game ---------------------------------

def test_a_badge_is_stamped_once(tmp_path):
    db = Database(str(tmp_path / "skydex.db"))
    assert db.stamp_game_badges("Kid 1", ["first_game", "first_star"]) == ["first_game", "first_star"]
    assert db.stamp_game_badges("Kid 1", ["first_game", "explorer"]) == ["explorer"]
    assert db.stamp_game_badges("Kid 2", ["first_game"]) == ["first_game"]          # one player's badge is not another's
    earned = db.game_badges_earned("Kid 1")
    assert set(earned) == {"first_game", "first_star", "explorer"} and not earned["explorer"]["quiet"]


def test_the_end_of_a_game_hears_what_it_earned(tmp_path, monkeypatch):
    routes(tmp_path, monkeypatch)
    said = score("Kid 1", "math", 95)
    assert said["ok"] and said["personal_best"] is True
    assert [b["id"] for b in said["badges"]] == ["first_game", "first_star", "three_stars"]
    assert set(said["badges"][0]) == {"id", "title", "emoji", "what", "group"}
    assert score("Kid 1", "math", 40)["badges"] == []                                # nothing new
    assert [b["id"] for b in score("Kid 1", "words", 100)["badges"]] == ["perfect"]
    assert score("Stranger", "math", 95) == {"error": "bad request"}


def test_what_was_played_before_badges_were_kept_is_not_news(tmp_path, monkeypatch):
    db = routes(tmp_path, monkeypatch)
    for n in range(9):                                                               # nine games, played before there were badges
        db.log_game_score("Kid 2", "math", 50)
    said = score("Kid 2", "math", 50)                                                 # the tenth
    assert [b["id"] for b in said["badges"]] == ["ten_games", "practice"]             # first game, first star, busy bee: done already
    earned = db.game_badges_earned("Kid 2")
    assert earned["first_game"]["quiet"] and not earned["ten_games"]["quiet"]
    page = api.api_game_badges("Kid 2")
    first = next(b for b in page["badges"] if b["id"] == "first_game")
    assert first["earned"] and page["earned"] == sum(1 for b in page["badges"] if b["earned"]) and page["total"] == len(B.BADGES)
    assert [g[0] for g in page["groups"]] == [g for g, _ in B.GROUPS] and "_before" not in {b["id"] for b in page["badges"]}
    assert api.api_game_badges("Stranger") == {"error": "unknown name"}


def test_a_badge_never_costs_a_score(tmp_path, monkeypatch):
    db = routes(tmp_path, monkeypatch)

    def broken(*args, **kwargs):
        raise RuntimeError("made up")
    monkeypatch.setattr(B, "count", broken)
    said = score("Kid 1", "math", 80)
    assert said["ok"] and said["badges"] == []
    assert db.get_profiles(["Kid 1"])[0]["best"] == {"math": 80.0}


def test_a_badge_earned_away_from_the_games_is_said_at_the_next_game(tmp_path, monkeypatch):
    db = routes(tmp_path, monkeypatch)
    score("Kid 1", "bug", 40)
    for n in range(5):
        db.doodle_keep("Kid 1", {"thing": "cat", "picture": "🐱", "move": "hop", "says": "Hello.", "shape": "round",
                                 "score": 7, "verdict": "good", "drawing": {"lines": []}})
    assert "artist" in [b["id"] for b in score("Kid 1", "bug", 40)["badges"]]


# ---- the ticker ------------------------------------------------------------------------

def test_the_ticker_is_told_the_best_in_each_game_this_weeks_bests_and_badges(tmp_path, monkeypatch):
    db = routes(tmp_path, monkeypatch, family=("Kid 1", "Kid 2"))
    score("Kid 1", "math", 70)
    score("Kid 2", "math", 70)                                                        # as good, but later: Kid 1 holds it
    score("Kid 2", "words", 60)
    score("Kid 2", "words", 85)                                                       # a new best of Kid 2's own
    db.log_game_score("Stranger", "math", 100)                                        # not one of the household
    top = api.api_game_top()
    best = {b["game"]: (b["name"], b["score"]) for b in top["best"]}
    assert best == {"math": ("Kid 1", 70.0), "words": ("Kid 2", 85.0)}
    assert [(b["name"], b["game"], b["score"], b["was"]) for b in top["bests"]] == [("Kid 2", "words", 85.0, 60.0)]
    news = [(b["name"], b["id"]) for b in top["badges"]]
    assert ("Kid 1", "first_game") in news and ("Kid 2", "first_star") in news and all(n in ("Kid 1", "Kid 2") for n, _ in news)
    assert all({"title", "emoji", "what", "at"} <= set(b) for b in top["badges"])


def test_quiet_badges_and_old_news_are_not_on_the_ticker(tmp_path, monkeypatch):
    db = routes(tmp_path, monkeypatch)
    db.log_game_score("Kid 1", "math", 95)                                            # before badges were kept
    api.api_game_badges("Kid 1")                                                      # looked at: stamped quietly
    assert api.api_game_top()["badges"] == []
    db.stamp_game_badges("Kid 1", ["explorer"])
    with db._transaction() as conn:                                                   # earned three weeks ago
        conn.execute("UPDATE game_badges SET at = ? WHERE id = 'explorer'", (time.time() - 21 * 86400,))
    assert api.api_game_top()["badges"] == []
