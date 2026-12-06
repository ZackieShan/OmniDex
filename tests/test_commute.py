"""The household's commutes. TomTom is stood in for; the key, the home, the places and the roads
are all made up."""
import datetime
import json
import logging
import os
import re
import sys
import urllib.error
import urllib.parse

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import commute  # noqa: E402
from commute import (Commute, clock, leave_for, parse_place, pick_match, plain_road, read_routes, roads_of, said_time,  # noqa: E402
                     slots_of, trouble_of, usual_at, via)
from landdex import TomTomTraffic  # noqa: E402
from settings import SPEC, Settings  # noqa: E402

KEY = "made-up-key-0000"
HOME = (41.0000, -73.0000)                              # a made-up home
OFFICE = (41.2000, -73.4000)                            # and a made-up office, some way west of it
ZONE = datetime.timezone(datetime.timedelta(hours=-4))
MONDAY_0740 = datetime.datetime(2030, 6, 3, 7, 40, tzinfo=ZONE)


def route(seconds, road="I-95 S", metres=30000, usual=None, empty=None, sections=(), points=30):
    """One made-up way of driving it, as TomTom would describe it."""
    line = [{"latitude": 41.0 + 0.2 * i / (points - 1), "longitude": -73.0 - 0.4 * i / (points - 1)} for i in range(points)]
    steps = [{"routeOffsetInMeters": 0, "street": "Elm St", "pointIndex": 0},
             {"routeOffsetInMeters": 800, "roadNumbers": [road], "street": "Some Highway", "pointIndex": 2},
             {"routeOffsetInMeters": metres - 900, "street": "Dock Rd", "pointIndex": points - 3},
             {"routeOffsetInMeters": metres, "pointIndex": points - 1}]
    summary = {"lengthInMeters": metres, "travelTimeInSeconds": seconds, "trafficDelayInSeconds": 0}
    if usual is not None:
        summary["historicTrafficTravelTimeInSeconds"] = usual
    if empty is not None:
        summary["noTrafficTravelTimeInSeconds"] = empty
    return {"summary": summary, "legs": [{"points": line}], "sections": list(sections), "guidance": {"instructions": steps}}


JAM = {"startPointIndex": 8, "endPointIndex": 14, "sectionType": "TRAFFIC", "simpleCategory": "JAM", "effectiveSpeedInKmh": 29,
       "delayInSeconds": 420, "magnitudeOfDelay": 2, "tec": {"causes": [{"mainCauseCode": 1}], "effectCode": 5}}
WORKS = {"startPointIndex": 20, "endPointIndex": 22, "sectionType": "TRAFFIC", "simpleCategory": "ROAD_WORK", "effectiveSpeedInKmh": 80,
         "delayInSeconds": 0, "magnitudeOfDelay": 4}
NOW_ROUTES = [route(1680, "I-95 S", 30000, usual=1500, empty=1200, sections=[WORKS, JAM]),
              route(1500, "I-95 S", 31000, usual=1490, empty=1250),          # the same highway, joined elsewhere: one way, the quicker kept
              route(2100, "CT-15 S", 37000, usual=2000, empty=1900)]


def usual_for(minute):
    """A made-up usual drive by leaving time: quickest early, slowest at half past seven."""
    return 1200 + max(0, 600 - abs(minute - 450) * 5)


class Web:
    """TomTom, made up: every address asked for, and an answer for each kind of question."""

    def __init__(self, found=None):
        self.asked = []
        self.away = False
        self.busy_once = False
        self.now_routes = NOW_ROUTES
        self.found = found if found is not None else [
            {"type": "Point Address", "position": {"lat": OFFICE[0], "lon": OFFICE[1]},
             "address": {"streetNumber": "100", "streetName": "Main Street", "freeformAddress": "100 Main Street, Springfield"}}]

    def routing(self):
        return [u for u in self.asked if "/calculateRoute/" in u]

    def searches(self):
        return [u for u in self.asked if "/search/" in u]

    def __call__(self, url):
        self.asked.append(url)
        if self.away:
            raise OSError("no answer")
        if self.busy_once:
            self.busy_once = False
            raise urllib.error.HTTPError(url, 429, "Too Many Requests", {}, None)
        asked = urllib.parse.parse_qs(urllib.parse.urlsplit(url).query)
        assert asked["key"] == [KEY]
        if "/search/2/geocode/" in url:
            return {"results": self.found}
        if "departAt" in asked:
            when = datetime.datetime.fromisoformat(asked["departAt"][0])
            return {"routes": [{"summary": {"lengthInMeters": 30000, "travelTimeInSeconds": usual_for(when.hour * 60 + when.minute)}, "legs": [], "sections": []}]}
        return {"routes": self.now_routes}


class House:
    """A commute with everything around it made up: the lines of /admin, the clock, the counter."""

    def __init__(self, tmp_path, lines, now=MONDAY_0740, key=KEY, web=None):
        self.web = web or Web()
        self.t = [1_900_000_000.0]
        self.now = [now]
        self.lines = list(lines)
        self.counter = TomTomTraffic(clock=lambda: self.t[0], usage_path=str(tmp_path / "usage.json"), home=HOME, sleep=lambda s: None)
        self.folder = str(tmp_path / "kept")
        self.key = key
        self.commute = self.again()

    def again(self):
        return Commute(lines=lambda: self.lines, key=lambda: self.key, tomtom=lambda: self.counter, home=lambda: HOME,
                       fetch=self.web, clock_=lambda: self.t[0], now=lambda: self.now[0], local=lambda wall: wall.replace(tzinfo=ZONE),
                       folder=self.folder, background=False)


# ---- what somebody typed -------------------------------------------------------------------
def test_a_time_of_day_is_read_however_it_is_typed():
    assert [clock(x) for x in ("8:30", "8.30", "830", "0830", "8", "8am", "8:30 AM", "5pm", "5:15 pm", "17:00", "12am", "12pm")] == \
        [510, 510, 510, 510, 480, 480, 510, 1020, 1035, 1020, 0, 720]
    assert [clock(x) for x in ("", "soon", "25:00", "8:75", "13pm", None)] == [None] * 6
    assert said_time(485) == "08:05" and said_time(1035.4) == "17:15" and said_time(24 * 60 + 5) == "00:05"


def test_a_line_of_the_admin_page_is_a_place():
    place = parse_place("Office | 100 Main St, Springfield | 8:30 | 5pm")
    assert place == {"name": "Office", "address": "100 Main St, Springfield", "at": None, "arrive": 510, "leave": 1020}
    assert parse_place("100 Main St, Springfield, ZZ")["name"] == "Springfield"          # no name given: the town
    assert parse_place("Depot | 41.2000, -73.4000") == {"name": "Depot", "address": "41.2000, -73.4000", "at": (41.2, -73.4), "arrive": None, "leave": None}
    assert parse_place("41.2, -73.4")["name"] == "Work"
    assert parse_place("Office | 100 Main St | soon")["arrive"] is None                   # a time that is not one is left out
    assert parse_place("") is None and parse_place("   |  ") is None and parse_place("Office | ") is None


def test_the_places_and_the_car_are_settings_and_the_places_reach_no_screen(tmp_path):
    for n in (1, 2, 3, 4):
        assert SPEC["commute_%d" % n]["private"] is True and SPEC["commute_%d" % n]["group"] == "Road"
    kept = Settings(path=tmp_path / "settings.json")
    kept.set_many({"commute_1": "Office | 100 Main St, Springfield | 8:30", "car_mpg": "31.5"})
    assert kept.get("commute_1").startswith("Office") and kept.get("car_mpg") == 31.5
    page = kept.client_values()
    assert not any(name.startswith("commute_") for name in page) and page["car_mpg"] == 31.5
    form = {item["key"]: item for item in kept.as_admin_payload()["spec"]}
    assert form["commute_1"]["value"].startswith("Office")                                # the admin page shows it, to be changed


# ---- which answer of the address finder ----------------------------------------------------
def found(kind, lat, lon, number="", street="Mill Street", town="Sometown"):
    return {"type": kind, "position": {"lat": lat, "lon": lon}, "address": {"streetNumber": number, "streetName": street, "municipality": town,
                                                                           "freeformAddress": ("%s %s, %s" % (number, street, town)).strip()}}


def test_an_exact_answer_is_taken_as_it_is():
    results = [found("Point Address", 41.3, -73.2, "12"), found("Address Range", 41.5, -73.9, "12")]
    assert pick_match("12 Mill St, Sometown", results) is results[0]
    assert pick_match("Mill St, Sometown", [found("Street", 41.3, -73.2)]) == found("Street", 41.3, -73.2)
    assert pick_match("12 Mill St", []) is None and pick_match("12 Mill St", [{"type": "Street"}]) is None


def test_a_numbered_answer_on_the_same_stretch_beats_the_bare_street():
    street = found("Street", 41.300, -73.200)
    over_the_line = found("Address Range", 41.310, -73.210, "12", "Mill Street", "Nexttown")          # about 1.4 km on
    assert pick_match("12 Mill St, Sometown", [street, over_the_line]) is over_the_line
    assert pick_match("12 Mill Street, Sometown", [street, found("Address Range", 41.31, -73.21, "12", "Mill St")])["type"] == "Address Range"


def test_the_same_street_name_far_off_or_another_street_is_not_the_place():
    street = found("Street", 41.300, -73.200)
    assert pick_match("12 Mill St, Sometown", [street, found("Address Range", 41.400, -73.200, "12", "Mill Street", "Farville")]) is street   # 11 km
    assert pick_match("12 Mill St, Sometown", [street, found("Address Range", 41.305, -73.200, "12", "Mill Road")]) is street
    assert pick_match("12 Mill St, Sometown", [street, found("Address Range", 41.305, -73.200, "14", "Mill Street")]) is street
    assert pick_match("12 Mill St, Sometown", [found("Street", 41.3, -73.2, street="Hill Street"), found("Address Range", 41.305, -73.2, "12")])["type"] == "Street"


# ---- reading a route -------------------------------------------------------------------------
def test_a_road_is_called_what_people_call_it():
    assert [plain_road(r) for r in ("I-95 S", "CT-15 N", "US-1 S", "NY-27", "Main St", "I-684", "", None)] == \
        ["I-95", "Rt 15", "US-1", "Rt 27", "Main St", "I-684", "", ""]


def test_a_way_is_named_after_the_road_most_of_it_is_on():
    one = route(1500, "I-95 S", 30000)
    assert roads_of(one)[0] == ("I-95", 28300.0) and via(one) == "I-95"
    two = route(1500, "CT-34", 20000)
    two["guidance"]["instructions"].insert(2, {"routeOffsetInMeters": 10800, "roadNumbers": ["CT-15 N"], "pointIndex": 14})
    assert via(two) == "Rt 34 + Rt 15"                                   # two roads that carry nearly as much each
    assert via({"summary": {}}) == "" and roads_of({}) == []


def test_what_is_slow_on_a_route_is_said_with_its_road_and_its_length():
    slow = trouble_of(NOW_ROUTES[0])
    assert len(slow) == 1                                                # the works hold nothing up: left out
    jam = slow[0]
    assert jam["kind"] == "Slow traffic" and jam["road"] == "I-95 S" and jam["delay_min"] == 7 and jam["mph"] == 18
    assert 4.5 < jam["miles"] < 6.0 and 6.0 < jam["in_miles"] < 8.0        # six of the line's twenty-nine steps (25 miles in all), from the eighth
    closed = dict(JAM, simpleCategory="ROAD_CLOSURE", delayInSeconds=0)
    assert trouble_of(route(900, sections=[closed]))[0]["kind"] == "Road closed"
    assert trouble_of(route(900, sections=[dict(JAM, startPointIndex="x"), "junk", {"sectionType": "TOLL"}]))[0].get("miles") is None
    assert trouble_of({}) == []


def test_two_answers_on_the_same_road_are_one_way_and_the_quickest_comes_first():
    ways = read_routes({"routes": NOW_ROUTES})
    assert [(w["via"], w["minutes"]) for w in ways] == [("I-95", 25), ("Rt 15", 35)]
    assert ways[0]["trouble"] == [] and ways[0]["usual_seconds"] == 1490 and ways[0]["empty_seconds"] == 1250 and ways[0]["miles"] == 19.3
    assert len(ways[0]["line"]) == 30 and ways[0]["line"][0] == [41.0, -73.0]
    assert len(read_routes({"routes": [route(900, points=400)]})[0]["line"]) == 90        # a long line is thinned for the map
    bare = read_routes({"routes": [{"summary": {"travelTimeInSeconds": 1234, "lengthInMeters": 16093}}]}, full=False)
    assert bare == [{"seconds": 1234.0, "minutes": 21, "miles": 10.0}]
    assert read_routes({}) == [] and read_routes({"routes": [{"summary": {}}, "junk"]}) == []


def test_the_usual_drive_between_two_figures_and_the_latest_time_to_leave():
    slots = [[m, usual_for(m)] for m in slots_of("to")]
    assert slots[0][0] == 330 and slots[-1][0] == 585 and len(slots) == 18
    assert usual_at(slots, 450) == 1800 and usual_at(slots, 300) == slots[0][1] and usual_at(slots, 900) == slots[-1][1]
    assert usual_at(slots, 457.5) == (usual_for(450) + usual_for(465)) / 2.0
    leave, seconds = leave_for(slots, 510)                               # be there by half past eight
    assert leave + seconds / 60.0 <= 510 < (leave + 1) + usual_at(slots, leave + 1) / 60.0
    assert leave_for([], 510) is None and usual_at([], 500) is None


# ---- the places ---------------------------------------------------------------------------------
def test_an_address_is_looked_up_once_and_kept(tmp_path):
    house = House(tmp_path, ["Office | 100 Main St, Springfield | 8:30"])
    place = house.commute.places()[0]
    assert place["at"] == OFFICE and place["found"] == "100 Main Street, Springfield" and place["exact"] is True
    asked = urllib.parse.parse_qs(urllib.parse.urlsplit(house.web.searches()[0]).query)
    assert asked["countrySet"] == ["US"] and asked["lat"] == ["41.00"] and asked["lon"] == ["-73.00"]   # near home first: the town is enough
    assert "100%20Main%20St%2C%20Springfield" in house.web.searches()[0]
    house.commute.places()
    assert len(house.web.searches()) == 1 and house.counter.usage()["today"]["search"] == 1
    assert house.again().places()[0]["at"] == OFFICE and len(house.web.searches()) == 1   # after a restart too
    assert os.stat(os.path.join(house.folder, Commute.FOUND_FILE)).st_mode & 0o077 == 0     # where they work: the owner's eyes only


def test_a_position_needs_no_looking_up_and_a_missing_address_says_so(tmp_path):
    house = House(tmp_path, ["Depot | 41.2000, -73.4000", "", "Nowhere | 1 Lost Lane"])
    house.web.found = []
    places = house.commute.places()
    assert [p["name"] for p in places] == ["Depot", "Nowhere"] and places[0]["at"] == (41.2, -73.4)
    assert "was not found" in places[1]["problem"] and len(house.web.searches()) == 1
    house.commute.places()
    assert len(house.web.searches()) == 1                               # not asked again the same day
    house.t[0] += 90000
    house.commute.places()
    assert len(house.web.searches()) == 2
    keyless = House(tmp_path / "b", ["Office | 100 Main St"], key="")
    assert "TomTom key" in keyless.commute.places()[0]["problem"] and keyless.web.asked == []


def test_no_more_than_four_places(tmp_path):
    house = House(tmp_path, ["P%d | 41.%d, -73.4" % (n, n) for n in range(1, 8)])
    assert len(house.commute.places()) == 4


# ---- right now -----------------------------------------------------------------------------------
def test_the_drive_right_now_against_the_usual_one(tmp_path):
    house = House(tmp_path, ["Office | 41.2000, -73.4000"])
    said = house.commute.snapshot("to", price=3.50, mpg=25.0)
    assert said["way"] == "to" and said["natural"] == "to" and said["live"] and said["day"] == "Monday" and said["day_is_today"]
    assert said["now_min"] == 460 and said["window"] == [330, 585] and said["slot"] == 15
    place = said["places"][0]
    assert place["name"] == "Office" and place["minutes"] == 25 and place["via"] == "I-95" and place["miles"] == 19.3
    assert place["usual"] == 25 and place["against_usual"] == 0 and place["empty"] == 21 and place["arrive"] == "08:05"
    assert place["ways"] == [{"via": "I-95", "minutes": 25, "miles": 19.3}, {"via": "Rt 15", "minutes": 35, "miles": 23.0}]
    assert place["round_trip"] == {"miles": 39, "dollars": 5.4} and place["at"] == [41.2, -73.4]
    asked = urllib.parse.parse_qs(urllib.parse.urlsplit(house.web.routing()[0]).query)
    assert asked["traffic"] == ["true"] and asked["maxAlternatives"] == ["2"] and asked["sectionType"] == ["traffic"] and "departAt" not in asked
    assert "/calculateRoute/41.00000,-73.00000:41.20000,-73.40000/json" in house.web.routing()[0]
    assert KEY not in json.dumps(said)                                   # the key is in what is asked, never in what is told


def test_a_jam_on_the_only_way_is_named_and_counted_against_the_usual(tmp_path):
    house = House(tmp_path, ["Office | 41.2000, -73.4000"])
    house.web.now_routes = [NOW_ROUTES[0]]
    place = house.commute.snapshot("to")["places"][0]
    assert place["minutes"] == 28 and place["against_usual"] == 3
    assert place["trouble"][0]["road"] == "I-95 S" and place["trouble"][0]["delay_min"] == 7 and "round_trip" not in place


def test_coming_home_is_asked_the_other_way_round_and_the_hour_picks_the_way(tmp_path):
    house = House(tmp_path, ["Office | 41.2000, -73.4000 | 8:30 | 17:15"])
    assert house.commute.snapshot()["way"] == "to"                        # 07:40
    house.now[0] = MONDAY_0740.replace(hour=16, minute=5)
    said = house.commute.snapshot()
    assert said["way"] == "home" and said["natural"] == "home" and said["window"] == [870, 1155]
    assert "/calculateRoute/41.20000,-73.40000:41.00000,-73.00000/json" in house.web.routing()[-1]
    assert house.commute.snapshot("to")["way"] == "to" and house.commute.snapshot("sideways")["way"] == "home"


def test_a_drive_is_kept_five_minutes_when_people_travel_and_longer_otherwise(tmp_path):
    house = House(tmp_path, ["Office | 41.2000, -73.4000"])
    house.commute.snapshot("to")
    house.t[0] += 240
    assert house.commute.snapshot("to")["places"][0]["age_s"] == 240 and len(house.web.routing()) == 1
    house.t[0] += 90                                                     # five and a half minutes: asked again
    house.commute.snapshot("to")
    assert len(house.web.routing()) == 2
    house.now[0] = MONDAY_0740.replace(hour=12, minute=30)               # midday: nobody is setting off
    house.t[0] += 600
    house.commute.snapshot("to")
    assert len(house.web.routing()) == 2
    house.t[0] += 700                                                    # twenty minutes and more
    house.commute.snapshot("to")
    assert len(house.web.routing()) == 3
    house.now[0] = MONDAY_0740 + datetime.timedelta(days=5)              # a Saturday morning: the same patience
    house.t[0] += 600
    said = house.commute.snapshot("to")
    assert len(house.web.routing()) == 3 and said["day"] == "Monday" and said["day_is_today"] is False and said["natural"] == "to"


def test_with_little_of_the_days_allowance_left_a_drive_is_kept_longer(tmp_path):
    house = House(tmp_path, ["Office | 41.2000, -73.4000"])
    house.commute.snapshot("to")
    house.counter._usage["d"]["routing"] = 580 - 100                     # a hundred requests left today
    house.t[0] += 900
    house.commute.snapshot("to")
    assert len(house.web.routing()) == 1                                 # fifteen minutes old: still kept
    house.t[0] += 400
    house.commute.snapshot("to")
    assert len(house.web.routing()) == 2
    assert house.counter.room("routing") == 99 and house.counter.room("search") >= 1


def test_no_answer_keeps_the_old_one_and_a_busy_reply_is_asked_once_more(tmp_path, caplog, monkeypatch):
    house = House(tmp_path, ["Office | 41.2000, -73.4000"])
    assert house.commute.snapshot("to")["places"][0]["minutes"] == 25
    house.web.away, house.t[0] = True, house.t[0] + 400
    with caplog.at_level(logging.WARNING):
        old = house.commute.snapshot("to")["places"][0]
    assert old["minutes"] == 25 and old["age_s"] == 400
    assert "a routing request failed (OSError)" in caplog.text and KEY not in caplog.text
    house.web.away, house.web.busy_once = False, True
    monkeypatch.setattr(commute.time, "sleep", lambda s: None)       # put back when this test ends: the module is everybody's
    assert house.commute.snapshot("to")["places"][0]["age_s"] == 0
    assert len(house.web.routing()) == 4                                 # the first, the failed one, the refused one, and once more


def test_without_a_key_nothing_is_asked_and_the_page_is_told_why(tmp_path):
    house = House(tmp_path, ["Office | 41.2000, -73.4000"], key="")
    said = house.commute.snapshot("to")
    assert said["live"] is False and "TomTom key" in said["note"] and "minutes" not in said["places"][0] and house.web.asked == []
    assert "No places yet" in House(tmp_path / "b", []).commute.snapshot()["note"]


# ---- the usual drive, learnt in the background -------------------------------------------------------
def test_the_usual_drive_is_asked_for_next_weeks_same_day_a_quarter_of_an_hour_at_a_time(tmp_path):
    house = House(tmp_path, ["Office | 41.2000, -73.4000 | 8:30"])
    first = house.commute.snapshot("to")["places"][0]
    assert first["learning"] is True and "curve" not in first and len(house.web.routing()) == 1
    house.commute.learn()
    asked = [urllib.parse.parse_qs(urllib.parse.urlsplit(u).query) for u in house.web.routing()[1:]]
    assert len(asked) == 18 and all(a["routeRepresentation"] == ["summaryOnly"] and "maxAlternatives" not in a for a in asked)
    assert asked[0]["departAt"] == ["2030-06-10T05:30:00-04:00"] and asked[-1]["departAt"] == ["2030-06-10T09:45:00-04:00"]   # next Monday, not today
    place = house.commute.snapshot("to")["places"][0]
    assert len(place["curve"]) == 18 and place["curve"][0] == {"m": 330, "at": "05:30", "minutes": 20} and "learning" not in place
    assert place["quickest"] == {"m": 330, "at": "05:30", "minutes": 20} and place["slowest"] == {"m": 450, "at": "07:30", "minutes": 30}
    assert len(house.web.routing()) == 19                                # kept: not asked for again
    assert len(house.again().usual({"at": OFFICE}, "to", 0)) == 18       # nor after a restart


def test_when_to_leave_to_be_there_on_time_and_sooner_when_today_is_heavier(tmp_path):
    house = House(tmp_path, ["Office | 41.2000, -73.4000 | 8:30"])
    house.commute.snapshot("to")
    house.commute.learn()
    leave = house.commute.snapshot("to")["places"][0]["leave_by"]
    assert leave["for"] == "08:30" and leave["heavier"] == 0 and leave["m"] + leave["minutes"] <= 510 and leave["at"] == said_time(leave["m"])
    usual = leave["m"]
    house.web.now_routes = [route(1800, usual=1500, empty=1200)]          # today: five minutes worse than usual
    house.t[0] += 400
    heavy = house.commute.snapshot("to")["places"][0]["leave_by"]
    assert heavy["heavier"] == 5 and heavy["m"] == usual - 5
    house.now[0] = MONDAY_0740.replace(hour=5, minute=0)                  # hours before: today's traffic says nothing yet
    house.t[0] += 3000
    assert house.commute.snapshot("to")["places"][0]["leave_by"]["heavier"] == 0


def test_coming_home_says_when_they_would_be_home(tmp_path):
    house = House(tmp_path, ["Office | 41.2000, -73.4000 | 8:30 | 17:15"], now=MONDAY_0740.replace(hour=16, minute=5))
    house.commute.snapshot()
    house.commute.learn()
    place = house.commute.snapshot()["places"][0]
    assert len(place["curve"]) == 20 and place["curve"][0]["at"] == "14:30" and place["curve"][-1]["at"] == "19:15"
    assert place["home_by"] == {"leave": "17:15", "at": "17:35", "minutes": 20} and "leave_by" not in place
    assert place["arrive"] == "16:30"                                    # leaving now


def test_the_curves_wait_while_the_days_allowance_is_short_and_a_failed_one_is_tried_later(tmp_path):
    house = House(tmp_path, ["Office | 41.2000, -73.4000"])
    house.counter._usage["d"]["routing"] = 580 - 160                      # room for 160: less than a curve and the reserve
    house.commute.snapshot("to")
    house.commute.learn()
    assert len(house.web.routing()) == 1 and "curve" not in house.commute.snapshot("to")["places"][0]
    house.counter._usage["d"]["routing"] = 0
    house.t[0] += Commute.TRY_AGAIN + 10
    house.commute.snapshot("to")                                         # asks for the curve again, now there is room
    house.web.away = True                                                # but TomTom is away half-way through
    house.commute.learn()
    assert "curve" not in house.commute.snapshot("to")["places"][0]
    house.web.away = False
    house.t[0] += Commute.TRY_AGAIN + 10
    house.commute.snapshot("to")
    house.commute.learn()
    assert len(house.commute.snapshot("to")["places"][0]["curve"]) == 18


def test_in_the_evening_the_page_looks_at_the_next_working_day(tmp_path):
    house = House(tmp_path, ["Office | 41.2000, -73.4000 | 8:30"], now=MONDAY_0740.replace(hour=21, minute=10))
    said = house.commute.snapshot()
    assert said["way"] == "to" and said["natural"] == "to" and said["day"] == "Tuesday" and said["day_is_today"] is False
    house.commute.learn()
    asked = urllib.parse.parse_qs(urllib.parse.urlsplit(house.web.routing()[1]).query)
    assert asked["departAt"] == ["2030-06-04T05:30:00-04:00"]             # tomorrow, a Tuesday
    friday = House(tmp_path / "b", ["Office | 41.2000, -73.4000"], now=MONDAY_0740.replace(day=7, hour=20, minute=0))
    assert friday.commute.snapshot()["day"] == "Monday"                   # Friday night: the next working day is Monday
    assert House(tmp_path / "c", ["Office | 41.2, -73.4"], now=MONDAY_0740.replace(hour=19, minute=59)).commute.snapshot()["day"] == "Monday"


def test_on_a_weekend_the_usual_drive_shown_is_mondays(tmp_path):
    saturday = MONDAY_0740 + datetime.timedelta(days=5)
    house = House(tmp_path, ["Office | 41.2000, -73.4000 | 8:30"], now=saturday)
    house.commute.snapshot("to")
    house.commute.learn()
    asked = urllib.parse.parse_qs(urllib.parse.urlsplit(house.web.routing()[1]).query)
    assert asked["departAt"] == ["2030-06-10T05:30:00-04:00"]             # the Monday coming
    place = house.commute.snapshot("to")["places"][0]
    assert place["leave_by"]["heavier"] == 0 and len(place["curve"]) == 18


def test_landdex_opens_on_the_road_view():
    root = os.path.join(os.path.dirname(__file__), "..")
    with open(os.path.join(root, "static", "js", "pokedex.js"), encoding="utf-8") as f:
        main = f.read()
    assert "land: 'land-road'" in main and "land: 'land-history'" not in main      # the view LandDex opens on, and comes back to
    assert "stats: 'land-road'" in main                                           # and its button in the row under the screen


# ---- the route --------------------------------------------------------------------------------------
def test_the_route_tells_a_page_the_drives_and_the_train_where_a_station_is_near(tmp_path, monkeypatch):
    import api
    house = House(tmp_path, ["Office | 41.2000, -73.4000"])
    monkeypatch.setattr(api, "_commute", house.commute)
    monkeypatch.setattr(api, "_land", None)

    class Prices:
        def price(self):
            return 3.50

    monkeypatch.setattr(api, "_fuel", Prices())
    said = api.api_commute("to")
    assert said["places"][0]["minutes"] == 25 and said["places"][0]["round_trip"]["dollars"] == 5.4 and "train" not in said["places"][0]

    class Trains:
        def next_rides(self):
            return {"Somewhere": {"depart": 1_900_000_600, "minutes": 26}}

    class Land:
        gtfs = Trains()

    monkeypatch.setattr(api, "_land", Land())
    monkeypatch.setattr(api, "TVC_TARGETS", [("Somewhere", 41.2050, -73.4000), ("Elsewhere", 41.9, -73.9)])
    place = api.api_commute("to")["places"][0]
    assert place["train"] == {"station": "Somewhere", "minutes": 26, "depart": 1_900_000_600, "miles_on": 0.3}
    monkeypatch.setattr(api, "TVC_TARGETS", [("Elsewhere", 41.9, -73.9)])
    assert "train" not in api.api_commute("to")["places"][0]              # no station near the place: no train
    assert re.fullmatch(r"\d\d:\d\d", place["arrive"])
