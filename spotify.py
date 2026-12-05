"""Spotify for the household: one sign-in, kept on this machine, so a page can play music.

The page itself plays (through Spotify's own browser player) or steers another Spotify
device. All this module looks after is the sign-in:

  1. /api/spotify/login sends the browser to Spotify's consent page. The flow is
     Authorization Code with PKCE, so no client secret is needed, or kept.
  2. Spotify sends the browser back to /api/spotify/callback with a code, which is
     exchanged here for an access token (good for an hour) and a refresh token.
  3. /api/spotify/token hands a page a fresh access token whenever it asks.

What is kept: the refresh token and the latest access token, in ~/.skydex/spotify.json,
readable by its owner alone. Never in the project folder, never in a log line.

What Spotify asks of whoever sets this up (developer.spotify.com, 2026): the app's owner has
Spotify Premium; the address this app is opened at is registered there as a redirect URI and
is an https address; everybody who signs in is on the app's list of users (five at most).
"""

from __future__ import annotations

import base64
import hashlib
import json
import logging
import os
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Callable, Dict, Optional, Tuple

logger = logging.getLogger(__name__)

AUTHORIZE_URL = "https://accounts.spotify.com/authorize"
TOKEN_URL = "https://accounts.spotify.com/api/token"
TOKENS_PATH = Path(os.path.expanduser("~/.skydex/spotify.json"))

# What the page needs: to play in the browser (the first three), to see and steer what is
# playing, and to read the signed-in person's own playlists and saved songs.
SCOPES = ("streaming user-read-email user-read-private "
          "user-read-playback-state user-modify-playback-state user-read-currently-playing "
          "playlist-read-private playlist-read-collaborative user-library-read")

PENDING_SECONDS = 600          # how long a started sign-in may take
REFRESH_BEFORE = 120           # an access token this close to its end is replaced first


def challenge_for(verifier: str) -> str:
    """The PKCE challenge of a verifier: its SHA-256, base64url, no padding."""
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    return base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")


def redirect_ok(redirect_uri: str, host: str) -> bool:
    """May a sign-in be sent back to this address? Only to this app's own callback, at the host
    the request came to, and only over https (or plain http on the machine itself, which is
    all Spotify accepts)."""
    try:
        parts = urllib.parse.urlsplit(redirect_uri)
    except ValueError:
        return False
    if parts.path != "/api/spotify/callback" or parts.query or parts.fragment or not parts.netloc:
        return False
    if parts.netloc.lower() != (host or "").lower():
        return False
    if parts.scheme == "https":
        return True
    return parts.scheme == "http" and parts.hostname in ("127.0.0.1", "::1")


def _post_form(url: str, fields: Dict[str, str]) -> Dict[str, Any]:
    """POST a form and read the JSON that comes back. An error reply is returned as JSON too
    (Spotify says what was wrong in it); anything else raises."""
    body = urllib.parse.urlencode(fields).encode("ascii")
    request = urllib.request.Request(url, data=body, headers={
        "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "OmniDex/1.0 (self-hosted)"})
    try:
        with urllib.request.urlopen(request, timeout=15) as reply:
            return json.load(reply)
    except urllib.error.HTTPError as e:
        try:
            said = json.load(e)
        except ValueError:
            said = {}
        return {"error": said.get("error") or "http_%d" % e.code, "error_description": said.get("error_description", "")}


class SpotifyAuth:
    """The household's sign-in to Spotify: started, finished, kept, refreshed, forgotten."""

    def __init__(self, path: Path = TOKENS_PATH, post: Callable[[str, Dict[str, str]], Dict[str, Any]] = _post_form,
                 clock: Callable[[], float] = time.time):
        self._path = Path(path)
        self._post = post
        self._clock = clock
        self._lock = threading.Lock()
        self._pending: Dict[str, Tuple[str, str, float]] = {}      # state -> (verifier, redirect uri, when)
        self._kept: Dict[str, Any] = {}
        self._load()

    # ---- what is kept ---------------------------------------------------------
    def _load(self) -> None:
        try:
            kept = json.loads(self._path.read_text(encoding="utf-8"))
            if isinstance(kept, dict) and kept.get("refresh_token"):
                self._kept = kept
        except FileNotFoundError:
            pass
        except (OSError, ValueError) as e:
            logger.warning("spotify: could not read the kept sign-in: %s", e)

    def _save(self) -> None:
        try:
            self._path.parent.mkdir(parents=True, exist_ok=True)
            tmp = self._path.with_suffix(".tmp")
            tmp.write_text(json.dumps(self._kept), encoding="utf-8")
            os.chmod(tmp, 0o600)
            tmp.replace(self._path)
        except OSError as e:
            logger.error("spotify: could not keep the sign-in: %s", e)

    @property
    def connected(self) -> bool:
        with self._lock:
            return bool(self._kept.get("refresh_token"))

    def forget(self) -> None:
        """Sign out: drop the tokens here. (Access can also be taken away at spotify.com/account/apps.)"""
        with self._lock:
            self._kept = {}
            try:
                self._path.unlink()
            except FileNotFoundError:
                pass
            except OSError as e:
                logger.error("spotify: could not remove the kept sign-in: %s", e)

    # ---- signing in -------------------------------------------------------------
    def begin(self, client_id: str, redirect_uri: str) -> str:
        """Start a sign-in: the address at Spotify to send the browser to."""
        state = secrets.token_urlsafe(24)
        verifier = secrets.token_urlsafe(64)
        now = self._clock()
        with self._lock:
            self._pending = {s: p for s, p in self._pending.items() if now - p[2] < PENDING_SECONDS}
            self._pending[state] = (verifier, redirect_uri, now)
        return AUTHORIZE_URL + "?" + urllib.parse.urlencode({
            "response_type": "code", "client_id": client_id, "scope": SCOPES, "redirect_uri": redirect_uri,
            "state": state, "code_challenge_method": "S256", "code_challenge": challenge_for(verifier)})

    def finish(self, client_id: str, state: str, code: str) -> Optional[str]:
        """Finish a sign-in that Spotify sent back. None when it worked, else what went wrong."""
        now = self._clock()
        with self._lock:
            pending = self._pending.pop(state, None)
        if not pending or now - pending[2] > PENDING_SECONDS:
            return "that sign-in was not started here, or took too long"
        verifier, redirect_uri, _ = pending
        said = self._post(TOKEN_URL, {"grant_type": "authorization_code", "code": code, "redirect_uri": redirect_uri,
                                      "client_id": client_id, "code_verifier": verifier})
        if said.get("error") or not said.get("access_token") or not said.get("refresh_token"):
            logger.warning("spotify: sign-in refused: %s", said.get("error") or "no token in the reply")
            return str(said.get("error_description") or said.get("error") or "Spotify sent no token")
        with self._lock:
            self._kept = {"access_token": said["access_token"], "refresh_token": said["refresh_token"],
                          "expires_at": now + float(said.get("expires_in") or 3600), "scope": said.get("scope", "")}
            self._save()
        return None

    # ---- a token for a page --------------------------------------------------------
    def token(self, client_id: str) -> Optional[Dict[str, Any]]:
        """A working access token and how many seconds it has left, or None when nobody is
        signed in (or Spotify has withdrawn the sign-in)."""
        with self._lock:
            if not self._kept.get("refresh_token"):
                return None
            now = self._clock()
            if self._kept.get("access_token") and float(self._kept.get("expires_at") or 0) - now > REFRESH_BEFORE:
                return {"access_token": self._kept["access_token"], "expires_in": int(self._kept["expires_at"] - now)}
            said = self._post(TOKEN_URL, {"grant_type": "refresh_token", "refresh_token": self._kept["refresh_token"],
                                          "client_id": client_id})
            if said.get("error") or not said.get("access_token"):
                logger.warning("spotify: refresh refused: %s", said.get("error") or "no token in the reply")
                if said.get("error") == "invalid_grant":          # withdrawn or worn out: sign in again
                    self._kept = {}
                    try:
                        self._path.unlink()
                    except OSError:
                        pass
                return None
            self._kept["access_token"] = said["access_token"]
            self._kept["expires_at"] = now + float(said.get("expires_in") or 3600)
            if said.get("refresh_token"):                         # Spotify may hand out a new one each time
                self._kept["refresh_token"] = said["refresh_token"]
            self._save()
            return {"access_token": self._kept["access_token"], "expires_in": int(self._kept["expires_at"] - now)}
