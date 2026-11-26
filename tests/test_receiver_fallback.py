"""The radio first, the web for whatever the radio does not deliver (receiver.ADSBReceiver).

No network and no decoder: the local read and the web feed are stand-ins.
"""
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from receiver import ADSBReceiver, _OpenSkyFallback  # noqa: E402

HOME = (41.16, -73.12)


def plane(hex_code, lat=41.20, lon=-73.10, **more):
    return {"hex": hex_code, "lat": lat, "lon": lon, "flight": hex_code, "alt_baro": 3000, **more}


class Web:
    """A stand-in for the OpenSky client: whatever it 'last answered', and when."""
    def __init__(self, aircraft=(), ok=True):
        self._last_good = [dict(a) for a in aircraft]
        self._last_ok = time.time() if ok else 0.0
        self._auth_ok, self._error_count = True, 0
        self.asked = []

    def _poll_seconds(self):
        return 15.0

    def latest(self, max_age):
        return self._last_good if self._last_ok and time.time() - self._last_ok <= max_age else []

    def read(self, min_interval=None):
        self.asked.append(min_interval)
        return self._last_good

    def answer(self, aircraft):
        self._last_good = [dict(a) for a in aircraft]
        self._last_ok = time.time() + len(self.asked) + 1e-3 * len(self._last_good)      # a new answer: a new stamp


def receiver(local, web):
    rx = ADSBReceiver(HOME[0], HOME[1], enable_opensky_fallback=True)
    rx._opensky = web
    rx._read_local = lambda: local() if callable(local) else local
    return rx


def step(rx):
    rx._process(rx._fetch())
    return rx.get_all_contacts()


def test_a_radio_that_hears_nothing_is_filled_in_from_the_web():
    rx = receiver([], Web([plane("AAA111"), plane("BBB222")]))
    sky = step(rx)
    assert sorted(sky) == ["AAA111", "BBB222"] and {c["source"] for c in sky.values()} == {"web"}
    assert rx.get_source_stats()["last_source"] == "opensky" and rx._web_interval() is None          # normal pace while the radio has nothing


def test_no_decoder_at_all_is_the_same():
    rx = receiver(None, Web([plane("AAA111")]))
    assert list(step(rx)) == ["AAA111"] and rx.get_source_stats()["last_source"] == "opensky"


def test_the_radio_wins_and_the_web_adds_what_it_missed():
    rx = receiver([plane("aaa111", lat=41.30), {"hex": "ccc333", "flight": "NOPOS"}], Web([plane("AAA111", lat=41.99), plane("BBB222")]))
    sky = step(rx)
    assert sorted(sky) == ["AAA111", "BBB222"]                                   # an aircraft the radio has no position for is not shown twice or at all
    assert sky["AAA111"]["source"] == "radio" and sky["AAA111"]["lat"] == 41.30  # the radio's own position, not the web's
    assert sky["BBB222"]["source"] == "web"
    stats = rx.get_source_stats()
    assert stats["last_source"] == "dump1090+opensky" and stats["radio_contacts"] == 1 and stats["web_contacts"] == 1 and stats["web_missing_from_radio"] == 1
    assert rx._web_interval() is None                                            # the radio missed one: keep asking at the normal pace


def test_a_radio_that_hears_everything_only_gets_a_check_up():
    web = Web([plane("AAA111")])
    rx = receiver([plane("aaa111"), plane("bbb222")], web)
    sky = step(rx)
    assert {c["source"] for c in sky.values()} == {"radio"} and rx.get_source_stats()["last_source"] == "dump1090"
    assert rx._web_interval() == ADSBReceiver.WEB_CHECKUP_SECONDS
    web.answer([plane("AAA111"), plane("DDD444")])                                # a check-up finds one the radio does not have
    assert step(rx)["DDD444"]["source"] == "web" and rx._web_interval() is None


def test_the_sky_empties_when_the_last_aircraft_leaves():
    now = {"local": [plane("aaa111")]}
    rx = receiver(lambda: now["local"], Web([]))
    assert list(step(rx)) == ["AAA111"]
    now["local"] = []
    assert step(rx) == {} and rx.get_source_stats()["last_source"] == "dump1090"   # the radio still answers: an empty sky, not a fault


def test_a_web_feed_that_stopped_answering_is_not_shown():
    web = Web([plane("AAA111")])
    web._last_ok = time.time() - 600                                              # its last answer is ten minutes old
    rx = receiver([], web)
    assert step(rx) == {}
    never = receiver(None, Web([plane("AAA111")], ok=False))
    assert step(never) == {} and never.get_source_stats()["last_source"] == "none"


def test_the_web_client_keeps_its_budget_and_its_age():
    feed = _OpenSkyFallback(40.7, -73.7, 41.6, -72.5, poll_day=15, poll_night=60)
    assert feed.latest(90) == []                                                   # nothing yet
    feed._last_good, feed._last_ok = [plane("AAA111")], time.time()
    assert len(feed.latest(90)) == 1
    feed._last_ok = time.time() - 200
    assert feed.latest(90) == []
    feed._last_fetch = time.time()                                                 # just asked: neither pace asks again
    assert feed.read() == feed._last_good and feed.read(60.0) == feed._last_good


def test_a_sign_in_hiccup_does_not_throw_the_credentials_away(monkeypatch):
    import io
    import urllib.error
    import urllib.request

    def refuse(code):
        def opener(request, timeout=0):
            raise urllib.error.HTTPError(request.full_url, code, "x", {}, io.BytesIO(b""))
        return opener

    feed = _OpenSkyFallback(40.7, -73.7, 41.6, -72.5, client_id="id", client_secret="secret")
    monkeypatch.setattr(urllib.request, "urlopen", refuse(503))
    assert feed._get_token() is None and feed._auth_ok is True              # the service was down: the credentials are still good
    assert feed._token_retry_at > time.time() + 30
    monkeypatch.setattr(urllib.request, "urlopen", lambda *a, **k: (_ for _ in ()).throw(AssertionError("asked again too soon")))
    assert feed._get_token() is None                                         # and it waits before asking again
    feed._token_retry_at = 0.0
    monkeypatch.setattr(urllib.request, "urlopen", refuse(401))
    assert feed._get_token() is None and feed._auth_ok is False             # refused credentials are dropped, as before
