"""QuizDex — how hard each subject should be for each player.

A level is roughly an age: level 5 is made for a five-year-old, level 10 for a
ten-year-old. A player's level in a subject is their age, moved up or down by
however many steps they chose for that subject (their "boost"). Nothing is made
harder than the player's age unless the player asks for it, and they can always ask.

A step can also be kept for one game alone (under "g:<game>"): the same child may be
ahead at sums and still be learning letter sounds. The page adds a game's own steps
to its subject's level.

Kept apart from the web routes so the rules can be read and tested on their own.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

SUBJECTS = ("letters", "numbers", "science", "world", "sky")
LEVEL_MIN, LEVEL_MAX = 3, 14
BOOST_MIN, BOOST_MAX = -11, 11       # enough to reach any level from any age
GAME_KEY = "g:"                       # a step kept for one game: "g:math"
DEFAULT_LEVEL = 8                 # a player who has not said how old they are
AGE_MIN, AGE_MAX = 1, 110

# The colours a player can pick to be, across the spectrum. What each looks like is the page's
# business (static/js/quizdex.js); here is only which there are.
COLORS = ("red", "orange", "yellow", "lime", "green", "teal", "blue", "indigo", "purple", "pink")

# What a player can be marked on, one thing at a time (a letter, a sum, a question).
SKILLS = ("sounds", "letters", "count", "trace", "add", "sub", "mul", "div", "science", "words",
          "color", "genes", "nature", "rocks", "calm")
MARKS_AT_ONCE = 60
ITEM_LENGTH = 24


def level_for(age: Optional[int], boost: int = 0) -> int:
    """The level a player of this age plays a subject at, with the steps they chose.

    The age is brought onto the scale first, so that one step down from a grown-up's
    level is one level down, not thirty-odd steps away."""
    base = DEFAULT_LEVEL if age is None else max(LEVEL_MIN, min(LEVEL_MAX, int(age)))
    return max(LEVEL_MIN, min(LEVEL_MAX, base + int(boost or 0)))


def levels(age: Optional[int], boosts: Optional[Dict[str, int]]) -> Dict[str, int]:
    """A player's level in every subject."""
    boosts = boosts or {}
    return {subject: level_for(age, boosts.get(subject, 0)) for subject in SUBJECTS}


def clean_age(value: Any) -> Tuple[bool, Optional[int]]:
    """(usable, age). Nothing, or an empty answer, means "forget my age" and is usable."""
    if value is None or value == "":
        return True, None
    if isinstance(value, bool):
        return False, None
    try:
        age = int(value)
    except (TypeError, ValueError):
        return False, None
    if isinstance(value, float) and value != age:
        return False, None
    return (AGE_MIN <= age <= AGE_MAX), (age if AGE_MIN <= age <= AGE_MAX else None)


def clean_boost(value: Any) -> Optional[int]:
    """The chosen steps, kept inside what the games can do; None when it is not a number."""
    if isinstance(value, bool):
        return None
    try:
        boost = int(value)
    except (TypeError, ValueError):
        return None
    return max(BOOST_MIN, min(BOOST_MAX, boost))


def boost_key(subject: Any, game: Any, games: Any) -> Optional[str]:
    """Where a chosen step is kept: under its subject, or under "g:<game>" for one game."""
    if isinstance(subject, str) and subject in SUBJECTS:
        return subject
    if isinstance(game, str) and game in games:
        return GAME_KEY + game
    return None


def clean_marks(marks: Any) -> List[Tuple[str, bool]]:
    """What may be kept of a list of marks: [thing, right-or-wrong] pairs, short and few."""
    kept: List[Tuple[str, bool]] = []
    if not isinstance(marks, list):
        return kept
    for mark in marks[:MARKS_AT_ONCE]:
        if not isinstance(mark, (list, tuple)) or len(mark) != 2:
            continue
        item, right = mark
        if not isinstance(item, str) or not isinstance(right, bool):
            continue
        item = "".join(ch for ch in item if ch.isprintable()).strip()[:ITEM_LENGTH]
        if item:
            kept.append((item, right))
    return kept


def clean_color(value: Any) -> Tuple[bool, str]:
    """(usable, colour). Nothing, or an empty answer, means "the colour I had before I chose" and is usable."""
    if value is None or value == "":
        return True, ""
    return (True, value) if isinstance(value, str) and value in COLORS else (False, "")


def with_levels(profile: Dict[str, Any]) -> Dict[str, Any]:
    """A player's card with the level worked out for every subject."""
    card = dict(profile)
    card["levels"] = levels(card.get("age"), card.get("boosts"))
    return card
