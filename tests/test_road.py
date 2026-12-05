"""Drive times for the Road view: each route service is tried in turn until one answers.
The services are stood in for; the keys and the places are made up."""
import logging
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import landdex  # noqa: E402
from landdex import RoadClient  # noqa: E402

HOME = (41.0, -73.0)                 # a made-up home
THERE = (41.5, -72.5)
TOMTOM, ORS = "made-up-tomtom-key", "made-up-ors-key"


class Services:
    """The three route services, made up: which of them are away, and every address asked for."""

    def __init__(self, away=()):
        self.away = set(away)
        self.asked = []

    def __call__(self, url):
        self.asked.append(url)
        for name, host in (("tomtom", "api.tomtom.com"), ("ors", "api.heigit.org"), ("osrm", "router.project-osrm.org")):
            if host in url:
                if name in self.away:
                    raise OSError("%s is away" % name)
                return {"tomtom": {"routes": [{"summary": {"travelTimeInSeconds": 1500, "trafficDelayInSeconds": 300, "lengthInMeters": 32187}}]},
                        "ors": {"features": [{"properties": {"summary": {"duration": 1200.0, "distance": 32187.0}}}]},
                        "osrm": {"routes": [{"duration": 1260.0, "distance": 32187.0}]}}[name]
        raise AssertionError("an address nobody expected: " + url.split("?")[0])


def road(monkeypatch, away=(), ors_key=ORS):
    web = Services(away)
    monkeypatch.setattr(RoadClient, "_read", staticmethod(web))
    if ors_key:
        monkeypatch.setenv("SKYDEX_ORS_KEY", ors_key)
    else:
        monkeypatch.delenv("SKYDEX_ORS_KEY", raising=False)
    return RoadClient(*HOME), web


def test_with_a_tomtom_key_the_time_is_live_and_carries_the_delay(monkeypatch):
    client, web = road(monkeypatch)
    leg = client.drive(*THERE, tomtom_key=TOMTOM)
    assert leg == {"minutes": 25, "delay_min": 5, "miles": 20, "live": True}
    assert len(web.asked) == 1 and web.asked[0].startswith("https://api.tomtom.com/routing/1/calculateRoute/41.0,-73.0:41.5,-72.5/json?")
    back = client.drive(*THERE, reverse=True, tomtom_key=TOMTOM)
    assert back["live"] and "/41.5,-72.5:41.0,-73.0/json?" in web.asked[1]          # the way home is its own question


def test_without_one_the_typical_time_comes_from_the_route_service_at_its_new_address(monkeypatch):
    client, web = road(monkeypatch)
    assert client.drive(*THERE) == {"minutes": 20, "miles": 20, "live": False}
    assert web.asked == ["https://api.heigit.org/openrouteservice/v2/directions/driving-car?api_key=%s&start=-73.0,41.0&end=-72.5,41.5" % ORS]


def test_a_service_that_is_away_does_not_blank_the_board(monkeypatch):
    client, web = road(monkeypatch, away={"tomtom"})
    assert client.drive(*THERE, tomtom_key=TOMTOM) == {"minutes": 20, "miles": 20, "live": False}      # the next one answered
    client, web = road(monkeypatch, away={"tomtom", "ors"})
    assert client.drive(*THERE, tomtom_key=TOMTOM) == {"minutes": 21, "miles": 20, "live": False}
    assert [u.split("/")[2] for u in web.asked] == ["api.tomtom.com", "api.heigit.org", "router.project-osrm.org"]
    client, web = road(monkeypatch, ors_key="")
    assert client.drive(*THERE)["minutes"] == 21 and len(web.asked) == 1                              # no keys at all: the keyless one


def test_an_answer_is_kept_half_an_hour_and_no_answer_five_minutes(monkeypatch):
    now = [1_800_000_000.0]
    monkeypatch.setattr(landdex.time, "time", lambda: now[0])
    client, web = road(monkeypatch)
    client.drive(*THERE)
    now[0] += 29 * 60
    client.drive(*THERE)
    assert len(web.asked) == 1
    now[0] += 2 * 60
    client.drive(*THERE)
    assert len(web.asked) == 2
    client, web = road(monkeypatch, away={"ors", "osrm"})
    assert client.drive(*THERE) == {"minutes": None, "miles": None, "live": False}
    now[0] += 4 * 60
    client.drive(*THERE)
    assert len(web.asked) == 2                                                                         # not hammered
    now[0] += 2 * 60
    web.away.clear()
    assert client.drive(*THERE)["minutes"] == 20                                                       # asked again, and answered


def test_a_fault_is_logged_without_any_key(monkeypatch, caplog):
    client, web = road(monkeypatch, away={"tomtom", "ors", "osrm"})
    with caplog.at_level(logging.DEBUG):
        client.drive(*THERE, tomtom_key=TOMTOM)
    assert "drive leg by tomtom failed" in caplog.text and TOMTOM not in caplog.text and ORS not in caplog.text
