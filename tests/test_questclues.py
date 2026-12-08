"""Cryptid Quest's clue board and short lessons (static/js/whodunit.js, static/js/questlessons.js).

A case is the chapter's story, so it is made here for many seeds at every level and solved again: exactly
one suspect fits every clue, one clue comes from each source in the order they are found, nobody lies (the
culprit's own clue never gives it away), and the level's rules hold (pictures and plain evidence for a
pre-reader, a "not" clue for the oldest). Everything that can be said is looked at the way the professor's
stories are (cryptid._blocked), and is short enough for the recorded voice. The lessons' questions are made
at every level and checked for one right answer each. tests/questclues_harness.js does the making."""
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
CH1 = ["bigfoot", "nessie", "mothman", "robodad"]
# what the recorded voice is given: plain words and punctuation, a capital first, a stop (or a closing quote) last
A_LINE = re.compile(r"^[A-Z][A-Za-z0-9 ,.'!?:%²\-]*[.!?']$")
MOST = 220                                                           # the longest line the voice is asked to make ahead
# every picture these two files show, each one in Unicode 12 or before (the wall tablet has not been checked for newer)
PICTURES = set("🐸🍪🧸👣🥁💧🌊🌿🦋✨💡🌲🔩🔊❄🧀♨🐢🦌🌵🦘🐭👥🛸💤🦆🎡🔋🔎🧁🔍📁🚪🌾⚓🏡🐄🚜🐟⭐🌰🏮🧦🍌🔦🥄🎈"
               "🍎🌃🌈🦉🐔🐝📚🧊🌳🚗🦇🌙🧍🎵🔌🦕👀📍🔢🔬☀⛰⛺↩⬆🖐🛤🗺🏞🛣🕳🏔🏘🏰🏜🏖🌧☁")


@pytest.fixture(scope="module")
def made():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "questclues_harness.js")], capture_output=True, text=True, timeout=300)
    assert done.returncode == 0, done.stderr[-3000:]
    return json.loads(done.stdout)


def test_every_case_has_exactly_one_answer_and_keeps_its_rules(made):
    # the harness solves every case again, and checks the level's rules and each clue's source
    assert made["errors"] == []
    assert made["cases"] >= 12 * 4 * 50 + 400 + 400
    assert made["mixed"] == 400                                      # any three to five of all the suspects, for later chapters


def test_the_culprit_changes_from_case_to_case(made):
    seen = made["culprits"]
    assert set(seen) == set(CH1)
    assert all(count >= 400 * 0.15 for count in seen.values()), seen


def test_the_levels_get_harder(made):
    tiers = made["tiers"]
    assert tiers["1"]["nots"] == 0                                   # a pre-reader: evidence to match by its picture, and alibis
    assert tiers["3"]["nots"] / tiers["3"]["cases"] >= 1             # nine and up: at least one "not" clue to think through
    assert tiers["2"]["nots"] / tiers["2"]["cases"] < tiers["3"]["nots"] / tiers["3"]["cases"]
    for tier in tiers.values():
        assert tier["alibis"] / tier["cases"] <= 2


def test_a_case_is_plain_json_with_everything_the_board_needs(made):
    for key, case in made["examples"].items():
        level, culprit = key.split(":")
        assert case["v"] == 1 and case["level"] == int(level) and case["culprit"] == culprit
        assert case["suspects"] == CH1
        assert set(case["traits"]) == set(CH1)
        assert [k["from"] for k in case["clues"]] == ["scene", "bigfoot", "nessie", "mothman", "robodad"]
        assert [k["id"] for k in case["clues"]] == ["k1", "k2", "k3", "k4", "k5"]
        for k in case["clues"]:
            assert k["kind"] in ("evidence", "not", "alibi")
            assert k["icon"] and k["short"] and k["text"]
            assert ("clears" in k) == (k["kind"] == "alibi") and ("tag" in k) == (k["kind"] != "alibi")
            assert len(k["short"]) <= 24
        assert set(case["why"]) == set(CH1) - {culprit}
        assert all(line.startswith("It cannot be ") for line in case["why"].values())
        assert case["confess"]
        assert len(json.dumps(case)) <= 4096


def test_a_broken_case_is_not_taken(made):
    assert made["wholeValid"] is True
    assert made["brokenValid"] is False


def test_everything_said_is_for_small_children_and_fits_the_voice(made):
    said = set(made["lines"])
    for level in made["lessons"].values():
        for rounds in level["read"].values():
            for r in rounds:
                said.add(r["say"]); said.add(r["help"]); said.update(r["wrong"].values())
        for rounds in level["count"].values():
            for r in rounds:
                said.add(r["say"]); said.add(r["praise"])
        for rounds in level["science"]:
            for r in rounds:
                said.add(r["why"])
    assert len(said) > 400
    for line in said:
        assert len(line) <= MOST, line
        assert not C._blocked(line), line
        assert A_LINE.match(line), line
        assert "  " not in line and " ." not in line and ".." not in line, line


def test_everything_shown_is_for_small_children_too(made):
    shown = set()
    for level in made["lessons"].values():
        for rounds in level["read"].values():
            for r in rounds:
                shown.add(r["ask"]); shown.update(s["text"] for s in r["signs"])
        for rounds in level["count"].values():
            shown.update(r["ask"] for r in rounds)
        for rounds in level["science"]:
            for r in rounds:
                shown.add(r["ask"]); shown.update(r["choices"])
    for q in made["light"]:
        shown.update(str(x) for x in q[1:])
    for case in made["examples"].values():
        shown.update(k["short"] for k in case["clues"])
    assert len(shown) > 300
    for text in shown:
        assert not C._blocked(text), text


def test_robodad_is_drawn_whole_at_every_moment(made):
    for moment in made["robo"]:
        assert moment["depth"] == 0 and not moment["under"] and moment["bad"] == 0, moment
        assert moment["calls"] > 50
        box = moment["box"]
        assert box["h"] == pytest.approx(150, rel=0.05) and 0.6 < box["w"] / box["h"] < 0.8


def test_every_suspect_has_a_name_and_every_friend_has_traits(made):
    names = {row[0]: row for row in made["names"]}
    assert set(made["friendIds"]) | {"robodad"} == set(names)
    for sid, plain, title in names.values():
        assert plain[0].isupper() and title[0].isupper(), (sid, plain, title)
    assert names["robodad"][1] == "RoboDad" and names["bigfoot"][1] == "Bigfoot"


def test_the_board_only_uses_names_it_can_reach():
    # the board is a closure of its own: a name kept inside the case maker's (its confessions, its clues) is out of
    # reach there unless the board takes it from Whodunit; used bare, it stops the board at the moment a case is solved
    text = (ROOT / "static" / "js" / "whodunit.js").read_text()
    maker, board = text.split("// The clue board:", 1)
    kept = set(re.findall(r"^  const ([A-Z][A-Z0-9_]*) = ", maker, re.M))
    own = set(re.findall(r"\bconst ([A-Z][A-Z0-9_]*) = ", board))
    used = set(re.findall(r"(?<![.\w$'\"])([A-Z][A-Z0-9_]{2,})\b(?!\s*:)", board))
    assert kept and not (used & kept) - own, sorted((used & kept) - own)


def test_every_picture_is_one_the_tablet_has():
    text = (ROOT / "static" / "js" / "whodunit.js").read_text() + (ROOT / "static" / "js" / "questlessons.js").read_text()
    pictures = {ch for ch in text if ord(ch) >= 0x2190 and ch not in "←→↑↓…–—’‘“”·×÷−²√" and not ch.isalnum() and ch not in "️‍"}
    assert pictures <= PICTURES, sorted(pictures - PICTURES)


# ---- the lessons ---------------------------------------------------------------------------------------
def test_the_signposts_have_one_right_way_at_every_level(made):
    for level_key, level in made["lessons"].items():
        L = int(level_key)
        for place, rounds in level["read"].items():
            assert len(rounds) == 3
            for r in rounds:
                assert sum(1 for s in r["signs"] if s["right"]) == 1, (L, place, r)
                assert len(r["signs"]) == (2 if L <= 3 else 3)
                texts = [s["text"] for s in r["signs"]]
                assert len(set(texts)) == len(texts)
                assert set(r["wrong"]) == {s["text"] for s in r["signs"] if not s["right"]}
                right = next(s["text"] for s in r["signs"] if s["right"])
                if r["tier"] == 1:                                     # a letter, heard: never one that sounds like it
                    assert right.lower() == r["word"][0] and all(len(t) == 1 for t in texts)
                    assert (right.isupper()) == (L <= 3)
                elif r["tier"] == 2:                                   # the first letter tells
                    assert right == r["word"] and len({t[0] for t in texts}) == len(texts)
                elif r["tier"] == 3:                                   # the others start the same
                    assert right == r["word"] and all(t[0] == r["word"][0] for t in texts)
                else:                                                  # a clue, or a riddle
                    assert r["word"] in right.lower() and r["ask"].endswith(("?", "."))
                assert r["tier"] == (1 if L <= 4 else 2 if L == 5 else 3 if L <= 7 else 4 if L <= 9 else 5)


def test_the_counting_questions_add_up_at_every_level(made):
    want = {3: {"count"}, 4: {"count"}, 5: {"count", "patch"}, 6: {"add", "patch"}, 7: {"add", "sub"}, 8: {"times", "add", "sub"}}
    for level_key, level in made["lessons"].items():
        L = int(level_key)
        for things, rounds in level["count"].items():
            assert len(rounds) == 3
            assert {r["type"] for r in rounds} == want.get(L, {"sum"}), (L, rounds)
            for r in rounds:
                if r["type"] == "patch":
                    assert len(set(r["patches"])) == 3 and r["patches"][r["at"]] == r["n"] and r["answer"] == r["at"]
                    continue
                assert r["answer"] in r["choices"] and len(set(r["choices"])) == len(r["choices"])
                if r["type"] == "count":
                    assert r["answer"] == r["n"] and 1 <= r["n"] <= (5 if L <= 3 else 10 if L == 4 else 15)
                elif r["type"] == "add":
                    assert r["answer"] == r["a"] + r["b"]
                elif r["type"] == "sub":
                    assert r["answer"] == r["a"] - r["b"] > 0
                elif r["type"] == "times":
                    assert r["answer"] == r["a"] * r["b"]
                else:
                    assert isinstance(r["answer"], int) and len(r["choices"]) == 4
                if r["type"] != "sum":
                    assert all(n > 0 for n in r["choices"])


def test_the_science_questions_are_for_the_level_and_have_one_answer(made):
    bank = made["light"]
    assert len(bank) >= 40
    for q in bank:
        lv, ask, right, w1, w2, why = q
        assert 3 <= lv <= 14 and len({right, w1, w2}) == 3 and why
        if lv <= 5:                                                    # pictures to tap for a pre-reader
            assert all(re.match(r"^[^\w\s]", x) for x in (right, w1, w2)), q
    assert made["borrowed"] >= 5                                       # Science Lab's own questions about light, borrowed
    for level_key, level in made["lessons"].items():
        L = int(level_key)
        for rounds in level["science"]:
            assert len(rounds) == 3 and len({r["ask"] for r in rounds}) == 3
            for r in rounds:
                assert r["level"] <= L and r["level"] >= L - 2
                assert r["right"] in r["choices"] and len(set(r["choices"])) == 3
                if L <= 5:
                    assert r["pics"], r
