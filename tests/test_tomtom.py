"""Live traffic from TomTom for the Road view. TomTom is stood in for; the key and the roads are made up."""
import json
import os
import sys
import urllib.parse

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from landdex import TomTomTraffic  # noqa: E402
from settings import SPEC, is_secret  # noqa: E402

KEY = "made-up-key-0000"
PNG = b"\x89PNG\r\n\x1a\n" + b"made-up-tile"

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


def traffic(tmp_path, web=None, clock=None):
    return TomTomTraffic(fetch=web or Web(), clock=clock or Clock(), usage_path=str(tmp_path / "usage.json"))


def test_the_reply_becomes_the_road_views_list_worst_first():
    found = TomTomTraffic.read_incidents(REPLY)
    assert [i["kind"] for i in found] == ["Road Closed", "Accident", "Traffic Jam"]          # the side street is left out
    jam = found[2]
    assert jam["where"] == "I-95: Exit 30 to Exit 27" and jam["detail"] == "Stationary traffic · +13 min · 2.5 mi"
    assert jam["delay_min"] == 13 and jam["src"] == "TomTom"
    assert (jam["lat"], jam["lon"]) == (41.18, -73.19)                                       # the middle of the stretch
    assert found[0]["where"] == "Main St to Elm St" and found[0]["detail"] == "Closed" and (found[0]["lat"], found[0]["lon"]) == (41.20, -73.10)
    assert TomTomTraffic.read_incidents({}) == [] and TomTomTraffic.read_incidents({"incidents": None}) == []
    many = {"incidents": [REPLY["incidents"][0]] * 40}
    assert len(TomTomTraffic.read_incidents(many)) == 12


def test_incidents_are_asked_for_at_most_every_twenty_minutes(tmp_path):
    web, clock = Web(), Clock()
    t = traffic(tmp_path, web, clock)
    first = t.incidents(KEY)
    assert len(first) == 3 and len(web.asked) == 1
    asked = urllib.parse.urlsplit(web.asked[0])
    query = urllib.parse.parse_qs(asked.query)
    assert asked.netloc == "api.tomtom.com" and asked.path == "/traffic/services/5/incidentDetails"
    assert query["key"] == [KEY] and query["bbox"] == ["-73.9500,40.8000,-72.8500,41.4000"] and query["timeValidityFilter"] == ["present"]
    assert query["fields"][0].startswith("{incidents{") and "roadNumbers" in query["fields"][0]
    clock.now += 19 * 60
    assert t.incidents(KEY) == first and len(web.asked) == 1                                 # kept
    clock.now += 2 * 60
    t.incidents(KEY)
    assert len(web.asked) == 2 and t.usage()["incidents"] == 2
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
    t._usage["incidents"] = int(0.9 * TomTomTraffic.ALLOWANCE["incidents"])
    assert t.incidents(KEY) is None and web.asked == []                                      # nine tenths gone: it stops asking
    t._usage["tiles"] = int(0.9 * TomTomTraffic.ALLOWANCE["tiles"])
    assert t.tile(KEY, 10, 301, 380) is None and web.asked == []
    clock.now += 40 * 86400                                                                  # the month turns
    assert len(t.incidents(KEY)) == 3 and t.usage()["incidents"] == 1 and t.usage()["month"] != "2027-01-wrong"
    # and the count is there after a restart
    again = traffic(tmp_path, Web(), clock)
    assert again.usage()["incidents"] == 1


def test_a_tile_is_a_see_through_picture_kept_three_minutes(tmp_path):
    web, clock = Web(PNG), Clock()
    t = traffic(tmp_path, web, clock)
    assert t.tile(KEY, 10, 301, 380) == PNG and len(web.asked) == 1
    assert web.asked[0] == "https://api.tomtom.com/traffic/map/4/tile/flow/relative0/10/301/380.png?key=%s&tileSize=256" % KEY
    assert t.tile(KEY, 10, 301, 380) == PNG and len(web.asked) == 1                          # kept
    clock.now += 181
    t.tile(KEY, 10, 301, 380)
    assert len(web.asked) == 2 and t.usage()["tiles"] == 2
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
    assert [i["src"] for i in api._road_incidents(KEY)] == ["TomTom"] * 3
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
