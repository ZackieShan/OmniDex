"""Cryptid Quest, Chapter 4: the abandoned lab in the woods.

The chapter is read as the page reads it (tests/questch4_harness.js): the engine finds nothing wrong with it; every
line anyone says, every way it can be said, suits the recorded voice and is varied enough; every site has decisions
that change something later; every encounter has a way open to everybody and treats its cryptid with care; its three
crimes make sound cases with each suspect the culprit; the pin pad's codes suit each level; its places, hat, critters
and map draw cleanly."""
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")
A_LINE = re.compile(r"^[A-Z0-9][A-Za-z0-9 ,.'!?:\-]*[.!?]$")       # plain words for the recorded voice, as tests/test_quest.py has it
MOST = 160


@pytest.fixture(scope="module")
def ch4():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "questch4_harness.js")], capture_output=True, text=True, timeout=180)
    assert done.returncode == 0, done.stderr[-1500:]
    return json.loads(done.stdout)


def test_the_chapter_adds_itself_beside_the_first_two_and_the_engine_finds_nothing_wrong(ch4):
    has = ch4["has"]
    assert has["chapter"] and has["n"] == 4 and has["title"] == "The Abandoned Lab" and has["ch1"] and has["ch2"]
    assert has["sites"] == ["trail", "stream", "pass", "lab"] and has["order"] == has["sites"]
    assert ch4["check"] == [] and ch4["errors"] == []


def test_every_line_suits_the_recorded_voice_and_is_never_quite_the_same(ch4):
    lines = ch4["lines"]
    assert len(lines) > 200 and sum(len(r["ways"]) for r in lines) > 1500
    for row in lines:
        assert row["count"] >= 3, (row["where"], row["count"])                 # every line: three ways at least
        if row["kind"] == "often":
            assert row["count"] >= 12, (row["where"], row["count"])            # a line said often: twelve at least
        for way in row["ways"]:
            assert len(way) <= MOST and A_LINE.match(way), (row["where"], way)
            assert "{" not in way and "  " not in way and " ." not in way and ".." not in way, (row["where"], way)


def test_the_buttons_are_plain_words_and_the_reasons_finish_the_breeding_room_s_sentences(ch4):
    for where, label, hint in ch4["labels"]:
        plain = label.replace("{friend}", "Bigfoot").replace("{item}", "water bottle")
        assert plain and "{" not in plain and "|" not in plain and len(plain) <= 40, (where, label)
        assert "{" not in hint and "|" not in hint, (where, hint)
    whys = dict(ch4["whys"])
    assert set(whys) == {"lab.s1.claws", "lab.s2.glow", "lab.s3.feet", "lab.s3.neck", "lab.s4.ears"}
    for where, why in whys.items():
        assert why.startswith("to ") and why == why.lower() and not why.endswith((".", "!")) and "{" not in why and len(why) <= 60, (where, why)


def test_the_hike_is_a_field_guide_and_the_lab_breeds_a_critter_for_each_problem(ch4):
    minis = ch4["minis"]
    field = [m["data"]["task"] for m in minis if m["mini"] == "field"]
    assert {"tracks", "pan", "chain", "layers", "geode", "scratch"} <= set(field), field
    pan = next(m for m in minis if m["mini"] == "field" and m["data"]["task"] == "pan")
    assert pan["data"]["find"] == "key" and pan["at"] == "stream.s1.pan"                       # the lost gate key, panned for
    genes = {m["at"]: m["data"] for m in minis if m["mini"] == "genes"}
    assert {at: list(d["want"]) for at, d in genes.items()} == {
        "lab.s1.claws": ["claws"], "lab.s2.glow": ["glow"], "lab.s3.feet": ["feet"], "lab.s3.neck": ["neck"], "lab.s4.ears": ["ears"]}
    assert {d["task"] for d in genes.values()} == {"breed", "auto", "chance", "carrier"}         # each problem teaches something new
    assert genes["lab.s4.ears"]["want"]["ears"] == "big" and all(d["theme"] == "lab" for d in genes.values())
    order = [m["at"] for m in minis]
    assert order.index("lab.s4.ears") < order.index("lab.s4.pin")                               # big ears first, then the pin pad
    kinds = {m["mini"] for m in minis}
    assert kinds <= {"field", "genes", "calm", "quiz", "bridge", "pinpad"}, kinds
    for m in minis:
        assert m["subject"] in ("letters", "numbers", "science", "world"), m


def test_every_site_has_decisions_that_change_something_later(ch4):
    text = (ROOT / "static" / "js" / "questch4.js").read_text()
    later = {                                                     # what each site's decisions change, read somewhere later
        "trail": ["'wrappers=follow'", "'arrows'", "'guardian=befriend'"],
        "stream": ["'bear=wait'", "'fish=jar'", "item: 'waterbottle'"],
        "pass": ["'wurm=befriend'", "'cross=build'", "'cross=ask'"],
        "lab": ["'critter=home'", "'lights=off'", "'item:gatekey'"],
    }
    for site, conds in later.items():
        made = ch4["decisions"][site]
        assert len(made["choices"]) + len(made["encounters"]) >= 3, (site, made)
        for cond in conds:
            assert cond in text, (site, cond)
    steps = {(s["site"], s["stage"]): s for s in ch4["steps"]}
    # the needs make the map a choice: after the deep woods, the stream and the pass are both open
    assert steps[("stream", "s1")]["needs"] == ["trail.s1"] and steps[("pass", "s1")]["needs"] == ["trail.s1"]
    assert steps[("lab", "s1")]["needs"] == ["pass.s2", "stream.s1"] and steps[("trail", "s2")]["optional"]
    assert [s["friend"] for s in ch4["steps"] if s["meet"]] == ["orangpendek", "mawas", "almas"]


def test_every_encounter_has_a_way_for_everybody_and_treats_its_cryptid_with_care(ch4):
    enc = {e["who"]: e for e in ch4["encounters"]}
    assert set(enc) == {"mapinguari", "yowie", "nandibear", "tatzelwurm", "thunderbird", "ozarkhowler"}
    for e in enc.values():
        assert e["cast"] and e["open"] and set(e["thens"]) <= set(e["outcomes"]), e
    assert enc["nandibear"]["temper"] == "wild" and set(enc["nandibear"]["outcomes"]) == {"sneak", "wait"}      # got past safely, never fought
    assert enc["thunderbird"]["ways"] == ["kind"] and enc["thunderbird"]["outcomes"] == ["carry"]              # asked politely, with respect
    text = (ROOT / "static" / "js" / "questch4.js").read_text().lower()
    for word in ("fight", "hit ", "kill", "hurt", "scary monster", "attack"):
        assert word not in text, word
    assert "stay calm" in text and "never run" in text                                     # what to do near a wild animal


def test_the_cast_of_the_chapter_is_there_and_dealt(ch4):
    for c in ch4["cast"]:
        assert c["there"] and c["active"], c
    tempers = {c["id"]: c["temper"] for c in ch4["cast"]}
    assert tempers["mapinguari"] == "grumpy" and tempers["tatzelwurm"] == "grumpy" and tempers["nandibear"] == "wild"


def test_its_three_crimes_make_sound_cases_with_each_suspect_the_culprit(ch4):
    crimes = ch4["crimes"]
    assert set(crimes) == {"lablights", "codepage", "cages"}
    for cid, row in crimes.items():
        assert row["made"] == 288 and row["valid"] == row["made"] and row["solved"] == row["made"], (cid, row["made"], row["valid"], row["solved"])
        assert set(row["culprits"]) == {"mawas", "almas", "raccoon", "robodad"} and min(row["culprits"].values()) > 0, row["culprits"]
        assert row["suspects"] == ["mawas", "almas", "raccoon", "robodad"] and row["sources"][0] == "scene"
        for t in row["texts"] + row["confess"]:
            assert t and len(t) <= 220 and "{" not in t and "undefined" not in t, (cid, t)
    assert ch4["dealt"][:3] == ["lablights", "codepage", "cages"] or len(set(ch4["dealt"][:3])) == 3    # each dealt once before any comes again


def test_the_pin_pad_codes_suit_each_level_and_its_notes_are_soft(ch4):
    lv = {int(k): v for k, v in ch4["pin"]["levels"].items()}
    for level, row in lv.items():
        assert row["keysOk"] and row["repeats"] == 0, (level, row)
        if level <= 5:
            assert row["ways"] == ["count"] and row["lengths"] == [3] and 1 <= row["lo"] and row["hi"] <= 4, (level, row)
        elif level <= 8:
            assert row["ways"] == ["count"] and row["lengths"] == [4] and row["hi"] <= 6, (level, row)
        elif level <= 11:
            assert row["ways"] == ["count"] and row["lengths"] == [4] and row["hi"] <= 9, (level, row)
        else:
            assert row["ways"] == ["pitch"] and row["lengths"] == [4] and row["lo"] == 0 and row["hi"] == 9, (level, row)
    notes = ch4["pin"]["notes"]
    assert len(notes) == 10 and notes == sorted(notes) and 500 < notes[0] and notes[-1] < 1400          # higher number, higher note; never shrill
    assert ch4["pin"]["score"] == [100, 75, 25, 10, 40]
    for key, row in ch4["pin"]["lines"].items():
        assert row["count"] >= 3, key
        for way in row["ways"]:
            assert len(way) <= MOST and A_LINE.match(way), (key, way)


def test_its_places_hat_critters_and_map_draw_cleanly(ch4):
    for pid, rows in ch4["places"].items():
        for r in rows:
            assert r["threw"] == "" and r["bad"] == [] and r["calls"] > 40, (pid, r)
    assert {r["when"] for r in ch4["places"]["c4-labin"]} == {"lit", "dark", "glow", "flooded", "tele"}
    hat = ch4["hat"]
    assert hat["threw"] == "" and hat["bad"] == [] and hat["calls"] > 10 and hat["name"] == "Lab goggles"
    assert len(ch4["critters"]) == 5
    for c in ch4["critters"]:
        assert c["xmlns"] and c["sized"] and c["length"] > 1500, c
    m = ch4["map"]
    assert m.get("title") and not m.get("undefinedIn") and m["paths"] == 6, m                       # the hike's own six paths, drawn
    assert ch4["end"] == {"hat": "goggles", "item": "labcoat"} and ch4["party"] == ["raccoon", "robodad"]
    items = {i["id"]: i for i in ch4["items"]}
    assert set(items) == {"wildbananas", "vinerope", "woolscarf", "waterbottle", "gatekey", "quartzpoint", "labcoat"}
    assert items["vinerope"]["keep"] and items["labcoat"]["keep"] and not items.get("gatekey", {}).get("keep")


def test_every_picture_is_one_the_tablet_has():
    """Emoji only from Unicode 12 or older (the tablet's font stops there)."""
    text = (ROOT / "static" / "js" / "questch4.js").read_text() + (ROOT / "static" / "js" / "questlab.js").read_text()
    newer = set("🪨🪵🪶🦫🦬🦣🦤🦭🪲🪱🪰🫂🪄🫧🪸🪷🫐🫒🪢🫙🪴🪣🪤🪥🪦🪧🪅🪆🪡🛻🛼🪃🪖🪗🪘🪙🪚🪛🪝🪜🛖🪟🪞🪠🥷🫀🫁")
    assert not (set(text) & newer), sorted(set(text) & newer)
