"""Tune Builder: what a tune is on the page (static/js/tunes.js, run under Node) and what the
server keeps of it (tunes.py). The players here are made up."""
import asyncio
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import api  # noqa: E402
import tunes  # noqa: E402
from database import Database  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")
PLAYERS = [{"name": "Kid 1", "age": 5, "boosts": {}}, {"name": "Kid 2", "age": 8, "boosts": {}}, {"name": "Grown-up", "age": 40, "boosts": {}}]

A_TUNE = {"tempo": 100, "length": 16, "notes": [[8, 67, "box"], [0, 60, "piano"], [0, 64, "piano"]], "drums": [[4, "boom"], [0, "tick"]]}
MADE_PLAIN = {"v": 1, "tempo": 100, "length": 16, "notes": [[0, 60, "piano"], [0, 64, "piano"], [8, 67, "box"]], "drums": [[0, "tick"], [4, "boom"]]}


@pytest.fixture(scope="module")
def page():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "quiz_harness.js"), json.dumps(PLAYERS)], capture_output=True, text=True, timeout=180)
    assert done.returncode == 0, done.stderr[-800:]
    got = json.loads(done.stdout)
    assert got["errors"] == [], got["errors"][:6]          # every tune of the songbook on its sheet, every phrase marked as it should be
    return got["tunes"]


class Sent:
    def __init__(self, body):
        self.body_ = body

    async def json(self):
        return self.body_


# ---- the page: the sheet, the songbook, the clock, Copy Cat -----------------------------------

def test_it_is_a_game_for_one_from_three_up_with_four_steps(page):
    words = page["game"].pop("blurb")
    assert page["game"] == {"subject": "world", "min": 3, "max": 14, "steps": [3, 6, 9, 12], "two": False, "party": False}
    assert 40 <= words <= 95                                      # the line on its tile is short: a long one makes the shelf of games taller
    assert page["builder"] is True                               # the screen's file loads where there is no screen
    assert "tunes" in api.GAMES                                   # and its score can be kept


def test_the_sheet_grows_with_the_level(page):
    levels = page["levels"]
    for level in ("3", "4"):                                      # five notes that never clash, and the C above; eight big steps
        assert (levels[level]["per"], levels[level]["rows"], levels[level]["pages"]) == (8, 6, 2)
    assert (levels["5"]["per"], levels["5"]["rows"], levels["5"]["pages"]) == (8, 8, 4)          # the whole scale
    for level in ("3", "4", "5"):
        assert levels[level]["small"] is True and levels[level]["drums"] == ["tick", "boom"] and levels[level]["voices"] == ["piano", "box", "robot"]
    for level in ("6", "7", "8"):
        assert (levels[level]["per"], levels[level]["rows"], levels[level]["pages"], len(levels[level]["voices"])) == (16, 10, 2, 5)
    for level in ("9", "10", "11"):
        assert (levels[level]["per"], levels[level]["rows"], levels[level]["pages"], len(levels[level]["voices"])) == (16, 12, 4, 6)
    for level in ("12", "13", "14"):
        assert (levels[level]["pages"], levels[level]["sharps"]) == (8, True)
    assert all(row["low"] == 60 and row["high"] in (72, 76, 79) for row in levels.values())
    assert all(row["sharps"] is False and row["small"] is (int(level) <= 5) for level, row in levels.items() if int(level) < 12)
    assert all(len(row["drums"]) == 3 for level, row in levels.items() if int(level) >= 6)
    # a sheet never has more steps than a tune may have
    assert all(row["per"] * row["pages"] <= page["limits"]["steps"] for row in levels.values())


def test_the_songbook_is_old_tunes_written_out_in_full_bars(page):
    songs = {song["id"]: song for song in page["songs"]}
    assert list(songs) == ["rain", "buns", "lune", "lamb", "scale", "star", "joy", "bridge", "farm", "sleigh", "brother", "doodle", "elise"]
    # how each begins: a slip of the pen in a tune shows here
    assert songs["buns"]["opens"] == "E4 D4 C4 E4 D4 C4 C4" and songs["lamb"]["opens"] == "E4 D4 C4 D4 E4 E4 E4"
    assert songs["star"]["opens"] == "C4 C4 G4 G4 A4 A4 G4" and songs["joy"]["opens"] == "E4 E4 F4 G4 G4 F4 E4"
    assert songs["bridge"]["opens"] == "G4 A4 G4 F4 E4 F4 G4" and songs["brother"]["opens"] == "G4 A4 B4 G4 G4 A4 B4"
    assert songs["elise"]["opens"] == "E5 D♯5 E5 D♯5 E5 B4 D5" and songs["doodle"]["sharps"] == 3 and songs["elise"]["sharps"] == 5
    assert [songs[s]["steps"] for s in ("rain", "buns", "lamb", "star", "elise")] == [16, 32, 64, 96, 48]
    for song in songs.values():
        assert song["steps"] % 8 == 0 and song["steps"] <= page["limits"]["steps"] and song["notes"] >= 12, song
        assert page["limits"]["low"] <= song["low"] <= song["high"] <= page["limits"]["high"], song
        assert (song["sharps"] == 0) or song["from"] >= 12, song                 # a sharp only where the sheet has the black keys
    # the smallest are offered what their five notes can play; nobody loses a tune by growing
    levels = page["levels"]
    assert levels["3"]["songs"] == ["rain", "buns", "lune", "lamb"] and len(levels["5"]["songs"]) == 10 and len(levels["6"]["songs"]) == 11 and len(levels["12"]["songs"]) == 13
    for level in range(4, 15):
        assert set(levels[str(level - 1)]["songs"]) <= set(levels[str(level)]["songs"])


def test_a_tune_is_made_plain_and_what_is_not_a_tune_is_turned_away(page):
    plain = page["plain"]
    # in order, one note a square (a sharp lies in its plain note's square), nothing else
    assert plain["kept"] == {"v": 1, "tempo": 100, "length": 16, "notes": [[0, 60, "piano"], [0, 64, "piano"], [8, 67, "box"]], "drums": [[0, "clap"], [0, "tick"], [4, "boom"]]}
    assert plain["refused"] == [True] * 18
    assert plain["tempo"] == [220, 50, 100]                      # a pace out of range is brought into it; no pace is walking pace
    assert page["columns"] == [[2, "clap+tick"], [0, ""], [0, ""], [0, ""], [0, "boom"], [0, ""], [0, ""], [0, ""], [1, ""]]


def test_a_square_holds_one_note_and_a_page_that_is_not_empty_stays(page):
    assert page["edits"] == [True, True, 1, '[0,61,"box"]', False, False, False, False, True, False, True, True, False, '[0,61,"box"]', None, True]
    assert page["pages"] == [True, 16, False, True, False, True, True, 8, False]
    # a tune with high notes, a sharp and a clap is not cut to a small sheet: the sheet is made bigger
    assert page["wide"] == {"rows": 10, "high": 76, "drums": ["clap", "tick", "boom"], "pages": 4, "per": 8}
    assert page["fitted"] == [32, 16, None]                      # three bars are given a fourth where a page is two
    assert page["names"] == ["C4", "C♯4", "G5", "C", 60, 64, True, False, False, False, 440, 261.63]
    assert page["covers"] == [16, 16] and page["marks"] == ["circle", "diamond", "plus", "square", "triangle", "hexagon"]


def test_the_clock_hands_out_every_step_once_and_keeps_the_beat(page):
    assert page["seconds"][:3] == [0.5, 0.3, 0.25]               # half a beat to a step
    assert page["seconds"][3] == 0.6 and round(page["seconds"][4], 4) == 0.1364    # and no slower or faster than the sheet allows
    first, again, later, new_pace, next_one = page["asked"]
    assert first == [[0, 10], [1, 10.25], [2, 10.5]] and again == [] and later == [[3, 10.75], [4, 11]]
    assert new_pace == [[5, 11.25], [6, 11.75], [7, 12.25]] and next_one == [8, 12.75]     # a new pace holds from the next step
    assert page["drift"] == [2000, True]                         # ten minutes on, the two-thousandth step is where it belongs


def test_copy_cat_is_built_for_each_level_and_marked_fairly(page):
    copy = page["copy"]
    assert [copy[str(level)]["count"] for level in range(3, 15)] == [[3], [3], [4], [4], [5], [5], [5], [6], [6], [7], [7], [8]]
    assert [copy[str(level)]["show"] for level in range(3, 15)] == ["stay"] * 3 + ["while"] * 3 + ["ear"] * 6
    assert all(copy[str(level)]["given"] is (level >= 9) and copy[str(level)]["small"] is (level <= 5) for level in range(3, 15))
    assert all(copy[str(level)]["length"] == (16 if level >= 12 else 8) for level in range(3, 15))
    # at the top every phrase has a leap and a rest in it; below, none has a leap
    assert all(copy[str(level)]["leaps"] == 200 and copy[str(level)]["rests"] == 200 for level in (12, 13, 14))
    assert all(copy[str(level)]["leaps"] == 0 for level in range(3, 12))
    points = page["points"]
    assert points["small"] == [100, 70, 50, 50]                   # a small player is never left with nothing
    assert points["big"] == [100, 70, 40] and points["gaveUp"] == [0, 13, 25, 25] and points["score"] == [65, 0]
    assert page["limits"]["rounds"] == 5 and page["limits"]["tries"] == 3


def test_a_tune_that_was_only_built_is_measured_kindly(page):
    nothing, one_note, a_song, a_full_one = page["meter"]
    assert nothing == 0 and 40 <= one_note < 60 and one_note < a_song < a_full_one == 100


# ---- the server: what is kept ---------------------------------------------------------------------

def test_the_server_and_the_page_mean_the_same_by_a_tune(page):
    limits = page["limits"]
    assert (tunes.LOW, tunes.HIGH, tunes.BAR, tunes.STEPS_MOST, tunes.NOTES_MOST, tunes.HITS_MOST) == (limits["low"], limits["high"], limits["bar"], limits["steps"], limits["notes"], limits["hits"])
    assert list(tunes.TEMPO) == limits["tempo"] and list(tunes.VOICES) == page["voices"] and list(tunes.DRUMS) == page["drums"]
    for song in page["book"]:                                     # every tune of the songbook is one the server would keep, as it is
        assert tunes.tune(song) == song
    assert tunes.tune(page["plain"]["kept"]) == page["plain"]["kept"]


def test_what_a_page_sends_is_made_plain_before_it_is_kept():
    assert tunes.tune(A_TUNE) == MADE_PLAIN
    assert tunes.kept({"cover": "🚀", "tune": A_TUNE, "name": "Kid 1", "extra": "<b>"}) == {"cover": "🚀", "tune": MADE_PLAIN}
    # one note a square: the sharp of a note that is already there does not come through twice
    assert tunes.tune({**A_TUNE, "notes": [[0, 60, "piano"], [0, 61, "robot"], [0, 60, "box"]]})["notes"] == [[0, 60, "piano"]]
    assert tunes.tune({**A_TUNE, "tempo": 99.6})["tempo"] == 100
    for spoiled in ({**A_TUNE, "length": 12}, {**A_TUNE, "length": 136}, {**A_TUNE, "length": "16"}, {**A_TUNE, "length": True}, {**A_TUNE, "tempo": 20}, {**A_TUNE, "tempo": "fast"},
                    {**A_TUNE, "tempo": float("nan")}, {**A_TUNE, "tempo": True}, {**A_TUNE, "notes": [[16, 60, "piano"]]}, {**A_TUNE, "notes": [[0, 59, "piano"]]}, {**A_TUNE, "notes": [[0, 80, "piano"]]},
                    {**A_TUNE, "notes": [[0, 60, "kazoo"]]}, {**A_TUNE, "notes": [[0.5, 60, "piano"]]}, {**A_TUNE, "notes": [[0, 60]]}, {**A_TUNE, "notes": ["C"]}, {**A_TUNE, "notes": "CDE"},
                    {**A_TUNE, "drums": [[0, "gong"]]}, {**A_TUNE, "drums": [[-1, "boom"]]}, {**A_TUNE, "drums": None}, {**A_TUNE, "notes": [[0, 60, "piano"]] * (tunes.NOTES_MOST + 1)},
                    {**A_TUNE, "notes": [], "drums": []}, None, [], "a tune", 7):
        assert tunes.tune(spoiled) is None, spoiled
    for cover in ("", "x" * 17, "<b>", "a\nb", " 🚀", 7, None):
        assert tunes.kept({"cover": cover, "tune": A_TUNE}) is None, cover
    assert tunes.kept({"cover": "🚀"}) is None and tunes.kept(None) is None and tunes.kept([A_TUNE]) is None


def test_kept_tunes_come_back_newest_first_and_the_oldest_make_room(tmp_path, monkeypatch):
    db = Database(str(tmp_path / "skydex.db"))
    one = tunes.kept({"cover": "🚀", "tune": A_TUNE})
    first = db.tune_keep("Kid 1", one)
    assert db.tune_keep("Kid 1", one) == first                    # a second tap on Keep keeps it once
    assert db.tune_keep("Kid 1", {**one, "cover": "🌙"}) == first + 1          # the same tune under another picture is another keeping
    other = tunes.kept({"cover": "🌈", "tune": {**A_TUNE, "tempo": 140}})
    assert db.tune_keep("Kid 2", other) == first + 2
    assert db.tune_keep("Kid 1", one) == first + 3                # no longer the last one Kid 1 kept: kept again
    listed = db.tune_list()
    assert [(t["name"], t["cover"], t["tune"]["tempo"]) for t in listed] == [("Kid 1", "🚀", 100), ("Kid 2", "🌈", 140), ("Kid 1", "🌙", 100), ("Kid 1", "🚀", 100)]
    assert listed[0]["tune"] == MADE_PLAIN and listed[0]["at"] > 0 and len(db.tune_list(2)) == 2
    monkeypatch.setattr(Database, "TUNES_MOST", 3)
    db.tune_keep("Kid 2", tunes.kept({"cover": "🐸", "tune": A_TUNE}))
    assert [t["cover"] for t in db.tune_list()] == ["🐸", "🚀", "🌈"]


def test_the_routes_keep_a_tune_for_a_player_of_the_house_and_nobody_else(tmp_path, monkeypatch):
    db = Database(str(tmp_path / "skydex.db"))
    monkeypatch.setattr(api, "_db", db)
    monkeypatch.setattr(api, "FAMILY", ["Kid 1", "Kid 2", "Grown-up"])
    send = lambda **over: asyncio.run(api.api_tunes_keep(Sent({**{"name": "Kid 1", "cover": "🚀", "tune": A_TUNE}, **over})))
    assert api.api_tunes() == {"tunes": []}
    kept = send()
    assert kept["ok"] is True and send() == kept                  # a second tap
    assert send(name="Grown-up", cover="🌙")["id"] == kept["id"] + 1
    bad = {"error": "bad request"}
    assert send(name="Stranger") == bad and send(name="") == bad and send(cover="<i>") == bad and send(tune={**A_TUNE, "length": 7}) == bad and send(tune=None) == bad
    assert asyncio.run(api.api_tunes_keep(Sent(None))) == bad and asyncio.run(api.api_tunes_keep(Sent("a tune"))) == bad
    got = api.api_tunes()["tunes"]
    assert [(t["name"], t["cover"]) for t in got] == [("Grown-up", "🌙"), ("Kid 1", "🚀")] and got[1]["tune"] == MADE_PLAIN
    assert set(got[0]) == {"id", "name", "cover", "tune", "at"}   # who, the picture, the notes, when: nothing else
