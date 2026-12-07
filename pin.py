"""The grown-ups' PIN: what it is at a moment, and whether what was typed is it.

The PIN opens the Admin Panel from a screen's menu, wakes a sleeping screen and opens the
games. It is kept in the settings (`grownups_pin`, write-only) and is sent to no page: a page
is told only whether there is one and how many digits it has, and asks here whether what was
typed on its number pad is right. Where the house has switched that on (`pin_by_date`), the
PIN is the day's date instead: day, then month.

Three wrong answers in a row from one address, and for half a minute nothing from that address
is looked at, right or wrong. A right answer forgets the wrong ones before it.

It is a lock for children, not security: whoever can reach the server on the home network can
reach its admin routes without any PIN, as before.
"""
from __future__ import annotations

import hmac
import math
import threading
import time
from datetime import date
from typing import Any, Callable, Dict, List

TRIES = 3              # wrong answers in a row before the rest
REST = 30.0            # seconds of rest
ADDRESSES = 200        # how many addresses' wrong answers are remembered at once
LONGEST = 8            # the most digits a PIN has


def by_date(day: date) -> str:
    """The day's date as a PIN: day, then month. On the 6th of December it is 0612."""
    return f"{day.day:02d}{day.month:02d}"


def pin_at(day: date, date_on: bool, usual: str) -> str:
    """The PIN on a given day: the usual one or, where the house has switched that on, the date.
    '' when there is none."""
    return by_date(day) if date_on else (usual or "")


def known(pin: str, date_on: bool) -> Dict[str, Any]:
    """What a page may know of the PIN: whether there is one, how many digits, whether it is the date."""
    return {"set": bool(pin), "digits": len(pin), "by_date": bool(date_on)}


class Guard:
    """Says whether what was typed is the PIN, and counts the wrong answers by address."""

    def __init__(self, tries: int = TRIES, rest: float = REST, clock: Callable[[], float] = time.monotonic):
        self.tries = tries
        self.rest = rest
        self._clock = clock
        self._lock = threading.Lock()
        self._seen: Dict[str, List[float]] = {}        # address -> [wrong answers in a row, rests until, last heard of]

    def check(self, who: str, typed: Any, pin: str) -> Dict[str, Any]:
        """{"ok": it is the PIN, "wait": seconds for which nothing more from this address is looked at}."""
        now = self._clock()
        with self._lock:
            row = self._seen.get(who)
            if row and row[1] > now:                                    # resting: nothing is looked at, right or wrong
                row[2] = now
                return {"ok": False, "wait": int(math.ceil(row[1] - now))}
            if not pin:                                                 # no PIN: nothing typed can be it
                return {"ok": False, "wait": 0}
            right = (isinstance(typed, str) and 0 < len(typed) <= LONGEST and typed.isascii() and typed.isdigit()
                     and hmac.compare_digest(typed.encode(), pin.encode()))
            if right:
                self._seen.pop(who, None)
                return {"ok": True, "wait": 0}
            if row is None:
                row = self._seen[who] = [0, 0.0, now]
                self._tidy()
            row[0] += 1
            row[2] = now
            if row[0] < self.tries:
                return {"ok": False, "wait": 0}
            row[0], row[1] = 0, now + self.rest
            return {"ok": False, "wait": int(math.ceil(self.rest))}

    def _tidy(self) -> None:
        """Keep no more addresses than ADDRESSES: the ones longest unheard of go first."""
        if len(self._seen) <= ADDRESSES:
            return
        for who in sorted(self._seen, key=lambda w: self._seen[w][2])[:len(self._seen) - ADDRESSES]:
            del self._seen[who]
