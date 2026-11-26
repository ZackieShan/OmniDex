"""Is this the route this aircraft is flying?

A flight's origin and destination come from a lookup by callsign (adsbdb). The same flight
number is reused — by another airline division, on another continent, on another day — so the
lookup sometimes returns a route that the aircraft in front of you cannot be on: a jet caught
over Connecticut "flying San Juan to St Barthélemy". Wrong routes then show on the plane's page,
count toward route statistics, and get retold as fact by the AI card.

The test is geometric and deliberately loose: flying origin → where the aircraft is now →
destination must not be a big detour compared with flying origin → destination directly.
Airliners wander from the great circle (weather, tracks, holding), so a quarter extra plus
150 miles is allowed. What fails is the clearly impossible.

    plausible((18.44, -66.00), (17.90, -62.84), 41.16, -73.12)   False   (San Juan → St Barts, seen from Connecticut)
    plausible((42.75, -73.80), (41.07, -73.71), 41.16, -73.12)   True    (Albany → White Plains)
"""

from __future__ import annotations

import math
from typing import Any, Dict, Optional, Tuple

SLACK = 1.25          # how much longer than direct the trip may be by way of the aircraft
MARGIN_MILES = 150.0  # plus this much, for holding, vectoring and short hops

Point = Tuple[float, float]


def miles(a: Point, b: Point) -> float:
    lat1, lon1, lat2, lon2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    half = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 3958.8 * 2 * math.asin(min(1.0, math.sqrt(half)))


def plausible(origin: Optional[Point], dest: Optional[Point], lat: Optional[float], lon: Optional[float]) -> Optional[bool]:
    """Could an aircraft at (lat, lon) be flying origin → dest? None when it cannot be judged
    (a position is missing): an unjudged route is left alone, never thrown away."""
    if origin is None or dest is None or lat is None or lon is None:
        return None
    here = (float(lat), float(lon))
    direct = miles(origin, dest)
    by_way_of_here = miles(origin, here) + miles(here, dest)
    return by_way_of_here <= direct * SLACK + MARGIN_MILES


def _point(route: Dict[str, Any], end: str, airports: Any = None) -> Optional[Point]:
    lat, lon = route.get(f"{end}_lat"), route.get(f"{end}_lon")
    if lat is None or lon is None:
        code = route.get(f"{end}_icao") or route.get(f"{end}_airport")
        found = airports.resolve(code) if (airports is not None and code) else None
        if not found or found.get("lat") is None or found.get("lon") is None:
            return None
        lat, lon = found["lat"], found["lon"]
    try:
        return float(lat), float(lon)
    except (TypeError, ValueError):
        return None


def checked(route: Optional[Dict[str, Any]], lat: Optional[float], lon: Optional[float], airports: Any = None) -> Dict[str, Any]:
    """The route if this aircraft could be on it; without its origin and destination if it could not.

    ``route`` is what ``AdsbdbClient.lookup_callsign`` returns (it carries the airports' positions),
    or any dict with ``origin_icao`` / ``dest_icao`` when ``airports`` (an AirportResolver) is given.
    The airline, which belongs to the callsign rather than the route, is kept either way.
    """
    if not route:
        return {}
    verdict = plausible(_point(route, "origin", airports), _point(route, "dest", airports), lat, lon)
    if verdict is False:
        return {key: value for key, value in route.items() if not key.startswith(("origin_", "dest_"))}
    return route
