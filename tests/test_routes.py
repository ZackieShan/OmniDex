"""Is this the route this aircraft is flying? (routes.py)"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from routes import checked, miles, plausible  # noqa: E402

HOME = (41.16, -73.12)                         # the Connecticut shore
SJU, SBH = (18.4394, -66.0018), (17.9044, -62.8436)        # San Juan, St Barthélemy
ALB, HPN = (42.7483, -73.8017), (41.0670, -73.7076)        # Albany, White Plains
IND, BOS = (39.7173, -86.2944), (42.3643, -71.0052)
TPA, AMS = (27.9755, -82.5332), (52.3086, 4.7639)
GSO, CXY = (36.0978, -79.9373), (40.2171, -76.8515)        # Greensboro, Harrisburg
LHR, CDG = (51.4706, -0.4619), (49.0128, 2.55)
JFK = (40.6398, -73.7789)


def test_distances_are_right():
    assert abs(miles(JFK, LHR) - 3441) < 15 and abs(miles(ALB, HPN) - 116) < 4 and miles(HOME, HOME) == 0


def test_routes_that_pass_the_house_are_kept():
    for origin, dest in ((ALB, HPN), (IND, BOS), (TPA, AMS), (JFK, LHR), (BOS, JFK), (HPN, ALB)):
        assert plausible(origin, dest, *HOME) is True, (origin, dest)


def test_routes_that_cannot_pass_the_house_are_not():
    for origin, dest in ((SJU, SBH), (LHR, CDG), (GSO, CXY)):
        assert plausible(origin, dest, *HOME) is False, (origin, dest)
    assert plausible(SJU, SBH, 18.2, -64.5) is True               # the same route, seen from where it is flown


def test_what_cannot_be_judged_is_left_alone():
    assert plausible(None, HPN, *HOME) is None and plausible(ALB, HPN, None, None) is None
    kept = {"origin_icao": "XXXX", "dest_icao": "YYYY", "airline_name": "Tradewind"}
    assert checked(kept, *HOME) == kept and checked({}, *HOME) == {} and checked(None, *HOME) == {}


def test_an_impossible_route_loses_its_ends_but_keeps_its_airline():
    route = {"origin_icao": "TJSJ", "origin_city": "San Juan", "origin_lat": SJU[0], "origin_lon": SJU[1], "dest_icao": "TFFJ", "dest_city": "Gustavia",
             "dest_lat": SBH[0], "dest_lon": SBH[1], "airline_name": "Tradewind Aviation", "airline_icao": "GPD"}
    assert checked(route, *HOME) == {"airline_name": "Tradewind Aviation", "airline_icao": "GPD"}
    assert checked(route, 18.2, -64.5) == route


def test_positions_can_come_from_the_airport_table():
    class Airports:
        table = {"KALB": {"lat": ALB[0], "lon": ALB[1]}, "KHPN": {"lat": HPN[0], "lon": HPN[1]}, "TJSJ": {"lat": SJU[0], "lon": SJU[1]}, "TFFJ": {"lat": SBH[0], "lon": SBH[1]}}

        def resolve(self, code):
            return self.table.get(code)

    assert checked({"origin_icao": "KALB", "dest_icao": "KHPN"}, *HOME, airports=Airports()) == {"origin_icao": "KALB", "dest_icao": "KHPN"}
    assert checked({"origin_icao": "TJSJ", "dest_icao": "TFFJ"}, *HOME, airports=Airports()) == {}


def test_a_planes_regulars_leave_out_routes_it_could_not_have_flown(tmp_path, monkeypatch):
    import time

    import api
    from database import Database

    db = Database(str(tmp_path / "skydex.db"))
    db.get_or_create_airframe("A01CBC")
    for origin, dest, times in (("TJSJ", "TFFJ", 5), ("KALB", "KHPN", 3), ("KBOS", "", 1)):
        for _ in range(times):
            db.start_sighting("A01CBC", time.time(), "GPD106", origin, dest or None)
    spots = {"TJSJ": SJU, "TFFJ": SBH, "KALB": ALB, "KHPN": HPN}

    class Airports:
        def resolve(self, code):
            return {"lat": spots[code][0], "lon": spots[code][1]} if code in spots else None

    class Config:
        class location:
            lat, lon = HOME

    monkeypatch.setattr(api, "_db", db)
    monkeypatch.setattr(api, "_airports", Airports())
    monkeypatch.setattr(api, "_config", Config)
    found = api._route_regulars("A01CBC")
    assert found["origins"] == [{"code": "KALB", "count": 3}, {"code": "KBOS", "count": 1}]      # San Juan is gone; a leg that cannot be judged stays
    assert found["dests"] == [{"code": "KHPN", "count": 3}]
