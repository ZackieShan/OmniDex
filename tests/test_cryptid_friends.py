"""The professor's friends (static/js/cryptidfriends.js): real cryptids that, once in a while, walk
into one of his photographs in Cryptid Corner, and whom he knows personally. What he says about them
is for small children, so every line is looked at here the way his stories are (cryptid._blocked),
and every drawing is run on a pretend canvas, in both its looks, at many moments."""
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import cryptid as C  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")
FIELDS = {"id", "name", "short", "where", "first", "habitats", "size", "moves", "gasp", "relation", "history", "fact",
          "cameo", "again"}
SAID = ("gasp", "relation", "fact", "cameo", "again")           # the lines he says, with the history's
MOVES = {"walk", "swim", "fly", "hover", "hop", "roll", "drop"}
# what the recorded voice is given: plain words and plain punctuation, a capital first, a stop last
A_LINE = re.compile(r"^[A-Z][A-Za-z0-9 ,.'!?:\-]*[.!?]$")


@pytest.fixture(scope="module")
def friends():
    if not NODE:
        pytest.skip("node is not installed")
    places = [p["key"] for p in C.PLACES]
    done = subprocess.run([NODE, str(ROOT / "tests" / "friends_harness.js"), json.dumps(places)],
                          capture_output=True, text=True, timeout=120)
    assert done.returncode == 0, done.stderr[-3000:]
    return json.loads(done.stdout)


def said(friend):
    return [friend[k] for k in SAID] + list(friend["history"])


def core(short):
    return re.sub(r"^the\s+", "", short, flags=re.IGNORECASE).lower()


def test_every_friend_is_whole(friends):
    every = friends["list"]
    assert 20 <= len(every) <= 40
    ids = [f["id"] for f in every]
    assert len(set(ids)) == len(ids) and friends["ids"] == ids
    for f in every:
        assert set(f) == FIELDS, (f["id"], set(f) ^ FIELDS)
        assert re.fullmatch(r"[a-z]+", f["id"]), f["id"]
        for key in ("name", "short", "where", "first"):
            assert isinstance(f[key], str) and f[key].strip() == f[key] and f[key], (f["id"], key)
        assert 3 <= len(f["history"]) <= 4, f["id"]
        assert isinstance(f["size"], (int, float)) and 0.1 <= f["size"] <= 2.5, f["id"]
        assert f["moves"] in MOVES, f["id"]


def test_every_line_is_for_small_children(friends):
    for f in friends["list"]:
        for line in said(f) + [f["name"], f["short"], f["where"], f["first"]]:
            assert not C._blocked(line), (f["id"], line)          # the same look his stories get
        for line in said(f):
            assert A_LINE.match(line), (f["id"], line)
            assert len(line) <= C.SENTENCE_MOST, (f["id"], len(line), line)
            assert "splendid" not in line.lower(), (f["id"], line)  # he says that word quite enough already
        # who it is, when he says who it is, and when it walks into a child's story
        for key in ("relation", "cameo", "again"):
            assert core(f["short"]) in f[key].lower(), (f["id"], key)
        assert f["cameo"].startswith("Just then, "), f["id"]


def test_his_lines_for_a_meeting_come_in_order(friends):
    for f in friends["list"]:
        says = friends["says"][f["id"]]
        assert says["first"] == [f["gasp"], f["relation"]] + f["history"] + [f["fact"]]
        assert says["again"] == [f["gasp"], f["again"], f["fact"]]
        assert set(friends["lines"][f["id"]]) == set(said(f))          # everything he can say, to be made ahead


def test_where_they_turn_up(friends):
    places = {p["key"] for p in C.PLACES}
    for f in friends["list"]:
        assert f["habitats"] and set(f["habitats"]) <= places, (f["id"], set(f["habitats"]) - places)
        assert len(set(f["habitats"])) == len(f["habitats"]), f["id"]
    for place in places:                                          # somebody may turn up wherever a discovery is made
        living = {f["id"] for f in friends["list"] if place in f["habitats"]}
        assert len(living) >= 3, (place, living)
        picks = friends["picks"][place]
        assert set(picks["found"]) == living, (place, set(picks["found"]) ^ living)        # each of them, sooner or later
        assert picks["lastOne"] == picks["kept"]                  # the one not met yet comes first
        assert picks["metAll"] in living                          # every one met: an old friend comes back
    away = friends["picks"]["nowhere-at-all"]                     # a place none of them lives: those who visit backyards
    assert set(away["found"]) == {f["id"] for f in friends["list"] if "backyard" in f["habitats"]}
    assert friends["pickWithoutRoll"] in {f["id"] for f in friends["list"] if "forest" in f["habitats"]}


def test_every_drawing_draws_in_both_looks_and_leaves_the_canvas_as_it_was(friends):
    assert friends["errors"] == []
    for f in friends["list"]:
        drawn = friends["drawn"][f["id"]]
        assert 0.3 <= friends["wide"][f["id"]] <= 1.6, f["id"]
        for look in ("silhouette", "portrait"):
            seen = drawn[look]
            assert seen["calls"] >= 8 and seen["bad"] == 0 and seen["unbalanced"] == 0, (f["id"], look, seen["calls"])
            for box in seen["boxes"]:
                assert box["h"] == 150 and box["y"] == 150 and abs(box["x"] + box["w"] / 2 - 200) < 1e-6, (f["id"], look, box)
                assert abs(box["w"] - 150 * friends["wide"][f["id"]]) < 1e-6
        assert drawn["card"]["bad"] == 0 and drawn["card"]["depth"] == 0 and drawn["card"]["calls"] >= 10, f["id"]
