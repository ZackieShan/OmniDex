"""Fill up now, or wait? What the pump price is likely to do in the next two weeks.

Nobody publishes the price at each station for free, so this does not say WHERE to buy. It says
WHEN, from two public series of the U.S. Energy Information Administration, read from its own
history pages (no key is needed):

  * the price at the pump: regular gasoline, New England average, surveyed every Monday
    (Connecticut is not surveyed on its own);
  * the wholesale price: New York Harbor regular gasoline, each trading day, published once a
    week.

The pump follows wholesale, late. A move in the wholesale price reaches the pumps over the
following weeks, so three things known today say where the pump price is heading:

  1. how the pump price itself moved last week (such moves carry on);
  2. how wholesale moved in the last week and the week before;
  3. the gap between pump and wholesale against its usual size over the past year: a gap wider
     than usual means the pumps have not yet passed a fall on, a narrower one that they have
     not yet caught up with a rise.

RULE weighs the three. The weights were fitted on the years 1994 to 2015 only and then tried
on the years after, which the fit never saw: when the rule expected a move of five cents or
more over two weeks, the price moved that way about nine times in ten (2016 to 2026: 102 of
119 rises, 121 of 130 falls). `record` works the same count out again from whatever history
is in hand, so the page can say how the rule has done lately instead of asking to be believed.

The size of the move is a rough figure (it is off by about nine cents as often as not); the
direction is the part to lean on. And which station is chosen matters more than the day: the
prices in one town differ by more than a week's move.
"""

from __future__ import annotations

import bisect
import datetime
import json
import logging
import os
import re
import threading
import time
import urllib.request
from typing import Any, Callable, Dict, List, Optional, Tuple

logger = logging.getLogger(__name__)

RETAIL_URL = "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=EMM_EPMR_PTE_R1X_DPG&f=W"
SPOT_URL = "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=EER_EPMRU_PF4_Y35NY_DPG&f=D"
WHERE = "New England average, regular"
SOURCE = "U.S. Energy Information Administration"

# last week's change at the pump, wholesale's change this week, wholesale's change the week
# before, how far the pump-to-wholesale gap is above its usual size: dollars a gallon each,
# giving the expected change at the pump over the next two weeks
RULE = (0.33, 0.32, 0.14, -0.23)
SPEAKS_AT = 0.05            # a smaller expected move than this is "no rush either way"
A_FILL = 12                 # gallons, for saying what a move is worth
MONTHS = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}
DAY = datetime.timedelta(days=1)


# ---- reading the two history pages -------------------------------------------------
def _cells(row: str) -> List[str]:
    return [re.sub(r"<[^>]+>", "", c).replace("&nbsp;", " ").strip()
            for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", row, re.S | re.I)]


def _rows(page: str) -> List[List[str]]:
    return [c for c in (_cells(row) for row in re.findall(r"<tr[^>]*>(.*?)</tr>", page or "", re.S | re.I)) if c]


def _price(text: str) -> Optional[float]:
    return float(text) if re.match(r"^\d{1,2}\.\d{1,3}$", text) else None


def read_weekly(page: str) -> Dict[datetime.date, float]:
    """The weekly page: a row for each month ("2026-Nov"), then up to five pairs of the week's
    date ("11/30") and its price."""
    out: Dict[datetime.date, float] = {}
    for c in _rows(page):
        m = re.match(r"^(\d{4})-([A-Z][a-z]{2})$", c[0])
        if not m:
            continue
        for when, value in zip(c[1::2], c[2::2]):
            d = re.match(r"^(\d\d)/(\d\d)$", when)
            price = _price(value)
            if d and price is not None:
                try:
                    out[datetime.date(int(m.group(1)), int(d.group(1)), int(d.group(2)))] = price
                except ValueError:
                    pass
    return out


def read_daily(page: str) -> Dict[datetime.date, float]:
    """The daily page: a row for each week ("2026 Mar-30 to Apr- 3"), then Monday to Friday."""
    out: Dict[datetime.date, float] = {}
    for c in _rows(page):
        m = re.match(r"^(\d{4}) ([A-Z][a-z]{2})-\s*(\d{1,2}) to [A-Z][a-z]{2}-\s*\d{1,2}$", c[0])
        if not m or m.group(2) not in MONTHS:
            continue
        try:
            monday = datetime.date(int(m.group(1)), MONTHS[m.group(2)], int(m.group(3)))
        except ValueError:
            continue
        for i, value in enumerate(c[1:6]):
            price = _price(value)
            if price is not None:
                out[monday + i * DAY] = price
    return out


# ---- the sums ----------------------------------------------------------------------
class History:
    """The two series, and what the rule makes of any week in them."""

    def __init__(self, retail: Dict[datetime.date, float], spot: Dict[datetime.date, float]):
        self.retail = retail
        self.spot = spot
        self.weeks = sorted(retail)
        self.days = sorted(spot)
        self._usual: Dict[int, Optional[float]] = {}

    def wholesale_by(self, day: datetime.date, n: int = 5) -> Optional[float]:
        """The mean of the last n wholesale prices dated on or before this day (one day's
        price jumps about; a week's worth is steadier)."""
        i = bisect.bisect_right(self.days, day)
        if i < n:
            return None
        return sum(self.spot[d] for d in self.days[i - n:i]) / n

    def _known(self, k: int) -> datetime.date:
        """What wholesale was published when week k's pump price was fresh: through the
        Tuesday after the survey, or less for the newest week."""
        tuesday = self.weeks[k] + DAY
        return min(tuesday, self.days[-1]) if self.days else tuesday

    def usual_gap(self, k: int) -> Optional[float]:
        """The middle one of the past year's gaps between pump and wholesale, before week k."""
        if k not in self._usual:
            past = []
            for j in range(max(0, k - 52), k):
                s = self.wholesale_by(self.weeks[j] + DAY)
                if s is not None:
                    past.append(self.retail[self.weeks[j]] - s)
            past.sort()
            self._usual[k] = past[len(past) // 2] if len(past) >= 40 else None
        return self._usual[k]

    def signs(self, k: int) -> Optional[Dict[str, float]]:
        """The numbers the rule goes by for week k, or None when the history around it has a
        hole (a missing week, wholesale prices that stop too early)."""
        if k < 1 or k >= len(self.weeks) or (self.weeks[k] - self.weeks[k - 1]).days != 7:
            return None
        week, known = self.weeks[k], self._known(k)
        if (week - known).days > 8:
            return None                                         # wholesale is more than a week behind the pump
        s0, s1, s2 = self.wholesale_by(known), self.wholesale_by(known - 7 * DAY), self.wholesale_by(known - 14 * DAY)
        usual = self.usual_gap(k)
        if None in (s0, s1, s2, usual):
            return None
        pump = self.retail[week]
        return {"pump_week": pump - self.retail[self.weeks[k - 1]], "wholesale_week": s0 - s1, "wholesale_before": s1 - s2,
                "gap": pump - s0, "usual_gap": usual, "over": (pump - s0) - usual, "wholesale": s0}

    @staticmethod
    def parts(signs: Dict[str, float]) -> Dict[str, float]:
        """What each thing known adds to the expected two-week change, in dollars a gallon."""
        return {"carry": RULE[0] * signs["pump_week"],
                "wholesale": RULE[1] * signs["wholesale_week"] + RULE[2] * signs["wholesale_before"],
                "gap": RULE[3] * signs["over"]}

    def guess(self, k: int) -> Optional[float]:
        signs = self.signs(k)
        return sum(self.parts(signs).values()) if signs else None

    def record(self, years: int = 10) -> Dict[str, Any]:
        """How the rule would have done over the last so-many years of this history: each time
        it expected a move of SPEAKS_AT or more, did the pump price move that way over the next
        two weeks?"""
        out = {"years": years, "wait": {"said": 0, "right": 0}, "fill": {"said": 0, "right": 0}, "quiet": 0}
        if len(self.weeks) < 60:
            return out
        since = self.weeks[-1] - datetime.timedelta(days=round(365.25 * years))
        for k in range(1, len(self.weeks) - 2):
            week = self.weeks[k]
            if week < since or (self.weeks[k + 2] - week).days != 14:
                continue
            g = self.guess(k)
            if g is None:
                continue
            moved = self.retail[self.weeks[k + 2]] - self.retail[week]
            if g <= -SPEAKS_AT:
                out["wait"]["said"] += 1
                out["wait"]["right"] += 1 if moved < 0 else 0
            elif g >= SPEAKS_AT:
                out["fill"]["said"] += 1
                out["fill"]["right"] += 1 if moved > 0 else 0
            else:
                out["quiet"] += 1
        return out


def cents(dollars: float) -> str:
    """0.123 -> "12¢"; a dollar or more is said in dollars."""
    c = abs(dollars) * 100
    return ("$%.2f" % abs(dollars)) if c >= 99.5 else ("%d¢" % round(c))


def _long(day: datetime.date) -> str:
    return "%s %d" % (day.strftime("%b"), day.day)


def outlook(history: History, today: Optional[datetime.date] = None) -> Dict[str, Any]:
    """Everything the page says, from the history in hand."""
    weeks, retail = history.weeks, history.retail
    if len(weeks) < 60:
        return {"ok": False, "why": "The price history has not been read yet."}
    today = today or datetime.date.today()
    k = len(weeks) - 1
    week, pump = weeks[k], retail[weeks[k]]
    out: Dict[str, Any] = {"ok": True, "where": WHERE, "source": SOURCE, "price": round(pump, 3), "week": week.isoformat(),
                           "week_said": _long(week), "fill_gallons": A_FILL}
    out["change_week"] = round(pump - retail[weeks[k - 1]], 3)
    out["change_month"] = round(pump - retail[weeks[k - 4]], 3)

    # how many weeks running it has gone the same way
    way, run = (1 if out["change_week"] > 0 else -1 if out["change_week"] < 0 else 0), 0
    for j in range(k, 0, -1):
        step = retail[weeks[j]] - retail[weeks[j - 1]]
        if way == 0 or step * way <= 0:
            break
        run += 1
    out["streak"] = {"way": "up" if way > 0 else "down" if way < 0 else "flat", "weeks": run}

    # where it stands in the past year
    year = weeks[max(0, k - 52):k + 1]
    low, high = min(year, key=lambda w: retail[w]), max(year, key=lambda w: retail[w])
    out["year"] = {"low": round(retail[low], 3), "low_week": _long(low), "high": round(retail[high], 3), "high_week": _long(high)}
    since = None
    for j in range(k - 1, -1, -1):                              # the last week it was this cheap, or this dear
        if way < 0 and retail[weeks[j]] <= pump:
            since = ("lowest", weeks[j], k - j)
            break
        if way > 0 and retail[weeks[j]] >= pump:
            since = ("highest", weeks[j], k - j)
            break
    if since and since[2] >= 8:
        out["since"] = "The %s since %s %d." % (since[0], since[1].strftime("%B"), since[1].year) if since[2] >= 26 \
            else "The %s in %d weeks." % (since[0], since[2])

    if history.days:
        newest = history.days[-1]
        out["wholesale"] = {"price": round(history.spot[newest], 3), "day": newest.isoformat(), "day_said": _long(newest)}

    # the last half year, for the picture: the pump each week, wholesale each trading day
    first = weeks[max(0, k - 26)]
    out["chart"] = {"pump": [[w.isoformat(), round(retail[w], 3)] for w in weeks[max(0, k - 26):]],
                    "wholesale": [[d.isoformat(), round(history.spot[d], 3)] for d in history.days[bisect.bisect_left(history.days, first):]]}

    out["record"] = history.record()
    out["stale"] = (today - week).days > 16                    # a survey is out every week: two missed is old
    signs = history.signs(k)
    if out["stale"] or signs is None:
        out.update({"verdict": "unknown", "headline": "No word this week",
                    "says": ("The last price survey is from %s: too old to go by." % _long(week)) if out["stale"]
                    else "The wholesale prices are not in hand, so there is nothing to go by."})
        return out

    parts = history.parts(signs)
    guess = sum(parts.values())
    out["guess"] = round(guess, 3)
    out["worth"] = round(abs(guess) * A_FILL, 2)
    out["signs"] = {name: round(value, 3) for name, value in signs.items()}
    if guess <= -SPEAKS_AT:
        out.update({"verdict": "wait", "headline": "Wait if you can",
                    "says": "The pump price is likely to be about %s lower in two weeks." % cents(guess)})
    elif guess >= SPEAKS_AT:
        out.update({"verdict": "fill", "headline": "Fill up now",
                    "says": "The pump price is likely to be about %s higher in two weeks." % cents(guess)})
    else:
        out.update({"verdict": "steady", "headline": "No rush either way",
                    "says": "The pump price is not likely to move much in the next two weeks."})

    # why: the things that push the way the guess goes, the strongest first
    said = {
        "gap": ("Wholesale gasoline has fallen further than the pumps have passed on: the gap between the two is %s wider than usual."
                if signs["over"] > 0 else
                "Wholesale gasoline has risen more than the pumps have caught up with: the gap between the two is %s narrower than usual.")
               % cents(signs["over"]),
        "wholesale": "Wholesale %s %s in the last week." % ("rose" if signs["wholesale_week"] > 0 else "fell", cents(signs["wholesale_week"])),
        "carry": "The pump price %s %s last week, and such moves tend to carry on." % ("rose" if signs["pump_week"] > 0 else "fell", cents(signs["pump_week"])),
    }
    toward = [name for name in sorted(parts, key=lambda n: -abs(parts[n]))
              if abs(parts[name]) >= 0.01 and (parts[name] > 0) == (guess > 0)]
    if out["verdict"] == "steady":
        up = [n for n in parts if parts[n] >= 0.01]
        down = [n for n in parts if parts[n] <= -0.01]
        out["why"] = ["Nothing is pushing the price hard either way."] if not (up and down) else \
            [said[max(up, key=lambda n: parts[n])], "Against that: " + said[min(down, key=lambda n: parts[n])][0].lower() + said[min(down, key=lambda n: parts[n])][1:]]
    else:
        out["why"] = [said[name] for name in toward[:2]]
    return out


# ---- keeping the history in hand ------------------------------------------------------
class Fuel:
    """Reads the two pages now and then (they change once a week), keeps what they said in a
    small file, and answers from that. A page is never kept waiting for the fetch."""

    PATH = os.path.expanduser("~/.skydex/fuel.json")
    FRESH = 8 * 3600            # look again this long after a good read
    AGAIN = 3600                # and this long after a failed one

    def __init__(self, fetch: Optional[Callable[[str], str]] = None, clock: Callable[[], float] = time.time,
                 path: Optional[str] = None, today: Optional[Callable[[], datetime.date]] = None):
        self._fetch = fetch or self._get
        self._clock = clock
        self._today = today or datetime.date.today
        self._path = path or self.PATH
        self._lock = threading.Lock()
        self._history: Optional[History] = None
        self._read_at = 0.0             # when the pages were last read well
        self._tried_at = -1e12          # when a read was last started
        self._reading = False
        self._made: Optional[Tuple[Tuple[Any, ...], Dict[str, Any]]] = None
        self._load()

    @staticmethod
    def _get(url: str) -> str:
        req = urllib.request.Request(url, headers={"User-Agent": "SkyDex/1.0"})
        with urllib.request.urlopen(req, timeout=40) as resp:
            return resp.read(4_000_000).decode("utf-8", "replace")

    def _load(self) -> None:
        try:
            with open(self._path, "r", encoding="utf-8") as f:
                kept = json.load(f)
            retail = {datetime.date.fromisoformat(d): float(v) for d, v in kept["pump"]}
            spot = {datetime.date.fromisoformat(d): float(v) for d, v in kept["wholesale"]}
            if len(retail) >= 60:
                self._history, self._read_at = History(retail, spot), float(kept.get("at") or 0)
        except (OSError, ValueError, TypeError, KeyError):
            pass

    def _keep(self, history: History) -> None:
        try:
            os.makedirs(os.path.dirname(self._path), exist_ok=True)
            part = self._path + ".part"
            with open(part, "w", encoding="utf-8") as f:
                json.dump({"at": self._read_at, "pump": [[d.isoformat(), history.retail[d]] for d in history.weeks],
                           "wholesale": [[d.isoformat(), history.spot[d]] for d in history.days]}, f)
            os.replace(part, self._path)
        except OSError:
            pass

    def read_now(self) -> bool:
        """Fetch both pages and take them in. False when either could not be read, or did not
        hold a history (the old one is kept)."""
        try:
            retail, spot = read_weekly(self._fetch(RETAIL_URL)), read_daily(self._fetch(SPOT_URL))
        except Exception as e:
            logger.warning("fuel prices: could not be read (%s)", type(e).__name__)
            retail, spot = {}, {}
        good = len(retail) >= 60 and len(spot) >= 300
        if not good and (retail or spot):
            logger.warning("fuel prices: the pages did not hold a history (%d weeks, %d days)", len(retail), len(spot))
        with self._lock:
            if good:
                self._history, self._read_at, self._made = History(retail, spot), self._clock(), None
                self._keep(self._history)
            self._reading = False
        return good

    def _due(self) -> bool:
        now = self._clock()
        if self._reading or now - self._tried_at < self.AGAIN:
            return False
        return self._history is None or now - self._read_at >= self.FRESH

    def snapshot(self) -> Dict[str, Any]:
        with self._lock:
            start = self._due()
            if start:
                self._reading, self._tried_at = True, self._clock()
            history = self._history
        if start:
            threading.Thread(target=self.read_now, daemon=True, name="fuel-prices").start()
        if history is None:
            return {"ok": False, "reading": True, "why": "Reading the price history…"}
        today = self._today()
        mark = (id(history), today)
        with self._lock:
            if self._made and self._made[0] == mark:
                return self._made[1]
        made = outlook(history, today)
        made["read"] = datetime.datetime.fromtimestamp(self._read_at).strftime("%b %d") if self._read_at else ""
        with self._lock:
            self._made = (mark, made)
        return made

    def price(self) -> Optional[float]:
        """The newest pump price in hand, for working out what a drive costs. None: none yet."""
        with self._lock:
            history = self._history
        return history.retail[history.weeks[-1]] if history and history.weeks else None
