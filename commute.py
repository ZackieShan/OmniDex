"""The household's own drives to work and back, with the traffic as it is.

Up to four places are named in /admin (Road), a line each:

    Name | address | be there by | leave for home at        (the two times are optional)

For each place, and for the way that matters at this hour (to work in the morning, home in
the afternoon), a page is told:

  * the drive right now with live traffic, against what is usual at this hour and against an
    empty road, and when you would arrive;
  * the other ways of driving it (the shore highway against the parkway) with their times;
  * what is slow on the chosen way: which road, how long a stretch, how many minutes it costs;
  * how the drive usually goes by leaving time on this day of the week, a figure for every
    quarter of an hour, so the best time to leave can be read off; and, where "be there by" is
    given, when to leave. From eight in the evening the day shown is the next working day, and
    at the weekend it is Monday: the night before is when a morning is planned.

All of it is asked of TomTom with the household's own key (saved in /admin, never in a reply
or a log), through the same count of the free allowance as the rest of the Road view.

What is asked, and how often:
  * an address is looked up once, and kept;
  * a drive right now: one request for all its ways, kept five minutes in the hours people
    travel (longer as the day's allowance runs down), twenty minutes otherwise;
  * the usual drive by leaving time: a request for each quarter of an hour, asked for the same
    weekday NEXT week so that today's traffic is not in it, kept five weeks. They are asked in
    the background, one curve at a time, and only while the day's allowance has room.

Nothing here knows any address: the places are settings, and what TomTom said about them is
kept beside the settings, outside the code.
"""

from __future__ import annotations

import datetime
import json
import logging
import math
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable, Dict, List, Optional, Tuple

logger = logging.getLogger(__name__)

SLOT = 15                                               # minutes between two leaving times on the curve
WINDOWS = {"to": (5 * 60 + 30, 9 * 60 + 45),            # leaving for work between these (minutes after midnight)
           "home": (14 * 60 + 30, 19 * 60 + 15)}        # leaving for home between these
TURNS_AT = 11 * 60 + 30                                 # before this the page opens on "to work", after it on "home"
EVENING = 20 * 60                                       # from this hour on, the day that matters is the next working day
KEEP_USUAL = 35 * 86400
MOST_PLACES = 4
DAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
SHORT = {"boulevard": "blvd", "road": "rd", "street": "st", "avenue": "ave", "drive": "dr", "lane": "ln", "parkway": "pkwy",
         "highway": "hwy", "court": "ct", "place": "pl", "terrace": "ter", "circle": "cir", "turnpike": "tpke", "extension": "ext",
         "north": "n", "south": "s", "east": "e", "west": "w"}


# ---- what somebody typed into /admin ----------------------------------------------
def clock(text: Any) -> Optional[int]:
    """"8:30", "8.30", "830", "8", "8am", "5:15 pm", "17:00" -> minutes after midnight."""
    said = str(text or "").strip().lower().replace(" ", "")
    m = re.match(r"^(\d{1,2})(?:[:.h]?(\d{2}))?(am|pm|a|p)?$", said)
    if not m:
        return None
    hour, minute, half = int(m.group(1)), int(m.group(2) or 0), (m.group(3) or "")[:1]
    if half:
        if not 1 <= hour <= 12:
            return None
        hour = hour % 12 + (12 if half == "p" else 0)
    if hour > 23 or minute > 59:
        return None
    return hour * 60 + minute


def said_time(minutes: float) -> str:
    """Minutes after midnight -> "08:05" (the app shows the 24-hour clock everywhere)."""
    whole = int(round(minutes)) % (24 * 60)
    return "%02d:%02d" % divmod(whole, 60)


def town_of(address: str) -> str:
    parts = [p.strip() for p in str(address).split(",") if p.strip()]
    if len(parts) >= 2 and not re.match(r"^[A-Za-z]{2}(\s+\d{5})?$", parts[1]):
        return parts[1]
    return parts[0] if parts else ""


def parse_place(line: Any) -> Optional[Dict[str, Any]]:
    """One line of /admin as a place: {name, address, arrive, leave, at}. `at` is set when the
    address is a position ("41.2000, -73.1000"), which then needs no looking up."""
    fields = [f.strip() for f in str(line or "").split("|")]
    fields = fields if any(fields) else []
    if not fields:
        return None
    if len(fields) == 1:
        name, address, times = "", fields[0], []
    else:
        name, address, times = fields[0], fields[1], fields[2:4]
    if not address:
        return None
    at = None
    m = re.match(r"^(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)$", address)
    if m and abs(float(m.group(1))) <= 90 and abs(float(m.group(2))) <= 180:
        at = (float(m.group(1)), float(m.group(2)))
    name = (name or (town_of(address) if not at else "Work"))[:28]
    return {"name": name, "address": address, "at": at,
            "arrive": clock(times[0]) if len(times) > 0 and times[0] else None,
            "leave": clock(times[1]) if len(times) > 1 and times[1] else None}


# ---- which of the address finder's answers is the place meant ------------------------
def _street_key(text: str) -> str:
    words = re.sub(r"[^a-z0-9 ]", " ", str(text or "").lower()).split()
    return " ".join(SHORT.get(w, w) for w in words)


def km(a: Tuple[float, float], b: Tuple[float, float]) -> float:
    dlat, dlon = math.radians(b[0] - a[0]), math.radians(b[1] - a[1])
    h = math.sin(dlat / 2) ** 2 + math.cos(math.radians(a[0])) * math.cos(math.radians(b[0])) * math.sin(dlon / 2) ** 2
    return 6371.0 * 2 * math.asin(math.sqrt(h))


def _spot(result: Dict[str, Any]) -> Optional[Tuple[float, float]]:
    try:
        return float(result["position"]["lat"]), float(result["position"]["lon"])
    except (KeyError, TypeError, ValueError):
        return None


def pick_match(address: str, results: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    """The finder's first answer, unless the address has a house number and the first answer
    is only the street: then an answer that has that number on that street is better. A road
    that crosses a town line is filed under the next town for part of its length, so the
    numbered answer may name another town; it is taken only when it lies on the same stretch
    (within a few kilometres of the street the finder found in the town that was asked for).
    The same street name in a town further off is somewhere else."""
    results = [r for r in (results or []) if isinstance(r, dict) and _spot(r)]
    if not results:
        return None
    top = results[0]
    m = re.match(r"^(\d+)\s+(.+)$", str(address).split(",")[0].strip())
    if not m or top.get("type") in ("Point Address", "Address Range"):
        return top
    number, street = m.group(1), _street_key(m.group(2))
    if _street_key((top.get("address") or {}).get("streetName") or "") != street:
        return top
    for one in results[1:6]:
        a = one.get("address") or {}
        if one.get("type") in ("Point Address", "Address Range") and str(a.get("streetNumber") or "") == number \
                and _street_key(a.get("streetName") or "") == street and km(_spot(top), _spot(one)) <= 3.0:
            return one
    return top


# ---- reading a route ------------------------------------------------------------------
def plain_road(road: str) -> str:
    """"I-95 S" -> "I-95", "CT-15 N" -> "Rt 15", "US-1 S" -> "US-1"; a street keeps its name."""
    name = re.sub(r"\s+[NSEW]$", "", str(road or "").strip())
    m = re.match(r"^([A-Z]{2})-(\d+[A-Z]?)$", name)
    if m and m.group(1) != "US":
        return "Rt " + m.group(2)
    return name


def _steps(route: Dict[str, Any]) -> List[Dict[str, Any]]:
    return [s for s in ((route.get("guidance") or {}).get("instructions") or []) if isinstance(s, dict)]


def _road_of(step: Dict[str, Any]) -> str:
    numbers = [str(r) for r in (step.get("roadNumbers") or []) if r]
    return numbers[0] if numbers else str(step.get("street") or "")


def roads_of(route: Dict[str, Any]) -> List[Tuple[str, float]]:
    """How many metres of the route are driven on each road, the most first."""
    total: Dict[str, float] = {}
    steps = _steps(route)
    for one, nxt in zip(steps, steps[1:]):
        road = plain_road(_road_of(one))
        if road:
            total[road] = total.get(road, 0.0) + max(0.0, float(nxt.get("routeOffsetInMeters") or 0) - float(one.get("routeOffsetInMeters") or 0))
    return sorted(total.items(), key=lambda pair: -pair[1])


def via(route: Dict[str, Any]) -> str:
    """What to call this way of driving it: the road most of it is on, and a second one when
    it carries nearly as much."""
    roads = roads_of(route)
    if not roads:
        return ""
    if len(roads) > 1 and roads[1][1] >= 0.6 * roads[0][1]:
        return roads[0][0] + " + " + roads[1][0]
    return roads[0][0]


def _points(route: Dict[str, Any]) -> List[Tuple[float, float]]:
    out: List[Tuple[float, float]] = []
    for leg in (route.get("legs") or []):
        for p in (leg.get("points") or []) if isinstance(leg, dict) else []:
            try:
                out.append((float(p["latitude"]), float(p["longitude"])))
            except (KeyError, TypeError, ValueError):
                pass
    return out


def trouble_of(route: Dict[str, Any]) -> List[Dict[str, Any]]:
    """The stretches of this route where the traffic is held up, the worst first. Road works
    that hold nothing up are left out."""
    points, steps = _points(route), _steps(route)
    along = [0.0]
    for a, b in zip(points, points[1:]):
        along.append(along[-1] + km(a, b))
    kinds = {"JAM": "Slow traffic", "ROAD_WORK": "Road works", "ROAD_CLOSURE": "Road closed"}
    out = []
    for sec in (route.get("sections") or []):
        if not isinstance(sec, dict) or sec.get("sectionType") != "TRAFFIC":
            continue
        delay = sec.get("delayInSeconds") if isinstance(sec.get("delayInSeconds"), (int, float)) else 0
        kind = str(sec.get("simpleCategory") or "")
        if delay < 60 and kind != "ROAD_CLOSURE":
            continue
        try:
            first, last = int(sec.get("startPointIndex")), int(sec.get("endPointIndex"))
        except (TypeError, ValueError):
            first = last = -1
        road = ""
        for step in steps:
            if first >= 0 and int(step.get("pointIndex") or 0) > first:
                break
            road = _road_of(step) or road
        entry: Dict[str, Any] = {"kind": kinds.get(kind, "Hold-up"), "road": road, "delay_min": int(round(delay / 60))}
        if 0 <= first <= last < len(along):
            entry["miles"] = round((along[last] - along[first]) / 1.609344, 1)
            entry["in_miles"] = round(along[first] / 1.609344, 1)
        speed = sec.get("effectiveSpeedInKmh")
        if isinstance(speed, (int, float)) and speed > 0:
            entry["mph"] = int(round(speed / 1.609344))
        out.append(entry)
    out.sort(key=lambda e: -e["delay_min"])
    return out


def line_of(route: Dict[str, Any], most: int = 90) -> List[List[float]]:
    """The route as a line for a map: no more than `most` points of it."""
    points = _points(route)
    if len(points) > most:
        step = (len(points) - 1) / float(most - 1)
        points = [points[int(round(i * step))] for i in range(most)]
    return [[round(lat, 4), round(lon, 4)] for lat, lon in points]


def read_routes(said: Dict[str, Any], full: bool = True) -> List[Dict[str, Any]]:
    """TomTom's reply as this module's own list: one entry for each different way of driving
    it (two answers that use the same main road are one way: the quicker is kept), the
    quickest first."""
    ways: Dict[str, Dict[str, Any]] = {}
    for i, route in enumerate((said or {}).get("routes") or []):
        summary = route.get("summary") if isinstance(route, dict) and isinstance(route.get("summary"), dict) else None
        if not summary or not isinstance(summary.get("travelTimeInSeconds"), (int, float)):
            continue
        seconds = float(summary["travelTimeInSeconds"])
        entry: Dict[str, Any] = {
            "seconds": seconds, "minutes": int(round(seconds / 60)),
            "miles": round(float(summary.get("lengthInMeters") or 0) / 1609.344, 1),
        }
        for mine, theirs in (("usual_seconds", "historicTrafficTravelTimeInSeconds"), ("empty_seconds", "noTrafficTravelTimeInSeconds")):
            if isinstance(summary.get(theirs), (int, float)):
                entry[mine] = float(summary[theirs])
        if full:
            entry.update({"via": via(route), "trouble": trouble_of(route), "line": line_of(route)})
        name = entry.get("via") or "way %d" % i
        if name not in ways or seconds < ways[name]["seconds"]:
            ways[name] = entry
    return sorted(ways.values(), key=lambda e: e["seconds"])


# ---- the usual drive by leaving time --------------------------------------------------
def slots_of(way: str) -> List[int]:
    first, last = WINDOWS[way]
    return list(range(first, last + 1, SLOT))


def usual_at(slots: List[List[float]], minute: float) -> Optional[float]:
    """The usual drive, in seconds, for somebody leaving at this minute of the day: between
    two figures of the curve, the line between them; outside it, the nearest end."""
    if not slots:
        return None
    if minute <= slots[0][0]:
        return float(slots[0][1])
    for (m0, s0), (m1, s1) in zip(slots, slots[1:]):
        if minute <= m1:
            return float(s0 + (s1 - s0) * (minute - m0) / float(m1 - m0))
    return float(slots[-1][1])


def leave_for(slots: List[List[float]], arrive: int) -> Optional[Tuple[int, float]]:
    """The latest minute to leave at and still be there by `arrive` on a usual day:
    (minute, the drive in seconds). None when there is no curve."""
    if not slots:
        return None
    for minute in range(arrive, max(0, arrive - 240), -1):
        seconds = usual_at(slots, minute)
        if minute + seconds / 60.0 <= arrive:
            return minute, seconds
    return None


class Commute:
    """The places, what TomTom said about them, and what a page is told."""

    FOLDER = os.path.expanduser("~/.skydex")
    FOUND_FILE = "commute_places.json"
    USUAL_FILE = "commute_usual.json"
    RESERVE = 150               # requests of the day's allowance left alone by the background learning
    TRY_AGAIN = 30 * 60         # a curve that could not be asked for is tried again after this

    def __init__(self, lines: Callable[[], List[str]], key: Callable[[], str], tomtom: Callable[[], Any],
                 home: Callable[[], Optional[Tuple[float, float]]], fetch: Optional[Callable[[str], Dict[str, Any]]] = None,
                 clock_: Callable[[], float] = time.time, now: Optional[Callable[[], datetime.datetime]] = None,
                 local: Optional[Callable[[datetime.datetime], datetime.datetime]] = None,
                 folder: Optional[str] = None, background: bool = True):
        self._lines, self._key, self._tomtom, self._home = lines, key, tomtom, home
        self._fetch = fetch or self._get
        self._clock = clock_
        self._now = now or (lambda: datetime.datetime.now().astimezone())
        # a time on the wall clock of some later day -> that moment (the clocks may change before it)
        self._local = local or (lambda wall: wall.astimezone())
        self._folder = folder or self.FOLDER
        self._background = background
        self._lock = threading.Lock()
        self._asking = threading.Lock()                 # one round of "right now" requests at a time
        self._found: Dict[str, Dict[str, Any]] = self._read(self.FOUND_FILE)
        self._usual: Dict[str, Dict[str, Any]] = self._read(self.USUAL_FILE)
        self._live: Dict[str, Dict[str, Any]] = {}      # "lat,lon|way" -> {at, routes}
        self._todo: List[Tuple[str, Tuple[float, float], Tuple[float, float], str, int]] = []
        self._tried: Dict[str, float] = {}
        self._worker: Optional[threading.Thread] = None

    # ---- files ------------------------------------------------------------------
    def _read(self, name: str) -> Dict[str, Any]:
        try:
            with open(os.path.join(self._folder, name), "r", encoding="utf-8") as f:
                kept = json.load(f)
            return kept if isinstance(kept, dict) else {}
        except (OSError, ValueError):
            return {}

    def _write(self, name: str, what: Dict[str, Any]) -> None:
        try:
            os.makedirs(self._folder, exist_ok=True)
            path = os.path.join(self._folder, name)
            with open(path + ".part", "w", encoding="utf-8") as f:
                json.dump(what, f)
            os.chmod(path + ".part", 0o600)                # where the household drives to
            os.replace(path + ".part", path)
        except OSError:
            pass

    # ---- asking TomTom ---------------------------------------------------------------
    @staticmethod
    def _get(url: str) -> Dict[str, Any]:
        req = urllib.request.Request(url, headers={"User-Agent": "SkyDex/1.0"})
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.load(resp)

    def _ask(self, what: str, url: str) -> Optional[Dict[str, Any]]:
        """One counted, spaced request. None when the allowance has no room, or nothing came
        back (the address holds the key, so only the kind of fault is ever logged)."""
        tomtom = self._tomtom()
        if tomtom is not None:
            if not tomtom.take(what):
                return None
            tomtom.pace()
        try:
            try:
                return self._fetch(url)
            except urllib.error.HTTPError as e:
                if e.code != 429:                                  # 429: asked too fast. Once more, a moment later.
                    raise
                time.sleep(1.2)
                return self._fetch(url)
        except Exception as e:
            logger.warning("commute: a %s request failed (%s)", what, type(e).__name__)
            return None

    def _room(self) -> int:
        tomtom = self._tomtom()
        return tomtom.room("routing") if tomtom is not None and hasattr(tomtom, "room") else 10 ** 6

    def _routes(self, a: Tuple[float, float], b: Tuple[float, float], depart: Optional[datetime.datetime] = None,
                full: bool = True) -> Optional[List[Dict[str, Any]]]:
        params = {"key": self._key(), "traffic": "true", "computeTravelTimeFor": "all"}
        if full:
            params.update({"maxAlternatives": "2", "sectionType": "traffic", "instructionsType": "text", "language": "en-US"})
        else:
            params["routeRepresentation"] = "summaryOnly"
        if depart is not None:
            params["departAt"] = depart.isoformat(timespec="seconds")
        said = self._ask("routing", "https://api.tomtom.com/routing/1/calculateRoute/%.5f,%.5f:%.5f,%.5f/json?%s"
                         % (a[0], a[1], b[0], b[1], urllib.parse.urlencode(params)))
        routes = read_routes(said, full) if said else []
        return routes or None

    # ---- the places ------------------------------------------------------------------
    def _look_up(self, address: str) -> Optional[Dict[str, Any]]:
        key, home = self._key(), self._home()
        if not key:
            return None
        params = {"key": key, "countrySet": "US", "limit": "6"}
        if home:
            params.update({"lat": "%.2f" % home[0], "lon": "%.2f" % home[1]})       # near here first; the town is enough
        said = self._ask("search", "https://api.tomtom.com/search/2/geocode/%s.json?%s"
                         % (urllib.parse.quote(address, safe=""), urllib.parse.urlencode(params)))
        if said is None:
            return None
        best = pick_match(address, said.get("results") or [])
        if not best:
            return {"missing": True, "at": self._clock()}
        lat, lon = _spot(best)
        return {"lat": lat, "lon": lon, "found": str((best.get("address") or {}).get("freeformAddress") or ""),
                "exact": best.get("type") in ("Point Address", "Address Range")}

    def places(self) -> List[Dict[str, Any]]:
        """The places of /admin, each with where it is (looked up the first time, then kept)."""
        out = []
        for line in list(self._lines())[:MOST_PLACES]:
            place = parse_place(line)
            if not place:
                continue
            if place["at"] is None:
                known = " ".join(place["address"].lower().split())
                with self._lock:
                    hit = self._found.get(known)
                if hit is None or (hit.get("missing") and self._clock() - float(hit.get("at") or 0) > 86400):
                    hit = self._look_up(place["address"])
                    if hit is not None:
                        with self._lock:
                            self._found[known] = hit
                            self._write(self.FOUND_FILE, self._found)
                if hit and not hit.get("missing"):
                    place["at"] = (float(hit["lat"]), float(hit["lon"]))
                    place["found"], place["exact"] = hit.get("found") or "", bool(hit.get("exact"))
                elif hit:
                    place["problem"] = "This address was not found. Check it in the admin page (Road)."
                else:
                    place["problem"] = "The address could not be looked up yet (it needs the TomTom key)."
            out.append(place)
        return out

    # ---- right now ------------------------------------------------------------------
    def _keep_for(self, way: str, now: datetime.datetime) -> int:
        minute = now.hour * 60 + now.minute
        travelling = now.weekday() < 5 and WINDOWS[way][0] - 60 <= minute <= WINDOWS[way][1] + 60
        if not travelling:
            return 20 * 60
        room = self._room()
        return 5 * 60 if room > 250 else 10 * 60 if room > 120 else 20 * 60

    def _ends(self, place: Dict[str, Any], way: str) -> Optional[Tuple[Tuple[float, float], Tuple[float, float]]]:
        home = self._home()
        if not home or not place.get("at"):
            return None
        return (home, place["at"]) if way == "to" else (place["at"], home)

    @staticmethod
    def _name(ends: Tuple[Tuple[float, float], Tuple[float, float]], way: str) -> str:
        (a, b) = ends
        return "%.4f,%.4f>%.4f,%.4f|%s" % (a[0], a[1], b[0], b[1], way)

    def live(self, place: Dict[str, Any], way: str) -> Optional[Dict[str, Any]]:
        """{at, routes} for this drive as it is now: fresh from memory, or asked again."""
        ends = self._ends(place, way)
        if not ends or not self._key():
            return None
        name, keep = self._name(ends, way), self._keep_for(way, self._now())
        with self._lock:
            hit = self._live.get(name)
        if hit and self._clock() - hit["at"] < keep:
            return hit
        with self._asking:
            with self._lock:
                hit = self._live.get(name)
            if hit and self._clock() - hit["at"] < keep:               # somebody else has just asked
                return hit
            routes = self._routes(ends[0], ends[1])
            if routes:
                hit = {"at": self._clock(), "routes": routes}
                with self._lock:
                    self._live[name] = hit
        return hit                                                    # the old answer, when no new one came

    # ---- the usual drive, learnt in the background ------------------------------------
    def usual(self, place: Dict[str, Any], way: str, weekday: int) -> Optional[List[List[float]]]:
        ends = self._ends(place, way)
        if not ends:
            return None
        name = "%s|%d" % (self._name(ends, way), weekday)
        with self._lock:
            hit = self._usual.get(name)
            fresh = bool(hit) and self._clock() - float(hit.get("at") or 0) < KEEP_USUAL
            if not fresh and self._key() and self._clock() - self._tried.get(name, -1e12) > self.TRY_AGAIN \
                    and not any(job[0] == name for job in self._todo):
                self._tried[name] = self._clock()
                self._todo.append((name, ends[0], ends[1], way, weekday))
            # (looked at every time: a curve added just as the last worker was leaving still gets one)
            if self._todo and self._background and (self._worker is None or not self._worker.is_alive()):
                self._worker = threading.Thread(target=self.learn, daemon=True, name="commute-usual")
                self._worker.start()
        return hit.get("slots") if hit else None

    def _day(self, weekday: int) -> datetime.datetime:
        """Midnight, as the wall clock shows it, of the next day of this weekday that is not today."""
        day = self._now().replace(hour=0, minute=0, second=0, microsecond=0, tzinfo=None) + datetime.timedelta(days=1)
        while day.weekday() != weekday:
            day += datetime.timedelta(days=1)
        return day

    def learn(self) -> None:
        """Work through the curves that are waiting, while the day's allowance has room."""
        while True:
            with self._lock:
                if not self._todo:
                    return
                name, a, b, way, weekday = self._todo[0]
            minutes = slots_of(way)
            slots: List[List[float]] = []
            if self._room() >= len(minutes) + self.RESERVE:
                day = self._day(weekday)
                for minute in minutes:
                    routes = self._routes(a, b, depart=self._local(day + datetime.timedelta(minutes=minute)), full=False)
                    if not routes:
                        break
                    slots.append([minute, round(routes[0]["seconds"])])
            with self._lock:
                self._todo.pop(0)
                if len(slots) == len(minutes):
                    self._usual[name] = {"at": self._clock(), "slots": slots}
                    self._write(self.USUAL_FILE, self._usual)

    # ---- what a page is told ----------------------------------------------------------
    def snapshot(self, way: str = "auto", price: Optional[float] = None, mpg: Optional[float] = None) -> Dict[str, Any]:
        now = self._now()
        minute = now.hour * 60 + now.minute
        # the day whose usual drive is shown: today; in the evening, the next working day; at the
        # weekend, Monday. Looking ahead, the drive that matters is the one to work.
        weekday, today = now.weekday(), True
        if weekday >= 5:
            weekday, today = 0, False
        elif minute >= EVENING:
            weekday, today = (weekday + 1 if weekday < 4 else 0), False
        natural = "to" if (not today or minute < TURNS_AT) else "home"
        way = way if way in ("to", "home") else natural
        out: Dict[str, Any] = {"way": way, "natural": natural, "live": bool(self._key()), "now_min": minute,
                               "day": DAYS[weekday], "day_is_today": today, "window": list(WINDOWS[way]), "slot": SLOT, "places": []}
        if not self._home():
            out["note"] = "The home position is not set."
            return out
        for place in self.places():
            entry: Dict[str, Any] = {"name": place["name"]}
            if place.get("problem") or not place.get("at"):
                entry["problem"] = place.get("problem") or "This place has no position yet."
                out["places"].append(entry)
                continue
            entry["at"] = [round(place["at"][0], 4), round(place["at"][1], 4)]
            if place.get("found"):
                entry["found"], entry["exact"] = place["found"], bool(place.get("exact"))
            hit = self.live(place, way)
            best = hit["routes"][0] if hit else None
            if best:
                entry.update({"minutes": best["minutes"], "miles": best["miles"], "via": best.get("via") or "",
                              "arrive": said_time(minute + best["seconds"] / 60.0), "age_s": int(max(0, self._clock() - hit["at"])),
                              "trouble": (best.get("trouble") or [])[:2], "line": best.get("line") or [],
                              "ways": [{"via": r.get("via") or "", "minutes": r["minutes"], "miles": r["miles"]} for r in hit["routes"][:3]]})
                if "usual_seconds" in best:
                    entry["usual"] = int(round(best["usual_seconds"] / 60))
                    entry["against_usual"] = int(round((best["seconds"] - best["usual_seconds"]) / 60))
                if "empty_seconds" in best:
                    entry["empty"] = int(round(best["empty_seconds"] / 60))
                if price and mpg and mpg > 0:
                    there_and_back = 2 * best["miles"]
                    entry["round_trip"] = {"miles": round(there_and_back), "dollars": round(there_and_back / mpg * price, 2)}
            slots = self.usual(place, way, weekday)
            if slots:
                entry["curve"] = [{"m": int(m), "at": said_time(m), "minutes": int(round(s / 60))} for m, s in slots]
                quick = min(slots, key=lambda pair: pair[1])
                slow = max(slots, key=lambda pair: pair[1])
                entry["quickest"] = {"m": int(quick[0]), "at": said_time(quick[0]), "minutes": int(round(quick[1] / 60))}
                entry["slowest"] = {"m": int(slow[0]), "at": said_time(slow[0]), "minutes": int(round(slow[1] / 60))}
                due = place.get("arrive") if way == "to" else None
                if due is not None:
                    found = leave_for(slots, due)
                    if found:
                        leave, seconds = found
                        heavier = 0
                        # today's traffic, when the time to leave is near: heavier than usual means leaving sooner
                        if today and best and "usual_seconds" in best and -20 <= leave - minute <= 90:
                            worse = best["seconds"] - best["usual_seconds"]
                            heavier = int(round(worse / 60.0)) if worse >= 90 else 0     # a few seconds are not news
                        entry["leave_by"] = {"m": leave - heavier, "at": said_time(leave - heavier), "for": said_time(due),
                                             "minutes": int(round(seconds / 60)) + heavier, "heavier": heavier}
                going = place.get("leave") if way == "home" else None
                if going is not None:
                    seconds = usual_at(slots, going)
                    entry["home_by"] = {"leave": said_time(going), "at": said_time(going + seconds / 60.0), "minutes": int(round(seconds / 60))}
            elif self._key():
                entry["learning"] = True
            out["places"].append(entry)
        if not out["places"]:
            out["note"] = "No places yet. Add them in the admin page, under Road."
        elif not out["live"]:
            out["note"] = "Drive times with live traffic need the TomTom key (admin page, under Road)."
        return out
