"""Field Guide (static/js/fieldbook.js and fieldguide.js, run under Node): every fact it teaches checked
against a table of its own here, every round of many games at every level checked to have exactly one
right answer, every line it can say, and every picture it draws. Then the same for Field Guide as a
challenge of Cryptid Quest (QuestMinis.field): every form a chapter can ask for, at every level, and what
it answers the Quest."""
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
    "field": ["sun", "grass", "cricket", "frog", "snake"], "desert": ["sun", "cactus", "packrat", "rattlesnake", "hawk"],
}
ON_LAND = {"meadow", "savanna", "woods", "field", "desert"}
PRODUCERS, DECOMPOSERS = {"grass", "acorn", "algae", "cactus"}, {"mushroom", "bacteria", "worm"}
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
PICTURES = set("☀☝⛰✏✓✨➡⬅🌀🌋🌵🌻🌾🌿🍃🍄🍎🍖🍪🎋🐀🐁🐄🐅🐇🐈🐊🐋🐍🐎🐐🐑🐔🐖🐘🐙🐚🐛🐝🐟🐣🐦🐧🐨🐬🐸🐺🐻🐼🐾📎📔🔊🔨🔩🕷🥕🥚"
                "🦀🦁🦃🦅🦆🦈🦉🦊🦋🦌🦐🦑🦒🦓🦗🦘🦝🦠🦦🦨🦴🧲")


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
          "seal": "seals", "polarbear": "polar bears", "cricket": "crickets", "frog": "frogs", "packrat": "packrats", "rattlesnake": "rattlesnakes"}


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


# ==== Field Guide as a challenge of Cryptid Quest (QuestMinis.field) ===================================================

LOOK = {"deer": "hoof", "bear": "paw", "raccoon": "hand", "rabbit": "hop", "fox": "paw", "bird": "bird", "duck": "web", "frog": "hop", "skunk": "paw", "giant": "giant"}
WALK_AND_RUN = {"deer", "bear", "raccoon", "fox", "skunk", "giant"}           # the others hop, or are never asked
GIANTS = {"bigfoot", "yeti", "yowie", "skunkape", "yeren", "mawas"}
AGE = {"trilobite": 1, "ammonite": 2, "dinosaur": 3, "mammoth": 4}             # the order they first lived in
HARDNESS = {"talc": 1, "gypsum": 2, "fingernail": 2.5, "calcite": 3, "nail": 5.5, "quartz": 7}
PLACE_CHAIN = {**{p: "woods" for p in "woods forest pines".split()}, "farm": "field", **{p: "pond" for p in "pond lake swamp river".split()},
               **{p: "sea" for p in "sea ocean beach".split()}, **{p: "arctic" for p in "arctic snow ice".split()}, **{p: "desert" for p in "desert dunes".split()}}
GROUND = {**{p: "mud" for p in "lake swamp river pond".split()}, **{p: "snow" for p in "mountain snow arctic ice".split()}, **{p: "sand" for p in "beach desert dunes".split()}}
TASKS = {"tracks", "eats", "chain", "rock", "layers", "scratch", "pan", "geode", "auto"}
CONTRACT = {"done", "first", "tries", "score"}


@pytest.fixture(scope="module")
def quest():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "fieldquest_harness.js"), "6"], capture_output=True, text=True, timeout=300)
    assert done.returncode == 0, done.stderr[-3000:]
    got = json.loads(done.stdout)
    assert got["errors"] == [], got["errors"][:5]
    return got


def band(level):
    return max(b for b in (3, 5, 7, 9, 11) if b <= level)


def test_the_challenge_is_there_for_the_quest_with_a_title_for_every_task(quest):
    assert quest["field"] == "function"                                     # (QuizDex is not on the harness's page)
    assert set(quest["tasks"]) == TASKS and set(quest["titles"]) == TASKS
    assert set(quest["giants"]) == GIANTS and set(quest["tracks"]) | {"giant"} == set(LOOK)
    for title in quest["titles"].values():
        assert title[0] in PICTURES and A_LINE.match(title.split(" ", 1)[1] + ("" if title.endswith("?") else ".")), title


def test_every_challenge_is_short_and_is_the_task_asked_for(quest):
    plans = quest["plans"]
    assert len(plans) > 3000
    for p in plans:
        data = p["data"] or {}
        assert p["task"] == (data.get("task") if data.get("task") in TASKS else "auto"), p["data"]
        rounds = p["rounds"]
        assert 1 <= len(rounds) <= 3, p
        assert not set(p["extra"]) & CONTRACT, p["extra"]                   # what was found never hides the contract
        for r in rounds:
            assert r["task"] in TASKS - {"auto"} and (p["task"] == "auto" or r["task"] == p["task"]), r
            if p["level"] <= 5:                                                 # nothing to read for a player who cannot yet
                assert all(r["pics"]), (r["kind"], r["labels"])
        if p["task"] == "auto":
            tasks = [r["task"] for r in rounds]
            assert tasks == p["extra"]["tasks"] and len(tasks) == len(set(tasks)) == (2 if band(p["level"]) <= 5 else 3), p
            if p["extra"]["half"] == "living":
                assert set(tasks) <= {"tracks", "eats", "chain"}
            else:
                assert set(tasks) <= {"rock", "layers", "scratch", "pan", "geode"} and len(set(tasks) & {"pan", "geode"}) == 1, tasks
            if data.get("half") in ("living", "rocks"):
                assert p["extra"]["half"] == data["half"]


def test_whose_tracks_which_way_and_walked_or_ran(quest):
    seen = Counter()
    for p in quest["plans"]:
        data, level = p["data"] or {}, p["level"]
        for r in p["rounds"]:
            if r["kind"] not in ("whose", "way", "gait"):
                continue
            t = r["trail"]
            seen[(r["kind"], t["animal"], t["gait"], t["dir"], t["ground"])] += 1
            ground = data["ground"] if data.get("ground") in ("soil", "mud", "snow", "sand") else GROUND.get(p["place"] or data.get("place"), "soil")
            assert t["ground"] == ground, (p["place"], data, t)                    # what the prints are pressed in
            assert t["dir"] in ("left", "right") and (t["gait"] == "walk" or t["animal"] in WALK_AND_RUN), t
            if r["kind"] == "whose":
                assert r["answer"] == t["animal"] and r["choices"].count(t["animal"]) == 1 and len(set(r["choices"])) == len(r["choices"]), r
                assert len(r["choices"]) == (4 if level >= 9 else 3) and set(r["choices"]) <= set(LOOK), r
                if band(level) == 3:                                          # the smallest: prints that look nothing alike
                    assert len({LOOK[c] for c in r["choices"]}) == len(r["choices"]), r["choices"]
                if data.get("animal") in LOOK:
                    assert t["animal"] == data["animal"]
                elif data.get("animal") in GIANTS:
                    assert t["animal"] == "giant" and t["giant"] == data["animal"]
                elif level >= 9 and p["task"] == "tracks":
                    assert t["animal"] in WALK_AND_RUN                         # (so that there is a walk or a run to tell)
            elif r["kind"] == "way":
                assert level >= 6 and r["answer"] == t["dir"] and r["choices"] == ["left", "right"], r
            else:
                assert level >= 9 and t["animal"] in WALK_AND_RUN and r["answer"] == t["gait"] and r["choices"] == ["walk", "run"], r
                assert r["pics"] == ["gait:walk", "gait:stride" if t["animal"] == "giant" else "gait:run"], r["pics"]
        kinds = [r["kind"] for r in p["rounds"]]
        if p["task"] == "tracks":
            t = p["rounds"][0]["trail"]
            assert kinds == ["whose"] + (["way"] if level >= 6 else []) + (["gait"] if level >= 9 and t["animal"] in WALK_AND_RUN else []), (level, kinds)
            assert p["extra"] == {"animal": t["giant"] if t["animal"] == "giant" else t["animal"], "dir": t["dir"], "gait": t["gait"]}, p["extra"]
            for key in ("dir", "gait"):
                if key in data:
                    assert t[key] == data[key]
    assert {k[1] for k in seen} == set(LOOK) and {k[3] for k in seen} == {"left", "right"} and {k[4] for k in seen} == {"soil", "mud", "snow", "sand"}
    assert {k[2] for k in seen if k[0] == "gait"} == {"walk", "run"}


def test_the_food_chain_of_each_place_and_what_follows_it(quest):
    for p in quest["plans"]:
        if p["task"] != "chain":
            continue
        data, level = p["data"] or {}, p["level"]
        built = p["rounds"][0]
        assert built["kind"] == "chain", built
        cid = built["item"].split(":")[1]
        place = data.get("place") or p["place"]
        assert cid == PLACE_CHAIN[place] if place in PLACE_CHAIN else len(CHAINS[cid]) == 5, (place, cid)
        assert built["links"] == CHAINS[cid][:4 if band(level) <= 5 else 5], built
        assert sorted(built["tray"]) == sorted(built["links"][1:] + ([built["stray"]] if built["stray"] else [])) and bool(built["stray"]) == (level >= 9), built
        assert not built["stray"] or built["stray"] not in CHAINS[cid]
        assert p["extra"] == {"chain": built["links"]}
        if level >= 7:
            follow = p["rounds"][1]
            want = {7: {"producer"}, 9: {"role", "web"}, 11: {"web", "energy"}}[band(level)]
            assert len(p["rounds"]) == 2 and follow["kind"] in want, follow
            if follow["kind"] in ("producer", "role", "energy"):
                assert follow["chain"] == CHAINS[cid], follow                  # about the chain just built
            assert right_ones(follow) == [follow["answer"]], (follow["kind"], follow["item"], follow["choices"], follow["answer"])
        else:
            assert len(p["rounds"]) == 1


def test_every_other_challenge_round_has_one_right_answer(quest):
    kinds = Counter()
    for p in quest["plans"]:
        level = p["level"]
        for r in p["rounds"]:
            kinds[r["kind"]] += 1
            if r["kind"] in ("whose", "way", "gait", "chain"):
                continue
            if r["kind"] in ("sort", "kinds"):
                truth = DIET if r["kind"] == "sort" else KIND
                assert all(answer == truth[i] for i, answer, _ in r["items"]) and {a for _, a, _ in r["items"]} <= set(r["baskets"]), r
                assert len({a for _, a, _ in r["items"]}) >= 2 and len({i for i, _, _ in r["items"]}) == len(r["items"]), r
                continue
            if r["kind"] == "layers":
                assert r["layers"] == sorted(r["layers"], key=AGE.get) and r["layers"][0] == "trilobite" and r["layers"][-1] == "mammoth", r
                assert len(r["layers"]) == (3 if band(level) <= 5 else 4) and sorted(r["choices"]) == sorted(r["layers"]), r
                assert r["form"] == ("oldest" if band(level) <= 5 else ("order" if band(level) >= 9 else r["form"])) and r["form"] in ("oldest", "youngest", "order")
                assert r["answer"] == {"oldest": r["layers"][0], "youngest": r["layers"][-1], "order": ",".join(r["layers"])}[r["form"]], r
                continue
            if r["kind"] == "scratch":
                hard, soft = r["pair"]
                assert HARDNESS[hard] > HARDNESS[soft] and r["answer"] == hard and r["soft"] == soft and sorted(r["choices"]) == sorted(r["pair"]), r
                continue
            assert len(set(r["choices"])) == len(r["choices"]) >= 2, r
            assert right_ones(r) == [r["answer"]], (r["kind"], r["item"], r["ask"], r["choices"], r["answer"])
        extra, first = p["extra"], p["rounds"][0]
        if p["task"] == "eats":
            assert extra == {"animals": [i for i, _, _ in first["items"]]} and first["kind"] == "sort"
            assert len(p["rounds"]) == (1 if band(level) <= 5 else 2) and all(r["kind"] in ("teeth", "eyes") for r in p["rounds"][1:])
        if p["task"] == "rock":
            assert extra == {"rocks": [i for i, _, _ in first["items"]]} and len(p["rounds"]) == (2 if band(level) >= 9 else 1)
            assert all(r["item"].startswith("from:") for r in p["rounds"][1:])
            assert len(first["items"]) == (2 if band(level) == 3 else 3), first["items"]
        if p["task"] == "layers":
            assert extra == {"oldest": "trilobite"}
        if p["task"] == "pan":                                                 # (a story's lock: an old key in the pan too)
            assert extra == {"gold": first["flecks"], **({"key": True} if (p["data"] or {}).get("find") == "key" else {})}, extra
            assert first["item"] == ("pan:why" if band(level) >= 9 else "pan:count")
        if p["task"] == "geode":
            assert extra == {"quartz": True} and first["kind"] == "geode"
        if p["task"] == "scratch":
            assert [r["kind"] for r in p["rounds"]] == (["scratch"] if band(level) <= 5 else ["hard", "hard"]), p["rounds"]
    for kind in ("whose", "way", "gait", "sort", "teeth", "eyes", "chain", "producer", "role", "web", "energy", "kinds", "rockq", "layers", "scratch", "hard", "pan", "geode"):
        assert kinds[kind] > 0, kind


def test_every_challenge_line_is_plain_and_short(quest):
    lines = quest["lines"]
    assert len(lines) > 400
    for where, text in lines:
        assert len(text) <= 160, (where, text)
        assert (A_NAME if where.endswith(".name") else A_LINE).match(text), (where, text)
        assert "undefined" not in text and "NaN" not in text and "  " not in text and not set(text) & set("{}|"), (where, text)


def test_the_challenge_answers_the_quest_as_agreed(quest):
    runs = quest["runs"]
    assert len(runs) > 400
    for run in runs:
        got, n, how = run["got"], run["n"], run["how"]
        assert 1 <= n <= 3, run["data"]
        if how in ("leave", "null"):
            assert got == {"done": False} and run["rounds"] == 1 and run["finished"] is None, (how, got)
            continue
        extra = {k: v for k, v in got.items() if k not in CONTRACT}
        assert got["done"] is True and set(got) >= CONTRACT, got
        if how == "right":
            assert got["first"] is True and got["tries"] == n and got["score"] == 100, got
            assert run["finished"] == [run["plan"]["outro"], run["plan"]["cheer"]] and run["plan"]["cheer"], run["finished"]
        else:
            misses = [1 + i % 2 for i in range(n)]
            helps = sum(1 for i in range(n) if i % 2 == 1)
            assert got["first"] is False and got["tries"] == n + sum(misses), got
            assert got["score"] == max(10, min(100, round(100 * (0.5 * (n - helps) + 0.25 * helps) / n))), got
            assert run["varied"] > 0 and not run["plan"]["cheer"]                # (the Quest's own picker, even one that fails now and then)
        assert extra or (run["data"] or {}).get("task") == "scratch", run["data"]     # (what was found, for the story: all but the scratch test)
        plan = run["plan"]
        first = run["told"][0]
        assert first == (plan["theme"] or plan["intro"]), (first, plan)        # the story's line first, then the professor's
        made = set(run["ahead"])
        for line in [plan["intro"], plan["outro"]] + ([plan["theme"]] if plan["theme"] else []):
            assert line in made, line
        for settled in run["settled"]:
            for line in [settled["say"], settled["praise"], settled["help"]] + ([settled["miss"]] if settled["miss"] else []) + list(settled["wrong"].values()) + list(settled["along"].values()):
                assert line in made, line                                       # everything it will say was made ready first
        for line in made:
            assert len(line) <= 160 and (A_LINE.match(line) or A_NAME.match(line)) and not set(line) & set("{}|"), line


def test_the_trails_show_which_way_it_went_and_whether_it_ran(quest):
    marks, gaits = quest["marks"], quest["gaits"]
    assert set(gaits) == set(LOOK) and {a for a, runs in gaits.items() if runs} == WALK_AND_RUN
    for t in quest["trails"]:
        root = ET.fromstring(t["svg"])
        assert root.tag.endswith("svg") and root.get("viewBox") == "0 0 600 200", t["animal"]
        assert ("scale(-1 1)" in t["svg"]) == (t["dir"] == "left"), (t["animal"], t["dir"])
    gap = lambda ms: max(b - a for a, b in zip(sorted(m[0] for m in ms), sorted(m[0] for m in ms)[1:]))   # noqa: E731
    for animal in LOOK:
        walk, run = marks[f"{animal}:walk"], marks[f"{animal}:run"]
        assert len(walk) >= 6 and all(40 <= m[0] <= 560 and 40 <= m[1] <= 160 for m in walk + run), animal
        assert not any(m[5] for m in walk), animal
        if animal not in WALK_AND_RUN:
            assert run == walk, animal                                          # it is never asked, and is drawn walking
            continue
        assert len(run) < len(walk) and gap(run) >= 1.8 * gap(walk), (animal, gap(run), gap(walk))
        if animal != "giant":
            assert len(run) % 4 == 0 and len(run) >= 8, animal                  # bunches of four, at least two of them
    for animal, ahead in (("rabbit", "hind"), ("frog", "front")):              # a rabbit's back feet land in front; a frog's behind
        bunch = sorted(marks[f"{animal}:walk"][:4], key=lambda m: m[0])
        assert [m[2] for m in bunch][-1] == ahead and [m[2] for m in bunch][0] != ahead, (animal, bunch)
    for m in marks["giant:walk"] + marks["giant:run"]:
        assert m[4] == (m[1] < 100)                                             # on two feet: the left foot is the right one mirrored
    for m in marks["duck:walk"]:
        assert (m[3] > 0) == (m[1] < 100)                                       # a duck's toes turn in


def test_every_picture_of_a_challenge_is_drawn_whole(quest):
    pictures = quest["pictures"]
    for key in ("track:deer", "track:giant", "fossil:trilobite", "fossil:mammoth", "gait:walk", "gait:run", "gait:stride", "friend:bigfoot"):
        assert key in pictures
    for key, drawn in pictures.items():
        root = ET.fromstring(drawn)
        if key.startswith("friend:"):                                           # Cryptid Corner draws the friend on the page
            assert root.tag == "canvas" and root.get("data-friend") == key.split(":")[1] in GIANTS, key
        elif ":" in key:
            assert root.tag.endswith("svg") and root.get("viewBox") and len(list(root.iter())) > 1, key
        else:
            assert root.tag == "span" and set(root.text.replace("️", "")) <= PICTURES, key
    for drawn in quest["cliffs"]:
        assert ET.fromstring(drawn).tag.endswith("svg")
