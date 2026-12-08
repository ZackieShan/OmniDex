"""Field Guide (static/js/fieldbook.js and fieldguide.js, run under Node): every fact it teaches checked
against a table of its own here, every round of many games at every level checked to have exactly one
right answer, every line it can say, and every picture it draws."""
import json
import os
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import api  # noqa: E402
import badges  # noqa: E402
import quizdex  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")
FILES = [ROOT / "static" / "js" / "fieldbook.js", ROOT / "static" / "js" / "fieldguide.js", ROOT / "static" / "css" / "fieldguide.css"]

# ---- what is true, written out here and not read from the game ----------------------------------
DIET = {
    **{a: "plant" for a in "rabbit deer cow horse giraffe elephant koala caterpillar sheep zebra kangaroo goat bee butterfly".split()},
    **{a: "meat" for a in "lion tiger wolf shark owl eagle snake frog spider crocodile polarbear cat dolphin penguin octopus otter".split()},
    **{a: "both" for a in "bear raccoon pig chicken skunk turkey".split()},
}
# the foods on offer that each animal really eats (a food question's right answer is one of these, and its
# wrong answers none of them)
EATS = {
    "rabbit": {"grass", "carrot", "leaves", "apple"}, "deer": {"leaves", "acorn", "grass", "apple"}, "cow": {"grass", "grain"},
    "horse": {"grass", "apple", "carrot", "grain"}, "giraffe": {"leaves"}, "elephant": {"grass", "leaves", "apple"}, "koala": {"leaves"},
    "caterpillar": {"leaves"}, "sheep": {"grass", "grain"}, "zebra": {"grass"}, "kangaroo": {"grass", "leaves"},
    "goat": {"grass", "leaves", "grain", "apple"}, "bee": {"flowers"}, "butterfly": {"flowers"},
    "lion": {"zebra", "deer"}, "tiger": {"deer"}, "wolf": {"deer"}, "shark": {"fish", "seal", "squid"}, "owl": {"mouse"},
    "crocodile": {"fish", "zebra", "deer"}, "polarbear": {"seal", "fish"}, "cat": {"mouse", "fish"}, "eagle": {"fish"},
    "snake": {"mouse", "egg", "frog"}, "frog": {"bugs"}, "spider": {"bugs"}, "dolphin": {"fish", "squid"},
    "penguin": {"fish", "krill", "squid"}, "octopus": {"crab", "fish"}, "otter": {"fish", "crab", "frog"},
}
EYES = {"side": {"rabbit", "deer", "cow", "horse", "giraffe", "sheep", "zebra", "kangaroo", "goat"}, "front": {"lion", "tiger", "wolf", "owl", "cat"}}
CHAINS = {
    "meadow": ["sun", "grass", "rabbit", "fox"], "savanna": ["sun", "grass", "zebra", "lion"], "ocean": ["sun", "algae", "krill", "whale"],
    "woods": ["sun", "acorn", "mouse", "snake", "hawk"], "pond": ["sun", "algae", "tadpole", "fish", "heron"],
    "sea": ["sun", "algae", "smallfish", "bigfish", "shark"], "arctic": ["sun", "algae", "fish", "seal", "polarbear"],
    "field": ["sun", "grass", "cricket", "frog", "snake"],
}
ON_LAND = {"meadow", "savanna", "woods", "field"}
PRODUCERS, DECOMPOSERS = {"grass", "acorn", "algae"}, {"mushroom", "bacteria", "worm"}
KIND = {
    **{r: "igneous" for r in "pumice obsidian granite basalt".split()},
    **{r: "sedimentary" for r in "sandstone limestone chalk shale coal".split()},
    **{r: "metamorphic" for r in "marble slate quartzite gneiss".split()},
}
PARENT = {"marble": "limestone", "slate": "shale", "quartzite": "sandstone", "gneiss": "granite"}
MOHS = {"talc": 1, "gypsum": 2, "calcite": 3, "fluorite": 4, "apatite": 5, "feldspar": 6, "quartz": 7, "topaz": 8, "corundum": 9, "diamond": 10}
TOOLS = {"fingernail": 2.5, "coin": 3.5, "nail": 5.5}
METAL_RIGHT = {                                    # for each question about metals, every metal that would be a right answer
    "magnet": {"iron"}, "shiny": {"gold", "platinum"}, "rust": {"iron"}, "wires": {"copper"}, "green": {"copper"},
    "best": {"silver"}, "black": {"silver"}, "rare": {"platinum"}, "precious": {"gold", "silver", "platinum"},
}
CYCLE = ["magma", "igneous", "sediment", "sedimentary", "metamorphic"]
TURNS = ["Cooling and hardening", "Weathering and erosion", "Pressing and cementing", "Heat and squeezing", "Melting"]
# what the recorded voice is given: plain words and punctuation, a capital first, a stop last
A_LINE = re.compile(r"^[A-Z0-9][A-Za-z0-9 ,.'!?:%\-]*[.!?]$")
A_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 ,.'\-]*$")
# every picture the game shows, each from Unicode 12 or before (the wall tablet's pictures stop there)
PICTURES = set("☀⛰✏✓🌀🌋🌻🌾🌿🍃🍄🍎🍖🍪🎋🐁🐄🐅🐇🐈🐊🐋🐍🐎🐐🐑🐔🐖🐘🐙🐚🐛🐝🐟🐣🐧🐨🐬🐸🐺🐻🐼🐾📎📔🔊🔨🔩🕷🥕🥚🦀🦁🦃🦅🦈🦉🦊🦋🦌🦐🦑🦒🦓🦗🦘🦝🦠🦦🦨🧲")


@pytest.fixture(scope="module")
def made():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "fieldguide_harness.js"), "40"], capture_output=True, text=True, timeout=300)
    assert done.returncode == 0, done.stderr[-3000:]
    got = json.loads(done.stdout)
    assert got["errors"] == [], got["errors"][:5]
    return got


# ---- the game on the shelf ---------------------------------------------------------------------------------

def test_it_is_a_science_game_for_every_age_with_five_steps(made):
    game = made["game"]
    assert len(game) == 1
    g = game[0]
    assert (g["id"], g["title"], g["icon"], g["subject"], g["min"], g["max"], g["steps"]) == ("fieldguide", "Field Guide", "🐾", "science", 3, 14, [3, 5, 7, 9, 11])
    assert 40 <= len(g["blurb"]) <= 95 and g["start"] == "function"
    assert "fieldguide" in api.GAMES and badges.SUBJECT_OF["fieldguide"] == "science"
    assert {"nature", "rocks"} <= set(quizdex.SKILLS)


# ---- the facts ----------------------------------------------------------------------------------------------

def test_every_animal_eats_what_it_really_eats(made):
    book = made["book"]
    assert {a["id"]: a["diet"] for a in book["animals"]} == DIET
    for a in book["animals"]:
        assert set(a["foods"]) <= EATS.get(a["id"], set()), a["id"]                     # what it is shown eating, it eats
        if a["eyes"]:
            assert a["id"] in EYES[a["eyes"]], a["id"]
    for food in book["notForPlantEaters"]:                                                # the wrong answers are surely wrong
        assert book["foods"][food][3] == "animal" and not any(food in EATS[a] for a, d in DIET.items() if d == "plant"), food
    for food in book["notForMeatEaters"]:
        assert book["foods"][food][3] == "plant" and not any(food in EATS[a] for a, d in DIET.items() if d == "meat"), food


def test_the_food_chains_and_what_each_link_is(made):
    book = made["book"]
    assert {c["id"]: c["links"] for c in book["chains"]} == CHAINS
    assert {c["id"] for c in book["chains"] if c["land"]} == ON_LAND
    things = book["things"]
    for chain in CHAINS.values():
        assert things[chain[0]][4] == "sun" and things[chain[1]][4] == "plant" and chain[1] in PRODUCERS
        assert all(things[x][4] == "animal" for x in chain[2:])
    assert set(book["decomposers"]) == DECOMPOSERS and all(things[d][4] == "decomposer" for d in DECOMPOSERS)
    assert not set(book["strays"]["land"]) & {x for c in ON_LAND for x in CHAINS[c]}           # a stray card is from across the shore
    assert not set(book["strays"]["water"]) & {x for c in set(CHAINS) - ON_LAND for x in CHAINS[c]}


def test_the_rocks_the_scale_of_hardness_and_the_metals(made):
    book = made["book"]
    assert {r: v[0] for r, v in book["rocks"].items()} == KIND
    assert {r: v[2] for r, v in book["rocks"].items() if v[2]} == PARENT
    assert dict(book["mohs"]) == MOHS and [m for m, _ in book["mohs"]] == sorted(MOHS, key=MOHS.get)
    assert {k: v[1] for k, v in book["tools"].items()} == TOOLS
    assert set(book["kinds"]) == {"igneous", "sedimentary", "metamorphic"} and book["cycle"] == CYCLE and book["turns"] == TURNS
    assert {m: v[1] for m, v in book["metals"].items()} == {"gold": True, "silver": True, "platinum": True, "copper": False, "iron": False}
    for qid, _, _, right, wrong in book["metalQs"]:
        assert not set(wrong) & METAL_RIGHT[qid], qid                                    # no wrong answer is also right
        assert (set(METAL_RIGHT[qid]) if right == "precious" else {right}) <= METAL_RIGHT[qid]
    assert {m[0] for m in book["magnetic"]} == {"clip", "bolt", "nail"} and not {m[0] for m in book["notMagnetic"]} & {"clip", "bolt", "nail"}
    facts = " ".join(v[3] for v in book["rocks"].values()) + " ".join(v[2] for v in book["metals"].values())
    for said in ("cooled so fast it turned into natural glass", "floats on water", "plants that grew in swamps", "tiny shells of sea plankton",
                 "Statue of Liberty", "better than any other metal", "rarer than gold", "a magnet picks it up"):
        assert said in facts, said


# ---- every round, exactly one right answer --------------------------------------------------------------------

def right_ones(r):
    """The choices that are right by the facts above (for a round with choices)."""
    kind, item, ch = r["kind"], r["item"], r["choices"]
    tail = item.split(":")[-1]
    if kind == "food":
        return [c for c in ch if c in EATS[tail]]
    if kind == "pick":
        want = "both" if "plants and meat" in r["ask"] else ("plant" if "only plants" in r["ask"] else "meat")
        return [c for c in ch if DIET[c] == want]
    if kind in ("producer",) or item == "role:producer":
        return [c for c in ch if c in PRODUCERS]
    if item == "role:decomposer":
        return [c for c in ch if c in DECOMPOSERS]
    if kind == "role":
        at = {"role:eater": 2, "role:second": 3, "role:top": 4}[item]
        return [c for c in ch if c == r["chain"][at]]
    if kind == "web":
        return [c for c in ch if c == {"prey": "less", "plant": "grow", "hunter": "more"}[item.split(":")[1]]]
    if kind == "energy":
        if item == "energy:why":
            return [c for c in ch if c == "tenth"]
        chain = CHAINS[next(k for k, v in CHAINS.items() if v == r["chain"])]
        to = next(i for i in (2, 3, 4) if r["ask"].endswith(f"reaches the {PLURAL[chain[i]]}?"))
        return [c for c in ch if int(c) == 10000 // 10 ** (to - 1)]
    if kind == "teeth":
        return [c for c in ch if c == {"sharp": "meat", "flat": "plant", "mixed": "both"}[tail]]
    if kind == "eyes":
        return [c for c in ch if c in EYES[tail]]
    if kind == "tricky":
        return [c for c in ch if c == {"panda": "bamboo", "fox": "both"}[tail]]
    if kind == "pan":
        return [c for c in ch if (c == "heavy" if tail == "why" else int(c) == r["flecks"])]
    if kind == "geode":
        return [c for c in ch if c == ("water" if tail == "how" else "quartz")]
    if kind == "float":
        return [c for c in ch if c == "pumice"]
    if kind == "magnet":
        return [c for c in ch if c in {"clip", "bolt", "nail"}]
    if kind in ("goldfind", "streak"):
        return [c for c in ch if c == "gold"]
    if kind == "metal":
        return [c for c in ch if c in METAL_RIGHT[tail]]
    if kind == "rockq":
        if item == "rock:glass":
            return [c for c in ch if c in {"obsidian", "pumice"}]               # (pumice is volcanic glass too: it is never offered beside it)
        if item == "rock:floats":
            return [c for c in ch if c == "pumice"]
        if item == "rock:fossils":
            return [c for c in ch if c == "sedimentary"]
        if item == "rock:coal":
            return [c for c in ch if c == "plants"]
        if item == "rock:chalk":
            return [c for c in ch if c == "shells"]
        if item == "rock:marble":
            return [c for c in ch if PARENT.get(c) == "limestone"]
        if item == "rock:slate":
            return [c for c in ch if c in {"slate", "shale"}]                   # (shale splits too: it is never offered beside it)
        if item.startswith("kind:"):
            return [c for c in ch if c == KIND[tail]]
        if item.startswith("from:"):
            return [c for c in ch if c == PARENT[tail]]
    if kind == "cycle":
        return [c for c in ch if c == (CYCLE[r["gap"]] if r["gap"] is not None else TURNS[r["arrow"]])]
    if kind == "grains":
        return [c for c in ch if c == {"granite": "slow", "obsidian": "fast"}[tail]]
    if kind == "hard":
        if item == "mohs:soft":
            return [c for c in ch if MOHS[c] == min(MOHS[x] for x in ch)] if min(MOHS[x] for x in ch) == 1 else []
        if item == "mohs:hard":
            return [c for c in ch if MOHS[c] == 10]
        if item.startswith("nail:"):
            return [c for c in ch if c == ("yes" if MOHS[tail] < TOOLS["fingernail"] else "no")]
        if item.startswith("tool:"):
            return [c for c in ch if MOHS[c] < TOOLS[tail]]
        if item.startswith("mohsn:"):
            return [c for c in ch if int(c) == MOHS[tail]]
        return [c for c in ch if MOHS[c] > MOHS[tail]]
    raise AssertionError("a round of an unknown kind: " + kind)


PLURAL = {"rabbit": "rabbits", "fox": "foxes", "zebra": "zebras", "lion": "lions", "krill": "krill", "whale": "whales", "mouse": "mice", "snake": "snakes",
          "hawk": "hawks", "tadpole": "tadpoles", "fish": "fish", "heron": "herons", "smallfish": "small fish", "bigfish": "big fish", "shark": "sharks",
          "seal": "seals", "polarbear": "polar bears", "cricket": "crickets", "frog": "frogs"}


def test_every_round_of_every_game_has_exactly_one_right_answer(made):
    rounds = made["rounds"]
    assert len(rounds) == 12 * 3 * 40 * 8
    for r in rounds:
        assert len(r["item"]) <= quizdex.ITEM_LENGTH and r["skill"] == ("nature" if r["part"] == "living" else "rocks"), r
        if r["kind"] in ("sort", "kinds"):
            truth = DIET if r["kind"] == "sort" else KIND
            assert all(answer == truth[i] for i, answer, _ in r["items"]), r
            assert len({a for _, a, _ in r["items"]}) >= 2 and {a for _, a, _ in r["items"]} <= set(r["baskets"]), r
            assert len({i for i, _, _ in r["items"]}) == len(r["items"]) and all(len(m) <= quizdex.ITEM_LENGTH for _, _, m in r["items"]), r
            continue
        if r["kind"] == "chain":
            chain = CHAINS[r["item"].split(":")[1]]
            assert r["links"] == chain, r
            assert sorted(r["tray"]) == sorted(chain[1:] + ([r["stray"]] if r["stray"] else [])), r
            assert not r["stray"] or r["stray"] not in chain, r
            continue
        assert len(set(r["choices"])) == len(r["choices"]) >= 2, r
        right = right_ones(r)
        assert right == [r["answer"]], (r["kind"], r["item"], r["ask"], r["choices"], r["answer"], right)


def test_what_each_level_is_dealt(made):
    rounds, book = made["rounds"], made["book"]
    band = lambda level: max(b for b in (3, 5, 7, 9, 11) if b <= level)   # noqa: E731
    seen = Counter((band(r["level"]), r["part"], r["kind"]) for r in rounds)
    for b in (3, 5, 7, 9, 11):                                            # every kind each band has, it deals
        for kind in book["living"][str(b)]:
            assert seen[(b, "living", kind)] > 0, (b, kind)
        for kind in book["stones"][str(b)]:
            assert seen[(b, "rocks", kind)] > 0, (b, kind)
    for r in rounds:
        b = band(r["level"])
        assert r["kind"] in book["living" if r["part"] == "living" else "stones"][str(b)], r
        if r["level"] <= 5:                                               # nothing to read for a player who cannot yet: every choice is a picture
            assert all(r["pics"]), (r["kind"], r["labels"])
        if r["kind"] == "sort":
            assert r["baskets"] == (["plant", "meat"] if b == 3 else ["plant", "meat", "both"]), r
        if r["kind"] == "chain":
            assert len(r["links"]) == (4 if b == 5 else 5) and bool(r["stray"]) == (b >= 9), r
        if r["kind"] == "hard":
            assert any("(" in label for label in r["labels"]) == (b >= 9 and not r["item"].startswith(("nail:", "mohsn:"))), r
        if r["kind"] in ("food", "pick", "sort"):
            assert all(book["animals"][[a["id"] for a in book["animals"]].index(i)]["from"] <= r["level"] for i in r["choices"] + [x[0] for x in r["items"]] if i in DIET), r
    games = Counter(r["game"] for r in rounds)
    assert set(games.values()) == {8}
    for game in games:                                                   # a mixed game takes turns, living things first
        parts = [r["part"] for r in rounds if r["game"] == game]
        if ":both:" in game:
            assert parts == ["living", "rocks"] * 4


def test_what_was_missed_comes_back_more_and_what_is_known_less(made):
    m = made["missed"]
    assert m["missed"] > 3 * m["plain"] > 0 and m["known"] <= m["plain"]


# ---- what it says -------------------------------------------------------------------------------------------------

def test_every_line_is_plain_words_and_160_characters_at_most(made):
    lines = made["lines"]
    assert len(lines) > 400
    for where, text in lines:
        assert len(text) <= 160, (where, text)
        if where.endswith((".name", ".show")):
            assert A_NAME.match(text), (where, text)
        else:
            assert A_LINE.match(text), (where, text)
        assert "undefined" not in text and "NaN" not in text and "  " not in text, (where, text)


# ---- what it shows ------------------------------------------------------------------------------------------------

def test_every_picture_is_one_the_tablet_has_or_one_it_draws(made):
    for path in FILES:
        text = path.read_text().replace("️", "")
        shown = {c for c in text if 0x2600 <= ord(c) <= 0x27BF or 0x1F000 <= ord(c) <= 0x1FAFF or 0x2B00 <= ord(c) <= 0x2BFF}
        assert shown <= PICTURES, (path.name, sorted(shown - PICTURES))
        assert "‍" not in text, path.name                           # no joined pictures (newer than the tablet)
    newer = {c for c in PICTURES if 0x1FA70 <= ord(c) <= 0x1FAFF}
    assert not newer
    pictures = made["pictures"]
    assert len(pictures) > 100
    for key, drawn in pictures.items():
        root = ET.fromstring(drawn)                                       # every drawing is whole
        if ":" in key:
            assert root.tag.endswith("svg") and root.get("viewBox") and len(list(root.iter())) > 1, key
        else:
            assert root.tag == "span" and root.text and root.text.replace("️", "") and set(root.text.replace("️", "")) <= PICTURES, key
    plain = lambda s: re.sub(r"fg[a-z][a-z0-9]+", "ID", s)               # noqa: E731
    for twice in made["again"].values():                                  # a rock looks the same every time it is drawn
        assert plain(twice[0]) == plain(twice[1])


def test_the_journal_has_a_page_for_everything_there_is_to_find(made):
    j, book = made["journal"] if "journal" in made else made["book"]["journal"], made["book"]
    assert [e["id"] for e in j["animals"]] == [a["id"] for a in book["animals"]]
    assert {e["id"] for e in j["chains"]} == {x for c in CHAINS.values() for x in c[1:]} - set(DIET) | DECOMPOSERS | {"panda"}
    assert {e["id"] for e in j["rocks"]} == set(KIND) | set(MOHS) | {"gold", "silver", "platinum", "copper", "iron", "pyrite"}
    keys = [e["key"] for page in j.values() for e in page]
    assert len(keys) == len(set(keys))
    assert all(e["fact"] and e["pic"] for page in j.values() for e in page)
    found = {k for r in made["rounds"] for k in r["sees"]}
    assert found <= set(keys) and len(found) > 0.9 * len(keys)            # nearly everything can be found by playing
