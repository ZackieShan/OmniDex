"""The household's sign-in to Spotify: started, finished, kept, refreshed, forgotten.
Nothing here talks to Spotify: its token service is stood in for, and every id and token is made up."""
import asyncio
import json
import os
import re
import stat
import sys
import urllib.parse
from pathlib import Path

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import api  # noqa: E402
import spotify  # noqa: E402
from settings import SPEC, is_secret  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
CLIENT = "made-up-client-id"
HOME_URL = "https://dex.test:8301"
CALLBACK = HOME_URL + "/api/spotify/callback"


class Service:
    """Spotify's token service, made up: remembers what it was asked and answers as told."""

    def __init__(self):
        self.asked = []
        self.answers = []

    def __call__(self, url, fields):
        self.asked.append((url, dict(fields)))
        return self.answers.pop(0) if self.answers else {"error": "nothing_prepared"}


class Clock:
    def __init__(self, now=1_800_000_000.0):
        self.now = now

    def __call__(self):
        return self.now


def signed_in(tmp_path, service=None, clock=None):
    service = service or Service()
    clock = clock or Clock()
    auth = spotify.SpotifyAuth(tmp_path / "spotify.json", post=service, clock=clock)
    state = urllib.parse.parse_qs(urllib.parse.urlsplit(auth.begin(CLIENT, CALLBACK)).query)["state"][0]
    service.answers.append({"access_token": "made-up-access-1", "refresh_token": "made-up-refresh-1", "expires_in": 3600, "scope": spotify.SCOPES})
    assert auth.finish(CLIENT, state, "made-up-code") is None
    return auth, service, clock


def test_the_challenge_is_the_one_the_standard_gives():
    # the worked example of RFC 7636, appendix B
    assert spotify.challenge_for("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk") == "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"


def test_a_sign_in_may_only_come_back_to_this_app_over_a_safe_address():
    assert spotify.redirect_ok(CALLBACK, "dex.test:8301")
    assert spotify.redirect_ok("http://127.0.0.1:8301/api/spotify/callback", "127.0.0.1:8301")     # the machine itself
    for uri, host in ((CALLBACK, "elsewhere.test:8301"),                       # not where the request came to
                      ("http://dex.test:8301/api/spotify/callback", "dex.test:8301"),            # not secure
                      ("http://localhost:8301/api/spotify/callback", "localhost:8301"),          # Spotify refuses the name
                      (HOME_URL + "/somewhere/else", "dex.test:8301"),
                      (CALLBACK + "?next=https://elsewhere.test", "dex.test:8301"),
                      ("/api/spotify/callback", "dex.test:8301"), ("", "dex.test:8301")):
        assert not spotify.redirect_ok(uri, host), uri


def test_starting_a_sign_in_sends_the_browser_to_spotify_with_no_secret(tmp_path):
    auth = spotify.SpotifyAuth(tmp_path / "spotify.json", post=Service())
    url = auth.begin(CLIENT, CALLBACK)
    assert url.startswith(spotify.AUTHORIZE_URL + "?")
    asked = {k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlsplit(url).query).items()}
    assert asked["response_type"] == "code" and asked["client_id"] == CLIENT and asked["redirect_uri"] == CALLBACK
    assert asked["code_challenge_method"] == "S256" and re.fullmatch(r"[A-Za-z0-9_-]{43}", asked["code_challenge"])
    assert "streaming" in asked["scope"].split() and "user-modify-playback-state" in asked["scope"].split()
    assert "client_secret" not in url and not auth.connected
    assert auth.begin(CLIENT, CALLBACK) != url                           # a new state and a new proof every time


def test_finishing_keeps_the_sign_in_in_a_file_of_its_owners_alone(tmp_path):
    auth, service, _ = signed_in(tmp_path)
    assert auth.connected
    url, sent = service.asked[0]
    assert url == spotify.TOKEN_URL and sent["grant_type"] == "authorization_code" and sent["code"] == "made-up-code"
    assert sent["client_id"] == CLIENT and sent["redirect_uri"] == CALLBACK and len(sent["code_verifier"]) >= 43
    assert "client_secret" not in sent
    path = tmp_path / "spotify.json"
    assert stat.S_IMODE(path.stat().st_mode) == 0o600
    assert spotify.SpotifyAuth(path, post=Service()).connected            # and it is there after a restart


def test_a_sign_in_that_was_not_started_here_or_is_refused_keeps_nothing(tmp_path):
    service = Service()
    auth = spotify.SpotifyAuth(tmp_path / "spotify.json", post=service)
    assert auth.finish(CLIENT, "a-state-nobody-made", "made-up-code") and service.asked == []
    state = urllib.parse.parse_qs(urllib.parse.urlsplit(auth.begin(CLIENT, CALLBACK)).query)["state"][0]
    service.answers.append({"error": "invalid_grant", "error_description": "the code was used before"})
    assert auth.finish(CLIENT, state, "made-up-code") == "the code was used before"
    assert auth.finish(CLIENT, state, "made-up-code")                     # a state works once
    assert not auth.connected and not (tmp_path / "spotify.json").exists()


def test_a_started_sign_in_does_not_wait_for_ever(tmp_path):
    clock = Clock()
    auth = spotify.SpotifyAuth(tmp_path / "spotify.json", post=Service(), clock=clock)
    state = urllib.parse.parse_qs(urllib.parse.urlsplit(auth.begin(CLIENT, CALLBACK)).query)["state"][0]
    clock.now += spotify.PENDING_SECONDS + 1
    assert auth.finish(CLIENT, state, "made-up-code") and not auth.connected


def test_a_page_gets_the_kept_token_and_a_new_one_when_that_is_nearly_over(tmp_path):
    auth, service, clock = signed_in(tmp_path)
    assert auth.token(CLIENT) == {"access_token": "made-up-access-1", "expires_in": 3600}
    assert len(service.asked) == 1                                        # nothing was asked of Spotify for that
    clock.now += 3600 - spotify.REFRESH_BEFORE + 1
    service.answers.append({"access_token": "made-up-access-2", "expires_in": 3600, "refresh_token": "made-up-refresh-2"})
    assert auth.token(CLIENT) == {"access_token": "made-up-access-2", "expires_in": 3600}
    url, sent = service.asked[1]
    assert sent == {"grant_type": "refresh_token", "refresh_token": "made-up-refresh-1", "client_id": CLIENT}
    kept = json.loads((tmp_path / "spotify.json").read_text())
    assert kept["refresh_token"] == "made-up-refresh-2"                   # Spotify may hand out a new one each time
    clock.now += 4000
    service.answers.append({"access_token": "made-up-access-3", "expires_in": 3600})
    assert auth.token(CLIENT)["access_token"] == "made-up-access-3"
    assert json.loads((tmp_path / "spotify.json").read_text())["refresh_token"] == "made-up-refresh-2"   # none sent: the old one stays


def test_a_withdrawn_sign_in_is_forgotten_and_a_passing_fault_is_not(tmp_path):
    auth, service, clock = signed_in(tmp_path)
    clock.now += 4000
    service.answers.append({"error": "http_503"})
    assert auth.token(CLIENT) is None and auth.connected                  # Spotify was unwell: still signed in
    service.answers.append({"error": "invalid_grant"})
    assert auth.token(CLIENT) is None and not auth.connected              # taken away at Spotify: sign in again
    assert not (tmp_path / "spotify.json").exists()


def test_forgetting_removes_the_file(tmp_path):
    auth, _, _ = signed_in(tmp_path)
    auth.forget()
    assert not auth.connected and not (tmp_path / "spotify.json").exists() and auth.token(CLIENT) is None
    auth.forget()                                                          # twice is no error


# ---- over the routes ----------------------------------------------------------------

class Asked:
    def __init__(self, host="dex.test:8301", **more):
        self.headers = {"host": host}
        self.headers.update(more)


def wired(tmp_path, monkeypatch, client=CLIENT):
    service = Service()
    auth = spotify.SpotifyAuth(tmp_path / "spotify.json", post=service)
    monkeypatch.setattr(api, "_spotify", auth)
    monkeypatch.setattr(api, "_spotify_client", lambda: client)
    return auth, service


def body_of(reply):
    return reply.body.decode()


def test_nothing_happens_until_a_client_id_is_saved(tmp_path, monkeypatch):
    wired(tmp_path, monkeypatch, client="")
    assert json.loads(body_of(api.api_spotify_status())) == {"configured": False, "connected": False}
    assert '"omnidex_spotify","setup"' in body_of(api.api_spotify_login(Asked(), redirect=HOME_URL))
    assert api.api_spotify_token().status_code == 401


def test_the_sign_in_goes_out_to_spotify_and_comes_back(tmp_path, monkeypatch):
    auth, service = wired(tmp_path, monkeypatch)
    out = api.api_spotify_login(Asked(), redirect=HOME_URL)
    assert out.status_code == 303 and out.headers["location"].startswith(spotify.AUTHORIZE_URL)
    asked = {k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlsplit(out.headers["location"]).query).items()}
    assert asked["redirect_uri"] == CALLBACK and asked["client_id"] == CLIENT
    service.answers.append({"access_token": "made-up-access-1", "refresh_token": "made-up-refresh-1", "expires_in": 3600})
    back = api.api_spotify_callback(code="made-up-code", state=asked["state"])
    assert '"omnidex_spotify","ok"' in body_of(back) and 'location.replace("/")' in body_of(back)
    assert json.loads(body_of(api.api_spotify_status())) == {"configured": True, "connected": True}
    token = api.api_spotify_token()
    assert token.status_code == 200 and json.loads(body_of(token))["access_token"] == "made-up-access-1"
    assert token.headers["cache-control"] == "no-store"
    assert "made-up-refresh-1" not in body_of(token)                      # the long-lived one never leaves the server
    assert api.api_spotify_forget() == {"ok": True} and api.api_spotify_token().status_code == 401


def test_a_proxy_in_front_may_pass_the_name_on(tmp_path, monkeypatch):
    wired(tmp_path, monkeypatch)
    behind = Asked(host="127.0.0.1:8301", **{"x-forwarded-host": "dex.test:8301"})
    assert api.api_spotify_login(behind, redirect=HOME_URL).status_code == 303
    by_referer = Asked(host="127.0.0.1:8301", referer=HOME_URL + "/")
    assert api.api_spotify_login(by_referer, redirect=HOME_URL).status_code == 303


def test_a_sign_in_is_not_sent_back_to_somewhere_else(tmp_path, monkeypatch):
    wired(tmp_path, monkeypatch)
    for redirect in ("https://elsewhere.test", "http://dex.test:8301", "", "javascript:alert(1)"):
        assert '"omnidex_spotify","address"' in body_of(api.api_spotify_login(Asked(), redirect=redirect)), redirect
    assert '"omnidex_spotify","refused"' in body_of(api.api_spotify_callback(error="access_denied"))
    assert '"omnidex_spotify","failed"' in body_of(api.api_spotify_callback(code="made-up-code", state="nobody-made-this"))


def test_the_client_id_is_kept_like_a_key_and_the_page_loads_the_panel():
    assert is_secret("spotify_client_id") and SPEC["spotify_client_id"]["group"] == "Music"
    index = (ROOT / "templates" / "index.html").read_text()
    scripts = re.findall(r"path='js/([\w.]+)'", index)
    assert scripts.index("controls.js") < scripts.index("spotify.js") < scripts.index("pages.js")
    sheets = re.findall(r"path='css/([\w.]+)'", index)
    assert sheets.index("spotify.css") < sheets.index("wall.css")
    radio = (ROOT / "static" / "js" / "etherdex.js").read_text()
    assert 'id="radio-spotify" class="sp-host" data-wall-page="Spotify" data-wall-order="4" data-wall-alone' in radio
    assert "SpotifyPanel.mount()" in radio
    panel = (ROOT / "static" / "js" / "spotify.js").read_text()
    assert "client_secret" not in panel and "refresh_token" not in panel   # a page never holds the long-lived part
    sheet = re.sub(r"/\*.*?\*/", "", (ROOT / "static" / "css" / "spotify.css").read_text(), flags=re.S)
    sheet = re.sub(r"@media[^{]+\{", "", sheet)
    stray = [s.strip() for block in re.findall(r"([^{}]+)\{", sheet) for s in block.split(",") if s.strip() and not s.strip().startswith(".sp-")]
    assert stray == [], stray[:6]
