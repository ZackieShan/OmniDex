"""Cryptid Quest's launch countdown (static/js/questcountdown.js): three quick questions against the clock.

Its questions are made here many times at every level, for math and for spelling, and each is checked by
tests/questcountdown_harness.js: one right answer among its choices, the sum worked out again, the word made
from its tiles, and the level's own kind of question (pictures to count for the youngest, sums, times
tables, then stories about fuel, crews and the Moon; a first letter, the right spelling, then a word built
from tiles). Everything Mission Control can say is looked at the way the professor's stories are
(cryptid._blocked) and is short and plain enough for the recorded voice."""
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
# what the recorded voice is given: plain words and punctuation, a capital first, a stop (or a closing quote) last
A_LINE = re.compile(r"^[A-Z][A-Za-z0-9 ,.'!?:%\-]*[.!?']$")
MOST = 220
# every picture it shows, each from Unicode 12 or before (the wall tablet has not been checked for newer)
PICTURES = {"⭐", "🚀", "🌙", "🛸", "👽", "☄️", "🍱", "⏱️", "🚙", "🍪", "☀️", "🛰️", "🔥", "⛽", "💧", "🍽️", "🔩",
            "🌍", "🌌", "🪐", "🌑", "🍎", "🌠", "👩‍🚀", "🔭"}


@pytest.fixture(scope="module")
def made():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "questcountdown_harness.js")], capture_output=True, text=True, timeout=300)
    assert done.returncode == 0, done.stderr[-3000:]
    return json.loads(done.stdout)


def test_every_question_has_one_right_answer_and_suits_its_level(made):
    assert made["errors"] == []
    assert made["sets"] == 12 * 2 * 300 and made["questions"] == 3 * made["sets"]


def test_the_youngest_count_pictures_and_the_oldest_work_out_stories(made):
    forms = made["forms"]
    assert forms["math:3:count"] == 900 and forms["math:4:count"] == 900 and forms["math:5:add"] == 900
    assert forms["math:6:sum"] == 900 and forms["math:9:sum"] == 900
    assert forms["math:10:sum"] == 300 and forms["math:10:story"] == 600
    assert forms["math:14:story"] == 900
    assert forms["spelling:4:first"] == 900 and forms["spelling:7:pick"] == 900 and forms["spelling:12:tiles"] == 900
    numbers = made["numbers"]
    assert numbers["3"]["most"] <= 5 and numbers["6"]["most"] <= 10 and numbers["7"]["most"] <= 20
    assert numbers["8"]["forms"].get("sum:times") and numbers["9"]["forms"].get("sum:minus")
    assert numbers["11"]["forms"].get("sum:divide")
    stories = {k for L in ("12", "13", "14") for k in numbers[L]["forms"] if k.startswith("story:")}
    assert len(stories) >= 10                                          # many different stories, one-step and two-step


def test_the_oldest_build_long_space_words_with_a_spare_letter_or_two(made):
    tiles = made["tiles"]
    for word in ("rocket", "gravity", "astronaut", "telescope", "galaxy", "satellite"):
        assert word in tiles, word
    assert tiles["astronaut"] == len("astronaut") + 2 and tiles["gravity"] == len("gravity") + 1 and tiles["rocket"] == len("rocket")


def test_a_spelling_question_is_heard_not_read_off_the_screen(made):
    assert made["spellCaption"] > 3000                                  # every spelling question made, at every level, was looked at


def test_everything_mission_control_says_suits_the_recorded_voice_and_is_kind(made):
    assert len(made["lines"]) > 150
    for line in made["lines"]:
        assert len(line) <= MOST, (len(line), line)
        assert A_LINE.match(line), line
        assert "{" not in line, line
        assert not C._blocked(line), line
    joined = " ".join(made["lines"])
    for said in ("Hold the countdown!", "Ignition! Lift-off!", "Just in time!", "seconds to spare", "It is glowing now."):
        assert said in joined, said
    assert all("1 seconds" not in t for t in made["inTime"])


def test_every_picture_is_an_old_one(made):
    assert set(made["pictures"]) <= PICTURES, set(made["pictures"]) - PICTURES


def test_the_clock_is_kind_to_the_youngest_and_quicker_for_the_oldest(made):
    secs = {row["L"]: row for row in made["seconds"]}
    assert secs[3]["plain"] == 20 and secs[14]["plain"] == 8
    plain = [secs[L]["plain"] for L in range(3, 15)]
    assert plain == sorted(plain, reverse=True)
    for L in range(3, 15):
        assert secs[L]["story"] == secs[L]["plain"] + 8                       # time to read a story
        assert secs[L]["tiles"] > secs[L]["plain"] + 10                       # and to build a long word
        assert secs[L]["none"] == secs[L]["plain"]


def test_auto_gives_a_pre_reader_math_and_a_reader_the_other_one_each_time(made):
    k = made["kinds"]
    assert k["smallAuto"] == {"math": 400} and k["smallAfterMath"] == {"math": 400}
    assert k["readerAuto"].get("math", 0) > 100 and k["readerAuto"].get("spelling", 0) > 100
    assert k["afterMath"] == {"spelling": 400} and k["afterSpelling"] == {"math": 400}
    assert k["askedMath"] == {"math": 400} and k["askedSpelling"] == {"spelling": 400}


def test_three_right_in_time_at_the_first_go_is_full_marks_and_less_is_less(made):
    s = made["scores"]
    assert s["perfect"] == {"done": True, "first": True, "tries": 3, "score": 100}
    assert s["oneLate"]["first"] is True and s["oneLate"]["score"] < 100
    assert s["oneMiss"]["first"] is False and s["oneMiss"]["tries"] == 4 and s["oneMiss"]["score"] < s["oneLate"]["score"]
    assert s["helped"]["score"] < s["allLate"]["score"] < s["oneLate"]["score"]
    assert s["helped"]["tries"] == 3 + 7 and s["helped"]["score"] >= 10
    assert s["none"]["score"] == 10 and s["none"]["first"] is False


def test_the_page_loads_the_countdown():
    page = (ROOT / "templates" / "index.html").read_text()
    assert "js/questcountdown.js" in page and "css/questcountdown.css" in page
    script = (ROOT / "static" / "js" / "questcountdown.js").read_text()
    assert "window.QuestMinis.countdown = function" in script
    css = (ROOT / "static" / "css" / "questcountdown.css").read_text()
    assert all(rule.strip().startswith((".qm-cd", "#game-stage .qm-cd", "@keyframes qm-cd", "/*", "from", "to", "0%", "50%", "20%", "40%", "60%", "80%", "}", ""))
               for rule in re.findall(r"(?m)^([^\s{][^{]*)\{", css)), "a rule outside the countdown's own prefix"
