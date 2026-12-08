"""Cryptid Quest's clue board and short lessons (static/js/whodunit.js, static/js/questlessons.js).

A case is the chapter's story, so it is made here for many seeds at every level and solved again: exactly
one suspect fits every clue, one clue comes from each source in the order they are found, nobody lies (the
culprit's own clue never gives it away), and the level's rules hold (pictures and plain evidence for a
pre-reader, a "not" clue for the oldest). That holds for Chapter 1's muffins and Chapter 2's Glow Battery, and
Chapter 1 is still made exactly as it was. Everything that can be said is looked at the way the professor's
stories are (cryptid._blocked), and is short enough for the recorded voice. The lessons' questions are made
at every level and checked for one right answer each. tests/questclues_harness.js does the making."""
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
CH1 = ["bigfoot", "nessie", "mothman", "robodad"]
CH2 = ["greys", "nordics", "raccoon", "robodad"]
CH2_FROM = ["scene", "littlemen", "greys", "nordics", "robodad"]
# Chapter 1 as it was made before Chapter 2 came: every muffin case, and every signpost, count and light question,
# that the harness makes. A change here is a change to how Chapter 1 plays: only when that is meant, put the new
# digests here.
CHAPTER_ONE_CASES = "ec09eb78c3b72ad9a4e88d7b71b8348c7398f6327b2d402f6b56b4bf2184fdce"
CHAPTER_ONE_LESSONS = "483e83cae2137314137cfd688f8d4e1802d00a48c55387487db9a45498c4e591"
# what the recorded voice is given: plain words and punctuation, a capital first, a stop (or a closing quote) last
A_LINE = re.compile(r"^[A-Z][A-Za-z0-9 ,.'!?:%²\-]*[.!?']$")
MOST = 220                                                           # the longest line the voice is asked to make ahead
# every picture these two files show, each one in Unicode 12 or before (the wall tablet has not been checked for newer)
PICTURES = set("🐸🍪🧸👣🥁💧🌊🌿🦋✨💡🌲🔩🔊❄🧀♨🐢🦌🌵🦘🐭👥🛸💤🦆🎡🔋🔎🧁🔍📁🚪🌾⚓🏡🐄🚜🐟⭐🌰🏮🧦🍌🔦🥄🎈"
               "🍎🌃🌈🦉🐔🐝📚🧊🌳🚗🦇🌙🧍🎵🔌🦕👀📍🔢🔬☀⛰⛺↩⬆🖐🛤🗺🏞🛣🕳🏔🏘🏰🏜🏖🌧☁"
               "☄⚪⚽⛽⬛🌌🌍🍦🍫🎀🎨🎩🏠👋👱👽📡📦🔤🔥🔭🔴🔵🔺🚀🚲🥾🧗🧶")
TOPICS = ["stars", "planets", "rockets", "space"]


def no_picture(text):
    return re.sub(r"^[^\w\s]+\s", "", text)


def aloud(line):
    """A line as the voice says it: a hidden word (⟦word⟧ or ⟦word|it⟧) is said."""
    return re.sub(r"⟦([^|⟧]*)(?:\|[^⟧]*)?⟧", r"\1", line)


def spoken(ask):
    """A science question as the page says it: a question left hanging ("is called a…") is asked out."""
    if not ask.endswith("…"):
        return ask
    if ask.endswith("breaks…"):
        return ask[:-1] + ", what happens?"
    if re.search(r" (a|an)…$", ask):
        return re.sub(r" (a|an)…$", " what?", ask)
    return ask[:-1] + " what?"


@pytest.fixture(scope="module")
def made():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "questclues_harness.js")], capture_output=True, text=True, timeout=300)
    assert done.returncode == 0, done.stderr[-3000:]
    return json.loads(done.stdout)


def test_every_case_has_exactly_one_answer_and_keeps_its_rules(made):
    # the harness solves every case again, and checks the level's rules and each clue's source
    assert made["errors"] == []
    assert made["cases"] >= 12 * 4 * 50 + 400 + 400
    assert made["mixed"] == 400                                      # any three to five of all the suspects, for later chapters
    assert made["battery"]["cases"] >= 12 * 4 * 50 + 400             # the Glow Battery: every culprit, every level, strictly


def test_the_culprit_changes_from_case_to_case(made):
    for seen, who in ((made["culprits"], CH1), (made["battery"]["culprits"], CH2)):
        assert set(seen) == set(who)
        assert all(count >= 400 * 0.15 for count in seen.values()), seen


def test_the_levels_get_harder(made):
    for tiers in (made["tiers"], made["battery"]["tiers"]):
        assert tiers["1"]["nots"] == 0                               # a pre-reader: evidence to match by its picture, and alibis
        assert tiers["3"]["nots"] / tiers["3"]["cases"] >= 1         # nine and up: at least one "not" clue to think through
        assert tiers["2"]["nots"] / tiers["2"]["cases"] < tiers["3"]["nots"] / tiers["3"]["cases"]
        for tier in tiers.values():
            assert tier["alibis"] / tier["cases"] <= 2


def check_case(case, level, culprit, suspects, sources):
    assert case["v"] == 1 and case["level"] == int(level) and case["culprit"] == culprit
    assert case["suspects"] == suspects
    assert set(case["traits"]) == set(suspects)
    assert [k["from"] for k in case["clues"]] == sources
    assert [k["id"] for k in case["clues"]] == ["k1", "k2", "k3", "k4", "k5"]
    for k in case["clues"]:
        assert k["kind"] in ("evidence", "not", "alibi")
        assert k["icon"] and k["short"] and k["text"]
        assert ("clears" in k) == (k["kind"] == "alibi") and ("tag" in k) == (k["kind"] != "alibi")
        assert len(k["short"]) <= 24
    assert set(case["why"]) == set(suspects) - {culprit}
    assert all(line.startswith("It cannot be ") for line in case["why"].values())
    assert case["confess"]
    assert len(json.dumps(case)) <= 4096


def test_a_case_is_plain_json_with_everything_the_board_needs(made):
    for key, case in made["examples"].items():
        level, culprit = key.split(":")
        assert case["crime"] == "muffins"
        check_case(case, level, culprit, CH1, ["scene", "bigfoot", "nessie", "mothman", "robodad"])


def test_a_glow_battery_case_is_plain_json_with_everything_the_board_needs(made):
    examples = made["battery"]["examples"]
    assert {key.split(":")[1] for key in examples} == set(CH2) and {key.split(":")[0] for key in examples} == {"4", "7", "11"}
    for key, case in examples.items():
        level, culprit = key.split(":")
        assert case["crime"] == "battery"
        check_case(case, level, culprit, CH2, CH2_FROM)              # the Little Green Men tell one too; the raccoon tells none


def test_a_signpost_caption_never_shows_the_word_or_letter_asked_for(made):
    """A child who can read the caption must still listen (or read the signs): the word is said, and shown as 🔊."""
    caps = made["captions"]
    assert len(caps) > 500 and {c["tier"] for c in caps} == {1, 2, 3}
    for c in caps:
        word = c["word"].lower()
        assert word in c["said"].lower(), c                           # the voice says it
        assert word not in c["shown"].lower() and word not in c["ask"].lower(), c
        assert "⟦" not in c["shown"] and "⟦" not in c["said"] and "🔊" in c["shown"], c
        if c["tier"] == 1:
            assert not re.search(rf"\b{re.escape(word[0])}\b", c["shown"], re.I), c   # nor the letter on its own


def test_chapter_one_is_made_exactly_as_before(made):
    assert made["muffinDigest"] == CHAPTER_ONE_CASES
    assert made["lessonDigest"] == CHAPTER_ONE_LESSONS


def test_a_crime_it_does_not_know_is_chapter_ones_and_unknown_sources_are_left_out(made):
    assert made["unknownCrime"] == "muffins"
    assert made["oddSources"] == CH2_FROM


def test_each_crime_has_its_own_words(made):
    crimes = made["crimes"]
    assert crimes["muffins"]["title"] == "Who ate the muffins?" and crimes["muffins"]["stamp"] == "🧁"
    battery = crimes["battery"]
    assert battery["title"] == "Who took the Glow Battery?" and battery["stamp"] == "🔋"
    assert battery["suspects"] == CH2 and battery["sources"] == CH2_FROM
    assert set(battery["said"]) == set(CH2) and set(battery["alibis"]) == set(CH2)
    for crime in crimes.values():
        assert all(0 < len(short) <= 24 for short in crime["shorts"]), crime["shorts"]
        assert all(crime["files"])
        for sid, tags in crime["traits"].items():
            assert set(tags) <= set(crime["tags"]), (sid, set(tags) - set(crime["tags"]))
    # every two of Chapter 2's four can be told apart by what they leave behind
    traits = battery["traits"]
    for a in CH2:
        for b in CH2:
            if a < b:
                assert set(traits[a]) != set(traits[b])


def test_a_broken_case_is_not_taken(made):
    assert made["wholeValid"] is True
    assert made["brokenValid"] is False
    assert made["brokenBatteryValid"] is False


def test_everything_said_is_for_small_children_and_fits_the_voice(made):
    said = set(made["lines"])
    for level in made["lessons"].values():
        for rounds in level["read"].values():
            for r in rounds:
                said.add(r["say"]); said.add(r["help"]); said.update(r["wrong"].values())
        for rounds in list(level["count"].values()) + list(level["counted"].values()):
            for r in rounds:
                said.add(r["say"]); said.add(r["praise"])
        for rounds in level["science"] + [rounds for topic in TOPICS for rounds in level["topics"][topic]]:
            for r in rounds:
                said.add(r["why"])
    for bank in made["banks"].values():                             # Chapter 2's questions, as the page says them
        for lv, ask, right, *wrongs, why in bank:
            said.add(spoken(ask)); said.add(why); said.add(f"It is {no_picture(right)}.")
            said.update(f"Not {no_picture(w)}. Try another one." for w in wrongs)
    assert len(said) > 600
    for line in {aloud(x) for x in said}:                          # (as the voice says it)
        assert len(line) <= MOST, line
        assert not C._blocked(line), line
        assert A_LINE.match(line), line
        assert "  " not in line and " ." not in line and ".." not in line, line


def test_everything_shown_is_for_small_children_too(made):
    shown = set()
    for level in made["lessons"].values():
        for rounds in level["read"].values():
            for r in rounds:
                shown.add(r["ask"]); shown.update(s["text"] for s in r["signs"])
        for rounds in list(level["count"].values()) + list(level["counted"].values()):
            shown.update(r["ask"] for r in rounds)
        for rounds in level["science"] + [rounds for topic in TOPICS for rounds in level["topics"][topic]]:
            for r in rounds:
                shown.add(r["ask"]); shown.update(r["choices"])
    for q in made["light"] + [q for bank in made["banks"].values() for q in bank]:
        shown.update(str(x) for x in q[1:])
    for case in list(made["examples"].values()) + list(made["battery"]["examples"].values()):
        shown.update(k["short"] for k in case["clues"])
    for crime in made["crimes"].values():
        shown.add(crime["title"]); shown.update(crime["shorts"]); shown.update(crime["files"])
    assert len(shown) > 500
    for text in shown:
        assert not C._blocked(text), text


def test_robodad_the_raccoon_and_the_nordics_are_drawn_whole_at_every_moment(made):
    for drawing, wide in (("robo", (0.6, 0.8)), ("raccoon", (0.7, 1.0)), ("nordic", (0.4, 0.6))):
        for moment in made[drawing]:
            assert moment["depth"] == 0 and not moment["under"] and moment["bad"] == 0, (drawing, moment)
            assert moment["calls"] > 50
            box = moment["box"]
            assert box["h"] == pytest.approx(150, rel=0.05) and wide[0] < box["w"] / box["h"] < wide[1], (drawing, box)
    cards = {card["id"]: card for card in made["cards"]}
    for sid in ("robodad", "raccoon", "nordics"):                     # (the Nordics' own, where the friends have no picture)
        assert cards[sid]["depth"] == 0 and not cards[sid]["under"] and cards[sid]["bad"] == 0 and cards[sid]["calls"] > 50, cards[sid]
    assert cards["nobody"]["depth"] == 0 and cards["nobody"]["bad"] == 0


def test_every_suspect_has_a_name_and_every_friend_has_traits(made):
    names = {row[0]: row for row in made["names"]}
    # (the cast of the household's list is in cryptidfriends.js; the board learns a newcomer's traits when the Quest makes
    # it a suspect, so here: every friend the board knew before, and RoboDad, has its name)
    assert {"bigfoot", "nessie", "mothman", "greys", "littlemen", "nordics", "flatwoods", "skunkape", "robodad"} <= set(names)
    assert set(names) - set(made["friendIds"]) <= {"robodad", "raccoon", "nordics"}   # (the Nordics, until they are friends too)
    for sid, plain, title in names.values():
        assert plain[0].isupper() and title[0].isupper(), (sid, plain, title)
    assert names["robodad"][1] == "RoboDad" and names["bigfoot"][1] == "Bigfoot"
    assert names["raccoon"][1] == "The cheeky raccoon" and names["raccoon"][2] == "The Cheeky Raccoon"
    assert names["nordics"][1] == "The Nordics"


def test_the_board_only_uses_names_it_can_reach():
    # the board is a closure of its own: a name kept inside the case maker's (its confessions, its clues) is out of
    # reach there unless the board takes it from Whodunit; used bare, it stops the board at the moment a case is solved
    text = (ROOT / "static" / "js" / "whodunit.js").read_text()
    maker, board = text.split("// The clue board:", 1)
    kept = set(re.findall(r"^  const ([A-Z][A-Z0-9_]*) = ", maker, re.M))
    own = set(re.findall(r"\bconst ([A-Z][A-Z0-9_]*) = ", board))
    used = set(re.findall(r"(?<![.\w$'\"])([A-Z][A-Z0-9_]{2,})\b(?!\s*:)", board))
    assert kept and not (used & kept) - own, sorted((used & kept) - own)


def test_every_picture_is_one_the_tablet_has():
    text = (ROOT / "static" / "js" / "whodunit.js").read_text() + (ROOT / "static" / "js" / "questlessons.js").read_text()
    pictures = {ch for ch in text if ord(ch) >= 0x2190 and ch not in "←→↑↓…–—’‘“”·×÷−²√⟦⟧" and not ch.isalnum() and ch not in "️‍"}   # (⟦⟧ mark a hidden word, never shown)
    assert pictures <= PICTURES, sorted(pictures - PICTURES)


# ---- the lessons ---------------------------------------------------------------------------------------
def test_the_signposts_have_one_right_way_at_every_level(made):
    places = set()
    for level_key, level in made["lessons"].items():
        L = int(level_key)
        places |= set(level["read"])
        for place, rounds in level["read"].items():
            assert len(rounds) == 3
            for r in rounds:
                assert sum(1 for s in r["signs"] if s["right"]) == 1, (L, place, r)
                assert len(r["signs"]) == (2 if L <= 3 else 3)
                texts = [s["text"] for s in r["signs"]]
                assert len(set(texts)) == len(texts)
                assert set(r["wrong"]) == {s["text"] for s in r["signs"] if not s["right"]}
                right = next(s["text"] for s in r["signs"] if s["right"])
                if r["tier"] == 1:                                     # a letter, heard: never one that sounds like it
                    assert right.lower() == r["word"][0] and all(len(t) == 1 for t in texts)
                    assert (right.isupper()) == (L <= 3)
                elif r["tier"] == 2:                                   # the first letter tells
                    assert right == r["word"] and len({t[0] for t in texts}) == len(texts)
                elif r["tier"] == 3:                                   # the others start the same
                    assert right == r["word"] and all(t[0] == r["word"][0] for t in texts)
                else:                                                  # a clue, or a riddle
                    assert r["word"] in right.lower() and r["ask"].endswith(("?", "."))
                assert r["tier"] == (1 if L <= 4 else 2 if L == 5 else 3 if L <= 7 else 4 if L <= 9 else 5)
    assert {"desert", "moon"} <= places                                # Chapter 2's: the crash site, and the way to the Moon


def test_the_counting_questions_add_up_at_every_level(made):
    want = {3: {"count"}, 4: {"count"}, 5: {"count", "patch"}, 6: {"add", "patch"}, 7: {"add", "sub"}, 8: {"times", "add", "sub"}}
    for level_key, level in made["lessons"].items():
        L = int(level_key)
        assert {"craters", "aliens"} <= set(level["count"])
        for things, rounds in list(level["count"].items()) + list(level["counted"].items()):
            assert len(rounds) == 3
            assert {r["type"] for r in rounds} == want.get(L, {"sum"}), (L, rounds)
            for r in rounds:
                if r["type"] == "patch":
                    assert len(set(r["patches"])) == 3 and r["patches"][r["at"]] == r["n"] and r["answer"] == r["at"]
                    continue
                assert r["answer"] in r["choices"] and len(set(r["choices"])) == len(r["choices"])
                if r["type"] == "count":
                    assert r["answer"] == r["n"] and 1 <= r["n"] <= (5 if L <= 3 else 10 if L == 4 else 15)
                elif r["type"] == "add":
                    assert r["answer"] == r["a"] + r["b"]
                elif r["type"] == "sub":
                    assert r["answer"] == r["a"] - r["b"] > 0
                elif r["type"] == "times":
                    assert r["answer"] == r["a"] * r["b"]
                else:
                    assert isinstance(r["answer"], int) and len(r["choices"]) == 4
                if r["type"] != "sum":
                    assert all(n > 0 for n in r["choices"])


def test_craters_and_aliens_say_who_is_hiding_properly(made):
    # Chapter 2's things name a friend as a sentence begins, and say she, he or they as the friend is
    for level in made["lessons"].values():
        for key, rounds in level["counted"].items():
            things, friend = key.split(":")
            for r in rounds:
                assert r["ask"][0].isupper() and r["say"][0].isupper(), r
                if r["type"] == "patch" and things == "craters":
                    many = friend in ("the Little Green Men", "the Nordics", "nobody")
                    assert (" are hiding " in r["ask"]) == many and (" is hiding " in r["ask"]) == (not many), r
                    assert r["praise"].endswith("There they are!" if many else "There she is!"), r
                if r["type"] == "sum":
                    assert "bubbles up" not in r["say"], r
        assert "The Little Green Men" in " ".join(r["ask"] for r in level["counted"]["craters:nobody"] if r["type"] in ("patch", "add", "sum")) or \
            all(r["type"] in ("count", "sub", "times") for r in level["counted"]["craters:nobody"])


def test_the_science_questions_are_for_the_level_and_have_one_answer(made):
    banks = dict(made["banks"], light=made["light"])
    assert len(made["light"]) >= 40 and all(len(bank) >= 30 for bank in made["banks"].values())
    for name, bank in banks.items():
        assert len({q[1] for q in bank}) == len(bank), name                 # no question twice
        for q in bank:
            lv, ask, right, w1, w2, why = q
            assert 3 <= lv <= 14 and len({right, w1, w2}) == 3 and why
            if lv <= 5:                                                # pictures to tap for a pre-reader
                assert all(re.match(r"^[^\w\s]", x) for x in (right, w1, w2)), q
        levels = [q[0] for q in bank]
        assert levels.count(3) >= 3 and set(range(3, 15)) <= set(levels), name
    assert made["borrowed"] >= 5                                       # Science Lab's own questions about light, borrowed
    borrowed = made["borrowedBy"]
    assert len(borrowed["stars"]) >= 3 and len(borrowed["planets"]) >= 10 and len(borrowed["rockets"]) >= 2
    assert not [ask for ask in borrowed["stars"] if re.search(r"\bplanets?\b|\bmoon\b", ask, re.I)]
    assert set(borrowed["space"]) == set(borrowed["stars"]) | set(borrowed["planets"]) | set(borrowed["rockets"])
    for level_key, level in made["lessons"].items():
        L = int(level_key)
        for rounds in level["science"] + [rounds for topic in TOPICS for rounds in level["topics"][topic]]:
            assert len(rounds) == 3 and len({r["ask"] for r in rounds}) == 3
            for r in rounds:
                assert r["level"] <= L and r["level"] >= L - 2
                assert r["right"] in r["choices"] and len(set(r["choices"])) == 3
                if L <= 5:
                    assert r["pics"], r


def test_chapter_twos_science_teaches_what_the_house_asked_for(made):
    text = {name: " ".join(" ".join(str(x) for x in q) for q in bank) for name, bank in made["banks"].items()}
    wanted = {
        "stars": ["The sun is a star", "suns", "light year", "twinkle", "the air", "Blue stars are the hottest", "red stars are the coolest",
                  "constellation", "Pleiades", "Seven Sisters", "Zeta Reticuli is a pair of stars"],
        "planets": ["Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus and Neptune", "gravity", "orbit", "Mercury is the closest", "hotter than an oven",
                    "thick clouds", "rusty", "Great Red Spot", "ice and rock", "on its side", "windiest", "dwarf planet", "The Moon goes round"],
        "rockets": ["equal push back", "thrust", "weight", "oxygen", "space has no air", "stage", "nose cone", "Fins", "11 kilometers",
                    "Apollo 11", "1969", "Neil Armstrong and Buzz Aldrin", "Michael Collins"],
    }
    for name, words in wanted.items():
        missing = [w for w in words if w.lower() not in text[name].lower()]
        assert not missing, (name, missing)
    # a few facts that must stay right
    right = {q[1]: q[2] for bank in made["banks"].values() for q in bank}
    assert right["Which planet is closest to the sun?"] == "Mercury"
    assert right["Which planet is farthest from the sun?"] == "Neptune"
    assert right["Which planet has the strongest winds?"] == "Neptune"
    assert right["Which planet spins on its side?"] == "Uranus"
    assert right["Which planet is the hottest?"] == "🔥 Venus"
    assert right["Which color star is the hottest?"] == "🔵 blue" and right["Which color are the coolest stars?"] == "Red"
    assert right["What is Zeta Reticuli?"] == "A pair of stars"
    assert right["What is the little cluster of stars called the Seven Sisters?"] == "The Pleiades"
    assert right["Which mission first landed people on the Moon?"] == "Apollo 11"
    assert right["Who were the first two people to walk on the Moon?"] == "Neil Armstrong and Buzz Aldrin"
    assert right["What did Michael Collins do on Apollo 11?"] == "Flew round the Moon"
    assert right["About how fast must a rocket go to escape the Earth's gravity?"] == "About 11 kilometers a second"


def test_a_chapter_adds_its_own_crime_and_a_suspect_s_traits_come_from_the_cast(made):
    assert made["addedCrime"] == {"known": True, "title": "Who took the map?", "borrowed": True}
    d = made["derived"]
    assert {"wings", "wet", "splash", "weed", "reach", "bigfeet", "stomp", "pine"} <= set(d["beast"])
    assert {"small", "hands", "hop", "space"} <= set(d["herd"]) and d["nobody"] is None
    assert set(d["battery"]) <= {"hairy", "footprints", "small", "fingers", "space", "starmap", "silver", "heavy", "golden", "climb", "shiny", "metal", "beep", "tracks", "antenna"}
    assert d["many"] == [True, False, True]                                    # the cast says it is a group
    cases = made["testCases"]
    assert all(c["valid"] and c["crime"] == "testmap" for c in cases)
    assert {c["culprit"] for c in cases} >= {"testbeast", "testherd"}           # the new ones can be the culprit
    assert all("The Test Herd" in c["names"] for c in cases)
    herd = next(c for c in cases if c["culprit"] == "testherd")
    assert herd["confess"].startswith("The Test Herd are sorry")               # spoken of as a group
    assert made["noId"] == "refused"

