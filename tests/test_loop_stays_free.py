"""Nothing that goes out to the internet is asked on the server's own loop.

One loop serves every screen. A look-up made on it (the weather, the tide, an aircraft's
route) kept everything else waiting until the outside service answered: ten seconds at a time
on a slow day. Async routes now ask through api._outside(): off the loop, one question at a
time per service. These tests hold that in place three ways: by reading the code for any
outside call left on the loop (tests/loop_reader.py), by trying _outside() itself, and by
asking the routes of services that take their time. Every service here is made up: nothing
goes out to a network.
"""
import asyncio
import os
import sys
import threading
import time
import types

import pytest

ROOT = os.path.join(os.path.dirname(__file__), "..")
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.dirname(__file__))

import api  # noqa: E402
import enrichment  # noqa: E402
from loop_reader import goes_out, on_the_loop, read_app  # noqa: E402

BEAT = 0.02          # the heart that stands for "everything else the server has to do"


class Slow:
    """An outside service on a slow day: every question takes `wait` seconds. It remembers the
    questions in order, the threads that put them, and how many were ever being answered at once."""

    def __init__(self, wait=0.2):
        self.wait = wait
        self.asked, self.threads, self.at_once = [], [], 0
        self._now, self._count = 0, threading.Lock()

    def taking(self, answer=None, fails=None):
        """A method of a made-up client: slow, then `answer` (called with the question if it can be)."""
        def method(*args, **kwargs):
            with self._count:
                self._now += 1
                self.at_once = max(self.at_once, self._now)
                self.asked.append(args)
                self.threads.append(threading.get_ident())
            try:
                time.sleep(self.wait)
            finally:
                with self._count:
                    self._now -= 1
            if fails is not None:
                raise fails
            return answer(*args) if callable(answer) else answer
        return method


def with_a_heartbeat(make):
    """Runs the coroutine make() gives while a heart beats on the same loop. Returns what it
    returned, the loop's own thread, and how many times the heart beat meanwhile."""
    beats = []

    async def both():
        async def heart():
            while True:
                beats.append(time.monotonic())
                await asyncio.sleep(BEAT)
        pulse = asyncio.ensure_future(heart())
        await asyncio.sleep(0)                               # the first beat, before the question
        try:
            return await make(), threading.get_ident()
        finally:
            pulse.cancel()

    found, loop_thread = asyncio.run(both())
    return found, loop_thread, len(beats)


def went_on(beats, waited):
    """The heart kept beating while `waited` seconds of questions were out (a loop held up
    for that long beats once)."""
    return beats >= max(3, int(waited / BEAT / 3))


def client(**methods):
    return types.SimpleNamespace(**methods)


# ---- the code, read ------------------------------------------------------------------------

MADE_UP = {
    "service": '''
import urllib.request


class Client:
    def fetch(self):
        return self._get("somewhere")

    def _get(self, what):
        with urllib.request.urlopen(what, timeout=5) as answer:
            return answer.read()

    def kept(self):
        return None


class Quiet:
    def fetch(self):
        return 1


class Heir(Client):
    pass


def helper():
    one = Client()
    return one.fetch()
''',
    "app": '''
import asyncio
import time

import service as svc
from service import Client, Heir, Quiet, helper

_client = Client()
_heir = Heir()
_quiet = Quiet()


async def bad_direct():
    return _client.fetch()


async def bad_through_a_helper():
    return helper()


async def bad_through_a_module():
    return svc.helper()


async def bad_inherited():
    return _heir.fetch()


async def bad_sleep():
    time.sleep(1)


async def bad_by_awaiting_a_bad_one():
    return await bad_direct()


async def good_in_a_thread():
    return await asyncio.to_thread(_client.fetch)


async def good_kept():
    return _client.kept()


async def good_same_name_other_class():
    return _quiet.fetch()


async def good_nested():
    def work():
        return _client.fetch()
    return await asyncio.to_thread(work)


async def good_lambda():
    return await asyncio.to_thread(lambda: _client.fetch())


def sync_is_run_in_a_thread_by_the_framework():
    return _client.fetch()
''',
}


def test_the_reader_tells_an_outside_call_on_the_loop_from_one_handed_to_a_thread():
    found = on_the_loop(MADE_UP)
    assert sorted(found) == ["app.bad_by_awaiting_a_bad_one", "app.bad_direct", "app.bad_inherited", "app.bad_sleep",
                             "app.bad_through_a_helper", "app.bad_through_a_module"], found
    assert found["app.bad_direct"] == "_client.fetch > self._get > urllib.request.urlopen"
    assert found["app.bad_sleep"] == "time.sleep"
    everything = goes_out(MADE_UP)
    assert "app.sync_is_run_in_a_thread_by_the_framework" in everything and "app.work" in everything
    assert "service.Quiet.fetch" not in everything and "service.Client.kept" not in everything


def test_no_outside_call_is_left_on_the_servers_own_loop():
    sources = read_app(ROOT)
    assert "api" in sources and "enrichment" in sources and "atmo" in sources
    known = goes_out(sources)                   # the reader does see the app's outside calls...
    for name in ("enrichment.WeatherClient.fetch", "enrichment.AdsbdbClient.lookup_callsign", "enrichment.TideClient.fetch",
                 "enrichment.StormglassClient.fetch", "atmo.sky_report", "api._resolve_vessel_photo", "api._resolve_aircraft_photo"):
        assert name in known, name
    held = on_the_loop(sources)                 # ...and none is made by an async function there and then
    assert not held, ("asked on the server's own loop; ask through `await _outside(line, function, ...)` instead:\n"
                      + "\n".join(f"  {where}: {how}" for where, how in sorted(held.items())))


# ---- _outside() itself ---------------------------------------------------------------------

def test_a_question_is_put_off_the_loop_and_the_loop_goes_on():
    slow = Slow(0.3)
    found, loop_thread, beats = with_a_heartbeat(lambda: api._outside("a made-up line", slow.taking(lambda a, b: a + b), 2, 3))
    assert found == 5
    assert slow.threads and loop_thread not in slow.threads
    assert went_on(beats, 0.3), beats


def test_one_question_at_a_time_per_line_in_the_order_they_came():
    slow = Slow(0.05)
    ask = slow.taking(lambda n: n * 10)

    async def three():
        return await asyncio.gather(*[api._outside("a line of three", ask, n) for n in (1, 2, 3)])

    found, _, _ = with_a_heartbeat(three)
    assert found == [10, 20, 30]
    assert slow.asked == [(1,), (2,), (3,)] and slow.at_once == 1


def test_a_slow_service_holds_up_only_its_own_line():
    slow, quick = Slow(0.4), Slow(0.0)

    async def both():
        waiting = asyncio.ensure_future(api._outside("a slow line", slow.taking("late")))
        await asyncio.sleep(0.02)                            # the slow question is out by now
        started = time.monotonic()
        answer = await api._outside("another line", quick.taking("at once"))
        took = time.monotonic() - started
        return answer, took, await waiting

    (answer, took, late), _, _ = with_a_heartbeat(both)
    assert (answer, late) == ("at once", "late")
    assert took < 0.2, took


def test_what_the_question_raises_reaches_the_one_who_asked_and_the_line_goes_on():
    slow = Slow(0.0)
    with pytest.raises(ValueError, match="no such station"):
        with_a_heartbeat(lambda: api._outside("a line that fails", slow.taking(fails=ValueError("no such station"))))
    with pytest.raises(RuntimeError, match="StopIteration"):                 # a future cannot carry this one as it is
        with_a_heartbeat(lambda: api._outside("a line that fails", slow.taking(fails=StopIteration())))
    found, _, _ = with_a_heartbeat(lambda: api._outside("a line that fails", slow.taking("still answering")))
    assert found == "still answering"


def test_a_question_nobody_waits_for_any_more_is_not_put():
    slow = Slow(0.15)

    async def impatient():
        asks = [asyncio.ensure_future(api._outside("a line someone leaves", slow.taking(n), n)) for n in (1, 2, 3)]
        await asyncio.sleep(0.03)                            # the first is out, the others wait in line
        asks[1].cancel()                                     # the second screen has gone
        return await asks[0], await asks[2]

    found, _, _ = with_a_heartbeat(impatient)
    assert found == (1, 3) and slow.asked == [(1,), (3,)]


def test_a_server_that_stops_does_not_wait_for_a_slow_service():
    found, _, _ = with_a_heartbeat(lambda: api._outside("a line for stopping", lambda: "asked"))
    assert found == "asked"
    lines = [t for t in threading.enumerate() if t.name == "outside-a line for stopping"]
    assert len(lines) == 1 and lines[0].daemon               # a daemon thread is not waited for when the server stops


# ---- the routes, asked of services that take their time --------------------------------------

ROUTES = {
    "weather": (lambda s: {"_weather": client(fetch=s.taking({"temp_f": 61}))},
                lambda: api.get_weather(), {"temp_f": 61}),
    "weather warnings": (lambda s: {"_weather": client(fetch_alerts=s.taking([{"kind": "marine", "event": "Gale Warning"}]))},
                         lambda: api.get_alerts(), [{"kind": "marine", "event": "Gale Warning"}]),
    "tide": (lambda s: {"_tide": client(fetch=s.taking({"state": "Rising"}), STATIONS={}, station_id="")},
             lambda: api.get_tide(), {"state": "Rising"}),
    "marine": (lambda s: {"_stormglass": client(fetch=s.taking({"wave_ft": 2.0}))},
               lambda: api.get_marine(), {"wave_ft": 2.0}),
    "picture of the day": (lambda s: {"_apod": client(fetch=s.taking({"title": "A made-up nebula"}))},
                           lambda: api.get_apod(), {"title": "A made-up nebula"}),
    "station passes": (lambda s: {"_sat": client(fetch=s.taking({"passes": [{"start": 1}]}))},
                       lambda: api.get_iss_passes(), {"passes": [{"start": 1}]}),
    "launches": (lambda s: {"_launch": client(fetch=s.taking([{"name": "Made-up 1"}]))},
                 lambda: api.get_launches(), [{"name": "Made-up 1"}]),
    "asteroids": (lambda s: {"_asteroid": client(fetch=s.taking([{"name": "(2099 ZZ)"}]))},
                  lambda: api.get_asteroids(), [{"name": "(2099 ZZ)"}]),
    "aircraft details": (lambda s: {"_aerodatabox": client(lookup_aircraft_info=s.taking({"model": "Test 100"}))},
                         lambda: api.get_aircraft_info("aaa111"), {"model": "Test 100"}),
    "aircraft photo": (lambda s: {"_aerodatabox": client(lookup_aircraft_photo=s.taking("https://pictures.example/aaa111.jpg"))},
                       lambda: api.get_aircraft_photo("aaa111"), {"hex": "AAA111", "photo_url": "https://pictures.example/aaa111.jpg"}),
    "what is left of the paid look-ups": (lambda s: {"_aerodatabox": client(get_api_balance=s.taking({"left": 40}))},
                                         lambda: api.get_api_balance(), {"left": 40}),
}


@pytest.mark.parametrize("name", sorted(ROUTES))
def test_a_slow_service_does_not_hold_up_the_rest(name, monkeypatch):
    stand_ins, ask, expected = ROUTES[name]
    slow = Slow(0.2)
    for attribute, made_up in stand_ins(slow).items():
        monkeypatch.setattr(api, attribute, made_up)
    found, loop_thread, beats = with_a_heartbeat(ask)
    assert found == expected
    assert len(slow.asked) == 1 and loop_thread not in slow.threads      # asked once, and not on the loop's own thread
    assert went_on(beats, 0.2), beats                                     # the rest went on meanwhile


def test_the_sky_page_asks_four_services_and_holds_up_nobody(monkeypatch):
    slow = Slow(0.08)
    monkeypatch.setattr(api, "_weather", client(fetch=slow.taking({"condition": "Clear"}), fetch_alerts=slow.taking([])))
    monkeypatch.setattr(api, "sky_report", slow.taking(lambda lat, lon, cloud: {"moon": "made up", "cloud": cloud}))
    monkeypatch.setattr(api, "_tide", client(fetch=slow.taking({"state": "Falling"})))
    found, loop_thread, beats = with_a_heartbeat(lambda: api.get_atmo())
    assert found == {"moon": "made up", "cloud": 10.0, "weather": {"condition": "Clear"}, "alerts": [], "tide": {"state": "Falling"}}
    assert len(slow.asked) == 4 and slow.at_once == 1 and loop_thread not in slow.threads
    assert went_on(beats, 4 * 0.08), beats


def test_one_satellite_asks_three_times_and_holds_up_nobody(monkeypatch):
    slow = Slow(0.08)
    monkeypatch.setattr(api, "_sat", client(fetch=slow.taking({"passes": []}), position=slow.taking({"lat": 1.0, "lon": 2.0})))
    monkeypatch.setattr(api, "_nearmiss", client(fetch=slow.taking([{"with": "a made-up fragment"}])))
    monkeypatch.setattr(api, "_db", None)
    found, loop_thread, beats = with_a_heartbeat(lambda: api.get_satellite_detail(api._config.atmo.iss_norad_id))
    assert found["position"] == {"lat": 1.0, "lon": 2.0} and found["near_misses"] == [{"with": "a made-up fragment"}]
    assert len(slow.asked) == 3 and loop_thread not in slow.threads
    assert went_on(beats, 3 * 0.08), beats


class Adsbdb:
    """adsbdb with one aircraft and its route already kept, and a slow answer for any other."""

    def __init__(self, slow):
        self.aircraft = {"AAA111": {"model": "Test 100"}}
        self.routes = {"TST101": {}}                        # a kept miss: no route known, and not asked again
        self.lookup_hex = slow.taking(lambda hex_code: {"model": "Test 200"})
        self.lookup_callsign = slow.taking(lambda callsign: {"airline_name": "Made Up Air"})

    def kept_hex(self, hex_code):
        return self.aircraft.get(hex_code)

    def kept_route(self, callsign):
        return self.routes.get(callsign)


def overhead(*aircraft):
    return [{"hex": hex_code, "callsign": callsign, "lat": 10.0, "lon": 20.0, "altitude": 30000, "vertical_rate": 0,
             "ground_speed": 400, "distance_miles": 3.0} for hex_code, callsign in aircraft]


def test_the_live_list_asks_only_about_what_is_new_and_off_the_loop(monkeypatch):
    slow = Slow(0.15)
    monkeypatch.setattr(api, "_receiver", client(get_visible_contacts=lambda *limits: overhead(("AAA111", "TST101"), ("BBB222", "TST202"))))
    monkeypatch.setattr(api, "_localdb", client(lookup_hex=lambda hex_code: {}))
    monkeypatch.setattr(api, "_adsbdb", Adsbdb(slow))
    monkeypatch.setattr(api, "_db", None)
    found, loop_thread, beats = with_a_heartbeat(lambda: api.get_contacts())
    assert [(c["hex"], c.get("model"), c.get("airline_name")) for c in found] == [("AAA111", "Test 100", None), ("BBB222", "Test 200", "Made Up Air")]
    assert slow.asked == [("BBB222",), ("TST202",)]          # the kept aircraft and its kept route were not asked about again
    assert loop_thread not in slow.threads
    assert went_on(beats, 2 * 0.15), beats


def test_a_list_of_known_aircraft_never_leaves_the_loop(monkeypatch):
    slow = Slow(0.3)
    monkeypatch.setattr(api, "_receiver", client(get_visible_contacts=lambda *limits: overhead(("AAA111", "TST101"))))
    monkeypatch.setattr(api, "_localdb", client(lookup_hex=lambda hex_code: {}))
    monkeypatch.setattr(api, "_adsbdb", Adsbdb(slow))
    monkeypatch.setattr(api, "_db", None)
    started = time.monotonic()
    found, _, _ = with_a_heartbeat(lambda: api.get_contacts())
    assert [c["hex"] for c in found] == ["AAA111"] and slow.asked == []
    assert time.monotonic() - started < 0.25


# ---- two screens asking together still make one request --------------------------------------

def test_two_screens_asking_together_make_one_request(monkeypatch):
    slow = Slow(0.1)
    weather = enrichment.WeatherClient(10.0, 20.0)           # the real client and its real keeping
    weather._fetch_nws = slow.taking({"temp_f": 61, "condition": "Clear"})
    marine = enrichment.StormglassClient(10.0, 20.0)         # the metered one: a few questions a day
    marine._fetch_weather = slow.taking({"wave_ft": 2.0})
    monkeypatch.setattr(api, "_weather", weather)
    monkeypatch.setattr(api, "_stormglass", marine)

    async def two_each():
        return await asyncio.gather(api.get_weather(), api.get_weather(), api.get_marine(), api.get_marine())

    found, _, _ = with_a_heartbeat(two_each)
    assert found == [{"temp_f": 61, "condition": "Clear"}] * 2 + [{"wave_ft": 2.0}] * 2
    assert len(slow.asked) == 2                              # one question each, not two


# ---- what the clients keep, read from more than one thread -----------------------------------

def test_a_kept_answer_is_read_in_one_step():
    kept = enrichment._Cache(ttl_seconds=60)
    assert kept.get("nothing") is None
    kept.set("a miss", {})
    assert kept.get("a miss") == {}                          # "nothing known" is an answer too, and is kept
    kept._store["old"] = (time.time() - 120, "stale")
    assert kept.get("old") is None and "old" not in kept._store

    class Vanishing(dict):                                   # another thread drops the entry just as it is read
        def get(self, key, default=None):
            value = super().get(key, default)
            super().pop(key, None)
            return value

    kept._store = Vanishing(old=(time.time() - 120, "stale"), new=(time.time(), "fresh"))
    assert kept.get("old") is None and kept.get("new") == "fresh"


def test_adsbdb_says_what_it_keeps_without_asking(monkeypatch):
    def no_network(*args, **kwargs):
        raise AssertionError("the network was asked")

    monkeypatch.setattr(enrichment.urllib.request, "urlopen", no_network)
    adsbdb = enrichment.AdsbdbClient()
    assert adsbdb.kept_hex("aaa111") is None and adsbdb.kept_route("tst101") is None
    assert adsbdb.kept_route("  ") == {}                     # no callsign, nothing to ask
    adsbdb._cache.set("hex:AAA111", {})
    adsbdb._route_cache.set("cs:TST101", {"airline_name": "Made Up Air"})
    assert adsbdb.kept_hex(" aaa111 ") == {} and adsbdb.kept_route("tst101 ") == {"airline_name": "Made Up Air"}
    assert adsbdb.lookup_hex("aaa111") == {} and adsbdb.lookup_callsign("tst101") == {"airline_name": "Made Up Air"}
