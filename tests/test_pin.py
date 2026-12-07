"""The grown-ups' PIN is the server's to know: it is kept in the settings, checked by the
server, and sent to no page. Every PIN here is made up."""
import asyncio
import json
import logging
import os
import re
import stat
import sys
from datetime import date, datetime
from pathlib import Path

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import api  # noqa: E402
import pin  # noqa: E402
from settings import SPEC, Settings, is_secret  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
MADE_UP = "2580"
ANOTHER = "135790"


class Clock:
    """A clock the test moves by hand."""
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


class Asked:
    """What a route is handed: a body, where it came from, and its headers. (The addresses in
    this file are the ones set aside for examples.)"""
    def __init__(self, body, host="192.0.2.7", headers=None, client=True):
        self.body_ = body
        self.client = type("Client", (), {"host": host})() if client else None
        self.headers = headers or {}

    async def json(self):
        if self.body_ is ValueError:
            raise ValueError("not JSON")
        return self.body_


# ---- the rule ---------------------------------------------------------------------

def test_the_days_date_can_be_the_pin():
    assert pin.by_date(date(2026, 12, 6)) == "0612" and pin.by_date(date(2027, 1, 9)) == "0901" and pin.by_date(date(2027, 10, 31)) == "3110"
    assert pin.pin_at(date(2026, 12, 6), False, MADE_UP) == MADE_UP          # the usual one, unless the house says otherwise
    assert pin.pin_at(date(2026, 12, 6), True, MADE_UP) == "0612"            # then the date, and the usual one no longer
    assert pin.pin_at(date(2027, 3, 4), False, "") == "" and pin.pin_at(date(2027, 3, 4), True, "") == "0403"   # none saved: none, but a date is always there
    assert pin.known(MADE_UP, False) == {"set": True, "digits": 4, "by_date": False}
    assert pin.known(ANOTHER, False)["digits"] == 6 and pin.known("", False) == {"set": False, "digits": 0, "by_date": False}
    assert MADE_UP not in json.dumps(pin.known(MADE_UP, False))               # what a page may know is not the PIN


# ---- kept in the settings, and shown to nobody ----------------------------------------------

def test_a_pin_is_four_to_eight_digits_and_nothing_else(tmp_path):
    kept = Settings(tmp_path / "settings.json")
    assert kept.set_many({"grownups_pin": MADE_UP}) == {"applied": {"grownups_pin": True}, "restart_required": False, "errors": {}}
    for not_one in ("258", "25a0", "123456789", " 25 80", "25.80", "-2580", "２５８０", True, 12.5, None, ["2580"]):
        said = kept.set_many({"grownups_pin": not_one})
        assert said["errors"] == {"grownups_pin": "expected 4 to 8 digits"} and said["applied"] == {}, not_one
        assert kept.get("grownups_pin") == MADE_UP                            # what was saved stands
    assert kept.set_many({"grownups_pin": "  " + ANOTHER + "\n"})["applied"] == {"grownups_pin": True} and kept.get("grownups_pin") == ANOTHER
    assert kept.set_many({"grownups_pin": ""})["applied"] == {"grownups_pin": False} and kept.get("grownups_pin") == ""   # empty takes it away


def test_a_saved_pin_is_shown_to_no_page(tmp_path):
    path = tmp_path / "settings.json"
    kept = Settings(path)
    spec = SPEC["grownups_pin"]
    assert is_secret("grownups_pin") and spec["type"] == "str" and spec["default"] == "" and spec["group"] == "Grown-ups" and not spec["restart"]
    assert [key for key in SPEC if SPEC[key]["group"] == "Grown-ups"][0] == "grownups_pin"       # first in its group on the admin page
    said = kept.set_many({"grownups_pin": MADE_UP, "games_locked": True})
    page, admin = kept.client_values(), kept.as_admin_payload()
    assert page["grownups_pin"] is True and page["games_locked"] is True       # a screen is told that one is saved
    item = {s["key"]: s for s in admin["spec"]}["grownups_pin"]
    assert item["secret"] is True and item["set"] is True and item["value"] == "" and item["digits"] is True and admin["values"]["grownups_pin"] == ""
    for sent in (said, page, admin):
        assert MADE_UP not in json.dumps(sent)
    assert stat.S_IMODE(path.stat().st_mode) == 0o600                          # the file is its owner's alone
    assert Settings(path).get("grownups_pin") == MADE_UP                       # and the server has it again after a restart


def test_a_spoiled_pin_on_file_is_not_used_and_not_written_to_the_log(tmp_path, caplog):
    path = tmp_path / "settings.json"
    path.write_text(json.dumps({"grownups_pin": "25-80", "games_locked": True}))
    with caplog.at_level(logging.WARNING):
        kept = Settings(path)
    assert kept.get("grownups_pin") == "" and kept.get("games_locked") is True
    assert "grownups_pin" in caplog.text and "25-80" not in caplog.text


# ---- right, wrong, and the rest after three wrong ones ----------------------------------------

def test_three_wrong_answers_and_nothing_is_looked_at_for_half_a_minute():
    clock = Clock()
    guard = pin.Guard(clock=clock)
    assert guard.check("a", MADE_UP, MADE_UP) == {"ok": True, "wait": 0}
    assert guard.check("a", "0000", MADE_UP) == {"ok": False, "wait": 0}
    assert guard.check("a", "0001", MADE_UP) == {"ok": False, "wait": 0}
    assert guard.check("a", "0002", MADE_UP) == {"ok": False, "wait": 30}      # the third in a row: it rests
    clock.now += 10
    assert guard.check("a", MADE_UP, MADE_UP) == {"ok": False, "wait": 20}     # even the right one is not looked at
    clock.now += 19.5
    assert guard.check("a", MADE_UP, MADE_UP) == {"ok": False, "wait": 1}
    clock.now += 0.6
    assert guard.check("a", MADE_UP, MADE_UP) == {"ok": True, "wait": 0}       # the rest is over
    # a right answer forgets the wrong ones before it
    for typed in ("0000", "0001", MADE_UP, "0002", "0003"):
        said = guard.check("a", typed, MADE_UP)
    assert said == {"ok": False, "wait": 0}
    assert guard.check("a", "0004", MADE_UP)["wait"] == 30


def test_one_screen_resting_does_not_stop_another():
    clock = Clock()
    guard = pin.Guard(clock=clock)
    for _ in range(3):
        guard.check("kitchen", "0000", MADE_UP)
    assert guard.check("kitchen", MADE_UP, MADE_UP)["ok"] is False
    assert guard.check("hall", MADE_UP, MADE_UP) == {"ok": True, "wait": 0}


def test_what_is_not_the_pin_is_never_right():
    guard = pin.Guard(tries=1000, clock=Clock())
    for typed in (None, 2580, 2580.0, True, "", " 2580", "2580 ", "25801", "258", "２５８０", "2580\n", ["2", "5", "8", "0"], {"pin": MADE_UP}, "x" * 5000):
        assert guard.check("a", typed, MADE_UP)["ok"] is False, typed
    for typed in ("", None, "0000", MADE_UP):                                  # with no PIN nothing is it, not even nothing
        assert guard.check("b", typed, "") == {"ok": False, "wait": 0}
    assert guard.check("a", MADE_UP, MADE_UP)["ok"] is True and guard.check("a", ANOTHER, ANOTHER)["ok"] is True


def test_no_more_than_so_many_addresses_are_remembered():
    clock = Clock()
    guard = pin.Guard(clock=clock)
    for n in range(pin.ADDRESSES + 150):
        clock.now += 1
        guard.check("address-%d" % n, "0000", MADE_UP)
    assert len(guard._seen) == pin.ADDRESSES
    assert "address-0" not in guard._seen and "address-%d" % (pin.ADDRESSES + 149) in guard._seen   # the ones longest unheard of went


# ---- over the routes --------------------------------------------------------------------------

def house(tmp_path, monkeypatch, today=datetime(2026, 12, 6, 15, 30)):
    kept = Settings(tmp_path / "settings.json")
    clock = Clock()
    monkeypatch.setattr(api, "settings", kept)
    monkeypatch.setattr(api, "_pin_guard", pin.Guard(clock=clock))
    monkeypatch.setattr(api, "datetime", type("Today", (), {"now": staticmethod(lambda: today)}))
    return kept, clock


def ask(typed, **more):
    return asyncio.run(api.api_pin_check(Asked({"pin": typed}, **more)))


def test_a_page_is_told_whether_there_is_a_pin_and_how_long_never_what(tmp_path, monkeypatch):
    kept, _ = house(tmp_path, monkeypatch)
    assert api.api_pin() == {"set": False, "digits": 0, "by_date": False}      # a fresh install: no PIN at all
    assert ask(MADE_UP) == {"ok": False, "wait": 0} and ask("") == {"ok": False, "wait": 0}
    asyncio.run(api.api_settings_save(Asked({"grownups_pin": MADE_UP})))
    assert api.api_pin() == {"set": True, "digits": 4, "by_date": False}
    for sent in (api.api_pin(), asyncio.run(api.api_settings()), asyncio.run(api.api_settings_admin())):
        assert MADE_UP not in json.dumps(sent)
    assert ask(MADE_UP) == {"ok": True, "wait": 0}
    kept.set_many({"grownups_pin": ANOTHER})
    assert api.api_pin()["digits"] == 6 and ask(MADE_UP)["ok"] is False and ask(ANOTHER)["ok"] is True


def test_the_server_rests_after_three_wrong_answers_whatever_the_page_does(tmp_path, monkeypatch):
    kept, clock = house(tmp_path, monkeypatch)
    kept.set_many({"grownups_pin": MADE_UP})
    assert [ask("7035")["wait"] for _ in range(3)] == [0, 0, 30]
    assert ask(MADE_UP) == {"ok": False, "wait": 30}                           # the right PIN, straight to the route: still no
    assert ask(MADE_UP, host="192.0.2.8") == {"ok": True, "wait": 0}        # another screen is not held up
    clock.now += 31
    assert ask(MADE_UP) == {"ok": True, "wait": 0}
    # what is not a body with a PIN in it is a wrong answer, not an error
    assert asyncio.run(api.api_pin_check(Asked(ValueError))) == {"ok": False, "wait": 0}
    assert asyncio.run(api.api_pin_check(Asked([MADE_UP]))) == {"ok": False, "wait": 0}
    assert asyncio.run(api.api_pin_check(Asked({"pin": MADE_UP, "more": 1}, client=False))) == {"ok": True, "wait": 0}


def test_where_the_house_says_so_the_pin_is_the_days_date(tmp_path, monkeypatch):
    kept, _ = house(tmp_path, monkeypatch, today=datetime(2026, 12, 6, 23, 59))
    kept.set_many({"grownups_pin": MADE_UP, "pin_by_date": True})
    assert api.api_pin() == {"set": True, "digits": 4, "by_date": True}
    assert ask(MADE_UP)["ok"] is False and ask("0612")["ok"] is True           # the date, and the usual one no longer
    kept.set_many({"grownups_pin": ""})
    assert api.api_pin()["set"] is True and ask("0612")["ok"] is True          # a date is always there
    kept.set_many({"pin_by_date": False})
    assert api.api_pin() == {"set": False, "digits": 0, "by_date": False}


def test_who_is_asking():
    assert api._asker(Asked({}, host="192.0.2.7", headers={"x-forwarded-for": "203.0.113.9"})) == "192.0.2.7"   # only this machine's own forwarder is believed
    assert api._asker(Asked({}, host="127.0.0.1", headers={"x-forwarded-for": "198.51.100.5, 127.0.0.1"})) == "198.51.100.5"
    assert api._asker(Asked({}, host="127.0.0.1")) == "127.0.0.1" and api._asker(Asked({}, client=False)) == "unknown"
    assert len(api._asker(Asked({}, host="::1", headers={"x-forwarded-for": "9" * 500}))) == 64


# ---- the pages ----------------------------------------------------------------------------------

def test_no_page_script_holds_a_pin_any_more():
    scripts = {path.name: path.read_text() for path in (ROOT / "static" / "js").glob("*.js")}
    assert "pin.js" in scripts and len(scripts) > 20
    for name, text in scripts.items():
        assert "ADMIN_PIN" not in text and "grownUpPin" not in text, name
        assert not re.search(r"(?i)pin\w*\s*[=:]\s*['\"]\d{4,8}['\"]", text), name          # no digits given to anything called a PIN
    for name in ("controls.js", "lock.js", "gamelock.js"):                                      # the three pads ask the server
        assert re.search(r"\.ask\(typed\)", scripts[name]) and "AWAY" in scripts[name], name
    assert "/api/pin/check" in scripts["pin.js"] and "'/api/pin'" in scripts["pin.js"]
    for page in ("index.html", "admin.html", "dex.html"):
        assert not re.search(r"(?i)pin\w*\s*[=:]\s*['\"]\d{4,8}['\"]", (ROOT / "templates" / page).read_text()), page
