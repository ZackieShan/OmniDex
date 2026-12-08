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


def test_an_agent_keeps_what_it_heard_chose_met_and_was_dealt_within_bounds():
    kept = Q.kept_save(agent(heard=["a1", "b2", "a1", "TOO-LONG-MARK", "c3", 7] + [f"m{i}" for i in range(500)],
                             flags={"c1-goats": "help", "c1-smelly": True, "c1-no": False, "BAD": True, "c1-x": "Not Id", "c1-n": 3},
                             met=["bigfoot", "skunkape", "Bad Id", "bigfoot"], dealt=["c1-muffins", "c1-map", "<x>"]))
    assert len(kept["heard"]) == 400 and kept["heard"][-1] == "m499" and "TOO-LONG-MARK" not in kept["heard"]
    assert kept["flags"] == {"c1-goats": "help", "c1-smelly": True}
    assert kept["met"] == ["bigfoot", "skunkape"] and kept["dealt"] == ["c1-muffins", "c1-map"]
    assert Q.kept_save(agent(heard=["b", "a", "b"]))["heard"] == ["a", "b"]          # a line heard again is the newest
    many = Q.kept_save(agent(done={f"c{i % 4}-s{i}": True for i in range(1200)}))
    assert len(many["done"]) == Q.DONE_MOST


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


def test_a_visitor_s_agent_can_be_filed_under_a_player(house):
    move = lambda body: asyncio.run(api.api_quest_move(Request(body)))
    assert move({"to": "Kid 1"}) == {"error": "nothing to move"}
    keep({"who": "", "save": agent(hero={"name": "Captain Noodle", "drawing": DRAWN}, friends=["nessie"])})
    assert move({"to": "Kid 1"}) == {"ok": True}
    assert api.api_quest_save(who="")["save"] is None and api.api_quest_save(who="Kid 1")["save"]["hero"]["name"] == "Captain Noodle"
    assert api.api_cryptid_friends(who="Kid 1")["met"] == ["nessie"] and api.api_cryptid_friends(who="")["met"] == []
    keep({"who": "", "save": agent(hero={"name": "Scout Twig", "drawing": DRAWN})})
    assert move({"to": "Kid 1"}) == {"taken": True}                                              # Kid 1 has one already: asked first
    assert move({"to": "Kid 1", "replace": True}) == {"ok": True} and api.api_quest_save(who="Kid 1")["save"]["hero"]["name"] == "Scout Twig"
    bad = {"error": "bad request"}
    assert move({"to": ""}) == bad and move({"to": "Guest"}) == bad and move({"to": "Stranger"}) == bad and move(None) == bad


def test_an_agent_keeps_its_lost_things_and_the_riddles_it_was_asked():
    kept = Q.kept_save(agent(v=2, lost=[{"kind": "item", "id": "acorn"}, {"kind": "hat", "id": "wizard"}, {"kind": "car", "id": "x"}, "x"], riddles=["sun", "BAD", "dog"]))
    assert kept["v"] == 2 and kept["lost"] == [{"kind": "item", "id": "acorn"}, {"kind": "hat", "id": "wizard"}] and kept["riddles"] == ["sun", "dog"]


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
    # (Chapter 1's first stories open one after another, as they always did, and the swamp opens with the lake; a
    # second story opens as the first ones are done, so the next open place after the lake is the pines in the forest)
    assert book["next"] == {"none": None, "first": "forest", "second": "swamp", "third": "forest", "home": "forest", "closed": None}
    assert book["order"] == ["forest", "swamp", "lake", "fair"] and book["home"] == "treehouse" and set(book["stops"]) == {"treehouse", "forest", "lake", "fair", "swamp"}
    assert all(there for _, _, there, _ in book["routes"]), book["routes"]                       # a path on the map for every leg walked
    assert book["robodadLeg"] in book["order"] and book["suspects"] == ["bigfoot", "nessie", "mothman", "robodad"]


def test_a_challenge_is_worth_stars_once_a_day(book):
    assert book["stars"] == {"well": 2, "helped": 1, "goodScore": 2, "again": 0, "nextDay": 2, "left": 0}


def test_every_challenge_is_one_of_the_parts_and_each_has_its_own_key(book):
    keys = [c["key"] for c in book["challenges"]]
    assert len(keys) == len(set(keys)) == 14
    assert [c["mini"] for c in book["challenges"]] == ["color", "read", "bridge", "field", "field", "field", "count", "rescue", "field",
                                                         "science", "circuit", "field", "tune", "whodunit"]
    assert {"c1-forest-read", "c1-forest-bridge", "c1-lake-count", "c1-lake-rescue", "c1-fair-science", "c1-fair-circuit"} <= set(keys)   # the first saves' keys
    assert {c["subject"] for c in book["challenges"]} <= {"letters", "numbers", "science", "world"}


def test_names_come_four_at_a_time_all_different_and_short(book):
    for four in book["names"]:
        assert len(four) == 4 and len(set(four)) == 4 and all(3 <= len(n) <= 30 and re.match(r"^[A-Z][A-Za-z ]+$", n) for n in four), four
    assert len({n for four in book["names"] for n in four}) > 300                                    # plenty of them


def test_levels_climb_with_experience(book):
    levels = book["levels"]
    assert levels[0][1] == 1 and all(b[1] >= a[1] for a, b in zip(levels, levels[1:]))
    assert all(low <= xp < high for xp, _, low, high in levels)
    at = {xp: lv for xp, lv, _, _ in levels}
    assert at[55] == 1 and at[60] == 2 and at[175] == 2 and at[180] == 3 and at[360] == 4 and at[600] == 5     # a hat is earned


def test_an_agent_of_the_first_ladder_keeps_its_level_and_how_far_along_it_was(book):
    ladder = book["ladder"]
    assert ladder["first"] == [[0, 0, 1], [30, 72, 2], [75, 180, 3], [80, 192, 3], [150, 360, 4], [249, 598, 4], [250, 600, 5], [400, 960, 6]]
    assert ladder["migrated"]["xp"] == 192 and ladder["migrated"]["level"] == 3 and ladder["migrated"]["v"] == 2
    assert ladder["kept"]["xp"] == 80 and ladder["kept"]["level"] == 2
    assert ladder["lost"]["lost"] == [{"kind": "item", "id": "acorn"}, {"kind": "hat", "id": "wizard"}] and ladder["lost"]["riddles"] == ["sun", "dog"]


def test_riddles_are_kind_to_small_readers_and_harder_for_big_ones(book):
    riddles = book["riddles"]
    assert len(riddles) >= 20 and len({r["id"] for r in riddles}) == len(riddles)
    for r in riddles:
        assert A_LINE.match(r["q"]) and len(r["q"]) <= 220 and r["q"].endswith("?"), r["q"]
        words = [r["a"][1]] + [n[1] for n in r["no"]]
        assert len(r["no"]) == 2 and len(set(words)) == 3 and all(x[0] for x in [r["a"]] + r["no"]), r
    young = dict(book["riddleFor"])
    assert all(next(x for x in riddles if x["id"] == i)["level"] <= 3 for i in young[3])
    assert all(next(x for x in riddles if x["id"] == i)["level"] >= 8 for i in young[12])
    assert len(set(book["riddleFresh"])) == 6                                                      # not the same one twice running
    assert set(book["chapterRiddles"]["legs"]) <= {"forest", "lake", "fair", "treehouse"} and book["chapterRiddles"]["gift"]


def test_the_raccoon_says_kindly_what_he_took_and_how_to_win_it_back(book):
    r = book["raccoon"]
    for key in ("took", "where", "nothing", "back"):
        assert len(r[key]) >= 3, key                                       # said a different way each time
        for line in r[key]:
            line = line.replace("{thing}", "shiny acorn")
            assert A_LINE.match(line) and len(line) <= 160, (key, line)


def test_every_roll_of_the_dice_means_something_and_there_are_dozens_of_happenings(book):
    bands, happen, items = book["bands"], book["happen"], set(book["hatLists"]["items"])
    assert bands[:3] == ["lose"] * 3 and bands[19] == "hat" and set(bands) == {"lose", "block", "side", "find", "hat"}
    total = sum(len(v) for v in happen.values())
    assert total >= 36, total                                                                      # a few dozen
    ids = [e["id"] for v in happen.values() for e in v]
    assert len(ids) == len(set(ids))
    useful = book["hatLists"]["useful"]
    for e in happen["find"]:
        assert e["item"] in items and useful.get(e["item"]), e                                     # a thing found does something
    friends = {"bigfoot", "nessie", "mothman"}
    for e in happen["block"]:
        assert e["ways"] and e["other"] and (e["other"].get("riddle") or e["other"].get("count")), e  # always a way past
        for w in e["ways"]:
            assert (w.get("item") in items and useful.get(w["item"])) or w.get("friend") in friends, (e["id"], w)
    for e in happen["lose"]:
        assert "{thing}" in e["took"] and (not e.get("protect") or e["protect"] in items), e
    assert {e["id"] for e in happen["side"]} <= set(book["side"]) and len(happen["side"]) >= 8
    assert len(set(book["happening"][:6])) == 6                                                   # not the same one again and again
    for name in ("clover", "star", "ticket", "biscuit", "apple", "honey", "key", "umbrella", "balloon", "torch", "compass"):
        assert useful.get(name), name


def test_the_ducklings_are_counted_at_each_player_s_level(book):
    for level, all_ in book["ducklings"]:
        for d in all_:
            assert d["answer"] == d["n"] + d["more"] and d["n"] >= 2, d
            if level <= 5:
                assert d["more"] == 0 and 2 <= d["n"] <= 5
            elif level <= 8:
                assert d["more"] == 0 and 4 <= d["n"] <= 9
            else:
                assert 3 <= d["more"] <= 9 and 4 <= d["n"] <= 9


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
    assert c["android"]["she"] == "en-us-x-sfg-local" and c["android"]["he"] == "en-us-x-iol-local" and c["android"]["knownShe"] and c["android"]["knownHe"]
    assert c["android"]["prof"] == "en-gb-x-rjs-local"                                            # his own: the British man's, never hers
    assert c["android"]["order"][:2] == ["en-us-x-sfg-local", "en-gb-x-gba-local"] and "de-de-x-nfh-local" not in c["android"]["order"]   # women first; English only
    assert c["desk"]["she"] == "Google UK English Female" and c["desk"]["he"] == c["desk"]["prof"] == "Google UK English Male"
    # names that say nothing (the wall tablet's): the British one stays the professor's, so hers is another
    assert c["plain"] == {"she": "English United States", "he": "", "prof": "English United Kingdom", "knownShe": False, "knownHe": False,
                          "order": ["English United States", "English United Kingdom"]}
    assert c["chosen"]["she"] == "English United States" and c["chosen"]["knownShe"] is True                    # a grown-up chose by ear
    assert c["gone"]["she"] == "English United States"                                                           # a choice the screen no longer has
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


def test_chapter_two_follows_the_glow_to_the_desert_the_mountain_and_the_moon(book):
    two = next(c for c in book["chapters"] if c["n"] == 2)
    assert two["order"] == ["desert", "mountain", "moon"] and two["home"] == "treehouse"
    assert two["friends"] == ["littlemen", "greys", "nordics"] and all(two["known"])                 # aliens of real UFO stories
    assert two["suspects"] == ["greys", "nordics", "raccoon", "robodad"] and set(two["suspects"]) <= set(two["party"])
    assert two["sources"] == ["scene", "littlemen", "greys", "nordics", "robodad"] and two["crime"] == "battery"
    minis = [(c["mini"], c["data"]) for c in two["challenges"]]
    for wanted in [("rocket", {"to": "moon"}), ("rescue", {"problem": "ledge"}), ("circuit", {"lights": "beacon"}),
                   ("tune", {"tune": "mothership"}), ("science", {"topic": "stars"}), ("science", {"topic": "planets"}),
                   ("countdown", {"kind": "auto", "theme": "launch"}), ("read", {"sign": "desert"})]:
        assert wanted in minis, wanted
    assert two["challenges"][-1]["mini"] == "whodunit" and two["tune"] == "mothership"
    keys = [c["key"] for c in two["challenges"]]
    assert len(keys) == len(set(keys)) and all(k.startswith("c2-") for k in keys)


def test_every_chapter_is_whole_and_everything_it_gives_exists(book):
    items, hats, deeds = set(book["hatLists"]["items"]), {h["hat"] for h in book["hats"]}, set(book["deeds"])
    numbers = [c["n"] for c in book["chapters"]]
    assert numbers == list(range(1, len(numbers) + 1)) and len(numbers) >= 2
    assert len({c["id"] for c in book["chapters"]}) == len(numbers)
    for c in book["chapters"]:
        places = c["order"] + [c["home"]]
        assert c["title"] and c["icon"] and set(c["stops"]) == set(places), c["id"]
        if c["legacy"]:
            assert all(r[2] or r[3] for r in c["routes"]), c["routes"]                              # a path for every leg, walked in order
        else:                                                                                       # (walked in any order: a leg with no path drawn is a gentle curve)
            ends = {end for p in c["paths"] for end in p.split(">")}
            assert ends <= set(places) and set(c["order"]) <= ends, (c["id"], c["paths"])
        assert set(c["tokens"]) <= items and c["endItem"] in items and c["endHat"] in hats, c["id"]
        assert c["endHat"] not in book["hatLists"]["starter"] + book["hatLists"]["level"]
        assert c["robodadLeg"] in places and set(c["riddleLegs"]) <= set(places)
        assert all(set(d) == deeds | {"other"} for d in c["deeds"]) and set(c["favourites"]) <= deeds
    ends = [c["endHat"] for c in book["chapters"]]
    assert len(set(ends)) == len(ends)                                                               # a new hat for each case closed
    assert {"littlemen", "greys", "nordics"} <= set(book["plural"])


def test_the_new_cast_has_voices_and_the_nordics_a_woman_s(book):
    for who in ("littlemen", "greys", "nordics", "raccoon"):
        assert who in book["voices"], who
    assert book["voices"]["nordics"]["who"] == "she"


def test_chapter_two_s_road_has_desert_and_space_happenings_of_its_own(book):
    items, useful = set(book["hatLists"]["items"]), book["hatLists"]["useful"]
    usual = {e["id"] for v in book["happen"].values() for e in v}
    friends = {"bigfoot", "nessie", "mothman", "littlemen", "greys", "nordics"}
    own = dict(book["chapterHappen"])
    assert own["c1"] == {} and sum(len(v) for v in own["c2"].values()) >= 10
    ids = [e["id"] for v in own["c2"].values() for e in v]
    assert len(ids) == len(set(ids)) and not set(ids) & usual
    for e in own["c2"].get("find", []):
        assert e["item"] in items and useful.get(e["item"]), e
    for e in own["c2"].get("block", []):
        assert e["ways"] and (e["other"].get("riddle") or e["other"].get("count")), e
        for w in e["ways"]:
            assert (w.get("item") in items and useful.get(w["item"])) or w.get("friend") in friends, (e["id"], w)
    for e in own["c2"].get("lose", []):
        assert "{thing}" in e["took"], e
    picks = set(book["chapterPicks"])
    assert {"camel", "crater", "bison", "hippo"} <= picks                                          # mixed in with the usual ones


def test_the_first_chapters_are_one_stage_at_each_stop_opening_one_after_another(book):
    c1, c2 = book["legacy"]["shape"]
    assert c1["order"] == ["forest", "swamp", "lake", "fair"] and c2["order"] == ["desert", "mountain", "moon"]
    assert c1["order"] == ["forest", "swamp", "lake", "fair"]
    assert c1["sites"]["forest"][0] == {"id": "s1", "needs": [], "steps": ["trailhead", "paint", "read", "bridge"], "meet": True}   # (the old steps, and a choice first)
    assert c1["sites"]["lake"][0] == {"id": "s1", "needs": ["forest.s1"], "steps": ["count", "rescue"], "meet": True}
    assert c1["sites"]["fair"][0] == {"id": "s1", "needs": ["lake.s1"], "steps": ["science", "circuit"], "meet": True}
    assert [len(c1["sites"][site]) for site in c1["order"]] == [2, 2, 2, 2]
    assert c2["sites"]["moon"][0]["steps"] == ["countdown", "rocket", "planets"] and c2["sites"]["moon"][0]["needs"] == ["mountain.s1"]
    assert c1["crimes"] == ["muffins"] and c2["crimes"][0] == "battery"            # (Chapter 2 has more crimes since; the Glow Battery is still its first)


def test_every_save_of_the_first_chapters_finds_its_place(book):
    c1 = book["legacy"]["c1"]
    assert c1["start"] == {"forest": "open", "lake": "locked", "fair": "locked", "swamp": "locked", "finale": False, "next": "forest",
                           "stage": {"forest": "s1", "lake": "s1", "fair": "s1", "swamp": "s1"}}
    assert c1["forestHalf"]["forest"] == "open" and c1["forestHalf"]["next"] == "forest" and c1["forestHalf"]["stage"]["forest"] == "s1"
    # Bigfoot won over: the lake and the swamp open; the pines (the forest's second story) wait for the lake
    assert (c1["forestMet"]["forest"], c1["forestMet"]["lake"], c1["forestMet"]["fair"], c1["forestMet"]["swamp"], c1["forestMet"]["next"]) == ("locked", "open", "locked", "open", "swamp")
    assert c1["lakeHalf"]["lake"] == "open" and book["legacy"]["resume"] == "rescue"      # the step after the one done
    # a save that won all three friends over before the new stories: the clubhouse is ready, the new places open too
    assert c1["allMet"]["finale"] is True and c1["finale"]["finale"] is True
    assert (c1["allMet"]["forest"], c1["allMet"]["fair"], c1["allMet"]["swamp"]) == ("open", "open", "open")
    assert c1["closed"]["next"] is None
    assert (c1["newKeys"]["stage"]["forest"], c1["newKeys"]["stage"]["lake"], c1["newKeys"]["fair"]) == ("s2", "s2", "open")   # kept the new way too
    c2 = book["legacy"]["c2"]
    assert (c2["start"]["desert"], c2["start"]["mountain"], c2["start"]["moon"]) == ("open", "locked", "locked")
    assert c2["mountain"]["mountain"] == "open" and c2["moonHalf"]["moon"] == "open" and c2["allMet"]["next"] == "treehouse"


def test_a_chapter_of_the_new_kind_opens_several_sites_and_waits_where_it_says(book):
    p = book["practice"]
    assert p["shape"] == {"order": ["meadow", "pond", "cave"], "ids": {"meadow": ["s1", "s2"], "pond": ["s1"], "cave": ["s1"]}, "crimes": ["muffins"]}
    assert (p["fresh"]["meadow"], p["fresh"]["pond"], p["fresh"]["cave"], p["fresh"]["finale"]) == ("open", "open", "locked", False)
    assert (p["meadowFirst"]["meadow"], p["meadowFirst"]["pond"], p["meadowFirst"]["next"]) == ("locked", "open", "pond")   # its second stage waits for the pond
    assert (p["pondFirst"]["meadow"], p["pondFirst"]["pond"]) == ("open", "done")
    assert p["both"]["meadow"] == "open" and p["both"]["stage"]["meadow"] == "s2"
    assert p["allButCave"]["finale"] is True and p["allButCave"]["cave"] == "locked" and p["allButCave"]["next"] == "treehouse"   # an optional stage
    assert p["goats"]["cave"] == "open" and p["goats"]["flags"] == {"c9-goats": "help"}
    assert p["keys"] == {"stage": "c9-meadow-s2", "step": "c9-meadow-s2-more", "first": "c9-meadow-hello", "meet": "c9-meadow-s2-meet"}


def test_every_kind_of_condition_holds_when_it_should(book):
    h = book["holds"]
    assert all(h["yes"]), h["yes"]
    assert not any(h["no"]), h["no"]
    assert h["text"][0] == "Plain." and h["text"][1] == "{A.|B.}" and h["text"][2:] == ["Brave!", "Else.", "", ""]



SHARED = ("SAYS.", "USED.", "LOSE.", "SIDE.", "HAPPEN.", "HATS.", "ITEMS.", "LOST_", "c2.HAPPEN.")
OFTEN = ("SAYS.back", "SAYS.done", "SAYS.map", "SAYS.roll", "SAYS.clue", "SAYS.hatOn", "SAYS.levelUp", "SAYS.riddleRight", "SAYS.riddleWrong",
         "SAYS.arrive", "SAYS.stageDone", "SAYS.mapChoose", "SAYS.drawn", "SAYS.named")


def test_every_shared_line_is_said_many_ways_and_never_too_long(book):
    """Nobody says the same thing twice: every line of the shared book has its choices (vary.js), the ones said
    often at least twelve ways; every way fits the recorded voice (160 characters at most, a whole sentence)."""
    ways = {}
    for where, count, _ in book["ways"]:
        if where.startswith(SHARED):
            ways[where] = min(ways.get(where, count), count)
    assert len(ways) > 150
    few = {w: n for w, n in ways.items() if n < 3}
    assert not few, few
    for key in OFTEN:
        assert ways[key] >= 12, (key, ways[key])
    for where, text in book["lines"]:
        if where.startswith(SHARED):
            assert len(text) <= 160 and A_LINE.match(text) and "{" not in text and "  " not in text, (where, text)


def test_every_chapter_and_the_practice_one_are_written_soundly(book):
    assert book["checks"]["practice"] == []
    for ch, problems in book["checks"]["chapters"]:
        assert problems == [], (ch, problems)
    assert book["practiceShape"]["order"] == ["meadow", "pond", "cave"] and book["practiceShape"]["finaleNeeds"] == ["meadow.s2", "pond.s1"]


def test_a_broken_chapter_is_told_what_is_wrong(book):
    said = " | ".join(book["checks"]["broken"])
    for wanted in ("a choice has two to four options", "an encounter needs a way open to everybody", "a way leads to an outcome there is not: nowhere",
                   "two steps with the same id", "needs a flag nothing sets: missing", "needs a stage there is not: a.s9",
                   "every site needs a place on the map (stops)", "a name the save cannot keep (small letters, digits, dashes, 32 at most): c8-BadFlag",
                   "a name the save cannot keep (small letters, digits, dashes, 32 at most): c8-a-a-step-with-a-name-far-too-long-to-keep",
                   "a.s1.four: a thing there is not: moonrock", "a.s3: travels to a place there is not: nowhere"):
        assert wanted in said, wanted


def test_an_encounter_offers_its_ways_in_order_and_greys_what_cannot_be_taken(book):
    w = book["ways2"]
    assert [k for k, _, _ in w["none"]] == ["trait", "friend", "item", "learn", "kind"]          # a friend's trait first, a kind way last
    assert [ok for _, ok, _ in w["none"]] == [False, False, False, True, True]                  # (nobody along, nothing in the backpack)
    assert [ok for _, ok, _ in w["some"]] == [False, True, True, True, True] and w["some"][1][2] == "nessie"
    assert w["paws"] == [["trait", True, "raccoon"], ["trait", False, ""], ["kind", True, ""]]   # the raccoon's clever paws; nobody flies


def test_dewdrop_the_calm_fairy_has_a_soft_voice_of_her_own(book):
    d, nessie, story = book["voices"]["dewdrop"], book["voices"]["nessie"], book["voices"]["storyteller"]
    assert d["who"] == "she" and d["rate"] < 0.9 and (d["pitch"], d["rate"]) != (nessie["pitch"], nessie["rate"]) != (story["pitch"], story["rate"])


def test_each_time_a_chapter_is_played_a_crime_not_dealt_yet_comes_first(book):
    first, second = book["deals"][:3], book["deals"][3:6]
    assert sorted(first) == ["bell", "map", "muffins"] and sorted(second) == ["bell", "map", "muffins"]   # every one before any again
    assert second == first and book["deals"][6] == first[0]                       # then the one dealt longest ago
    assert book["dealt"] == ["c7-" + c for c in second[1:] + [first[0]]]
    assert book["dealUnknown"] == "muffins" and book["dealOld"] == "muffins"     # a crime nobody wrote: the muffins


def test_a_line_with_choices_is_told_from_one_only_to_be_filled_in(book):
    assert book["hasChoices"] == [True, True, False, False, True, False]     # (a blank before the first bar, a hidden word's bar)


def test_a_chapter_brings_its_own_places_figures_hats_things_voices_groups_and_riddles(book):
    h = book["hooks"]
    assert h["refused"] == ["refused"] * 5                                    # (a bad id, a place with nothing to paint, ...)
    assert h["place"] and h["figure"] and h["plural"] and h["hat"] and h["item"]
    assert h["carried"] == {"voice": 1.4, "storyteller": "she", "plural": True, "place": True, "figure": True, "hat": True, "item": True, "same": "c7"}
    assert h["riddles"] == {"theirs": True, "ours": True}                     # its own riddles, asked as well as the book's


def test_a_chapter_can_draw_its_own_map_from_the_society_s_pieces(book):
    k = book["hooks"]["kit"]
    assert "qx-paper" in k["paper"] and "The Dream Map" in k["paper"] and "#5f3dc4" in k["paper"]
    assert k["paths"].count("<path") == 2 and "stroke-dasharray" in k["paths"]
    assert ">N</text>" in k["compass"] and "<g transform=\"translate(10 20)" in k["tree"] and k["hill"].count("<path") == 2
    assert k["stars"] == '<circle cx="1" cy="2" r="3" fill="#fff3bf"/>' and k["esc"] == "&lt;b&gt;&quot;x&quot;&lt;/b&gt;"
    assert "M300 548 L 60 560" in book["hooks"]["woods"]                    # Chapter 1's woods draw the paths it is given


def test_no_line_a_chapter_writes_is_shown_or_said_raw():
    """Every line a chapter writes goes through its conditions (text) and its choices (vary) before it is shown or
    said: RoboDad's card, the meeting, the road's happenings, riddles, the map's lines, the labels of choices and ways."""
    src = (ROOT / "static" / "js" / "quest.js").read_text()
    for raw in ("talk(M.", "talk(R.", "await say(R.", "narrate(R.q", "esc(R.q)", "text: M.peek", "[joined, M.token]", "riddle(mine, '🐢', T.who)",
                "vary(ev.say)", "esc(ev.say)", "label: o.label", "ev.other.say, ", ", ev.saved, ", "took: ev.took", "of R.lines", "M.deeds[deed] || M.deeds.other;",
                "x.w.say, 'Onward"):
        assert raw not in src, raw
    assert not re.search(r"(?<!text\()mapFirst\(\) :|(?<!text)\(mapNext\(\)\[", src)          # the map's lines too


def test_every_line_of_the_professor_s_goes_through_line_and_so_its_choices():
    """Chapter 2's offer on the first page once showed its choices raw ({A brand new case...|...}): every one of the
    professor's lines is now asked for with line() (a chapter's own way of saying it, its conditions, its choices)."""
    src = (ROOT / "static" / "js" / "quest.js").read_text()
    assert "fill(B.SAYS" not in src
    assert re.findall(r"B\.SAYS\.\w+", src) == []                           # (only sayOf reads the book's, by key)
    assert "line('nextUp'" in src and "'🎤 ' + line('listening')" in src
    assert re.findall(r"B\.USED\.\w+", src) == []                           # (what is said when a thing is used: used(), as said now)
    assert "fill(B.RACCOON" not in src and "fill(H." not in src
    for raw in ("<span>${esc(said)}</span>", "<p>${esc(said)}</p>", "bub.textContent = said;"):   # (put on the page straight: shown as said)
        assert raw not in src, raw


def test_the_practice_chapter_takes_a_thing_back_and_rides_home_to_the_finale(book):
    """A step can take a thing back (Chapter 4's power cell goes into the teleporter), and a stage can end by
    travelling straight to the clubhouse (after the teleporter): the practice chapter does both, the browser check
    plays them, and a chapter that names a thing or a place there is not is told so."""
    assert book["practiceShape"]["moves"] == {
        "travel": ["meadow.s2>home"],
        "things": ["meadow.s1.thanks:+clover", "meadow.s2.door:-brasskey", "pond.s1.key:+brasskey", "cave.s1.gift:+star"]}
    src = (ROOT / "static" / "js" / "quest.js").read_text()
    assert "if (step.take && has(step.take)) useUp(step.take);" in src
    assert src.count("const away = travelOf(st.travel);") == 2                 # (a stage's end, with a meeting or without)
    assert "storyThings()" in src                                               # (what the story takes back, never the raccoon's)

