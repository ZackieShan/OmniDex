"""Cryptid Quest, Chapter 1 (static/js/questch1.js): the woods behind the clubhouse, rewritten in the new way.

An agent who began it before keeps everything: the forest, the lake and the fair are where they were, with the same
steps and keys, and once their three friends are won over the clubhouse is ready for the finale, with the new places
open as well. A new agent finds the swamp and two of the four second stories on the way. Every mystery has exactly
one answer at every level; every line is said many ways and fits the recorded voice; every encounter has a way open
to everybody; and the choices change what comes later."""
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")
A_LINE = re.compile(r"^[A-Z][A-Za-z0-9 ,.'!?:%\-]*[.!?']$")
# every picture in the chapter: all on the tablet (Unicode 12 or older)
PICTURES = set("🎨👣🧹💌🤫🙌🌲🌊🎡🐸🏡🧺🌿🐐📦🗺🔔")


@pytest.fixture(scope="module")
def ch():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "questch1_harness.js")], capture_output=True, text=True, timeout=180)
    assert done.returncode == 0, done.stderr[-2000:]
    out = json.loads(done.stdout)
    assert out["errors"] == [], out["errors"][:5]
    return out


def test_the_chapter_is_written_soundly_and_names_no_single_crime(ch):
    assert ch["checks"] == []
    assert ch["title"] == "The Woods Behind the Clubhouse" and "Muffin" not in ch["title"]
    assert ch["order"] == ["forest", "swamp", "lake", "fair"]


def test_several_mysteries_each_with_exactly_one_answer_at_every_level(ch):
    assert ch["crimes"] == ["muffins", "c1map", "c1bell", "c1mud", "c1paint"]
    defs = {c: rest for c, *rest in ch["crimeDefs"]}
    for crime in ch["crimes"][1:]:
        known, title, stamp, suspects, sources, confess = defs[crime]
        assert known and title.startswith("Who ") and stamp and len(suspects) == 4
        assert sources == ["scene", "bigfoot", "nessie", "mothman", "robodad"]          # witnesses every agent meets on any path
        assert sorted(confess) == sorted(suspects)                                    # each owns up in its own words
    assert len(ch["cases"]) == 5 * 4 * 12 * 5
    for crime, culprit, level, valid, made, n, sources, texts, confess in ch["cases"]:
        assert valid and made == culprit and n >= 1, (crime, culprit, level)
        assert set(sources) <= {"scene", "bigfoot", "nessie", "mothman", "robodad"}
        assert all("muffin" not in t.lower() for t in texts) or crime == "muffins", (crime, texts)
        assert confess, (crime, culprit)
    # the newcomers are suspects too
    suspects = {s for _, _, _, _, ss, _, _ in ch["crimeDefs"] for s in ss}
    assert {"skunkape", "lizardman", "jerseydevil", "chupacabra", "raccoon"} <= suspects


def test_each_mystery_is_told_as_itself_from_the_brief_to_the_party(ch):
    words = {"muffins": "muffin", "c1map": "map", "c1bell": "bell", "c1mud": "mud", "c1paint": "paint"}
    for crime, brief, look, again, think, party in ch["crimeLines"]:
        w = words[crime]
        for said in (brief, look, think):
            assert w in said.lower() or (crime == "c1bell" and "clapper" in said.lower()) or (crime == "c1mud" and "mess" in said.lower()), (crime, said)
        for other, ow in words.items():
            if other != crime and ow not in ("map",):
                assert ow not in brief.lower() or ow == w, (crime, brief)
    dealt = ch["dealt"]
    assert sorted(dealt[:5]) == sorted(ch["crimes"]) and sorted(dealt[5:]) == sorted(ch["crimes"])      # every one before any comes round again


def test_an_agent_who_began_before_keeps_everything_and_can_close_the_case(ch):
    s = ch["saves"]
    # all three friends won over the first way: the clubhouse is ready, and the new places are open too
    assert s["live"]["finale"] is True and (s["live"]["forest"], s["live"]["fair"], s["live"]["swamp"]) == ("open", "open", "open")
    assert s["liveWhistled"]["finale"] is True
    # part-way through the first way: on where they were
    assert s["liveForestHalf"]["forest"] == "open" and s["liveForestHalf"]["stage"]["forest"] == "s1"
    assert s["liveLakeHalf"]["lake"] == "open" and s["liveLakeHalf"]["stage"]["lake"] == "s1"
    # the save as the box keeps it, made plain: nothing lost
    f = ch["fresh"]
    assert f["friends"] == ["bigfoot", "nessie", "mothman"] and f["items"] == ["glass", "footprint", "shell", "glowbadge", "biscuit"]
    assert f["hats"] == ["pith", "propeller", "wizard"] and f["xp"] == 700 and f["case"]["crime"] == "muffins" and f["clues"] == ["k1"]
    assert ch["freshWhere"]["finale"] is True
    # the professor says so on the map, and greets three friends at the clubhouse
    assert "clubhouse" in ch["mapChoose"]["live"].lower() and "clubhouse" not in ch["mapChoose"]["fresh"].lower()
    assert "three" in ch["arrive"]["live"].lower() and "three" not in ch["arrive"]["fresh"].lower()


def test_a_new_agent_finds_the_swamp_and_two_second_stories_first(ch):
    s = ch["saves"]
    assert s["newThree"]["finale"] is False and s["newSwamp"]["finale"] is False and s["newOneSecond"]["finale"] is False
    assert s["newTwoSeconds"]["finale"] is True
    assert s["newSecondsNoSwamp"]["finale"] is False                       # the swamp is never skipped
    assert len(ch["pairs"]) == 6 and all(ok for _, _, ok in ch["pairs"])    # any two of the four second stories will do


def test_every_line_is_said_many_ways_and_fits_the_voice(ch):
    assert len(ch["lines"]) > 200
    for where, count, ways in ch["lines"]:
        assert count >= 3, (where, count)
        for said in ways:
            assert len(said) <= 160 and A_LINE.match(said) and "{" not in said and "  " not in said, (where, said)
    often = [n for where, n, _ in ch["lines"] if where.startswith("mapNext.")]
    assert len(often) == 5 and min(often) >= 12                             # said every time the map is shown
    for where, label, icon in ch["labels"]:
        assert 3 <= len(label) <= 48 and not label.endswith("."), (where, label)


def test_every_encounter_has_a_way_for_everybody_and_kindness_never_loses(ch):
    seen = set()
    for site, stage, step, who, plain, three, temper, outcomes, thens, minis in ch["ways"]:
        seen.add(who)
        assert temper in ("grumpy", "shy", "mischief", "kind"), (who, temper)
        assert any(ok for _, ok in plain), (site, step)                      # nobody along, nothing in the backpack: still a way
        assert any(kind == "kind" and ok for kind, ok in plain), (site, step)  # and always a kind one
        assert set(thens) <= set(outcomes) and "befriend" in outcomes, (site, step)
        for mini, data in minis:
            assert mini in ("quiz", "calm", "field"), mini
            if mini == "calm":
                assert data["who"] == who
    assert seen == {"jerseydevil", "dover", "chupacabra", "lizardman", "skunkape"}
    # with the first three friends along, their traits open ways (Mothman flies and sees in the dark, Bigfoot is strong)
    devil = next(w for w in ch["ways"] if w[2] == "devil")
    assert ["trait", True, "mothman"] in devil[5]


def test_the_choices_change_what_comes_later(ch):
    later = ch["later"]
    assert "signpost" in later["forestPainted"] and "Jersey Devil" in later["forestDevil"] and "Bigfoot" in later["forestPlain"]
    assert "signpost" in later["pinesPainted"] and "signpost" not in later["pinesPlain"]
    assert "Jersey Devil" in later["partyAll"] and "Dover Demon" in later["partyAll"]
    assert "Dover Demon" not in later["partyNotInvited"] and "Lizard Man" in later["partyLizard"]
    assert "RoboDad" in later["partyNobody"]
    assert "muffins" in later["skunkMuffins"] and "muffins" not in later["skunkMap"]   # he is cleared only where he is no suspect
    ifs = {(site, step): cond for site, stage, step, cond in ch["ifs"]}
    assert ifs[("forest", "paint")] == "trailhead=paint" and ifs[("fair", "goats")] == "chupa=befriend"
    assert ifs[("swamp", "thanks")] == "litter=clean" and ifs[("swamp", "lizard")] == "!litter=clean"
    assert ifs[("swamp", "sulk")] == "chupa=shoo"                             # a creature chased off comes back, sulking: a second chance


def test_the_new_games_are_here_beside_the_old_ones(ch):
    minis = [m for _, m, _, _ in ch["minis"]]
    for old in ("read", "bridge", "count", "rescue", "science", "circuit", "tune", "whodunit"):
        assert old in minis
    assert minis.count("color") == 1 and minis.count("field") == 5
    data = {key: d for key, m, _, d in ch["minis"]}
    assert data["c1-forest-paint"] == {"task": "mix", "target": "green", "theme": "sign"}
    assert {d["task"] for key, m, _, d in ch["minis"] if m == "field"} == {"tracks", "rock", "eats", "chain", "geode"}
    assert set(ch["gives"]) <= set(ch["items"])
    hat, known, item = ch["hat"]
    assert hat == "deerstalker" and known and item == "muffin"


def test_the_map_shows_the_swamp_the_pines_the_wall_and_the_farm(ch):
    svg = ch["map"]
    assert "undefined" not in svg and "NaN" not in svg and svg.count("<path") > 20
    assert "The Society" in svg
    stops = {s[0]: s for s in ch["stops"]}
    assert set(stops) == {"treehouse", "forest", "lake", "fair", "swamp"} and stops["swamp"][3] == "swamp"
    assert {"forest>swamp", "swamp>lake", "lake>fair", "fair>treehouse", "treehouse>forest"} <= set(ch["routes"])     # a short path for every leg, in order
    for _, x, y, _, _ in ch["stops"]:
        assert 60 <= x <= 540 and 100 <= y <= 560


def test_every_picture_is_one_the_tablet_has():
    text = (ROOT / "static" / "js" / "questch1.js").read_text()
    pictures = {c for c in text if ord(c) >= 0x2190 and c not in "←→↑↓…–—’‘“”·×÷−²√" and not c.isalnum() and c not in "️‍"}
    assert pictures <= PICTURES, sorted(pictures - PICTURES)
