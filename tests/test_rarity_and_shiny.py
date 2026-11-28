"""Rarity from the family's own sky, and shiny catches."""
import os
import sqlite3
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from classifier import SkyRarity, rarity_and_reason, rarity_for  # noqa: E402
from database import Database  # noqa: E402

HISTORY = {"E75L": 4030, "B77W": 362, "A320": 2099, "B738": 27000, "C172": 1372, "A388": 68, "TBM7": 136, "H60": 35, "RV4": 7, "G73": 1}


def sky():
    found = SkyRarity()
    found.load(HISTORY)
    return found


def test_before_there_is_enough_history_the_fixed_lists_decide():
    young = SkyRarity(min_history=500)
    young.load({"B77W": 3, "C172": 20})
    assert young.ready is False
    assert rarity_for({"type_code": "B77W"}, young) == "Epic" == rarity_for({"type_code": "B77W"})       # as the lists say
    assert rarity_for({"type_code": "C172"}, young) == "Common"


def test_rarity_follows_how_often_a_type_is_caught_here():
    own = sky()
    assert own.ready and own.total == sum(HISTORY.values())
    assert rarity_for({"type_code": "B77W"}, own) == "Common"          # a wide-body is everyday under an airport's approach
    assert rarity_for({"type_code": "E75L"}, own) == "Common"
    assert rarity_for({"type_code": "TBM7"}, own) == "Uncommon"
    assert rarity_for({"type_code": "h60"}, own) == "Rare"             # 35 of 35,000; and codes are read in any case
    assert rarity_for({"type_code": "RV4"}, own) == "Epic"
    assert rarity_for({"type_code": "G73"}, own) == "Epic"             # the only one ever caught
    assert rarity_for({"type_code": "XQ99"}, own) == "Epic"            # never caught before: the rarest there is
    assert rarity_for({"type_code": ""}, own) == "Common"              # nobody knows what it is


def test_icons_stay_legendary_and_military_stays_at_least_rare():
    own = sky()
    assert rarity_for({"type_code": "A388"}, own) == "Legendary"       # 68 catches, and still an A380
    assert rarity_for({"type_code": "C172", "is_military": 1}, own) == "Rare"
    assert rarity_for({"hex": "AE1234", "type_code": ""}, own) == "Rare"            # a military address, type unknown
    assert rarity_for({"type_code": "RV4", "is_military": 1}, own) == "Epic"        # the floor never lowers anything


def test_the_reason_is_a_sentence_a_child_can_read():
    own = sky()
    assert rarity_and_reason({"type_code": "B77W", "model": "Boeing 777-300ER"}, own) == \
        ("Common", f"This type (Boeing 777-300ER) has been caught 362 times here, out of {sum(HISTORY.values()):,} catches.")
    assert rarity_and_reason({"type_code": "G73", "model": "Grumman Mallard"}, own)[1] == "The only Grumman Mallard ever caught here."
    assert rarity_and_reason({"type_code": "XQ99"}, own)[1] == "The first XQ99 ever caught here."
    assert "always Legendary" in rarity_and_reason({"type_code": "A388"}, own)[1]
    assert rarity_and_reason({"type_code": "C172", "model": "Cessna 172", "is_military": 1}, own)[1].endswith("Military, so at least Rare.")


def _caught(db, hex_code, type_code, times=1):
    db.get_or_create_airframe(hex_code)
    db.update_airframe(hex_code, type_code=type_code)
    for _ in range(times):
        db.start_sighting(hex_code, time.time())
        db.increment_detection_count(hex_code)


def test_the_tracker_brings_every_airframe_in_line(tmp_path):
    from main import EnrichmentPipeline

    db = Database(str(tmp_path / "skydex.db"))
    _caught(db, "AAA001", "B738")                                       # the everyday airliner…
    _caught(db, "AAA002", "B77W", 9)
    _caught(db, "AAA003", "A388", 1)
    raw = sqlite3.connect(str(tmp_path / "skydex.db"))
    raw.execute("UPDATE airframes SET detection_count = 5000 WHERE hex = 'AAA001'")          # …caught five thousand times
    raw.execute("UPDATE airframes SET rarity = 'Epic' WHERE hex = 'AAA002'")       # as the fixed list had it
    seen_before = raw.execute("SELECT last_seen FROM airframes WHERE hex = 'AAA002'").fetchone()[0]
    raw.commit()

    tracker = EnrichmentPipeline.__new__(EnrichmentPipeline)
    tracker.db, tracker.sky, tracker._sky_refreshed = db, SkyRarity(min_history=500), 0.0
    assert tracker.refresh_rarity() == 2                                # the 777 → Uncommon (9 of 5,010), the A380 → Legendary
    assert db.get_airframe("AAA002")["rarity"] == "Uncommon" and db.get_airframe("AAA003")["rarity"] == "Legendary"
    assert db.get_airframe("AAA001")["rarity"] == "Common"
    assert db.get_airframe("AAA002")["last_seen"] == seen_before        # re-grading is not a sighting
    assert tracker.refresh_rarity() == 0                                # not again for half an hour
    assert tracker.refresh_rarity(force=True) == 0                      # and nothing left to change


def test_shiny_catches(tmp_path):
    db = Database(str(tmp_path / "skydex.db"))
    now = time.time()
    db.get_or_create_airframe("AAA001")
    assert db.shiny_reason("AAA001", "B738", now) == "first_of_type"    # nothing of this type caught yet
    _caught(db, "AAA001", "B738")
    db.get_or_create_airframe("AAA002")
    assert db.shiny_reason("AAA002", "B738", now) is None               # a second 737 on a day that already has a catch
    assert db.shiny_reason("AAA002", "A388", now) == "first_of_type"
    assert db.shiny_reason("AAA002", "B738", now, milestone_every=2) == "milestone"       # the household's 2nd catch
    assert db.shiny_reason("AAA002", "B738", now + 86400 * 3) == "first_of_day"           # nothing caught yet that day
    assert db.shiny_reason("AAA002", "", now) is None                   # an unknown type cannot be a first of its kind
    assert db.shiny_reason("AAA002", "A388", now, first_of_type=False) is None

    sighting = db.start_sighting("AAA002", now, shiny="first_of_type")
    assert db.get_live_shinies(now - 600) == {"AAA002": "first_of_type"}
    assert db.get_live_shinies(now + 600) == {}                         # it has left the sky
    assert db.get_sightings_for_airframe("AAA002")[0]["shiny"] == "first_of_type" and sighting > 0


def test_switching_own_sky_off_puts_the_fixed_lists_back(tmp_path):
    from main import EnrichmentPipeline

    db = Database(str(tmp_path / "skydex.db"))
    _caught(db, "AAA001", "B738")
    _caught(db, "AAA002", "B77W", 9)
    raw = sqlite3.connect(str(tmp_path / "skydex.db"))
    raw.execute("UPDATE airframes SET detection_count = 5000 WHERE hex = 'AAA001'")
    raw.commit()
    tracker = EnrichmentPipeline.__new__(EnrichmentPipeline)
    tracker.db, tracker.sky, tracker._sky_refreshed = db, SkyRarity(min_history=500), 0.0
    tracker.refresh_rarity()
    assert db.get_airframe("AAA002")["rarity"] == "Uncommon"
    tracker.sky = None                                                  # rarity_from_own_sky = False
    assert tracker.refresh_rarity(force=True) == 1
    assert db.get_airframe("AAA002")["rarity"] == "Epic"                # the wide-body list again


def test_one_type_under_two_codes_is_one_type(tmp_path):
    from classifier import canonical_type, same_type_codes

    assert canonical_type("e175") == "E75L" and canonical_type("ZZZZ") == "" and canonical_type(None) == ""
    assert same_type_codes("E75L") == ["E75L", "E175"] and same_type_codes("ZZZZ") == []
    own = SkyRarity()
    own.load({"E75L": 4030, "E175": 7, "B738": 30000, "ZZZZ": 5})
    assert own.count("E175") == 4037 and own.total == 34037                     # counted together; "no designator" is not a type
    assert rarity_for({"type_code": "E175"}, own) == "Common" and rarity_for({"type_code": "ZZZZ"}, own) == "Common"

    db = Database(str(tmp_path / "skydex.db"))
    _caught(db, "AAA001", "E75L")
    db.get_or_create_airframe("AAA002")
    assert db.shiny_reason("AAA002", "E175", time.time()) is None               # not a first of its kind: it is an E75L
    assert db.shiny_reason("AAA002", "ZZZZ", time.time()) is None


def test_the_catches_going_on_now(tmp_path):
    db = Database(str(tmp_path / "skydex.db"))
    now = time.time()
    db.get_or_create_airframe("AAA001")
    db.get_or_create_airframe("AAA002")
    old = db.start_sighting("AAA001", now - 4000)                       # an hour ago, long over
    db.update_sighting(old, now - 3900)
    live = db.start_sighting("AAA001", now - 30, shiny="first_of_day")  # the same aircraft, back again
    db.update_sighting(live, now - 2)
    other = db.start_sighting("AAA002", now - 500)
    db.update_sighting(other, now - 400)                                # left a while ago, within the session gap
    found = db.get_open_sightings(now - 600)
    assert set(found) == {"AAA001", "AAA002"}
    assert found["AAA001"]["id"] == live and found["AAA001"]["shiny"] == "first_of_day" and now - found["AAA001"]["ended_at"] < 5
    assert now - found["AAA002"]["ended_at"] > 300                       # not in the circle any more
    assert db.get_open_sightings(now + 10) == {}


def test_the_vessels_in_range_now_first_catch_or_back_again(tmp_path):
    db = Database(str(tmp_path / "skydex.db"))
    now = time.time()
    for mmsi in ("111", "222", "333"):
        db.get_or_create_vessel(mmsi)
    # 111: a regular — seen twelve days ago, and in range again now
    old = db.start_vessel_sighting("111", now - 12 * 86400)
    db.update_vessel_sighting(old, now - 12 * 86400 + 600)
    back = db.start_vessel_sighting("111", now - 40)
    db.update_vessel_sighting(back, now - 3)
    # 222: never seen before
    new = db.start_vessel_sighting("222", now - 20)
    db.update_vessel_sighting(new, now - 2)
    # 333: left an hour ago
    gone = db.start_vessel_sighting("333", now - 4000)
    db.update_vessel_sighting(gone, now - 3600)

    found = db.get_open_vessel_sightings(now - 120)
    assert set(found) == {"111", "222"}
    assert found["111"]["id"] == back and abs(found["111"]["before"] - (now - 12 * 86400 + 600)) < 1
    assert found["222"]["id"] == new and found["222"]["before"] is None
    assert found["222"]["dex_number"] == db.get_vessel("222")["dex_number"]

    import api
    first = api._vessel_catch(found["222"], now)
    assert first == {"id": new, "at": found["222"]["started_at"], "first": True, "away_days": None}
    again = api._vessel_catch(found["111"], now)
    assert again["first"] is False and 11.9 < again["away_days"] < 12.1
    assert api._vessel_catch(found["111"], now + 60) is None          # not heard for a minute: no longer "now"
    assert api._vessel_catch(None, now) is None
