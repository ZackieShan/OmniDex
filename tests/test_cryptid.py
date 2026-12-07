"""Cryptid Corner's server half (cryptid.py): what the page is offered, what a child typed, the
look at what the model wrote, the professor's own book, the writer, and the routes. The model is
stood in for: it answers as it is told to, and what it was asked is kept to be looked at.
The children are "Kid 1" and "Kid 2"; nothing here is anybody's real name."""
import asyncio
import collections
import os
import random
import socket
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import api  # noqa: E402
import cryptid as C  # noqa: E402
from settings import SPEC  # noqa: E402

GOOD = ("Just as the sun came up, Kid 1 and I were deep in the forest when we saw the Fluffy Sockasaurus. "
        "It was dancing a jig, and it was ever so fluffy and grumpy. When it saw us, it began to hop and then to giggle. "
        "It carried a sock in one hand and a teapot in the other. I said good day and raised my hat, which is not at "
        "all hairy. Then it waved goodbye and tiptoed home for tea.\n"
        "Favourite food: buttered crumpets\nSpecial talent: hopping backwards")


def body(**over):
    b = {"child": "Kid 1", "level": 8, "place": "forest", "when": "sunrise", "doing": "dancing",
         "words": {"adjective": ["fluffy", "grumpy"], "verb": ["hop", "giggle"], "noun": ["sock", "teapot"]},
         "name": "the Fluffy Sockasaurus"}
    b.update(over)
    return b


def asked(**over):
    return C.answers(body(**over), random.Random(3))


# ---- what the page is offered ---------------------------------------------------------------------

def test_the_menu_has_every_list_and_every_picture_once():
    m = C.menu()
    assert set(m) == {"places", "times", "doings", "words", "most"}
    assert [p["key"] for p in m["places"]] == ["forest", "swamp", "mountain", "beach", "lake", "backyard", "school", "store",
                                               "library", "bathtub", "moon", "zoo"]
    assert [t["key"] for t in m["times"]] == ["sunrise", "breakfast", "lunch", "afternoon", "sunset", "bedtime", "midnight", "rainy", "snowy"]
    assert len(m["doings"]) == 12 and all(set(x) == {"key", "label", "emoji", "says", "move"} for x in m["doings"])
    assert all(set(x) == {"key", "label", "emoji", "says"} for x in m["places"] + m["times"])
    moves = {"trot", "stomp", "swim", "fly", "slither", "drive", "shine", "float", "hop", "blast", "waddle", "wiggle", "spin",
             "bounce", "dance", "zoom", "sway", "sleep"}                      # Doodle's ways of moving, and the page's own "sleep"
    assert {d["move"] for d in m["doings"]} <= moves
    assert set(m["words"]) == {"adjective", "verb", "noun"}
    pictures = [x["emoji"] for x in m["places"] + m["times"] + m["doings"]] + [w["emoji"] for k in m["words"] for w in m["words"][k]]
    assert [e for e, n in collections.Counter(pictures).items() if n > 1] == []          # a small child never sees one picture mean two words
    for kind, words in m["words"].items():
        tiers = collections.Counter(w["tier"] for w in words)
        assert set(tiers) == {1, 2, 3} and tiers[1] >= 12, (kind, tiers)
        assert all(set(w) == {"word", "emoji", "tier"} and w["word"] == w["word"].lower().strip() for w in words)
        assert len({w["word"] for w in words}) == len(words)
    assert all(not C._blocked(w["word"]) for k in m["words"] for w in m["words"][k])
    assert m["most"] == {"name": 40, "child": 24, "letters": 16, "words": 2}


# ---- what a child typed ------------------------------------------------------------------------

@pytest.mark.parametrize("typed,kept", [
    ("Fluffy", "fluffy"), ("  wobbly  ", "wobbly"), ("ice cream", "ice cream"), ("jelly-bean", "jelly-bean"), ("o'clock", "o'clock"),
    ("Ünïcorn", "ünïcorn"), ("butterfly", "butterfly"), ("hello", "hello"), ("skill", "skill"), ("grape", "grape"), ("peek", "peek"),
    ("father", "father"), ("x", ""), ("a b c", ""), ("1234", ""), ("Bob2", ""), ("supercalifragilistic", ""), ("", ""), (None, ""),
    ("kill", ""), ("fat", ""), ("pee", ""), ("poopyhead", ""), ("stupid", ""), ("<b>", ""), ("sock!", ""), (42, ""),
])
def test_a_typed_word_is_a_plain_word_or_nothing(typed, kept):
    assert C.typed_word(typed) == kept


def test_a_creature_s_name_is_a_plain_name_or_nothing():
    assert C.creature_name("the  Fluffy   Sockasaurus") == "the Fluffy Sockasaurus"
    assert C.creature_name("Sir Wobbles") == "Sir Wobbles" and C.creature_name("Mister Pancake-Snorkel") == "Mister Pancake-Snorkel"
    assert C.creature_name("Captain O’Squeak") == "Captain O'Squeak"
    for bad in ("", "ab", "x" * 41, "R2D2", "the <i>Thing</i>", "the Scary Beast", None, ["a"]):
        assert C.creature_name(bad) == "", bad


# ---- the page's request -------------------------------------------------------------------------

def test_a_request_that_is_not_one_is_refused():
    for bad in (None, [], "story", body(place="volcano"), body(when="noon"), body(doing="fighting"), body(words=None),
                body(words={"adjective": ["fluffy"], "verb": ["hop"]}), body(words={"adjective": [], "verb": ["hop"], "noun": ["sock"]}),
                body(words={"adjective": ["a", "b", "c"], "verb": ["hop"], "noun": ["sock"]}),
                body(words={"adjective": [7], "verb": ["hop"], "noun": ["sock"]})):
        assert C.answers(bad) is None, bad


def test_one_word_of_a_kind_gets_a_second_and_a_refused_one_is_swapped():
    a = asked(words={"adjective": ["fluffy"], "verb": ["hop"], "noun": ["Sock"]})
    tier1 = {k: {w["word"] for w in C.WORDS[k] if w["tier"] == 1} for k in C.KINDS}
    for kind, first in (("adjective", "fluffy"), ("verb", "hop"), ("noun", "sock")):
        assert a["words"][kind][0] == first and a["words"][kind][1] in tier1[kind] and a["words"][kind][1] != first
    assert a["own"] == ["fluffy", "hop", "sock"] and a["swapped"] == []
    b = asked(words={"adjective": ["fluffy", "stinky"], "verb": ["hop", "poopy"], "noun": ["my kazoo", "sock"]})
    assert b["swapped"] == ["verb"] and b["words"]["noun"] == ["my kazoo", "sock"] and b["words"]["verb"][0] == "hop"
    assert "poopy" not in str(b)                                             # a refused word is nowhere in what is kept
    c = asked(words={"adjective": ["fluffy", "Fluffy"], "verb": ["hop", "hop"], "noun": ["sock", "sock"]})
    assert len(set(c["words"]["adjective"])) == 2 and c["own"] == ["fluffy", "hop", "sock"]


def test_who_found_it_and_what_it_is_called():
    assert asked()["child"] == "Kid 1"
    for nobody in ("", "Guest", "guest", None, "a" * 25, "<script>"):
        assert asked(child=nobody)["child"] == C.NOBODY, nobody                # the page's own label is nobody in particular
    bad = asked(name="the Scary Beast")
    assert bad["name"] == "the Fluffy Sockasaurus" and bad["swapped"] == ["name"]       # a name made from the child's own words
    assert asked(name="Sir Wobbles")["name"] == "Sir Wobbles"
    assert [asked(level=x)["level"] for x in (1, 3, 9, 14, 99, "x", None)] == [3, 3, 9, 14, 14, 8, 8]


# ---- how a word goes into a sentence -------------------------------------------------------------

def test_a_or_an_and_the_latin_name():
    assert [C.an(w) for w in ("enormous", "umbrella", "unicorn", "hour", "sock", "accordion", "one", "eucalyptus", "igloo")] == \
        ["an", "an", "a", "an", "a", "an", "a", "a", "an"]
    assert C.latin("x", {"adjective": ["fluffy"], "noun": ["sock"]}) == "Fluffius sockicus"
    assert C.latin("x", {"adjective": ["enormous"], "noun": ["banana"]}) == "Enormosus bananicus"
    assert C.latin("x", {"adjective": ["polite"], "noun": ["rubber duck"]}) == "Politus rubberduckicus"
    assert C.latin("x", {"adjective": ["magnificent"], "noun": ["compass"]}) == "Magnificentius compassicus"


def test_a_word_may_be_bent_as_a_story_bends_it():
    for word, text in (("hop", "it hopped about"), ("hop", "hopping"), ("dance", "dancing"), ("giggle", "it giggled"), ("fluffy", "fluffier"),
                       ("sock", "two socks"), ("rubber duck", "rubber ducks"), ("splash", "it splashes"), ("tiny", "the tiniest")):
        assert C.has_word(text, word), (word, text)
    assert not C.has_word("a socket", "sock") and not C.has_word("shopping", "hop")


# ---- the look at what the model wrote --------------------------------------------------------

def test_a_good_story_is_kept_with_its_notes():
    ok, why, parsed = C.check(GOOD, asked())
    assert ok and why == "" and len(parsed["sentences"]) == 6
    assert parsed["food"] == "buttered crumpets" and parsed["talent"] == "hopping backwards"
    assert parsed["sentences"][0].startswith("Just as the sun came up") and parsed["sentences"][-1] == "Then it waved goodbye and tiptoed home for tea."


def test_what_the_check_tidies():
    dressed = ("**The Fluffy Sockasaurus**\n\n" + GOOD.replace("Favourite food", "Favorite food").replace("tea.", "tea 🫖.")
               .replace("I said", "“Good day!” I said").replace("hairy.", "hairy. Favourite drink: hot cocoa"))
    ok, why, parsed = C.check(dressed, asked())
    assert ok, why
    assert parsed["sentences"][0].startswith("Just as")                       # the title above it is gone
    assert not any("drink" in s.lower() or "🫖" in s or "*" in s for s in parsed["sentences"])     # a made-up note is not read out
    assert any(s.startswith('"Good day!"') for s in parsed["sentences"]) and parsed["food"] == "buttered crumpets"
    ok, _, _ = C.check(GOOD.replace("I said good day", "We laughed until our tummies hurt, and I said good day"), asked())
    assert ok                                                                # innocent as it stands
    ok, _, parsed = C.check(GOOD.replace("Special talent: hopping backwards", "Special talent: being stupid"), asked())
    assert ok and parsed["talent"] == ""                                     # a note that is not for the game is dropped (the code's own is used)


def test_a_sentence_too_long_for_one_go_is_cut_where_it_can_be():
    long = ("Then it found a sock under the biggest tree in the forest, and it began to giggle and to hop all around the tree "
            "trunk until the birds came down to watch, and the teapot started to whistle a very silly tune for everybody there.")
    ok, why, parsed = C.check(GOOD.replace("Then it waved goodbye and tiptoed home for tea.", long), asked())
    assert ok, why
    assert all(len(s) <= C.SENTENCE_MOST for s in parsed["sentences"]) and len(parsed["sentences"]) == 7
    ok, why, _ = C.check(GOOD.replace("Then it waved goodbye and tiptoed home for tea.", "Then " + "very " * 60 + "long."), asked())
    assert not ok and why == "a sentence too long to say"


@pytest.mark.parametrize("text,why", [
    ("", "nothing written"),
    (None, "nothing written"),
    ("The Fluffy Sockasaurus was fluffy. It could hop. It had a sock.", "3 sentences"),
    (" ".join(["The Fluffy Sockasaurus was fluffy and grumpy and could hop and giggle with a sock and a teapot."] * 11), "11 sentences"),
    ("The Fluffy Sockasaurus was fluffy. It was grumpy. It could hop. It could giggle. It had a sock and a teapot.", "21 words"),
    (" ".join(["The Fluffy Sockasaurus was so very fluffy and grumpy, and it could hop and giggle all day long with its sock and its "
               "teapot and its friends."] * 8), "216 words"),
    (GOOD.replace("tiptoed home for tea", "screamed all the way home"), "a word not for this game"),
    (GOOD.replace("tiptoed home for tea", "went home. I'm sorry, but I cannot write more"), "a word not for this game"),
    (GOOD.replace("the Fluffy Sockasaurus", "a creature"), "the name is not in it"),
    (GOOD.replace("fluffy and grumpy", "lovely").replace("hop and then to giggle", "dance").replace("a sock in one hand and a teapot in the other",
                                                                                                    "a bag"), "the child's words are not in it"),
])
def test_a_story_that_is_not_for_this_game_is_refused(text, why):
    ok, said, _ = C.check(text, asked())
    assert not ok and said == why


def test_the_name_may_be_shortened_but_not_left_out():
    shorter = GOOD.replace("the Fluffy Sockasaurus", "the Sockasaurus")
    assert C.check(shorter, asked())[0]
    assert C.check(GOOD.replace("the Fluffy Sockasaurus", "Sir Wobbles"), asked(name="Sir Wobbles"))[0]


def test_the_child_s_own_words_must_be_in_it_and_not_only_the_ones_added():
    a = asked(words={"adjective": ["stinky"], "verb": ["twirl"], "noun": ["bucket"]})
    added = [a["words"][k][1] for k in C.KINDS]
    story = ("Just as the sun came up, Kid 1 and I were deep in the forest when we saw the Fluffy Sockasaurus. "
             f"It was dancing a jig, and it was ever so {added[0]}. When it saw us, it began to {added[1]}. "
             f"It carried {C.an(added[2])} {added[2]} on its head. I said good day and raised my hat, which is not at all hairy. "
             "Then it waved goodbye and tiptoed home for tea.")
    ok, why, _ = C.check(story, a)
    assert not ok and why == "the child's words are not in it"


# ---- the professor's own book --------------------------------------------------------------------

def test_every_page_of_the_book_passes_the_check_whatever_the_words():
    rng = random.Random(11)
    names = ["the Fluffy Sockasaurus", "Sir Wobbles", "the Great Grumpy Wumpus", "Mister Pancake-Snorkel"]
    for page in range(len(C.BOOK)):
        assert 6 <= len(C.BOOK[page]) <= 8
        for _ in range(60):
            words = {k: rng.sample([w["word"] for w in C.WORDS[k]], rng.choice([1, 2])) for k in C.KINDS}
            a = C.answers(body(child=rng.choice(["Kid 1", "Kid 2", ""]), place=rng.choice(C.PLACES)["key"], when=rng.choice(C.TIMES)["key"],
                               doing=rng.choice(C.DOINGS)["key"], words=words, name=rng.choice(names)), rng)
            told = C.book(a, rng, page)
            ok, why, parsed = C.check(" ".join(told["sentences"]) + "\nFavourite food: " + told["food"] + "\nSpecial talent: " + told["talent"], a)
            assert ok, (page, why, told["sentences"])
            assert parsed["sentences"] == told["sentences"]
            whole = " ".join(told["sentences"])
            assert all(C.has_word(whole, w) for k in C.KINDS for w in a["words"][k]), (page, a["words"])
            assert all(s[0].isupper() or s[0] in "\"'" for s in told["sentences"])
            for article, word in __import__("re").findall(r"\b(a|an) (\w+)", whole):
                if word.lower() in {w["word"].split()[0] for k in C.KINDS for w in C.WORDS[k]}:
                    assert article == C.an(word), (article, word)


def test_the_book_s_story_has_the_professor_s_lines_around_it():
    told = C.book(asked(), random.Random(1), 0)
    assert told["intro"] == "The story of the Fluffy Sockasaurus. By Professor Sasquatch. No relation."
    assert told["outro"] in C.OUTROS and told["food"] in C.FOODS and told["talent"] in C.TALENTS
    assert told["source"] == "book" and told["latin"] == "Fluffius sockicus" and told["swapped"] == []
    assert told["sentences"][0] == "Just as the sun came up, Kid 1 spotted something fluffy deep in the forest."
    assert C.book(asked(name="Sir Wobbles"), random.Random(1), 0)["intro"].startswith("The story of Sir Wobbles. By")
    # the case file is in the story: its food and its talent, each once, just before the last sentence
    whole = " ".join(told["sentences"])
    assert told["food"] in whole and told["talent"] in whole and told["sentences"][-1] == "Then it waved goodbye and tiptoed home for tea."
    assert all(len(line) <= 220 for line in C.OUTROS) and all(not C._blocked(x) for x in C.FOODS + C.TALENTS + C.OUTROS)


def test_the_case_file_is_in_the_story_once():
    rng = random.Random(4)
    story = ["Kid 1 and I saw the Fluffy Sockasaurus.", "It was very fluffy.", "Then it went home."]
    told = C.with_case_file(story, "blueberry pancakes", "whistling backwards", rng)
    assert len(told) == 5 and told[0] == story[0] and told[-1] == story[-1]
    assert sum("blueberry pancakes" in line for line in told) == 1 and sum("whistling backwards" in line for line in told) == 1
    # a story that speaks of them already is left as it is (the whole of it, or its longest word)
    said = ["It ate a stack of pancakes.", "It was whistling backwards all day.", "Then it went home."]
    assert C.with_case_file(said, "blueberry pancakes", "whistling backwards", rng) == said
    one = ["It ate one marshmallow pillow.", "Its special talent is whistling backwards.", "Then it went home."]
    assert C.with_case_file(one, "marshmallow pillows", "whistling backwards", rng) == one       # one or many, the same food
    assert C.with_case_file(["One line."], "toast", "", rng)[0] == "One line."      # (never before the first line)
    # a sentence of the story that has "special talent:" in it is the story's own, not a case-file line
    a = asked()
    inside = GOOD.replace("It carried a sock", "Then it showed us its special talent: hopping backwards. It carried a sock")
    ok, why, parsed = C.check(inside, a)
    assert ok and "Then it showed us its special talent: hopping backwards." in parsed["sentences"], (why, parsed.get("sentences"))
    for food in C.FOODS:                                                            # every line reads right with every food and talent
        for line in C.FOOD_LINES:
            assert len(line.format(food=food)) <= 200 and not C._blocked(line.format(food=food))
    for talent in C.TALENTS:
        for line in C.TALENT_LINES:
            assert len(line.format(talent=talent)) <= 200 and not C._blocked(line.format(talent=talent))


def test_the_labels_a_model_writes_before_its_parts_are_not_read_out():
    a = asked()
    text = "Case file:\nFavourite food: cinnamon cake\nSpecial talent: sneezing sparkles\nStory: " + GOOD.split("\nFavourite")[0]
    ok, why, parsed = C.check(text, a)
    assert ok, why
    assert parsed["food"] == "cinnamon cake" and parsed["talent"] == "sneezing sparkles"
    assert parsed["sentences"][0].startswith("Just as the sun came up") and not any("Case file" in x or x.startswith("Story") for x in parsed["sentences"])


# ---- the writer -------------------------------------------------------------------------------------

class Model:
    """The model, made up: it writes `writes`, or fails, or takes `takes` seconds of the made-up clock."""

    def __init__(self, writes=GOOD, clock=None):
        self.writes, self.asked, self.fail, self.clock, self.takes = writes, [], None, clock, 0.0

    def __call__(self, url, body, timeout=0):
        self.asked.append((url, body, timeout))
        if self.clock is not None:
            self.clock.now += self.takes
        if self.fail:
            raise self.fail
        text = self.writes.pop(0) if isinstance(self.writes, list) else self.writes
        return {"choices": [{"message": {"content": text}}]}


class Clock:
    def __init__(self):
        self.now = 100.0

    def __call__(self):
        return self.now


def writer(model, name="a-story-model", clock=None):
    return C.Writer(engine=lambda: "http://engine.test/", model=lambda: name, send=model, clock=clock or Clock())


def test_the_model_s_story_is_told_when_it_passes_the_check():
    m = Model()
    told = writer(m).write(asked(), random.Random(2))
    assert told["source"] == "model" and told["why"] == "" and told["food"] == "buttered crumpets"
    assert told["intro"].endswith("No relation.") and told["latin"] == "Fluffius sockicus" and len(told["sentences"]) == 8
    assert "buttered crumpets" in told["sentences"][5] + told["sentences"][6] and "hopping backwards" in " ".join(told["sentences"][5:7])
    url, sent, timeout = m.asked[0]
    assert url == "http://engine.test/v1/chat/completions" and sent["model"] == "a-story-model" and timeout == C.DEADLINE
    assert sent["messages"][0]["content"] == C.PROMPT and "Kid 1" in sent["messages"][1]["content"]
    assert "Describing words: fluffy, grumpy." in sent["messages"][1]["content"] and sent["messages"][1]["content"].endswith("Case file:")
    assert set(told) == {"name", "latin", "words", "swapped", "intro", "sentences", "outro", "food", "talent", "source", "why", "took"}


def test_the_book_takes_over_when_the_model_cannot_be_used():
    m = Model()
    told = writer(m, name="").write(asked())
    assert told["source"] == "book" and told["why"] == "off" and m.asked == []           # no model named: nobody is asked
    m.fail = OSError("nobody there")
    told = writer(m).write(asked())
    assert told["source"] == "book" and told["why"] == "failed"
    m.fail = socket.timeout("timed out")
    assert writer(m).write(asked())["why"] == "late"
    clock = Clock()
    slow = Model(clock=clock)
    slow.takes = C.DEADLINE + 5                                              # it answered, but after the child had been told
    told = writer(slow, clock=clock).write(asked())
    assert told["source"] == "book" and told["why"] == "late" and told["took"] == C.DEADLINE + 5


def test_a_story_the_check_refuses_is_asked_for_again_while_there_is_time():
    bad = GOOD.replace("tiptoed home for tea", "screamed all the way home")
    m = Model(writes=[bad, GOOD])
    told = writer(m).write(asked())
    assert told["source"] == "model" and len(m.asked) == 2
    clock = Clock()
    m = Model(writes=[bad, GOOD], clock=clock)
    m.takes = C.DEADLINE - C.SECOND_TRY + 1                                  # too little time left for a second try
    told = writer(m, clock=clock).write(asked())
    assert told["source"] == "book" and told["why"] == "check: a word not for this game" and len(m.asked) == 1
    m = Model(writes=[bad, bad])
    told = writer(m).write(asked())
    assert told["source"] == "book" and len(m.asked) == 2 and "scream" not in " ".join(told["sentences"]).lower()


def test_the_model_is_warmed_once_in_a_while_and_only_when_there_is_one(monkeypatch):
    started = []
    monkeypatch.setattr(C.threading, "Thread", lambda target, name, daemon: type("T", (), {"start": lambda self: started.append(target)})())
    clock = Clock()
    m = Model()
    w = writer(m, clock=clock)
    assert w.warm() is True and w.warm() is False
    started[0]()
    assert m.asked[0][1]["max_tokens"] == 1 and m.asked[0][1]["model"] == "a-story-model"
    clock.now += C.WARM_EVERY + 1
    assert w.warm() is True and len(started) == 2
    m.fail = OSError("nobody there")
    started[1]()                                                             # a failed warm-up is no harm
    assert writer(Model(), name="").warm() is False


# ---- the routes and the setting ---------------------------------------------------------------

class Request:
    def __init__(self, body):
        self.body = body

    async def json(self):
        if self.body is None:
            raise ValueError("not json")
        return self.body


def test_the_routes(monkeypatch):
    assert api.api_cryptid_menu() == C.menu()
    word = lambda b: asyncio.run(api.api_cryptid_word(Request(b)))
    assert word({"word": "  Fluffy "}) == {"ok": True, "word": "fluffy"}
    assert word({"word": "poopyhead"}) == {"ok": False} and word({"word": ""}) == {"ok": False}      # a refused word is never sent back
    assert word(None) == {"ok": False} and word(["fluffy"]) == {"ok": False}
    assert word({"name": "Sir Wobbles"}) == {"ok": True, "name": "Sir Wobbles"} and word({"name": "the Scary Beast"}) == {"ok": False}
    m = Model()
    monkeypatch.setattr(api, "_cryptid", writer(m))
    story = lambda b: asyncio.run(api.api_cryptid_story(Request(b)))
    told = story(body())
    assert told["source"] == "model" and told["name"] == "the Fluffy Sockasaurus" and len(m.asked) == 1
    for bad in (None, ["x"], body(place="volcano")):
        assert story(bad).status_code == 400
    monkeypatch.setattr(api, "_cryptid", writer(Model(), name=""))
    assert story(body())["source"] == "book" and api.api_cryptid_warm() == {"warming": False}


def test_the_setting_names_the_model_and_says_what_empty_does():
    spec = SPEC["cryptid_model"]
    assert spec["default"] == "chat-moe-cpu" and spec["type"] == "str" and spec["group"] == "Fun" and not spec["restart"]
    assert "Empty: always the book" in spec["help"] and "chat-lite-cpu" in spec["help"]
