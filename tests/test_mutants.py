"""Mutant Maker: how traits are handed down (static/js/genes.js) and how they are drawn
(static/js/mutants.js), run under Node by tests/mutants_harness.js. Every answer a challenge
calls right is worked out again here, in Python, from the genes of everybody it shows."""
import itertools
import json
import os
import re
import shutil
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import api  # noqa: E402
import badges  # noqa: E402
import quizdex  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")

@pytest.fixture(scope="module")
def run():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "mutants_harness.js")], capture_output=True, text=True, timeout=180)
    assert done.returncode == 0, done.stderr[-800:]
    got = json.loads(done.stdout)
    assert got["errors"] == [], got["errors"][:6]
    return got


# ---- genes as the tests know them (worked out here, not taken from the game) -----------------

def gene_of(run, kind, gid):
    return next(g for g in run["kinds"][kind]["genes"] if g["id"] == gid)


def look(run, creature, gid):
    g = gene_of(run, creature["kind"], gid)
    n = sum(1 for a in creature["genes"][gid] if a == g["D"])
    if g["blend"]:
        return {2: "D", 1: "mid", 0: "r"}[n]
    return "D" if n else "r"


def key(run, creature, gid):
    g = gene_of(run, creature["kind"], gid)
    return {2: "DD", 1: "Dr", 0: "rr"}[sum(1 for a in creature["genes"][gid] if a == g["D"])]


def ways(run, p, q, gid, want):
    """Of the 4 ways two parents' copies of a gene can meet, how many give `want` (a look, or 'DD'/'Dr'/'rr')."""
    g = gene_of(run, p["kind"], gid)
    n = 0
    for a, b in itertools.product(p["genes"][gid], q["genes"][gid]):
        doms = (a == g["D"]) + (b == g["D"])
        k = {2: "DD", 1: "Dr", 0: "rr"}[doms]
        lk = ({2: "D", 1: "mid", 0: "r"}[doms] if g["blend"] else ("D" if doms else "r"))
        n += (k == want) if want in ("DD", "Dr", "rr") else (lk == want)
    return n


def must_carry(run, people, gid):
    """Every way the family could be, tried: who that looks dominant is a carrier in all of them."""
    at = {p["id"]: i for i, p in enumerate(people)}
    opts = [["rr"] if look(run, p, gid) == "r" else ["DD", "Dr"] for p in people]
    must = None
    for pick in itertools.product(*opts):
        ok = True
        for i, p in enumerate(people):
            if p["p"]:
                a, b = pick[at[p["p"][0]]], pick[at[p["p"][1]]]
                if not any("".join(sorted(x + y)) == "".join(sorted(pick[i])) for x in a for y in b):
                    ok = False
                    break
        if ok:
            carriers = {people[i]["id"] for i, g in enumerate(pick) if g == "Dr"}
            must = carriers if must is None else must & carriers
    return must or set()


def all_challenges(run):
    for level, games in run["deals"].items():
        for deal in games:
            for c in deal:
                yield int(level), c


# ---- the game on the shelf ---------------------------------------------------------------

def test_it_is_a_science_game_for_four_to_fourteen_with_five_steps(run):
    g = run["game"]
    assert g == {"id": "mutants", "title": "Mutant Maker", "icon": "🧬", "subject": "science", "min": 4, "max": 14,
                 "steps": [4, 6, 8, 10, 12], "blurb": g["blurb"]}
    assert run["steps"] == g["steps"]
    assert "mutants" in api.GAMES and badges.SUBJECT_OF["mutants"] == "science" and "genes" in quizdex.SKILLS
    page = (ROOT / "templates" / "index.html").read_text()
    assert page.index("js/genes.js") < page.index("js/mutants.js") and "css/mutants.css" in page


def test_the_kinds_are_monsters_and_real_teaching_examples(run):
    kinds = run["kinds"]
    assert run["labs"] == {"monster": ["monster"], "animal": ["pea", "gpig", "lab", "fly"]}
    for k, gene, dom, rec in [("pea", "flower", "purple flowers", "white flowers"), ("pea", "shape", "round seeds", "wrinkled seeds"),
                              ("pea", "seed", "yellow seeds", "green seeds"), ("pea", "height", "tall", "short"),
                              ("gpig", "coat", "black fur", "brown fur"), ("gpig", "hair", "short hair", "long hair"),
                              ("lab", "coat", "black fur", "chocolate fur"), ("fly", "wings", "normal wings", "tiny wings")]:
        g = gene_of(run, k, gene)
        assert (g["Dw"], g["rw"]) == (dom, rec), (k, gene)            # Mendel's peas and the textbook examples, dominant first
    for k in ("monster", "pea", "gpig", "lab", "fly"):
        letters = [x for g in kinds[k]["genes"] for x in (g["D"], g["r"])]
        assert len(letters) == len(set(letters)), k                    # every gene of a kind has letters of its own
        assert all(g["D"].isupper() and g["r"] == g["D"].lower() for g in kinds[k]["genes"]), k
        assert sum(1 for g in kinds[k]["genes"] if g["ray"]) == 1, k   # the ray changes one gene of each kind
    assert [g["blend"] for g in kinds["snap"]["genes"]] == ["incomplete"] and [g["blend"] for g in kinds["cattle"]["genes"]] == ["co"]
    assert kinds["gpig"]["sexes"] and kinds["lab"]["sexes"] and kinds["fly"]["sexes"]
    assert not kinds["monster"]["sexes"] and not kinds["pea"]["sexes"]  # pea flowers have both parts; monsters are made up


# ---- the rules of inheritance -----------------------------------------------------------------

def test_mendels_ratios_hold_over_many_babies(run):
    m, n = run["mendel"], run["mendel"]["n"]
    assert abs(m["carriers"]["r"] / n - 0.25) < 0.01                  # two carriers: 3 to 1
    assert abs(m["genotypes"]["Dr"] / n - 0.5) < 0.012 and abs(m["genotypes"]["DD"] / n - 0.25) < 0.01    # 1 : 2 : 1
    assert abs(m["testcross"]["r"] / n - 0.5) < 0.012                  # a test cross: 1 to 1
    assert m["pure"] == {"Dr": 2000}                                   # BB and bb: every baby is Bb
    peas = m["peas"]
    for kind, share in (("DD", 9 / 16), ("Dr", 3 / 16), ("rD", 3 / 16), ("rr", 1 / 16)):
        assert abs(peas[kind] / n - share) < 0.01, kind                # Mendel's 9 : 3 : 3 : 1
    assert abs(m["snap"]["mid"] / n - 0.5) < 0.012 and abs(m["snap"]["D"] / n - 0.25) < 0.01      # pink snapdragons: 1 red, 2 pink, 1 white
    assert m["stray"] == 0                                              # a copy always comes from a parent
    assert abs(m["sexes"]["f"] / 4000 - 0.5) < 0.04 and "none" not in m["sexes"]
    assert m["chances"] == {"BbxBb_r": [1, 4], "two_rr": [1, 16], "snap_mid": [2, 4]}


def test_the_ray_changes_one_copy_then_the_other(run):
    for k in ("monster", "pea", "gpig", "lab", "fly"):
        r = run["ray"][k]
        assert (r["first"], r["after1"], r["second"], r["after2"], r["third"], r["zapped"]) == ("hidden", "D", "shows", "r", "already", 2), k
    assert run["ray"]["snap"] == "none"


# ---- the challenges ------------------------------------------------------------------------------

def test_every_level_deals_eight_from_its_own_band_and_the_one_below(run):
    pool = run["pool"]
    for level, games in run["deals"].items():
        band = max(i for i, s in enumerate(run["steps"]) if int(level) >= s)
        allowed = set(pool[band]) | (set(pool[band - 1]) if band else set())
        for deal in games:
            assert len(deal) == 8, level
            assert {c["type"] for c in deal} <= allowed, (level, {c["type"] for c in deal} - allowed)
            assert len({c["item"] for c in deal}) == 8                 # never the same one twice in a game
            assert sum(1 for c in deal if c["type"] in ("selection", "tree", "epistasis")) <= 3
            assert [c["band"] for c in deal] == sorted(c["band"] for c in deal)    # the easier ones first
    seen = {c["type"] for _, c in all_challenges(run)}
    assert seen == set(run["types"])                                   # every kind of challenge is dealt somewhere
    assert {c["type"] for c in run["deals"]["4"][0]} <= {"predict", "makeit", "beads", "count"}


def test_every_challenge_has_a_right_answer_and_it_is_right(run):
    for level, c in all_challenges(run):
        t, ps, right = c["type"], c["parents"], c["right"]
        ids = [x["id"] for x in c["choices"]]
        assert right, (t, c["item"])
        if c["pick"] == "one":
            assert set(right) <= set(ids) and len(right) == 1 and c["isRight"] == right, (t, c["item"])
        main = run["kinds"][c["kind"]]["main"] if c["kind"] in run["kinds"] else None
        if t in ("predict", "beads"):
            if t == "beads":
                want = "r" if key(run, ps[0], main) == "rr" else "D"
            else:
                d = ways(run, ps[0], ps[1], main, "D")
                want = "D" if d == 4 else ("r" if d == 0 else "either")
            assert right == [want], (t, c["item"])
        elif t == "predict2":
            g1, g2 = c["genes"]
            want = "".join("D" if ways(run, ps[0], ps[1], g, "D") == 4 else "r" for g in (g1, g2))
            assert all(ways(run, ps[0], ps[1], g, "D") in (0, 4) for g in (g1, g2)) and right == [want]
        elif t == "count":
            n = sum(1 for b in c["babies"] if look(run, b, main) == "r")
            assert right == [str(n)] and len(c["babies"]) == 4
            for b in c["babies"]:                                      # every baby could come from these parents
                assert ways(run, ps[0], ps[1], main, key(run, b, main)) > 0
        elif t == "makeit":
            want = "D" if c["rule"] == "all-D" else "r"
            good = []
            for a, b in itertools.combinations(c["candidates"], 2):
                w = ways(run, a, b, main, want)
                if (c["rule"] == "could-r" and w > 0) or (c["rule"] != "could-r" and w == 4):
                    good.append(sorted([a["id"], b["id"]]))
            assert sorted(sorted(p) for p in right) == sorted(good) and 0 < len(good) < 6, (c["item"], good)
        elif t == "how":
            assert [key(run, p, main) for p in ps] == ["Dr", "Dr"] and look(run, c["babies"][0], main) == "r" and right == ["hidden"]
        elif t == "carrier":
            keys = [key(run, p, main) for p in ps]
            assert look(run, c["babies"][0], main) == "r"
            want = "both" if keys == ["Dr", "Dr"] else ("pa" if keys[0] == "Dr" else "pb")
            assert right == [want] and "rr" in keys + ["rr"]
        elif t == "punnett":
            sq = c["square"]
            assert sq["rows"] == ps[0]["genes"][main] and sq["cols"] == ps[1]["genes"][main]
            n_r, n_d, n_c = (ways(run, ps[0], ps[1], main, w) for w in ("r", "D", "Dr"))
            assert right[0] in {str(n_r), str(n_d), str(n_c)}
            if "hides" in c["ask"]:
                assert right == [str(n_c)]
            elif any(w in c["ask"] for w in ("pink", "white flowers", "brown pup", "chocolate", "tiny wings")):
                assert right == [str(n_r)], c["ask"]
            else:
                assert right == [str(n_d)], c["ask"]
        elif t == "letters":
            assert right == {"rec": ["rr"], "dom": ["both"], "kids": ["Dr"]}[c["item"].split(":")[2]]
            if c["item"].endswith("kids"):
                assert [key(run, p, main) for p in ps] == ["DD", "rr"]
        elif t == "testcross":
            seen_r = any(look(run, b, main) == "r" for b in c["babies"])
            assert key(run, ps[1], main) == "rr" and right == (["Dr"] if seen_r else ["prob"])
            for b in c["babies"]:
                assert ways(run, ps[0], ps[1], main, key(run, b, main)) > 0
        elif t == "mutation":
            if c["item"].endswith(":why"):
                assert right == ["hidden"] and key(run, ps[0], "glow") == "Dr"
            elif c["item"].endswith(":odds"):
                assert right == [str(ways(run, ps[0], ps[1], "glow", "r"))] == ["1"]
            else:
                g = c["genes"][0]
                assert ways(run, ps[0], ps[1], g, "r") == 0 and ways(run, ps[0], ps[1], g, "Dr") == 2 and right == ["no"]
        elif t == "tree":
            people = c["family"]["people"]
            must = must_carry(run, people, main)
            assert set(right) == must and must, c["item"]
            doms = {p["id"] for p in people if look(run, p, main) == "D"}
            assert set(ids) == doms and must != doms                   # a real puzzle: not simply every one that can be tapped
            for p in people:                                           # a real family: every baby could come from its parents
                if p["p"]:
                    a, b = (next(x for x in people if x["id"] == i) for i in p["p"])
                    assert ways(run, a, b, main, key(run, p, main)) > 0
        elif t == "two":
            options = {g: ways(run, ps[0], ps[1], g, "r") for g in c["genes"]}
            assert right[0] in {str(v) for v in options.values()} and 0 < int(right[0]) < 4
        elif t == "sq16":
            g1, g2 = c["square16"]["genes"]
            cells = c["square16"]["cells"]
            assert len(cells) == 4 and all(len(r) == 4 for r in cells)
            counts = {}
            for a1, a2 in itertools.product(ps[0]["genes"][g1], ps[0]["genes"][g2]):
                for b1, b2 in itertools.product(ps[1]["genes"][g1], ps[1]["genes"][g2]):
                    d1 = "D" if gene_of(run, c["kind"], g1)["D"] in (a1, b1) else "r"
                    d2 = "D" if gene_of(run, c["kind"], g2)["D"] in (a2, b2) else "r"
                    counts[d1 + d2] = counts.get(d1 + d2, 0) + 1
            assert int(right[0]) in counts.values() and sum(counts.values()) == 16
        elif t == "percent":
            d, r = (ways(run, ps[0], ps[1], main, w) for w in ("D", "r"))
            assert right[0] in (str(d * 25), str(r * 25))
        elif t == "exception":
            assert right == {"exception:snap": ["mid"], "exception:snap2": ["1"], "exception:roan": ["co"]}[c["item"]]
            if c["item"] == "exception:snap2":
                assert ways(run, ps[0], ps[1], "color", "r") == 1
        elif t == "selection":
            h = c["herd"]
            assert len(h) == 11 and h[-1]["white"] > h[0]["white"] + 3 and all(y["white"] + y["brown"] == 20 for y in h) and right == ["hide"]
        elif t == "epistasis":
            assert right in (["Ee"], ["cc"])
            if right == ["Ee"]:
                assert [key(run, p, "yellow") for p in ps] == ["Dr", "Dr"] and look(run, c["babies"][0], "yellow") == "r"
            else:
                assert key(run, ps[0], "albino") == "rr" and key(run, ps[0], "coat") == "DD"
        elif t == "fact":
            fact = next(f for f in run["facts"] if c["item"] == "fact:" + f["id"])
            assert next(x["text"] for x in c["choices"] if x["id"] == right[0]) == fact["right"]
        else:
            raise AssertionError("a challenge the tests do not know: " + t)


def test_a_two_gene_question_is_about_one_gene_and_its_chances(run):
    words = {"color": "pink baby", "horns": "no horns", "shape": "wrinkled seeds", "seed": "green seeds"}
    for _, c in all_challenges(run):
        if c["type"] != "two":
            continue
        ps = c["parents"]
        asked = [g for g in c["genes"] if words[g] in c["ask"]]
        assert len(asked) == 1, c["ask"]
        assert c["right"] == [str(ways(run, ps[0], ps[1], asked[0], "r"))]


def test_the_sixteen_squares_and_the_percents_answer_what_is_asked(run):
    for _, c in all_challenges(run):
        ps = c["parents"]
        if c["type"] == "sq16":
            g1, g2 = c["square16"]["genes"]
            want = c["item"].split(":")[2][:2]
            n = sum(1 for row in c["square16"]["cells"] for cell in row if "".join(cell["looks"]) == want)
            assert c["right"] == [str(n)] and str(n) in [x["id"] for x in c["choices"]]
            counts = {}
            for row in c["square16"]["cells"]:
                for cell in row:
                    counts["".join(cell["looks"])] = counts.get("".join(cell["looks"]), 0) + 1
            assert counts == ({"DD": 9, "Dr": 3, "rD": 3, "rr": 1} if not c["item"].endswith("t") else {"DD": 4, "Dr": 4, "rD": 4, "rr": 4})
        if c["type"] == "percent":
            main = run["kinds"][c["kind"]]["main"]
            want = c["item"][-1]
            assert c["right"] == [str(ways(run, ps[0], ps[1], main, want) * 25)]


def test_every_line_is_short_enough_to_be_said(run):
    texts = set()
    for _, c in all_challenges(run):
        texts.update([c["ask"], c["praise"], c["miss"], c["before"]] + [x["text"] for x in c["choices"]] + [x["say"] for x in c["choices"]])
        assert len(c["item"]) <= quizdex.ITEM_LENGTH, c["item"]
    texts.discard("")
    assert len(texts) > 300
    for t in texts:
        assert len(t) <= 160, t
    names = run["names"]["monster"] + run["names"]["pet"]
    assert len(set(names)) == len(names) and all(re.fullmatch(r"[A-Z][a-z]+", n) for n in names)


def test_the_words_read_well(run):
    d = run["describe"]
    assert d["monster"] == "a glowing pink monster with horns and one eye"
    assert d["pea"] == "a short pea plant with white flowers and wrinkled green seeds"
    assert d["gpig"] == "an albino guinea pig with long hair" and d["lab"] == ["a chocolate Labrador", "a yellow Labrador"]
    assert d["fly"] == "a black fruit fly with tiny wings and brown eyes"
    assert d["hidden"] == ["a hidden pink gene", "hidden genes for white flowers, wrinkled seeds and green seeds", ""]
    for _, c in all_challenges(run):
        for t in (c["ask"], c["praise"], c["miss"]):
            assert "  " not in t and " ." not in t and "a a " not in t and " an a" not in t.lower(), t
            assert not re.search(r"\ba [aeiou]", t) or re.search(r"\ba (one|use)", t), t


# ---- the labs ---------------------------------------------------------------------------------

def test_a_new_tree_has_every_look_of_every_gene_in_play(run):
    for k, tree in run["trees"].items():
        for level, t in tree["levels"].items():
            assert len(t["founders"]) == 4
            for gid in t["inPlay"]:
                looks = {look(run, c, gid) for c in t["founders"]}
                keys = {key(run, c, gid) for c in t["founders"]}
                assert looks == {"D", "r"} and "Dr" in keys, (k, level, gid)
            for g in run["kinds"][k]["genes"]:
                if g["id"] not in t["inPlay"]:                         # the rest are as everybody starts
                    base = g["D"] if g["fixed"] == "D" else g["r"]
                    assert all(c["genes"][g["id"]] == [base, base] for c in t["founders"]), (k, level, g["id"])
            if run["kinds"][k]["sexes"]:
                assert sorted(c["sex"] for c in t["founders"]) == ["f", "f", "m", "m"]
        assert tree["levels"]["4"]["inPlay"] == [run["kinds"][k]["main"]]       # the smallest players: one gene


def test_babies_go_below_their_parents_and_the_tree_has_limits(run):
    for k, tree in run["trees"].items():
        people = {c["id"]: c for c in tree["tree"]}
        for c in tree["tree"]:
            if c["p"]:
                a, b = people[c["p"][0]], people[c["p"][1]]
                assert c["gen"] == max(a["gen"], b["gen"]) + 1 and 0 <= c["gen"] <= 3
                for g in run["kinds"][k]["genes"]:
                    assert c["genes"][g["id"]][0] in a["genes"][g["id"]] and c["genes"][g["id"]][1] in b["genes"][g["id"]]
                if run["kinds"][k]["sexes"]:
                    assert (a["sex"], b["sex"]) == ("f", "m")          # the mom's copy first
        assert tree["tall"] == "tall" and tree["same"] == "same"
        assert tree["sexes"] == ("sexes" if run["kinds"][k]["sexes"] else "")
        assert tree["fills"] == [True, True, False] and tree["rowFull"] == 8    # eight to a row
        assert tree["newcomer"] and tree["newcomer"]["gen"] == 0


def test_a_kept_tree_is_looked_at_before_it_is_used(run):
    p = run["plain"]
    assert p["wrongKind"] is None and p["notATree"] == [None, None, None, None]
    assert "c1" not in p["badLetters"] and "c2" not in p["badLetters"]
    assert "c3" not in p["badRows"] and "c4" not in p["badRows"] and "c5" not in p["badRows"]
    assert p["badNames"] == ["No name", "No name"]
    assert p["lostParents"] == 0 and p["tooMany"] == 8


# ---- natural selection ------------------------------------------------------------------------

def test_on_the_snowy_hill_white_mice_usually_become_more_common(run):
    h = run["herd"]
    assert h["up"] / h["runs"] > 0.7 and h["mean"] > 8                  # chance plays its part, but the owl's choice wins
    flat = h["flat"]                                                     # when the owl sees both alike, nothing pushes either way
    assert len(flat) == 11


# ---- the drawings -----------------------------------------------------------------------------

def test_every_creature_every_cover_and_every_bead_draws(run):
    assert len(run["art"]) > 400
    for a in run["art"]:
        svg = ET.fromstring(a["svg"])
        assert svg.tag.endswith("svg") and svg.get("viewBox") == "0 0 120 120", a.get("kind")
        assert "NaN" not in a["svg"] and "undefined" not in a["svg"]
    for b in run["beads"]:
        ET.fromstring(b["svg"])
        assert ("<text" in b["svg"]) == b["letters"]
    ET.fromstring(run["helix"])
    # the looks show in the drawing: glowing monsters glow, one eye is one eye, albinos have pink eyes
    arts = {(a["kind"], json.dumps(a.get("set"), sort_keys=True), a.get("sex")): a["svg"] for a in run["art"] if not a.get("cover")}
    glow = [s for (k, st, sex), s in arts.items() if k == "monster" and json.loads(st)["glow"] == "rr"]
    plain = [s for (k, st, sex), s in arts.items() if k == "monster" and json.loads(st)["glow"] != "rr"]
    assert glow and all("#c6ff7a" in s for s in glow) and not any('opacity="0.13"' in s for s in plain)
    albino = [s for (k, st, sex), s in arts.items() if k == "gpig" and json.loads(st)["albino"] == "rr"]
    assert albino and all("#e0406a" in s for s in albino)


# ---- Cryptid Quest: the breeding room (QuestMinis.genes) -----------------------------------------

def test_the_lab_critter_has_five_genes_chosen_to_teach(run):
    critter = {g["id"]: g for g in run["kinds"]["critter"]["genes"]}
    assert list(critter) == ["ears", "claws", "feet", "glow", "neck"] and not run["kinds"]["critter"]["sexes"]
    # what the lab needs: big ears, webbed feet and the glow are recessive (two carriers needed), claws and a long neck dominant
    assert (critter["ears"]["rw"], critter["feet"]["rw"], critter["glow"]["rw"]) == ("big ears", "webbed feet", "a glow")
    assert (critter["claws"]["Dw"], critter["neck"]["Dw"]) == ("claws", "a long neck")
    assert critter["glow"]["ray"] and run["kinds"]["critter"]["lab"] == ""       # a mutation; not one of the free labs


def test_what_a_chapter_asks_for_is_read_plainly(run):
    w = run["quest"]["wantOf"]
    looks = {k: (v["gene"], v["look"]) for k, v in w.items()}
    assert looks["big"] == ("ears", "r") and looks["small"] == ("ears", "D") and looks["claws"] == ("claws", "D") and looks["paws"] == ("claws", "r")
    assert looks["webbed"] == ("feet", "r") and looks["plain"] == ("feet", "D") and looks["glow"] == ("glow", "r") and looks["noglow"] == ("glow", "D")
    assert looks["long"] == ("neck", "D") and looks["short"] == ("neck", "r") and looks["word"] == ("feet", "r")
    assert w["junk"]["gene"] in ("ears", "claws", "feet", "glow", "neck") and w["nothing"]["gene"] in ("ears", "claws", "feet", "glow", "neck")
    assert w["big"]["why"] and w["paws"]["why"] == "" and w["noglow"]["why"] == ""          # a reason only for what the lab needs


def test_every_breeding_room_plays_to_its_end_and_keeps_the_contract(run):
    q = run["quest"]
    assert q["minis"] == "function" and q["plays"] == 12 * 16 * 4 == len(q["results"])
    assert set(q["kinds"]) == {"breed", "carrier", "chance", "auto"} and len(q["wants"]) == 5
    for p in q["results"]:
        r = p["result"]
        assert r["done"] is True and isinstance(r["first"], bool) and r["tries"] >= 1 and 10 <= r["score"] <= 100, p
        m = r["made"]
        assert m and set(m["genes"]) == {"ears", "claws", "feet", "glow", "neck"} and m["svg"].startswith("<svg") and m["shows"], p
        assert r["first"] is (not p["wrongFirst"]) and (r["score"] == 100) is (not p["wrongFirst"]), p
        assert 1 <= len(p["rounds"]) <= 3 and p["rounds"][-1] in ("breed", "carrier", "chance")
        if p["L"] <= 5 and len(p["rounds"]) > 1:
            raise AssertionError(("a small player gets one round", p))
    assert q["left"] == [{"end": {"done": False}}]


def test_every_breeding_puzzle_has_the_right_answer(run):
    for z in run["quest"]["puzzles"]:
        gene, look = z["want"]["gene"], z["want"]["look"]
        if z["type"] == "breed":
            cands = z["candidates"]
            assert len(cands) == (3 if z["L"] <= 5 else 4)
            pairs = {}
            for a, b in itertools.combinations(cands, 2):
                pairs[(a["id"], b["id"])] = ways(run, a, b, gene, look)
            best = max(pairs.values())
            if z["rule"] == "could":
                good = {k for k, v in pairs.items() if v > 0}
            elif z["rule"] == "all":
                good = {k for k, v in pairs.items() if v == 4}
            else:
                good = {k for k, v in pairs.items() if v == best}
            assert {tuple(x) for x in z["right"]} == good and 0 < len(good) < len(pairs), z
            if z["L"] in (6, 7) and look == "r":                            # every one looks the same: the goggles are needed
                assert all(look_ != "r" for look_ in (look_of(run, c, gene) for c in cands))
        elif z["type"] == "carrier":
            a, b = z["parents"]
            keys = [key(run, a, gene), key(run, b, gene)]
            assert key(run, z["baby"], gene) == "rr" and z["right"] == ("both" if keys == ["Dr", "Dr"] else ("pa" if keys[0] == "Dr" else "pb"))
            for c in (a, b):
                for g in run["kinds"]["critter"]["genes"]:
                    if g["id"] != gene:
                        assert z["baby"]["genes"][g["id"]][0] in a["genes"][g["id"]] and z["baby"]["genes"][g["id"]][1] in b["genes"][g["id"]]
            made = next(c for c in (a, b, z["baby"]) if c["id"] == z["made"])
            assert look_of(run, made, gene) == look
        else:
            a, b = z["parents"]
            n = ways(run, a, b, gene, look)
            assert z["ways"] == n
            want = {"can": "yes" if n else "no", "will": "all" if n == 4 else ("none" if n == 0 else "some"), "fourths": str(n), "percent": str(n * 25)}[z["ask"]]
            assert z["right"] == want and z["ask"] == ("can" if z["L"] <= 5 else "will" if z["L"] <= 7 else "fourths" if z["L"] <= 11 else "percent"), z


def look_of(run, c, gid):
    return look(run, c, gid)


def test_every_line_of_the_breeding_room_can_be_said_many_ways_and_is_short(run):
    lines = {x["id"]: x for x in run["quest"]["lines"]}
    for k, x in lines.items():
        assert x["len"] <= 160, k
        spoken = not k.startswith("title.") and not k.startswith("chanceWhy.")
        if spoken:
            assert x["n"] >= 3, k                                          # nobody hears quite the same thing twice
    assert lines["intro.lab"]["n"] >= 12 and lines["need"]["n"] >= 3
    for t in run["quest"]["said"]:
        assert 0 < len(t) <= 160 and not re.search(r"[{}|⟦⟧]", t) and "  " not in t, t
