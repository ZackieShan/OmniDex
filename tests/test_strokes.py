"""How each letter and number is written (static/js/strokes.js), tried outside a browser with a
made-up finger: tests/strokes_harness.js writes every one of them the right way, backwards, out
of order, with a wobbly hand, and by scribbling over the whole sheet."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")


@pytest.fixture(scope="module")
def written():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "strokes_harness.js")], capture_output=True, text=True, timeout=180)
    assert done.returncode == 0, done.stderr[-800:]
    return json.loads(done.stdout)


def test_every_digit_and_letter_has_strokes_that_stay_on_the_page(written):
    assert sorted(written["glyphs"]) == sorted("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz")
    assert written["problems"] == []
    # a few that are taught one way only: how many times the pencil is lifted
    for glyph, strokes in {"0": 1, "1": 1, "4": 2, "5": 2, "A": 3, "E": 4, "O": 1, "T": 2, "i": 2, "o": 1, "t": 2}.items():
        assert written["strokes"][glyph] == strokes, glyph


def test_written_the_right_way_every_one_is_taken(written):
    assert written["notWritten"] == []


def test_a_wobbly_hand_that_stays_on_the_letter_is_taken_too(written):
    assert written["wobbly"] == []


def test_a_stroke_from_its_end_to_its_start_is_not(written):
    assert written["backwards"] == []


def test_nor_is_the_last_stroke_before_the_first(written):
    assert written["outOfOrder"] == []


def test_and_scribbling_over_the_whole_sheet_writes_nothing(written):
    assert written["scribbled"] == []


def test_the_page_loads_the_strokes_before_the_games_that_use_them():
    page = (ROOT / "templates" / "index.html").read_text()
    order = [page.index("js/%s.js" % name) for name in ("quizdex", "strokes", "quizgames", "duelgames")]
    assert order == sorted(order)
