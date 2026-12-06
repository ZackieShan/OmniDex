"""Live traffic from TomTom for the Road view. TomTom is stood in for; the key and the roads are made up."""
import json
import os
import sys
import urllib.parse

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import landdex  # noqa: E402
from landdex import RoadClient, TomTomTraffic  # noqa: E402
from settings import SPEC, is_secret  # noqa: E402

KEY = "made-up-key-0000"
PNG = b"\x89PNG\r\n\x1a\n" + b"made-up-tile"
HOME = (41.19, -73.12)                      # a made-up home on the shore

REPLY = {"incidents": [
    {"type": "Feature", "geometry": {"type": "LineString", "coordinates": [[-73.20, 41.17], [-73.19, 41.18], [-73.18, 41.19]]},
     "properties": {"iconCategory": 6, "magnitudeOfDelay": 3, "events": [{"description": "Stationary traffic", "code": 101, "iconCategory": 6}],
                    "from": "Exit 30", "to": "Exit 27", "length": 4023.4, "delay": 780, "roadNumbers": ["I-95"]}},
    {"type": "Feature", "geometry": {"type": "Point", "coordinates": [-73.10, 41.20]},
     "properties": {"iconCategory": 8, "magnitudeOfDelay": 4, "events": [{"description": "Closed"}], "from": "Main St", "to": "Elm St",
                    "length": 240.0, "delay": 0, "roadNumbers": []}},
    {"type": "Feature", "geometry": {"type": "Point", "coordinates": [-73.30, 41.14]},
     "properties": {"iconCategory": 1, "magnitudeOfDelay": 2, "events": [{"description": "Accident"}], "from": "Exit 21", "to": "Exit 22",
                    "length": 500.0, "delay": 240, "roadNumbers": ["CT-15"]}},
    # a slow side street: not news
    {"type": "Feature", "geometry": {"type": "Point", "coordinates": [-73.11, 41.21]},
     "properties": {"iconCategory": 6, "magnitudeOfDelay": 1, "events": [{"description": "Slow traffic"}], "from": "Oak St", "to": "Pine St",
                    "length": 300.0, "delay": 45, "roadNumbers": []}},
    # a side street closed forty miles away: no business of this house
    {"type": "Feature", "geometry": {"type": "Point", "coordinates": [-73.93, 40.83]},
     "properties": {"iconCategory": 8, "magnitudeOfDelay": 4, "events": [{"description": "Closed"}], "from": "W 1st St", "to": "W 2nd St",
                    "length": 100.0, "delay": 0, "roadNumbers": []}},
    # works on a highway far away, nothing held up: not news either; but a jam there is, though a small one
    {"type": "Feature", "geometry": {"type": "Point", "coordinates": [-73.85, 40.84]},
     "properties": {"iconCategory": 9, "magnitudeOfDelay": 0, "events": [{"description": "Roadworks"}], "from": "Exit 5", "to": "Exit 6",
                    "length": 900.0, "delay": 0, "roadNumbers": ["I-95 S"]}},
    {"type": "Feature", "geometry": {"type": "Point", "coordinates": [-73.84, 40.84]},
     "properties": {"iconCategory": 6, "magnitudeOfDelay": 1, "events": [{"description": "Slow traffic"}], "from": "Exit 6", "to": "Exit 7",
                    "length": 1200.0, "delay": 150, "roadNumbers": ["I-95 S", "Cross Bronx Exp W"]}},
    "not an incident", {"type": "Feature"},
]}


class Web:
    """TomTom, made up: remembers every address asked for and answers as told."""

    def __init__(self, answer=None):
        self.asked = []
        self.answer = answer if answer is not None else json.dumps(REPLY).encode()
        self.fail = False

    def __call__(self, url):
        self.asked.append(url)
        if self.fail:
            raise OSError("no answer")
        return self.answer


class Clock:
    def __init__(self):
        self.now = 1_800_000_000.0          # a made-up moment

    def __call__(self):
        return self.now


def traffic(tmp_path, web=None, clock=None, home=HOME):
    return TomTomTraffic(fetch=web or Web(), clock=clock or Clock(), usage_path=str(tmp_path / "usage.json"),
                         home=home, sleep=lambda seconds: None)


def test_the_reply_becomes_the_road_views_list_the_familys_roads_first_then_what_is_near_home():
    found = TomTomTraffic.read_incidents(REPLY, HOME)
    # highways a drive from here is made on, the longest hold-up first; then the closed street near home
    assert [(i["kind"], i["where"].split(":")[0]) for i in found] == [
        ("Traffic Jam", "I-95"), ("Accident", "CT-15"), ("Traffic Jam", "I-95 S/Cross Bronx Exp W"), ("Road Closed", "Main St to Elm St")]
    jam = found[0]
    assert jam["where"] == "I-95: Exit 30 to Exit 27" and jam["detail"] == "Stationary traffic · +13 min · 2.5 mi"
    assert jam["delay_min"] == 13 and jam["src"] == "TomTom" and jam["highway"] is True
    assert (jam["lat"], jam["lon"]) == (41.18, -73.19)                                       # the middle of the stretch
    near = found[3]
    assert near["detail"] == "Closed" and (near["lat"], near["lon"]) == (41.20, -73.10) and near["highway"] is False and near["miles"] == 1
    kinds = [i["kind"] for i in found]
    assert "Road Works" not in kinds                                                         # works with nothing held up
    assert len([i for i in found if i["kind"] == "Road Closed"]) == 1                        # the far side street is left out
    assert all("Oak St" not in i["where"] for i in found)                                    # and the slow side street near home
    assert TomTomTraffic.read_incidents({}, HOME) == [] and TomTomTraffic.read_incidents({"incidents": None}) == []
    many = {"incidents": [REPLY["incidents"][0]] * 40}
    assert len(TomTomTraffic.read_incidents(many, HOME)) == 12


def test_without_a_home_to_measure_from_only_numbered_roads_are_kept():
    found = TomTomTraffic.read_incidents(REPLY)
    assert [i["kind"] for i in found] == ["Traffic Jam", "Accident", "Traffic Jam"] and all(i["miles"] is None for i in found)


def test_incidents_are_asked_for_at_most_every_twenty_minutes(tmp_path):
    web, clock = Web(), Clock()
    t = traffic(tmp_path, web, clock)
    first = t.incidents(KEY)
    assert len(first) == 4 and len(web.asked) == 1
    asked = urllib.parse.urlsplit(web.asked[0])
    query = urllib.parse.parse_qs(asked.query)
    assert asked.netloc == "api.tomtom.com" and asked.path == "/traffic/services/5/incidentDetails"
    assert query["key"] == [KEY] and query["bbox"] == ["-73.9500,40.8000,-72.8500,41.4000"] and query["timeValidityFilter"] == ["present"]
    assert query["fields"][0].startswith("{incidents{") and "roadNumbers" in query["fields"][0]
    clock.now += 19 * 60
    assert t.incidents(KEY) == first and len(web.asked) == 1                                 # kept
    clock.now += 2 * 60
    t.incidents(KEY)
    assert len(web.asked) == 2 and t.usage()["this_month"]["incidents"] == 2 and t.usage()["today"]["incidents"] == 2
    assert t.incidents("") is None and len(web.asked) == 2                                   # no key: nothing is asked


def test_when_tomtom_does_not_answer_the_last_list_is_kept_or_none_is_given(tmp_path):
    web, clock = Web(), Clock()
    t = traffic(tmp_path, web, clock)
    web.fail = True
    assert t.incidents(KEY) is None                       # never answered: the caller falls back on its older source
    web.fail = False
    kept = t.incidents(KEY)
    clock.now += 30 * 60
    web.fail = True
    assert t.incidents(KEY) == kept                       # answered before: that list stands until it answers again
    web.fail = False
    web.answer = b"not json"
    clock.now += 30 * 60
    assert t.incidents(KEY) == kept


def test_the_months_allowance_is_never_used_up(tmp_path):
    web, clock = Web(), Clock()
    t = traffic(tmp_path, web, clock)
    t._usage["m"]["incidents"] = int(0.9 * TomTomTraffic.ALLOWANCE["incidents"])
    assert t.incidents(KEY) is None and web.asked == []                                      # nine tenths gone: it stops asking
    t._usage["m"]["tiles"] = int(0.9 * TomTomTraffic.ALLOWANCE["tiles"])
    assert t.tile(KEY, 10, 301, 380) is None and web.asked == []
    assert t.take("routing") is True and t.take("reach") is True                             # each kind has its own count
    clock.now += 40 * 86400                                                                  # the month turns
    assert len(t.incidents(KEY)) == 4 and t.usage()["this_month"]["incidents"] == 1 and t.usage()["this_month"]["routing"] == 0
    # and the count is there after a restart
    again = traffic(tmp_path, Web(), clock)
    assert again.usage()["this_month"]["incidents"] == 1 and again.usage()["today"]["incidents"] == 1


def test_one_day_cannot_use_more_than_its_share_of_the_month(tmp_path):
    clock = Clock()
    t = traffic(tmp_path, Web(), clock)
    share = int(0.9 * TomTomTraffic.ALLOWANCE["routing"] / 31)
    assert sum(1 for _ in range(share + 50) if t.take("routing")) == share                   # 580 routes in a day, then no more
    assert t.take("routing") is False and t.take("reach") is True
    clock.now += 86400                                                                       # the next day: its own share
    assert t.take("routing") is True and t.usage()["today"]["routing"] == 1 and t.usage()["this_month"]["routing"] == share + 1
    # a month of full days stays under the allowance
    assert share * 31 <= 0.9 * TomTomTraffic.ALLOWANCE["routing"]


def test_the_count_kept_in_its_first_form_is_still_read(tmp_path):
    clock = Clock()
    month = traffic(tmp_path, Web(), clock)._month()
    (tmp_path / "usage.json").write_text(json.dumps({"month": month, "incidents": 7, "tiles": 300}))
    t = traffic(tmp_path, Web(), clock)
    assert t.usage()["this_month"] == {"routing": 0, "incidents": 7, "reach": 0, "tiles": 300, "search": 0} and t.usage()["today"]["incidents"] == 0


def test_requests_that_are_not_tiles_go_out_a_quarter_of_a_second_apart(tmp_path):
    slept = []
    clock = Clock()
    t = TomTomTraffic(fetch=Web(), clock=clock, usage_path=str(tmp_path / "usage.json"), home=HOME, sleep=slept.append)
    for _ in range(4):
        t.pace()
    assert slept == [0.25, 0.5, 0.75]                                                        # the first goes at once
    clock.now += 10
    t.pace()
    assert len(slept) == 3                                                                   # after a quiet spell, at once again


# ---- how far a drive gets ----------------------------------------------------------------------

RANGE = {"reachableRange": {"center": {"latitude": 41.19, "longitude": -73.12},
                            "boundary": [{"latitude": 41.30, "longitude": -73.12}, {"latitude": 41.19, "longitude": -72.98},
                                         {"latitude": 41.10, "longitude": -73.12}, {"latitude": 41.19, "longitude": -73.30}]}}


def test_the_drive_range_is_three_edges_kept_half_an_hour(tmp_path):
    web, clock = Web(json.dumps(RANGE).encode()), Clock()
    t = traffic(tmp_path, web, clock)
    rings = t.reach(KEY)
    assert [r["minutes"] for r in rings] == [15, 30, 60] and rings[0]["points"][0] == [41.3, -73.12] and len(rings[0]["points"]) == 4
    assert len(web.asked) == 3 and t.usage()["this_month"]["reach"] == 3
    asked = urllib.parse.urlsplit(web.asked[1])
    query = urllib.parse.parse_qs(asked.query)
    assert asked.path == "/routing/1/calculateReachableRange/41.19000,-73.12000/json"
    assert query["timeBudgetInSec"] == ["1800"] and query["traffic"] == ["true"] and query["key"] == [KEY]
    clock.now += 29 * 60
    assert t.reach(KEY) == rings and len(web.asked) == 3                                     # kept
    clock.now += 2 * 60
    web.fail = True
    assert t.reach(KEY) == rings                                                             # no answer: the last one stands
    assert t.reach("") is None and traffic(tmp_path, web, clock, home=None).reach(KEY) is None


def test_the_drive_range_stops_when_its_allowance_is_nearly_used(tmp_path):
    web, clock = Web(json.dumps(RANGE).encode()), Clock()
    t = traffic(tmp_path, web, clock)
    t._usage["m"]["reach"] = int(0.9 * TomTomTraffic.ALLOWANCE["reach"])
    assert t.reach(KEY) is None and web.asked == []


# ---- the drive legs are counted and spaced too ---------------------------------------------------

def test_a_drive_leg_is_counted_and_gives_way_when_the_allowance_is_nearly_used(tmp_path, monkeypatch):
    asked = []

    def read(url):
        asked.append(url.split("/")[2])
        if "tomtom" in url:
            return {"routes": [{"summary": {"travelTimeInSeconds": 1500, "trafficDelayInSeconds": 300, "lengthInMeters": 32187}}]}
        return {"routes": [{"duration": 1260.0, "distance": 32187.0}]}

    monkeypatch.setattr(RoadClient, "_read", staticmethod(read))
    monkeypatch.delenv("SKYDEX_ORS_KEY", raising=False)
    t = traffic(tmp_path)
    road = RoadClient(*HOME, tomtom=t)
    assert road.drive(41.5, -72.5, tomtom_key=KEY)["live"] is True and t.usage()["this_month"]["routing"] == 1
    t._usage["m"]["routing"] = int(0.9 * TomTomTraffic.ALLOWANCE["routing"])
    leg = road.drive(41.6, -72.6, tomtom_key=KEY)
    assert leg["live"] is False and leg["minutes"] == 21                                     # the typical time, from the next service
    assert asked == ["api.tomtom.com", "router.project-osrm.org"]


def test_refused_for_asking_too_fast_a_leg_is_asked_once_more(tmp_path, monkeypatch):
    import urllib.error
    calls = []

    def read(url):
        calls.append(url.split("/")[2])
        if len(calls) == 1:
            raise urllib.error.HTTPError(url, 429, "Too Many Requests", None, None)
        return {"routes": [{"summary": {"travelTimeInSeconds": 1500, "lengthInMeters": 32187}}]}

    monkeypatch.setattr(RoadClient, "_read", staticmethod(read))
    monkeypatch.setattr(landdex.time, "sleep", lambda seconds: None)
    road = RoadClient(*HOME, tomtom=traffic(tmp_path))
    assert road.drive(41.5, -72.5, tomtom_key=KEY) == {"minutes": 25, "delay_min": 0, "miles": 20, "live": True}
    assert calls == ["api.tomtom.com", "api.tomtom.com"]


def test_a_tile_is_a_see_through_picture_kept_three_minutes(tmp_path):
    web, clock = Web(PNG), Clock()
    t = traffic(tmp_path, web, clock)
    assert t.tile(KEY, 10, 301, 380) == PNG and len(web.asked) == 1
    assert web.asked[0] == "https://api.tomtom.com/traffic/map/4/tile/flow/relative0/10/301/380.png?key=%s&tileSize=256" % KEY
    assert t.tile(KEY, 10, 301, 380) == PNG and len(web.asked) == 1                          # kept
    clock.now += 181
    t.tile(KEY, 10, 301, 380)
    assert len(web.asked) == 2 and t.usage()["this_month"]["tiles"] == 2
    for z, x, y in ((5, 1, 1), (15, 1, 1), (10, -1, 0), (10, 1024, 0), (10, 0, 1024)):         # not a tile of this map
        assert t.tile(KEY, z, x, y) is None
    assert t.tile("", 10, 301, 380) is None and len(web.asked) == 2
    web.answer = b"<html>an error page</html>"
    assert t.tile(KEY, 10, 302, 380) is None                                                 # not a picture: not passed on


def test_only_so_many_tiles_are_kept_in_memory(tmp_path):
    web = Web(PNG)
    t = traffic(tmp_path, web, Clock())
    for x in range(TomTomTraffic.KEEP_TILES + 30):
        t.tile(KEY, 12, x, 5)
    assert len(t._tiles) <= TomTomTraffic.KEEP_TILES


def test_the_key_is_a_secret_setting_and_the_page_never_holds_it():
    assert is_secret("tomtom_key") and SPEC["tomtom_key"]["group"] == "Road"
    page = open(os.path.join(os.path.dirname(__file__), "..", "static", "js", "landdex.js")).read()
    assert "/api/road/flow/{z}/{x}/{y}.png" in page and "api.tomtom.com" not in page


# ---- through the app ------------------------------------------------------------------

import logging  # noqa: E402

import api  # noqa: E402


class Land:
    """As much of the trains-and-roads service as these routes touch."""

    def __init__(self, tomtom, older):
        self.tomtom = tomtom
        self.waze = type("Older", (), {"incidents": lambda self: older})()


def test_the_road_view_takes_tomtoms_list_and_falls_back_on_the_older_one(tmp_path, monkeypatch):
    web = Web()
    older = [{"kind": "Accident", "detail": "", "where": "somewhere", "src": "Waze"}]
    monkeypatch.setattr(api, "_land", Land(traffic(tmp_path, web), older))
    assert api._road_incidents("") == older and web.asked == []                 # no key: TomTom is never asked
    assert [i["src"] for i in api._road_incidents(KEY)] == ["TomTom"] * 4
    web.fail = True
    monkeypatch.setattr(api, "_land", Land(traffic(tmp_path, web), older))
    assert api._road_incidents(KEY) == older                                    # TomTom silent: the older list
    web.fail = False
    web.answer = json.dumps({"incidents": []}).encode()
    monkeypatch.setattr(api, "_land", Land(traffic(tmp_path, web), older))
    assert api._road_incidents(KEY) == []                                       # TomTom says the road is clear: believed


def test_the_tile_route_hands_out_pictures_and_never_the_key(tmp_path, monkeypatch):
    web = Web(PNG)
    monkeypatch.setattr(api, "_land", Land(traffic(tmp_path, web), []))
    monkeypatch.setattr(api.settings, "get", lambda key: KEY if key == "tomtom_key" else "")
    reply = api.api_road_flow(10, 301, 380)
    assert reply.status_code == 200 and reply.media_type == "image/png" and reply.body == PNG
    assert reply.headers["cache-control"] == "max-age=120" and KEY not in str(dict(reply.headers))
    assert api.api_road_flow(3, 1, 1).status_code == 404                        # not a tile of this map
    monkeypatch.setattr(api.settings, "get", lambda key: "")
    assert api.api_road_flow(10, 301, 380).status_code == 404 and len(web.asked) == 1      # no key saved: nothing is asked


def test_a_fault_is_logged_without_the_address_that_holds_the_key(tmp_path, caplog):
    web = Web()
    web.fail = True
    with caplog.at_level(logging.DEBUG):
        t = traffic(tmp_path, web)
        t.incidents(KEY)
        t.tile(KEY, 10, 301, 380)
    assert KEY not in caplog.text and "api.tomtom.com" not in caplog.text


def test_the_drive_range_route_hands_out_edges_and_never_the_key(tmp_path, monkeypatch):
    web = Web(json.dumps(RANGE).encode())
    monkeypatch.setattr(api, "_land", Land(traffic(tmp_path, web), []))
    monkeypatch.setattr(api.settings, "get", lambda key, default=None: KEY if key == "tomtom_key" else default)
    said = api.api_road_reach()
    assert [r["minutes"] for r in said["rings"]] == [15, 30, 60] and KEY not in json.dumps(said)
    assert api.api_road_usage()["this_month"]["reach"] == 3 and KEY not in json.dumps(api.api_road_usage())
    monkeypatch.setattr(api.settings, "get", lambda key, default=None: "" if key == "tomtom_key" else default)
    assert api.api_road_reach() == {"rings": []}

