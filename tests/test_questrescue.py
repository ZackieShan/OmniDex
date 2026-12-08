"""Cryptid Quest's Draw to the Rescue (static/js/questrescue.js, and the judge's plainer question in
doodle.py). Nessie's hat has floated out onto the lake; the agent draws what might fetch it. What the
drawing is comes from the judge (or the child); whether it helps is worked out in code; the scene then
plays out with the drawing in it. The page's part is run outside a browser (tests/questrescue_harness.js):
every play-out moment by moment, painted on a pretend canvas. The picture-reading model is stood in for."""
import asyncio
import base64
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
import cryptid as C  # noqa: E402
import doodle  # noqa: E402
from doodle import SCRIBBLE, WHICH_MOST, Judge, choices_of  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")
# what the recorded voice is given: plain words and plain punctuation, a capital first, a stop last
A_LINE = re.compile(r"^[A-Z][A-Za-z0-9 ,.'!?:\-]*[.!?]$")
HELPS = ("sail", "swim", "fly", "cast")
PNG = "data:image/png;base64," + base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"a made-up drawing").decode()


@pytest.fixture(scope="module")
def page():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "questrescue_harness.js")], capture_output=True, text=True, timeout=180)
    assert done.returncode == 0, done.stderr[-3000:]
    return json.loads(done.stdout)


def levels(page):
    return {int(k): v for k, v in page["problems"]["hat"]["levels"].items()}


# ---- what helps ------------------------------------------------------------------------------------

def test_it_is_offered_to_the_expedition_and_runs_without_a_fault(page):
    assert page["minis"] == "function"
    assert page["errors"] == []


def test_what_helps_is_worked_out_in_code_at_every_level(page):
    things = page["things"]
    for level, row in levels(page).items():
        banned = set(row["banned"])
        for name, (picture, way, *rest) in things.items():
            out = row["outcomes"][name]
            if way and way not in banned:
                assert out == {"helps": True, "act": way, "how": way, "says": "go"}, (level, name)
            elif way:                                   # a way that is not allowed today: a funny miss that says why
                assert out["helps"] is False and out["act"] == {"sail": "woke", "swim": "cold"}[way] and out["says"] in ("woke", "cold"), (level, name)
            else:                                       # a cat, a car, a house: they do not go on water
                assert out["helps"] is False and out["says"] == "silly" and out["act"] in ("shy", "sink", "stay", "rise", "sway", "blast"), (level, name)
        # a scribble, and anything nobody offered, never helps
        assert row["outcomes"][page["scribble"]]["helps"] is False and row["outcomes"][page["scribble"]]["act"] == "spin"
        assert row["outcomes"]["a thing nobody offered"]["helps"] is False
        # "something else": what the child says it can do, under the same rules
        for how in ("sail", "swim", "fly"):
            assert row["outcomes"]["mine:" + how]["helps"] is (how not in banned), (level, how)
        assert row["outcomes"]["mine:"]["act"] == "cheer" and row["outcomes"]["mine:dig"]["act"] == "cheer"


def test_older_agents_get_rules_and_there_is_always_a_way(page):
    for level, row in levels(page).items():
        banned = set(row["banned"])
        assert banned == (set() if level <= 8 else ({"sail"} if level <= 11 else {"sail", "swim"})), level
        assert "fly" not in banned and "cast" not in banned           # there is always a way to fetch it
        # the professor's suggestion (and what he lends) works at every level
        assert row["hintOutcome"]["helps"] is True, level
        offered = page["problems"]["hat"]["young"] if level <= 5 else page["problems"]["hat"]["offer"]
        helping = [n for n in offered if page["things"][n][1] and page["things"][n][1] not in banned]
        assert len(helping) >= 4, (level, helping)                     # more than one right idea


def test_the_youngest_see_fewer_pictures_and_help_comes_sooner(page):
    young, every = page["problems"]["hat"]["young"], page["problems"]["hat"]["offer"]
    assert set(young) < set(every) and 8 <= len(young) <= 12
    assert set(every) == set(page["things"])
    for level, row in levels(page).items():
        want = young if level <= 5 else every
        assert all(sorted(c) == sorted(want) for c in row["choices"]), level
        assert len({tuple(c) for c in row["choices"]}) > 1             # the pictures come in an order of their own each time
        assert row["hintAfter"] == (2 if level <= 5 else 3)
    # among what the youngest can tap, the ones that help and the ones that do not
    assert {n for n in young if page["things"][n][1]} >= {"a boat", "a fish", "a bird"}
    assert {n for n in young if not page["things"][n][1]} >= {"a cat", "a car"}


def test_the_score(page):
    # right the first time is 100, every miss costs a little but never below 40; a borrowed one is 20
    assert page["scores"] == [[0, 100, 20], [1, 80, 20], [2, 60, 20], [3, 40, 20], [4, 40, 20], [5, 40, 20], [9, 40, 20]]


# ---- what plays out ------------------------------------------------------------------------------

def test_every_play_out_is_painted_without_a_fault(page):
    assert set(page["plays"]) == set(page["acts"])
    for kind, seen in page["plays"].items():
        assert seen["paintBad"] == 0 and seen["unbalanced"] == 0, kind
        assert seen["frames"] > 50 and seen["calls"] > 100, kind
    assert page["unknownAct"] > 0                                     # an idea nobody planned for still plays something


def test_what_helps_brings_the_hat_back_onto_nessies_head(page):
    for kind in HELPS:
        seen = page["plays"][kind]
        assert seen["hatWhere"][0] == "water" and seen["hatWhere"][-1] == "head", kind
        end = seen["end"]
        assert end["nessie"] == "happy", kind
        assert abs(end["hat"]["x"] - end["head"][0]) < 1 and abs(end["hat"]["y"] - end["head"][1]) < 1, kind
    # a boat or a swimmer goes out on the water; a flier goes up into the sky; a fishing rod stays on the bank
    assert page["plays"]["sail"]["thingBox"][2] > 400 and page["plays"]["swim"]["thingBox"][2] > 400
    assert page["plays"]["fly"]["thingBox"][1] < 200
    assert page["plays"]["cast"]["thingBox"][0] == page["plays"]["cast"]["thingBox"][2]


def test_what_does_not_help_leaves_the_hat_where_it_is(page):
    for kind in ("shy", "sink", "stay", "rise", "sway", "blast", "spin", "cheer", "woke", "cold"):
        seen = page["plays"][kind]
        assert seen["hatWhere"] == ["water"], kind
        assert seen["end"]["nessie"] == "sad", kind
    assert page["plays"]["blast"]["thingBox"][1] < 0                  # the rocket shoots off the top of the picture
    assert page["plays"]["rise"]["thingBox"][1] < 150                 # the sun goes up into the sky


def test_the_professors_own_drawings_are_drawings(page):
    names = {one["name"] for one in page["lent"]}
    for level, row in levels(page).items():
        assert row["hint"] in names
    for one in page["lent"]:
        assert one["fits"] is True
        assert doodle.drawing(one["drawing"]) is not None, one["name"]


# ---- what is said ---------------------------------------------------------------------------------

def test_every_line_is_a_sentence_for_the_voice_and_fit_for_small_children(page):
    lines = set(page["problems"]["hat"]["every"])
    for row in levels(page).values():
        lines |= set(row["lines"]) | set(row["said"].values())
    assert len(lines) > 80
    for line in lines:
        assert len(line) <= 220 and A_LINE.match(line), line
        assert not C._blocked(line), line
        assert "{" not in line and "  " not in line, line
    # posh, and not the same word every time
    every = " ".join(lines).lower()
    assert every.count("splendid") <= 1
    assert "the person" not in every and "my own the" not in every


def test_the_lines_made_ready_are_the_ones_that_can_be_said(page):
    hat = page["problems"]["hat"]
    for level, row in levels(page).items():
        ready, banned = set(row["lines"]), set(row["banned"])
        offered = hat["young"] if level <= 5 else hat["offer"]
        for name in offered + [page["scribble"]]:
            assert row["said"][name] in ready, (level, name, row["said"][name])
        for how in ("sail", "swim", "fly"):
            if how not in banned:
                assert row["said"]["mine:" + how] in ready, (level, how)
        assert row["said"]["mine:"] in ready
        assert row["plan"]["ask"] in ready and row["plan"]["yay"] in ready
        # a rule's line is made ready only where the rule is
        rules = [line for line in ready if line.startswith(("One rule", "Two rules"))]
        assert (len(rules) == 1) is bool(banned), level
        assert len(row["lines"]) == len(ready) and len(ready) < 45, level   # not every wording of everything


def test_how_things_are_spoken_of(page):
    said = {w["a"]: w for w in page["words"]}
    assert said["a boat"]["The"] == "The boat" and said["a boat"]["thing"] == "boat"
    assert said["the sun"]["A"] == "The sun" and said["the sun"]["label"] == "Sun"
    assert said["a person"]["the"] == "the brave swimmer" and said["a monster"]["The"] == "The friendly monster"
    assert said["your drawing"]["The"] == "Your drawing" and said["a fishing rod"]["label"] == "Fishing rod"


def test_its_pictures_are_older_emoji():
    # (the wall tablet's own pictures have not been checked for anything newer than Unicode 12)
    seen = {ord(ch) for ch in (ROOT / "static" / "js" / "questrescue.js").read_text(encoding="utf-8") if ord(ch) > 127}
    known = {  # every character outside plain ASCII the file uses, with the Unicode version it came in
        0x2014: 1.1, 0x21B6: 1.1, 0x2600: 1.1, 0x26F5: 5.2, 0x2708: 1.1, 0x270B: 6.0, 0x270F: 1.1, 0x2713: 1.1, 0x2753: 6.0, 0xFE0F: 3.2,
        0x1F333: 6.0, 0x1F388: 6.0, 0x1F3A3: 6.0, 0x1F3A9: 6.0, 0x1F3CA: 6.0, 0x1F3E0: 6.0, 0x1F41F: 6.0, 0x1F426: 6.0, 0x1F431: 6.0,
        0x1F436: 6.0, 0x1F440: 6.0, 0x1F47E: 6.0, 0x1F4A1: 6.0, 0x1F50A: 6.0, 0x1F50D: 6.0, 0x1F54A: 7.0, 0x1F64B: 6.0, 0x1F680: 6.0,
        0x1F681: 6.0, 0x1F697: 6.0, 0x1F914: 8.0, 0x1F945: 9.0, 0x1F986: 9.0,
        # the ledge's: a snowman, a dragon, a giraffe, a kangaroo, a person climbing, a parachute
        0x26C4: 5.2, 0x1F409: 6.0, 0x1F992: 10.0, 0x1F998: 11.0, 0x1F9D7: 10.0, 0x1FA82: 12.0,
    }
    assert seen <= set(known), sorted(hex(c) for c in seen - set(known))
    assert max(known[c] for c in seen) <= 12.0


# ---- Chapter 2's problem: one of the Little Green Men stuck on top of a tall rock in the desert ('ledge') ----

LEDGE_HELPS = ("climb", "slide", "bounce", "fly", "float")


def ledge_levels(page):
    return {int(k): v for k, v in page["problems"]["ledge"]["levels"].items()}


def test_the_ledge_is_a_problem_of_its_own_and_the_hat_is_as_it_was(page):
    ledge = page["problems"]["ledge"]
    assert ledge["place"] == "desert" and ledge["friend"] == "littlemen"
    # the hat keeps its own lists and its own scene: the very same ones as before the ledge came
    assert page["hatView"] is True
    assert page["problems"]["hat"]["offer"] == list(page["things"])
    # the judge is given the ledge's own list: no more than it takes, every name one it accepts
    assert choices_of(ledge["offer"]) == ledge["offer"] and len(ledge["offer"]) <= WHICH_MOST
    assert set(ledge["offer"]) == set(page["ledge"]["things"])


def test_the_ledge_what_helps_is_worked_out_in_code_at_every_level(page):
    things, refused, silly = page["ledge"]["things"], page["ledge"]["refused"], page["ledge"]["sillyAct"]
    for level, row in ledge_levels(page).items():
        banned = set(row["banned"])
        for name, (picture, way, *rest) in things.items():
            out = row["outcomes"][name]
            if way and way not in banned:
                assert out == {"helps": True, "act": way, "how": way, "says": "go"}, (level, name)
            elif way:                                   # a way that is not allowed today: a funny miss that says why
                assert out == {"helps": False, "act": refused[way], "how": way, "says": refused[way]}, (level, name)
            else:                                       # a cat, a car, a boat: they do not get him down
                assert out == {"helps": False, "act": silly[name], "how": "", "says": "silly"}, (level, name)
        assert row["outcomes"][page["scribble"]]["helps"] is False and row["outcomes"][page["scribble"]]["act"] == "spin"
        assert row["outcomes"]["a thing nobody offered"]["helps"] is False
        # "something else": what the child says it can do, under the same rules
        for how in page["ledge"]["hows"]:
            assert row["outcomes"]["mine:" + how]["helps"] is (how not in banned), (level, how)
        assert row["outcomes"]["mine:sail"]["act"] == "cheer"                  # (the lake's ways are not the ledge's: sailing does not get him down)
        assert row["outcomes"]["mine:"]["act"] == "cheer" and row["outcomes"]["mine:dig"]["act"] == "cheer"


def test_the_ledge_rules_by_level_and_there_is_always_a_way(page):
    things = page["ledge"]["things"]
    assert set(page["ledge"]["hows"]) == set(LEDGE_HELPS) and set(page["ledge"]["refused"]) == {"climb", "bounce"}
    for level, row in ledge_levels(page).items():
        banned = set(row["banned"])
        assert banned == (set() if level <= 8 else ({"climb"} if level <= 11 else {"climb", "bounce"})), level
        assert not banned & {"slide", "fly", "float"}                    # there is always a way down
        assert row["hintOutcome"]["helps"] is True, level                 # the professor's suggestion works at every level
        assert row["hint"] == ("a ladder" if level <= 8 else "a parachute")
        offered = page["problems"]["ledge"]["young"] if level <= 5 else page["problems"]["ledge"]["offer"]
        helping = [n for n in offered if things[n][1] and things[n][1] not in banned]
        assert len(helping) >= 4, (level, helping)                         # more than one right idea
        assert len([n for n in offered if not things[n][1]]) >= 5          # and plenty of funny ones


def test_the_ledge_youngest_see_fewer_pictures_and_help_comes_sooner(page):
    things, young, every = page["ledge"]["things"], page["problems"]["ledge"]["young"], page["problems"]["ledge"]["offer"]
    assert set(young) < set(every) and 8 <= len(young) <= 12 and len(every) == 18
    for level, row in ledge_levels(page).items():
        want = young if level <= 5 else every
        assert all(sorted(c) == sorted(want) for c in row["choices"]), level
        assert len({tuple(c) for c in row["choices"]}) > 1
        assert row["hintAfter"] == (2 if level <= 5 else 3)
    assert {n for n in young if things[n][1]} >= {"a ladder", "a slide", "a trampoline", "a helicopter"}
    assert {n for n in young if not things[n][1]} >= {"a cat", "a car", "a snowman"}


def test_the_ledge_pictures_drawn_here_are_whole_pictures(page):
    import xml.etree.ElementTree as ET
    pics = page["ledge"]["pics"]
    assert set(pics) >= {"ladder", "rope", "slide", "trampoline", "balloon", "bounce"}
    for name, svg in pics.items():
        root = ET.fromstring(svg)                                          # (a picture that is not whole would not parse)
        assert root.tag.endswith("svg") and root.get("class") == "qm-rescue-svg" and root.get("viewBox") == "0 0 48 48", name
        assert root.get("aria-hidden") == "true" and len(list(root.iter())) > 2, name
    used = {pic for pic, *rest in page["ledge"]["things"].values()} | {pic for pic, label in page["ledge"]["hows"].values()}
    assert {pics["ladder"], pics["rope"], pics["slide"], pics["trampoline"], pics["balloon"], pics["bounce"]} <= used


def test_the_ledge_play_outs_are_painted_without_a_fault(page):
    plays = page["ledge"]["plays"]
    assert set(plays) == set(page["ledge"]["acts"])
    assert set(LEDGE_HELPS) | set(page["ledge"]["refused"].values()) | set(page["ledge"]["sillyAct"].values()) | {"spin", "cheer", "stay"} == set(plays)
    for kind, seen in plays.items():
        assert seen["paintBad"] == 0 and seen["unbalanced"] == 0, kind
        assert seen["frames"] > 50 and seen["calls"] > 100, kind
    assert page["ledge"]["unknownAct"] > 0
    for when, rock in page["ledge"]["settings"].items():                 # the rock, at any time of day
        assert rock == {"calls": rock["calls"], "bad": 0, "balanced": True} and rock["calls"] > 20, when


def test_what_helps_brings_him_down_off_the_rock(page):
    plays, ground, top = page["ledge"]["plays"], page["ledge"]["ledge"]["ground"], page["ledge"]["ledge"]["top"]
    for kind in LEDGE_HELPS:
        seen = plays[kind]
        assert seen["where"][0] == "top" and seen["where"][-1] == "down", (kind, seen["where"])
        assert seen["moods"] == ["stuck", "happy"], kind
        end = seen["end"]["man"]
        assert end["y"] == ground and end["x"] > 420 and end["rot"] == 0, kind     # on the sand, beside the rock, the right way up
    # each its own way down
    assert "climbing" in plays["climb"]["where"] and "sliding" in plays["slide"]["where"]
    assert "riding" in plays["fly"]["where"] and "floating" in plays["float"]["where"] and plays["float"]["strung"] > 50
    assert plays["bounce"]["minSq"] < 0.8 and plays["bounce"]["manBox"][1] < top[1]         # it squashes, and up he goes
    assert plays["fly"]["thingBox"][1] < 260                                                 # a flier goes up to him
    assert plays["climb"]["end"]["thing"]["rot"] < -0.1                                      # a ladder leans on the rock


def test_what_does_not_help_leaves_him_up_there(page):
    plays, top = page["ledge"]["plays"], page["ledge"]["ledge"]["top"]
    for kind in ("tired", "hiccup", "stuck", "honk", "beached", "flop", "melt", "blast", "stay", "spin", "cheer"):
        seen = plays[kind]
        assert seen["where"][-1] == "top" and seen["moods"] == ["stuck"], kind
        assert seen["end"]["man"]["y"] == top[1], kind
    # a way not allowed today gets him part of the way, and back he goes; a silly idea never moves him
    assert plays["tired"]["where"] == ["top", "climbing", "top"] and plays["hiccup"]["where"] == ["top", "air", "top"]
    for kind in ("stuck", "honk", "beached", "flop", "melt", "blast", "stay", "spin", "cheer"):
        assert plays[kind]["where"] == ["top"], kind
    assert plays["stuck"]["end"]["thing"]["y"] < top[1]                   # the cat ends up on top of the rock too
    assert plays["melt"]["end"]["thing"]["sq"] < 0.3                       # the snowman, a puddle
    assert plays["blast"]["thingBox"][1] < 0                               # the rocket, off the top of the picture


def test_the_ledge_lines_are_sentences_for_the_voice(page):
    ledge = page["problems"]["ledge"]
    lines = set(ledge["every"]) | set(ledge["theirs"])
    for row in ledge_levels(page).values():
        lines |= set(row["lines"]) | set(row["said"].values())
    assert len(lines) > 80
    for line in lines:
        assert len(line) <= 220 and A_LINE.match(line), line
        assert not C._blocked(line), line
        assert "{" not in line and "  " not in line, line
    every = " ".join(lines).lower()
    assert every.count("splendid") <= 1 and "the person" not in every and "my own the" not in every
    assert "lake" not in every and "swim" not in every and "nessie" not in every                # (nothing of the lake's)


def test_the_ledge_lines_made_ready_are_the_ones_the_professor_can_say(page):
    ledge = page["problems"]["ledge"]
    for level, row in ledge_levels(page).items():
        ready, banned = set(row["lines"]), set(row["banned"])
        offered = ledge["young"] if level <= 5 else ledge["offer"]
        for name in offered + [page["scribble"]]:
            assert row["said"][name] in ready, (level, name, row["said"][name])
        for how in LEDGE_HELPS:
            if how not in banned:
                assert row["said"]["mine:" + how] in ready, (level, how)
        assert row["said"]["mine:"] in ready
        assert row["plan"]["ask"] in ready and row["plan"]["yay"] in ready
        rules = [line for line in ready if line.startswith(("One rule", "Two rules"))]
        assert (len(rules) == 1) is bool(banned), level
        # with a rule, the drawing page says it again after what to do: that is made ready too
        assert any(line.startswith("Help him down! ") for line in ready) is bool(banned), level
        assert len(row["lines"]) == len(ready) and len(ready) < 45, level
        # what he says himself is in his own voice (the screen's): not made ready in the professor's
        assert not ready & set(ledge["theirs"]), level
        assert row["plan"]["thanks"] in ledge["theirs"]


def test_the_professors_own_ladder_and_parachute(page):
    names = {one["name"] for one in page["lent"]}
    for level, row in ledge_levels(page).items():
        assert row["hint"] in names
    assert {"a ladder", "a parachute"} <= names                            # (each a drawing: see the test of the hat's above)


# ---- the judge's plainer question (doodle.py) ------------------------------------------------------

class Model:
    """The picture-reading model, made up: it picks `sees`, and everything it was asked is kept."""

    def __init__(self, sees="a boat"):
        self.sees, self.asked, self.fail = sees, [], False

    def __call__(self, url, body, timeout=0):
        self.asked.append((url, body))
        if self.fail:
            raise OSError("nobody there")
        return {"choices": [{"message": {"content": json.dumps({"shows": self.sees})}}]}


def judge(model=None, name="a-small-model"):
    model = model or Model()
    return Judge(engine=lambda: "http://engine.test", model=lambda: name, send=model), model


def told(body):
    out = []
    for message in body["messages"]:
        parts = message["content"] if isinstance(message["content"], list) else [{"type": "text", "text": message["content"]}]
        out += [p["text"] for p in parts if p.get("type") == "text"]
    return "\n".join(out)


def test_the_judge_names_a_drawing_from_the_pages_own_list():
    j, model = judge(Model("a boat"))
    assert j.which(PNG, ["a cat", "a boat", "a fish", "the sun"], 5) == {"shows": "a boat"}
    url, body = model.asked[0]
    assert url == "http://engine.test/v1/chat/completions"
    listed = body["response_format"]["json_schema"]["schema"]["properties"]["shows"]["enum"]
    assert listed == ["a boat", "a cat", "a fish", "the sun", SCRIBBLE]     # the list's own order, the scribble last
    words = told(body)
    assert "a boat; a cat; a fish; the sun; a scribble" in words
    # it is told nothing of the problem: no hat, no lake, nothing that would point at an answer
    assert not re.search(r"\b(hat|lake|fetch|help|rescue)\b", words, re.I)
    assert body["messages"][1]["content"][0]["image_url"]["url"] == PNG


def test_what_the_model_names_off_the_list_is_a_scribble():
    j, model = judge(Model("a unicorn"))
    assert j.which(PNG, ["a cat", "a boat"], 3) == {"shows": SCRIBBLE}


def test_nothing_is_judged_without_a_picture_a_list_a_judge_or_an_answer():
    j, model = judge()
    assert j.which("not a picture", ["a cat", "a boat"], 3) is None
    assert j.which(PNG, "a cat, a boat", 3) is None
    assert j.which(PNG, ["a cat"], 3) is None                           # one thing is not a choice
    assert j.which(PNG, ["a cat", "<b>bold</b>", SCRIBBLE], 3) is None   # nor is one, once the rest is let go
    assert model.asked == []
    off, unasked = judge(name="")
    assert off.which(PNG, ["a cat", "a boat"], 3) is None and unasked.asked == []
    failing, broken = judge()
    broken.fail = True
    assert failing.which(PNG, ["a cat", "a boat"], 3) is None


def test_a_sheet_nobody_drew_on_is_not_shown_to_the_model():
    j, model = judge()
    assert j.which(PNG, ["a cat", "a boat"], 0) == {"shows": SCRIBBLE}
    assert model.asked == []


def test_the_pages_list_is_tidied_before_the_model_sees_it():
    assert choices_of(["a boat", "a boat", " a   cat ", SCRIBBLE, 7, None, "x", "a dog!"]) == ["a boat", "a cat"]
    assert choices_of("a boat") == [] and choices_of(None) == []
    many = ["a thing number %s" % w for w in "abcdefghijklmnopqrstuvwxyz"]
    assert len(choices_of(many)) == WHICH_MOST


def test_the_route_judges_or_says_nothing(monkeypatch):
    class Request:
        def __init__(self, body):
            self.body = body

        async def json(self):
            if self.body is None:
                raise ValueError("not json")
            return self.body

    model = Model("a fishing rod")
    monkeypatch.setattr(api, "_judge", Judge(engine=lambda: "http://engine.test", model=lambda: "a-small-model", send=model))
    said = asyncio.run(api.api_doodle_which(Request({"image": PNG, "choices": ["a boat", "a fishing rod", "a cat"], "strokes": 4})))
    assert said == {"shows": "a fishing rod"}
    assert asyncio.run(api.api_doodle_which(Request(None))) == {}
    assert asyncio.run(api.api_doodle_which(Request(["not", "a", "drawing"]))) == {}
    assert asyncio.run(api.api_doodle_which(Request({"image": "nope", "choices": ["a boat", "a cat"]}))) == {}
    monkeypatch.setattr(api, "_judge", Judge(engine=lambda: "http://engine.test", model=lambda: "", send=model))
    assert asyncio.run(api.api_doodle_which(Request({"image": PNG, "choices": ["a boat", "a cat"], "strokes": 4}))) == {}
