"""Cryptid Quest's rocket (static/js/questrocket.js): build a rocket at the desert launch pad and fly it to the Moon.
What is looked at here is the little world it flies in (tests/questrocket_harness.js flies rockets without a page):
that the rocket Show me builds always gets there (and lands, where the player lands it), that the challenge asks
something at every level (no fins never gets there, too heavy never leaves the pad, too few days of supplies turns
for home), that what it teaches is true of real rockets, that the flight reports say the right thing, and that
everything said is a sentence a small child may hear, short enough for the recorded voice."""
import json
import os
import re
import shutil
import subprocess
import sys
from collections import Counter
from pathlib import Path

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import cryptid as C  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")
LEVELS = range(3, 15)
# what the recorded voice is given: plain words and plain punctuation, a capital first, a stop last
A_LINE = re.compile(r"^[A-Z][A-Za-z0-9 ,.'!?:\-]*[.!?]$")


@pytest.fixture(scope="module")
def made():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "questrocket_harness.js")], capture_output=True, text=True, timeout=300)
    assert done.returncode == 0, done.stderr[-3000:]
    return json.loads(done.stdout)


def _level(made, level):
    return next(x for x in made["levels"] if x["level"] == level)


def test_the_rocket_is_there(made):
    assert made["errors"] == []
    assert "rocket" in made["minis"]


@pytest.mark.parametrize("level", LEVELS)
def test_show_mes_rocket_gets_to_the_moon_at_every_level(made, level):
    lv = _level(made, level)
    assert lv["shown"]["out"] == "moon", lv["shown"]
    assert lv["shown"]["touch"] <= 2.5                       # a gentle landing
    assert not lv["coins"] or lv["shown"]["cost"] <= lv["coins"], lv["shown"]      # the coins there are always buy it
    assert 20 <= lv["shown"]["time"] <= 90                   # the world's own seconds; the picture speeds up the long coast


@pytest.mark.parametrize("level", LEVELS)
def test_where_the_player_lands_it_a_burn_is_needed_and_enough(made, level):
    lv = _level(made, level)
    if lv["land"]:
        assert lv["noBurn"] == "bump", lv                    # falling to the Moon with no burn: too fast
        assert lv["hands"]["out"] == "moon", lv["hands"]     # a person holding the button while it is too fast lands it
        assert lv["hands"]["fuelLeft"] > 0                   # and Show me's rocket has fuel to spare for it
    else:
        assert lv["noBurn"] == "moon"                        # the capsule's landing puffers set it down by themselves


@pytest.mark.parametrize("level", LEVELS)
def test_no_fins_never_gets_there(made, level):
    finless = _level(made, level)["finless"]
    assert set(finless) <= {"loop", "fizzle"}, finless      # it loops the loop (or is too heavy to leave the pad)
    assert finless.get("loop", 0) > 0


@pytest.mark.parametrize("level", LEVELS)
def test_too_heavy_never_leaves_the_pad(made, level):
    assert set(_level(made, level)["heavy"]) <= {"fizzle"}


@pytest.mark.parametrize("level", LEVELS)
def test_too_few_days_of_supplies_turns_for_home_at_the_end_of_the_last_day(made, level):
    for s in _level(made, level)["short"]:
        assert s["out"] == "supplies", s
        assert s["lack"] == "water"
        assert abs(s["best"] - 400 * s["days"] / 3) < 2, s     # a day is a third of the way
        assert s["heat"] > 12, s                               # back from space, its heat shield glows


def test_the_youngest_fly_anything_sensible(made):
    for level in (3, 4):
        lv = _level(made, level)
        assert lv["band"] == "tiny" and lv["dashes"] and lv["lunch"] and not lv["gauges"]
        assert set(lv["sensible"]) == {"moon"}                # an engine, fuel, fins and three lunch boxes: to the Moon, nose or not
        assert lv["helpAfter"] == 2


def test_older_players_have_to_think(made):
    for level in range(5, 15):
        lv = _level(made, level)
        assert lv["outs"].get("moon", 0) > 0 and lv["outs"].get("fizzle", 0) > 0 and lv["outs"].get("short", 0) > 0, lv["outs"]
        assert lv["working"] >= 3, lv                          # more than one way to do it
    for level in range(8, 15):
        lv = _level(made, level)
        assert lv["biggestCost"] > lv["coins"], lv             # the coins rule out the biggest rocket there is
    assert _level(made, 11)["outs"].get("bump", 0) > 0          # the oldest: some rockets get there with no fuel left to land


def test_the_level_sets_the_challenge(made):
    bands = [_level(made, level)["band"] for level in LEVELS]
    assert bands == ["tiny"] * 2 + ["pick"] * 3 + ["coins"] * 3 + ["land"] * 4
    assert not _level(made, 7)["coins"] and _level(made, 8)["coins"]
    assert not _level(made, 10)["land"] and _level(made, 11)["land"] and _level(made, 11)["numbers"]
    assert _level(made, 7)["engines"] == 1 and _level(made, 8)["engines"] == 2


def test_the_nose_cone_matters(made):
    assert len(made["noseDecides"]) >= 3                      # some rockets get there only with a pointy nose


def test_the_advice_after_falling_short_names_what_fixes_it(made):
    assert {"nose", "fuel"} <= set(made["advice"]), made["advice"]
    assert set(made["advice"]) <= {"nose", "fuel", "engine", "more"}


def test_what_the_world_teaches_is_true(made):
    w = made["world"]
    assert w["moonSixth"]                                      # the Moon pulls a sixth as hard as the Earth
    assert 0.85 < w["tip"] < 0.95 and w["pullAtTip"] < 1e-6    # the Moon's pull wins only close to the Moon
    assert w["weakens"] and w["moonWins"]                      # the Earth's pull weakens with distance
    assert w["thin"][0] == 1 and w["thin"][1] < 0.01           # the air thins away as it rises
    assert w["trip"] == 3                                      # about three days to the Moon
    assert made["supplyWeight"] > 0 and made["supplyCost"] == 9 and made["days"] == [0, 3]   # every supply weighs, and costs


def test_nothing_flies_without_an_engine_fuel_and_supplies(made):
    assert made["before"] == {"noengine": "noengine", "nofuel": "nofuel", "nosupplies": "nosupplies"}


def test_a_rocket_flies_the_same_way_every_time(made):
    assert made["same"] is True


def test_rocket_scores(made):
    s = made["scores"]
    assert s["first"] == 100 and s["first"] > s["second"] > s["third"] > s["many"] > s["shown"] > 0


def test_a_deck_says_everything_and_never_twice_running(made):
    assert made["deck"] == {"all": True, "repeats": False}


@pytest.mark.parametrize("level", LEVELS)
def test_every_flight_report_is_among_the_lines_said_ahead(made, level):
    assert _level(made, level)["linesHaveReports"]


def _all_lines(made):
    return {line for lines in made["lines"].values() for line in lines}


def test_every_line_is_a_sentence_for_the_voice(made):
    lines = _all_lines(made)
    assert len(lines) > 60
    for line in lines:
        assert len(line) <= 220, line
        assert A_LINE.match(line), line


def test_every_line_is_for_small_children(made):
    for line in _all_lines(made):
        assert not C._blocked(line), line


def test_it_never_says_a_rocket_pushes_on_the_air(made):
    for line in _all_lines(made):
        low = line.lower()
        assert not re.search(r"push(es|ing)? (against|on|off) the air", low), line


def test_each_idea_is_taught_in_a_short_sentence_for_the_youngest(made):
    assert {"push", "weight", "coast", "energy", "heat", "air", "fins", "supplies", "oxygen"} <= set(made["ideas"])
    for idea, (small, more) in made["ideas"].items():
        assert len(small) <= 130, (idea, small)
        assert len(more) <= 220, (idea, more)


def test_the_professor_does_not_say_the_same_praise_word_over_and_over(made):
    words = Counter(w for line in _all_lines(made) for w in re.findall(r"[a-z]+", line.lower()))
    assert words["splendid"] <= 1
    for level, said in made["lines"].items():
        assert len(said) == len(set(said)), level              # nothing in a level's lines twice


def test_the_rocket_uses_only_emoji_the_tablet_is_known_to_have():
    code = (ROOT / "static" / "js" / "questrocket.js").read_text()
    newer = {ch for ch in code if 0x1FA70 <= ord(ch) <= 0x1FAFF}
    assert newer <= {"\U0001FA99"}, sorted(newer)              # the coin: Bridge Builder's purse already wears it on the wall


def test_the_moons_friends_are_not_the_old_cast():
    code = (ROOT / "static" / "js" / "questrocket.js").read_text()
    assert "moonrabbit" not in code.lower() and "moon rabbit" not in code.lower()
