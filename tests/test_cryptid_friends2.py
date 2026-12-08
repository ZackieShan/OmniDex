"""The second list of the professor's friends (static/js/cryptidfriends2.js): 22 real cryptids from folklore
and reported sightings, which cryptidfriends.js folds in with its own. Each entry is whole, in the same shape
as the others, explained for a small child (who it is, where it is said to be found, how old the story is),
and every way each line can be said is looked at the way his stories are. Every drawing is run on a pretend
canvas, in both its looks, at many moments (with the tests' stand-in of cryptidfriends.js's drawing kit)."""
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
IDS = ["kraken", "caddy", "morgawr", "bessie", "altie", "whitey", "manipogo", "memphre", "iliamna", "emelantouka",
       "grootslang", "inkanyamba", "yeren", "hibagon", "mawas", "ningen", "brayroad", "ozarkhowler", "fouke",
       "honeyisland", "snallygaster", "vanmeter"]
FIELDS = {"id", "name", "short", "plural", "where", "first", "habitats", "size", "moves", "about", "gasp", "relation",
          "history", "fact", "cameo", "again", "traits", "temper", "voice"}
MOVES = {"walk", "swim", "fly", "hover", "hop", "roll", "drop"}
TRAITS = {"fly", "swim", "strong", "dark", "glow", "tiny", "tall", "hide", "track", "cold", "dig", "zap", "calm",
          "talk", "beam", "sing", "paws", "fix", "loud", "smell", "change"}
TEMPERS = {"kind", "shy", "grumpy", "mischief", "wild"}
WHO = {"he", "she", "squeak", "robot", ""}
MOST = 160                                                         # characters in a line the voice says in one go
# what the recorded voice is given: plain words and plain punctuation, a capital first, a stop last
A_LINE = re.compile(r"^[A-Z][A-Za-z0-9 ,.'!?:\-]*[.!?]$")
# other people's characters from films, television and video games: none of them belongs here
NOT_OURS = ["star trek", "star wars", "doctor who", "mass effect", "starcraft", "halo", "avatar", "predator",
            "xenomorph", "vulcan", "klingon", "wookiee", "chewbacca", "jabba", "hutt", "dalek", "time lord",
            "gallifrey", "kryptonian", "krypton", "superman", "supergirl", "protoss", "zerg", "asari", "turian",
            "sangheili", "yautja", "na'vi", "pandora", "godzilla", "king kong", "pirates of the caribbean",
            "davy jones", "clash of the titans", "release the kraken", "legend of boggy creek", "jurassic",
            "pokemon", "scooby"]


@pytest.fixture(scope="module")
def friends():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "friends2_harness.js")], capture_output=True, text=True, timeout=120)
    assert done.returncode == 0, done.stderr[-3000:]
    return json.loads(done.stdout)


def core(short):
    return re.sub(r"^the\s+", "", short, flags=re.IGNORECASE).lower()


def every_way(friend_said):
    """Every way every line of a friend can be said."""
    out = []
    for key, ways in friend_said.items():
        if key in ("about", "history"):
            for line in ways:
                out.extend(line)
        else:
            out.extend(ways)
    return out


def test_the_second_list_is_all_there_and_new(friends):
    assert [f["id"] for f in friends["list"]] == IDS
    assert not set(IDS) & set(friends["existing"])                    # none is already on cryptidfriends.js's list
    assert len(friends["existing"]) >= 20


def test_every_friend_is_whole_and_in_the_shape_of_the_others(friends):
    places = {p["key"] for p in C.PLACES}
    for f in friends["list"]:
        assert set(f) == FIELDS, (f["id"], set(f) ^ FIELDS)
        assert re.fullmatch(r"[a-z]+", f["id"]), f["id"]
        for key in ("name", "short", "where", "first"):
            assert isinstance(f[key], str) and f[key].strip() == f[key] and f[key], (f["id"], key)
        assert f["plural"] is False, f["id"]                          # each of these is one creature
        assert len(f["about"]) == 3 and 3 <= len(f["history"]) <= 4, f["id"]
        assert isinstance(f["size"], (int, float)) and 0.1 <= f["size"] <= 2.5, f["id"]
        assert f["moves"] in MOVES, f["id"]
        assert f["habitats"] and set(f["habitats"]) <= places and len(set(f["habitats"])) == len(f["habitats"]), f["id"]
        assert f["traits"] and set(f["traits"]) <= TRAITS and len(set(f["traits"])) == len(f["traits"]) <= 4, f["id"]
        assert f["temper"] in TEMPERS, f["id"]
        voice = f["voice"]
        assert set(voice) == {"who", "pitch", "rate"} and voice["who"] in WHO, f["id"]
        assert 0.2 <= voice["pitch"] <= 2 and 0.6 <= voice["rate"] <= 1.4, f["id"]
    tempers = {f["temper"] for f in friends["list"]}
    assert {"kind", "shy", "grumpy", "mischief", "wild"} <= tempers     # friends, shy ones, and some trouble too


def test_each_is_explained_for_a_small_child(friends):
    for f in friends["list"]:
        who, where, when = f["about"]
        assert core(f["short"]) in who.lower(), (f["id"], who)          # who it is
        places = [w for w in re.findall(r"[A-Z][a-z]{3,}", f["where"]) if w not in ("The", "Lake")]
        assert places and any(w.lower() in where.lower() for w in places), (f["id"], where)          # where it is found
        assert re.search(r"\d{4}|hundred|long|old|legend|tradition", when.lower()), (f["id"], when)   # how old the story is
        for line in f["about"]:
            assert len(line) <= 120, (f["id"], line)                   # short, for a small child


def test_every_way_of_saying_every_line_is_for_small_children(friends):
    for f in friends["list"]:
        said = friends["said"][f["id"]]
        for line in every_way(said):
            assert A_LINE.match(line), (f["id"], line)
            assert len(line) <= MOST, (f["id"], len(line), line)
            assert not C._blocked(line), (f["id"], line)              # the same look his stories get
            assert "splendid" not in line.lower(), (f["id"], line)
        for line in [f["name"], f["short"], f["where"], f["first"]]:
            assert not C._blocked(line), (f["id"], line)
        # who it is, when he says who it is, and when it walks into a child's story
        for key in ("relation", "cameo", "again"):
            assert said[key] and all(core(f["short"]) in way.lower() for way in said[key]), (f["id"], key)
        assert all(way.startswith("Just then, ") for way in said["cameo"]), f["id"]
        assert len(said["gasp"]) >= 2 and len(said["again"]) >= 2 and len(said["cameo"]) >= 2, f["id"]     # said a different way each time


def test_nothing_from_films_television_or_games(friends):
    text = (ROOT / "static" / "js" / "cryptidfriends2.js").read_text().lower()
    for name in NOT_OURS:
        assert not re.search(r"\b" + re.escape(name) + r"\b", text), name
    assert {ch for ch in text if ord(ch) > 127} <= {"é"}               # (Memphré's name; nothing else beyond plain letters)


def test_every_drawing_draws_in_both_looks_and_leaves_the_canvas_as_it_was(friends):
    assert friends["errors"] == []
    for f in friends["list"]:
        art = friends["art"][f["id"]]
        assert art and art["fn"] == "function", f["id"]
        assert 30 <= art["w"] <= 160, f["id"]
        assert len(art["bg"]) == 2 and all(re.fullmatch(r"#[0-9a-f]{6}", col) for col in art["bg"]), f["id"]
        drawn = friends["drawn"][f["id"]]
        for look in ("silhouette", "portrait"):
            seen = drawn[look]
            assert seen["calls"] >= 8 and seen["bad"] == 0 and seen["unbalanced"] == 0, (f["id"], look, seen["calls"])
            for box in seen["boxes"]:
                assert box["h"] == 150 and box["y"] == 150 and abs(box["x"] + box["w"] / 2 - 200) < 1e-6, (f["id"], look, box)
        assert drawn["card"]["bad"] == 0 and drawn["card"]["depth"] == 0 and drawn["card"]["calls"] >= 10, f["id"]
