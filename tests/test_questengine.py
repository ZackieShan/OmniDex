"""Cryptid Quest's engine (static/js/quest.js), its newer parts, run outside a browser by
tests/questengine_harness.js: a figure's SVG drawn even when it leaves out its namespace (Dewdrop's did, and
never showed), and a step said by one of the cast or a figure in their own voice ({ say, who })."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")


@pytest.fixture(scope="module")
def made():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "questengine_harness.js")], capture_output=True, text=True, timeout=120)
    assert done.returncode == 0, done.stderr[-3000:]
    return json.loads(done.stdout)


def test_a_figure_s_svg_gets_the_namespace_a_picture_needs(made):
    bare, whole, xlink, newline, empty = made["svg"]
    assert bare == '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle r="3"/></svg>'
    assert whole == '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>'          # (kept as it was: never twice)
    assert xlink.count('xmlns="http://www.w3.org/2000/svg"') == 1 and 'xmlns:xlink="http://www.w3.org/1999/xlink"' in xlink
    assert xlink.startswith('<?xml version="1.0"?><svg ')
    assert newline.startswith('<svg xmlns="http://www.w3.org/2000/svg"\nviewBox')
    assert empty == ""
    src = (ROOT / "static" / "js" / "quest.js").read_text()
    assert "encodeURIComponent(fullSvg(svg))" in src                                         # (every figure drawn from an SVG goes through it)


def test_a_step_is_said_by_whoever_it_names_if_there_is_such_a_one(made):
    who = made["who"]
    assert who["fairy"] == [] and who["cast"] == [] and who["storyteller"] == [] and who["professor"] == []
    assert who["nobody"] == ["c7: a.s1.hi: nobody of that name: moonfairy"]
    assert made["practice"] == {"problems": [], "said": [["fairy", "dewdrop"]]}
    src = (ROOT / "static" / "js" / "quest.js").read_text()
    assert "if (by) await friendTalk(by, said);" in src                                     # (their own voice, their own bubble)
    assert "foot.innerHTML = `<div class=\"qx-picked\">" in src                             # (a pick made: no options left under a card)
