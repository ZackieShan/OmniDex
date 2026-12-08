"""SkyDex FastAPI backend — serves aircraft data, Dex entries, weather, and facts.

Also provides a WebSocket endpoint for live aircraft push updates.
"""

from __future__ import annotations

import asyncio
import functools
import json
import logging
import math
import os
import queue
import subprocess
import threading
import time
import urllib.error
import urllib.request
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.responses import HTMLResponse, RedirectResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from starlette.requests import Request

from config import SkyDexConfig
from acars import match_to_contacts as acars_match
import quizdex
import namethat
from database import Database
from enrichment import AdsbdbClient, LocalDbClient, WeatherClient, TideClient, StormglassClient, AerodataboxClient, AirportResolver, PlanespottersClient, WikipediaImageClient, JetApiClient, CommonsImageClient
from classifier import Classifier, SchedulePredictor, contrail_likely, flight_phase, rarity_and_reason, rarity_for
from aircraft_specs import get_specs, spec_summary
from countries import country_for_hex, country_name
from vessels import ship_category, category_icon, vessel_rarity, nav_status_text, is_anchored, is_notable_for_photo
from facts import get_fact, get_facts_for_empty_state, get_type_fact, get_sea_facts_for_empty_state, get_vessel_type_fact, get_atmo_facts_for_empty_state, get_atmo_fact, get_land_facts_for_empty_state, get_ether_facts_for_empty_state
from atmo import sky_report, sun_times, ApodClient, TlePassPredictor, LaunchClient, NearMissClient, AsteroidClient
from satellites import catalog_list, get_satellite
from settings import settings
from achievements import compute_achievements
from quiz import get_quiz
from landdex import TVC_TARGETS

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Shared state (set by main.py on startup)
# ---------------------------------------------------------------------------

_db: Optional[Database] = None
_receiver: Optional[Any] = None
_ais: Optional[Any] = None
_config: SkyDexConfig = SkyDexConfig()
_adsbdb = AdsbdbClient()
_localdb = LocalDbClient(_config.faa_db_path, _config.opensky_db_path)
_airports = AirportResolver(_config.airports_db_path)
_weather: Optional[WeatherClient] = None
_stormglass: Optional[StormglassClient] = None
_apod: Optional[ApodClient] = None
_sat: Optional[TlePassPredictor] = None
_launch: Optional[LaunchClient] = None
_nearmiss: Optional[NearMissClient] = None
_asteroid: Optional[AsteroidClient] = None
_land: Optional[Any] = None
_ether: Optional[Any] = None
_journeys: Optional[Any] = None
_acars: Optional[Any] = None
_acars_reg_cache: Dict[str, str] = {}
_aerodatabox = AerodataboxClient()
_planespotters = PlanespottersClient()
_jetapi = JetApiClient()
from aegis import AegisClient
from ai import Writer as _AiWriter
from routes import checked as _checked_route, plausible as _route_plausible
from aircraft_specs import get_specs as _get_specs
_ai = _AiWriter()  # optional local language model (blank SKYDEX_AI_URL = off): writes a card for every airframe
_aegis = AegisClient()  # optional link to an Aegis home server (blank SKYDEX_AEGIS_URL = off)
_tide = TideClient(station_id="8467150")  # Bridgeport, CT (cached; reused across requests)


def _resolve_aircraft_photo(hex_code: str, reg: str):
    """(photo_url, photographer) for an airframe, best source first:
    Planespotters (official, fast) -> JetPhotos/jetapi (huge library, by reg)
    -> AeroDataBox (paid). Returns (None, None) if nothing found."""
    info = _planespotters.lookup_photo_info(hex_code, reg)
    if info and info.get("url"):
        return info["url"], info.get("photographer")
    if reg:
        j = _jetapi.lookup_photo_info(reg)
        if j and j.get("url"):
            return j["url"], j.get("photographer")
    url = _aerodatabox.lookup_aircraft_photo(hex_code, reg)
    return url, None
_wikipedia = WikipediaImageClient()
_commons = CommonsImageClient()
_classifier = Classifier()
_schedule = SchedulePredictor()

# ---------------------------------------------------------------------------
# Outside services are asked off the server's own loop
# ---------------------------------------------------------------------------
# A look-up that goes out to the internet can take ten seconds, or never answer. Made on the
# loop (straight from an "async def" route), it kept every screen and every other request
# waiting until it was done: a slow tide service once froze the whole house ten seconds a
# minute. So an async route asks through _outside(): the question waits in that service's own
# line and is put by that line's own thread. One question at a time per line, in the order
# they came, as it was when the loop itself made them queue: two screens asking together
# still make one request (the second finds the first one's answer kept), a metered service is
# not asked twice over, and a service that is down holds up nobody but those asking for it.
# tests/test_loop_stays_free.py reads the code for any outside call left on the loop.
class _Line:
    """One outside service's waiting line: a thread of its own that puts one question at a
    time. The thread is a daemon: a server that is stopping does not wait for a service that
    is slow to answer (a restart stays a matter of seconds)."""

    def __init__(self, name: str):
        self._waiting: "queue.SimpleQueue[Any]" = queue.SimpleQueue()
        threading.Thread(target=self._put_them, name="outside-" + name, daemon=True).start()

    def ask(self, question: Callable[[], Any]) -> "asyncio.Future[Any]":
        loop = asyncio.get_running_loop()
        answer = loop.create_future()
        self._waiting.put((loop, answer, question))
        return answer

    def _put_them(self) -> None:
        while True:
            loop, answer, question = self._waiting.get()
            if answer.cancelled():                # whoever asked has gone: nobody to ask for
                continue
            found, failed = None, None
            try:
                found = question()
            except Exception as e:
                failed = RuntimeError(repr(e)) if isinstance(e, StopIteration) else e      # a future cannot carry StopIteration
            except BaseException as e:            # the line itself must outlive whatever a question does
                failed = RuntimeError(repr(e))
            try:
                loop.call_soon_threadsafe(self._tell, answer, found, failed)
            except RuntimeError:                  # that loop has closed meanwhile: the server is stopping
                pass

    @staticmethod
    def _tell(answer: "asyncio.Future[Any]", found: Any, failed: Optional[BaseException]) -> None:
        if answer.cancelled():
            return
        if failed is not None:
            answer.set_exception(failed)
        else:
            answer.set_result(found)


_lines: Dict[str, _Line] = {}


async def _outside(line: str, ask: Callable[..., Any], *args: Any, **kwargs: Any) -> Any:
    """ask(*args, **kwargs), put in the line of that name, off the loop. What it returns or
    raises reaches the caller as if it had been called here."""
    lane = _lines.get(line)
    if lane is None:
        lane = _lines[line] = _Line(line)
    return await lane.ask(functools.partial(ask, *args, **kwargs))


async def _adsbdb_aircraft(hex_code: str) -> Dict[str, Any]:
    """adsbdb's word on an aircraft: the kept answer at once (the live list asks for every
    contact every second), else asked off the loop."""
    kept = _adsbdb.kept_hex(hex_code)
    return kept if kept is not None else await _outside("adsbdb", _adsbdb.lookup_hex, hex_code)


async def _adsbdb_route(callsign: str) -> Dict[str, Any]:
    """adsbdb's word on a flight's route: the kept answer at once, else asked off the loop."""
    kept = _adsbdb.kept_route(callsign)
    return kept if kept is not None else await _outside("adsbdb", _adsbdb.lookup_callsign, callsign)

# Proxied photo bytes: hex -> (content_type, bytes) or None (known miss).
_photo_cache: Dict[str, Any] = {}
# Representative model photos: type_code -> (content_type, bytes) or None.
_model_photo_cache: Dict[str, Any] = {}
# Proxied vessel photo bytes: mmsi -> (content_type, bytes) or None (known miss).
_vessel_photo_cache: Dict[str, Any] = {}


def _resolve_vessel_photo(vessel: Dict[str, Any]):
    """(photo_url, credit) for a vessel. Wikimedia Commons by IMO first (most
    reliable for commercial ships), then Wikipedia by name (for notable/named
    vessels like superyachts). Returns (None, None) if nothing matches."""
    # 1. Commons by IMO — covers most cargo/tanker/passenger ships.
    imo = vessel.get("imo")
    if imo:
        info = _commons.search_image(f"IMO {imo}")
        if info and info.get("url"):
            return info["url"], info.get("photographer")

    # 2. Wikipedia by name — covers named/notable vessels (AIS names are caps).
    name = (vessel.get("name") or "").strip()
    if name and _wikipedia is not None:
        title = name.title()
        cat = vessel.get("category")
        if cat == "Superyacht":
            variants = [f"{title} (yacht)", f"{title} (ship)"]
        elif cat in ("Passenger", "HSC"):
            variants = [f"{title} (ship)", f"{title} (ferry)"]
        else:
            variants = [f"{title} (ship)"]
        for t in variants:
            try:
                url = _wikipedia.image_for(t)
            except Exception:
                url = None
            if url:
                return url, None
    return None, None


def _fetch_image(url: str):
    """Download an image; returns (content_type, bytes) or raises."""
    req = urllib.request.Request(url, headers={"User-Agent": "SkyDex/1.0"})
    with urllib.request.urlopen(req, timeout=10) as resp:
        return (resp.headers.get("Content-Type") or "image/jpeg", resp.read())


# --- Persistent on-disk image cache (so photos are downloaded only once) -----
_photo_dir: Optional[Path] = None


def _safe_key(key) -> str:
    return "".join(c if (c.isalnum() or c in "._-") else "_" for c in str(key))


def _sniff_ct(data: bytes) -> str:
    if data[:4] == b"\x89PNG":
        return "image/png"
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return "image/jpeg"


def _disk_get(kind: str, key) -> Optional[tuple]:
    if _photo_dir is None:
        return None
    try:
        p = _photo_dir / kind / _safe_key(key)
        if p.is_file():
            data = p.read_bytes()
            if data:
                return (_sniff_ct(data), data)
    except Exception:
        pass
    return None


def _disk_put(kind: str, key, data: bytes) -> None:
    if _photo_dir is None or not data:
        return
    try:
        d = _photo_dir / kind
        d.mkdir(parents=True, exist_ok=True)
        (d / _safe_key(key)).write_bytes(data)
    except Exception as e:
        logger.debug("disk cache write failed (%s/%s): %s", kind, key, e)


def _moved(url: Optional[str]) -> Optional[str]:
    """A stored photo address as it is served today.

    airport-data.com moved its pictures from ``airport-data.com/images/aircraft/…`` to
    ``image.airport-data.com/aircraft/…``; the old addresses answer 404. One in eight of the
    photos on file is an old one, half of the most-caught aircraft among them."""
    old = "//airport-data.com/images/aircraft/"
    if url and old in url:
        return url.replace(old, "//image.airport-data.com/aircraft/", 1)
    return url


# Addresses that answered "no such picture" (address -> HTTP status), as opposed to no connection.
_fetch_refused: Dict[str, int] = {}


def _cached_image(kind: str, key, url: Optional[str]) -> Optional[tuple]:
    """(content_type, bytes) from local disk, else download + store, else None."""
    hit = _disk_get(kind, key)
    if hit:
        return hit
    url = _moved(url)
    if not url:
        return None
    try:
        ct, data = _fetch_image(url)
    except Exception as e:
        logger.debug("image fetch failed %s: %s", url, e)
        if isinstance(e, urllib.error.HTTPError):
            if len(_fetch_refused) > 2000:
                _fetch_refused.clear()
            _fetch_refused[url] = e.code
        return None
    if not data:
        return None
    _disk_put(kind, key, data)
    return (ct, data)


# Small copies of kept photos. A photo on file averages 840 KB; a card in a list needs 10.
THUMB_WIDTHS = (240, 480, 960)


def _thumb_width(asked: int) -> int:
    """The kept size that serves a request for ``asked`` pixels wide (0 = the photo itself)."""
    if not asked or asked <= 0:
        return 0
    return next((w for w in THUMB_WIDTHS if w >= asked), THUMB_WIDTHS[-1])


def _thumb(kind: str, key, width: int, full: tuple) -> Optional[tuple]:
    """A JPEG of a kept photo no wider than ``width``, made once and kept beside it.

    None when there is nothing to gain or it cannot be made (the photo is already that small,
    Pillow is not installed, a file it cannot read): the caller sends the photo itself."""
    hit = _disk_get(f"{kind}-w{width}", key)
    if hit:
        return hit
    try:
        import io
        from PIL import Image, ImageOps
        image = Image.open(io.BytesIO(full[1]))
        if image.width <= width:
            return None
        image.draft("RGB", (width, width))                 # lets the JPEG decoder shrink while it reads
        image = ImageOps.exif_transpose(image).convert("RGB")
        image.thumbnail((width, width * 4), Image.LANCZOS)
        out = io.BytesIO()
        image.save(out, "JPEG", quality=80, optimize=True, progressive=True)
        data = out.getvalue()
    except Exception as e:
        logger.debug("no small copy of %s/%s at %s: %s", kind, key, width, e)
        return None
    _disk_put(f"{kind}-w{width}", key, data)
    return ("image/jpeg", data)


def _image_response(image: tuple) -> Response:
    return Response(content=image[1], media_type=image[0], headers={"Cache-Control": "public, max-age=604800"})


_sky = None   # classifier.SkyRarity shared with the tracker (None = rarity by the fixed lists)


def set_sky(sky: Any) -> None:
    global _sky
    _sky = sky


def set_globals(db: Database, receiver: Any, config: SkyDexConfig, ais: Any = None,
                land: Any = None, ether: Any = None, journeys: Any = None,
                acars: Any = None) -> None:
    global _db, _receiver, _ais, _config, _weather, _stormglass, _localdb, _airports, _photo_dir, _apod, _sat, _launch, _nearmiss, _asteroid, _land, _ether, _journeys, _acars
    _db = db
    _receiver = receiver
    try:                                      # the AI card takes its type facts from an encyclopedia (typenotes.py)
        from typenotes import TypeNotes
        _ai.notes = TypeNotes(db)
    except Exception as e:
        logger.debug("type notes unavailable: %s", e)
    _ais = ais
    _land = land
    _ether = ether
    _journeys = journeys
    _acars = acars
    _config = config
    _localdb = LocalDbClient(config.faa_db_path, config.opensky_db_path)
    _airports = AirportResolver(config.airports_db_path)
    _weather = WeatherClient(config.location.lat, config.location.lon)
    _stormglass = StormglassClient(config.location.lat, config.location.lon)
    if config.atmo.enabled:
        _apod = ApodClient(config.atmo.nasa_apod_key, config.atmo.apod_cache_seconds)
        _launch = LaunchClient(config.atmo.passes_cache_seconds)
        _nearmiss = NearMissClient(config.atmo.rapidapi_key)
        _asteroid = AsteroidClient(config.atmo.nasa_apod_key)
        if config.atmo.iss_passes_enabled:
            _sat = TlePassPredictor(config.location.lat, config.location.lon,
                                    alt_m=30.0, min_elevation=config.atmo.iss_min_elevation)
    _photo_dir = Path(config.photo_cache_dir).expanduser()
    try:
        _photo_dir.mkdir(parents=True, exist_ok=True)
    except Exception as e:
        logger.warning("could not create photo cache dir %s: %s", _photo_dir, e)


def _airport_label(code: Optional[str]) -> str:
    """'City (CODE)' for an airport code, or just the code/'???' as fallback."""
    if not code:
        return "???"
    info = _airports.resolve(code) if _airports else None
    city = (info or {}).get("city")
    return f"{city} ({code})" if city else code


def _enrich_airport(obj: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    """Add name/city/country to a {code, count} airport object, in place."""
    if not obj or not obj.get("code"):
        return obj
    info = _airports.resolve(obj["code"])
    if info:
        obj["name"] = info.get("name")
        obj["city"] = info.get("city")
        obj["country"] = info.get("country")
        obj["country_iso"] = info.get("country_iso")
    return obj


def _agg_cities(rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Aggregate {code, count} airport rows into cities (JFK+LGA -> New York)."""
    agg: Dict[str, Dict[str, Any]] = {}
    for r in rows:
        info = _airports.resolve(r.get("code"))
        city = (info or {}).get("city") or r.get("code") or "Unknown"
        entry = agg.setdefault(city, {"city": city, "count": 0,
                                      "country_iso": (info or {}).get("country_iso")})
        entry["count"] += r.get("count", 0)
    return list(agg.values())


def _haversine_mi(lat1, lon1, lat2, lon2) -> float:
    R = 3958.8
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    return 2 * R * math.asin(min(1.0, math.sqrt(a)))


def _route_distance_mi(o_code: str, d_code: str):
    o = _airports.resolve(o_code)
    d = _airports.resolve(d_code)
    if o and d and o.get("lat") is not None and d.get("lat") is not None:
        return _haversine_mi(o["lat"], o["lon"], d["lat"], d["lon"])
    return None


def _compute_badges(airframe: Dict[str, Any], sightings: List[Dict[str, Any]],
                    types: List[Dict[str, Any]]) -> List[Dict[str, str]]:
    """Collectible badges for an airframe (shown on the Dex card)."""
    badges: List[Dict[str, str]] = []

    def add(label, color, title):
        badges.append({"label": label, "color": color, "title": title})

    count = airframe.get("detection_count") or 0
    if count >= 100:
        add("Centurion", "#e64980", f"Seen {count} times — a true regular")
    elif count >= 10:
        add("Frequent Flyer", "#FFD700", f"Seen {count} times")
    elif count >= 3:
        add("Regular", "#30A7D7", f"Seen {count} times")
    elif count <= 1:
        add("First Sighting", "#4ade80", "New to your Dex")

    if airframe.get("emergency_seen"):
        add("Emergency", "#ff4d4d", "Seen squawking an emergency code (7500/7600/7700)")

    try:
        yr = int(str(airframe.get("year_built") or "")[:4])
        age = datetime.now().year - yr
        if age >= 20:
            add("Veteran", "#b08d57", f"Built {yr} · {age} yrs old")
        elif 0 <= age <= 5:
            add("Brand New", "#7ee0ff", f"Built {yr}")
    except (TypeError, ValueError):
        pass

    typeset = {t.get("type") for t in (types or [])}
    if "Sentinel" in typeset:
        add("Military", "#C03028", "Military aircraft")
    if "Heavy" in typeset:
        add("Heavy", "#7038F8", "Widebody heavy")
    if "Rotor" in typeset:
        add("Rotor", "#F08030", "Helicopter")

    home = (_config.location.home_airport_icao or "").upper()
    max_dist = 0.0
    is_local = False
    countries = set()
    night = dawn = False
    for s in sightings:
        o = (s.get("origin_airport") or "").upper()
        d = (s.get("dest_airport") or "").upper()
        if home and (o == home or d == home):
            is_local = True
        for code in (o, d):
            if code:
                info = _airports.resolve(code)
                if info and info.get("country_iso"):
                    countries.add(info["country_iso"])
        if o and d:
            dm = _route_distance_mi(o, d)
            if dm and dm > max_dist:
                max_dist = dm
        ts = s.get("started_at")
        if ts:
            try:
                h = datetime.fromtimestamp(float(ts)).hour
                if h >= 21 or h < 5:
                    night = True
                elif 5 <= h < 8:
                    dawn = True
            except (ValueError, OSError, TypeError):
                pass

    if is_local:
        add(f"{home} Local", "#FFCB05", f"Flies to/from {home}")
    if max_dist >= 3000:
        add("Long Hauler", "#9c27b0", f"Longest leg ~{int(max_dist):,} mi")
    if len(countries) >= 3:
        add("Globetrotter", "#20c997", f"Seen on routes across {len(countries)} countries")
    if night:
        add("Night Owl", "#5c6bc0", "Spotted after dark")
    if dawn:
        add("Dawn Patrol", "#ffa94d", "Spotted at dawn")

    return badges


# ---------------------------------------------------------------------------
# FastAPI app
# ---------------------------------------------------------------------------

BASE_DIR = Path(__file__).parent

app = FastAPI(title="SkyDex", version="1.0.0")
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")
templates = Jinja2Templates(directory=BASE_DIR / "templates")

# Cache-buster appended to static asset URLs. Changes every server start, so a
# restart always serves fresh CSS/JS to the kiosk (Chromium caches aggressively).
STATIC_VERSION = datetime.now().strftime("%Y%m%d%H%M%S")


# -- TemplateResponse compatibility ------------------------------------------
# Starlette changed the TemplateResponse API between versions.
#   New API (Starlette >= 0.28):  TemplateResponse(request, name, context=None)
#   Old API (Starlette < 0.28):   TemplateResponse(name, context) with context["request"] set
#
# Since newer Starlette uses *args, **kwargs, signature inspection doesn't
# work.  We detect at import time by trying the new API against a dummy.

def _detect_template_api():
    """Returns 'new' or 'old' for the TemplateResponse API flavour."""
    try:
        from starlette.requests import Request as _R
        from unittest.mock import MagicMock
        dummy_req = MagicMock(spec=_R)
        # Try new API (request first); if it raises TypeError about
        # positional args, we have the old API.
        templates.TemplateResponse(dummy_req, "_nonexistent.html")
    except TypeError as e:
        # If the error complains about 'request' or positional args,
        # it's the old API that expects (name, context).
        msg = str(e).lower()
        if "takes" in msg or "positional" in msg or "request" in msg:
            return "old"
    except Exception:
        # Any other error means the API call was accepted and it failed
        # later (file not found, etc.) — that's the new API.
        pass
    return "new"

_TEMPLATE_API = _detect_template_api()
logger.info("Starlette TemplateResponse API detected: %s", _TEMPLATE_API)


def _template_response(request: Request, name: str, context: Dict[str, Any] | None = None, **kwargs):
    """Version-agnostic TemplateResponse wrapper. HTML pages are sent no-cache so
    the kiosk never renders a stale layout (static assets are versioned instead)."""
    ctx = context or {}
    if _TEMPLATE_API == "new":
        resp = templates.TemplateResponse(request, name, ctx, **kwargs)
    else:
        ctx["request"] = request
        resp = templates.TemplateResponse(name, ctx, **kwargs)
    resp.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    resp.headers["Pragma"] = "no-cache"
    return resp


# -- HTML pages -------------------------------------------------------------

@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    """Main kiosk screen."""
    return _template_response(request, "index.html", {
        "v": STATIC_VERSION,
        "home_lat": _config.location.lat,
        "home_lon": _config.location.lon,
        "home_name": _config.location.name,
        "radius": _config.range.radius_miles,
    })


@app.get("/wall")
async def wall_page():
    """The address a tablet on the wall is opened at, once. It switches that tablet's browser
    to wall mode (static/js/wall.js: scaled up, kept awake, nothing leading out of the app) and
    shows the main screen. The mode is remembered by the tablet, not by the server."""
    return RedirectResponse("/?wall=1", status_code=303, headers={"Cache-Control": "no-store"})


@app.get("/api/wall/ping")
async def wall_ping() -> Response:
    """Asked every few seconds by a tablet in wall mode: is the server there, and is it still
    the start of the server that drew the page? (`v` changes with every restart, so the tablet
    knows to load the page again.) Costs nothing: no database, no receiver."""
    return Response(json.dumps({"v": STATIC_VERSION}), media_type="application/json",
                    headers={"Cache-Control": "no-store"})


# What each screen said about itself: the newest report from each of the last few screens.
# Held in memory only. It is never written to disk and is gone when the server restarts.
_SCREENS: Dict[str, Dict[str, Any]] = {}
_SCREENS_KEPT = 24
_SCREEN_NUMBERS = ("size", "want", "sw", "sh", "dpr", "iw", "ih", "ow", "oh", "vvw", "vvh", "vvs", "cw", "ch", "touch",
                   "zoom", "ew")
_SCREEN_FLAGS = ("wall", "awake", "coarse", "standalone", "full")
_SCREEN_WORDS = ("meta", "path", "orient", "ua", "voices")      # voices: the screen's own English voices, by name and language


def _screen_report(body: Any) -> Optional[Dict[str, Any]]:
    """What may be kept of a screen's report: its short id, plain numbers, yes/no answers and
    five short pieces of text. Everything else that was sent is dropped; a report without a
    usable id is refused."""
    if not isinstance(body, dict):
        return None
    sid = body.get("id")
    if not isinstance(sid, str) or len(sid) != 8 or not all(ch.isdigit() or "a" <= ch <= "z" for ch in sid):
        return None
    kept: Dict[str, Any] = {"id": sid}
    for key in _SCREEN_NUMBERS:
        value = body.get(key)
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            continue
        if value != value or abs(value) > 1e6:          # not a number, or not a size of anything
            continue
        kept[key] = round(float(value), 3)
    for key in _SCREEN_FLAGS:
        if isinstance(body.get(key), bool):
            kept[key] = body[key]
    for key in _SCREEN_WORDS:
        value = body.get(key)
        if isinstance(value, str):
            kept[key] = "".join(ch for ch in value if ch.isprintable())[:300]
    return kept


@app.post("/api/wall/hello")
async def wall_hello(request: Request) -> Dict[str, Any]:
    """A screen says what it is drawing on: its size in pixels, how the page is scaled, which
    browser. Every page sends this once, a few seconds after loading (static/js/wall.js), so the
    page can be fitted to the screens this household really has."""
    try:
        if int(request.headers.get("content-length") or 0) > 4096:
            return {"ok": False}
        raw = await request.body()
        report = _screen_report(json.loads(raw)) if len(raw) <= 4096 else None
    except (ValueError, UnicodeDecodeError):
        report = None
    if report is None:
        return {"ok": False}
    report["at"] = time.time()
    _SCREENS.pop(report["id"], None)
    _SCREENS[report["id"]] = report                     # the newest is last
    while len(_SCREENS) > _SCREENS_KEPT:
        _SCREENS.pop(next(iter(_SCREENS)))
    return {"ok": True}


@app.get("/api/wall/screens")
async def wall_screens() -> Dict[str, Any]:
    """The screens that have opened OmniDex since the server started, newest first, each as it
    last described itself (`ago` = seconds since)."""
    now = time.time()
    return {"screens": [dict(report, ago=int(now - report["at"])) for report in reversed(list(_SCREENS.values()))]}


@app.get("/dex/{hex_code}", response_class=HTMLResponse)
async def dex_page(request: Request, hex_code: str):
    """Individual airframe Dex detail page."""
    return _template_response(request, "dex.html", {"hex": hex_code, "v": STATIC_VERSION})


# -- helpers ----------------------------------------------------------------

def _visible_contacts(radius: float | None = None) -> List[Dict[str, Any]]:
    """Contacts you could plausibly see (altitude-aware range)."""
    if _receiver is None:
        return []
    base = radius if radius is not None else _config.range.radius_miles
    return _receiver.get_visible_contacts(
        base,
        _config.range.visibility_miles_per_1000ft,
        _config.range.max_visible_radius_miles,
    )


# -- API endpoints ----------------------------------------------------------

def _spot(code: Optional[str]):
    found = _airports.resolve(code) if (code and _airports) else None
    return (found["lat"], found["lon"]) if found and found.get("lat") is not None and found.get("lon") is not None else None


def _route_regulars(hex_code: str, limit: int = 5) -> Dict[str, Any]:
    """An airframe's regular departure and arrival airports, counted only from routes it could
    have been flying past the house (a reused flight number puts impossible ones in the log)."""
    origins: Dict[str, int] = {}
    dests: Dict[str, int] = {}
    for pair in _db.get_airframe_route_pairs(hex_code):
        if pair["origin"] and pair["dest"] and _route_plausible(_spot(pair["origin"]), _spot(pair["dest"]),
                                                               _config.location.lat, _config.location.lon) is False:
            continue
        if pair["origin"]:
            origins[pair["origin"]] = origins.get(pair["origin"], 0) + pair["count"]
        if pair["dest"]:
            dests[pair["dest"]] = dests.get(pair["dest"], 0) + pair["count"]

    def top(counts: Dict[str, int]) -> List[Dict[str, Any]]:
        return [{"code": code, "count": count} for code, count in sorted(counts.items(), key=lambda item: -item[1])[:limit]]

    return {"origins": top(origins), "dests": top(dests)}


@app.get("/api/contacts")
async def get_contacts(in_range_only: bool = True, radius_miles: float | None = None) -> List[Dict[str, Any]]:
    """Live aircraft contacts.

    By default returns only aircraft within the configured "nearby" radius
    (``range.radius_miles``) — the Live view should show what you can actually
    see overhead, not every aircraft in the wider scan box. Pass
    ``in_range_only=false`` to get everything, or ``radius_miles=N`` to override.
    """
    if _receiver is None:
        return []

    if in_range_only:
        contacts = _visible_contacts(radius_miles)
    else:
        contacts = list(_receiver.get_all_contacts().values())
        contacts.sort(key=lambda c: c.get("distance_miles", 999))

    enriched = []
    # The catches going on now (one query for the whole list): hex -> its sighting. A contact
    # whose sighting was extended in the last few seconds is inside the catch circle right now.
    now = time.time()
    try:
        sightings_now = _db.get_open_sightings(now - _config.game.session_gap_seconds) if _db else {}
    except Exception:
        sightings_now = {}
    shinies = {hex_code: one["shiny"] for hex_code, one in sightings_now.items() if one.get("shiny")}

    for ac in contacts:
        hex_code = ac["hex"]

        # Enrich from database (cached info)
        db_ac = _db.get_airframe(hex_code) if _db else None

        # Enrich from local DBs / adsbdb (only when we don't already have it)
        extra: Dict[str, Any] = {}
        if db_ac and db_ac.get("model"):
            extra = {
                "model": db_ac.get("model"),
                "operator": db_ac.get("operator"),
                "registration": db_ac.get("registration"),
                "type_code": db_ac.get("type_code"),
                "manufacturer": db_ac.get("manufacturer"),
                "photo_url": db_ac.get("photo_url"),
            }
            extra = {k: v for k, v in extra.items() if v}
        else:
            extra = _localdb.lookup_hex(hex_code) or await _adsbdb_aircraft(hex_code)
            if _db and extra:
                _db.update_airframe(hex_code, **extra)

        # Route lookup (per-flight)
        if ac.get("callsign"):
            route = _checked_route(await _adsbdb_route(ac["callsign"]), ac.get("lat"), ac.get("lon"))
            if route:
                extra.update(route)

        # Classify + derive flight state + rarity + country of registration
        merged = {**ac, **extra}
        types = _classifier.classify(merged)
        ac["contrail_likely"] = contrail_likely(ac.get("altitude"))
        ac["phase"] = flight_phase(ac.get("altitude"), ac.get("vertical_rate"), ac.get("ground_speed"))
        ac["country"] = country_for_hex(hex_code)
        rarity = (db_ac.get("rarity") if db_ac and db_ac.get("rarity") not in (None, "Common") else None) \
            or rarity_for({**merged, "is_military": (db_ac or {}).get("is_military")}, _sky)

        dex_num = db_ac.get("dex_number") if db_ac else None
        det_count = db_ac.get("detection_count") if db_ac else 0

        enriched.append({
            **ac,
            **extra,
            "types": types,
            "rarity": rarity,
            "dex_number": dex_num,
            "detection_count": det_count,
            "shiny": hex_code in shinies,                 # a shiny catch (see Database.shiny_reason)…
            "shiny_reason": shinies.get(hex_code),        # …first_of_type | milestone | first_of_day
            # Inside the catch circle right now: which sighting this is and when it began, so a
            # screen can celebrate each catch exactly once ("first" = never caught before).
            "caught": ({"id": sightings_now[hex_code]["id"], "at": sightings_now[hex_code]["started_at"], "first": det_count == 1}
                       if hex_code in sightings_now and now - (sightings_now[hex_code]["ended_at"] or 0) <= 20 else None),
        })

    return enriched


@app.get("/api/vessels")
async def get_vessels(in_range_only: bool = True, radius_miles: float | None = None) -> List[Dict[str, Any]]:
    """Live marine traffic (SeaDex) — AIS vessels near home, nearest first."""
    if _ais is None:
        return []
    radius = radius_miles if radius_miles is not None else _config.marine.radius_miles
    if in_range_only:
        vessels = _ais.get_vessels_in_range(radius)
    else:
        vessels = list(_ais.get_all_vessels().values())
        vessels.sort(key=lambda v: v.get("distance_miles", 9999))

    # The vessels being logged right now (one query for the whole list): mmsi -> its sighting.
    now = time.time()
    try:
        open_now = _db.get_open_vessel_sightings(now - 120) if _db is not None else {}
    except Exception:
        open_now = {}

    out = []
    for v in vessels:
        # Ship type/length arrive in infrequent AIS static messages; if the live
        # feed doesn't have them yet, fall back to what we've already stored so
        # the list doesn't show a known Tug/Superyacht as "Other".
        st = v.get("ship_type")
        length = v.get("length")
        if st is None and _db is not None:
            stored = _db.get_vessel(v.get("mmsi"))
            if stored:
                st = stored.get("ship_type")
                length = length or stored.get("length")
        cat = ship_category(st, length)
        seen = open_now.get(str(v.get("mmsi")))
        out.append({
            **v,
            "category": cat,
            "icon": category_icon(cat),
            "rarity": vessel_rarity(st, length),
            "nav_status_text": nav_status_text(v.get("nav_status")),
            "anchored": is_anchored(v.get("nav_status"), v.get("speed")),
            "dex_number": seen.get("dex_number") if seen else None,
            # Being logged right now: which sighting this is, when it began, whether it is the
            # first ever, and how long the vessel had been away — so a screen can celebrate a
            # new ship once, and stay quiet for the ferry's tenth crossing of the day.
            "caught": _vessel_catch(seen, now),
        })
    return out


def _vessel_catch(seen: Optional[Dict[str, Any]], now: float) -> Optional[Dict[str, Any]]:
    """The ``caught`` mark for a vessel from its open sighting (see Database.get_open_vessel_sightings)."""
    if not seen or now - (seen.get("ended_at") or 0) > 30:
        return None
    before = seen.get("before")
    started = seen.get("started_at") or now
    return {
        "id": seen["id"],
        "at": started,
        "first": before is None,
        "away_days": round(max(0.0, started - before) / 86400.0, 1) if before else None,
    }


@app.get("/api/vessel-dex")
async def get_vessel_dex(sort: str = "detection_count", limit: int = 1000) -> List[Dict[str, Any]]:
    """The Fleetdex — all collected vessels."""
    if _db is None:
        return []
    order_map = {
        "detection_count": "detection_count DESC",
        "first_seen": "first_seen DESC",
        "dex_number": "dex_number ASC",
        "rarity": "rarity",
    }
    order = order_map.get(sort, "detection_count DESC")
    vessels = _db.list_vessels(order_by=order, limit=limit)
    for v in vessels:
        v["icon"] = category_icon(v.get("category") or "Other")
    return vessels


def _compute_vessel_badges(vessel: Dict[str, Any], sightings: List[Dict[str, Any]]) -> List[Dict[str, str]]:
    badges: List[Dict[str, str]] = []

    def add(label, color, title):
        badges.append({"label": label, "color": color, "title": title})

    count = vessel.get("detection_count") or 0
    if count >= 100:
        add("Harbor Regular", "#e64980", f"Seen {count} times")
    elif count >= 10:
        add("Frequent Visitor", "#FFD700", f"Seen {count} times")
    elif count >= 3:
        add("Regular", "#30A7D7", f"Seen {count} times")
    elif count <= 1:
        add("First Sighting", "#4ade80", "New to your Fleetdex")

    length = vessel.get("length")
    if length and length >= 200:
        add("Big Ship", "#7038F8", f"{int(length)} m length")

    if is_anchored(vessel.get("nav_status"), vessel.get("speed")):
        add("Anchored", "#78909c", "Currently at anchor / moored")

    cat = vessel.get("category")
    from vessels import CATEGORY_COLORS
    if cat and cat not in ("Other", "Pleasure"):
        add(cat, CATEGORY_COLORS.get(cat, "#888"), f"{cat} vessel")

    night = dawn = False
    for s in sightings:
        ts = s.get("started_at")
        if ts:
            try:
                h = datetime.fromtimestamp(float(ts)).hour
                if h >= 21 or h < 5:
                    night = True
                elif 5 <= h < 8:
                    dawn = True
            except (ValueError, OSError, TypeError):
                pass
    if night:
        add("Night Owl", "#5c6bc0", "Seen after dark")
    if dawn:
        add("Dawn Patrol", "#ffa94d", "Seen at dawn")
    return badges


@app.get("/api/vessel/{mmsi}")
async def get_vessel_detail(mmsi: str) -> Dict[str, Any]:
    """Full detail for one vessel (SeaDex card)."""
    if _db is None:
        return {"error": "Database not initialized"}
    mmsi = str(mmsi).strip()
    try:
        vessel = _db.get_vessel(mmsi)
        live = _ais.get_vessel(mmsi) if _ais else None
        if not vessel:
            if not live:
                return {"error": "Vessel not found"}
            vessel = {"mmsi": mmsi, "dex_number": None, "detection_count": 0, "rarity": "Common"}
        if live:
            for k in ("name", "callsign", "speed", "course", "heading", "destination",
                      "distance_miles", "bearing", "length", "lat", "lon", "imo"):
                if live.get(k) is not None:
                    vessel[k] = live[k]
            if live.get("country"):
                vessel["flag"] = live["country"]
            if live.get("ship_type") is not None:
                vessel["ship_type"] = live["ship_type"]
            vessel["nav_status_text"] = nav_status_text(live.get("nav_status"))

        vessel["category"] = ship_category(vessel.get("ship_type"), vessel.get("length"))
        vessel["icon"] = category_icon(vessel["category"])
        vessel["rarity"] = vessel_rarity(vessel.get("ship_type"), vessel.get("length"))
        vessel["flag_name"] = country_name(vessel.get("flag"))

        # Resolve a photo once (by IMO via Commons, else notable named vessels),
        # then cache the URL + credit on the row so we never look it up again.
        if not vessel.get("photo_url") and not vessel.get("photo_checked") \
                and (vessel.get("imo") or is_notable_for_photo(vessel.get("category"), vessel.get("length"))):
            url, credit = await _outside("wikimedia", _resolve_vessel_photo, vessel)
            try:
                _db.update_vessel(mmsi, photo_url=url or None, photo_credit=credit or None, photo_checked=1)
            except Exception:
                pass
            if url:
                vessel["photo_url"] = url
                vessel["photo_credit"] = credit

        # A Wikipedia blurb for named vessels that have a page ("might be cool").
        wiki = None
        name = (vessel.get("name") or "").strip()
        if name and _wikipedia is not None and vessel.get("category") in ("Superyacht", "Passenger", "HSC", "Government"):
            wiki = await _outside("wikimedia", _wikipedia.summary_for, name.title())

        sightings = _db.get_vessel_sightings(mmsi, 12)
        badges = _compute_vessel_badges(vessel, sightings)
        return {
            "vessel": vessel,
            "sightings": sightings,
            "badges": badges,
            "total_sightings": len(sightings),
            "type_fact": get_vessel_type_fact(vessel.get("category")),
            "wiki": wiki,
        }
    except Exception as e:
        logger.warning("vessel detail error for %s: %s", mmsi, e, exc_info=True)
        return {"error": "Failed to load vessel detail"}


@app.get("/api/sea-stats")
async def get_sea_stats() -> Dict[str, Any]:
    """SeaDex stats + graph data."""
    if _db is None:
        return {}
    stats = _db.get_vessel_stats()
    live = len(_ais.get_vessels_in_range(_config.marine.radius_miles)) if _ais else 0

    activity_by_type_day: Dict[str, List[int]] = {}
    try:
        for cat, dow in _db.get_vessel_category_dow():
            if dow is None or not (0 <= dow <= 6):
                continue
            activity_by_type_day.setdefault(cat or "Other", [0] * 7)[dow] += 1
    except Exception as e:
        logger.debug("sea activity-by-type-day failed: %s", e)

    # Convert nav-status codes to readable labels for the breakdown.
    nav_text: Dict[str, int] = {}
    for code, count in (stats.get("nav_status_distribution") or {}).items():
        nav_text[nav_status_text(code) or "Unknown"] = nav_text.get(nav_status_text(code) or "Unknown", 0) + count
    stats["nav_status_distribution"] = nav_text

    # Spell out flag-state names (e.g. MH -> Marshall Islands).
    for f in stats.get("top_flags", []):
        f["name"] = country_name(f.get("label")) or f.get("label")

    return {**stats, "live_vessels": live, "activity_by_type_day": activity_by_type_day}


@app.get("/api/day-summary")
async def get_day_summary() -> Dict[str, Any]:
    """Combined air + sea report for today (linked from the Live views)."""
    if _db is None:
        return {}
    try:
        data = _db.get_day_summary()
    except Exception as e:
        logger.warning("day summary failed: %s", e, exc_info=True)
        data = {"air": {}, "sea": {}}
    # Add live "in range right now" counts for both worlds.
    try:
        data.setdefault("air", {})["live_now"] = len(_visible_contacts())
    except Exception:
        pass
    try:
        sea_live = len(_ais.get_vessels_in_range(_config.marine.radius_miles)) if _ais else 0
        data.setdefault("sea", {})["live_now"] = sea_live
    except Exception:
        pass
    # Turn route airport codes into "City (CODE) → City (CODE)" labels.
    try:
        for r in data.get("air", {}).get("top_routes", []):
            r["label"] = f"{_airport_label(r.get('origin'))} → {_airport_label(r.get('dest'))}"
    except Exception as e:
        logger.debug("route city labels failed: %s", e)
    # Spell out vessel flag-state names (US -> United States).
    try:
        for f in data.get("sea", {}).get("top_flags", []):
            f["label"] = country_name(f.get("label")) or f.get("label")
    except Exception as e:
        logger.debug("flag names failed: %s", e)
    try:
        data["date"] = datetime.now().strftime("%A, %B %d, %Y")
    except Exception:
        data["date"] = ""
    return data


@app.get("/api/airframe/{hex_code}")
async def get_airframe_detail(hex_code: str) -> Dict[str, Any]:
    """Full detail for a single airframe (Dex page).

    Works for any currently-visible aircraft even if it hasn't been logged to
    the database yet (e.g. it's outside the detection radius): in that case we
    synthesize the record from the live receiver contact.
    """
    if _db is None:
        return {"error": "Database not initialized"}

    hex_code = hex_code.upper().strip()
    try:
        airframe = _db.get_airframe(hex_code)
        live = _receiver.get_contact(hex_code) if _receiver else None

        if not airframe:
            if not live:
                return {"error": "Airframe not found"}
            # Build a minimal record straight from the live contact.
            airframe = {
                "hex": hex_code,
                "dex_number": None,
                "detection_count": 0,
                "rarity": "Common",
                "evolution_tier": "Spotted",
            }

        # Overlay current live telemetry so the detail page shows real-time data.
        if live:
            for key in ("altitude", "ground_speed", "track", "vertical_rate",
                        "distance_miles", "callsign", "lat", "lon"):
                if live.get(key) is not None:
                    airframe[key] = live[key]

        history = _db.get_detections_for_airframe(hex_code, limit=500)

        # Enrich (if missing) — local DBs, then adsbdb, then paid AeroDataBox
        if not airframe.get("model"):
            extra = (_localdb.lookup_hex(hex_code)
                     or await _adsbdb_aircraft(hex_code)
                     or await _outside("planes", _aerodatabox.lookup_aircraft_info, hex_code))
            if extra:
                if _db.get_airframe(hex_code):
                    _db.update_airframe(hex_code, **extra)  # non-column keys are ignored
                airframe.update(extra)

        # Route lookup for the current flight (origin/dest/airline)
        route = {}
        if airframe.get("callsign"):
            # Judged from where the aircraft is now if it is in the air here, else from home
            # (every catch happens within a few miles of it).
            at_lat = airframe.get("lat") if airframe.get("lat") is not None else _config.location.lat
            at_lon = airframe.get("lon") if airframe.get("lon") is not None else _config.location.lon
            route = _checked_route(await _adsbdb_route(airframe["callsign"]), at_lat, at_lon)
            airframe.update({k: v for k, v in route.items() if v})

        # Country of registration (offline, from the ICAO hex)
        airframe["country"] = country_for_hex(hex_code)

        # Resolve the route airports to full name / city / country.
        for pre in ("origin", "dest"):
            code = airframe.get(f"{pre}_icao") or airframe.get(f"{pre}_iata")
            info = _airports.resolve(code) if code else None
            if info:
                if not airframe.get(f"{pre}_city"):
                    airframe[f"{pre}_city"] = info.get("city")
                airframe[f"{pre}_name"] = info.get("name")
                airframe[f"{pre}_country"] = info.get("country")
                airframe[f"{pre}_country_iso"] = info.get("country_iso")

        # Real photo of this airframe, if we don't have one: free Planespotters
        # first (with photographer credit), then paid AeroDataBox.
        if not airframe.get("photo_url"):
            reg = airframe.get("registration") or ""
            photo, credit = await _outside("planes", _resolve_aircraft_photo, hex_code, reg)
            if photo:
                airframe["photo_url"] = photo
                if credit:
                    airframe["photo_credit"] = credit
                if _db.get_airframe(hex_code):
                    _db.update_airframe(hex_code, photo_url=photo, photo_credit=credit or None)

        types = _classifier.classify(airframe, history)

        schedule = None
        if history and len(history) >= 3:
            schedule = _schedule.analyze(history)

        # Curated fact if we have one, else a blurb generated from the spec sheet.
        tc = airframe.get("type_code", "") or ""
        type_fact = get_type_fact(tc) or spec_summary(tc)

        # Sighting log with resolved city names for each leg.
        sightings = _db.get_sightings_for_airframe(hex_code, 12)
        for s in sightings:
            oi = _airports.resolve(s.get("origin_airport"))
            di = _airports.resolve(s.get("dest_airport"))
            # A stored route this aircraft could not have been flying past the house (a reused
            # flight number, see routes.py) is not shown or retold: the leg reads as unknown.
            if oi and di and _route_plausible((oi.get("lat"), oi.get("lon")) if oi.get("lat") is not None else None,
                                              (di.get("lat"), di.get("lon")) if di.get("lat") is not None else None,
                                              _config.location.lat, _config.location.lon) is False:
                s["origin_airport"] = s["dest_airport"] = None
                s["route_dropped"] = True
                continue
            if oi:
                s["origin_city"] = oi.get("city") or oi.get("name")
            if di:
                s["dest_city"] = di.get("city") or di.get("name")

        # Rarity, and why — by the family's own sky when there is enough history (classifier.SkyRarity).
        airframe["rarity"], airframe["rarity_reason"] = rarity_and_reason(airframe, _sky)
        airframe["shiny_catches"] = sum(1 for s in sightings if s.get("shiny"))

        # The AI card (ai.py): the kept one now; a new or fresher one is written in the background
        # and is there the next time this page is opened. Only for airframes in the Dex.
        ai_card = _ai.card_for(airframe)
        ai_writing = False
        if _ai.enabled and _db.get_airframe(hex_code) and _ai.stale(ai_card, airframe):
            frozen, legs, tag_names = dict(airframe), [dict(s) for s in sightings], [str(t.get("type")) for t in (types or []) if isinstance(t, dict) and t.get("type")]

            def _write_card(frozen=frozen, legs=legs, tag_names=tag_names):
                card = _ai.write_card(frozen, legs, _get_specs(frozen.get("type_code")), tag_names)
                if card:
                    kept = {}
                    try:
                        kept = json.loads((_db.get_airframe(hex_code) or {}).get("facts_json") or "{}")
                    except (TypeError, ValueError):
                        kept = {}
                    kept["card"] = card
                    _db.update_airframe(hex_code, facts_json=json.dumps(kept))

            # True for as long as it is being written — not only on the request that started it.
            ai_writing = _ai.write_in_background(hex_code, _write_card) or _ai.writing(hex_code)


        # Collectible badges + this airframe's own departure/arrival regulars.
        badges = _compute_badges(airframe, sightings, types)
        route_stats = _route_regulars(hex_code, 5)
        for grp in ("origins", "dests"):
            for r in route_stats.get(grp, []):
                info = _airports.resolve(r.get("code"))
                if info:
                    r["city"] = info.get("city")
                    r["name"] = info.get("name")

        count = airframe.get("detection_count", 0) or 0
        tier = airframe.get("evolution_tier") or "Spotted"
        for name, threshold in reversed(_config.game.evolution_tiers):
            if count >= threshold:
                tier = name
                break

        return {
            "airframe": airframe,
            "history": history[:50],  # Last 50 telemetry rows for the altitude graph
            "sightings": sightings,
            "badges": badges,
            "route_stats": route_stats,
            "types": types,
            "specs": get_specs(airframe.get("type_code")),
            "schedule": schedule,
            "type_fact": type_fact,
            "ai_card": ai_card,                 # written by the local model (ai.py); None until it has one
            "ai_writing": ai_writing,           # a card is being written now: ask again in a little while
            "evolution_tier": tier,
            "phase": flight_phase(airframe.get("altitude"), airframe.get("vertical_rate"), airframe.get("ground_speed")),
            "contrail_likely": contrail_likely(airframe.get("altitude")),
            "total_detections": len(history),
        }
    except Exception as e:
        logger.warning("airframe detail error for %s: %s", hex_code, e, exc_info=True)
        return {"error": "Failed to load aircraft detail"}


@app.get("/api/dex")
async def get_dex(
    sort: str = "detection_count",
    limit: int = 100,
) -> List[Dict[str, Any]]:
    """All collected airframes (the Planedex)."""
    if _db is None:
        return []

    order_map = {
        "detection_count": "detection_count DESC",
        "first_seen": "first_seen DESC",
        "dex_number": "dex_number ASC",
        "rarity": "rarity",
    }
    order = order_map.get(sort, "detection_count DESC")
    return _db.list_airframes(order_by=order, limit=limit)


@app.get("/api/stats")
async def get_stats() -> Dict[str, Any]:
    """Overall SkyDex statistics."""
    if _db is None:
        return {}

    stats = _db.get_stats()

    # Add live contact count
    live_count = len(_visible_contacts())

    # Top airframes
    top = _db.get_top_airframes(3)

    # Fleet breakdown by behavioral type (Rotor / Hauler / Hopper / ...), plus a
    # hex -> primary-type map we reuse for the per-day activity chart.
    type_breakdown: Dict[str, int] = {}
    hex_type: Dict[str, str] = {}
    try:
        for af in _db.list_airframes(order_by="detection_count DESC", limit=100000):
            classes = _classifier.classify(af)
            primary = classes[0]["type"] if classes else "Aircraft"
            type_breakdown[primary] = type_breakdown.get(primary, 0) + 1
            hex_type[(af.get("hex") or "").upper()] = primary
    except Exception as e:
        logger.debug("type breakdown failed: %s", e)

    # Resolve the route airports (top/rarest) to name/city/country.
    for key in ("top_origin", "top_dest", "bottom_origin", "bottom_dest"):
        if stats.get(key):
            _enrich_airport(stats[key])

    # Activity by fleet type by day-of-week (0=Sun..6=Sat): {type: [7 counts]}.
    activity_by_type_day: Dict[str, List[int]] = {}
    try:
        for hex_code, dow in _db.get_sightings_dow():
            if dow is None or not (0 <= dow <= 6):
                continue
            t = hex_type.get((hex_code or "").upper(), "Aircraft")
            activity_by_type_day.setdefault(t, [0] * 7)[dow] += 1
    except Exception as e:
        logger.debug("activity-by-type-day failed: %s", e)

    # Emergency squawk events (for the Graphs page).
    emergency_counts = _db.get_emergency_counts()
    emergencies = _db.get_emergencies(12)
    for e in emergencies:
        af = _db.get_airframe(e.get("hex"))
        if af:
            e["model"] = af.get("model") or af.get("registration")

    # Departure / arrival cities (airports aggregated to cities), top + rarest.
    dep_all = _agg_cities(_db.get_route_counts("origin", 1000))
    arr_all = _agg_cities(_db.get_route_counts("dest", 1000))
    dep_cities = sorted(dep_all, key=lambda x: x["count"], reverse=True)[:8]
    arr_cities = sorted(arr_all, key=lambda x: x["count"], reverse=True)[:8]
    dep_cities_rare = sorted(dep_all, key=lambda x: (x["count"], x["city"]))[:8]
    arr_cities_rare = sorted(arr_all, key=lambda x: (x["count"], x["city"]))[:8]

    return {
        **stats,
        "live_contacts": live_count,
        "top_airframes": top,
        "type_breakdown": type_breakdown,
        "activity_by_type_day": activity_by_type_day,
        "dep_cities": dep_cities,
        "arr_cities": arr_cities,
        "dep_cities_rare": dep_cities_rare,
        "arr_cities_rare": arr_cities_rare,
        "emergency_counts": emergency_counts,
        "emergencies": emergencies,
        "top_models": _db.get_model_counts(8),
        "top_operators": _db.get_operator_counts(8),
        "location": {
            "name": _config.location.name,
            "lat": _config.location.lat,
            "lon": _config.location.lon,
            "airport": _config.location.home_airport_name,
            "icao": _config.location.home_airport_icao,
        },
    }


@app.get("/api/weather")
async def get_weather() -> Optional[Dict[str, Any]]:
    """Current weather."""
    if _weather is None:
        return None
    return await _outside("weather", _weather.fetch)


def _cloud_pct_from(condition: Optional[str]) -> Optional[float]:
    """Rough cloud-cover % from an NWS/Open-Meteo condition string."""
    if not condition:
        return None
    c = condition.lower()
    if any(k in c for k in ("rain", "storm", "snow", "shower", "thunder")):
        return 95.0
    if "overcast" in c or "cloudy" in c:
        return 90.0 if "mostly" in c or "overcast" in c else 60.0
    if "partly" in c or "scattered" in c:
        return 40.0
    if "few" in c or "mainly clear" in c:
        return 20.0
    if "clear" in c or "sunny" in c or "fair" in c:
        return 10.0
    return None


@app.get("/api/weather-log")
async def get_weather_log() -> Dict[str, Any]:
    """StormDex — logged weather catches + 'on this day' from past years."""
    if _db is None:
        return {"events": [], "on_this_day": []}
    return {
        "events": _db.list_weather_events(80),
        "on_this_day": _db.weather_on_this_day(datetime.now().strftime("%m-%d")),
    }


@app.get("/api/atmo")
async def get_atmo() -> Dict[str, Any]:
    """AtmoDex — tonight's sky: moon, sun/twilight, planets, meteor showers,
    sky tips, viewing quality, plus weather/alerts/tide for convenience."""
    if _config is None or not _config.atmo.enabled:
        return {}
    lat, lon = _config.location.lat, _config.location.lon
    w = None
    try:
        w = await _outside("weather", _weather.fetch) if _weather else None
    except Exception as e:
        logger.debug("atmo weather failed: %s", e)
    rep = await _outside("sky", sky_report, lat, lon, _cloud_pct_from((w or {}).get("condition")))
    rep["weather"] = w
    try:
        rep["alerts"] = await _outside("weather", _weather.fetch_alerts, _config.marine.nws_marine_zone) if _weather else []
    except Exception:
        rep["alerts"] = []
    try:
        rep["tide"] = await _outside("tide", _tide.fetch)
    except Exception:
        rep["tide"] = None
    return rep


@app.get("/api/atmo/apod")
async def get_apod() -> Optional[Dict[str, Any]]:
    """NASA Astronomy Picture of the Day (cached)."""
    if _apod is None:
        return None
    return await _outside("nasa", _apod.fetch)


@app.get("/api/atmo/passes")
async def get_iss_passes() -> Dict[str, Any]:
    """Upcoming ISS passes overhead (cached)."""
    if _sat is None or _config is None:
        return {}
    return await _outside("satellites", _sat.fetch, _config.atmo.iss_norad_id) or {}


@app.get("/api/atmo/launches")
async def get_launches() -> List[Dict[str, Any]]:
    """Upcoming rocket launches (Wallops ones may be visible from CT)."""
    if _launch is None:
        return []
    return await _outside("launches", _launch.fetch)


@app.get("/api/atmo/satellite/{norad}")
async def get_satellite_detail(norad: int) -> Dict[str, Any]:
    """Full detail for one satellite (catalog metadata + live passes + a fact)."""
    meta = get_satellite(norad)
    if not meta:
        return {"error": "Satellite not found"}
    passes, position = [], None
    if _sat is not None:
        try:
            p = await _outside("satellites", _sat.fetch, norad)
            passes = (p or {}).get("passes") or []
            for pp in passes:                       # build a history as we predict
                try:
                    _db.log_satellite_pass(norad, pp["start"], pp.get("peak"),
                                           pp.get("end"), pp.get("max_elevation"))
                except Exception:
                    pass
        except Exception as e:
            logger.debug("sat detail passes %s failed: %s", norad, e)
        try:
            position = await _outside("satellites", _sat.position, norad)
        except Exception as e:
            logger.debug("sat detail position %s failed: %s", norad, e)
    near = []
    if _nearmiss is not None:
        try:
            near = await _outside("near misses", _nearmiss.fetch, norad)
        except Exception as e:
            logger.debug("sat detail near-miss %s failed: %s", norad, e)
    history, total_logged = [], 0
    if _db is not None:
        try:
            history = _db.get_satellite_passes(norad, 10)
            total_logged = _db.get_satellite_pass_count(norad)
        except Exception as e:
            logger.debug("sat pass history %s failed: %s", norad, e)
    return {"satellite": {"norad": int(norad), **meta}, "passes": passes,
            "position": position, "near_misses": near,
            "history": history, "total_logged": total_logged,
            "fact": get_atmo_fact("satellites")}


@app.get("/api/atmo/asteroids")
async def get_asteroids() -> List[Dict[str, Any]]:
    """Near-Earth asteroids this week (NASA NeoWs)."""
    if _asteroid is None:
        return []
    try:
        return await _outside("nasa", _asteroid.fetch)      # the same NASA service and key as the picture of the day: one line
    except Exception as e:
        logger.debug("asteroids endpoint error: %s", e)
        return []


@app.get("/api/atmo/satellites")
async def get_satellites() -> Dict[str, Any]:
    """Notable satellites (owner / purpose) + live passes for the bright ones."""
    if _config is None or not _config.atmo.enabled:
        return {}
    cat = catalog_list()
    passes: Dict[str, Any] = {}
    if _sat is not None:
        for norad in _config.atmo.tracked_satellites:
            try:
                p = await _outside("satellites", _sat.fetch, norad)
                pl = (p or {}).get("passes") or []
                if pl:
                    passes[str(norad)] = pl
                    for pp in pl:
                        try:
                            _db.log_satellite_pass(norad, pp["start"], pp.get("peak"),
                                                   pp.get("end"), pp.get("max_elevation"))
                        except Exception:
                            pass
            except Exception as e:
                logger.debug("sat passes %s failed: %s", norad, e)
    return {"catalog": cat, "passes": passes}


@app.get("/api/forecast")
def get_forecast() -> Dict[str, Any]:
    """Forecast view bundle: NWS periods + today's all-time record high/low
    (Open-Meteo archive, one-time build) + the most serious weather anywhere in
    the country. Sync def — the first-ever climate build takes a few seconds
    and runs in the threadpool."""
    if _weather is None:
        return {"periods": [], "climate": None, "national": []}
    out: Dict[str, Any] = {"periods": [], "climate": None, "national": []}
    try:
        out["periods"] = _weather.fetch_forecast()
    except Exception as e:
        logger.debug("forecast endpoint error: %s", e)
    try:
        out["climate"] = _weather.fetch_climate_record()
    except Exception as e:
        logger.debug("climate record error: %s", e)
    try:
        out["national"] = _weather.fetch_national_extremes()
    except Exception as e:
        logger.debug("national extremes error: %s", e)
    try:
        out["alerts"] = _weather.fetch_alerts(_config.marine.nws_marine_zone) if _config else []
    except Exception:
        out["alerts"] = []
    try:
        out["hourly"] = _weather.fetch_hourly()
    except Exception as e:
        logger.debug("hourly endpoint error: %s", e)
        out["hourly"] = []
    if _config is not None:
        out["home"] = {"lat": _config.location.lat, "lon": _config.location.lon}
    return out


@app.get("/api/alerts")
async def get_alerts() -> List[Dict[str, Any]]:
    """Active NWS weather + marine advisories/warnings for the heading."""
    if _weather is None:
        return []
    zone = _config.marine.nws_marine_zone if _config else ""
    try:
        return await _outside("weather", _weather.fetch_alerts, zone)
    except Exception as e:
        logger.debug("alerts endpoint error: %s", e)
        return []


@app.get("/api/tide")
async def get_tide() -> Optional[Dict[str, Any]]:
    """Current tide data from NOAA for Long Island Sound — or, when NOAA cannot be
    reached and an Aegis home server is linked (aegis.py), Aegis's own prediction."""
    found = None
    try:
        # NOAA can take ten seconds and more to answer, or to say nothing: asked off the loop
        # (see _outside), so that every other screen and request is not kept waiting meanwhile
        found = await _outside("tide", _tide.fetch)
    except Exception as e:
        logger.debug("Tide endpoint error: %s", e)
    if not found and _aegis.enabled:
        found = await _outside("aegis", _aegis.tide, _tide.STATIONS.get(_tide.station_id, {}).get("name", "Bridgeport").split(",")[0])
    return found


@app.get("/aegis-drawer.js")
async def aegis_drawer_loader():
    """A one-line loader for the household app drawer (links to Aegis and the other apps in the
    house). It is served by the Aegis home server; with no SKYDEX_AEGIS_URL this is an empty script."""
    from fastapi.responses import Response
    base = _aegis.url
    # No floating button (it sat on top of the Stats button): the header's own apps button opens
    # the list, which drops down under the header. The button is revealed once the drawer has loaded.
    # A tablet on the wall shows this app only: there the list of other apps is never fetched.
    body = ("(function(){if(document.documentElement.classList.contains('wall'))return;"
            "var s=document.createElement('script');s.src=%s;s.defer=true;"
            "s.dataset.button='none';s.dataset.corner='top-right';s.dataset.offset='56';"
            "s.onload=function(){var b=document.getElementById('apps-btn');if(b&&window.AegisDrawer)b.hidden=false;};"
            "document.head.appendChild(s);})();"
            % json.dumps(base + "/static/drawer.js")) if base else "/* no Aegis home server linked */"
    return Response(body, media_type="application/javascript", headers={"Cache-Control": "max-age=300"})


@app.get("/api/fishing")
async def get_fishing(activity: str = "saltwater", days: int = 2) -> Dict[str, Any]:
    """Best fishing (saltwater | freshwater) and hunting times from the linked Aegis home
    server: each day's 0-100 rating and its best stretches with the reasons (tide, dawn and
    dusk, moon, pressure, wind). ``{"linked": false}`` when no Aegis is set up."""
    if activity not in ("saltwater", "freshwater", "hunting") or not _aegis.enabled:
        return {"linked": _aegis.enabled, "days": []}
    home = f"{_config.location.lat}, {_config.location.lon}"
    found = await asyncio.to_thread(_aegis.outdoor_times, activity, home, max(1, min(int(days), 7)))
    return {"linked": True, **found} if found else {"linked": True, "days": [], "unreachable": True}


_STARTED_AT = time.time()


def _code_version() -> Dict[str, Any]:
    """Newest source-file mtime — proves which code build is actually running.
    The deploy script compares this against the files it just transferred."""
    newest, newest_file = 0.0, ""
    for pattern in ("*.py", "static/js/*.js", "static/css/*.css", "templates/*.html"):
        for p in BASE_DIR.glob(pattern):
            try:
                m = p.stat().st_mtime
                if m > newest:
                    newest, newest_file = m, str(p.relative_to(BASE_DIR))
            except OSError:
                pass
    return {"code_mtime": int(newest), "newest_file": newest_file,
            "code_mtime_str": datetime.fromtimestamp(newest).strftime("%Y-%m-%d %H:%M:%S") if newest else ""}


@app.get("/api/health")
async def get_health() -> Dict[str, Any]:
    """Diagnostic health check — shows receiver status, source stats, etc."""
    result: Dict[str, Any] = {
        "status": "ok",
        "time": datetime.now().isoformat(),
        "database": _db is not None,
        "receiver": None,
        "location": {
            "name": _config.location.name,
            "lat": _config.location.lat,
            "lon": _config.location.lon,
        },
        "uptime_seconds": int(time.time() - _STARTED_AT),
        "started_at": datetime.fromtimestamp(_STARTED_AT).strftime("%Y-%m-%d %H:%M:%S"),
        "version": _code_version(),
        "db_size_bytes": _db.get_db_size_bytes() if _db else 0,
    }

    if _receiver:
        try:
            result["receiver"] = _receiver.get_health()
        except Exception as e:
            result["receiver"] = {"error": str(e)}
    else:
        result["receiver"] = {"error": "Receiver not initialized"}

    if _ais:
        try:
            result["marine"] = _ais.get_health()
        except Exception as e:
            result["marine"] = {"error": str(e)}

    if _db:
        try:
            stats = _db.get_stats()
            result["database_stats"] = {
                "total_aircraft": stats.get("total_aircraft", 0),
                "total_detections": stats.get("total_detections", 0),
            }
        except Exception as e:
            result["database_stats"] = {"error": str(e)}

    return result


@app.get("/api/marine")
async def get_marine() -> Optional[Dict[str, Any]]:
    """Marine conditions from Stormglass.io — water temp, wave height, sea state.
    30-minute cache (10 free calls/day budget)."""
    if _stormglass is None:
        return None
    return await _outside("marine", _stormglass.fetch)


def _find_aircraft_photo(hex_code: str) -> Optional[tuple]:
    """(content_type, bytes) of an aircraft's photo: kept on disk, else fetched from the address
    on file, else looked up afresh (Planespotters, JetPhotos, AeroDataBox). None = no photo."""
    af = _db.get_airframe(hex_code) if _db else None
    reg = (af.get("registration") if af else "") or ""
    url = _moved(af.get("photo_url") if af else None)
    if not url and not _disk_get("aircraft", hex_code):
        url, credit = _resolve_aircraft_photo(hex_code, reg)
        if url and af:
            _db.update_airframe(hex_code, photo_url=url, photo_credit=credit or None)

    result = _cached_image("aircraft", hex_code, url)
    if not result and url and _fetch_refused.get(url) in (403, 404, 410):
        # The address on file no longer has the picture (not: we are offline). Look the aircraft
        # up again and keep whatever answers.
        fresh, credit = _resolve_aircraft_photo(hex_code, reg)
        if fresh and _moved(fresh) != url:
            result = _cached_image("aircraft", hex_code, fresh)
            if result and af:
                _db.update_airframe(hex_code, photo_url=fresh, photo_credit=credit or None)
    return result


@app.get("/api/photo/{hex_code}")
def get_photo(hex_code: str, w: int = 0):
    """Image proxy: returns the aircraft's photo bytes through localhost.

    Resolves the photo URL (stored, else Planespotters, else AeroDataBox) and
    streams the image itself, so it works even if the kiosk browser can't reach
    external image hosts. 404 -> the front-end falls back to the SVG icon.
    Defined as a sync def so FastAPI runs the blocking fetch in a threadpool.

    ``?w=240`` (or 480, 960) asks for a copy no wider than that: a card in a list gets
    10 KB instead of the 840 KB photo. Made once, kept on disk beside the photo.
    """
    hex_code = hex_code.upper().strip()
    width = _thumb_width(w)
    if width:
        small = _disk_get(f"aircraft-w{width}", hex_code)      # where almost every request ends
        if small:
            return _image_response(small)

    result = _photo_cache.get(hex_code, "MISS")
    if result == "MISS":
        result = _find_aircraft_photo(hex_code)
        if len(_photo_cache) > 800:
            _photo_cache.clear()
        if not result or not width:        # asked for a small copy: the photo stays on disk, not in memory
            _photo_cache[hex_code] = result
    if not result:
        return Response(status_code=404)
    if width:
        result = _thumb("aircraft", hex_code, width, result) or result
    return _image_response(result)


@app.get("/api/model-photo/{type_code}")
def get_model_photo(type_code: str):
    """Generic photo of an aircraft *type* (a representative airframe of that
    model we already have a photo for) — used as the fallback when we have no
    photo of the specific tail. 404 -> caller falls back to icon."""
    tc = type_code.upper().strip()
    cached = _model_photo_cache.get(tc, "MISS")
    if cached != "MISS":
        if not cached:
            return Response(status_code=404)
        ct, data = cached
        return Response(content=data, media_type=ct, headers={"Cache-Control": "public, max-age=604800"})

    url = None
    if not _disk_get("model", tc):
        url = _db.get_photo_for_type(tc) if _db else None
        if not url:
            # Nothing in the collection yet — try a generic Wikipedia model photo.
            specs = get_specs(tc)
            if specs and specs.get("name"):
                url = _wikipedia.image_for(specs["name"])

    result = _cached_image("model", tc, url)
    if len(_model_photo_cache) > 600:
        _model_photo_cache.clear()
    _model_photo_cache[tc] = result
    if not result:
        return Response(status_code=404)
    ct, data = result
    return Response(content=data, media_type=ct, headers={"Cache-Control": "public, max-age=604800"})


@app.get("/api/photo-vessel/{mmsi}")
def get_vessel_photo(mmsi: str, w: int = 0):
    """Image proxy for a vessel's stored (Wikipedia) photo. 404 -> icon fallback.
    The URL is resolved + stored when the vessel detail is first opened.
    ``?w=240`` (480, 960) asks for a kept small copy, as for aircraft."""
    mmsi = str(mmsi).strip()
    width = _thumb_width(w)
    if width:
        small = _disk_get(f"vessel-w{width}", mmsi)
        if small:
            return _image_response(small)

    result = _vessel_photo_cache.get(mmsi, "MISS")
    if result == "MISS":
        vessel = _db.get_vessel(mmsi) if _db else None
        url = vessel.get("photo_url") if vessel else None
        result = _cached_image("vessel", mmsi, url)
        if len(_vessel_photo_cache) > 600:
            _vessel_photo_cache.clear()
        if not result or not width:
            _vessel_photo_cache[mmsi] = result
    if not result:
        return Response(status_code=404)
    if width:
        result = _thumb("vessel", mmsi, width, result) or result
    return _image_response(result)


@app.get("/api/aircraft-photo/{hex_code}")
async def get_aircraft_photo(hex_code: str) -> Dict[str, Any]:
    """Aircraft photo URL from Aerodatabox."""
    url = await _outside("planes", _aerodatabox.lookup_aircraft_photo, hex_code)
    return {"hex": hex_code.upper(), "photo_url": url}


@app.get("/api/aircraft-info/{hex_code}")
async def get_aircraft_info(hex_code: str) -> Dict[str, Any]:
    """Aircraft registration, type, operator from Aerodatabox."""
    return await _outside("planes", _aerodatabox.lookup_aircraft_info, hex_code)


@app.get("/api/acars/plane/{hex_code}")
async def get_acars_for_plane(hex_code: str, reg: str = "", flight: str = "",
                              n: int = 40) -> Dict[str, Any]:
    """Datalink (ACARS/VDL-2) messages for one airframe, oldest first — the
    Dex detail page renders these as a plane <-> ground chat thread. Matching
    uses the ICAO hex (VDL-2 frames carry it) plus the registration and flight
    the frontend already knows."""
    if _acars is None:
        return {"enabled": False, "messages": []}
    msgs = _acars.for_aircraft(hex_code=hex_code, reg=reg, flight=flight,
                               n=max(1, min(int(n), 200)))
    return {"enabled": True, "messages": msgs, "stats": _acars.stats}


@app.get("/api/acars/live")
async def get_acars_live(since: float = 0.0, n: int = 12) -> Dict[str, Any]:
    """Fresh datalink messages matched to planes currently in range — the map
    pops these up as transient word bubbles next to the plane markers. Pass the
    `now` from the previous call as `since` to get only what's new."""
    now = time.time()
    if _acars is None or _receiver is None:
        return {"enabled": False, "bubbles": [], "now": now}
    cutoff = since if since > 0 else now - 30
    msgs = [m for m in _acars.recent(60) if m["ts"] > cutoff]
    if not msgs:
        return {"enabled": True, "bubbles": [], "now": now}

    def reg_of(hx: str) -> str:
        # Registration for a live hex, via the Dex DB (tiny cache: regs don't change).
        if hx not in _acars_reg_cache:
            if len(_acars_reg_cache) > 500:
                _acars_reg_cache.clear()
            af = _db.get_airframe(hx) if _db else None
            _acars_reg_cache[hx] = (af or {}).get("registration") or ""
        return _acars_reg_cache[hx]

    bubbles = acars_match(msgs, _receiver.get_all_contacts() or {}, reg_of,
                          limit=max(1, min(int(n), 30)))
    return {"enabled": True, "bubbles": bubbles, "now": now}


@app.get("/api/acars/recent")
async def get_acars_recent(n: int = 30) -> Dict[str, Any]:
    """The latest datalink messages from ANY aircraft, newest first."""
    if _acars is None:
        return {"enabled": False, "messages": []}
    return {"enabled": True, "stats": _acars.stats,
            "messages": _acars.recent(max(1, min(int(n), 200)))}


@app.get("/api/api-balance")
async def get_api_balance() -> Dict[str, Any]:
    """Check remaining RapidAPI quota for Aerodatabox."""
    balance = await _outside("planes", _aerodatabox.get_api_balance)
    return balance or {"error": "Unable to fetch balance"}


@app.get("/api/badges")
async def get_badges() -> List[Dict[str, Any]]:
    """Earned badges."""
    if _db is None:
        return []
    return _db.list_badges()


@app.get("/api/facts")
async def get_facts(n: int = 3, domain: str = "air") -> List[str]:
    """Random facts for the ticker / empty state. domain='sea' returns SeaDex lore."""
    if domain == "sea":
        return get_sea_facts_for_empty_state(n)
    if domain == "atmo":
        return get_atmo_facts_for_empty_state(n)
    if domain == "land":
        return get_land_facts_for_empty_state(n)
    if domain == "ether":
        return get_ether_facts_for_empty_state(n)
    return get_facts_for_empty_state(n)


# ===========================================================================
# EtherDex — the invisible radio neighborhood
# ===========================================================================

@app.get("/api/ether")
async def get_ether() -> Dict[str, Any]:
    """Recently heard RF/Bluetooth devices + listener status. Residents (the
    Shield, the soundbar — things that live here) are flagged so the Airwaves
    view can fold them away instead of re-announcing the furniture."""
    if _ether is None:
        return {"live": [], "status": {"rtl_running": False}, "collection_count": 0}
    live = _ether.recent(20)
    try:
        residents = {d["device_key"] for d in _db.list_ether(500) if d.get("resident")}
        for v in live:
            v["resident"] = v["key"] in residents
    except Exception:
        pass
    return {"live": live, "status": _ether.status(),
            "collection_count": _db.get_ether_count() if _db else 0}


@app.get("/api/ether/collection")
async def get_ether_collection() -> List[Dict[str, Any]]:
    """The Etherdex — every device ever heard (90-day retention)."""
    if _db is None:
        return []
    return _db.list_ether()


_hamdb = None
_radio_fb = None


@app.get("/api/ham/{callsign}")
def api_ham(callsign: str) -> Dict[str, Any]:
    """HAM it Up — callsign lookup via hamdb.org (cached per call)."""
    global _hamdb
    if _hamdb is None:
        from ether import HamdbClient
        _hamdb = HamdbClient(os.environ.get("SKYDEX_RAPIDAPI_KEY", ""),
                             _config.location.lat, _config.location.lon)
    return _hamdb.lookup(callsign)


@app.post("/api/ether/retune")
async def api_ether_retune(request: Request) -> Dict[str, Any]:
    """Band chips on the Airwaves view: swap rtl_433 frequencies live."""
    data = await request.json()
    freqs = str(data.get("freqs") or "433.92M")
    settings.set_many({"ether_freqs": freqs})
    if _ether is not None:
        return {"freqs": _ether.retune(freqs)}
    return {"freqs": freqs.split(","), "note": "ether disabled"}


@app.post("/api/ether/listen")
async def api_ether_listen(request: Request) -> Dict[str, Any]:
    """Live tuner: demodulate a voice frequency to the Pi's speakers.
    Presets only — no arbitrary frequencies from the browser."""
    data = await request.json()
    if _ether is None:
        return {"error": "ether disabled"}
    return _ether.listen_live(str(data.get("preset") or ""))


@app.post("/api/ether/listen/stop")
async def api_ether_listen_stop() -> Dict[str, Any]:
    if _ether is None:
        return {"listening": None}
    return _ether.listen_stop()


# ============================================================================
# Trainer cards + games arcade
# ============================================================================
# The players. Set SKYDEX_FAMILY="Name,Name,…" in .env (never committed); the screens ask
# /api/family, so the names live in one place instead of in this file and in the JavaScript.
FAMILY = [n.strip() for n in os.environ.get("SKYDEX_FAMILY", "").split(",") if n.strip()] \
    or ["Dad", "Mom", "Kid 1", "Kid 2", "Kid 3", "Guest"]

# Every game scores from 0 to 100 (see the endGame() calls in static/js/games.js).
GAMES = {"plane", "flags", "match", "what", "ispy", "tune", "lang", "years", "morse", "clouds", "storm", "mapm", "post", "quiz",
         "sounds", "letters", "count", "trace", "words", "math", "next", "science",
         "race", "dots", "paint", "bug", "cryptid", "bridge", "namethat", "circuit", "tunes",
         "colorlab", "mutants", "fieldguide", "calm",
         "ttt", "four", "boxes", "checkers", "reversi"}


@app.get("/api/family")
def api_family() -> Dict[str, Any]:
    return {"family": FAMILY}


@app.get("/api/profiles")
def api_profiles() -> Dict[str, Any]:
    """The players' cards: avatar, trophies, age and the level each plays every subject at."""
    return {"profiles": [quizdex.with_levels(p) for p in _db.get_profiles(FAMILY)],
            "subjects": list(quizdex.SUBJECTS),
            "level_range": [quizdex.LEVEL_MIN, quizdex.LEVEL_MAX],
            "default_level": quizdex.DEFAULT_LEVEL,
            "boost_range": [quizdex.BOOST_MIN, quizdex.BOOST_MAX],
            "colors": list(quizdex.COLORS)}


@app.post("/api/profile/color")
async def api_profile_color(request: Request) -> Dict[str, Any]:
    """A player picks the colour they are in the games (or, with none, goes back to the one they had)."""
    d = await request.json()
    name = str(d.get("name") or "")
    usable, color = quizdex.clean_color(d.get("color"))
    if name not in FAMILY or not usable:
        return {"error": "bad request"}
    _db.set_color(name, color)
    return {"ok": True, "color": color}


@app.post("/api/profile/age")
async def api_profile_age(request: Request) -> Dict[str, Any]:
    """A player says how old they are (or, with no age, asks for it to be forgotten)."""
    d = await request.json()
    name = str(d.get("name") or "")
    usable, age = quizdex.clean_age(d.get("age"))
    if name not in FAMILY or not usable:
        return {"error": "bad request"}
    _db.set_age(name, age)
    return {"ok": True, "age": age}


@app.post("/api/profile/boost")
async def api_profile_boost(request: Request) -> Dict[str, Any]:
    """A player makes one subject, or one game, harder or easier than their age (0 = back)."""
    d = await request.json()
    name = str(d.get("name") or "")
    key = quizdex.boost_key(d.get("subject"), d.get("game"), GAMES)
    boost = quizdex.clean_boost(d.get("boost"))
    if name not in FAMILY or key is None or boost is None:
        return {"error": "bad request"}
    return {"ok": True, "boosts": _db.set_boost(name, key, boost)}


@app.post("/api/skill")
async def api_skill(request: Request) -> Dict[str, Any]:
    """What a player just got right and wrong, one thing at a time (a letter, a sum)."""
    d = await request.json()
    name, skill = str(d.get("name") or ""), str(d.get("skill") or "")
    marks = quizdex.clean_marks(d.get("marks"))
    if name not in FAMILY or skill not in quizdex.SKILLS or not marks:
        return {"error": "bad request"}
    _db.mark_skills(name, skill, marks)
    return {"ok": True, "kept": len(marks)}


@app.get("/api/skills")
def api_skills(name: str = "") -> Dict[str, Any]:
    """Everything one player has practised, for their progress page."""
    if name not in FAMILY:
        return {"error": "unknown name"}
    return {"name": name, "skills": _db.get_skills(name)}


@app.post("/api/profile/avatar")
async def api_profile_avatar(request: Request) -> Dict[str, Any]:
    d = await request.json()
    name = str(d.get("name") or "")
    if name not in FAMILY:
        return {"error": "unknown name"}
    _db.set_avatar(name, str(d.get("avatar") or "")[:24])
    return {"ok": True}


@app.post("/api/game/score")
async def api_game_score(request: Request) -> Dict[str, Any]:
    d = await request.json()
    name = str(d.get("name") or "")
    game = str(d.get("game") or "")[:20]
    try:
        score = float(d.get("score"))
    except (TypeError, ValueError):
        return {"error": "bad score"}
    if name not in FAMILY or game not in GAMES:
        return {"error": "bad request"}
    if not (0.0 <= score <= 100.0):                      # also turns away NaN and infinity
        return {"error": "bad score"}
    try:
        _badges_before(name)                             # what was done before badges were kept is not news
    except Exception as e:                               # (a score is never lost over a badge)
        logger.warning("badges before a score: %s", type(e).__name__)
    best = _db.log_game_score(name, game, score)
    try:
        earned = _badges_new(name)                       # what this game earned: the end of the game says so
    except Exception as e:
        logger.warning("badges after a score: %s", type(e).__name__)
        earned = []
    return {"ok": True, "personal_best": best, "badges": earned}


# ---- QuizDex badges (badges.py), and the ticker under the games ------------------------------------
import badges as badges_module  # noqa: E402

TICKER_DAYS = 7                 # how long a new best or a new badge is news on the ticker


def _badge_stats(name: str) -> Dict[str, int]:
    plays, kept = _db.game_badge_rows(name)
    return badges_module.count(plays, kept)


def _badges_before(name: str) -> Dict[str, Dict[str, Any]]:
    """The first time a player's badges are looked at, what they had done already is stamped
    quietly: it is not news (no game end says it, the ticker does not list it). Returns what is stamped."""
    earned = _db.game_badges_earned(name)
    if "_before" not in earned:
        _db.stamp_game_badges(name, badges_module.unlocked(_badge_stats(name)) + ["_before"], quiet=True)
        earned = _db.game_badges_earned(name)
    return earned


def _badges_new(name: str) -> List[Dict[str, Any]]:
    """The badges a player has earned since their badges were last stamped: stamped now, and
    handed back to be shown and said."""
    earned = _db.game_badges_earned(name)
    new = _db.stamp_game_badges(name, [b for b in badges_module.unlocked(_badge_stats(name)) if b not in earned])
    return [one for one in (badges_module.one(b) for b in new) if one]


@app.get("/api/game/badges")
def api_game_badges(name: str = "") -> Dict[str, Any]:
    """One player's badges: every badge, earned or how far along, in the order they are shown."""
    if name not in FAMILY:
        return {"error": "unknown name"}
    # (a badge stamped quietly has no day it was earned on: it was earned some time before)
    earned = {k: (None if v["quiet"] else v["at"]) for k, v in _badges_before(name).items() if not k.startswith("_")}
    shown = badges_module.compute(_badge_stats(name), earned)
    return {"name": name, "badges": shown, "earned": sum(1 for b in shown if b["earned"]), "total": len(shown),
            "groups": [list(g) for g in badges_module.GROUPS]}


@app.get("/api/game/top")
def api_game_top() -> Dict[str, Any]:
    """What the ticker under the games says: the household's best in each game and who holds it,
    and this week's news: personal bests beaten, badges earned."""
    since = time.time() - TICKER_DAYS * 86400
    news = []
    for row in _db.recent_game_badges(FAMILY, since):
        one = badges_module.one(row["id"])
        if one:
            news.append(dict(one, name=row["name"], at=row["at"]))
    return {"best": _db.game_best_holders(FAMILY), "bests": _db.game_new_bests(FAMILY, since), "badges": news}


# ---- Bridge Builder's hall of fame ---------------------------------------------------------------
# The page works out what a bridge is worth (static/js/bridgephys.js: worth()); this keeps each
# player's best bridge at each place and hands back the best of everybody. It is a household's
# own board, so what the page says is believed; it is only kept within what a bridge can be.

def _bridge_design(raw: Any) -> Optional[str]:
    """A bridge as the page sends it, made plain: joints and pieces and nothing else. None if it is not one."""
    if not isinstance(raw, dict):
        return None
    joints, pieces = raw.get("joints"), raw.get("pieces")
    if not isinstance(joints, list) or not isinstance(pieces, list) or not (2 <= len(joints) <= 600) or not (1 <= len(pieces) <= 900):
        return None
    plain_joints: List[Dict[str, Any]] = []
    for j in joints:
        if not isinstance(j, dict):
            return None
        try:
            x, y = float(j.get("x")), float(j.get("y"))
            tall = float(j.get("pillar") or 0)
        except (TypeError, ValueError):
            return None
        if not (-50 <= x <= 700 and -50 <= y <= 500 and 0 <= tall <= 500):
            return None
        one: Dict[str, Any] = {"x": round(x, 1), "y": round(y, 1), "fixed": bool(j.get("fixed"))}
        if tall:
            one["pillar"] = round(tall, 1)
        plain_joints.append(one)
    plain_pieces: List[Dict[str, Any]] = []
    for p in pieces:
        if not isinstance(p, dict) or p.get("kind") not in ("road", "wood", "steel", "rope"):
            return None
        a, b = p.get("a"), p.get("b")
        if not (isinstance(a, int) and isinstance(b, int)) or isinstance(a, bool) or isinstance(b, bool):
            return None
        if not (0 <= a < len(plain_joints) and 0 <= b < len(plain_joints)) or a == b:
            return None
        plain_pieces.append({"a": a, "b": b, "kind": p["kind"]})
    return json.dumps({"joints": plain_joints, "pieces": plain_pieces}, separators=(",", ":"))


@app.post("/api/bridge/fame")
async def api_bridge_fame_put(request: Request) -> Dict[str, Any]:
    d = await request.json()
    name, site = str(d.get("name") or ""), str(d.get("site") or "")
    design = _bridge_design(d.get("design"))
    try:
        score, loads = int(d.get("score")), int(d.get("loads"))
        cost, worst = float(d.get("cost")), float(d.get("worst"))
    except (TypeError, ValueError):
        return {"error": "bad request"}
    if name not in FAMILY or not (2 <= len(site) <= 12 and site.isalpha() and site.islower()) or design is None:
        return {"error": "bad request"}
    if not (0 <= score <= 2000 and 0 <= loads <= 5 and 0 <= cost <= 5000 and 0 <= worst <= 10):   # also turns away NaN
        return {"error": "bad request"}
    said = _db.bridge_fame_put(name, site, score, loads, round(cost, 1), round(worst, 3), design.count('"kind"'), design)
    return {"ok": True, **said}


@app.get("/api/bridge/fame")
def api_bridge_fame() -> Dict[str, Any]:
    return {"fame": _db.bridge_fame_top()}


@app.get("/api/bridge/fame/bridge")
def api_bridge_fame_bridge(name: str = "", site: str = "") -> Dict[str, Any]:
    design = _db.bridge_fame_design(name, site) if name in FAMILY else None
    return {"design": json.loads(design)} if design else {"error": "no such bridge"}


@app.get("/api/game/plane")
def api_game_plane() -> Dict[str, Any]:
    """Who's That Plane — drawn from the family's OWN photographed catches."""
    q = _db.get_plane_question()
    return q or {"error": "no photographed catches yet — the dex needs to grow first"}


_windycams = None
_windypoint = None

# Guess the Language: espeak-ng voices we allow the browser to request.
# ("en" is the stand-in for a screen that has no voice of its own to read a game's words.)
_TTS_VOICES = {"es", "fr", "de", "it", "pt", "ja", "ru", "hi", "sv", "tr", "sw", "nl", "en"}


@app.get("/api/tts")
def api_tts(voice: str = "", text: str = "") -> Any:
    from fastapi.responses import Response
    if voice not in _TTS_VOICES or not text or len(text) > 160:
        return Response(status_code=400)
    from voice import espeak_wav
    wav = espeak_wav(voice, text)
    if not wav:
        return Response(status_code=503)
    return Response(content=wav, media_type="audio/wav")


# ---- a voice recorded on this box, for the games (housevoice.py, docs/VOICE.md) ----
import housevoice as housevoice_module  # noqa: E402

_house_voice = housevoice_module.HouseVoice(engine=lambda: str(settings.get("voice_engine_url") or ""))


def _game_voice(names: List[str]) -> str:
    """The recorded voice chosen for the games, if the engine still has it."""
    chosen = str(settings.get("game_voice") or "")
    return chosen if chosen in names else ""


@app.get("/api/voice")
def api_voice(wake: int = 1) -> Dict[str, Any]:
    """Which recorded voices this box can speak in, and which one the games use ('' = each
    screen's own). Asking wakes the voice engine, which is what a page wants when the games
    open; a page that is only being loaded asks with wake=0 and is told what was last known."""
    names = _house_voice.names() if wake else _house_voice.known()
    return {"voices": names, "chosen": _game_voice(names)}


@app.get("/api/voice/say")
def api_voice_say(text: str = "", voice: str = "", wait: float = 0.0) -> Any:
    """One line in a recorded voice: the clip (200), "being made, use your own voice this
    once" (202), or no such line or voice (404)."""
    how, clip = _house_voice.ask(voice, text, max(0.0, min(float(wait), 5.0)))
    if how == "ready" and clip:
        # the same line in the same voice is always the same clip: a screen may keep it
        return Response(content=clip, media_type="audio/wav", headers={"Cache-Control": "private, max-age=86400"})
    if how == "making":
        return Response(status_code=202, headers={"Cache-Control": "no-store"})
    return Response(status_code=404, headers={"Cache-Control": "no-store"})


# ---- the judge of the drawing games (doodle.py) ----
import doodle as doodle_module  # noqa: E402

_judge = doodle_module.Judge(engine=lambda: str(settings.get("voice_engine_url") or ""),
                             model=lambda: str(settings.get("doodle_judge_model") or ""))


@app.get("/api/doodle/judge")
def api_doodle_judge_there() -> Dict[str, Any]:
    """Is there a judge on this box? (The page shows its own meter when there is not.)"""
    return {"on": _judge.on()}


@app.post("/api/doodle/judge")
async def api_doodle_judge(request: Request) -> Dict[str, Any]:
    """One drawing, judged: {score 1-10, sees, says, match}; or {} when it cannot be judged here."""
    try:
        body = await request.json()
    except Exception:
        body = None
    if not isinstance(body, dict):
        return {}
    said = await asyncio.to_thread(_judge.look, body.get("image"), body.get("asked"), body.get("shape"), body.get("others"),
                                   body.get("strokes"), body.get("colours"))
    return said or {}


# ---- Cryptid Corner: Professor Sasquatch's stories (cryptid.py) ----
import cryptid as cryptid_module  # noqa: E402

_cryptid = cryptid_module.Writer(engine=lambda: str(settings.get("voice_engine_url") or ""),
                                 model=lambda: str(settings.get("cryptid_model") or ""))


@app.get("/api/cryptid/menu")
def api_cryptid_menu() -> Dict[str, Any]:
    """What the page offers: places, times, doings, and the words for the blanks."""
    return cryptid_module.menu()


@app.post("/api/cryptid/word")
async def api_cryptid_word(request: Request) -> Dict[str, Any]:
    """A word a child typed, looked at as soon as it is typed: {"ok": true, "word": the word as the
    story will use it}, or {"ok": false}. A refused word is never sent back. With {"name": ...}
    instead, the same for a creature's name."""
    try:
        body = await request.json()
    except Exception:
        body = None
    if not isinstance(body, dict):
        return {"ok": False}
    if "name" in body:
        name = cryptid_module.creature_name(body.get("name"))
        return {"ok": True, "name": name} if name else {"ok": False}
    word = cryptid_module.typed_word(body.get("word"))
    return {"ok": True, "word": word} if word else {"ok": False}


@app.post("/api/cryptid/warm")
def api_cryptid_warm() -> Dict[str, Any]:
    """A discovery has begun: the story's model is loaded now, while the child draws (a model that
    is not loaded takes about half a minute). {"warming": whether it was asked}."""
    return {"warming": _cryptid.warm()}


@app.post("/api/cryptid/story")
async def api_cryptid_story(request: Request) -> Any:
    """The professor's story of a child's discovery: {name, latin, words, swapped, intro, sentences,
    outro, food, talent, source ("model" or "book"), why, took}. 400 when the request is not one."""
    try:
        body = await request.json()
    except Exception:
        body = None
    asked = cryptid_module.answers(body)
    if asked is None:
        return Response(status_code=400)
    return await _outside("cryptid", _cryptid.write, asked)


@app.post("/api/cryptid/case")
async def api_cryptid_case(request: Request) -> Dict[str, Any]:
    """A case file to file in the professor's cabinet (once its story has come): {"ok": true, "n": its
    number}. Its discoverer is one of the household's players, or nobody in particular ('')."""
    try:
        body = await request.json()
    except Exception:
        body = None
    case = cryptid_module.kept_case(body)
    if case is None or (case["child"] and case["child"] not in FAMILY):
        return {"error": "bad request"}
    return {"ok": True, "n": _db.cryptid_file(case)}


@app.get("/api/cryptid/cabinet")
def api_cryptid_cabinet() -> Dict[str, Any]:
    """The cabinet's drawers, the household's players first in their own order, then the young
    assistants ('' = nobody in particular): {total, drawers: [{name, count, last}]}."""
    drawers = _db.cryptid_drawers()
    order = {name: i for i, name in enumerate(FAMILY)}
    drawers.sort(key=lambda d: (not d["name"], order.get(d["name"], len(order)), d["name"]))
    return {"total": sum(d["count"] for d in drawers), "drawers": drawers}


@app.get("/api/cryptid/cases")
def api_cryptid_cases(who: str = "*", page: int = 0, per: int = 8) -> Dict[str, Any]:
    """A page of case files from the cabinet, the most recently discovered first: everybody's
    (who=*), or one drawer's (a player's name, or '' for the young assistants)."""
    return _db.cryptid_cases(None if who == "*" else who[:40], page, per)


@app.get("/api/cryptid/friends")
def api_cryptid_friends(who: str = "") -> Dict[str, Any]:
    """The professor's friends who have walked into somebody's photographs (who saw each first, when,
    how many times), and the ones this discoverer has met ('' = the young assistants)."""
    return {"friends": _db.cryptid_friends(), "met": _db.cryptid_met(who[:40])}


# ---- Cryptid Quest: each player's field agent, and what a child said they do (quest.py) ----
import quest as quest_module  # noqa: E402

_quest_ear = quest_module.Ear(engine=lambda: str(settings.get("voice_engine_url") or ""),
                              model=lambda: str(settings.get("cryptid_model") or ""))


def _quest_who(who: Any) -> Optional[str]:
    """A player's name as the quest keeps it ('' for a young assistant), or None when it is nobody here."""
    name = str(who or "")[:40]
    if not name or name.lower() == "guest":
        return ""
    return name if name in FAMILY else None


@app.get("/api/quest/save")
def api_quest_save(who: str = "") -> Dict[str, Any]:
    """A player's agent ('' = a young assistant): {"save": the agent, or null}."""
    name = _quest_who(who)
    return {"save": _db.quest_load(name) if name is not None else None}


@app.post("/api/quest/save")
async def api_quest_keep(request: Request) -> Dict[str, Any]:
    """Keep a player's agent: {"ok": true, "at": when}. Sent after every step of the game."""
    try:
        body = await request.json()
    except Exception:
        body = None
    if not isinstance(body, dict):
        return {"error": "bad request"}
    name = _quest_who(body.get("who"))
    save = quest_module.kept_save(body.get("save"))
    if name is None or save is None:
        return {"error": "bad request"}
    return {"ok": True, "at": _db.quest_keep(name, save)}


@app.post("/api/quest/move")
async def api_quest_move(request: Request) -> Dict[str, Any]:
    """A visitor's agent filed under one of the household's players: {"ok": true}; {"taken": true} when that
    player has an agent already (ask again with "replace": true to put this one in its place)."""
    try:
        body = await request.json()
    except Exception:
        body = None
    if not isinstance(body, dict):
        return {"error": "bad request"}
    to = _quest_who(body.get("to"))
    if not to:
        return {"error": "bad request"}
    return _db.quest_move("", to, bool(body.get("replace")))


@app.get("/api/quest/agents")
def api_quest_agents() -> Dict[str, Any]:
    """The clubhouse wall: every agent on this box, the household's players first in their own order."""
    order = {name: i for i, name in enumerate(FAMILY)}
    agents = [quest_module.agent_card(name, save) for name, save, _ in _db.quest_all()
              if (name == "" or name in FAMILY) and isinstance(save.get("hero"), dict)]
    agents.sort(key=lambda a: (not a["name"], order.get(a["name"], len(order))))
    return {"agents": agents}


@app.post("/api/quest/hear")
async def api_quest_hear(request: Request) -> Dict[str, Any]:
    """What a child said their hero does, as one of the game's choices: {"pick": its id, or "",
    "how"}. By its words first; the box's small model only when the words do not settle it. Nothing
    said is kept."""
    try:
        body = await request.json()
    except Exception:
        body = None
    if not isinstance(body, dict):
        return {"pick": "", "how": "none"}
    return await _outside("quest", _quest_ear.hear, body.get("said"), body.get("choices"))


@app.post("/api/doodle/keep")
async def api_doodle_keep(request: Request) -> Dict[str, Any]:
    """A doodle that came alive, for the gallery: who drew it, what it is, and the lines it is made of."""
    try:
        body = await request.json()
    except Exception:
        body = None
    one = doodle_module.kept(body)
    name = str(body.get("name") or "") if isinstance(body, dict) else ""
    if one is None or name not in FAMILY:
        return {"error": "bad request"}
    return {"ok": True, "id": _db.doodle_keep(name, one)}


@app.get("/api/doodle/gallery")
def api_doodle_gallery(most: int = 60) -> Dict[str, Any]:
    return {"doodles": _db.doodle_gallery(most)}


@app.post("/api/doodle/which")
async def api_doodle_which(request: Request) -> Dict[str, Any]:
    """What a drawing shows, named from the page's list ({image, choices, strokes}): {"shows": ...},
    or {} when it cannot be judged here and the page asks the child instead. Cryptid Quest's Draw to
    the Rescue: whether the thing helps is the page's to work out."""
    try:
        body = await request.json()
    except Exception:
        body = None
    if not isinstance(body, dict):
        return {}
    said = await asyncio.to_thread(_judge.which, body.get("image"), body.get("choices"), body.get("strokes"))
    return said or {}


# ---- Tune Builder: the tunes the household chose to keep (tunes.py) ----
import tunes as tunes_module  # noqa: E402


@app.post("/api/tunes/keep")
async def api_tunes_keep(request: Request) -> Dict[str, Any]:
    """A tune to keep: who made it, the picture it wears, and its notes."""
    try:
        body = await request.json()
    except Exception:
        body = None
    one = tunes_module.kept(body)
    name = str(body.get("name") or "") if isinstance(body, dict) else ""
    if one is None or name not in FAMILY:
        return {"error": "bad request"}
    return {"ok": True, "id": _db.tune_keep(name, one)}


@app.get("/api/tunes")
def api_tunes(most: int = 120) -> Dict[str, Any]:
    return {"tunes": _db.tune_list(most)}


# ---- Name That!: the questions, and a picture of each thing --------------------------------
# A picture is fetched from Wikimedia Commons once, by the name the bank gives it (a file
# somebody has looked at), and kept beside the other photos. Nothing else is ever asked for.
_namethat_fill: Dict[str, Any] = {"running": False, "at": 0.0}
NAMETHAT_AGAIN = 300.0          # seconds before a fill that stopped (no connection) is tried again
NAMETHAT_GAP = 1.0              # seconds between two fetches, whoever asks: the far end turns a crowd back
NAMETHAT_REST = 3.0             # when it says "too many requests": this long, then once more
_namethat_gate = threading.Lock()
_namethat_last = [0.0]


@app.get("/api/namethat")
def api_namethat() -> Dict[str, Any]:
    """The categories and what is asked in each."""
    return namethat.served()


def _namethat_kept(file: str) -> bool:
    try:
        return _photo_dir is not None and (_photo_dir / "namethat" / _safe_key(file)).is_file()
    except Exception:
        return False


def _namethat_full(file: str, wait: float = 6.0) -> Optional[tuple]:
    """A picture as it was fetched: the kept one, or fetched now. One fetch at a time and not
    too fast; a caller that cannot have its turn within ``wait`` seconds goes without (the
    game asks again, or shows the name instead)."""
    hit = _disk_get("namethat", file)
    if hit:
        return hit
    if not _namethat_gate.acquire(timeout=wait):
        return None
    try:
        hit = _disk_get("namethat", file)          # fetched for somebody else while this one waited
        if hit:
            return hit
        rest = NAMETHAT_GAP - (time.time() - _namethat_last[0])
        if rest > 0:
            time.sleep(rest)
        url = namethat.address(file)
        try:
            got = _cached_image("namethat", file, url)
            if not got and _fetch_refused.pop(url, None) == 429:
                time.sleep(NAMETHAT_REST)
                got = _cached_image("namethat", file, url)
            return got
        finally:
            _namethat_last[0] = time.time()
    finally:
        _namethat_gate.release()


def _namethat_fill_run(missing: List[str]) -> int:
    """Fetch the pictures still missing, one at a time. After a refusal it waits longer each
    time; four in a row end it: there is no connection, or the far end wants a long rest.
    Returns how many were fetched."""
    fetched, failed = 0, 0
    try:
        for file in missing:
            if _namethat_full(file, wait=30.0):
                fetched, failed = fetched + 1, 0
            else:
                failed += 1
                if failed >= 4:
                    break
                time.sleep(NAMETHAT_REST * failed)
    finally:
        _namethat_fill["running"] = False
    return fetched


@app.post("/api/namethat/fetch")
def api_namethat_fetch() -> Dict[str, Any]:
    """The game has been opened: fetch the pictures that are not kept yet, behind the game."""
    files = namethat.pictures()
    missing = [f for f in files if not _namethat_kept(f)]
    if missing and not _namethat_fill["running"] and time.time() - _namethat_fill["at"] > NAMETHAT_AGAIN:
        _namethat_fill.update(running=True, at=time.time())
        threading.Thread(target=_namethat_fill_run, args=(missing,), daemon=True).start()
    return {"kept": len(files) - len(missing), "of": len(files), "fetching": bool(_namethat_fill["running"])}


@app.get("/api/namethat/picture/{category}/{key}")
def api_namethat_picture(category: str, key: str, w: int = 0):
    """The picture of one thing: as fetched, or no wider than 480 for an answer among several."""
    entry = namethat.find(category, key)
    if not entry or not entry[4]:
        return Response(status_code=404)
    file = entry[4]
    width = namethat.SMALL if 0 < w <= namethat.SMALL else namethat.WIDTH
    hit = _disk_get(f"namethat-w{width}", file)
    if hit:
        return _image_response(hit)
    full = _namethat_full(file)
    if not full:
        return Response(status_code=404, headers={"Cache-Control": "no-store"})
    data = namethat.small(full[1], width)
    if not data:
        return _image_response(full)
    _disk_put(f"namethat-w{width}", file, data)
    return _image_response(("image/jpeg", data))


@app.post("/api/voice/ahead")
async def api_voice_ahead(request: Request) -> Dict[str, Any]:
    """Lines a game is about to need: made while nobody waits, so they are ready when wanted."""
    try:
        body = await request.json()
    except Exception:
        body = None
    if not isinstance(body, dict):
        return {"taken": 0}
    taken = await asyncio.to_thread(_house_voice.ahead, str(body.get("voice") or ""), body.get("texts"))
    return {"taken": taken}


# ============================================================================
# Spotify: the household's sign-in is looked after here (spotify.py); a page does the playing
# ============================================================================
import spotify as spotify_module  # noqa: E402

_spotify = spotify_module.SpotifyAuth()
_NO_STORE = {"Cache-Control": "no-store"}


def _spotify_client() -> str:
    return str(settings.get("spotify_client_id") or "").strip()


def _hosts_of(request: Request) -> List[str]:
    """Every name this request says it came to (a proxy in front may pass the name on)."""
    hosts = [request.headers.get("host", ""), request.headers.get("x-forwarded-host", "")]
    referer = request.headers.get("referer", "")
    if referer:
        try:
            from urllib.parse import urlsplit
            hosts.append(urlsplit(referer).netloc)
        except ValueError:
            pass
    return [h for h in hosts if h]


def _back_with(how: str) -> Any:
    """Back to the app after a sign-in, with how it went. The word is left in the tab's own
    session storage, not in the address, so the page's own handling of its address is not in the way."""
    from fastapi.responses import HTMLResponse as _HTML
    how = how if how in ("ok", "refused", "failed", "setup", "address") else "failed"
    return _HTML('<!doctype html><meta charset="utf-8"><title>OmniDex</title>'
                 '<body style="background:#1a1a1a;color:#eee;font:16px system-ui;padding:24px">Back to OmniDex…'
                 '<script>try{sessionStorage.setItem("omnidex_spotify","%s")}catch(e){}location.replace("/")</script>' % how,
                 headers=_NO_STORE)


@app.get("/api/spotify/status")
def api_spotify_status() -> Any:
    """Has a Client ID been saved, and has the household signed in?"""
    from fastapi.responses import JSONResponse
    return JSONResponse({"configured": bool(_spotify_client()), "connected": _spotify.connected}, headers=_NO_STORE)


@app.get("/api/spotify/login")
def api_spotify_login(request: Request, redirect: str = "") -> Any:
    """Send the browser to Spotify's sign-in page. `redirect` is the address the page is open at."""
    client = _spotify_client()
    if not client:
        return _back_with("setup")
    uri = (redirect or "").rstrip("/") + "/api/spotify/callback"
    if not any(spotify_module.redirect_ok(uri, host) for host in _hosts_of(request)):
        return _back_with("address")
    return RedirectResponse(_spotify.begin(client, uri), status_code=303, headers=_NO_STORE)


@app.get("/api/spotify/callback")
def api_spotify_callback(code: str = "", state: str = "", error: str = "") -> Any:
    """Spotify sends the browser back here."""
    if error or not code:
        return _back_with("refused")
    return _back_with("ok" if _spotify.finish(_spotify_client(), state, code) is None else "failed")


@app.get("/api/spotify/token")
def api_spotify_token() -> Any:
    """A short-lived access token for a page to play with. Nothing longer-lived leaves the server."""
    from fastapi.responses import JSONResponse
    client = _spotify_client()
    token = _spotify.token(client) if client else None
    if not token:
        return JSONResponse({"error": "not connected"}, status_code=401, headers=_NO_STORE)
    return JSONResponse(token, headers=_NO_STORE)


@app.post("/api/spotify/forget")
def api_spotify_forget() -> Dict[str, Any]:
    """Sign the household out of Spotify here."""
    _spotify.forget()
    return {"ok": True}


@app.get("/api/game/timemachine")
def api_game_timemachine() -> Dict[str, Any]:
    """Weather Time Machine: same calendar date, two random years, real highs
    at OUR coordinates — which year was hotter?"""
    import random as _r
    from datetime import datetime as _dt
    if _weather is None:
        return {"error": "weather desk offline"}
    month, day = _r.randint(1, 12), _r.randint(1, 28)
    y1, y2 = _r.sample(range(1950, _dt.now().year - 1), 2)
    d1 = _weather.fetch_hist_day(f"{y1:04d}-{month:02d}-{day:02d}")
    d2 = _weather.fetch_hist_day(f"{y2:04d}-{month:02d}-{day:02d}")
    if not d1 or not d2:
        return {"error": "the time machine sputtered — spin it again"}
    # Question variety: temp always works; wind/rain/snow only when at least
    # one of the two days actually HAD some (a 0-vs-0 rain question is no fun).
    metrics = [("high", "HOTTER", "°", 0)]
    if max(d1["wind"], d2["wind"]) > 8:
        metrics.append(("wind", "WINDIER", " mph", 0))
    if max(d1["rain"], d2["rain"]) > 0.05:
        metrics.append(("rain", "RAINIER", '"', 2))
    if max(d1["snow"], d2["snow"]) > 0.3:
        metrics.append(("snow", "SNOWIER", '"', 1))
    key, ask, unit, dp = _r.choice(metrics)
    return {"date_label": _dt(2000, month, day).strftime("%B ") + str(day),
            "ask": ask, "unit": unit,
            "a": {"year": y1, "value": round(d1[key], dp) if dp else round(d1[key])},
            "b": {"year": y2, "value": round(d2[key], dp) if dp else round(d2[key])}}


@app.get("/api/ispy")
def api_ispy() -> Dict[str, Any]:
    """iSpy round: a random world webcam + decoy locations."""
    global _windycams
    if _windycams is None:
        from ispy import WindyCams
        _windycams = WindyCams(os.environ.get("SKYDEX_WINDY_KEY", ""))
    return _windycams.round()


@app.get("/api/wxgame")
def api_wxgame() -> Dict[str, Any]:
    """Daily high-temp guessing game state. Also settles any completed days
    (closest guess wins; ties share the win) and announces the winner once."""
    from datetime import datetime as _dt, timedelta as _td
    today = _dt.now().strftime("%Y-%m-%d")
    target = (_dt.now() + _td(days=1)).strftime("%Y-%m-%d")
    if _weather is not None:
        for day in _db.wx_unresolved_dates(today):
            actual = _weather.fetch_day_high(day)
            if actual is None:
                continue
            winners = _db.wx_resolve(day, actual)
            if winners:
                try:
                    from voice import announcer
                    announcer.say(
                        f"Weather game result: the high was {round(actual)} degrees. "
                        f"{' and '.join(winners)} guessed closest!",
                        "storm", dedup_key=f"wxwin{day}")
                except Exception:
                    pass
    hint = None
    try:
        days = [p for p in (_weather.fetch_forecast() or [])
                if p.get("is_daytime") is not False]
        if len(days) >= 2:
            hint = days[1].get("temp")
    except Exception:
        pass
    # The Robot Forecast-Off: rival weather models' takes on tomorrow's high.
    robots = []
    try:
        global _windypoint
        if _windypoint is None:
            from ispy import WindyPoint
            _windypoint = WindyPoint(os.environ.get("SKYDEX_WINDY_POINT_KEY", ""),
                                     _config.location.lat if _config else 41.1635,
                                     _config.location.lon if _config else -73.1262)
        robots = _windypoint.tomorrow_highs()
    except Exception as e:
        logger.debug("forecast robots failed: %s", e)
    return {"target_date": target, "hint": hint, "family": FAMILY, "robots": robots,
            "guesses": {g["name"]: g["guess"] for g in _db.wx_guesses_for(target)},
            "last_result": _db.wx_last_result()}


@app.post("/api/wxgame/guess")
async def api_wxgame_guess(request: Request) -> Dict[str, Any]:
    from datetime import datetime as _dt, timedelta as _td
    d = await request.json()
    name = str(d.get("name") or "")
    try:
        temp = float(d.get("temp"))
    except (TypeError, ValueError):
        return {"error": "bad temp"}
    if name not in FAMILY or not (-30 <= temp <= 130):
        return {"error": "bad request"}
    target = (_dt.now() + _td(days=1)).strftime("%Y-%m-%d")
    _db.wx_guess(target, name, temp)
    return {"ok": True, "target_date": target}


# ============================================================================
# Journeys — follow a tagged plane/vessel beyond the home radius
# ============================================================================
@app.post("/api/follow")
async def api_follow(request: Request) -> Dict[str, Any]:
    data = await request.json()
    kind = str(data.get("kind") or "")
    craft_id = str(data.get("id") or "").strip()
    if kind not in ("air", "sea") or not craft_id:
        return {"error": "need kind ('air'|'sea') and id"}
    res = _db.follow_craft(kind, craft_id, str(data.get("name") or "") or None)
    logger.info("follow request: %s %s -> %s", kind, craft_id, res)
    if res.get("ok") and _journeys is not None:
        _journeys.poke()                 # first fix within seconds, not minutes
    return res


@app.post("/api/unfollow")
async def api_unfollow(request: Request) -> Dict[str, Any]:
    data = await request.json()
    _db.unfollow_craft(str(data.get("kind") or ""), str(data.get("id") or "").strip())
    return {"ok": True}


@app.get("/api/journeys")
def api_journeys() -> Dict[str, Any]:
    """Everything the Journeys view needs: followed craft + their trails."""
    now = time.time()
    out = []
    for f in _db.list_followed():
        trail = _db.get_journey(f["id"], limit=800)
        status = "waiting"
        if f.get("last_seen"):
            age = now - f["last_seen"]
            status = "live" if age < 1800 else "dark"
        dist = None
        if f.get("last_lat") is not None and _config is not None:
            dist = round(_haversine_mi(_config.location.lat, _config.location.lon,
                                       f["last_lat"], f["last_lon"]), 1)
        out.append(dict(f, trail=[[p["lat"], p["lon"]] for p in trail
                                  if p["lat"] is not None],
                        status=status, miles_from_home=dist))
    return {"followed": out,
            "home": {"lat": _config.location.lat if _config else 41.1635,
                     "lon": _config.location.lon if _config else -73.1262},
            "sea_enabled": bool(_journeys is not None and getattr(_journeys, "ais_key", ""))}


@app.get("/api/radio/fallback")
def api_radio_fallback() -> List[Dict[str, Any]]:
    """World Radio backup stations (keyed APIs, heavily cached) — used only
    when the free Radio-Browser service is unreachable."""
    global _radio_fb
    if _radio_fb is None:
        from ether import RadioFallbackClient
        _radio_fb = RadioFallbackClient(os.environ.get("SKYDEX_RAPIDAPI_KEY", ""))
    return _radio_fb.random_stations()


@app.post("/api/admin/say")
async def api_admin_say(request: Request) -> Dict[str, Any]:
    """Test the voice: POST {"text": "..."}."""
    from voice import announcer
    data = await request.json()
    text = str(data.get("text") or "SkyDex voice check. All systems nominal.")
    announcer.say(text, category="air", dedup_seconds=0)
    return {"spoken": True, "engine": announcer.engine}


# ===========================================================================
# LandDex — trains (Stratford schedule board + live Amtrak + Traindex)
# ===========================================================================

@app.get("/api/land")
def get_land() -> Dict[str, Any]:
    """Board + passing trains + collection size. Sync def: the first call of
    the day may parse the GTFS zip (a second or two) in the threadpool."""
    if _land is None:
        return {"board": {"have_schedule": False}, "passing": [], "collection_count": 0}
    return _land.snapshot()


@app.get("/api/land/collection")
async def get_land_collection() -> List[Dict[str, Any]]:
    """The Traindex — every Amtrak train number ever logged passing."""
    if _db is None:
        return []
    return _db.list_trains()


@app.get("/api/land/road")
def get_land_road() -> Dict[str, Any]:
    """Drive times (OSRM baseline; TomTom live when a key is set in /admin)
    plus the scanner stream URL. Sync def — routing calls block briefly."""
    if _land is None:
        return {"commutes": []}
    tomtom = str(settings.get("tomtom_key"))
    commutes = _land.road.commutes(tomtom)

    # Train vs car: same station, next train's ride time vs the drive.
    tvc = []
    try:
        rides = _land.gtfs.next_rides()
        cars = _land.road.tvc_drives(tomtom)
        for name, _lat, _lon in TVC_TARGETS:
            train = rides.get(name)
            car = cars.get(name) or {}
            tvc.append({"name": name,
                        "train_min": train["minutes"] if train else None,
                        "train_depart": train["depart"] if train else None,
                        "car_min": car.get("minutes")})
    except Exception as e:
        logger.debug("train-vs-car failed: %s", e)

    return {
        "commutes_to": commutes.get("to", []),
        "commutes_from": commutes.get("from", []),
        "train_vs_car": tvc,
        "scanner_url": str(settings.get("road_scanner_url")),
        "live_traffic": bool(tomtom.strip()),
        # TomTom's are minutes old; the older list is the fallback when TomTom cannot be asked
        "incidents": _road_incidents(tomtom.strip()),
        "nyc_speeds": _land.nycdot.speeds() if settings.get("nycdot_speeds_enabled") else [],
        "news": _land.road_news.headlines(5),
    }


def _road_incidents(tomtom_key: str) -> List[Dict[str, Any]]:
    live = _land.tomtom.incidents(tomtom_key) if tomtom_key else None
    return live if live is not None else _land.waze.incidents()


@app.get("/api/road/reach")
def api_road_reach() -> Dict[str, Any]:
    """How far a drive from home gets in 15, 30 and 60 minutes with the traffic as it is now:
    the edges, for the Road view's map. Empty without a TomTom key (or its allowance)."""
    key = str(settings.get("tomtom_key") or "").strip()
    rings = _land.tomtom.reach(key) if (_land is not None and key) else None
    return {"rings": rings or []}


@app.get("/api/road/usage")
def api_road_usage() -> Dict[str, Any]:
    """What has been asked of TomTom this month and today, against the free allowance."""
    return _land.tomtom.usage() if _land is not None else {}


@app.get("/api/road/flow/{z}/{x}/{y}.png")
def api_road_flow(z: int, x: int, y: int) -> Any:
    """A see-through map tile of live traffic flow for the Road view's map. The household's
    TomTom key stays here: the page asks this address, never TomTom's."""
    key = str(settings.get("tomtom_key") or "").strip()
    png = _land.tomtom.tile(key, z, x, y) if (_land is not None and key) else None
    if png is None:
        return Response(status_code=404)
    return Response(content=png, media_type="image/png", headers={"Cache-Control": "max-age=120"})


# ---- the household's own commutes, and whether to fill the tank ----------------------
import commute as commute_module  # noqa: E402
import fuel as fuel_module  # noqa: E402
from landdex import TomTomTraffic  # noqa: E402

_fuel = fuel_module.Fuel()
_own_tomtom: Optional[TomTomTraffic] = None


def _home_position() -> Optional[Any]:
    return (float(_config.location.lat), float(_config.location.lon)) if _config is not None else None


def _tomtom_counter() -> TomTomTraffic:
    """The one count of what is asked of TomTom: the Road view's own, or, with LandDex switched
    off, one kept here."""
    global _own_tomtom
    if _land is not None:
        return _land.tomtom
    if _own_tomtom is None:
        _own_tomtom = TomTomTraffic(home=_home_position())
    return _own_tomtom


_commute = commute_module.Commute(
    lines=lambda: [str(settings.get("commute_%d" % n) or "") for n in (1, 2, 3, 4)],
    key=lambda: str(settings.get("tomtom_key") or "").strip(),
    tomtom=_tomtom_counter, home=_home_position)


@app.get("/api/commute")
def api_commute(way: str = "auto") -> Dict[str, Any]:
    """The drives to the places named in /admin, as they are right now and as they usually go
    by leaving time. `way`: "to" (work), "home", or "auto" (by the hour). Sync def: a stale
    drive is asked of TomTom again before the answer."""
    try:
        mpg = float(settings.get("car_mpg") or 0)
    except (TypeError, ValueError):
        mpg = 0.0
    out = _commute.snapshot(way, price=_fuel.price(), mpg=mpg)
    # the train, where a place is close to a station the board already follows
    if out.get("way") == "to" and _land is not None and out.get("places"):
        try:
            rides = _land.gtfs.next_rides()
        except Exception as e:
            logger.debug("commute: no train times (%s)", type(e).__name__)
            rides = {}
        for entry in out["places"]:
            if not entry.get("at"):
                continue
            name, lat, lon = min(TVC_TARGETS, key=lambda t: commute_module.km((t[1], t[2]), tuple(entry["at"])))
            away = commute_module.km((lat, lon), tuple(entry["at"]))
            ride = rides.get(name)
            if ride and away <= 3.0:
                entry["train"] = {"station": name, "minutes": ride["minutes"], "depart": ride["depart"], "miles_on": round(away / 1.609344, 1)}
    return out


@app.get("/api/fuel")
def api_fuel() -> Dict[str, Any]:
    """Fill up now, or wait: what the pump price is likely to do in the next two weeks, from the
    government's weekly price survey and the wholesale price (fuel.py)."""
    return _fuel.snapshot()


@app.get("/api/land/stations")
def get_land_stations() -> List[Dict[str, Any]]:
    """Every Metro-North station (coords + line) for the tappable map."""
    if _land is None:
        return []
    return _land.gtfs.stations()


@app.get("/api/land/journey")
def get_land_journey(to: str) -> Dict[str, Any]:
    """Trip plan: Stratford -> the tapped station, leaving now (CSA over
    today's GTFS timetable, transfers included)."""
    if _land is None:
        return {"error": "landdex disabled"}
    return _land.gtfs.journey(to)


@app.get("/api/land/live")
def get_land_live() -> Dict[str, Any]:
    """Live Metro-North train positions (MTA GTFS-RT, decoded natively).
    Sync def — the fetch blocks briefly; 25s server-side cache."""
    if _land is None:
        return {"trains": []}
    trains = [dict(t, kind="mnr") for t in
              _land.live.trains(str(settings.get("mta_rt_url")),
                                str(settings.get("mta_api_key")))]
    # Amtrak rides the same map: bullet-train icons, gold for Acelas.
    try:
        for t in _land.amtrak.region(120):
            trains.append({"kind": "amtrak", "lat": t["lat"], "lon": t["lon"],
                           "line": t["route"], "label": t["train_num"],
                           "speed_mph": t.get("speed_mph"),
                           "acela": "acela" in (t["route"] or "").lower()})
    except Exception as e:
        logger.debug("amtrak on live map failed: %s", e)
    return {"trains": trains, "updated": time.time()}


@app.get("/api/land/history")
def get_land_history() -> Dict[str, Any]:
    """The Grand Central view: all-lines GCT departure board, next trains
    Stratford<->GCT both ways, and Metro-North news. (History timeline cards
    are static content in the frontend.)"""
    if _land is None:
        return {"news": [], "gct": {"board": [], "to_gct": None, "from_gct": None}}
    return {"news": _land.news.headlines(), "gct": _land.gtfs.gct_snapshot()}


# -- WebSocket for live updates ---------------------------------------------

@app.websocket("/ws/live")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            if _receiver:
                contacts = _visible_contacts()
                await websocket.send_json({
                    "count": len(contacts),
                    "contacts": contacts[:20],  # Max 20
                    "timestamp": datetime.now().isoformat(),
                })
            await asyncio.sleep(2)
    except WebSocketDisconnect:
        pass
    except Exception as e:
        logger.debug("WebSocket error: %s", e)


# ===========================================================================
# Runtime settings + admin controls
# ===========================================================================

@app.get("/admin", response_class=HTMLResponse)
async def admin_page(request: Request):
    """Control panel — open from any browser on the LAN (phone, PC, kiosk)."""
    return _template_response(request, "admin.html", {"v": STATIC_VERSION})


@app.get("/api/settings")
async def api_settings() -> Dict[str, Any]:
    """Current runtime settings (frontend polls this once per view load)."""
    return settings.client_values()


@app.get("/api/settings/admin")
async def api_settings_admin() -> Dict[str, Any]:
    """Settings + spec (labels, groups, help) for the admin form."""
    return settings.as_admin_payload()


@app.post("/api/settings")
async def api_settings_save(request: Request) -> Dict[str, Any]:
    data = await request.json()
    if not isinstance(data, dict):
        return {"applied": {}, "errors": {"_": "body must be a JSON object"}}
    result = settings.set_many(data)
    logger.info("settings updated via admin: %s", list(result["applied"].keys()))
    return result


# ---- the grown-ups' PIN (pin.py): kept in the settings, checked here, sent to no page ----
import pin as pin_module  # noqa: E402

_pin_guard = pin_module.Guard()


def _pin_now() -> str:
    """The PIN at this moment: the one saved or, where the house has switched that on, today's date."""
    return pin_module.pin_at(datetime.now().date(), bool(settings.get("pin_by_date")), str(settings.get("grownups_pin") or ""))


def _asker(request: Request) -> str:
    """The address that is asking. Behind a forwarder on this machine, the address it says it forwards for."""
    near = request.client.host if request.client else "unknown"
    if near in ("127.0.0.1", "::1"):
        far = (request.headers.get("x-forwarded-for") or "").split(",")[0].strip()
        if far:
            return far[:64]
    return near


@app.get("/api/pin")
def api_pin() -> Dict[str, Any]:
    """What a page may know of the PIN: whether there is one and how many digits it has (a number
    pad acts when that many have been typed). Never the PIN."""
    return pin_module.known(_pin_now(), bool(settings.get("pin_by_date")))


@app.post("/api/pin/check")
async def api_pin_check(request: Request) -> Dict[str, Any]:
    """Is what was typed the PIN? What was typed is neither kept nor logged nor said back."""
    try:
        body = await request.json()
    except Exception:
        body = None
    typed = body.get("pin") if isinstance(body, dict) else None
    return _pin_guard.check(_asker(request), typed, _pin_now())


@app.post("/api/admin/restart")
async def api_admin_restart() -> Dict[str, Any]:
    """Exit the process; systemd (Restart=on-failure) brings it back with fresh
    code + config. Under manual launch this just stops the server."""
    logger.warning("Restart requested via admin page")
    threading.Timer(0.7, os._exit, args=(3,)).start()
    return {"restarting": True}


@app.post("/api/admin/backup")
async def api_admin_backup() -> Dict[str, Any]:
    """Kick off scripts/backup.sh in the background (needs rclone configured)."""
    script = BASE_DIR / "scripts" / "backup.sh"
    if not script.exists():
        return {"started": False, "error": "scripts/backup.sh not found"}
    try:
        subprocess.Popen(["/bin/bash", str(script)],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return {"started": True}
    except OSError as e:
        return {"started": False, "error": str(e)}


@app.post("/api/admin/maintenance")
async def api_admin_maintenance() -> Dict[str, Any]:
    """Run DB retention/checkpoint right now (also runs nightly on its own)."""
    if _db is None:
        return {"error": "no db"}
    return _db.run_maintenance(int(settings.get("detections_retention_days")))


# ===========================================================================
# Hall of Fame — records, achievements, almanac, quiz
# ===========================================================================

@app.get("/api/records")
async def api_records() -> Dict[str, Any]:
    if _db is None:
        return {"air": {}, "sea": {}}
    rec = _db.get_records()
    try:
        rec["spotters"] = _db.get_spotter_board()
    except Exception:
        rec["spotters"] = []
    return rec


@app.post("/api/spotter")
async def api_spotter(request: Request) -> Dict[str, Any]:
    """Who called the rare catch — family leaderboard credit."""
    data = await request.json()
    name = str(data.get("name") or "").strip()
    ident = str(data.get("ident") or "").strip()
    if _db is None or name not in FAMILY or not ident:
        return {"ok": False}
    # One credit per catch: False when someone already has the credit for this one.
    return {"ok": True, "counted": _db.log_spotter(name, str(data.get("kind") or "air"), ident)}


@app.get("/api/challenges")
def api_challenges() -> Dict[str, Any]:
    """Daily + weekly challenges — reset themselves at midnight / Sunday."""
    from challenges import compute_challenges
    if _db is None:
        return {"daily": [], "weekly": []}
    return compute_challenges(_db.get_challenge_stats())


@app.get("/api/achievements")
async def api_achievements() -> List[Dict[str, Any]]:
    if _db is None:
        return []
    stats = _db.get_achievement_stats()
    try:
        already = _db.record_achievement_unlocks([])          # everything earned so far (stamps nothing new)
    except Exception:
        already = {}
    achievements = compute_achievements(stats, already)       # once earned, always earned
    # Stamp first-unlock dates (persisted, so the popup can say "earned Jul 1").
    try:
        earned = _db.record_achievement_unlocks(
            [a["id"] for a in achievements if a["unlocked"]])
        for a in achievements:
            if a["unlocked"]:
                a["earned_at"] = earned.get(a["id"])
    except Exception as e:
        logger.debug("achievement unlock stamping failed: %s", e)
    return achievements


@app.get("/api/almanac")
async def api_almanac(days: int = 7) -> Dict[str, Any]:
    if _db is None:
        return {}
    return _db.get_almanac(max(1, min(days, 31)))


@app.get("/api/quiz")
async def api_quiz(n: int = 5, domain: str = "all") -> List[Dict[str, Any]]:
    return get_quiz(max(1, min(n, 10)), domain)


# ===========================================================================
# Map extras — route coordinates + day replay
# ===========================================================================

@app.get("/api/route-coords/{hex_code}")
async def api_route_coords(hex_code: str) -> Dict[str, Any]:
    """Origin/destination airport coordinates for an aircraft's current flight
    (from its latest sighting) — used to draw the route line on the map."""
    if _db is None:
        return {}
    s = _db.get_last_sighting(hex_code.upper())
    if not s:
        return {}

    def _pt(code):
        if not code or _airports is None:
            return None
        info = _airports.resolve(code)
        if not info or info.get("latitude") is None:
            return None
        return {"code": code, "lat": info["latitude"], "lon": info["longitude"],
                "label": _airport_label(code)}

    return {"origin": _pt(s.get("origin_airport")), "dest": _pt(s.get("dest_airport")),
            "callsign": s.get("callsign")}


@app.get("/api/replay")
async def api_replay(day: Optional[str] = None) -> Dict[str, Any]:
    """Aircraft tracks for a local date (default today) for time-lapse replay."""
    if _db is None:
        return {"tracks": []}
    return _db.get_replay(day)


@app.get("/api/airport-board")
def api_airport_board(icao: str = "KBDR") -> Dict[str, Any]:
    """KBDR ops board: scheduled movements (AeroDataBox FIDS, cached 6h) merged
    with traffic WE actually observed to/from the field (free, always fresh).
    Sync def so the blocking FIDS fetch runs in FastAPI's threadpool."""
    icao = icao.upper().strip()
    observed = _db.get_airport_movements(icao) if _db else {"departures": [], "arrivals": []}
    sched = {"departures": [], "arrivals": []}
    try:
        sched = _aerodatabox.airport_board(icao)
    except Exception as e:
        logger.debug("airport board FIDS failed: %s", e)

    def merge(kind: str):
        obs = observed.get(kind, [])
        seen_idents = {(o.get("ident") or "").strip().upper() for o in obs}
        extra = [s for s in sched.get(kind, [])
                 if (s.get("ident") or "").strip().upper() not in seen_idents]
        return obs + extra

    return {
        "icao": icao,
        "airport": _config.location.home_airport_name if _config else icao,
        "departures": merge("departures"),
        "arrivals": merge("arrivals"),
        "generated": time.time(),
    }


# ===========================================================================
# Sun times (lightweight, for auto night-dim) + SSE live stream
# ===========================================================================

@app.get("/api/sun")
async def api_sun() -> Dict[str, Any]:
    """Just today's sun/twilight times — cheap enough to poll hourly."""
    st = sun_times(_config.location.lat, _config.location.lon)
    st["now"] = time.time()
    return st


@app.get("/api/stream")
async def api_stream(request: Request):
    """Server-Sent Events: pushes live contacts + vessels once a second so the
    kiosk doesn't have to poll. The frontend falls back to polling if this
    drops or sse_enabled is off."""
    async def gen():
        while True:
            if await request.is_disconnected():
                return
            try:
                payload = {
                    "contacts": await get_contacts(),
                    "vessels": (await get_vessels()) if _ais is not None else [],
                    "ts": time.time(),
                }
                yield f"data: {json.dumps(payload)}\n\n"
            except Exception as e:  # keep the stream alive through blips
                logger.debug("SSE payload error: %s", e)
                yield ": keepalive\n\n"
            await asyncio.sleep(1.0)

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache",
                                      "X-Accel-Buffering": "no"})
