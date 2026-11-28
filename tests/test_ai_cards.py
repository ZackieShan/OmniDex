"""The AI layer (ai.py): what the model is told, what is kept of its reply, and failing soft."""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from ai import CARD_VERSION, Writer, card_facts, invented, read_card, type_sheet  # noqa: E402

AIRFRAME = {"hex": "A01CBC", "registration": "N106TW", "type_code": "FA10", "model": "Falcon 10", "manufacturer": "Dassault", "operator": "Titan International Inc",
            "is_military": 0, "rarity": "Common", "detection_count": 318, "first_seen": 1782334112.5, "last_seen": 1790351306.7, "year_built": None, "facts_json": "{}"}
SIGHTINGS = [{"callsign": "GPD106", "origin_city": "Albany", "dest_city": "White Plains"}, {"callsign": "GPD106", "origin_city": "Albany", "dest_city": "White Plains"},
             {"callsign": "GPD106", "origin_airport": "KBOS", "dest_airport": "KHPN"}]
GOOD = {"title": "Falcon Flyer", "story": "It has visited 318 times.", "type_facts": ["One.", "Two.", "Three."], "sounds_like": "A whine.", "look_for": "Two engines at the tail.",
        "wonder": {"q": "Why?", "a": "Because."}}


def test_the_model_is_told_only_what_the_database_says():
    sheet = card_facts(AIRFRAME, SIGHTINGS, ["Bizjet"])
    assert "- Registration: N106TW" in sheet and "- Type: Dassault Falcon 10" in sheet and "- Times the family has caught it: 318" in sheet
    assert "Albany to White Plains (2x); KBOS to KHPN" in sheet and "- Callsigns used: GPD106" in sheet
    assert "Built" not in sheet and "Military" not in sheet                    # unknown things are left out, not guessed
    assert "knots" not in sheet and "ceiling" not in sheet                     # the type's limits are kept apart from this aircraft's facts…
    assert "492 knots top speed" in type_sheet({"role": "Bizjet", "speed_kt": 492, "seats": 7, "engines": 2})      # …on their own sheet
    assert card_facts({}, [], []).startswith("- (nothing is known") and type_sheet(None).startswith("- (nothing on file")
    quoted = type_sheet(None, {"title": "Airbus A380", "text": "It is the only full-length double-deck jet airliner."})
    assert quoted == "- From the encyclopedia article “Airbus A380”: It is the only full-length double-deck jet airliner."


def test_a_story_that_makes_up_looks_or_flight_levels_is_caught():
    sheet = card_facts({**AIRFRAME, "operator": "Silver Airways"}, SIGHTINGS, ["Bizjet"])
    assert invented("Its bright red livery glides at 43,100 feet.", sheet) == ["feet", "livery", "red"]
    assert invented("The Silver Airways jet has visited 318 times.", sheet) == []          # the operator's own name is not an invention
    assert invented("It has visited 318 times since June.", sheet) == []


def test_a_reply_is_kept_only_if_it_is_a_card():
    assert read_card(json.dumps(GOOD))["title"] == "Falcon Flyer"
    assert read_card("Here you go:\n```json\n" + json.dumps(GOOD) + "\n```")["wonder"] == {"q": "Why?", "a": "Because."}
    for bad in (None, "", "no json here", "{broken", json.dumps([1, 2]), json.dumps({**GOOD, "story": ""}), json.dumps({**GOOD, "type_facts": ["only one"]}),
                json.dumps({**GOOD, "type_facts": "not a list"})):
        assert read_card(bad) is None
    long = read_card(json.dumps({**GOOD, "story": "x" * 5000, "title": "<b>Bold</b>" * 20}))
    assert len(long["story"]) == 600 and len(long["title"]) == 60


def test_cards_are_rewritten_only_when_the_story_has_moved_on():
    writer = Writer(url="http://127.0.0.1:9/v1", model="m")
    assert writer.stale(None, AIRFRAME) is True
    kept = {"v": CARD_VERSION, "seen": 318}
    assert writer.card_for({"facts_json": json.dumps({"card": kept})}) == kept
    assert writer.card_for({"facts_json": json.dumps({"card": {"v": CARD_VERSION - 1}})}) is None and writer.card_for({"facts_json": "not json"}) is None
    assert writer.stale(kept, {"detection_count": 400}) is False and writer.stale(kept, {"detection_count": 636}) is True


def test_no_model_changes_nothing():
    off = Writer(url="", model="")
    assert off.enabled is False and off.ask("hello") is None and off.write_in_background("A01CBC", lambda: None) is False
    away = Writer(url="http://127.0.0.1:9/v1", model="m", timeout=2)                     # nothing listens there
    assert away.write_card(AIRFRAME, SIGHTINGS, None, []) is None and away.failed == 1


def test_one_writing_job_per_aircraft():
    import threading
    writer = Writer(url="http://127.0.0.1:9/v1", model="m")
    done = threading.Event()
    assert writer.write_in_background("A01CBC", done.set) is True
    assert writer.write_in_background("A01CBC", done.set) is False                         # already under way
    assert done.wait(5)


def test_a_page_can_ask_whether_a_card_is_still_being_written():
    import threading
    import time
    writer = Writer(url="http://127.0.0.1:9/v1", model="m")
    started, finish = threading.Event(), threading.Event()

    def slow():
        started.set()
        finish.wait(5)

    assert writer.writing("A01CBC") is False
    assert writer.write_in_background("A01CBC", slow) is True
    assert started.wait(5) and writer.writing("A01CBC") is True          # and stays True on every later ask
    assert writer.writing("B00000") is False
    # a second aircraft waits its turn behind the first: that counts as being written too
    assert writer.write_in_background("B00000", lambda: None) is True and writer.writing("B00000") is True
    finish.set()
    for _ in range(100):
        if not writer.writing("A01CBC") and not writer.writing("B00000"):
            break
        time.sleep(0.02)
    assert writer.writing("A01CBC") is False and writer.writing("B00000") is False

    def breaks():
        raise RuntimeError("the model went away")
    assert writer.write_in_background("C00000", breaks) is True
    for _ in range(100):
        if not writer.writing("C00000"):
            break
        time.sleep(0.02)
    assert writer.writing("C00000") is False                             # a failed job does not leave it "writing" for ever
