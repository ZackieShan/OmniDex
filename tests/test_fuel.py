"""Fill up now, or wait. The government's two price pages are stood in for by pages in the same
layout holding invented prices; nothing outside is asked."""
import datetime
import json
import logging
import os
import random
import threading
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import fuel  # noqa: E402
from fuel import Fuel, History, cents, outlook, read_daily, read_weekly  # noqa: E402

MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
LAST_MONDAY = datetime.date(2030, 6, 3)
DAY = datetime.timedelta(days=1)


def made_up(last=LAST_MONDAY, weeks=220, ending="flat", seed=3):
    """An invented history: wholesale wanders, the pump follows it late, and the last six weeks
    of wholesale go the way asked. Returns (pump by Monday, wholesale by trading day)."""
    rng = random.Random(seed)
    first = last - datetime.timedelta(weeks=weeks)
    spot, level, day, end = {}, 2.8, first - 30 * DAY, last + DAY
    while day <= end:
        if day.weekday() < 5:
            late = (end - day).days < 42
            level = max(1.6, level + ({"down": -0.012, "up": 0.012, "flat": 0.0}[ending] if late else 0.0) + rng.gauss(0, 0.0 if late else 0.02))
            spot[day] = round(level, 3)
        day += DAY
    days = sorted(spot)
    pump, price, week = {}, None, first
    while week <= last:
        near = [spot[d] for d in days if d <= week][-5:]
        want = sum(near) / len(near) + 0.90
        price = want if price is None else price + 0.3 * (want - price)
        pump[week] = round(price, 3)
        week += 7 * DAY
    return pump, spot


def weekly_page(pump):
    rows = {}
    for week, price in sorted(pump.items()):
        rows.setdefault((week.year, week.month), []).append("<td class='B5'>%02d/%02d&nbsp;</td> <td class='B3'>%.3f&nbsp;&nbsp;&nbsp;</td>" % (week.month, week.day, price))
    body = "".join("<tr> <td class='B6'>&nbsp;&nbsp;%d-%s</td> %s </tr>" % (y, MONTHS[m - 1], " ".join(cells + ["<td class='B5'>&nbsp;</td> <td class='B3'>&nbsp;</td>"] * (5 - len(cells))))
                   for (y, m), cells in sorted(rows.items()))
    return ("<html><title>Weekly Somewhere Regular Retail Gasoline Prices</title><table><tr><td>View History:</td><td>Weekly</td></tr></table>"
            "<table><tr><th>Year-Month</th><th>Week 1</th><th>Week 2</th></tr><tr><th>End Date</th><th>Value</th></tr>" + body +
            "</table><table><tr><td>Release Date: 6/4/2030</td></tr></table></html>")


def daily_page(spot):
    days = sorted(spot)
    monday, body = days[0] - days[0].weekday() * DAY, ""
    while monday <= days[-1]:
        friday = monday + 4 * DAY
        cells = "".join("<td class='B3'>%s</td>" % ("%.3f" % spot[monday + i * DAY] if monday + i * DAY in spot else "") for i in range(5))
        body += "<tr> <td class='B6'>&nbsp;&nbsp;%d %s-%2d to %s-%2d</td> %s </tr>" % (monday.year, MONTHS[monday.month - 1], monday.day, MONTHS[friday.month - 1], friday.day, cells)
        monday += 7 * DAY
    return "<html><table><tr><th>Week Of</th><th>Mon</th><th>Tue</th><th>Wed</th><th>Thu</th><th>Fri</th></tr>" + body + "</table></html>"


class Pages:
    """The two pages, made up: every address asked for, and what to answer."""

    def __init__(self, pump, spot):
        self.weekly, self.daily = weekly_page(pump), daily_page(spot)
        self.asked = []
        self.away = False

    def __call__(self, url):
        self.asked.append(url)
        if self.away:
            raise OSError("no answer")
        return self.weekly if url == fuel.RETAIL_URL else self.daily


# ---- reading the pages ---------------------------------------------------------------
def test_the_weekly_page_gives_a_price_for_each_monday():
    page = ("<table><tr><th>Year-Month</th><th>Week 1</th></tr>"
            "<tr><td class='B6'>&nbsp;&nbsp;2029-Dec</td><td>12/24&nbsp;</td><td>3.101&nbsp;&nbsp;</td><td>12/31&nbsp;</td><td>3.120</td><td>&nbsp;</td><td>&nbsp;</td></tr>"
            "<tr><td class='B6'>&nbsp;&nbsp;2030-Jan</td><td>01/07</td><td>3.140</td><td>01/14</td><td>NA</td><td>01/21</td><td>W</td><td>01/28</td><td>3.2</td></tr>"
            "<tr><td>Release Date: 1/29/2030</td></tr><tr><td>2030-Feb</td><td>02/31</td><td>3.300</td></tr></table>")
    got = read_weekly(page)
    assert got == {datetime.date(2029, 12, 24): 3.101, datetime.date(2029, 12, 31): 3.120, datetime.date(2030, 1, 7): 3.140,
                   datetime.date(2030, 1, 28): 3.2}                      # no figure, a withheld one and a day that does not exist: left out


def test_the_daily_page_gives_a_price_for_each_trading_day_across_a_new_year():
    page = ("<table><tr><th>Week Of</th><th>Mon</th><th>Tue</th><th>Wed</th><th>Thu</th><th>Fri</th></tr>"
            "<tr><td class='B6'>&nbsp;&nbsp;2029 Dec-31 to Jan- 4</td><td>2.001</td><td></td><td>2.003</td><td>2.004</td><td>2.005</td></tr>"
            "<tr><td>2030 Jan- 7 to Jan-11</td><td>2.011</td><td>2.012</td><td></td><td></td><td></td></tr>"
            "<tr><td>2030 Xyz- 7 to Xyz-11</td><td>9.999</td></tr></table>")
    got = read_daily(page)
    assert got == {datetime.date(2029, 12, 31): 2.001, datetime.date(2030, 1, 2): 2.003, datetime.date(2030, 1, 3): 2.004,
                   datetime.date(2030, 1, 4): 2.005, datetime.date(2030, 1, 7): 2.011, datetime.date(2030, 1, 8): 2.012}
    assert read_daily("") == {} and read_weekly("<p>the site is being worked on</p>") == {}


def test_a_made_up_history_reads_back_as_it_was_written():
    pump, spot = made_up()
    assert read_weekly(weekly_page(pump)) == pump
    assert read_daily(daily_page(spot)) == spot


# ---- the sums --------------------------------------------------------------------------
def test_wholesale_is_taken_as_the_mean_of_its_last_five_days():
    spot = {datetime.date(2030, 1, 7) + i * DAY: 2.0 + 0.1 * i for i in range(5)}       # Monday to Friday: 2.0 ... 2.4
    h = History({}, spot)
    assert abs(h.wholesale_by(datetime.date(2030, 1, 12)) - 2.2) < 1e-9
    assert h.wholesale_by(datetime.date(2030, 1, 10)) is None                           # four days known: not enough


def test_the_rule_needs_an_unbroken_run_of_weeks_and_wholesale_that_is_not_old():
    pump, spot = made_up()
    h = History(pump, spot)
    k = len(h.weeks) - 1
    assert h.signs(k) is not None and h.signs(0) is None
    holed = dict(pump)
    del holed[h.weeks[k - 1]]                                                           # last week's survey is missing
    assert History(holed, spot).signs(len(holed) - 1) is None
    old = {d: v for d, v in spot.items() if d < LAST_MONDAY - 20 * DAY}                 # wholesale stops three weeks back
    assert History(pump, old).signs(k) is None


def test_wholesale_falling_ahead_of_the_pump_says_wait():
    h = History(*made_up(ending="down"))
    said = outlook(h, LAST_MONDAY + 2 * DAY)
    assert said["verdict"] == "wait" and said["headline"] == "Wait if you can"
    assert said["guess"] <= -fuel.SPEAKS_AT and "lower in two weeks" in said["says"]
    assert said["signs"]["over"] > 0                                    # the gap is wider than usual
    assert any("wider than usual" in line for line in said["why"]) and len(said["why"]) <= 2
    assert said["worth"] == round(abs(said["guess"]) * 12, 2) and said["fill_gallons"] == 12


def test_wholesale_rising_ahead_of_the_pump_says_fill_up():
    said = outlook(History(*made_up(ending="up")), LAST_MONDAY + 2 * DAY)
    assert said["verdict"] == "fill" and said["headline"] == "Fill up now"
    assert "higher in two weeks" in said["says"] and said["guess"] >= fuel.SPEAKS_AT
    assert any("narrower than usual" in line or "rose" in line for line in said["why"])
    assert said["streak"]["way"] == "up" and said["streak"]["weeks"] >= 2


def test_nothing_moving_says_no_rush():
    said = outlook(History(*made_up(ending="flat")), LAST_MONDAY + 2 * DAY)
    assert said["verdict"] == "steady" and said["headline"] == "No rush either way"
    assert abs(said["guess"]) < fuel.SPEAKS_AT and said["why"]


def test_an_old_survey_or_no_wholesale_gives_no_word():
    pump, spot = made_up(ending="down")
    late = outlook(History(pump, spot), LAST_MONDAY + 30 * DAY)
    assert late["stale"] and late["verdict"] == "unknown" and "too old" in late["says"] and "guess" not in late
    bare = outlook(History(pump, {}), LAST_MONDAY + 2 * DAY)
    assert bare["verdict"] == "unknown" and bare["price"] == pump[LAST_MONDAY]          # the price is still said
    assert outlook(History({}, {}))["ok"] is False


def test_the_page_is_told_the_price_its_week_and_the_last_half_year():
    pump, spot = made_up(ending="down")
    said = outlook(History(pump, spot), LAST_MONDAY + 2 * DAY)
    assert said["price"] == pump[LAST_MONDAY] and said["week"] == "2030-06-03" and said["week_said"] == "Jun 3"
    assert said["change_week"] == round(pump[LAST_MONDAY] - pump[LAST_MONDAY - 7 * DAY], 3)
    assert len(said["chart"]["pump"]) == 27 and said["chart"]["pump"][-1] == ["2030-06-03", pump[LAST_MONDAY]]
    assert said["chart"]["wholesale"][0][0] >= said["chart"]["pump"][0][0]
    assert said["wholesale"]["day"] == max(spot).isoformat()
    assert said["year"]["low"] <= said["price"] <= said["year"]["high"]
    assert said["source"] == "U.S. Energy Information Administration"
    json.dumps(said)                                                    # all of it can be sent to a page


def test_the_record_counts_how_often_the_rule_was_right():
    h = History(*made_up(weeks=600, seed=11))
    record = h.record(10)
    spoke = record["wait"]["said"] + record["fill"]["said"]
    right = record["wait"]["right"] + record["fill"]["right"]
    assert spoke >= 20 and record["quiet"] > 0
    assert right >= 0.75 * spoke                                        # a pump that follows wholesale late is what the rule reads
    assert record["wait"]["right"] <= record["wait"]["said"] and record["fill"]["right"] <= record["fill"]["said"]
    short = History(*made_up(weeks=600, seed=11)).record(2)
    assert short["wait"]["said"] + short["fill"]["said"] + short["quiet"] < spoke + record["quiet"]


def test_cents_are_said_as_cents_and_dollars_as_dollars():
    assert cents(-0.186) == "19¢" and cents(0.05) == "5¢" and cents(1.25) == "$1.25" and cents(0.999) == "$1.00"


# ---- keeping it in hand ----------------------------------------------------------------
def kept(tmp_path, pages, now=None, today=None):
    clock = now or (lambda: 1_900_000_000.0)
    return Fuel(fetch=pages, clock=clock, path=str(tmp_path / "fuel.json"), today=lambda: today or (LAST_MONDAY + 2 * DAY))


def test_the_pages_are_read_kept_in_a_file_and_not_asked_for_again_soon(tmp_path):
    pump, spot = made_up(ending="down")
    pages = Pages(pump, spot)
    f = kept(tmp_path, pages)
    assert f.price() is None
    assert f.read_now() is True and pages.asked == [fuel.RETAIL_URL, fuel.SPOT_URL]
    said = f.snapshot()
    assert said["ok"] and said["verdict"] == "wait" and f.price() == pump[LAST_MONDAY]
    assert f.snapshot() is said and len(pages.asked) == 2              # worked out once, asked for once
    nobody = Pages(pump, spot)
    again = kept(tmp_path, nobody)                                      # after a restart: from the file, nobody asked
    assert again.snapshot()["price"] == pump[LAST_MONDAY] and nobody.asked == []


def test_a_page_is_never_kept_waiting_and_a_failed_read_keeps_the_old_prices(tmp_path, caplog):
    pump, spot = made_up(ending="down")
    pages, now = Pages(pump, spot), [1_900_000_000.0]
    f = kept(tmp_path, pages, now=lambda: now[0])
    f._reading = True                                                   # (as if the first read were still under way)
    assert f.snapshot() == {"ok": False, "reading": True, "why": "Reading the price history…"}
    f._reading = False
    assert f.read_now() and not f._due()
    now[0] += Fuel.FRESH + 1
    assert f._due()                                                     # eight hours on: time to look again
    pages.away = True
    with caplog.at_level(logging.WARNING):
        assert f.read_now() is False
    assert f.snapshot()["price"] == pump[LAST_MONDAY]                   # the old prices stand
    for _ in range(400):                                                # (asking for them began another read in the background: let it
        if not f._reading:                                              #  end, or what follows is a race against it on a busy box)
            break
        threading.Event().wait(0.01)
    assert "could not be read" in caplog.text
    f._tried_at = now[0]
    assert not f._due()                                                 # and it is not asked again at once
    now[0] += Fuel.AGAIN + 1
    assert f._due()


def test_a_page_that_holds_no_history_is_not_taken_in(tmp_path, caplog):
    pump, spot = made_up()
    pages = Pages(pump, spot)
    f = kept(tmp_path, pages)
    assert f.read_now()
    pages.weekly = "<html><p>This page has moved.</p></html>"
    with caplog.at_level(logging.WARNING):
        assert f.read_now() is False
    assert "did not hold a history" in caplog.text and f.price() == pump[LAST_MONDAY]


def test_the_route_answers_from_what_is_in_hand(tmp_path, monkeypatch):
    import api
    pump, spot = made_up(ending="up")
    f = kept(tmp_path, Pages(pump, spot))
    f.read_now()
    monkeypatch.setattr(api, "_fuel", f)
    said = api.api_fuel()
    assert said["verdict"] == "fill" and said["price"] == pump[LAST_MONDAY] and said["record"]["years"] == 10
