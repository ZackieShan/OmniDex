"""QuizDex on the server: how old a player is, how hard each subject is for them, and what
they have practised. The players here are made up."""
import asyncio
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import api  # noqa: E402
import quizdex  # noqa: E402
from database import YEAR, Database, age_now  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")


# ---- the rules ----------------------------------------------------------------

def test_a_level_is_the_players_age_and_no_more():
    assert quizdex.level_for(5) == 5 and quizdex.level_for(8) == 8 and quizdex.level_for(11) == 11
    assert quizdex.level_for(2) == quizdex.LEVEL_MIN            # the games start at three
    assert quizdex.level_for(40) == quizdex.LEVEL_MAX           # and a grown-up gets the hardest
    assert quizdex.level_for(None) == quizdex.DEFAULT_LEVEL     # nobody said: somewhere in the middle


def test_a_player_can_always_make_a_subject_harder_or_easier():
    assert quizdex.level_for(8, 3) == 11                        # a child who reads well ahead of their age
    assert quizdex.level_for(8, 99) == quizdex.LEVEL_MAX
    assert quizdex.level_for(5, -2) == 3 and quizdex.level_for(5, -9) == quizdex.LEVEL_MIN
    assert quizdex.level_for(40, -2) == quizdex.LEVEL_MAX - 2   # a grown-up's one step down is one level down
    assert quizdex.level_for(2, 1) == quizdex.LEVEL_MIN + 1
    by_subject = quizdex.levels(8, {"letters": 3, "numbers": 1})
    assert by_subject == {"letters": 11, "numbers": 9, "science": 8, "world": 8, "sky": 8}     # only what was chosen moves


def test_what_counts_as_an_age():
    assert quizdex.clean_age(5) == (True, 5) and quizdex.clean_age("8") == (True, 8)
    assert quizdex.clean_age(None) == (True, None) and quizdex.clean_age("") == (True, None)   # "forget my age"
    for odd in (0, 111, -3, "six", 4.5, True, [4]):
        assert quizdex.clean_age(odd)[0] is False, odd


def test_what_is_kept_of_a_boost_and_of_marks():
    assert quizdex.clean_boost(3) == 3 and quizdex.clean_boost("2") == 2
    assert quizdex.clean_boost(50) == quizdex.BOOST_MAX and quizdex.clean_boost(-50) == quizdex.BOOST_MIN
    assert quizdex.clean_boost("more") is None and quizdex.clean_boost(True) is None
    marks = quizdex.clean_marks([["b", True], ["7x8", False], ["", True], ["x", "yes"], "junk", ["q" * 80, True], ["a", True, 1]])
    assert marks == [("b", True), ("7x8", False), ("q" * quizdex.ITEM_LENGTH, True)]
    assert len(quizdex.clean_marks([["n%d" % n, True] for n in range(500)])) == quizdex.MARKS_AT_ONCE
    assert quizdex.clean_marks("b") == [] and quizdex.clean_marks(None) == []


def test_a_step_is_kept_for_a_subject_or_for_one_game():
    games = {"math", "sounds"}
    assert quizdex.boost_key("letters", None, games) == "letters"
    assert quizdex.boost_key(None, "math", games) == "g:math"
    assert quizdex.boost_key("letters", "math", games) == "letters"      # a subject, when both are sent
    for subject, game in (("spelling", None), (None, "poker"), (None, None), (7, ["math"]), ("", "")):
        assert quizdex.boost_key(subject, game, games) is None
    # a game's own step does not move its subject: the page adds it for that game alone
    assert quizdex.levels(5, {"g:math": 3, "numbers": 1})["numbers"] == 6


# ---- kept in the database -------------------------------------------------------

def test_an_age_grows_by_itself(tmp_path):
    db = Database(str(tmp_path / "skydex.db"))
    said = 1_800_000_000.0
    db.set_age("Kid 1", 5, now=said)
    assert age_now(5, said, said + 0.5 * YEAR) == 5
    assert age_now(5, said, said + 1.01 * YEAR) == 6 and age_now(5, said, said + 3.2 * YEAR) == 8
    assert age_now(None, None) is None
    card = {p["name"]: p for p in db.get_profiles(["Kid 1", "Kid 2"])}
    assert card["Kid 1"]["age"] is not None and card["Kid 2"]["age"] is None
    db.set_age("Kid 1", None)                                   # asked to forget it
    assert db.get_profiles(["Kid 1"])[0]["age"] is None


def test_setting_an_age_keeps_the_avatar_and_the_other_way_round(tmp_path):
    db = Database(str(tmp_path / "skydex.db"))
    db.set_avatar("Kid 1", "moon")
    db.set_age("Kid 1", 6)
    db.set_boost("Kid 1", "letters", 5)
    db.set_avatar("Kid 1", "bolt")
    card = db.get_profiles(["Kid 1"])[0]
    assert card["avatar"] == "bolt" and card["age"] == 6 and card["boosts"] == {"letters": 5}


def test_a_boost_of_nothing_goes_back_to_the_players_age(tmp_path):
    db = Database(str(tmp_path / "skydex.db"))
    assert db.set_boost("Kid 1", "numbers", 2) == {"numbers": 2}
    assert db.set_boost("Kid 1", "letters", -1) == {"letters": -1, "numbers": 2}
    assert db.set_boost("Kid 1", "numbers", 0) == {"letters": -1}
    assert db.get_profiles(["Kid 1"])[0]["boosts"] == {"letters": -1}


def test_what_was_practised_is_kept_thing_by_thing(tmp_path):
    db = Database(str(tmp_path / "skydex.db"))
    db.mark_skills("Kid 1", "sounds", [("b", True), ("d", False), ("b", True)], now=100.0)
    db.mark_skills("Kid 1", "sounds", [("b", False), ("d", True)], now=200.0)
    db.mark_skills("Kid 2", "mul", [("7x8", True)], now=300.0)
    kid = db.get_skills("Kid 1")
    assert kid == {"sounds": {"b": {"right": 2, "wrong": 1, "streak": 0, "last_at": 200.0},
                              "d": {"right": 1, "wrong": 1, "streak": 1, "last_at": 200.0}}}
    assert db.get_skills("Kid 2") == {"mul": {"7x8": {"right": 1, "wrong": 0, "streak": 1, "last_at": 300.0}}}
    assert db.get_skills("Nobody") == {}


def test_an_older_database_gains_the_new_columns(tmp_path):
    import sqlite3
    path = str(tmp_path / "skydex.db")
    Database(path)
    conn = sqlite3.connect(path)
    conn.execute("DROP TABLE profiles")
    conn.execute("CREATE TABLE profiles (name TEXT PRIMARY KEY, avatar TEXT, created_at REAL DEFAULT (unixepoch()))")
    conn.execute("INSERT INTO profiles (name, avatar) VALUES ('Kid 1', 'star')")
    conn.execute("DROP TABLE skill_marks")
    conn.commit()
    conn.close()
    db = Database(path)                                          # as the app starts on yesterday's file
    db.set_age("Kid 1", 5)
    db.set_color("Kid 1", "green")                               # the colour a player picks is one of the columns it gains
    assert db.get_profiles(["Kid 1"])[0]["color"] == "green"
    card = db.get_profiles(["Kid 1"])[0]
    assert card["avatar"] == "star" and card["age"] == 5
    db.mark_skills("Kid 1", "count", [("3", True)])
    assert db.get_skills("Kid 1")["count"]["3"]["right"] == 1


# ---- over the routes --------------------------------------------------------------

class Sent:
    def __init__(self, body):
        self.body_ = body

    async def json(self):
        return self.body_


def routes(tmp_path, monkeypatch, family=("Kid 1", "Kid 2", "Guest")):
    db = Database(str(tmp_path / "skydex.db"))
    monkeypatch.setattr(api, "_db", db)
    monkeypatch.setattr(api, "FAMILY", list(family))
    return db


def test_the_cards_carry_age_and_levels(tmp_path, monkeypatch):
    routes(tmp_path, monkeypatch)
    assert asyncio.run(api.api_profile_age(Sent({"name": "Kid 1", "age": 5}))) == {"ok": True, "age": 5}
    assert asyncio.run(api.api_profile_age(Sent({"name": "Kid 2", "age": 8})))["ok"] is True
    assert asyncio.run(api.api_profile_boost(Sent({"name": "Kid 2", "subject": "letters", "boost": 3})))["boosts"] == {"letters": 3}
    sent = api.api_profiles()
    cards = {p["name"]: p for p in sent["profiles"]}
    assert cards["Kid 1"]["age"] == 5 and cards["Kid 1"]["levels"]["letters"] == 5 and cards["Kid 1"]["levels"]["numbers"] == 5
    assert cards["Kid 2"]["levels"] == {"letters": 11, "numbers": 8, "science": 8, "world": 8, "sky": 8}
    assert cards["Guest"]["age"] is None and cards["Guest"]["levels"]["science"] == quizdex.DEFAULT_LEVEL
    assert sent["subjects"] == list(quizdex.SUBJECTS) and sent["level_range"] == [3, 14]
    assert sent["default_level"] == quizdex.DEFAULT_LEVEL
    # one game made harder for one player: kept beside the subject steps, and sent back
    kept = asyncio.run(api.api_profile_boost(Sent({"name": "Kid 1", "game": "math", "boost": 2})))["boosts"]
    assert kept == {"g:math": 2}
    again = {p["name"]: p for p in api.api_profiles()["profiles"]}["Kid 1"]
    assert again["boosts"] == {"g:math": 2} and again["levels"]["numbers"] == 5
    assert asyncio.run(api.api_profile_boost(Sent({"name": "Kid 1", "game": "math", "boost": 0})))["boosts"] == {}
    json.dumps(sent)                                             # everything in it can be sent


def test_only_the_household_and_only_sensible_values(tmp_path, monkeypatch):
    routes(tmp_path, monkeypatch)
    bad = {"error": "bad request"}
    assert asyncio.run(api.api_profile_age(Sent({"name": "Stranger", "age": 5}))) == bad
    assert asyncio.run(api.api_profile_age(Sent({"name": "Kid 1", "age": "old"}))) == bad
    assert asyncio.run(api.api_profile_age(Sent({"name": "Kid 1", "age": 500}))) == bad
    assert asyncio.run(api.api_profile_boost(Sent({"name": "Kid 1", "subject": "spelling", "boost": 1}))) == bad
    assert asyncio.run(api.api_profile_boost(Sent({"name": "Kid 1", "subject": "letters", "boost": "lots"}))) == bad
    assert asyncio.run(api.api_profile_boost(Sent({"name": "Stranger", "subject": "letters", "boost": 1}))) == bad
    assert asyncio.run(api.api_profile_boost(Sent({"name": "Kid 1", "game": "poker", "boost": 1}))) == bad
    assert asyncio.run(api.api_skill(Sent({"name": "Kid 1", "skill": "handwriting", "marks": [["a", True]]}))) == bad
    assert asyncio.run(api.api_skill(Sent({"name": "Kid 1", "skill": "sounds", "marks": []}))) == bad
    assert asyncio.run(api.api_skill(Sent({"name": "Stranger", "skill": "sounds", "marks": [["a", True]]}))) == bad
    assert api.api_skills("Stranger") == {"error": "unknown name"}
    assert api.api_profiles()["profiles"][0]["age"] is None      # nothing got through


def test_a_player_picks_a_colour_out_of_ten(tmp_path, monkeypatch):
    routes(tmp_path, monkeypatch)
    assert len(quizdex.COLORS) == len(set(quizdex.COLORS)) == 10
    assert quizdex.clean_color("teal") == (True, "teal") and quizdex.clean_color("") == (True, "") and quizdex.clean_color(None) == (True, "")
    assert quizdex.clean_color("mud") == (False, "") and quizdex.clean_color(7) == (False, "") and quizdex.clean_color(["red"]) == (False, "")
    assert asyncio.run(api.api_profile_color(Sent({"name": "Kid 1", "color": "teal"}))) == {"ok": True, "color": "teal"}
    sent = api.api_profiles()
    cards = {p["name"]: p for p in sent["profiles"]}
    assert cards["Kid 1"]["color"] == "teal" and cards["Kid 2"]["color"] == "" and sent["colors"] == list(quizdex.COLORS)
    bad = {"error": "bad request"}
    assert asyncio.run(api.api_profile_color(Sent({"name": "Kid 1", "color": "mud"}))) == bad
    assert asyncio.run(api.api_profile_color(Sent({"name": "Nobody", "color": "red"}))) == bad
    assert {p["name"]: p for p in api.api_profiles()["profiles"]}["Kid 1"]["color"] == "teal"     # what was turned away changed nothing
    # the colour is kept beside the age and the picture, not in place of them
    asyncio.run(api.api_profile_age(Sent({"name": "Kid 1", "age": 6})))
    asyncio.run(api.api_profile_avatar(Sent({"name": "Kid 1", "avatar": "bolt"})))
    card = {p["name"]: p for p in api.api_profiles()["profiles"]}["Kid 1"]
    assert (card["color"], card["age"], card["avatar"]) == ("teal", 6, "bolt")
    assert asyncio.run(api.api_profile_color(Sent({"name": "Kid 1", "color": ""}))) == {"ok": True, "color": ""}
    assert {p["name"]: p for p in api.api_profiles()["profiles"]}["Kid 1"]["color"] == ""
    json.dumps(api.api_profiles())


def test_marks_come_back_on_the_progress_route(tmp_path, monkeypatch):
    routes(tmp_path, monkeypatch)
    assert asyncio.run(api.api_skill(Sent({"name": "Kid 1", "skill": "sounds", "marks": [["b", True], ["m", False]]}))) == {"ok": True, "kept": 2}
    assert asyncio.run(api.api_skill(Sent({"name": "Kid 1", "skill": "mul", "marks": [["7x8", True]]})))["kept"] == 1
    got = api.api_skills("Kid 1")
    assert got["name"] == "Kid 1" and set(got["skills"]) == {"sounds", "mul"}
    assert got["skills"]["sounds"]["b"]["right"] == 1 and got["skills"]["sounds"]["m"]["wrong"] == 1


def test_the_new_games_can_be_scored(tmp_path, monkeypatch):
    routes(tmp_path, monkeypatch)
    for game in ("sounds", "letters", "count", "trace", "words", "math", "next", "science"):
        assert asyncio.run(api.api_game_score(Sent({"name": "Kid 1", "game": game, "score": 80})))["ok"] is True, game
    assert asyncio.run(api.api_game_score(Sent({"name": "Kid 1", "game": "poker", "score": 80}))) == {"error": "bad request"}


# ---- the page ----------------------------------------------------------------------

INDEX = (ROOT / "templates" / "index.html").read_text()


def test_quizdex_is_the_sixth_world_and_the_games_shortcut_is_gone():
    tabs = re.findall(r'<button id="mode-(\w+)" class="mode-seg', INDEX)
    assert tabs == ["sky", "sea", "atmo", "land", "ether", "quiz"]
    assert "setMode('quiz')" in INDEX and 'id="quiz-btn"' not in INDEX and "openGames()" not in INDEX
    for view in ("view-games", "view-qd-players", "view-qd-trophies", "view-qd-progress"):
        assert INDEX.count('id="%s"' % view) == 1, view
    assert 'id="view-quiz"' not in INDEX                        # the Professor's Quiz plays on the game screen now
    main = (ROOT / "static" / "js" / "pokedex.js").read_text()
    assert "quiz: 'games'" in main                               # the view QuizDex opens on, and comes back to
    assert "'btn-contacts': 'Play', 'btn-dex': 'Players', 'btn-stats': 'Trophies', 'btn-graphs': 'Progress'" in main


def test_the_scripts_load_in_the_order_they_need_each_other():
    scripts = re.findall(r"path='js/([\w.]+)'", INDEX)
    assert scripts.index("games.js") < scripts.index("quizdex.js") < scripts.index("quizgames.js") < scripts.index("pages.js")
    assert scripts.index("pokedex.js") < scripts.index("quizdex.js")
    sheets = re.findall(r"path='css/([\w.]+)'", INDEX)
    assert sheets.index("quizdex.css") < sheets.index("wall.css")       # the wall sheet has the last word
    older = (ROOT / "static" / "js" / "games.js").read_text()
    for moved in ("function openGames", "function renderGamesHub", "function endGame", "function pickPlayer"):
        assert moved not in older and moved in (ROOT / "static" / "js" / "quizdex.js").read_text(), moved
    # a top-level const is not a property of window: the page looks QuizDex up there
    assert "window.QuizDex = QuizDex;" in (ROOT / "static" / "js" / "quizdex.js").read_text()


def test_the_wall_pager_leaves_the_views_that_lay_themselves_out_alone():
    pages = (ROOT / "static" / "js" / "pages.js").read_text()
    for view in ("view-games", "view-qd-players", "view-qd-progress"):
        assert "'%s': true" % view in pages, view
    assert "'view-qd-trophies': true" not in pages               # sections under titles: dealt into pages like the rest


def test_the_quizdex_sheet_styles_nothing_outside_quizdex():
    sheet = (ROOT / "static" / "css" / "quizdex.css").read_text()
    sheet = re.sub(r"/\*.*?\*/", "", sheet, flags=re.S)
    sheet = re.sub(r"@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}", "", sheet)
    sheet = re.sub(r"@(?:media|container)[^{]+\{", "", sheet)
    allowed = (".qd-", ".qg-", ".quiz-big", "#mode-quiz", "#view-games", "#view-qd-", "#game-stage", ".game-ask", ".game-note")
    selectors = [s.strip() for block in re.findall(r"([^{}]+)\{", sheet) for s in block.split(",")]
    assert len(selectors) > 150
    stray = [s for s in selectors if s and not s.startswith(allowed)]
    assert stray == [], stray[:8]


def test_the_stand_in_voice_can_read_a_games_words_and_nothing_long():
    assert "en" in api._TTS_VOICES                               # a game's own words, where a screen has no voice
    assert api.api_tts("en", "x" * 161).status_code == 400 and api.api_tts("xx", "hello").status_code == 400


# ---- the games themselves, run outside a browser -----------------------------------

PLAYERS = [{"name": "Kid 1", "age": 5, "boosts": {}},
           {"name": "Kid 2", "age": 8, "boosts": {"letters": 3, "g:math": 2}},
           {"name": "Grown-up", "age": 40, "boosts": {"numbers": -2}}]


@pytest.fixture(scope="module")
def games():
    if not NODE:
        pytest.skip("node is not installed")
    import tempfile
    import cryptid
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as menu:     # Cryptid Corner's lists, as the server gives them
        json.dump(cryptid.menu(), menu)
    try:
        done = subprocess.run([NODE, str(ROOT / "tests" / "quiz_harness.js"), json.dumps(PLAYERS)],
                              capture_output=True, text=True, timeout=120, env=dict(os.environ, CRYPTID_MENU=menu.name))
    finally:
        os.unlink(menu.name)
    assert done.returncode == 0, done.stderr[-800:]
    return json.loads(done.stdout)


def test_every_sum_pattern_picture_and_question_holds_together(games):
    assert games["errors"] == [], games["errors"][:6]


def test_every_game_can_be_scored_and_every_mark_can_be_kept(games):
    ids = [g["id"] for g in games["games"]]
    assert len(ids) == len(set(ids)) == 41
    assert [g["id"] for g in games["games"] if not g["classic"]] == ["sounds", "letters", "trace", "words", "count", "next", "math", "science", "race", "dots", "paint", "bug", "gallery", "cryptid", "bridge", "namethat",
                                                                     "circuit", "tunes", "colorlab", "mutants", "fieldguide", "calm", "ttt", "four", "boxes", "checkers", "reversi"]
    assert [g["id"] for g in games["games"] if g["two"]] == ["race", "dots", "paint", "ttt", "four", "boxes", "checkers", "reversi"]
    assert [g["id"] for g in games["games"] if g["solo"]] == ["dots", "ttt", "four", "boxes", "checkers", "reversi"]
    unscored = {"wx", "gallery"}                                   # the daily weather guess keeps its own score; the gallery is to look at
    assert set(ids) - unscored <= api.GAMES, set(ids) - unscored - api.GAMES
    assert set(games["skills"]) <= set(quizdex.SKILLS)
    for skill in ("sounds", "letters", "trace", "count", "words", "science"):
        assert skill in quizdex.SKILLS
    assert set(ids) <= set(games["labels"])                        # each has a name on the trophies page
    for game in games["games"]:
        assert quizdex.LEVEL_MIN <= game["min"] <= game["max"] <= quizdex.LEVEL_MAX, game
        assert game["subject"] in quizdex.SUBJECTS, game
        if game["steps"]:
            assert game["steps"][0] == game["min"] and game["steps"] == sorted(set(game["steps"])) and game["steps"][-1] <= game["max"], game


def test_a_level_is_the_age_with_the_steps_chosen_and_the_page_agrees_with_the_server(games):
    for player in PLAYERS:
        assert games["levels"][player["name"]]["subjects"] == quizdex.levels(player["age"], player["boosts"]), player["name"]
    small, big, grown = (games["levels"][n]["games"] for n in ("Kid 1", "Kid 2", "Grown-up"))
    assert set(small.values()) == {5}                              # nothing is harder than the player's age
    assert big["words"] == 11 and big["morse"] == 11               # the subject made harder: every letters game follows
    assert big["math"] == 10 and big["count"] == 8 and big["next"] == 8     # one game made harder: only that game
    assert grown["math"] == 12 and grown["science"] == 14
    assert games["levels"]["Nobody"] == quizdex.DEFAULT_LEVEL      # a name the household does not have


def test_harder_and_easier_always_lead_somewhere_the_game_changes(games):
    # a game that changes at levels 5, 7 and 9
    assert games["steps"]["tiered"] == [7, 6, None, None, 8, None, 9]
    # a game that changes at every level from 3 to 7
    assert games["steps"]["every"] == [5, 3, None, None]


def test_name_that_deals_a_fair_board_to_every_table(games):
    """280 boards from the real bank, for small players, readers, grown-ups and every mix of
    them; what makes a board unfair is counted by the harness as an error (see the test above)."""
    told = games["namethat"]
    assert told["boards"] == 280 and told["questions"] == 8640
    assert told["things"] >= 170 and told["offered"] == told["things"]      # nothing in the bank is left out of play
    assert told["repeats"] == 0                                             # what was asked last time waits its turn
    assert told["bare"] == ["names"]                                        # without pictures, everything is asked by name
    assert told["bands"] == ["little"] * 4 + ["reader"] * 3 + ["big"] * 5   # levels 3 to 14, where only one level is known
    # pictures or names goes by how well a player reads, how hard by how much they know
    assert told["readers"] == ["reader", "little", "little", "reader", "big", "little", "reader", "big"]
    assert told["turns"] == [0, 8, 6, 5, 4] and max(n * told["turns"][n] for n in range(1, 5)) <= 18    # never more turns than tiles
    assert told["values"] == [100, 200, 300]
    assert told["names"] == ["Tasmanian devil", "Arctic tern", "Tyrannosaurus rex", "tasmanian-devil", "tyrannosaurus-rex", "saint-bernard"]
    assert told["apart"] == [True, True, True, True, False, False]
    import namethat
    assert told["names"][3:] == [namethat.slug("a Tasmanian devil"), namethat.slug("Tyrannosaurus rex"), namethat.slug("a Saint Bernard")]


def test_the_games_wait_for_a_grown_up_only_where_the_house_says_so(games):
    """gamelock.js under Node: switched on, opened for a while, locked again. The page is told only that a PIN is saved."""
    told = games["lock"]
    steps = told["steps"]
    assert steps["off"] == {"on": False, "locked": False, "left": "ever"}        # not switched on: nothing is locked
    assert steps["noPin"] == {"on": False, "locked": False, "left": "ever"}      # switched on, but no PIN saved: a lock nobody could open is no lock
    assert steps["switchedOn"] == {"on": True, "locked": True, "left": 0} and steps["line0"] == ""
    assert steps["opened"] == {"on": True, "locked": False, "left": 15} and steps["kept"] is True
    assert "15 more minutes" in steps["line15"] and "menu" in steps["line15"]
    assert steps["lockedAgain"] == {"on": True, "locked": True, "left": 0}
    assert steps["ever"] == {"on": True, "locked": False, "left": "ever"} and "open on this screen" in steps["lineEver"]
    assert steps["ranOut"]["locked"] is True                                     # the time ran out by itself
    assert steps["spoiled"]["locked"] is True                                    # what it kept cannot be read: locked, not open
    assert told["times"] == [15, 30, 60, 0] and told["waits"]["warn"] == 120000 and told["says"] is True
    assert "rest" not in told["waits"]                                           # for how long the pad rests is the server's to say
    assert told["left"] == [0, True, 0, 60000, 0, 0]
    assert told["minutes"] == ["1 more minute", "1 more minute", "2 more minutes", "15 more minutes"]


def test_the_page_knows_that_there_is_a_pin_and_never_what_it_is(games):
    told = games["lock"]
    assert told["steps"]["byDate"]["on"] is True                 # where the day's date is the PIN there always is one
    assert told["steps"]["notTrue"]["on"] is False               # "saved" is a plain true from the server, nothing else
    assert told["holds"] == []                                   # no PIN and no rule for one in the page's lock (the rule is in pin.py)
    import settings as settings_mod
    for key in ("games_locked", "pin_by_date"):
        spec = settings_mod.SPEC[key]
        assert spec["default"] is False and spec["type"] == "bool" and spec["group"] == "Grown-ups" and not spec.get("restart")
        assert len(spec["help"]) > 60
    assert "Lock now" in settings_mod.SPEC["games_locked"]["help"] and "0612" in settings_mod.SPEC["pin_by_date"]["help"]


def test_learning_games_come_first_only_where_the_house_says_so(games):
    """gamelock.js under Node: the learning games are open, the others wait for game time or for a grown-up."""
    steps = games["learn"]["steps"]
    assert steps["off"] == {"mode": "", "may": True, "earned": [], "waits": False}                 # not switched on: nothing waits, nothing is earned
    assert steps["noPin"] == {"mode": "", "on": False, "may": True, "earned": [], "has": 0}       # no PIN saved: a lock nobody could open is no lock
    assert steps["on"] == {"mode": "learn", "on": True, "locked": False, "shut": True, "may": False, "mayNobody": False, "lacking": ["Kid 1", "Kid 2"]}
    # the board game, the bridges and the tunes wait; the sums, the circuits, the race of letters, the gallery and the weather guess do not
    assert steps["waits"] == [True, True, True, False, False, False, False, False]
    assert "Kid 1: learning games first" in steps["line0"] and "5 minutes of game time" in steps["line0"] and 'class="qd-open learn"' in steps["line0"]
    assert "⭐ Learning games first" in steps["lineNobody"]
    assert "<b>Kid</b>" not in steps["lineOdd"] and "&lt;b&gt;Kid&lt;/b&gt;" in steps["lineOdd"]    # a name is text, never markup


def test_the_stars_of_a_learning_game_are_game_time(games):
    told = games["learn"]
    steps = told["steps"]
    assert steps["three"] == [{"name": "Kid 1", "minutes": 15, "has": 15}]                         # five minutes a star
    assert steps["two"] == [{"name": "Kid 1", "minutes": 10, "has": 25}]                           # it adds up
    assert steps["none"] == []                                                                     # no star, no game time
    assert steps["after"] == {"kid1": 25, "kid2": 0, "may1": True, "may12": False, "lacking": ["Kid 2"], "waits": False, "waits12": True}
    assert "Kid 1 has 25 minutes of game time" in steps["line25"]
    assert steps["kept"] == {"Kid 1": 25 * 60000}                                                  # on the screen, by the player's name
    assert steps["full"] == {"has": 60, "more": [{"name": "Kid 1", "minutes": 0, "has": 60}]} and told["most"] == 60      # an hour saved up and no more
    assert steps["worth"] == [5, 3, 1, 30, 5, 8]                                                   # as the house sets it, between one minute and thirty
    assert steps["threeAStar"] == [{"name": "Kid 3", "minutes": 9, "has": 9}]
    assert steps["odd"] == [[["Kid 2", 15]], [], [], [], 0, 0, 0]                                  # nobody twice, no more than three stars, no names that are not names
    assert steps["opened"] == {"mode": "learn", "shut": False, "locked": False, "mayNobody": True, "may4": True, "line": steps["opened"]["line"], "waits": False}
    assert "All the games open: 15 more minutes" in steps["opened"]["line"] and "learn" not in steps["opened"]["line"].split(">")[0]
    assert steps["spoiled"] == [0, False, 0, 0, 0]                                                 # what cannot be read is no game time
    assert told["stars"] == [3, 3, 2, 2, 1, 1, 0, 0]
    assert told["gained"] == ["1 more minute of game time", "15 more minutes of game time"]
    assert told["lines"][0] == "" and told["lines"][1] == ""
    assert "+15 minutes of game time" in told["lines"][2] and "Kid 1 has 15 minutes" in told["lines"][2]
    assert "+1 minute of game time" in told["lines"][3] and "has 1 minute<" in told["lines"][3]
    assert "Your game time is full" in told["lines"][4]
    assert "Kid &lt;1&gt; +15" in told["lines"][5] and "Kid 2 full" in told["lines"][5]
    assert told["playing"] is None and told["says"].endswith("game time.")


def test_game_time_is_used_only_while_a_game_that_is_play_is_on_the_screen(games):
    clock = games["learn"]["clock"]
    assert clock["onTheGamesPage"] == [10, 3.5] and clock["learning"] == [10, 3.5] and clock["looking"] == [10, 3.5]
    assert clock["playing"] == [9, 3.5]                           # a minute of a game that is play: a minute of the player's game time
    assert clock["two"] == [8, 2.5]                               # a game for two: of both
    assert clock["slept"] == [7.8, 2.3]                           # a screen that slept an hour took ten seconds
    assert clock["opened"] == [7.8, 2.3]                          # a grown-up has the games open: nobody's is used
    over = clock["openingOver"]                                   # that time ends: these two have their own, and play on
    assert over == {"shut": True, "hubs": 0, "said": [], "playing": True}
    warned = clock["warned"]                                      # two minutes before the first of them has none left: said once
    assert warned["at"][1] <= 2 and warned["toasts"] == ["Two minutes of game time left."]
    done = clock["over"]
    assert done["at"][1] == 0 and done["hubs"] == 1 and done["playing"] is False
    assert done["toasts"] == ["Two minutes of game time left.", "Game time is over."]
    assert list(done["kept"]) == ["Kid 1"] and 5 < done["at"][0] < 6           # the other still has theirs (it ran while both played)
    assert clock["sentBack"] == {"hubs": 1, "playing": False}     # a grown-up's time ends: a player without game time is sent back
    assert clock["leftAlone"] == {"hubs": 0, "playing": True}     # a learning game is left alone
    assert clock["lockNow"] == {"playing": True} and clock["lockNowWithout"] == {"playing": False}
    assert clock["allLocked"] == {"mode": "all", "has": 5, "earned": []}       # the other switch alone: the old lock, and no game time in it


def test_which_games_are_learning_games(games):
    """The split is in one place (quizdex.js). Every game is on exactly one side of it."""
    told = games["learn"]
    kinds = told["kinds"]
    assert told["listed"] == []                                   # every name on the lists is a game
    assert sorted(kinds["play"]) == sorted(["ttt", "four", "boxes", "checkers", "reversi", "bridge", "bug", "paint", "tunes"])
    assert sorted(kinds["free"]) == ["gallery", "wx"]
    assert sorted(kinds["learn"]) == sorted([
        "sounds", "letters", "trace", "words", "count", "next", "math", "science", "namethat", "circuit", "race", "dots", "cryptid",
        "what", "match", "flags", "lang", "mapm", "tune", "post", "morse", "clouds", "storm", "years", "plane", "quiz",
        "colorlab", "mutants", "fieldguide", "calm"])
    assert len(kinds["play"]) + len(kinds["free"]) + len(kinds["learn"]) == len(games["games"]) == 41
    assert told["tasks"] == ["circuit"]                           # the one game that says itself what its tasks are worth
    import settings as settings_mod
    first, star = settings_mod.SPEC["learning_first"], settings_mod.SPEC["star_minutes"]
    assert first["default"] is False and first["type"] == "bool" and first["group"] == "Grown-ups" and not first["restart"]
    assert star["default"] == 5 and star["type"] == "int" and star["group"] == "Grown-ups" and not star["restart"]
    assert "Games need a grown-up" in first["help"] and "PIN" in first["help"] and "hour" in star["help"]
    for title in ("Bridge Builder", "Doodle Bug", "Paint Battle", "Tune Builder", "board games"):
        assert title in first["help"]                             # the page where it is switched on names what waits


def test_the_all_games_shelf_has_every_game_once_a_subject_at_a_time(games):
    """All games: every game there is, each once, a subject after another in the subjects' order
    (the same order for every player, so that a game is always where it was)."""
    shelf, every = games["allShelf"], {g["id"]: g for g in games["games"]}
    assert sorted(shelf) == sorted(every) and len(shelf) == len(set(shelf)) == 41
    subjects = [every[game]["subject"] for game in shelf]
    assert subjects == sorted(subjects, key=list(quizdex.SUBJECTS).index)
    script = (ROOT / "static" / "js" / "quizdex.js").read_text()
    assert "['you', '⭐', 'For you'], ['all', '🎮', 'All games'], ['two', '🤝', 'Together']" in script     # next to For you
    for step in ("'snug1'", "'snug5'"):
        assert step in script                                     # on the wall it closes up until it fits


def test_the_badges_know_each_games_subject_as_the_shelf_does(games):
    import badges
    hub = {g["id"]: g["subject"] for g in games["games"]}
    for game, subject in badges.SUBJECT_OF.items():
        assert hub[game] == subject, game                         # a star in a game counts for the subject it is shelved under
    assert set(hub) - set(badges.SUBJECT_OF) == {"wx", "gallery"}      # (the two that keep no score)


def test_new_badges_are_shown_and_said_and_the_ticker_has_its_lines(games):
    said = games["badges"]
    assert said["one"] == "A new badge: Three Stars!"
    assert said["two"] == "New badges: First Game, First Star and Perfect!"
    assert said["named"] == "Kid 1 has a new badge: Explorer! Kid 3 has new badges: First Game and Perfect!"
    assert said["none"] == "|"                                    # nothing new: nothing on the screen, nothing said
    assert "Kid &lt;1&gt;: Explorer" in said["shown"] and "🧭" in said["shown"] and "A new badge!" in said["shown"]
    assert said["ticker"] == ["🏅 Kid 1 earned 🌟 Three Stars!", "🎉 Kid 2: a new best in 📚 Word Lab, 61",
                              "🏆 🐝 First Sounds: Kid 1 ★★★ 95", "🏆 📚 Word Lab: Kid 2 ★★ 61", "🏆 🛫 Number Flight: Kid 1 12"]
    page = (ROOT / "templates" / "index.html").read_text()
    assert 'id="qd-trophy-modes"' in page and 'id="qd-trophies-sub"' in page    # Scores or Badges, in the Trophies title bar
    script = (ROOT / "static" / "js" / "quizdex.js").read_text()
    assert 'class="qd-ticker"' in script and "strip.classList.add('gone')" in script     # the ticker gives way before a shelf scrolls


def test_every_screen_is_told_whether_learning_games_come_first(tmp_path):
    import settings as settings_mod
    kept = settings_mod.Settings(path=tmp_path / "settings.json")
    assert kept.client_values()["learning_first"] is False and kept.client_values()["star_minutes"] == 5
    assert kept.set_many({"learning_first": True, "star_minutes": "10"})["applied"] == {"learning_first": True, "star_minutes": 10}
    again = settings_mod.Settings(path=tmp_path / "settings.json").client_values()
    assert again["learning_first"] is True and again["star_minutes"] == 10


def test_cryptid_corner_deals_word_cards_of_the_right_kind_at_every_level(games):
    """The professor asks for a describing, a doing or a thing word: the cards hold some of that kind and some
    of the others (that is the lesson), at the player's level, never a word twice or one already used."""
    told = games["cryptid"]
    assert told["menu"] is True and told["decks"] == 10 * 3 * 60
    assert told["bad"] == []
    # red herrings: a word of another kind that looks like the kind asked for comes first, in most hands
    herrings = told["sneakyDecks"]
    assert herrings["total"] == told["decks"] and herrings["with"] >= told["decks"] * 0.6, herrings
    assert told["asks"] == ["adjective,verb,noun", "adjective,verb,noun", "adjective,verb,noun,adjective,verb,noun", "adjective,verb,noun,adjective,verb,noun"]
    assert told["game"] == {"subject": "letters", "min": 4, "max": 14, "steps": [4, 7, 10], "two": False, "party": False}


def test_cryptid_corner_says_everything_as_a_sentence_and_draws_every_place(games):
    told = games["cryptid"]
    assert told["lines"]["count"] > 300 and told["lines"]["long"] == [] and told["lines"]["unended"] == [] and told["lines"]["short"] == []
    assert told["lines"]["braces"] == []                                        # every way of every line is said whole
    # never quite the same twice: how many ways he has of saying each thing (a page says one he has not said lately)
    often = ("hello", "draw", "drawn", "empty", "eyes", "where", "when", "doing", "heard", "praise", "oops", "name", "moreNames", "named",
             "develop", "notes", "notesAgain", "begin", "end", "cabinet")
    assert all(told["ways"][k] >= 6 for k in often), {k: told["ways"][k] for k in often if told["ways"][k] < 6}
    assert all(n >= 2 for n in told["ways"].values()), told["ways"]
    assert told["ways"]["hello"] >= 12 and told["ways"]["draw"] >= 12
    assert told["evidence"] is True                                             # a word of his on every kind of photograph
    assert told["an"] == ["an", "a", "an", "a", "an", "a", "an", "a", "a", "an"]
    # four names, two from the child's own words (the last word of a thing that is two words), two from his lists
    for names, own in zip(told["names"], (("Fluffy", "Duck"), ("Enormous", "Banana"), ("Magnificent", "Accordion"))):
        assert len(names) == 4 and len(set(names)) == 4 and all(3 <= len(n) <= 34 for n in names), names
        assert all(any(w in n for w in own) for n in names[:2]), names
    import cryptid
    many = told["manyNames"]
    assert len(many) == 600 and len(set(many)) >= 400                                # a great many, and always more
    assert [n for n in many if cryptid.creature_name(n) != n or cryptid._blocked(n)] == []   # every one a name the box keeps as it is
    assert all(not cryptid._blocked(part) and not any(ch.isdigit() for ch in part) for part in told["nameParts"])
    assert told["heard"] == ["the Fluffy Monster", "Sparkle Pants", "Bob", "", "", "Sir Wobbles Of The Swamp", "", ""]
    deck, size = told["deck"]["got"], told["deck"]["size"]
    assert size >= 12 and all(deck.count(x) == 3 for x in set(deck)) and len(set(deck)) == size        # every way once before any twice
    assert all(a != b for a, b in zip(deck, deck[1:])) and told["deck"]["single"] == told["deck"]["where"]
    assert "Now then. Where did you discover it?" in told["deck"]["whereWays"] and len(told["deck"]["whereWays"]) == 9
    assert told["plain"] == {"name": "the A", "sentences": ["One."], "at": 5, "child": ""}             # what a case is made of, nothing the page added
    v = told["visits"]
    assert v["odds"] == 0.2 and v["most"] == 6 and 320 <= v["came"] <= 480, v["came"]      # about one discovery in five
    assert v["always"] == 50                                                       # after six without, one always comes
    assert v["lakers"] == v["atLake"] and v["unmet"] == 0                          # one at home in the place; one not met yet first
    assert told["scores"] == [100, 50, 100, 67]                                 # a word of the child's own counts as neither
    for styles in told["styles"]:
        assert styles[0] == "trailcam"
    assert told["styles"][0][-1] == "sketch" and len(told["styles"][0]) == 9 and len(set(told["styles"][0])) == 9
    assert told["styles"][2] == ["trailcam", "sketch"] and told["styles"][3] == ["trailcam"]
    low, high, top, bottom = told["fitted"]
    assert 18 <= low and high <= 82 and 24 <= top and bottom <= 88               # a drawing made to fit is in the middle of its sheet
    assert told["empty"] == {"start": [], "lines": [], "eyes": [], "parts": []}
    assert told["places"] == [] and told["skies"] == [] and told["moves"] == [] and told["extras"] == []   # every place drawn, every time a sky, every doing a way of moving
    assert told["voice"] == {"lang": "en-GB", "deep": 0.84, "pitch": 0.62, "rate": 0.86, "own": False}
    assert told["voiceBritish"]["own"] is False and told["voiceBritish"]["deep"] == 0.84    # an old "British" choice left on a screen changes nothing
    assert told["kept"] == {"first": [1, 2], "count": 24, "newest": "x29", "numbers": 32, "spoiled": 0}


def test_every_screen_is_told_whether_the_games_are_locked(tmp_path):
    import settings as settings_mod
    kept = settings_mod.Settings(path=tmp_path / "settings.json")
    assert kept.client_values()["games_locked"] is False and kept.client_values()["pin_by_date"] is False
    assert kept.set_many({"games_locked": True})["applied"] == {"games_locked": True}
    assert settings_mod.Settings(path=tmp_path / "settings.json").client_values()["games_locked"] is True
    page = (ROOT / "templates" / "index.html").read_text()
    assert page.index("js/pin.js") < page.index("js/lock.js") < page.index("</head>")                    # how to ask about the PIN, before the first thing that asks
    assert page.index("js/controls.js") < page.index("js/gamelock.js") < page.index("js/quizdex.js")   # the switches, then the lock, then the games


def test_the_games_grow_with_the_level(games):
    assert games["sums"]["5"] == ["n + n"]                         # level 5: adding, and nothing else
    assert any("×" in s for s in games["sums"]["8"]) and any("÷" in s for s in games["sums"]["8"])
    assert any("x" in s for s in games["sums"]["13"])              # algebra at the top
    for level in range(5, 14):
        assert games["sums"][str(level)] != games["sums"][str(level + 1)], level
    assert games["patterns"]["3"] == games["patterns"]["5"] == ["things"]
    assert all("things" not in games["patterns"][str(level)] for level in range(6, 15))
    assert games["need"] == [1, 0, 2, 3]                           # missed, then new, then being learned, then known


def test_pictures_and_questions_cover_every_level(games):
    assert games["firstLetters"] == []                             # every beginner's letter has two plain words
    assert all(count >= 3 for _, count in games["ends"])
    assert games["sameSound"] == [True, True, False, True, False]  # cat/kite are one sound; ball/pig only alike
    assert sum(1 for total, plain in games["bank"].values() if plain >= 2) >= 22
    assert set(games["words"]) == {str(level) for level in range(6, 15)} and min(games["words"].values()) >= 8
    assert set(games["science"]) == {str(level) for level in range(4, 15)} and min(games["science"].values()) >= 8
    # loading the games asks which voice to speak in (without waking a voice engine) and for the players: nothing else
    assert games["asked"] == ["/api/voice?wake=0", "/api/profiles"]


# ---- the games for two ---------------------------------------------------------------------------

def test_each_side_of_a_game_for_two_plays_at_its_own_level(games):
    levels = games["duel"]["levels"]
    # writing: the youngest are shown the letter, have arrows, a wide line and room to wander; none of it at the top
    assert levels["3"]["watch"] and levels["4"]["watch"] and not levels["5"]["watch"]
    assert levels["5"]["arrows"] and not levels["6"]["arrows"]
    assert [levels[str(L)]["tol"] for L in (3, 4, 5, 6)] == sorted([levels[str(L)]["tol"] for L in (3, 4, 5, 6)], reverse=True)
    assert [levels[str(L)]["stray"] for L in (3, 4, 5, 6)] == sorted([levels[str(L)]["stray"] for L in (3, 4, 5, 6)], reverse=True)
    # dots: the youngest count in ones and are shown the next dot; later it is times tables and no help
    assert levels["3"]["steps"] == [1] and levels["5"]["steps"] == [1] and levels["4"]["hint"] > 0
    assert levels["8"]["steps"] == [2, 5, 10] and levels["8"]["hint"] == 0
    assert set(levels["12"]["steps"]) == {3, 4, 6, 7, 8, 9}
    assert levels["3"]["dots"][1] < levels["5"]["dots"][1] < levels["7"]["dots"][1]
    # paint: the younger the hand, the wider the brush
    brushes = [levels[str(L)]["brush"] for L in range(3, 15)]
    assert brushes == sorted(brushes, reverse=True) and brushes[0] > brushes[-1]


def test_two_players_take_turns_and_the_better_turn_takes_the_round(games):
    duel = games["duel"]
    # a finished turn beats an unfinished one; two times are compared as they are shown; else who got further
    assert duel["faster"] == [0, 1, -1, 1, 0, -1]
    # who goes first changes with every round, and the next game of the same two is started by the other one
    assert duel["order"] == [[0, 1], [1, 0], [0, 1], [1, 0], [0, 1]]
    # the button of the card that hands the screen over sleeps for a moment: a finger still busy with the
    # turn before cannot start the next one. No turn lasts for ever.
    assert duel["timings"]["arm"] >= 800
    assert 20000 <= duel["timings"]["race"] <= 60000 and duel["timings"]["dots"] <= 120000 and 4 <= duel["timings"]["paint"] <= 15
    page = (ROOT / "static" / "js" / "quizdex.js").read_text()
    assert "2 players, in turns" in page and "One at a time" in page


def test_the_brush_of_paint_battle_is_smaller_in_every_round(games):
    for rounds in games["duel"]["brushes"]:
        first, second, third, beyond = rounds
        assert first > second > third > 1 and beyond == third, rounds       # never too thin to see, and no thinner after the last round
    # round for round, the younger hand still holds the wider brush
    by_round = list(zip(*games["duel"]["brushes"]))
    assert all(list(sizes) == sorted(sizes, reverse=True) for sizes in by_round), by_round


def test_each_player_of_dot_dash_gets_a_picture_of_their_own_with_as_many_dots(games):
    deals = games["duel"]["deals"]
    # every pair of levels, a dozen games each: in a round the two pictures have the same number of dots
    # (the harness says so in its errors), are never the same picture, and no picture comes twice in a game
    assert deals["rounds"] == 78 * 12 * 3 and deals["same"] == 0 and deals["twice"] == 0
    counts = {}
    for picture in games["duel"]["pictures"]:
        counts[picture["dots"]] = counts.get(picture["dots"], 0) + 1
    assert sum(1 for n in counts.values() if n >= 2) >= 8, counts


def test_a_baby_may_have_a_card_and_plays_at_the_lowest_level():
    assert quizdex.clean_age(1) == (True, 1) and quizdex.clean_age(0)[0] is False
    assert quizdex.level_for(1) == quizdex.LEVEL_MIN


# ---- Doodle Bug -------------------------------------------------------------------------------

def test_every_thing_doodle_bug_asks_for_can_be_named_to_the_judge(games):
    import doodle
    names = games["doodle"]["things"]
    assert len(names) > 200 and all(doodle.thing(name) == name for name in names), [n for n in names if doodle.thing(n) != n]
    assert games["doodle"]["shapes"] == 20 and games["doodle"]["moves"] == 18          # (the eighteenth, sleep, is Cryptid Corner's)


def test_the_youngest_are_asked_for_the_plainest_shapes_and_things(games):
    menus = games["doodle"]["menus"]
    assert menus["3"] == menus["5"] and menus["3"]["shapes"] == 10 and 45 <= menus["3"]["things"] <= 60
    assert menus["6"]["shapes"] == 20 and menus["6"]["things"] > 120 and menus["14"] == menus["6"]
    assert games["doodle"]["youngest"] == ["circle", "oval", "square", "triangle", "squiggle", "heart", "star", "egg", "dome", "twins"]


def test_eyes_a_mouth_a_nose_arms_and_legs_can_be_stuck_on(games):
    parts = games["doodle"]["parts"]
    assert parts["kinds"] == ["eye", "mouth", "nose", "arm", "leg"]
    # tapped and not pulled out, an arm reaches to the side it is on and a leg straight down
    assert parts["reach"] == [[15, 55], [85, 55], [40, 87]]
    # a drawing is made plain for keeping: numbers to one place, and only what a drawing is made of
    assert parts["plain"] == [[1.2, 2], [40.1, 41], [12.3, 56.8], "eyes,lines,parts,start"]
    assert parts["sound"] == [True, False, False, False]
    # a doodle that is only stuck-on parts is still a doodle; a sheet with nothing on it is not
    assert parts["meter"][0]["score"] >= 5 and "face" in parts["meter"][0]["says"] and parts["meter"][1]["score"] == 1


def test_the_games_own_meter_is_never_mean_and_never_full_marks(games):
    meter = games["doodle"]["meter"]
    assert meter["nothing"]["score"] == 1 and "Draw" in meter["nothing"]["says"]
    assert meter["little"]["score"] == 4 and meter["little"]["says"] == "What a pig!"
    assert meter["lots"]["score"] == 9 and meter["lots"]["says"] == "What a sun! So many colours!"
    assert meter["stars"] == [1, 2, 3, 3, 4, 5]


# ---- Bridge Builder -----------------------------------------------------------------------------

FIRST_FOUR = ["creek", "river", "canyon", "gorge"]
PLACES = FIRST_FOUR + ["towers", "step", "twins", "harbor", "works", "circus", "rush", "chasm"]
crossed = lambda states: [s == "crossed" for s in states]


def test_there_are_twelve_places_each_with_five_loads_it_knows(games):
    assert games["bridge"]["places"] == PLACES and games["bridge"]["kinds"] == ["road", "wood", "steel", "rope"]
    assert games["bridge"]["order"] == ["man", "horse", "car", "truck", "train"]
    for site, found in games["bridge"]["sites"].items():
        assert len(found["loads"]) == 5 == len(set(found["loads"])) and found["known"], site
        assert found["kinds"][0] == "road" and set(found["kinds"]) <= set(games["bridge"]["kinds"]) | {"pillar"}, site
        assert found["tip"] is True, site
    for site in FIRST_FOUR:                                           # the first four ask for what they always did
        assert games["bridge"]["sites"][site]["loads"] == games["bridge"]["order"], site
    assert all("steel" not in games["bridge"]["sites"][site]["kinds"] for site in FIRST_FOUR)


def test_with_no_bridge_everything_falls_in_and_a_bare_road_carries_only_the_lightest(games):
    for site, found in games["bridge"]["sites"].items():
        assert crossed(found["nothing"]) == [False] * 5, site
        bare = crossed(found["plank"])
        assert sum(bare) <= 2 and bare == sorted(bare, reverse=True), (site, bare)       # the lightest, if any, and nothing after
        assert crossed(found["half"]) == [False] * 5 and crossed(found["loose"]) == [False] * 5, site
    for site in FIRST_FOUR:
        assert crossed(games["bridge"]["sites"][site]["plank"]) == [True, True, False, False, False], site   # the walker and the horse


def test_every_place_can_be_bridged_with_the_coins_it_has(games):
    for site, found in games["bridge"]["sites"].items():
        assert crossed(found["solution"]) == [True] * 5, site
        assert found["refused"] == {"idea": [], "solution": []} and found["ideaKinds"] and found["solutionKinds"], site
        # the bridge of the tests is thrifty: at or under par, and par leaves room under the coins there are
        assert found["plankCost"] < found["solutionCost"] <= found["par"] <= found["coins"] / 1.1, site
        assert found["solutionCost"] >= found["par"] * 0.9, site
        assert found["kept"] is True, site                                        # and it is taken back when the game is come back to


def test_an_idea_is_a_start_and_only_at_the_first_place_the_whole_answer(games):
    sites = games["bridge"]["sites"]
    carried = {site: sum(crossed(found["idea"])) for site, found in sites.items()}
    assert {site: carried[site] for site in FIRST_FOUR} == {"creek": 5, "river": 4, "canyon": 3, "gorge": 3}
    for site, found in sites.items():
        assert carried[site] >= 1 and crossed(found["idea"])[0], site
        assert found["ideaCost"] <= found["coins"], site
        if site != "creek":
            assert carried[site] < 5, site


def test_a_line_drawn_to_the_bolts_is_held_by_them_and_what_cannot_be_paid_for_is_not_laid(games):
    for site, found in games["bridge"]["sites"].items():
        assert found["plankEnds"] == [True, True] and found["fixed"] == found["anchors"], site
        assert abs(found["road"] - found["across"]) <= 2, site
        assert found["tooMuch"] == [0, "coins"] and found["wrongKind"] == "kind", site
        before, took, left = found["rubbed"]
        assert took >= 1 and left == before - took, site
        assert found["joined"] is True, site
    assert games["bridge"]["same"] is True                                               # the same bridge ends the same way every time


def test_nothing_is_built_in_the_room_a_ship_needs(games):
    with_ships = {site: found["room"] for site, found in games["bridge"]["sites"].items() if "room" in found}
    assert set(with_ships) == {"harbor", "chasm"}
    for site, (through, _, road_refused) in with_ships.items():
        assert through == "room" and road_refused == 0, site           # a line through the room is not laid; the road over it is
    assert with_ships["harbor"][1] == "room"                            # nor a prop that only reaches into it


def test_rope_only_pulls_and_steel_holds_what_wood_does_not(games):
    bridge = games["bridge"]
    road, wood, steel, rope = (bridge["prices"][kind] for kind in ("road", "wood", "steel", "rope"))
    assert rope[3] is True and not (road[3] or wood[3] or steel[3])
    assert steel[1] > 2 * wood[1] and steel[0] > 2 * wood[0] and steel[2] > wood[2]        # much stronger, dearer, heavier
    assert rope[2] < wood[2] / 3 and rope[1] > wood[1]                                     # light and strong
    # rope under the road, as props, holds up nothing: the bridge is the bare road. Hung from the towers it carries the truck.
    assert bridge["rope"]["below"] == [True, True, False, False, False]
    assert bridge["rope"]["above"][:4] == [True] * 4
    # the circus' bridge carries the herd; with its steel swapped for wood it is cheaper and carries the horse
    assert bridge["steel"]["steel"][0] == [True] * 5
    assert sum(bridge["steel"]["wood"][0]) < 5 and bridge["steel"]["wood"][1] < bridge["steel"]["steel"][1]


def test_a_finger_is_not_a_ruler_lines_are_straightened_and_joined_up(games):
    forgiving = games["bridge"]["forgiving"]
    # a wobbly road whose ends are a finger's width from the bolts: laid straight, bolt to bolt, in the same six pieces as a ruled one
    assert forgiving["straight"] is True and forgiving["pieces"] == 6 and forgiving["road"] == 180
    # near a bolt is that bolt; twice as far is not; a corner drawn on purpose stays a corner
    assert forgiving["held"] == [True, True] and forgiving["corner"] is True
    # what a line would come to can be asked for (to show it under the finger) without anything being laid
    plan = forgiving["plan"]
    assert plan["untouched"] is True and plan["why"] == "" and plan["runs"] >= 1 and plan["price"] > 0 and plan["added"] is True
    assert plan["onto"] == [290, 190]                                 # its end is on a joint of the road, not beside it
    assert games["bridge"]["names"] == {"road": "Road", "wood": "Wood", "steel": "Steel", "rope": "Cable"}


def test_a_pillar_stands_on_the_bottom_and_holds_its_top_like_a_bolt(games):
    pillar = games["bridge"]["pillar"]
    # stood near the middle of the creek's road: from the road down to the bottom of the water, paid for by its height
    assert pillar["top"] == [320, 190] and pillar["tall"] == 202 and pillar["cost"] == round(202 * pillar["price"] / 10, 1)
    assert pillar["carried"] == [True, True, True, True, False]        # a bare road on one pillar: everything but the train
    assert pillar["again"] == "there" and pillar["low"] == "low" and pillar["poor"] == "coins"
    assert pillar["tower"] == 90                                       # on a bank it stands on the bank: a tower
    # none where the water is too deep, none in a ship's room (beside it is fine)
    assert pillar["deep"] == "kind" and pillar["room"] == "room" and pillar["beside"] is True
    assert pillar["places"] == ["creek", "river", "canyon", "step", "twins", "harbor"]
    # a finger over its column rubs it out, and leaves the road
    assert pillar["rubbed"] == [1, False, 6]


def test_a_bridge_is_worth_what_it_carried_what_it_cost_and_what_it_had_in_hand(games):
    at_par, half_price, dear, two_loads, nothing, overworked = games["bridge"]["worth"]
    assert at_par == {"loads": 1000, "thrift": 300, "strength": 150, "total": 1450}
    assert half_price["thrift"] == 450 and half_price["total"] > at_par["total"]              # cheaper is worth more, up to a point
    assert dear["thrift"] == 150 and dear["strength"] == 30                                   # dear and near its limit: less
    assert two_loads["loads"] == 400 and two_loads["total"] < 600                             # a cheap road that carries two is not a good bridge
    assert nothing["total"] == 0 and overworked["strength"] == 0


# ---- the board games -----------------------------------------------------------------------------
# (checkers and reversi have a file of their own: tests/test_board_rules.py)

def test_each_player_has_a_colour_of_their_own_and_robodad_plays_as_well_as_he_is_set(games):
    s = games["sides"]
    assert s["colours"] == list(quizdex.COLORS) and s["inks"] is True           # the page and the server know the same ten
    assert s["usual"] == ["blue", "pink", "yellow"]                               # before anybody picks, no two are alike
    assert s["clash"] == [["blue", "#30A7D7"], ["red", "#FF5A5F"]]                # two who picked the same: the later one plays in the next colour that is free
    assert s["picked"] == ["blue", "lime"]
    assert s["robot"] == ["RoboDad", "#B8C4D0", False]                            # steel grey, which nobody can pick
    assert s["most"] == 10 and s["skills"] == {"ttt": [4, 7, 10], "checkers": [1, 6, 10]}       # the slider starts where the player's level puts it
    assert s["set"] == [10, 10, 1, 1]                                             # kept within 1 to 10, and for the one game only
    assert s["levels"] == [3, 9, 5, 10, 8, 9]                                     # the slider laid along the levels at which a game's play changes
    lower, higher = s["between"]
    assert lower + higher == 900 and 620 < higher < 780                           # between two of them, the higher one as often as it is nearer (here 78 in 100)
    assert s["shade"] == "#1d6481"


def test_the_board_games_are_for_two_or_for_one_against_robodad(games):
    listed = {g["id"]: g for g in games["board"]["games"]}
    assert list(listed) == ["ttt", "four", "boxes", "checkers", "reversi"]
    for game in listed.values():
        assert game["two"] and game["solo"] and game["alone"] == "RoboDad" and game["subject"] == "numbers"
        assert game["steps"][0] == game["min"] and game["blurb"] <= 95       # (a tile's small print is short)
    assert listed["ttt"]["steps"] == [3, 5, 7, 9] and listed["checkers"]["steps"] == [5, 6, 8, 10, 12] == listed["reversi"]["steps"]
    assert games["board"]["points"] == [100, 75, 25, 65, 0]                  # a win 100, a draw 75, a game lost 25, over the games played
    assert games["board"]["slowest"] < 1500                                  # ms for the tablet's slowest move here (a tablet is several times slower)


def test_tic_tac_toe_and_a_tablet_that_cannot_be_beaten_from_level_nine(games):
    t = games["board"]["ttt"]
    assert all(t["lines"]) and len(t["lines"]) == 8                           # three in a row, in every row there is
    assert t["start"] == ["000000000", 0, 9] and t["after"] == ["000010000", 1, "000000000"]       # a move makes a new board; the old one is left alone
    assert t["full"] == {"winner": None, "why": "full"} and t["bad"] == [True, True, True]         # a taken square, a square that is not there, a move of another game
    assert all(lost == 0 for _, lost, _ in t["never"])                        # looked through to the end, it never loses
    assert t["never"][0][0] > 150 and t["never"][2] == [0, 0, 100]            # it beats play at random; against itself every game is a draw
    assert all(won > lost for won, lost, _ in t["steps"])                     # each step up plays better than the one below
    assert abs(t["small"][0] - t["small"][1]) < 60                            # at the bottom it is anybody's game


def test_four_in_a_row_sees_four_in_every_direction_and_looks_ahead(games):
    f = games["board"]["four"]
    assert f["wins"] == [0, 1, 0, 1, "on"]                                    # across, up, slanting both ways; three and three are not four
    assert f["full"] == {"winner": None, "why": "full"} and f["lands"] == [5, 3, -1] and f["moves"] == [7, 0]
    assert f["takes"] == [3, 3, 3, 3] and f["stops"] == [3, 3, 3, 3]          # from level 6 a four is taken, and the other side's is stopped
    assert all(won > lost for won, lost, _ in f["steps"]) and f["ends"][0] >= 18


def test_dots_and_boxes_gives_the_box_and_the_next_move_to_whoever_closes_it(games):
    b = games["board"]["boxes"]
    assert b["sizes"] == [3, 3, 4, 4, 5, 5] and b["lines"] == [24, 12, 12]    # a board of three: 24 lines, half of them on the edge
    assert b["turnAfterPlain"] == 1                                           # a line that closes nothing: the other player's turn
    assert b["fourth"] == ["2000", 1, [0, 1]]                                 # the fourth side: the box is the closer's, who moves again
    assert b["both"] == ["1100", 0, [2, 0]]                                   # one line can close two
    assert b["over"] == [None, ["count", 4]] and b["bad"] is True
    assert b["far"] is True and b["longer"] is None                           # the last two boxes of a row are known for what they are
    assert all(won > lost for won, lost, _ in b["steps"]) and b["ends"][0] >= 18


def test_a_tap_on_a_board_is_the_move_under_the_finger(games):
    taps = games["board"]["taps"]
    assert taps["ttt"] == [{"move": {"at": 4}}, {"move": {"at": 8}}, None]    # the middle, the last corner, a square that is taken
    assert taps["four"] == [{"move": {"col": 3}}, {"move": {"col": 6}}, None] # a column; a full one takes no disc
    assert taps["boxes"] == [{"move": {"at": 18}}, None, None]                # near a line is on it; far from any is nowhere; a drawn line is not drawn again


# ---- Circuit Builder ---------------------------------------------------------------------------

CIRCUIT_TASKS = ["glow", "loop", "gap", "switch", "row", "side", "push", "against", "toomuch", "sneak",
                 "both", "either", "each", "bell", "fan",
                 "amps", "fewer", "resistor", "ohm", "share",
                 "led", "ledway", "ledpick", "oneway", "redgreen",
                 "cap", "fade", "flash"]
BENCH = ["wire", "cell", "bulb", "switch", "button", "res", "led", "diode", "cap", "fan", "buzzer", "clock", "coil", "contact", "opener", "count"]


def test_every_circuit_task_starts_undone_and_its_own_answer_does_it(games):
    circuit = games["circuit"]
    assert circuit["order"] == CIRCUIT_TASKS and circuit["size"] == [8, 5] and len(circuit["parts"]) == 5
    for name, task in circuit["tasks"].items():
        assert task["before"] != "done", name                    # nothing is done before anybody has touched it
        assert task["after"] is True, name                       # and the task's own answer does it
        assert task["adds"], name                                # with nothing but what the task hands out
        assert task["idea"] >= 1, name                           # so there is always an idea to show
        assert task["kind"] in ("build", "fix", "learn") and 1 <= task["part"] <= 5, name
        assert task["longest"] <= 160 and task["ends"], name     # every line can be spoken, whichever voice speaks it
    parts = [circuit["tasks"][name]["part"] for name in CIRCUIT_TASKS]
    assert parts == sorted(parts) and [parts.count(n) for n in (1, 2, 3, 4, 5)] == [10, 5, 5, 5, 3]
    # a board that does not work says by itself what is wrong with it
    assert {name: circuit["tasks"][name]["why"] for name in ("glow", "against", "toomuch", "sneak", "ledway")} == \
        {"glow": "gap", "against": "against", "toomuch": "popped", "sneak": "short", "ledway": "ledback"}
    assert circuit["tasks"]["toomuch"]["before"].startswith("Still too much push")
    assert circuit["tasks"]["sneak"]["tool"] == "rub" and circuit["tasks"]["sneak"]["have"] == []
    # the first part is made of what small hands know: wire, a switch, a bulb, a battery
    assert set().union(*(circuit["tasks"][name]["have"] for name in CIRCUIT_TASKS[:10])) == {"wire", "switch", "bulb", "cell"}


def test_electricity_does_what_it_does(games):
    f = games["circuit"]["facts"]
    amps, glow, bright = f["one"]
    assert amps == pytest.approx(0.297, abs=0.003) and glow == pytest.approx(1.0, abs=0.03) and bright      # one battery, one bulb
    assert f["two"][0] == pytest.approx(amps / 2, abs=0.003) and f["two"][1:] == [[0.5, 0.5], False, True]    # two in a row: half the amps, both dim
    assert f["side"][0] == pytest.approx(2 * amps, abs=0.01) and f["side"][1] is True                         # side by side: twice the amps, both bright
    assert f["side"][2] == pytest.approx(f["side"][0], abs=1e-3)                                              # what the battery gives is what the bulbs take
    assert f["aiding"][0] == pytest.approx(amps, abs=0.003) and f["aiding"][1] is True                        # two batteries carry two bulbs
    assert f["against"] == [0, False]                                                                         # two that push against each other: nothing
    assert f["three"][:2] == [1, True] and f["three"][2] < 1e-5                                               # three pop one bulb, and then nothing flows
    assert f["short"] == [True, True, False]
    assert f["ohm"] == pytest.approx(0.03, rel=0.002)                                                         # 3 volts through 100 ohms
    assert f["shared"] == [2, 1]                                                                              # twice the ohms takes twice the volts
    led = f["led"]
    assert led["forward"][0] == pytest.approx((3 - 1.8) / 105, rel=0.01) and led["forward"][2:] == [True, 0]
    assert led["backward"] == [0, False] and led["weak"] == [0, "morepush"] and led["bare"] == [1, True, "ledpopped"]
    assert f["diode"][0] == pytest.approx((3 - 0.6) / 5.6, abs=0.01) and f["diode"][1] is True and f["diode"][2] < 1e-5 and f["diode"][3] is False
    assert f["tank"][0] == pytest.approx(2.97, abs=0.02) and f["tank"][1] == pytest.approx(0.368, abs=0.01)   # after ohms x farads seconds, 37 in 100 are left


def test_the_circuit_game_says_why_nothing_happens(games):
    circuit = games["circuit"]
    assert all(code == said for code, said in circuit["why"].items()), circuit["why"]
    assert {code for code, _, _ in circuit["says"]} >= set(circuit["why"]) | {"capfull"}
    assert all(length <= 160 and ends for _, length, ends in circuit["says"])
    assert circuit["words"] == ["1.5 V", "0.75 V", "0 V", "0.3 A", "26 mA", "5.4 mA", "0 A", "26 A", "5 Ω", "200 Ω", "2 kΩ", "10 kΩ", "4700 µF", "0.47 F", "1 F",
                                "3 V", "100 Ω", "4700 µF", "red"]


def test_what_can_be_put_on_the_board_and_what_cannot(games):
    rules, plain, page = (games["circuit"][key] for key in ("rules", "plain", "page"))
    assert rules["wire"] is True and rules["far"] == "where"                 # only between two pegs that are neighbours
    assert rules["over"] == "taken" and rules["wireOverBulb"] == "taken"      # a wire never pushes anything out
    assert rules["bulb"] is True                                               # but a part takes the place of a wire
    assert rules["fixed"] == ["fixed", None] and rules["rubbed"] is True       # what a task has fixed stays; the rest can be rubbed out
    assert rules["turned"] == [4, 3, -1.5, -0.2]
    assert rules["values"] == [200, 50, None, 0.1, "red", "yellow"]            # (a bulb has colours to step through, as an LED has)
    # a workbench that was kept is made plain before it is used again
    assert plain["kept"] and plain["again"] and all(plain["notOne"]) and plain["strips"] == "a,b,kind,on"
    # fingers: which peg, which gap, and which way round a part put down with a tap faces
    assert page["pegs"] == [0, 1, None, 263, None]                             # (a peg's number is row * 64 + column)
    assert page["gaps"] == [[0, 1, 4], [0, 64, 2], [67, 68, 34]]
    assert page["tapped"] == [[64, 0], [0, 1], [0, 64], [0, 1]]                # a battery's plus end is up
    assert page["big"] == [656, None, 1247, None, [656, 657, 0], None]         # the sandbox's board has pegs and gaps where a task's board has none
    assert page["numbers"] == [["1.5 V", "0.3 A"], ["200 Ω", "2 V · 10 mA"], ["popped"], [], ["4700 µF", "2.5 V"]]
    assert page["describe"] == ["Bulb: 0.3 A through it, 1.48 V across it", "Bulb", "Switch: closed", "LED: popped. Tap it for a new one.", "Battery: 3 V, giving 30 mA"]


def test_a_level_is_asked_for_as_much_of_the_circuit_game_as_fits_it(games):
    asked, scores = games["circuit"]["asked"], games["circuit"]["scores"]
    assert [asked[str(L)]["count"] for L in (4, 5, 6, 7, 8, 9, 10, 14)] == [10, 10, 15, 15, 20, 20, 28, 28]
    assert asked["5"]["idea"] is True and asked["6"]["idea"] is False         # the smallest are shown where the wire goes
    assert asked["7"]["numbers"] is False and asked["8"]["numbers"] is True   # the numbers come with the third part
    assert all(found["bench"] == BENCH for found in asked.values())           # the sandbox hands every kind of part to every level, in this order
    assert set(games["circuit"]["kinds"]) == set(BENCH)                       # ... and there is no kind of part it leaves out
    assert scores == [0, 40, 14, 100, 0]                                      # a task that does not count for the level adds nothing to its score


def test_a_board_is_as_big_as_it_says_and_a_peg_keeps_its_number(games):
    sizes = games["circuit"]["sizes"]
    assert sizes["stride"] == 64 and sizes["sand"] == [32, 20]
    assert sizes["pegs"] == [0, 7, 64, 263, 1247, 31, 19]                     # row * 64 + column, on a board of any size
    assert sizes["inside"] == [True, False, False, True, False, False, False, False]
    assert sizes["near"] == [True, True, False, False, False]                 # next to each other: not across a corner, not round the end of a row
    assert sizes["blank"] == [True, [32, 20], [2, 40]]                        # a board that says no size is a task's: eight by five
    assert sizes["put"] == ["where", "where", True, True, "where", "where", "where"]       # a part goes only where the board is
    assert sizes["copy"] == [32, 20, 2, 2, True, 2, True, False]              # a copy keeps the size, and boards of two sizes never sign alike
    plain = sizes["plain"]
    assert plain["far"] == [32, 20, 6, [["count", 12]], True]                 # a big board that was kept comes back as it was, a counter's count too
    assert plain["on"] == ["switch"] and plain["runs"] == "a,b,kind,value"    # how a switch stood is kept; which way a clock or a relay stood is not
    assert plain["most"] == [1228, 1500, None, None]                          # every gap of the sandbox may be full; 1500 parts at the most, and never more than two to a peg
    assert plain["sizes"] == [[2, 2], [64, 40], None, None, None, None, None, None, [12, 5], [8, 9]]
    assert plain["outside"] == [True, True, False]                            # one part past the edge and it is no board (on a board one wider it is)
    assert plain["counts"] == [False, False, True, True, True, True]          # a count is a whole number from 0 to 9999


def test_a_board_kept_before_is_turned_into_the_numbers_of_today_once(games):
    old = games["circuit"]["sizes"]["old"]
    assert old["pegs"] == [[0, 64], [0, 1], [262, 263], [199, 263]] and old["v"] == 2      # they were row * 8 + column
    assert old["kept"] == [["cell", 3, False], ["wire", None, False], ["switch", None, True], ["bulb", None, False]]
    assert old["plain"] == [4, True]                                          # now it is a board; with its old numbers it was none
    assert old["once"] is True and old["now"] is True                         # it is not turned a second time, and a board made now not at all
    assert old["not"] == [None, "x"]                                          # what is no board is handed back as it came


def test_pegs_joined_by_wire_are_one_place_and_every_piece_of_wire_knows_its_amps(games):
    places = games["circuit"]["places"]
    close = lambda amps: pytest.approx(amps, abs=1e-6)
    count, out, (least, most), bulb, forwards, backwards = places["long"]
    assert count == 98 and out == close(1.5 / 5.05)                           # nothing is lost in wire, however long it is
    assert [least, most, forwards, backwards] == [close(bulb), close(bulb), close(bulb), close(-bulb)]     # every piece carries the bulb's amps, from its `a` to its `b`
    tree = places["tree"]
    one = tree["bulbs"][0]
    assert tree["bulbs"] == [close(one)] * 3 and tree["out"] == close(3 * one)
    assert tree["down"] == [close(one)] * 3 and tree["back"] == [close(one)] * 3      # the wires to a bulb carry that bulb's amps
    assert tree["rail"] == [close(3 * one), close(2 * one), close(one), 0]            # and the rail what the bulbs further along take
    amps, ring = places["ring"]
    assert ring == [0, 0, close(amps), close(amps)]                           # the amps go one way round a ring: the piece that only closes it carries nothing
    assert places["lasso"] == [close(amps), [0, 0, 0, 0]]                     # and a ring that hangs from the loop by one peg carries nothing at all
    first, volts, second, bright, lit, round_it = places["bridged"]
    assert [first, round_it] == [close(1.5 / 5.05)] * 2 and [volts, second, bright, lit] == [0, 0, True, False]     # a bulb with a wire round it: no volts, no amps
    assert places["short"] == [30, [30, 30], 5]                               # a short: all a battery can give, in every piece of wire on the way
    assert places["row"][1:] == [close(places["row"][0])] * 4                 # in a row: the same amps in the battery, both bulbs and every wire
    assert places["side"][1] == close(places["side"][0])                      # side by side: the battery gives what the two bulbs take
    assert max(places["outBy"]) < 1e-6                                        # at every peg, what flows in flows out (to a millionth of an amp)
    assert places["volts"] == [0, 0, 0]                                       # and there are no volts across a piece of wire


def test_a_clock_closes_and_opens_by_itself(games):
    clock = games["circuit"]["clock"]
    assert clock["values"] == [0.25, 0.5, 1, 2] and clock["usual"] == 0.5
    for seconds in ("0.25", "0.5", "1", "2"):                                 # closed for so long, then open for as long: the bulb behind it lit, then dark
        assert clock["seen"][seconds] == ["closed lit", "closed lit", "open dark", "open dark", "closed lit", "open dark"], seconds
    assert clock["changes"] == {"0.25": 31, "0.5": 15, "1": 7, "2": 3}        # in eight seconds
    why = clock["why"]
    assert why["alone"] == ["flows", "waits"] and why["says"] == ["", ""]     # in its open half nothing is wrong, and nothing is said
    assert why["gap"] == ["gap", "gap"] and why["switch"] == ["switch", "switch"]     # but what is wrong besides is said as ever, in both halves


def test_a_relay_pulls_in_holds_itself_buzzes_and_keeps_to_its_letter(games):
    relay = games["circuit"]["relay"]
    assert relay["letters"] == ["A", "B", "C", "D"] and relay["pulls"] == 0.02 and relay["time"] == 0.04
    moment = 10                                                               # 0.04 s in steps of a 240th of a second: the tenth step is the first to reach it
    assert relay["before"] is True and relay["rest"] == "-B" and relay["restWhy"] == "flows"       # at rest the opener's bulb is lit
    # the button pressed: a moment later the contact closes and the opener opens. Let go: a moment later they change back.
    assert relay["pressed"] == ["-B"] * moment + ["M-"] * (24 - moment)
    assert relay["letGo"] == ["M-"] * moment + ["-B"] * (24 - moment)
    assert relay["coil"] == 0.0499 and relay["pulled"] == {"A": True, "B": False, "C": False, "D": False}
    assert relay["other"] is False                                            # the contact of relay B never moved
    assert relay["afresh"] == [True, True, False, False, True]                # a board built again starts with nothing pulled
    assert relay["waits"] == "waits"                                          # a contact that is open: the board waits
    assert relay["enough"] == [[0.0115, False], [0.0231, True], [-0.0499, True]]      # 20 mA pull it, whichever way round the coil is
    assert relay["latch"] == ["--", "A-", "A-", "-B", "--"]                   # it holds itself in when the button is let go, until B's opener breaks its loop
    buzz, half, quarter, slowed = relay["buzz"]
    assert all(15 <= pulls <= 30 for pulls in (buzz, half, quarter))          # through its own opener it buzzes: about a dozen times a second, however fine the steps
    assert slowed < buzz / 1.5                                                # and a capacitor across the coil slows it
    assert relay["either"] == [False, True, False, True, True]                # two coils of one letter: either pulls


def test_a_counter_counts_each_time_the_current_begins(games):
    counter = games["circuit"]["counter"]
    assert counter["untouched"] == 0 and counter["presses"] == [1, 2, 3]      # three presses of a push button
    assert counter["held"] == 4                                               # held down a second and a half: one more, not more
    assert counter["amps"] == 0.015 and counter["turned"] == 6                # (measuring was a press too); the other way round it counts as well
    assert counter["words"] == "6" and counter["kept"] == [6, 6]              # a copy keeps the count, and so does a board that was kept
    assert counter["zero"] == [0, 1]                                          # set back to nothing, it starts again
    assert counter["little"] == [0.00136, 0]                                  # under 5 mA is nothing to count
    assert counter["clock"] == 4 and counter["most"] == 9999                  # behind a clock it counts the clock; 9999 is as far as it goes


def test_the_parts_that_came_with_the_sandbox_have_their_values_and_their_words(games):
    kinds = games["circuit"]["kinds2"]
    letters = ["A", "B", "C", "D"]
    assert kinds["values"] == {"bulb": [["white", "red", "yellow", "green", "blue"], "white"], "buzzer": [[262, 330, 392, 523], 392], "clock": [[0.25, 0.5, 1, 2], 0.5],
                               "coil": [letters, "A"], "contact": [letters, "A"], "opener": [letters, "A"]}
    assert kinds["names"] == ["Clock", "Relay coil", "Relay contact", "Relay opener", "Counter"]
    assert kinds["steps"] == ["red", None, 523, None, 0.25, "B", None, None]
    assert kinds["words"] == ["0.5 s", "0.25 s", "2 s", "relay A", "relay C", "relay D", "392 Hz", "262 Hz", "white", "green", "0", "41"]
    assert kinds["ohms"] == [30, 100, 30] and kinds["looks"] == [True, True]  # a bulb's colour and a buzzer's note change nothing about the amps


def test_one_step_of_a_full_sandbox_takes_no_time_to_speak_of(games):
    speed = games["circuit"]["speed"]
    loops, wires, brim = speed["loops"], speed["wires"], speed["brim"]
    # thousandths of a second for one step, the best of a few rounds. Measured on the box this was written on: 0.06, 0.12 and 1.5.
    assert 900 <= loops["parts"] <= 1100 and 240 <= loops["notWire"] <= 270 and loops["ms"] < 4       # a sandbox full of loops
    assert [wires["parts"], wires["notWire"]] == [3000, 0] and wires["ms"] < 3                        # nothing but wire
    assert [brim["parts"], brim["notWire"]] == [1228, 1228] and brim["ms"] < 40                       # a resistor in every gap of the sandbox
    assert speed["works"] == [120, 0, False, True, "flows"]                   # the loops are a board that works: 120 lamps lit, nothing popped, nothing short
    assert speed["unsure"] == ["unsure", 926, False]                          # too big a board to try every battery and LED turned round: nothing said, rather than a guess


def test_the_hall_of_fame_keeps_each_players_best_bridge_at_each_place(tmp_path, monkeypatch):
    routes(tmp_path, monkeypatch)
    bridge = {"joints": [{"x": 230, "y": 190, "fixed": True}, {"x": 410, "y": 190, "fixed": True}, {"x": 320, "y": 190.04, "fixed": True, "pillar": 202}],
              "pieces": [{"a": 0, "b": 2, "kind": "road", "row": 0}, {"a": 2, "b": 1, "kind": "road", "row": 0}]}
    send = lambda **over: asyncio.run(api.api_bridge_fame_put(Sent({**{"name": "Kid 1", "site": "creek", "score": 1200, "loads": 5, "cost": 96.6, "worst": 0.86, "design": bridge}, **over})))
    assert send() == {"ok": True, "kept": True, "best": 1200, "place": 1}
    assert send(score=900) == {"ok": True, "kept": False, "best": 1200, "place": 1}             # a worse one does not replace it
    assert send(name="Kid 2", score=1400, cost=60) == {"ok": True, "kept": True, "best": 1400, "place": 1}
    assert send(score=1300)["place"] == 2
    top = api.api_bridge_fame()["fame"]
    assert [(r["name"], r["score"], r["loads"]) for r in top["creek"]] == [("Kid 2", 1400, 5), ("Kid 1", 1300, 5)]
    assert send(site="river", score=700, loads=3)["place"] == 1 and set(api.api_bridge_fame()["fame"]) == {"creek", "river"}
    # the bridge itself is kept, plain: joints and pieces and nothing else
    kept = api.api_bridge_fame_bridge(name="Kid 1", site="creek")["design"]
    assert kept["joints"][2] == {"x": 320.0, "y": 190.0, "fixed": True, "pillar": 202.0} and kept["pieces"][0] == {"a": 0, "b": 2, "kind": "road"}
    assert api.api_bridge_fame_bridge(name="Kid 1", site="gorge") == {"error": "no such bridge"}
    # what is not a bridge, a player or a score is turned away
    bad = {"error": "bad request"}
    assert send(name="Stranger") == bad and send(site="The Creek") == bad and send(score=99999) == bad and send(score="lots") == bad
    assert send(loads=9) == bad and send(worst=float("nan")) == bad and send(design={"joints": [], "pieces": []}) == bad
    assert send(design={"joints": bridge["joints"], "pieces": [{"a": 0, "b": 7, "kind": "road"}]}) == bad
    assert send(design={"joints": bridge["joints"], "pieces": [{"a": 0, "b": 1, "kind": "gold"}]}) == bad


def test_three_at_a_time_are_three_bodies_and_weigh_three_times_as_much(games):
    convoy = games["bridge"]["convoy"]
    assert convoy["bodies"] == 3 and convoy["wheels"] == 9 and convoy["weight"] == [126, 42]
    assert convoy["apart"] == 30 and convoy["onTheBank"] is True


def test_small_builders_are_asked_for_less_and_given_more(games):
    asked = games["bridge"]["asked"]
    assert asked["4"] == {"loads": 3, "idea": True, "more": 1.5, "sites": 4}
    assert asked["6"]["loads"] == 4 and asked["8"] == {"loads": 5, "idea": False, "more": 1.1, "sites": 4}
    assert asked["12"] == {"loads": 5, "idea": False, "more": 1, "sites": 12}
    assert [asked[str(L)]["more"] for L in (4, 6, 8, 12)] == sorted([asked[str(L)]["more"] for L in (4, 6, 8, 12)], reverse=True)
    # the score: twenty stars are everything for a child (the first four places), a third of everything for a grown-up
    assert games["bridge"]["scores"] == [100, 100, 33, 100, 60]
