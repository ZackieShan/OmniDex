"""The quick quiz (static/js/questquiz.js), a way through an encounter: math, spelling, reading and science at
every level, exactly one right answer each, the countdown's space stories only where the theme is space, a
caption that never shows the word to read or spell, a pre-reader asked math."""
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")
MOST = 220


@pytest.fixture(scope="module")
def made():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "questquiz_harness.js")], capture_output=True, text=True, timeout=180)
    assert done.returncode == 0, done.stderr[-800:]
    return json.loads(done.stdout)


def test_every_quiz_question_has_one_right_answer_and_hides_its_word(made):
    assert made["errors"] == [], made["errors"][:5]
    assert made["made"] > 2500 and made["captions"] > 800
    for kind in ("math", "spelling", "read", "science"):
        assert any(k.startswith(kind + ":") for k in made["kinds"]), kind
    assert {"math:count", "math:sum", "spelling:tiles", "spelling:pick", "spelling:first", "read:signs", "science:pick"} <= set(made["kinds"])


def test_a_pre_reader_is_asked_sums_and_a_reader_any_of_the_four(made):
    assert made["auto"]["3"] == ["math"] and made["auto"]["5"] == ["math"]
    assert made["auto"]["9"] == ["math", "read", "science", "spelling"]
    assert made["asked"] == "science"                                  # as asked, whatever the level


def test_everything_the_quiz_says_is_a_whole_line_for_the_voice(made):
    assert len(made["lines"]) > 200
    for line in made["lines"]:
        assert len(line) <= MOST and "⟦" not in line and "{" not in line, line
        assert re.match(r"^[A-Z0-9 -￿]", line), line
