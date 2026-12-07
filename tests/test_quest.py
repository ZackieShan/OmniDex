"""Cryptid Quest (quest.py, quest.js, questbook.js): an agent looked at before it is kept, the routes
that keep and hand back each player's agent, the clubhouse wall, the professor's friends won over
counted with those met in Cryptid Corner, what a child said understood (its words first, then a
stood-in model), and the chapter's rules read from the page's own scripts. The players are
"Kid 1" and "Kid 2"; nothing here is anybody's real name."""
import asyncio
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
NODE = shutil.which("node")

import api  # noqa: E402
import quest as Q  # noqa: E402

DRAWN = {"start": [], "lines": [{"color": "#f4f6f8", "width": 2.6, "pts": [[30, 30], [70, 30], [70, 80], [30, 80], [30, 30]]}],
         "eyes": [[42, 45], [58, 45]], "parts": []}
# what the recorded voice is given: plain words and plain punctuation, a capital first, a stop last
A_LINE = re.compile(r"^[A-Z0-9][A-Za-z0-9 ,.'!?:\-]*[.!?]$")


class Request:
    def __init__(self, body):
        self.body = body

    async def json(self):
        if self.body is None:
            raise ValueError("not json")
        return self.body


def agent(**over):
    a = {"v": 1, "hero": {"name": "Agent Pip", "drawing": DRAWN, "hat": "pith", "made": 1796600000},
         "xp": 80, "level": 3, "items": ["glass", "notebook", "torch"], "hats": ["pith", "beanie", "tophat"], "friends": ["bigfoot"],
         "chapter": 1, "part": "lake", "here": "forest", "done": {"c1-prologue": True, "c1-forest-read": True, "c1-forest-meet": True},
         "paid": {"c1-forest-read": "2026-12-07"}, "solved": 0, "clues": ["k1", "k2"],
         "case": {"v": 1, "culprit": "nessie", "suspects": ["bigfoot", "nessie", "mothman", "robodad"],
                  "clues": [{"id": "k1", "from": "scene", "icon": "💧", "text": "Wet drips led to the muffin tin.", "short": "Wet drips"}],
                  "confess": "Nessie blushes.", "why": {"bigfoot": "Bigfoot was asleep."}},
         "t": 1796600100}
    a.update(over)
    return a


# ---- an agent, looked at before it is kept --------------------------------------------------------

def test_an_agent_is_kept_as_it_was_sent_when_it_is_one():
    kept = Q.kept_save(agent())
    assert kept["hero"]["name"] == "Agent Pip" and kept["hero"]["hat"] == "pith" and kept["hero"]["drawing"]["eyes"] == [[42, 45], [58, 45]]
    assert kept["xp"] == 80 and kept["items"] == ["glass", "notebook", "torch"] and kept["friends"] == ["bigfoot"]
    assert kept["done"] == {"c1-prologue": True, "c1-forest-read": True, "c1-forest-meet": True} and kept["paid"] == {"c1-forest-read": "2026-12-07"}
    assert kept["case"]["culprit"] == "nessie" and kept["case"]["clues"][0]["text"] == "Wet drips led to the muffin tin."
    assert kept["clues"] == ["k1", "k2"] and kept["part"] == "lake" and kept["here"] == "forest"


def test_what_is_not_an_agent_is_not_kept():
    assert Q.kept_save(None) is None and Q.kept_save([]) is None and Q.kept_save({}) is None
    assert Q.kept_save(agent(hero=None)) is None and Q.kept_save(agent(hero="Agent Pip")) is None
    assert Q.kept_save(agent(hero={"name": "", "drawing": DRAWN})) is None
    assert Q.kept_save(agent(hero={"name": "x" * 90, "drawing": DRAWN})) is None
    assert Q.kept_save(agent(hero={"name": "<b>Agent</b>", "drawing": DRAWN})) is None


def test_an_agent_keeps_only_what_an_agent_is_made_of_every_value_in_its_bounds():
    kept = Q.kept_save(agent(items=["glass", "glass", "Not An Id", 5, None, "torch"] + [f"thing{i}" for i in range(200)],
                             done={"c1-forest-read": True, "c1-lake-count": False, "BAD KEY": True, "<x>": True},
                             paid={"c1-forest-read": "2026-12-07", "c1-lake-count": "yesterday", "c1-x": 7},
                             xp=-50, level=500, solved="lots", part="NOT AN ID", here=None, t="soon", extra="dropped"))
    assert kept["items"][:2] == ["glass", "torch"] and len(kept["items"]) == 80
    assert kept["done"] == {"c1-forest-read": True} and kept["paid"] == {"c1-forest-read": "2026-12-07"}
    assert kept["xp"] == 0 and kept["level"] == 99 and kept["solved"] == 0 and kept["part"] == "prologue" and kept["here"] == "treehouse"
    assert kept["t"] == 0.0 and "extra" not in kept


def test_a_drawing_that_is_not_one_is_left_out_and_the_agent_kept():
    kept = Q.kept_save(agent(hero={"name": "Agent Pip", "drawing": {"lines": "scribble"}, "hat": "BAD HAT"}))
    assert kept["hero"]["drawing"] is None and kept["hero"]["hat"] == ""


def test_a_case_is_kept_plain_and_small():
    weird = agent(case={"v": 1, "clues": [{"id": "k1", "text": "a\u0000b" + "c" * 500, "bad key!": 1}], "deep": {"a": {"b": {"c": {"d": {"e": 1}}}}}})
    case = Q.kept_save(weird)["case"]
    assert case["clues"][0]["text"] == "ab" + "c" * 238 and "bad key!" not in case["clues"][0] and case["deep"]["a"]["b"]["c"]["d"] is None
    assert Q.kept_save(agent(case={"clues": [{"id": f"k{i}", "a": "x" * 240, "b": "y" * 240, "c": "z" * 240} for i in range(16)]}))["case"] is None  # too big: left out
    assert Q.kept_save(agent(case={"no": "clues"}))["case"] is None and Q.kept_save(agent(case="case"))["case"] is None


def test_an_agent_too_big_to_keep_is_not_kept(monkeypatch):
    assert Q.kept_save(agent()) is not None
    monkeypatch.setattr(Q, "SAVE_MOST", 400)
    assert Q.kept_save(agent()) is None


# ---- the routes ------------------------------------------------------------------------------

@pytest.fixture
def house(tmp_path, monkeypatch):
    from database import Database
    db = Database(str(tmp_path / "skydex.db"))
    monkeypatch.setattr(api, "_db", db)
    monkeypatch.setattr(api, "FAMILY", ["Grown-up", "Kid 1", "Kid 2", "Guest"])
    return db


def keep(body):
    return asyncio.run(api.api_quest_keep(Request(body)))


def test_each_player_s_agent_is_kept_and_handed_back(house):
    assert api.api_quest_save(who="Kid 1") == {"save": None}
    told = keep({"who": "Kid 1", "save": agent()})
    assert told["ok"] is True and told["at"] > 0
    back = api.api_quest_save(who="Kid 1")["save"]
    assert back["hero"]["name"] == "Agent Pip" and back["done"]["c1-forest-meet"] is True
    assert keep({"who": "Kid 1", "save": agent(xp=120, part="fair")})["ok"]                       # the next step: the same agent, newer
    assert api.api_quest_save(who="Kid 1")["save"]["xp"] == 120 and api.api_quest_save(who="Kid 2") == {"save": None}


def test_the_page_s_visitor_label_plays_as_a_young_assistant_and_a_stranger_is_not_kept(house):
    assert keep({"who": "Guest", "save": agent(hero={"name": "Captain Noodle", "drawing": DRAWN})})["ok"]
    assert api.api_quest_save(who="")["save"]["hero"]["name"] == "Captain Noodle" == api.api_quest_save(who="Guest")["save"]["hero"]["name"]
    bad = {"error": "bad request"}
    assert keep({"who": "Stranger", "save": agent()}) == bad and keep({"who": "Kid 1", "save": {"hero": None}}) == bad
    assert keep(None) == bad and keep(["x"]) == bad and api.api_quest_save(who="Stranger") == {"save": None}


def test_the_clubhouse_wall_shows_every_agent_the_house_s_order_first(house):
    keep({"who": "Kid 2", "save": agent(hero={"name": "Scout Twig", "drawing": DRAWN, "hat": "beanie"}, friends=["nessie", "bigfoot"], solved=2)})
    keep({"who": "", "save": agent(hero={"name": "Captain Noodle", "drawing": DRAWN})})
    keep({"who": "Kid 1", "save": agent()})
    agents = api.api_quest_agents()["agents"]
    assert [(a["name"], a["hero"]["name"]) for a in agents] == [("Kid 1", "Agent Pip"), ("Kid 2", "Scout Twig"), ("", "Captain Noodle")]
    assert agents[1] == {"name": "Kid 2", "hero": {"name": "Scout Twig", "drawing": agents[1]["hero"]["drawing"], "hat": "beanie"},
                         "level": 3, "friends": ["nessie", "bigfoot"], "solved": 2}
    assert set(agents[0]) == {"name", "hero", "level", "friends", "solved"}                     # (nothing else of an agent goes on the wall)


def test_friends_won_over_in_the_quest_count_with_those_met_in_photographs(house):
    import cryptid as C
    from test_cryptid import a_case, NOW
    house.cryptid_file(C.kept_case(a_case(child="Kid 2", friend="nessie", name="the Wobbly Numbera"), now=NOW))
    keep({"who": "Kid 2", "save": agent(friends=["bigfoot", "nessie"])})
    assert api.api_cryptid_friends(who="Kid 2")["met"] == ["bigfoot", "nessie"]
    assert house.game_badge_rows("Kid 2")[1]["cryptid_friends"] == 2                               # nessie once, though met in both
    keep({"who": "Kid 2", "save": agent(friends=["bigfoot"])})                                       # a friend won over stays won over
    assert api.api_cryptid_friends(who="Kid 2")["met"] == ["bigfoot", "nessie"] and api.api_cryptid_friends(who="Kid 1")["met"] == []
    assert [f["friend"] for f in api.api_cryptid_friends()["friends"]] == ["nessie"]               # (the photographs' own list is the photographs')


# ---- what a child said they do -----------------------------------------------------------------

CHOICES = [{"id": "wave", "label": "Wave hello", "words": ["wave", "hello", "hi"]},
           {"id": "snack", "label": "Share a biscuit", "words": ["biscuit", "cookie", "give", "share"]},
           {"id": "dance", "label": "Do a dance", "words": ["dance", "boogie"]}]


class Model:
    def __init__(self, pick="dance", fail=False):
        self.pick, self.fail, self.asked = pick, fail, []

    def __call__(self, url, body, timeout=0):
        self.asked.append(body)
        if self.fail:
            raise OSError("down")
        return {"choices": [{"message": {"content": json.dumps({"pick": self.pick})}}]}


def ear(model=None, on=True):
    return Q.Ear(engine=lambda: "http://model.example" if on else "", model=lambda: "small-cpu" if on else "", send=model or Model())


def test_what_was_said_is_understood_by_its_words_first():
    model = Model()
    e = ear(model)
    assert e.hear("I give him a cookie!", CHOICES) == {"pick": "snack", "how": "words"}
    assert e.hear("Hello there", CHOICES) == {"pick": "wave", "how": "words"} and model.asked == []


def test_the_model_settles_what_the_words_do_not_and_only_its_own_choices_count():
    model = Model("dance")
    assert ear(model).hear("I wiggle my bottom", CHOICES) == {"pick": "dance", "how": "model"}
    sent = model.asked[0]
    assert sent["response_format"]["json_schema"]["schema"]["properties"]["pick"]["enum"] == ["wave", "snack", "dance", "none"]
    assert "i wiggle my bottom" in sent["messages"][1]["content"] and sent["temperature"] == 0
    assert ear(Model("jump")).hear("I jump about", CHOICES) == {"pick": "", "how": "model"}         # not one of the choices: none
    assert ear(Model("none")).hear("I jump about", CHOICES)["pick"] == ""
    assert ear(Model(fail=True)).hear("I wave and dance", CHOICES) == {"pick": "wave", "how": "off"}      # two said, no model: the first
    assert ear(on=False).hear("I jump about", CHOICES) == {"pick": "", "how": "off"}


def test_nothing_unkind_reaches_the_model_and_nothing_odd_is_a_choice():
    model = Model()
    import cryptid as C
    rude = sorted(C.BLOCKED_WORDS)[0]
    assert ear(model).hear(f"I say {rude}", CHOICES) == {"pick": "", "how": "none"} and model.asked == []
    assert ear(model).hear("", CHOICES)["pick"] == "" and ear(model).hear("wave", [])["pick"] == "" and ear(model).hear(None, CHOICES)["pick"] == ""
    odd = Q.choices_of([{"id": "BAD ID", "words": ["x"]}, {"id": "ok", "label": "<b>", "words": ["fine", "NO SPACES ALLOWED", "x" * 30, 5]}, "x", {"id": "ok"}])
    assert odd == [{"id": "ok", "label": "<b>", "words": ["fine"]}]
    assert Q.tidy_said("  I give Him 2 COOKIES!!  ") == "i give him cookies" and len(Q.tidy_said("word " * 100)) <= Q.SAID_MOST


def test_the_route_asks_off_the_loop(monkeypatch):
    monkeypatch.setattr(api, "_quest_ear", ear(Model("dance")))
    said = asyncio.run(api.api_quest_hear(Request({"said": "I boogie", "choices": CHOICES})))
    assert said == {"pick": "dance", "how": "words"}
    assert asyncio.run(api.api_quest_hear(Request(None))) == {"pick": "", "how": "none"}


# ---- the chapter's rules, read from the page's own scripts --------------------------------------

@pytest.fixture(scope="module")
def book():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "quest_harness.js")], capture_output=True, text=True, timeout=120)
    assert done.returncode == 0, done.stderr[-3000:]
    return json.loads(done.stdout)


def test_the_game_is_offered_as_a_learning_game_with_tasks(book):
    assert book["registered"] == {"id": "quest", "title": "Cryptid Quest", "subject": "letters", "min": 4, "max": 14, "steps": [4, 6, 8, 10], "tasks": True}
    assert book["errors"] == []


def test_an_agent_comes_back_in_the_game_s_own_shape(book):
    f = book["fresh"]
    assert f["nothing"]["hero"] is None and f["nothing"]["part"] == "start" and f["nothing"]["done"] == {}
    assert f["rubbish"]["hero"] is None and f["rubbish"]["part"] == "start" and f["rubbish"]["items"] == ["glass", "torch"]
    assert f["rubbish"]["done"] == {"c1-forest-read": True} and f["rubbish"]["paid"] == {"c1-forest-read": "2026-12-07"} and f["rubbish"]["xp"] == 0
    k = f["kept"]
    assert k["hero"]["name"] == "Agent Pip" and k["level"] == 3 and k["part"] == "lake" and k["here"] == "forest" and k["clues"] == ["k1", "k2"]


def test_the_chapter_goes_forest_lake_fair_then_the_clubhouse(book):
    assert book["next"] == {"none": None, "first": "forest", "second": "lake", "third": "fair", "home": "treehouse", "closed": None}
    assert book["order"] == ["forest", "lake", "fair"] and book["home"] == "treehouse" and set(book["stops"]) == {"treehouse", "forest", "lake", "fair"}
    assert all(there for _, _, there, _ in book["routes"]), book["routes"]                       # a path on the map for every leg walked
    assert book["robodadLeg"] in book["order"] and book["suspects"] == ["bigfoot", "nessie", "mothman", "robodad"]


def test_a_challenge_is_worth_stars_once_a_day(book):
    assert book["stars"] == {"well": 2, "helped": 1, "goodScore": 2, "again": 0, "nextDay": 2, "left": 0}


def test_every_challenge_is_one_of_the_parts_and_each_has_its_own_key(book):
    keys = [c["key"] for c in book["challenges"]]
    assert len(keys) == len(set(keys)) == 8
    assert [c["mini"] for c in book["challenges"]] == ["read", "bridge", "count", "rescue", "science", "circuit", "tune", "whodunit"]
    assert {c["subject"] for c in book["challenges"]} <= {"letters", "numbers", "science", "world"}


def test_names_come_four_at_a_time_all_different_and_short(book):
    for four in book["names"]:
        assert len(four) == 4 and len(set(four)) == 4 and all(3 <= len(n) <= 30 and re.match(r"^[A-Z][A-Za-z ]+$", n) for n in four), four
    assert len({n for four in book["names"] for n in four}) > 300                                    # plenty of them


def test_levels_climb_with_experience(book):
    levels = book["levels"]
    assert levels[0][1] == 1 and all(b[1] >= a[1] for a, b in zip(levels, levels[1:]))
    assert all(low <= xp < high for xp, _, low, high in levels)
    assert {xp: lv for xp, lv, _, _ in levels}[25] == 2 and {xp: lv for xp, lv, _, _ in levels}[75] == 3 and {xp: lv for xp, lv, _, _ in levels}[150] == 4


def test_every_roll_of_the_dice_is_a_little_luck_and_never_a_loss(book):
    items = set(book["hatLists"]["items"])
    for roll in book["luck"]:
        assert roll["say"] and roll.get("xp", 0) > 0 and (not roll.get("item") or roll["item"] in items), roll
    assert book["luck"][19].get("hat") is True


def test_every_line_the_professor_says_suits_the_recorded_voice(book):
    assert len(book["lines"]) > 120
    for where, text in book["lines"]:
        assert len(text) <= 220, (where, len(text))
        assert A_LINE.match(text), (where, text)
        assert "{" not in text, (where, text)


def test_every_friend_takes_every_kindness_and_has_a_favourite(book):
    deeds = set(book["deeds"])
    assert deeds == {"wave", "bow", "sing", "snack", "dance", "joke"}
    for m in book["meet"]:
        assert set(m["deeds"]) == deeds | {"other"} and m["pairs"] and m["favourite"] in deeds, m
    assert {m["friend"] for m in book["meet"]} == {"bigfoot", "nessie", "mothman"}
    every = [w for _, words in book["deedWords"] for w in words]
    assert len(every) == len(set(every))                                                          # a word means one thing


def test_every_hat_draws_cleanly_and_every_thing_given_exists(book):
    for hat in book["hats"]:
        assert hat["calls"] > 5 and hat["depth"] == 0 and not hat["under"] and hat["bad"] == [], hat
    lists = book["hatLists"]
    hats = {h["hat"] for h in book["hats"]}
    assert set(lists["starter"]) <= hats and set(lists["level"]) <= hats and lists["end"] in hats
    assert not set(lists["starter"]) & set(lists["level"]) and lists["end"] not in lists["starter"] + lists["level"]
    assert set(lists["starterItems"]) <= set(lists["items"]) and set(lists["tokens"]) <= set(lists["items"]) and lists["endItem"] in lists["items"]


def test_a_deck_never_says_the_same_line_twice_running(book):
    a = book["deck"]["a"]
    assert all(x != y for x, y in zip(a, a[1:])) and set(a) == {"one", "two", "three"}
    assert book["deck"]["b"] == ["only", "only"] and book["deck"]["c"] == "plain Pip"


def test_the_hat_sits_on_top_of_the_agent_and_its_feet_on_the_ground(book):
    art = book["art"]
    assert art["hat"] == [50, 32] and art["bottom"] == 87 and 0.65 <= art["size"] <= 1.25
    assert book["artEmpty"]["hat"] == [50, 30] and book["artEmpty"]["bottom"] == 85


def test_the_cast_speaks_in_a_woman_s_voice_and_a_man_s_where_the_screen_has_them(book):
    c = book["cast"]
    assert c["android"]["she"] == "en-gb-x-gba-local" and c["android"]["he"] == "en-us-x-iol-local" and c["android"]["knownShe"] and c["android"]["knownHe"]
    assert c["android"]["order"][:2] == ["en-us-x-sfg-local", "en-gb-x-gba-local"] and "de-de-x-nfh-local" not in c["android"]["order"]   # women first; English only
    assert c["desk"]["she"] == "Google UK English Female" and c["desk"]["he"] == "Google UK English Male"
    assert c["plain"] == {"she": "English United Kingdom", "he": "", "knownShe": False, "knownHe": False,
                          "order": ["English United States", "English United Kingdom"]}                       # names that say nothing: the British one for her
    assert c["chosen"]["she"] == "English United States" and c["chosen"]["knownShe"] is True                    # a grown-up chose by ear
    assert c["gone"]["she"] == "English United Kingdom"                                                          # a choice the screen no longer has
    assert c["none"]["she"] == c["none"]["he"] == "" and c["nothing"]["order"] == []
    v = book["voices"]
    assert v["storyteller"]["who"] == v["nessie"]["who"] == "she" and v["bigfoot"]["who"] == v["mothman"]["who"] == "he" and v["robodad"]["who"] == "robot"


def test_a_culprit_owns_up_in_their_own_words():
    if not NODE:
        pytest.skip("node is not installed")
    script = ("const fs=require('fs'),vm=require('vm');globalThis.window=globalThis;"
              "vm.runInThisContext(fs.readFileSync('static/js/whodunit.js','utf8'));"
              "process.stdout.write(JSON.stringify(window.Whodunit.CONFESS_SAID));")
    done = subprocess.run([NODE, "-e", script], capture_output=True, text=True, timeout=60, cwd=str(ROOT))
    assert done.returncode == 0, done.stderr[-2000:]
    said = json.loads(done.stdout)
    assert set(said) == {"bigfoot", "nessie", "mothman", "robodad"}
    for who, (does, words) in said.items():
        assert A_LINE.match(does) and A_LINE.match(words) and len(does) <= 220 and len(words) <= 220, (who, does, words)

