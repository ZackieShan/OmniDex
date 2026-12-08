"""Cryptid Quest, Chapter 3: the Dream World (static/js/questch3.js).

Run under Node by tests/questch3_harness.js with the book, the engine, the cast, the case maker and the tune
challenge: the chapter is sound by the engine's own check; every line is said many ways and suits the recorded
voice and small children; its three crimes have exactly one answer at every level for every culprit; every
order its places can be played in reaches the finale and never gets stuck; three decisions at every place change
something later; everybody it meets is of the household's real folklore list; its places, hat, map, songs and
song-making challenge are whole."""
import json
import re
import shutil
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path

import pytest

import cryptid as C

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")
A_LINE = re.compile(r"^[A-Z][A-Za-z0-9 ,.'!?:%²\-]*[.!?']$")
MOST = 160
SITES = ["meadow", "grove", "clouds", "sky"]
SUSPECTS = ["snallygaster", "ahool", "vanmeter", "raccoon", "robodad"]
CRIMES = ["dreamcolors", "lullaby", "moonbeam"]


@pytest.fixture(scope="module")
def made():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "questch3_harness.js")], capture_output=True, text=True, timeout=300)
    assert done.returncode == 0, done.stderr[-800:]
    return json.loads(done.stdout)


def test_the_dream_world_is_chapter_three_and_written_soundly(made):
    assert made["errors"] == [], made["errors"][:5]
    assert made["checks"] == [], made["checks"]
    ch = made["chapter"]
    assert ch["id"] == "c3" and ch["n"] == 3 and ch["title"] == "The Dream World" and ch["icon"]
    assert ch["order"] == SITES and ch["crimes"] == CRIMES and ch["suspects"] == SUSPECTS
    assert ch["end"] == {"hat": "nightcap", "item": "dreamjar"} and ch["tune"] == "lullaby"
    assert set(ch["stops"]) == set(SITES) | {"treehouse"}
    stages = {site: [st["id"] for st in sts] for site, sts in ch["sites"].items()}
    assert all(len(ids) >= 2 for ids in stages.values()), stages
    steps = sum(st["steps"] for sts in ch["sites"].values() for st in sts if not st["optional"])
    assert 25 <= steps <= 40, steps


def test_every_line_is_said_many_ways_and_suits_the_voice_and_small_children(made):
    ways = {}
    for where, count in made["ways"]:
        ways[where] = min(ways.get(where, count), count)
    assert len(ways) > 250
    few = {w: n for w, n in ways.items() if n < 3}
    assert not few, few
    often = {w: n for w, n in ways.items() if w.startswith("mapNext.") or w.endswith(".locked") or ".visit[" in w}   # (said whenever the map or a place is looked at)
    assert len(often) >= 15 and all(n >= 12 for n in often.values()), {w: n for w, n in often.items() if n < 12}
    assert len(made["lines"]) > 1200
    for where, line in made["lines"]:
        assert len(line) <= MOST, (where, line)
        assert A_LINE.match(line), (where, line)
        assert "{" not in line and "⟦" not in line, (where, line)
        assert "  " not in line and " ." not in line and ".." not in line, (where, line)
        assert not C._blocked(line), (where, line)


def test_the_buttons_say_plainly_what_they_do(made):
    assert len(made["labels"]) > 40
    for where, label in made["labels"]:
        plain = label.replace("{friend}", "Bigfoot").replace("{item}", "paintbrush")
        assert "{" not in plain and "|" not in plain and len(plain) <= 34 and plain[0].isupper(), (where, label)
        assert not C._blocked(plain), (where, label)


def test_every_friend_takes_every_kindness_and_has_a_favourite(made):
    deeds = set(made["deeds"])
    assert {m["friend"] for m in made["meets"]} == {"lovelandfrog", "caddy", "mokele", "pleiadians"}
    for m in made["meets"]:
        assert set(m["deeds"]) == deeds | {"other"} and m["favourite"] in deeds, m


def test_each_dream_crime_has_exactly_one_answer_at_every_level_for_every_culprit(made):
    assert set(made["crimes"]) == set(CRIMES)
    for cid, crime in made["crimes"].items():
        assert crime["cases"] == 12 * len(SUSPECTS) * 25
        assert set(crime["culprits"]) == set(SUSPECTS) and all(n == 12 * 25 for n in crime["culprits"].values()), crime["culprits"]
        assert crime["kinds"].get("evidence") and crime["kinds"].get("not") and crime["kinds"].get("alibi"), crime["kinds"]
        assert crime["suspects"] == SUSPECTS and crime["sources"] == ["scene", "lovelandfrog", "caddy", "mokele", "pleiadians", "robodad"]
        assert set(crime["said"]) == set(SUSPECTS) and set(crime["alibis"]) == set(SUSPECTS)
        assert all(0 < len(short) <= 24 for short in crime["shorts"]), crime["shorts"]
        assert all(crime["files"])
        for sid, tags in crime["traits"].items():
            assert set(tags) <= set(crime["tags"]), (sid, set(tags) - set(crime["tags"]))
        traits = crime["traits"]
        for a in SUSPECTS:                                      # every two of the five can be told apart by what they leave behind
            for b in SUSPECTS:
                if a < b:
                    assert set(traits[a]) != set(traits[b]), (a, b)
        for line in crime["lines"]:                             # every clue, every reason, every confession, as said
            assert len(line) <= 220 and A_LINE.match(line) and not C._blocked(line), (cid, line)
    titles = [made["crimes"][c]["title"] for c in CRIMES]
    assert titles == ["Who drained the colors?", "Who took the lullaby?", "Who took the moonbeam?"]


def test_every_order_of_the_dream_reaches_the_finale_and_the_picnic_is_for_a_kind_agent(made):
    o = made["orders"]
    assert o["firstOpen"] == ["meadow", "grove"]                 # two places open at once: the agent chooses
    assert o["stuck"] == [] and o["endings"] == 1 and o["ready"] is True
    assert o["states"] >= 15                                      # (many different ways through)
    assert len(o["required"]) == 8 and o["optional"] == ["meadow.s3"]
    assert o["picnic"] == {"plain": "locked", "kind": "open"}


def test_three_decisions_at_every_place_change_something_later(made):
    per = made["decisions"]["per"]
    assert set(per) == set(SITES)
    for site, steps in per.items():
        assert len(steps) >= 3, (site, steps)


def test_everybody_met_is_of_the_household_s_list_and_still_dealt(made):
    met = {row[0]: row for row in made["cast"]}
    assert set(met) == {"snallygaster", "sirians", "ahool", "yeren", "arcturians", "vanmeter", "andromedans", "lovelandfrog", "caddy", "mokele", "pleiadians"}
    for who, known, active, temper in made["cast"]:
        assert known and active, who
    assert {who for who, *_ in made["cast"] if met[who][3] in ("grumpy", "mischief")} == {"snallygaster", "ahool", "vanmeter"}


def test_its_places_hat_and_things_are_whole(made):
    places = {p["id"] for p in made["places"]}
    assert places == {"dreammeadow", "songclouds", "calmgrove", "starsky"}
    for p in made["places"]:
        assert p["registered"] and p["calls"] > 30 and p["depth"] == 0 and not p["under"] and p["bad"] == [], p
    hat = made["hat"]
    assert hat["registered"] and hat["calls"] > 5 and hat["depth"] == 0 and hat["bad"] == [] and not hat["under"]
    assert not hat["starter"] and not hat["level"]
    items = {i["id"]: i for i in made["items"]}
    assert set(items) == {"paintbrush", "songnote", "nightlight", "starlight", "dreamjar"}
    assert all(i["registered"] and i["keep"] and i["use"] and i["icon"] for i in items.values())


def test_the_dream_map_is_whole_svg_with_its_title(made):
    svg = made["map"]
    assert "The Society&#39;s Dream Map" in svg or "The Society's Dream Map" in svg
    root = ET.fromstring('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 640">' + svg + "</svg>")
    assert len(list(root.iter())) > 80


def test_the_tune_challenge_is_given_each_song_line_said_one_way(made):
    read = made["tuneRead"]
    assert {tune for tune, _ in read} == {"songbird", "lullaby"} and len(read) == 2 * 6
    for tune, line in read:
        assert "{" not in line and "|" not in line and A_LINE.match(line) and len(line) <= MOST, (tune, line)


def test_the_dream_songs_play_at_every_level(made):
    for tune in ("songbird", "lullaby"):
        rows = made["songs"][tune]
        assert [r["level"] for r in rows] == list(range(3, 15))
        assert all(r["rowsOk"] for r in rows), rows
        counts = [r["count"] for r in rows]
        assert counts == sorted(counts) and counts[0] == 3 and counts[-1] == 8


def test_a_song_of_one_s_own_is_any_song_for_the_youngest_and_comes_home_for_the_older(made):
    plans = {p["level"]: p for p in made["compose"]["plans"]}
    assert plans[3]["rule"] == plans[5]["rule"] == "none" and plans[3]["length"] == 4
    assert plans[6]["rule"] == plans[9]["rule"] == "home" and plans[6]["length"] == 6
    assert plans[10]["rule"] == plans[14]["rule"] == "hill" and plans[10]["length"] == 8 and plans[10]["pads"] == 7
    assert all(made["compose"]["possible"])
    wrong = [(c["song"], c["level"], c["wrong"]) for c in made["compose"]["checks"]]
    assert wrong == [([3, 1, 4, 2], 4, ""), ([3, 1, 4], 4, "short"), ([2, 4, 3, 1, 2, 0], 7, ""), ([2, 4, 3, 1, 2, 3], 7, "home"),
                     ([0, 1, 3, 4, 2, 1, 2, 0], 11, ""), ([4, 1, 2, 3, 2, 1, 2, 0], 11, "hill"), ([0, 1, 2, 3, 4, 5, 6, 0], 12, ""),
                     ([0, 1, 2, 3, 4, 5, 6, 6], 12, "home"), ([0, 0, 0, 0, 0, 0, 0, 0], 13, "hill"), ([0, 2, 6, 6, 2, 1, 3, 0], 14, "")]
