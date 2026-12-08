"""Cryptid Quest's building challenges (static/js/questbuild.js): a bridge for Bigfoot over the creek,
the fair's lights for Mothman, the Society's secret whistle. Each borrows a game's own engine, so
what is looked at here is what the challenge adds: that it can always be done (the Show me
bridge holds Bigfoot at every level, the fair's task is not done as it starts and its own answer
does it), that it asks something at every level (a road alone never holds Bigfoot), that playing
the whistle back is marked fairly and a stuck player is shown the pipe, and that everything the
professor says is a sentence a small child may hear, short enough for the recorded voice."""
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
    done = subprocess.run([NODE, str(ROOT / "tests" / "questbuild_harness.js")], capture_output=True, text=True, timeout=300)
    assert done.returncode == 0, done.stderr[-3000:]
    return json.loads(done.stdout)


def test_the_three_challenges_are_there(made):
    assert made["errors"] == []
    assert {"bridge", "circuit", "tune"} <= set(made["minis"])


def test_bigfoot_is_a_load_bridge_builder_never_sends(made):
    big = made["bigfoot"]
    assert big and big["weight"] > 0 and len(big["wheels"]) == 2
    assert made["bridgeInOrder"] is False                   # no place of Bridge Builder's has him cross


@pytest.mark.parametrize("level", LEVELS)
def test_show_mes_bridge_holds_bigfoot_at_every_level(made, level):
    b = next(x for x in made["bridge"] if x["level"] == level)
    assert b["shown"] == "crossed", b
    assert b["shownWorst"] < 0.8, b                         # with room to spare, not by a whisker
    assert b["shownPieces"] > 0 and b["idea"] >= 3
    assert b["shownCost"] <= b["coins"], b                  # the coins there are always buy it
    assert 3 <= b["time"] <= 12                             # long enough to watch, short enough to wait for


@pytest.mark.parametrize("level", LEVELS)
def test_a_road_alone_never_holds_him(made, level):
    b = next(x for x in made["bridge"] if x["level"] == level)
    assert b["roadPieces"] > 0
    assert b["road"] != "crossed", b                        # the challenge is to hold the road up
    assert b["half"] != "crossed", b                        # and a road must reach the far bank


def test_the_creek_gets_harder_with_the_level(made):
    by = {b["level"]: b for b in made["bridge"]}
    widths = [by[level]["width"] for level in LEVELS]
    assert widths == sorted(widths) and widths[0] < widths[-1]
    assert by[3]["dashes"] and by[4]["dashes"] and not by[5]["dashes"]          # the smallest trace the dashes
    assert not by[7]["purse"] and by[8]["purse"]                                  # coins count from level 8
    assert by[14]["coins"] < by[8]["coins"]
    assert by[3]["helpAfter"] == 2 and by[9]["helpAfter"] == 3                    # Show me comes sooner for the smallest


def test_bridge_scores(made):
    s = made["bridgeScores"]
    assert s["first"] == 100 and s["first"] > s["second"] > s["third"] > s["many"] > s["shown"] > 0


@pytest.mark.parametrize("level", LEVELS)
def test_the_fairs_task_can_always_be_done(made, level):
    c = next(x for x in made["circuit"] if x["level"] == level)
    assert c["before"] is False, c                          # not done as it starts
    assert c["after"] is True, c                            # its own answer (Show me's) does it
    assert c["clueAfter"] < c["wandAfter"] and c["clueMoves"] < c["wandMoves"]


def test_the_fairs_task_gets_harder_with_the_level(made):
    ids = [next(x for x in made["circuit"] if x["level"] == level)["id"] for level in LEVELS]
    assert ids[0] == "glow" and ids[-1] == "sneak"
    assert ids.index("switch") < ids.index("side") < ids.index("sneak")
    dashes = {x["level"]: x["dashes"] for x in made["circuit"]}
    assert dashes[3] and dashes[5] and not dashes[6]        # (Circuit Builder shows its idea from the start up to level 5 too)
    assert made["circuitScores"] == sorted(made["circuitScores"], reverse=True) and made["circuitScores"][0] == 100


def test_every_whistle_lies_on_its_pipes_and_is_marked_fairly(made):
    assert len(made["tune"]) == 12 * 25
    for t in made["tune"]:
        assert t["onPipes"], t
        assert t["clean"] == {"done": True, "misses": 0, "score": 100}, t
        assert t["slips"]["ok"] and t["slips"]["done"], t
        assert t["slips"]["lit"] == t["slips"]["needed"], t           # two wrong pipes: the right one lights
        assert t["slips"]["score"] == 40, t                           # every note found with help: still something
        assert t["once"]["misses"] == 1 and t["once"]["score"] == 88, t
        assert t["startAt"] == (1 if t["given"] else 0)
        heights = t["heights"]
        assert heights[0] == 100 and heights == sorted(heights, reverse=True) and heights[-1] >= 50


def test_the_whistle_gets_harder_with_the_level(made):
    by = {}
    for t in made["tune"]:
        by.setdefault(t["level"], t)
    counts = [by[level]["count"] for level in LEVELS]
    assert counts == sorted(counts) and counts[0] == 3 and counts[-1] >= 6
    assert by[3]["show"] == "stay" and by[14]["show"] == "ear" and by[14]["given"]
    assert all(by[level]["pipes"] <= 10 for level in LEVELS)          # ten pipes at most: each wide enough for a finger


def test_a_deck_says_everything_and_never_twice_running(made):
    assert made["deck"] == {"all": True, "repeats": False}


def _all_lines(made):
    return [line for kind in made["lines"].values() for lines in kind.values() for line in lines]


def test_every_line_is_a_sentence_for_the_voice(made):
    lines = set(_all_lines(made))
    assert len(lines) > 30
    for line in lines:
        assert len(line) <= 220, line
        assert A_LINE.match(line), line


def test_the_challenges_use_only_emoji_the_tablet_is_known_to_have():
    code = (ROOT / "static" / "js" / "questbuild.js").read_text()
    newer = {ch for ch in code if 0x1FA70 <= ord(ch) <= 0x1FAFF}     # (Unicode 12 and later: not looked at on the tablet)
    assert newer <= {"\U0001FA99"}, sorted(newer)                    # the coin: Bridge Builder's purse already wears it on the wall


def test_every_line_is_for_small_children(made):
    for line in set(_all_lines(made)):
        assert not C._blocked(line), line


def test_the_professor_does_not_say_the_same_praise_word_over_and_over(made):
    lines = set(_all_lines(made))
    words = Counter(w for line in lines for w in re.findall(r"[a-z]+", line.lower()))
    assert words["splendid"] <= 1
    for kind, by_level in made["lines"].items():
        for level, said in by_level.items():
            assert len(said) == len(set(said)), (kind, level)       # nothing in a challenge's lines twice


# ---- Chapter 2: the Greys' beacon (the circuit), and the mothership's song (the tune) ----
def test_chapter_one_plays_as_before(made):
    assert made["chapterOneSame"] is True


def test_the_beacon_belongs_to_the_greys(made):
    for level, said in made["lines"]["beacon"].items():
        assert "Greys" in said[0] or "beacon" in said[0], (level, said[0])
        assert not any("Martian" in line for line in said), level


@pytest.mark.parametrize("level", LEVELS)
def test_the_mothership_song_is_copy_cats_shape_at_its_level(made, level):
    t = next(x for x in made["ship"] if x["level"] == level)
    assert t["count"] == t["wantCount"] and t["show"] == t["wantShow"] and t["given"] == t["wantGiven"], t
    assert t["onPipes"] and t["pipes"] <= 10, t
    assert t["steps"] == sorted(set(t["steps"])) and t["steps"][-1] < t["length"], t       # one note a step, inside the bar
    big = [j for j in t["jumps"] if j > t["reach"]]
    assert all(j >= 1 for j in t["jumps"]), t                                              # never the same note twice running
    assert (len(big) == 1 and 4 <= big[0] <= 6) if t["leap"] else not big, t              # as far apart as Copy Cat's notes are
    assert t["voice"] == "box" and t["same"], t                                            # a music box; the same song every time
    assert t["clean"] == {"done": True, "misses": 0, "score": 100}, t


def test_the_mothership_song_is_its_own(made):
    famous = [2, -4, -12, 7]            # a film's five famous notes, as steps between them: none of the song is that
    for t in made["ship"]:
        assert -12 not in t["semis"], t
        steps = t["semis"]
        assert not any(steps[i:i + 4] == famous for i in range(len(steps))), t
    assert len({tuple(t["semis"]) for t in made["ship"]}) >= 5                              # a longer song for older players


def test_the_tune_challenge_knows_its_tunes_by_name_and_a_chapter_adds_its_own(made):
    t = made["tunes"]
    assert t["known"] == ["mothership", "whistle"] and t["refused"] == ["refused", "refused"]
    assert all(a["count"] >= 3 and a["inRows"] and a["voice"] == "flute" and a["steps"] == sorted(a["steps"]) for a in t["added"]), t["added"]
    assert {a["count"] for a in t["added"]} >= {3, 4, 5}                         # its own ladder, as long as Copy Cat's at the level
    if t["lines"] is not None:
        assert t["lines"][0] == "Listen to the dream songbird." and "Sweet dreams." in t["lines"]
        assert t["whistle"] == ["Every field agent must know the Society's secret whistle. Listen carefully!"]

# ---- Chapter 2's new boards: the saucer's radio, the rocket's ignition, the Death Worm's lamp ----
BOARD_TASKS = {
    "saucer": {3: "gap", 5: "gap", 6: "against", 7: "against", 8: "push", 9: "push", 10: "toomuch", 14: "toomuch"},
    "ignition": {3: "switch", 5: "switch", 6: "both", 9: "both", 14: "both"},
    "worm": {3: "glow", 5: "glow", 6: "loop", 7: "loop", 8: "row", 9: "row", 10: "side", 14: "side"},
}


def test_chapter_two_has_three_more_boards_and_the_fair_and_beacon_are_as_they_were(made):
    assert made["boardsKnown"] == ["beacon", "fair", "ignition", "saucer", "worm"]
    assert made["chapterOneSame"] is True


@pytest.mark.parametrize("board", sorted(BOARD_TASKS))
def test_every_new_board_s_task_starts_undone_and_its_own_answer_does_it(made, board):
    by = {b["level"]: b for b in made["boards"][board]}
    assert sorted(by) == list(LEVELS)
    for level, task in BOARD_TASKS[board].items():
        assert by[level]["id"] == task, (board, level, by[level]["id"])
    for level, b in by.items():
        assert not b["before"] and b["after"], (board, b)
        assert b["dashes"] == (level <= 5), b                                # the smallest see the answer in dashes
        assert b["tellWays"] >= 2, b                                         # its telling is said more than one way
    radio = [b for b in made["boards"]["saucer"] if b["id"] == "against"]
    assert radio and all(b["turned"] is True for b in radio)                 # a tap turns the battery round, and it works


def test_the_ignition_needs_both_the_key_and_the_button(made):
    assert {b["id"] for b in made["boards"]["ignition"] if b["level"] >= 6} == {"both"}


def test_the_new_boards_belong_to_their_own_stories(made):
    for board, words in (("saucer", "radio"), ("ignition", "rocket"), ("worm", "worm")):
        for level, said in made["lines"][board].items():
            assert any(words in line for line in said), (board, level)
            assert not any("Martian" in line for line in said), (board, level)
