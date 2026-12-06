"""Name That!: the bank of things to be named, and the routes that hand out the questions and
a picture of each thing. Wikimedia is stood in for: nothing here goes out to a network."""
import copy
import io
import os
import sys
import urllib.error

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import api  # noqa: E402
import namethat  # noqa: E402


def drawing(width=1200, height=800, clear=True):
    """A picture as Wikimedia might send it: a drawing cut out of its background."""
    from PIL import Image
    image = Image.new("RGBA" if clear else "RGB", (width, height), (0, 0, 0, 0) if clear else (40, 90, 160))
    for x in range(width // 4, width // 2):
        for y in range(height // 4, height // 2, 7):
            image.putpixel((x, y), (200, 60, 30, 255) if clear else (200, 60, 30))
    out = io.BytesIO()
    image.save(out, "PNG")
    return out.getvalue()


class Wikimedia:
    """Stands in for the far end: counts what it was asked, and can be told to refuse."""

    def __init__(self):
        self.asked, self.refuse, self.picture = [], 0, drawing()      # refuse: how many more times to say "too many requests"

    def __call__(self, url):
        self.asked.append(url)
        if self.refuse:
            self.refuse -= 1
            raise urllib.error.HTTPError(url, 429, "slow down", None, None)
        return ("image/png", self.picture)


@pytest.fixture
def far(tmp_path, monkeypatch):
    far = Wikimedia()
    monkeypatch.setattr(api, "_photo_dir", tmp_path / "photos")
    monkeypatch.setattr(api, "_fetch_image", far)
    monkeypatch.setattr(api, "_namethat_fill", {"running": False, "at": 0.0})
    monkeypatch.setattr(api, "NAMETHAT_GAP", 0.0)
    monkeypatch.setattr(api, "NAMETHAT_REST", 0.0)
    return far


# ---- the bank ------------------------------------------------------------------

def test_the_bank_has_nothing_wrong_with_it():
    bank = namethat.bank()
    assert namethat.problems(bank) == []
    ids = [c["id"] for c in bank["categories"]]
    assert ids == ["dinosaurs", "animals", "birds", "cats", "dogs", "fish"]
    assert sum(len(c["entries"]) for c in bank["categories"]) >= 170


def test_every_thing_has_a_picture_somebody_looked_at_and_no_two_share_one():
    bank = namethat.bank()
    entries = [e for c in bank["categories"] for e in c["entries"]]
    assert all(e[4] for e in entries), [e[0] for e in entries if not e[4]]
    assert len(namethat.pictures(bank)) == len(entries)


def test_a_clue_never_says_the_name_and_the_check_would_notice():
    bank = copy.deepcopy(namethat.bank())
    animals = next(c for c in bank["categories"] if c["id"] == "animals")
    lion = next(e for e in animals["entries"] if e[0] == "a lion")
    lion[3] = "This lion lives in a family called a pride, and the male has a mane."
    animals["kin"].append(["a lion", "a unicorn"])
    animals["entries"][1][2] = 7
    wrong = namethat.problems(bank)
    assert any("'a lion' says ['lion']" in p for p in wrong), wrong
    assert any("'a unicorn', which is not an entry" in p for p in wrong), wrong
    assert any("has rank 7" in p for p in wrong), wrong


def test_things_that_would_be_confused_are_kept_apart():
    bank = namethat.bank()
    by = {c["id"]: c for c in bank["categories"]}

    def never(category, a, b):
        find = lambda name: next(e for e in by[category]["entries"] if e[0] == name)  # noqa: E731
        return namethat.apart(by[category])(find(a), find(b))

    assert never("birds", "an owl", "a snowy owl")                    # the same last word
    assert never("animals", "an okapi", "a giraffe")                  # the okapi's clue speaks of the giraffe
    assert never("dinosaurs", "Tyrannosaurus rex", "Carnotaurus")     # and the other way round
    assert never("cats", "a Siamese", "a Ragdoll")                    # listed as kin: one clue would fit both
    assert not never("animals", "a lion", "a tiger") and not never("dogs", "a Poodle", "a Beagle")


def test_an_address_is_made_from_a_file_name_and_nothing_else():
    assert namethat.slug("a Tasmanian devil") == "tasmanian-devil" and namethat.slug("Tyrannosaurus rex") == "tyrannosaurus-rex"
    assert namethat.slug("an Arctic tern") == "arctic-tern"
    address = namethat.address("Made up (animal), 1 & 2.jpg")
    assert address == "https://commons.wikimedia.org/wiki/Special:FilePath/Made_up_%28animal%29%2C_1_%26_2.jpg?width=960"
    assert namethat.stamp("One.jpg") != namethat.stamp("Two.jpg") and namethat.stamp("") == ""


def test_the_game_is_handed_names_clues_and_stamps_but_no_file_names():
    sent = api.api_namethat()
    assert len(sent["categories"]) == 6
    wombat = next(e for e in sent["categories"][1]["entries"] if e[0] == "a wombat")
    assert wombat[1] == 2 and "burrow" in wombat[2] and len(wombat) == 4 and len(wombat[3]) == 6
    bank = namethat.bank()
    files = {e[4] for c in bank["categories"] for e in c["entries"]}
    assert not any(isinstance(x, str) and x in files for c in sent["categories"] for e in c["entries"] for x in e)


# ---- the pictures --------------------------------------------------------------

def test_a_picture_is_fetched_once_and_kept(far):
    first = api.api_namethat_picture("animals", "wombat")
    assert first.status_code == 200 and first.media_type == "image/jpeg"
    assert len(far.asked) == 1 and far.asked[0].startswith("https://commons.wikimedia.org/wiki/Special:FilePath/") and far.asked[0].endswith("?width=960")
    again = api.api_namethat_picture("animals", "wombat")
    small = api.api_namethat_picture("animals", "wombat", w=480)
    assert len(far.asked) == 1                                        # the kept one served both
    from PIL import Image
    wide, narrow = Image.open(io.BytesIO(again.body)), Image.open(io.BytesIO(small.body))
    assert wide.width == 960 and narrow.width == 480 and narrow.height == 320
    assert wide.mode == "RGB" and wide.getpixel((5, 5))[0] > 240      # what was see-through is white, not black
    assert small.headers["cache-control"].startswith("public")


def test_only_things_in_the_bank_have_pictures(far):
    assert api.api_namethat_picture("animals", "unicorn").status_code == 404
    assert api.api_namethat_picture("planets", "wombat").status_code == 404
    assert api.api_namethat_picture("animals", "../../etc/passwd").status_code == 404
    assert far.asked == []


def test_told_to_slow_down_it_rests_and_asks_once_more(far):
    far.refuse = 1
    assert api.api_namethat_picture("birds", "puffin").status_code == 200
    assert len(far.asked) == 2 and far.asked[0] == far.asked[1]


def test_a_picture_that_cannot_be_fetched_is_not_kept_and_is_asked_for_again(far):
    far.refuse = 2
    refused = api.api_namethat_picture("birds", "puffin")
    assert refused.status_code == 404 and refused.headers["cache-control"] == "no-store"
    assert api.api_namethat_picture("birds", "puffin").status_code == 200      # the next time the game asks
    assert len(far.asked) == 3


def test_a_small_picture_stays_as_small_as_it_is():
    from PIL import Image
    data = namethat.small(drawing(300, 200, clear=False), 960)
    assert Image.open(io.BytesIO(data)).size == (300, 200)
    assert namethat.small(b"not a picture", 480) is None


def test_opening_the_game_fetches_what_is_missing_behind_it(far, monkeypatch):
    started = []

    class Thread:
        def __init__(self, target=None, args=(), daemon=None):
            started.append((target, args))

        def start(self):
            pass

    monkeypatch.setattr(api.threading, "Thread", Thread)
    files = namethat.pictures()
    api.api_namethat_picture("animals", "wombat")
    said = api.api_namethat_fetch()
    assert said == {"kept": 1, "of": len(files), "fetching": True}
    assert len(started) == 1 and len(started[0][1][0]) == len(files) - 1
    assert api.api_namethat_fetch()["fetching"] is True and len(started) == 1      # one at a time
    # the fill itself: everything missing, one after the other
    fetched = api._namethat_fill_run(started[0][1][0][:6])
    assert fetched == 6 and len(far.asked) == 7 and api._namethat_fill["running"] is False
    # it stopped, and something is still missing: not tried again straight away, but later
    assert api.api_namethat_fetch() == {"kept": 7, "of": len(files), "fetching": False} and len(started) == 1
    monkeypatch.setattr(api, "NAMETHAT_AGAIN", 0.0)
    assert api.api_namethat_fetch()["fetching"] is True and len(started) == 2


def test_a_fill_gives_up_when_the_far_end_keeps_refusing(far):
    far.refuse = 999
    api._namethat_fill["running"] = True
    assert api._namethat_fill_run(namethat.pictures()[:30]) == 0
    assert len(far.asked) == 8 and api._namethat_fill["running"] is False      # four pictures, each asked for twice


def test_pictures_are_fetched_one_at_a_time_and_a_caller_does_not_wait_for_ever(far, monkeypatch):
    import threading
    import time
    monkeypatch.setattr(api, "NAMETHAT_GAP", 0.05)
    inside, most, asked_at = [0], [0], []
    lock = threading.Lock()

    def slow(url):
        with lock:
            inside[0] += 1
            most[0] = max(most[0], inside[0])
            asked_at.append(time.time())
        time.sleep(0.03)
        with lock:
            inside[0] -= 1
        return ("image/png", far.picture)

    monkeypatch.setattr(api, "_fetch_image", slow)
    files = namethat.pictures()[:5]
    threads = [threading.Thread(target=api._namethat_full, args=(f,)) for f in files + files]      # ten callers, five pictures
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert most[0] == 1 and len(asked_at) == 5                           # never two at once, and each picture once
    assert min(b - a for a, b in zip(asked_at, asked_at[1:])) >= 0.045   # and not too fast
    # the gate is busy: a caller with no time to wait goes without, and nothing is asked
    api._namethat_gate.acquire()
    try:
        assert api._namethat_full(namethat.pictures()[9], wait=0.05) is None and len(asked_at) == 5
    finally:
        api._namethat_gate.release()


def test_with_everything_kept_nothing_is_fetched(far, monkeypatch):
    monkeypatch.setattr(api, "_namethat_kept", lambda file: True)
    monkeypatch.setattr(api.threading, "Thread", lambda **k: pytest.fail("nothing is missing"))
    files = namethat.pictures()
    assert api.api_namethat_fetch() == {"kept": len(files), "of": len(files), "fetching": False}


def test_the_game_is_scored_like_the_others():
    assert "namethat" in api.GAMES
