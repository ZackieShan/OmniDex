"""Color Lab: how paints and lights mix, what a color is called, and every round each level deals
(static/js/colormix.js, run under Node by tests/colorlab_harness.js, which also loads the screen's file).
The players here are made up."""
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import api  # noqa: E402
import badges  # noqa: E402
import quizdex  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")

# words that are given names as well (flowers, months, birds, colors): never said by the lab
GIVEN_NAMES = {
    "rose", "lily", "daisy", "iris", "violet", "poppy", "ivy", "holly", "jasmine", "heather", "dahlia",
    "magnolia", "willow", "hazel", "lavender", "lilac", "fern", "juniper", "aspen", "laurel", "sage", "april", "june",
    "august", "robin", "wren", "raven", "jay", "lark", "phoenix", "indigo", "scarlett", "olive", "sienna", "saffron",
    "ginger", "ebony", "ivory", "skye", "azure",
}


@pytest.fixture(scope="module")
def lab():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "colorlab_harness.js")], capture_output=True, text=True, timeout=240)
    assert done.returncode == 0, done.stderr[-800:]
    return json.loads(done.stdout)


def test_every_round_at_every_level_holds_together(lab):
    # 300 games at each of the twelve levels: the right answer offered, colors that can be told apart, a line for
    # every wrong go, bowls that are what their pots make, cards that can be matched with the pots on the bench ...
    assert lab["errors"] == [], lab["errors"][:8]
    assert lab["dealt"] == 12 * 300 * 8


def test_it_is_a_science_game_for_three_up_in_six_steps(lab):
    g = lab["game"]
    assert (g["id"], g["title"], g["icon"], g["subject"], g["min"], g["max"], g["steps"]) == \
        ("colorlab", "Color Lab", "\U0001F308", "science", 3, 14, [3, 5, 7, 9, 11, 13])
    assert 40 <= g["blurb"] <= 95 and g["starts"] and lab["screen"]
    assert "colorlab" in api.GAMES and badges.SUBJECT_OF["colorlab"] == "science" and "color" in quizdex.SKILLS


def test_paint_mixes_as_paint_does(lab):
    m, n = lab["mixes"], lab["names"]
    assert (m["red"], m["yellow"], m["white"], m["black"], m["empty"]) == ("#FF0000", "#FFFF00", "#FFFFFF", "#000000", None)
    assert (n["orange"], n["green"], n["purple"], n["brown"], n["pink"], n["gray"]) == ("orange", "green", "purple", "brown", "pink", "gray")
    assert m["twiceAsMuch"] == m["orange"]                                    # the share of each paint is what counts
    assert m["orangeBlue"] == m["redGreen"] == m["purpleYellow"] == m["brown"]  # opposites hold all three primaries: brown
    for t in lab["tints"]:
        assert t["white"] == sorted(t["white"]) and len(set(t["white"])) == 4, t           # each drop of white: lighter
        assert t["black"] == sorted(t["black"], reverse=True) and len(set(t["black"])) == 4, t   # each drop of black: darker


def test_light_adds_up_and_ink_takes_away(lab):
    assert lab["light"] == {"rg": "#FFFF00", "gb": "#00FFFF", "rb": "#FF00FF", "all": "#FFFFFF", "none": "#000000", "orange": "#FF8000"}
    assert lab["inks"] == {"cm": "#0000FF", "cy": "#00FF00", "my": "#FF0000", "none": "#FFFFFF"}
    d = lab["dE"]
    assert d["same"] == 0 and 99 < d["bw"] < 101 and d["ab"] == d["ba"]


def test_the_painters_color_wheel(lab):
    w = lab["wheel"]
    assert [x["id"] for x in w] == ["red", "red-orange", "orange", "yellow-orange", "yellow", "yellow-green", "green",
                                    "blue-green", "blue", "blue-purple", "purple", "red-purple"]
    assert all(x["named"] == x["id"] for x in w)                              # each is called by its own name
    opp = {x["id"]: x["opp12"] for x in w}
    assert all(opp[opp[k]] == k for k in opp)
    assert (opp["red"], opp["yellow"], opp["blue"]) == ("green", "purple", "orange")
    assert {x["id"]: x["opp6"] for x in w if x["opp6"]} == \
        {"red": "green", "orange": "blue", "yellow": "purple", "green": "red", "blue": "orange", "purple": "yellow"}
    hexes = {x["id"]: x["hex"] for x in w}
    made = {(t["a"], t["b"]): t["hex"] for t in lab["tertiaryPours"]}
    # a primary and the secondary beside it, poured together, make exactly the tertiary between them on the wheel
    assert made == {("red", "orange"): hexes["red-orange"], ("yellow", "orange"): hexes["yellow-orange"],
                    ("yellow", "green"): hexes["yellow-green"], ("blue", "green"): hexes["blue-green"],
                    ("blue", "purple"): hexes["blue-purple"], ("red", "purple"): hexes["red-purple"]}


def test_every_color_has_a_name_of_its_own_and_no_word_is_a_given_name(lab):
    assert all(a == b for a, b in lab["basicNames"]), lab["basicNames"]
    assert lab["namesTooClose"] == []
    words = set(re.findall(r"[a-z]+", " ".join(lab["allNames"] + lab["lines"]).lower()))
    assert not words & GIVEN_NAMES, sorted(words & GIVEN_NAMES)


def test_every_line_is_short_enough_for_the_voice(lab):
    assert len(lab["lines"]) > 600
    assert lab["longest"] <= 160, [t for t in lab["lines"] if len(t) > 160][:3]


def test_each_level_deals_what_it_should(lab):
    lv, k = lab["levels"], lab["kinds"]
    assert lv["3"]["kinds"] == ["make", "mix", "name"]
    assert set(lv["5"]["kinds"]) == {"mix", "make", "tint", "order", "warm"}
    assert {"wheel", "opposite", "tertiary", "match"} <= set(lv["7"]["kinds"])
    assert {"lightmake", "lightwhat", "why", "rainbow", "paintlight"} <= set(lv["9"]["kinds"])
    assert {"hsv", "tone", "harmony", "inks", "eyes", "afterimage"} <= set(lv["11"]["kinds"])
    assert "dimmer" in lv["13"]["kinds"] and "dimmer" not in lv["11"]["kinds"]
    assert max(k["name"]["levels"]) == 4 and min(k["match"]["levels"]) == 7 and min(k["lightmake"]["levels"]) == 9
    assert sorted({v for x in k.values() for v in x["views"]}) == ["choose", "drops", "order", "pour", "sort", "stare", "torch"]


def test_following_the_hints_always_matches_the_card(lab):
    # a child who first puts in drops the card does not want, then does what each hint says
    assert lab["hints"]["cards"] >= 150 and lab["hints"]["most"] <= 12
    assert all(n >= 5 for n in lab["matchCards"].values()), lab["matchCards"]


def test_the_notes_tell_it():
    notes = (ROOT / "docs" / "QUIZDEX.md").read_text()
    assert "### Color Lab" in notes and "(Color Lab is being built.)" not in notes


# ---- the Cryptid Quest's challenge: QuestMinis.color -------------------------------------------------------------

def test_the_quest_challenge_deals_every_task_at_every_level(lab):
    q = lab["quest"]
    assert lab["questMini"]
    assert q["plays"] == 27 * 12 * 40                    # every form a chapter can ask for, at every level, forty times
    assert q["views"] == ["choose", "drops", "order", "pour", "torch"]       # nothing as long as the afterimage or a sort of six
    f = q["forms"]
    brown = f['{"task":"mix","target":"brown"}']
    assert all(brown[str(L)] == ("make" if L <= 5 else "match") for L in range(3, 15))        # a small player pours two pots, a reader counts drops
    assert f['{"task":"wheel"}']["5"] == "wheel" and f['{"task":"wheel"}']["9"] == "opposite,wheel"
    assert f['{"task":"light","target":"pink"}']["4"] == "dimmer" and f['{"task":"light","target":"yellow"}']["13"] == "lightmake"
    assert f['{"task":"rainbow","theme":"dream"}']["3"] == "rainbow" and f['{"task":"shade","target":"light blue"}']["9"] == "tint"
    assert f['{"task":"nonsense"}'] == f['{"task":"auto"}'] == f["{}"]       # a task it does not know is played as auto
    assert f['{"task":"auto"}']["3"] == "make,name" and f['{"task":"auto"}']["7"] == "match,opposite,wheel"
    assert f['{"task":"auto"}']["13"] == "dimmer,harmony,hsv"


def test_every_line_of_the_quest_challenge_has_three_ways_at_least(lab):
    q = lab["quest"]
    assert q["lines"] > 1000 and q["ways"] >= 3 and q["longest"] <= 160

