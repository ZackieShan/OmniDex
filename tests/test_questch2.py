"""Cryptid Quest, Chapter 2: the lights over the mountains, with its circuits, its second stages and its three crimes.

What it always had is kept (every stage one, its steps and its friend, and where a save of the live chapter goes
next); the saucer's radio, the Greys' beacon and the landing on the Moon each open a second stage (the Mongolian
Death Worm in the dunes, the Mantis beings on the mountain, a Reptilian in disguise and the rocket's ignition on
the Moon); every line is said many ways and fits the voice; every decision changes something later; and each of
its crimes makes a sound case at every level, whoever did it."""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import cryptid as C  # noqa: E402

NODE = shutil.which("node")
A_LINE = re.compile(r"^[A-Z0-9][A-Za-z0-9 ,.'!?:\-]*[.!?]$")
MOST = 160


@pytest.fixture(scope="module")
def ch():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "questch2_harness.js")], capture_output=True, text=True, timeout=180)
    assert done.returncode == 0, done.stderr[-1500:]
    got = json.loads(done.stdout)
    assert got["errors"] == [], got["errors"][:5]
    return got


def test_the_first_stages_are_as_they_were_with_the_saucer_s_radio_added(ch):
    sites = ch["shape"]["sites"]
    assert ch["shape"]["order"] == ["desert", "mountain", "moon"]
    s1 = {site: sites[site][0] for site in sites}
    assert s1["desert"]["steps"] == ["read", "rescue", "radio"] and s1["desert"]["meet"] and s1["desert"]["needs"] == []
    assert s1["mountain"]["steps"] == ["stars", "circuit"] and s1["mountain"]["meet"] and s1["mountain"]["needs"] == ["desert.s1"]
    assert s1["moon"]["steps"] == ["countdown", "rocket", "planets"] and s1["moon"]["meet"] and s1["moon"]["needs"] == ["mountain.s1"]
    assert ch["keys"]["oldStep"] == "c2-desert-read" and ch["keys"]["radioStep"] == "c2-desert-radio"     # the keys the live chapter kept


def test_each_place_has_a_second_stage_that_its_first_opens(ch):
    sites = ch["shape"]["sites"]
    assert [st["id"] for st in sites["desert"]] == ["s1", "s2"] and sites["desert"][1]["needs"] == ["radio"]
    assert [st["id"] for st in sites["mountain"]] == ["s1", "s2"] and sites["mountain"][1]["needs"] == ["beaconlit"]
    assert [st["id"] for st in sites["moon"]] == ["s1", "s2"] and sites["moon"][1]["needs"] == ["landed"]
    assert "encounter" in sites["desert"][1]["kinds"] and "encounter" in sites["mountain"][1]["kinds"] and "encounter" in sites["moon"][1]["kinds"]
    assert "mini:circuit" in sites["moon"][1]["kinds"]                              # the ignition, for the trip home
    assert ch["keys"] == {"stage": "c2-moon-s2", "step": "c2-moon-s2-ignition", "oldStep": "c2-desert-read", "radioStep": "c2-desert-radio"}


def test_the_chapter_is_written_soundly(ch):
    assert ch["shape"]["problems"] == []


def test_the_electrical_game_is_played_four_times_on_four_boards(ch):
    boards = ch["shape"]["boards"]
    assert sorted(boards) == ["beacon", "ignition", "saucer", "worm"]
    assert set(boards) <= set(ch["shape"]["knownBoards"])


def test_a_save_of_the_live_chapter_goes_where_it_always_went(ch):
    s = ch["saves"]
    assert (s["liveStart"]["desert"], s["liveStart"]["mountain"], s["liveStart"]["moon"], s["liveStart"]["next"]) == ("open", "locked", "locked", "desert")
    assert s["liveDesertHalf"]["next"] == "desert" and s["liveDesertHalf"]["stage"]["desert"] == "s1"
    assert s["liveDesertMet"]["next"] == "mountain" and s["liveDesertMet"]["desert"] == "locked"      # (no radio mended in that save: no dunes)
    assert s["liveMountainHalf"]["next"] == "mountain"
    assert s["liveMoonHalf"]["next"] == "moon" and s["liveMoonHalf"]["stage"]["moon"] == "s1"
    assert s["liveAllMet"]["finale"] is True and s["liveAllMet"]["next"] == "treehouse"              # straight to the clubhouse, as before
    assert s["liveClosed"]["next"] is None


def test_a_new_agent_chooses_where_to_go_and_meets_the_clubhouse_only_after_every_stage_opened(ch):
    s = ch["saves"]
    assert s["radio"]["desert"] == "open" and s["radio"]["mountain"] == "open" and s["radio"]["stage"]["desert"] == "s2"   # the dunes or the mountain: you choose
    assert s["allOpened"]["finale"] is False and all(s["allOpened"][x] == "open" for x in ("desert", "mountain", "moon"))
    assert s["twoOfThree"]["finale"] is False and s["twoOfThree"]["next"] == "moon"
    assert s["allDone"]["finale"] is True and s["allDone"]["next"] == "treehouse"
    assert s["resume"] == "twin"                                                   # (after watching the Earth rise: the impostor, not the hurrying)


def test_every_line_is_said_many_ways_and_fits_the_voice(ch):
    ways = {}
    for where, line, n in ch["lines"]:
        ways[where] = n
        assert len(line) <= MOST, (where, len(line), line)
        assert A_LINE.match(line), (where, line)
        assert "{" not in line and "}" not in line, (where, line)
        assert not C._blocked(line), (where, line)
        assert "  " not in line and " ." not in line and ".." not in line, (where, line)
    assert len(ch["lines"]) > 900
    few = {w: n for w, n in ways.items() if n < 3}
    assert not few, few
    for key in ("mapNext.desert", "mapNext.mountain", "mapNext.moon", "mapNext.treehouse"):
        assert ways[key] >= 12, (key, ways[key])                                   # said every time the map opens


def test_robodad_s_lines_are_plain_because_his_card_shows_them_as_written(ch):
    for line in ch["robodad"]:
        assert "{" not in line and A_LINE.match(line) and len(line) <= MOST, line


def test_buttons_are_short_and_plain(ch):
    for where, label in ch["labels"]:
        words = label.replace("{friend}", "Mothman").replace("{item}", "star translator")
        assert words and len(words) <= 40 and words[0].isupper(), (where, label)
        assert "{" not in words and "|" not in words, (where, label)


def test_the_tease_is_for_dreams_not_a_hotel(ch):
    tease = ch["shape"]["tease"].lower()
    assert "dream" in tease and "hotel" not in tease


def test_every_place_has_three_decisions_and_each_changes_something_later(ch):
    by = {}
    for d in ch["decisions"]:
        by.setdefault(d["site"], []).append(d)
        assert d["used"] or d["gives"], d                                          # a line, a step, a stage, or a thing for the road
    assert {site: len(ds) for site, ds in by.items()} == {"desert": 3, "mountain": 3, "moon": 3}
    assert {d["id"] for d in ch["decisions"] if d["kind"] == "encounter"} == {"worm", "mantis", "twin"}


def test_the_grumpy_and_the_mischievous_are_real_folklore_and_every_way_is_one_a_child_can_take(ch):
    who = {c["who"]: c for c in ch["cast"]}
    assert set(who) == {"deathworm", "mantis", "reptilians"}
    for c in who.values():
        assert c["known"] and c["active"] and c["temper"] in ("grumpy", "mischief"), c
        assert any(w.startswith("learn:") for w in c["ways"]) and "kind" in c["ways"], c        # a challenge and a kind way, for everybody
        assert any(w.startswith("trait:") for w in c["ways"]), c                                   # and a friend's own gift
    assert "learn:circuit" in who["deathworm"]["ways"]                                            # its zap, wired to a lamp
    for c in who.values():
        for w in c["ways"]:
            if w.startswith("item:"):
                assert w[5:] in ch["items"], w


@pytest.mark.parametrize("crime", ["battery", "chart", "snacks"])
def test_each_crime_makes_a_sound_case_at_every_level_whoever_did_it(ch, crime):
    assert ch["shape"]["crimes"] == ["battery", "chart", "snacks"] and ch["shape"]["crime"] == "battery"
    got = ch["crimes"][crime]
    assert got["suspects"] == ["greys", "nordics", "raccoon", "robodad"]
    assert got["sources"] == ["scene", "littlemen", "greys", "nordics", "robodad"]
    assert got["made"] == 12 * 4 * 6 and got["valid"] == got["made"] and got["oneCulprit"] == got["made"] and got["crimeOk"] == got["made"]
    for line in got["lines"]:
        assert len(line) <= 220 and not C._blocked(line), (crime, line)


def test_the_three_crimes_are_three_different_mysteries(ch):
    titles = {c: ch["crimes"][c]["title"] for c in ("battery", "chart", "snacks")}
    assert len(set(titles.values())) == 3 and all(t.startswith("Who ") and t.endswith("?") for t in titles.values()), titles
