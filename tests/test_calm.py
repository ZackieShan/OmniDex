"""Wellness: Dr. Sasquatch's stories and the Calm Fairy's calm tools (static/js/calmbook.js and the
registration in static/js/calm.js, run under Node by tests/calm_harness.js). The players are made up."""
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
LEVELS = range(3, 15)
TOOLS = {"balloon", "starfish", "lemons", "jar", "count", "name", "words", "break", "help", "hug", "place", "size", "box", "senses", "traps"}
# the only names a line can have: the cast, and the few words that are always written with a capital
CAST = {"Dr", "Sasquatch", "Dewdrop", "Calm", "Fairy", "Bigfoot", "Nessie", "Nessie's", "Mothman", "Little", "Green", "Men", "Men's", "Greys",
        "Yeti", "RoboDad", "Cryptid", "Camp", "I", "I'm", "I'd", "I'll", "I've", "OK"}
UNKIND = ("stupid", "dumb", "idiot", "ugly", "hate", "shut up", "loser", "crybaby", "you're mean", "go away", "nobody likes", "your fault", "weird")


@pytest.fixture(scope="module")
def calm():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "calm_harness.js")], capture_output=True, text=True, timeout=120)
    assert done.returncode == 0, done.stderr[-800:]
    got = json.loads(done.stdout)
    assert got["errors"] == [], got["errors"][:6]
    return got


def test_it_is_a_learning_game_for_everybody_on_the_world_shelf(calm):
    g = calm["game"]
    assert (g["id"], g["title"], g["icon"], g["subject"], g["min"], g["max"], g["steps"]) == ("calm", "Wellness", "\U0001F9DA", "world", 3, 14, [3, 6, 9])
    assert 40 <= len(g["blurb"]) <= 95 and g["start"] == "function"
    assert "calm" in api.GAMES and badges.SUBJECT_OF["calm"] == "world" and "calm" in quizdex.SKILLS
    assert calm["screen"]["keep"] == "quiz_calm"
    assert [b[1] for b in calm["bands"]] == ["little"] * 3 + ["middle"] * 3 + ["big"] * 6          # the three bands are the game's three steps
    assert {b[0]: b[2:] for b in calm["bands"]}[3] == [3, 2, 4] and {b[0]: b[2:] for b in calm["bands"]}[9] == [4, 3, 8]


def test_every_calm_tool_is_there_and_is_practised_on_the_glass(calm):
    tools = {t["id"]: t for t in calm["tools"]}
    assert set(tools) == TOOLS and set(calm["screen"]["kinds"]) == TOOLS
    assert {i for i, t in tools.items() if t["min"] == 6} == {"size"}
    assert {i for i, t in tools.items() if t["min"] == 9} == {"box", "senses", "traps"}
    for t in tools.values():
        assert t["name"] and t["teach"] and t["again"] and t["done"] and t["steps"], t["id"]
    used = {c["tool"] for s in calm["stories"] for c in s["choices"] if c["ok"]}
    assert used == TOOLS                                                    # every tool comes up in some story


def test_every_story_offers_helpful_ideas_and_exactly_one_that_is_not(calm):
    tools = {t["id"]: t for t in calm["tools"]}
    for s in calm["stories"]:
        ids = [c["id"] for c in s["choices"]]
        assert len(ids) == len(set(ids)), s["id"]
        assert sum(1 for c in s["choices"] if not c["ok"]) == 1, s["id"]
        for level in LEVELS:
            at = s["levels"][str(level)]
            helpful = 2 if level <= 5 else 3
            fixed = [next(c for c in s["choices"] if c["id"] == i) for i in at["fixed"]]
            assert sum(1 for c in fixed if c["ok"]) == helpful and sum(1 for c in fixed if not c["ok"]) == 1, (s["id"], level)
            assert at["counts"] == [f"{helpful},1,true"], (s["id"], level, at["counts"])           # 200 deals: always so
            for c in fixed:
                if c["ok"]:
                    assert c.get("min", 3) <= level and tools[c["tool"]]["min"] <= level, (s["id"], c["id"], level)
            first = [c["id"] for c in s["choices"] if c.get("first")]
            assert set(first) <= set(at["dealt"]) and all(f in at["fixed"] for f in first), (s["id"], level)
        for c in s["choices"]:
            assert c["says"] and c["reply"], (s["id"], c["id"])
            if not c["ok"]:
                assert "What else could you try?" in c["reply"] and c.get("icon"), (s["id"], c["id"])       # a soft "try again", never a buzzer
                continue
            assert c["then"] and c["tool"] in tools, (s["id"], c["id"])
            if c["tool"] == "words":
                assert c.get("words") and c.get("want"), (s["id"], c["id"])
            if c["tool"] == "traps":
                assert c.get("trap") in calm["traps"], (s["id"], c["id"])
        if any(c["ok"] and c["tool"] == "size" for c in s["choices"]):
            assert s["deal"] in {d["id"] for d in calm["deals"] if d["size"] == "little"}, s["id"]


def test_the_hard_moments_asked_for_first_are_told_first(calm):
    assert calm["first"] == ["gametime", "leftout", "share", "lose"]
    titles = {s["id"]: s["title"] for s in calm["stories"]}
    assert titles["gametime"] == "Game time is over" and titles["leftout"] == "Can I play?" and titles["share"] == "My special spaceship"
    for level in LEVELS:
        v = calm["visits"][str(level)]
        n = 3 if level <= 5 else 4
        assert v["first"] == calm["first"][:n], level                       # not getting your way, not let in, not wanting to share
        assert len(v["some"]) == n and not set(v["some"]) & {"gametime", "leftout", "share", "lose"}, level      # never heard before comes first
        assert len(v["most"]) == n and len(set(v["most"])) == n and set(v["most"]) <= set(v["least"]), level    # then the least heard


def test_stories_are_told_at_every_level_and_end_well(calm):
    assert len(calm["stories"]) >= 16
    for s in calm["stories"]:
        assert s["end"] and s["when"] and len(s["likely"]) == 3, s["id"]
        assert set(s["likely"]) <= set(calm["feelings"]) and set(s["feel"]) <= set(calm["feelings"]), s["id"]
        for level in LEVELS:
            at = s["levels"][str(level)]
            assert 1 <= len(at["tell"]) <= 3, (s["id"], level)
            n = 4 if level <= 5 else (6 if level <= 8 else 8)
            assert len(at["faces"]) == len(set(at["faces"])) == n and at["faces"][:3] == s["likely"], (s["id"], level)
            assert sorted(at["facesDealt"]) == sorted(at["faces"]), (s["id"], level)


def test_every_feeling_has_a_face_and_is_allowed(calm):
    assert set(calm["feelings"]) == set(calm["screen"]["faces"]) == set(calm["anyFeeling"])
    assert {"happy", "sad", "angry", "worried", "scared", "frustrated", "jealous", "leftout", "tired", "excited", "embarrassed"} <= set(calm["feelings"])


def test_every_scene_has_its_place_its_things_and_its_cast(calm):
    can = set(calm["friends"]) | {"raccoon", "robodad"}
    for s in calm["stories"]:
        sc = s["scene"]
        assert sc["place"] in calm["screen"]["places"], s["id"]
        assert all(p[0] in calm["screen"]["props"] and 0 < p[1] < 1 for p in sc.get("props", [])), s["id"]
        assert all(c[0] in can and 0 < c[1] < 1 and 0 < c[2] < 1 for c in sc.get("cast", [])), s["id"]
        assert sc.get("props") or sc.get("cast"), s["id"]


def test_every_line_is_short_enough_for_the_voice(calm):
    lines = calm["lines"] + calm["filled"] + calm["feelWords"]
    assert len(lines) > 700
    too_long = [x for x in lines if len(x) > 160]
    assert not too_long, too_long[:3]
    assert sorted(calm["templates"]) == sorted(["You learned a new calm tool: {tool}! It's in your calm kit now.", "Can you help me, please? I feel {feeling}.",
                                                "You feel {feeling}. {size} feeling. Thank you for telling me."])
    assert not [x for x in calm["filled"] + calm["feelWords"] if "{" in x or "}" in x]       # every one filled in
    for x in calm["feelWords"]:
        assert x.startswith("I feel ") and " when " in x and " I want " in x and "  " not in x and "to to" not in x, x


def proper_words(text):
    """The capitalised words of a line that do not start a sentence or a quote."""
    out = []
    for m in re.finditer(r"[A-Za-z][A-Za-z'\-]*", text):
        w = m.group()
        before = text[:m.start()].rstrip()
        if w[0].isupper() and before and before[-1] not in '.!?:"(':
            out.append(w)
    return out


def test_no_names_but_the_cast(calm):
    found = {w for x in calm["lines"] + calm["filled"] + calm["feelWords"] for w in proper_words(x)}
    assert found <= CAST, sorted(found - CAST)


def test_no_unkind_words_reach_the_child_but_the_not_so_helpful_ideas_own(calm):
    allowed = set(calm["notHelpful"])
    heard = [x for x in calm["lines"] if x not in allowed]
    for x in heard:
        low = x.lower()
        assert not [u for u in UNKIND if re.search(r"\b" + re.escape(u) + r"\b", low)], x
    assert any("you're mean" in x.lower() for x in allowed)                # (the one place such words are: the idea that would not help)
    for x in calm["trapThoughts"]:                                          # the thoughts that trick us are tricky, not unkind
        assert not [u for u in UNKIND if u in x.lower()], x


def test_somebody_hurt_or_picked_on_again_and_again_is_for_a_grown_up(calm):
    again = next(s for s in calm["stories"] if s["id"] == "again")
    tell = next(c for c in again["choices"] if c["id"] == "tell")
    assert tell["first"] and tell["tool"] == "help" and "grown-up" in tell["says"]
    for level in LEVELS:
        assert "tell" in again["levels"][str(level)]["fixed"]
    deals = {d["id"]: d for d in calm["deals"]}
    assert deals["hurt"]["size"] == deals["again"]["size"] == deals["smoke"]["size"] == deals["lost"]["size"] == "big"


def test_what_is_kept_survives_anything_a_screen_holds(calm):
    empty = {"met": False, "kit": [], "heard": {}, "visits": 0}
    k = calm["kept"]
    assert k[0] == k[1] == k[2] == k[5] == empty
    assert k[3] == {"met": False, "kit": ["balloon", "jar"], "heard": {"gametime": 3, "share": 2}, "visits": 4}
    assert k[4] == {"met": True, "kit": [], "heard": {}, "visits": 0}


def test_the_score_is_two_stars_a_story(calm):
    assert calm["scores"] == [[0, 3, 0], [3, 3, 50], [5, 3, 83], [6, 3, 100], [8, 4, 100], [9, 3, 100], [-1, 3, 0]]
    assert calm["fill"] == ["a 1 b {y}", "Hello"]


# Code points from Unicode 13 on, which the tablet's emoji font does not have (and no joined emoji at all).
NEWER = set(range(0x1FA70, 0x1FB00)) - {0x1FA70, 0x1FA71, 0x1FA72, 0x1FA73, 0x1FA78, 0x1FA79, 0x1FA7A, 0x1FA80, 0x1FA81, 0x1FA82,
                                       0x1FA90, 0x1FA91, 0x1FA92, 0x1FA93, 0x1FA94, 0x1FA95}
NEWER |= {0x1F6D6, 0x1F6D7, 0x1F6DC, 0x1F6DD, 0x1F6DE, 0x1F6DF, 0x1F6FB, 0x1F6FC, 0x1F7F0, 0x1F90C, 0x1F972, 0x1F977, 0x1F978,
          0x1F979, 0x1F9A3, 0x1F9A4, 0x1F9AB, 0x1F9AC, 0x1F9AD, 0x1F9CB, 0x1F9CC, 0x200D}


def test_every_emoji_is_one_the_tablet_has():
    for name in ("calmbook.js", "calm.js"):
        text = (ROOT / "static" / "js" / name).read_text()
        newer = sorted({hex(ord(ch)) for ch in text if ord(ch) in NEWER})
        assert not newer, (name, newer)


# ---- Cryptid Quest's calm challenge (QuestMinis.calm): the plan of every form, its lines, its score, its art ----

QUEST_TOOLS = ["balloon", "starfish", "lemons", "jar", "count", "box", "senses"]


def test_the_calm_challenge_is_planned_for_every_form_and_level(calm):
    q = calm["quest"]
    assert q["plans"] == len(q["forms"]) * 12 * 3 * 6 and q["problems"] == [], q["problems"][:5]
    assert set(q["tools"]) == set(QUEST_TOOLS) and set(q["moods"]) == {"grumpy", "scared", "sad", "worried"}
    assert set(q["tasks"]) == {"tool", "feelings"} and set(q["themes"]) == {"-", "dream", "hike", "lab", "sign"}       # (an unknown theme is no theme)
    assert set(q["faces"]) == {"4", "6"} and set(q["ideas"]) == {"3", "4"}                 # four faces and two kind ideas for the smallest; six and three after
    assert q["mini"] == "function"


def test_every_line_of_the_challenge_fits_the_voice_and_has_ways_to_say_it(calm):
    q = calm["quest"]
    assert q["longest"] <= 160 and q["longestWay"] <= 160 and q["lines"] > 40000
    assert q["questOnly"] >= 60 and q["fewWays"] == []                                    # every line: three ways to say it at least
    assert all(n >= 5 for pair in q["cueWays"] for n in pair)                             # the breaths, said over and over: more ways still
    assert len(set(q["firstLines"].values())) >= 2                                         # the same moment, said differently
    assert q["picked"].startswith("PICKED:")                                                # the Quest's own picker, where it hands one


def test_the_challenge_scores_and_knows_a_group(calm):
    q = calm["quest"]
    assert [s[1] for s in q["scores"]] == [100, 60, 100, 75, 38]
    assert q["plural"] == [True, False, True, True, True]
    assert q["vary"] == ["bc", "x one y", "{who} left alone"]


def test_dewdrop_and_dr_sasquatch_are_drawn_for_the_quest(calm):
    art = calm["quest"]["art"]
    assert art[0] and art[1] and all(a[0] == "<svg " and a[1] and a[2] > 1000 for a in art)


def test_the_challenge_names_nobody_but_the_cast_and_says_nothing_unkind(calm):
    q = calm["quest"]
    found = {re.sub(r"'s?$", "", w) for x in q["allWays"] for w in proper_words(x)}
    assert found <= CAST | {"Dream", "World"}, sorted(found - CAST)            # (the Dream World is the chapter's place)
    allowed = set(q["notHelpful"])
    for x in q["allWays"]:
        if x in allowed:
            continue
        assert not [u for u in UNKIND if re.search(r"\b" + re.escape(u) + r"\b", x.lower())], x
