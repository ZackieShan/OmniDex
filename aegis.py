"""Aegis link — borrow answers from the family's Aegis home server.

Aegis (https://github.com/ZackieShan/Aegis) keeps reference data on its own disk and works with
the internet down: NOAA tide stations it predicts from itself, sun and moon, a fishing and hunting
forecast, place names, ground heights. When the kiosk is told where Aegis is, it can

  * keep the tide on screen when NOAA's site cannot be reached (``tide()``),
  * show a fishing forecast for the Sound (``outdoor_times()``), and
  * show the household app drawer — one corner button with links to Aegis and the other apps in
    the house (``/aegis-drawer.js``; needs only the address, not the token).

Set both in ``.env`` (a blank address switches the link off):

    SKYDEX_AEGIS_URL=http://omarchy.your-tailnet.ts.net:7000
    SKYDEX_AEGIS_TOKEN=ody_…        # Aegis → Settings → API tokens → profile "reference" (read-only look-ups)

Read-only, standard library only, and every call fails soft: no Aegis, no change to the kiosk.
"""

from __future__ import annotations

import json
import logging
import os
import time
import urllib.parse
import urllib.request
from datetime import datetime
from typing import Any, Dict, Optional

logger = logging.getLogger(__name__)
FEET = 3.28084


class AegisClient:
    TIMEOUT = 6

    def __init__(self, url: Optional[str] = None, token: Optional[str] = None):
        self.url = (url if url is not None else os.environ.get("SKYDEX_AEGIS_URL", "")).strip().rstrip("/")
        self.token = (token if token is not None else os.environ.get("SKYDEX_AEGIS_TOKEN", "")).strip()
        self._kept: Dict[str, tuple] = {}

    @property
    def enabled(self) -> bool:
        return bool(self.url and self.token)

    def _get(self, path: str, params: Dict[str, Any], keep_seconds: int = 300) -> Optional[Dict[str, Any]]:
        if not self.enabled:
            return None
        address = f"{self.url}{path}?{urllib.parse.urlencode(params)}"
        kept = self._kept.get(address)
        if kept and time.time() - kept[0] < keep_seconds:
            return kept[1]
        try:
            request = urllib.request.Request(address, headers={"Authorization": f"Bearer {self.token}", "Accept": "application/json"})
            with urllib.request.urlopen(request, timeout=self.TIMEOUT) as answer:
                found = json.load(answer)
        except Exception as problem:                      # Aegis is off or away: the kiosk carries on without it
            logger.debug("Aegis did not answer %s: %s", path, problem)
            return None
        self._kept[address] = (time.time(), found)
        return found

    # ── tide, in the shape TideClient.fetch() gives ─────────────────────────

    def tide(self, place: str = "Bridgeport") -> Optional[Dict[str, Any]]:
        """The tide from Aegis's own prediction, shaped like the NOAA answer the screens already draw."""
        return tide_shape(self._get("/api/geo/tides", {"place": place, "days": 2}))

    # ── fishing and hunting forecast ───────────────────────────────────────

    def outdoor_times(self, activity: str = "saltwater", place: str = "home", days: int = 2) -> Optional[Dict[str, Any]]:
        """Each day's rating and best stretches (Aegis docs/outdoors.md), or None without Aegis."""
        return self._get("/api/geo/outdoor-times", {"activity": activity, "place": place, "days": days}, keep_seconds=1800)


def tide_shape(found: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    """Aegis's tide (metres, UTC) as the kiosk's tide (feet, local clock)."""
    if not found or not found.get("turns"):
        return None

    def local(stamp: str) -> datetime:
        return datetime.fromisoformat(stamp.replace("Z", "+00:00")).astimezone()

    events = [{"time": local(turn["time"]).strftime("%H:%M"), "type": "H" if turn["type"] == "high" else "L", "height_ft": round(turn["height"] * FEET, 3)}
              for turn in found["turns"][:4]]
    state = found.get("state") or "unknown"
    station = found.get("station") or {}
    height = found.get("height")
    return {"station_id": station.get("id", ""), "station_name": ", ".join(part for part in (station.get("name"), station.get("state")) if part) or "Unknown",
            "current_height_ft": round(height * FEET, 1) if height is not None else None, "tide_state": state,
            "next_high": next((event for event in events if event["type"] == "H"), None), "next_low": next((event for event in events if event["type"] == "L"), None),
            "predictions": events, "source": "aegis",
            "sea_condition": {"rising": "Incoming tide — currents strengthening", "falling": "Outgoing tide — currents strengthening"}.get(state, "")}
