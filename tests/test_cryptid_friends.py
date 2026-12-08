"""The professor's friends (static/js/cryptidfriends.js): the cast of the household's own list, cryptids
and visitors of UFO stories that, once in a while, walk into one of his photographs in Cryptid Corner, and
whom he knows personally (the Quest's cast too). What he says about them is for small children, so every
way of every line is looked at here the way his stories are (cryptid._blocked), and every drawing is run
on a pretend canvas, in both its looks, at many moments."""
import hashlib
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
FIELDS = {"id", "name", "short", "plural", "where", "first", "habitats", "size", "moves", "about", "gasp", "relation", "history",
          "fact", "cameo", "again", "traits", "temper", "voice"}
# the household's list, as it is dealt; and those from before it, kept only for old casebooks
CAST = {"bigfoot", "yeti", "nessie", "champ", "mothman", "greys", "littlemen", "flatwoods", "skunkape", "nightcrawlers", "nordics",
        "tsuchinoko", "lovelandfrog", "bodmin", "chupacabra", "jerseydevil", "deathworm", "mokele", "bunyip", "yowie", "mapinguari",
        "ogopogo", "dover", "ahool", "kongamato", "nandibear", "tatzelwurm", "thunderbird", "orangpendek", "almas", "lizardman",
        "reptilians", "mantis", "pleiadians", "arcturians", "sirians", "andromedans", "anunnaki"}
RETIRED = ["melonheads", "martians", "moonrabbit", "jackalope", "hodag", "kappa", "gouger", "hoopsnake", "furtrout", "teakettler",
           "dropbear", "batsquatch"]
TRAITS = {"fly", "swim", "strong", "dark", "glow", "tiny", "tall", "hide", "track", "cold", "dig", "zap", "calm", "talk", "beam",
          "sing", "paws", "fix", "loud", "smell", "change"}
TEMPERS = ["kind", "shy", "grumpy", "mischief", "wild"]
# other companies' characters (films, television, games) are never in the cast: their names, as fingerprints, so that
# not even this test spells them out
NOT_OURS = {"0701bfae09a5b2fb", "0d68fd219d73f05f", "12df1b818a60128c", "13c5a4c072c36b9d", "14368cd5392e7197", "19f601c8ed9efc18", "1af958db5f396d01", "1da4c5b0d25583a8", "1ed590bb0d4483f9", "25a8dd89600063e3", "277b3db26424d634", "33ae8c7a016f2029", "342a6d8a3b6aae74", "3e4e7939df627492", "48a509cb2997337a", "58d3a45a6fdcff3f", "5d4c32b1250bac3a", "73cd1b16c4fb8306", "761b1535cfbef6d5", "7a256a74c191a9fd", "7ac2a9213d717ebc", "7bc14face9c73efd", "856da70d3b719d24", "a0e83993b1d0cd65", "a7fcec4fcca4f317", "ab332f8a4e2d5d0a", "aca4d79b01a9dbe0", "b4ed08162982cd2f", "b854ba71c7614d33", "bc3455859a9b2bd4", "c73c5e877fd9c9d3", "c7fdaa8e1cca4771", "ce60ad71f1f7627a", "d53e0a9926f93f5d", "dea021b85ddd3c9e", "e0a148e5070665eb", "f004b349f4292a05", "f775d245bbd5f21e", "fbbb7f994807c513"}
SAID = ("gasp", "relation", "fact", "cameo", "again")           # the lines he says, with the history's
MOVES = {"walk", "swim", "fly", "hover", "hop", "roll", "drop"}
# what the recorded voice is given: plain words and plain punctuation, a capital first, a stop last
A_LINE = re.compile(r"^[A-Z][A-Za-z0-9 ,.'!?:\-]*[.!?]$")


@pytest.fixture(scope="module")
def friends():
    if not NODE:
        pytest.skip("node is not installed")
    places = [p["key"] for p in C.PLACES]
    done = subprocess.run([NODE, str(ROOT / "tests" / "friends_harness.js"), json.dumps(places)],
                          capture_output=True, text=True, timeout=120)
    assert done.returncode == 0, done.stderr[-3000:]
    return json.loads(done.stdout)


def said(friend):
    return [friend[k] for k in SAID] + list(friend["history"]) + list(friend["about"])


def every_way(friends, fid):
    """Every way of every line he says about a friend (the lines have their choices in them)."""
    ways = friends["ways"][fid]
    return [w for k in ("gasp", "relation", "fact", "cameo", "again", "history", "about") for w in ways[k]]


def core(short):
    return re.sub(r"^the\s+", "", short, flags=re.IGNORECASE).lower()


def test_every_friend_is_whole(friends):
    every = friends["list"]
    assert 40 <= len(every) <= 80
    ids = [f["id"] for f in every]
    assert len(set(ids)) == len(ids) and friends["ids"] == ids
    for f in every:
        assert set(f) == FIELDS, (f["id"], set(f) ^ FIELDS)
        assert re.fullmatch(r"[a-z]+", f["id"]), f["id"]
        for key in ("name", "short", "where", "first"):
            assert isinstance(f[key], str) and f[key].strip() == f[key] and f[key], (f["id"], key)
        assert 3 <= len(f["history"]) <= 4, f["id"]
        assert isinstance(f["size"], (int, float)) and 0.1 <= f["size"] <= 2.5, f["id"]
        assert f["moves"] in MOVES, f["id"]
        # who it is, where it is said to be found, and when: three short lines a small child can follow
        assert len(f["about"]) == 3 and all(isinstance(a, str) and len(a) <= 130 for a in f["about"]), f["id"]
        assert isinstance(f["plural"], bool), f["id"]
        assert f["traits"] and set(f["traits"]) <= TRAITS and len(set(f["traits"])) == len(f["traits"]), (f["id"], f["traits"])
        assert f["temper"] in TEMPERS, f["id"]
        v = f["voice"]
        assert set(v) == {"who", "pitch", "rate"} and v["who"] in ("he", "she", "squeak", "robot", ""), (f["id"], v)
        assert 0.1 <= v["pitch"] <= 2 and 0.6 <= v["rate"] <= 1.3, (f["id"], v)


def test_every_line_is_for_small_children(friends):
    for f in friends["list"]:
        for line in every_way(friends, f["id"]) + [f["name"], f["short"], f["where"], f["first"]]:
            assert not C._blocked(line), (f["id"], line)          # the same look his stories get
        for line in every_way(friends, f["id"]):
            assert A_LINE.match(line), (f["id"], line)
            assert len(line) <= 160, (f["id"], len(line), line)   # as the voice says it
            assert "splendid" not in line.lower(), (f["id"], line)  # he says that word quite enough already
        # who it is, when he says who it is, and when it walks into a child's story: in every way of saying it
        for key in ("relation", "cameo", "again"):
            assert all(core(f["short"]) in way.lower() for way in friends["ways"][f["id"]][key]), (f["id"], key)
        assert all(way.startswith("Just then, ") for way in friends["ways"][f["id"]]["cameo"]), f["id"]
        # who it is, said first, by its name
        assert core(f["short"]) in f["about"][0].lower() or core(f["name"]) in f["about"][0].lower(), f["id"]


def test_the_cast_say_hello_in_more_than_one_way(friends):
    for fid in CAST:
        ways = friends["ways"][fid]
        assert len(ways["gasp"]) >= 3 and len(ways["again"]) >= 2, (fid, len(ways["gasp"]), len(ways["again"]))


def test_the_cast_is_the_household_list_and_the_retired_are_kept_but_never_dealt(friends):
    assert set(friends["active"]) == CAST and len(friends["active"]) == len(CAST) == 38
    assert friends["retired"] == RETIRED and not set(RETIRED) & CAST
    for fid in RETIRED:                                           # an old casebook that met one still shows it
        assert fid in friends["ids"] and not friends["says"][fid]["active"]
        assert friends["drawn"][fid]["portrait"]["bad"] == 0 and friends["cards"][fid]["name"]
    for place, picks in friends["picks"].items():                 # but nobody retired is ever dealt
        assert not set(picks["found"]) & set(RETIRED), place
    assert set(friends["traits"]) == TRAITS and friends["tempers"] == TEMPERS
    assert friends["others"]["robodad"]["traits"] == ["fix", "strong", "glow", "zap"] and friends["others"]["raccoon"]["traits"] == ["paws", "tiny", "hide"]


def test_nobody_from_another_companys_stories(friends):
    for name in ("cryptidfriends.js", "cryptid.js"):
        text = (ROOT / "static" / "js" / name).read_text().lower().replace("’", "'")
        words = re.findall(r"[a-z]+(?:'[a-z]+)?", text)
        grams = set(words) | {f"{a} {b}" for a, b in zip(words, words[1:])}
        found = {g for g in grams if hashlib.sha256(g.encode()).hexdigest()[:16] in NOT_OURS}
        assert not found, (name, len(found))
    for f in friends["list"]:
        assert f["id"] not in ("vulcans", "hutts", "predators", "elites")


def test_a_second_file_folds_in_before_anything_is_dealt(friends):
    folded = friends["folded"]
    assert folded["ids"] == ["snowpal", "barepal", "nopicture", "stringpal"] and folded["count"] == folded["before"] + 4
    assert folded["active"] == [True, True, False, True]          # a friend without a drawing is never dealt
    # who, where and when: kept as a list of lines, whether it came as a list or as one string of sentences
    assert folded["stringAbout"] == folded["stringCard"] == ["The Stringpal is said to be a made-up helper.", "People say it lives in a test.", "Its story is from today."]
    assert folded["arrayAbout"] == friends["cards"]["yeti"]["about"]
    assert folded["nessie"] == "Nessie, the Loch Ness Monster" and folded["nessieWide"] == 1.5     # one already here is left alone
    assert folded["snowpalWide"] == 0.66 and folded["barepalWide"] == 0.8
    assert folded["drawn"]["calls"] >= 8 and folded["drawn"]["bad"] == 0 and folded["drawn"]["depth"] == 0     # drawn with this file's helpers
    assert folded["bare"]["calls"] >= 8 and folded["bare"]["bad"] == 0
    assert folded["again"] == 0                                   # folding twice adds nobody twice
    assert {"snowpal", "barepal"} <= set(folded["dealtAt"]) and "nopicture" not in folded["dealtAt"]


def test_his_lines_for_a_meeting_come_in_order(friends):
    for f in friends["list"]:
        says = friends["says"][f["id"]]
        # the first time: hello, who it is to him, who it is, where and when, its story (for a reader), a fact
        assert says["first"] == [f["gasp"], f["relation"]] + f["about"] + f["history"] + [f["fact"]]
        assert says["child"] == [f["gasp"], f["relation"]] + f["about"] + [f["fact"]]       # a small child: no story to sit through
        assert says["again"] == [f["gasp"], f["again"], f["fact"]]
        ways = friends["ways"][f["id"]]
        assert says["picked"][0] in ways["gasp"] and says["picked"][1] in ways["relation"]      # said one of its ways
        assert set(friends["lines"][f["id"]]) == set(said(f))          # everything he can say, to be made ahead
        card = friends["cards"][f["id"]]
        assert card["about"] == f["about"] and card["more"] == f["history"] + [f["fact"]] and card["where"] == f["where"]


def test_where_they_turn_up(friends):
    places = {p["key"] for p in C.PLACES}
    for f in friends["list"]:
        assert f["habitats"] and set(f["habitats"]) <= places, (f["id"], set(f["habitats"]) - places)
        assert len(set(f["habitats"])) == len(f["habitats"]), f["id"]
    cast = [f for f in friends["list"] if f["id"] in CAST]
    for place in places:                                          # somebody of the cast may turn up wherever a discovery is made
        living = {f["id"] for f in cast if place in f["habitats"]}
        assert len(living) >= 3, (place, living)
        picks = friends["picks"][place]
        assert set(picks["found"]) == living, (place, set(picks["found"]) ^ living)        # each of them, sooner or later
        assert picks["lastOne"] == picks["kept"]                  # the one not met yet comes first
        assert picks["metAll"] in living                          # every one met: an old friend comes back
    away = friends["picks"]["nowhere-at-all"]                     # a place none of them lives: those who visit backyards
    assert set(away["found"]) == {f["id"] for f in cast if "backyard" in f["habitats"]}
    assert friends["pickWithoutRoll"] in {f["id"] for f in cast if "forest" in f["habitats"]}


def test_every_drawing_draws_in_both_looks_and_leaves_the_canvas_as_it_was(friends):
    assert friends["errors"] == []
    for f in friends["list"]:
        drawn = friends["drawn"][f["id"]]
        assert 0.3 <= friends["wide"][f["id"]] <= 1.6, f["id"]
        for look in ("silhouette", "portrait"):
            seen = drawn[look]
            assert seen["calls"] >= 8 and seen["bad"] == 0 and seen["unbalanced"] == 0, (f["id"], look, seen["calls"])
            for box in seen["boxes"]:
                assert box["h"] == 150 and box["y"] == 150 and abs(box["x"] + box["w"] / 2 - 200) < 1e-6, (f["id"], look, box)
                assert abs(box["w"] - 150 * friends["wide"][f["id"]]) < 1e-6
        assert drawn["card"]["bad"] == 0 and drawn["card"]["depth"] == 0 and drawn["card"]["calls"] >= 10, f["id"]
