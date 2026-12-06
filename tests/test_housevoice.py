"""Lines spoken in a voice recorded on this box (housevoice.py). The voice engine is stood in
for: it "speaks" tones. No real engine is asked and nobody's voice is in here."""
import io
import json
import math
import os
import struct
import sys
import threading
import time
import wave
from pathlib import Path

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import api  # noqa: E402
import housevoice  # noqa: E402
from housevoice import HouseVoice, clean, longest_for, spoken, tidy  # noqa: E402
from settings import SPEC, is_secret  # noqa: E402

RATE = 24000


def clip(*parts):
    """A made-up clip: (seconds, loud?) one after another."""
    frames = b""
    for seconds, loud in parts:
        count = int(RATE * seconds)
        frames += b"".join(struct.pack("<h", int(3000 * math.sin(i * 0.09)) if loud else 0) for i in range(count))
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(frames)
    return out.getvalue()


def seconds_of(wav):
    with wave.open(io.BytesIO(wav)) as w:
        return w.getnframes() / w.getframerate()


class Engine:
    """The voice engine, made up: one recorded voice, and it says what it is told to."""

    def __init__(self, answers=None, voices=("nan",)):
        self.voices = list(voices)
        self.answers = list(answers or [])          # clips to hand out in turn; then a plain one
        self.said = []
        self.listed = 0
        self.away = False
        self.hold = None                             # an Event: speaking waits for it

    def __call__(self, url, body=None, timeout=0):
        if self.away:
            raise OSError("nobody there")
        if body is None:
            assert url.endswith("/upstream/chatterbox-tts/v1/voices")
            self.listed += 1
            return json.dumps({"voices": self.voices}).encode()
        assert url.endswith("/v1/audio/speech") and body["model"] == "chatterbox-tts"
        self.said.append((body["voice"], body["input"]))
        if self.hold:
            self.hold.wait(5)
        return self.answers.pop(0) if self.answers else clip((0.1, False), (0.3 + 0.03 * len(body["input"]), True), (0.3, False))


def voice(tmp_path, engine=None, **more):
    """A voice box whose engine has been asked which voices it has, as a page does when the games open."""
    engine = engine or Engine()
    hv = HouseVoice(folder=tmp_path / "voice", send=engine, engine=lambda: "http://engine.test", **more)
    hv.names()
    return hv, engine


# ---- what is a line, and how a clip is tidied -----------------------------------------------

def test_a_line_is_one_short_line_of_plain_text():
    assert clean("  Trace   big B. ") == "Trace big B."
    assert clean("") == "" and clean(None) == "" and clean(7) == "" and clean("x" * 221) == ""
    assert clean("two\nlines") == "two lines" and clean("a\x07bell") == ""


def test_a_clip_loses_the_silence_around_it_and_says_how_long_the_sound_is():
    tidied, lasts, pause = tidy(clip((0.5, False), (0.8, True), (0.7, False)))
    assert 0.79 <= lasts <= 0.81 and pause < 0.05
    assert 0.98 <= seconds_of(tidied) <= 1.02                     # the sound, with a little kept before and after
    with pytest.raises(ValueError):
        tidy(clip((0.5, False)))
    with pytest.raises(ValueError):
        tidy(b"not a clip at all")


def test_a_word_said_twice_shows_as_a_pause_and_its_first_saying_can_be_kept():
    twice = clip((0.1, False), (0.4, True), (0.6, False), (0.4, True), (0.2, False))
    _, lasts, pause = tidy(twice)
    assert 1.39 <= lasts <= 1.41 and 0.59 <= pause <= 0.61
    first, lasts, _ = tidy(twice, first_part=True)
    assert 0.39 <= lasts <= 0.41 and seconds_of(first) < 0.65


def test_only_a_very_short_line_is_measured_and_a_lone_letter_is_asked_for_as_a_sentence():
    assert longest_for("Trace big B.") is None and longest_for("Which one starts like moon?") is None
    assert 0.7 < longest_for("bee") < 0.9 and 0.9 < longest_for("7") < 1.1 and longest_for("Well done") > 1.0
    assert spoken("b") == "The letter B." and spoken("B") == "The letter B." and spoken("bee") == "bee"
    assert longest_for(spoken("b")) is None


# ---- asking for a line ---------------------------------------------------------------------------

def test_a_line_is_made_once_kept_and_handed_out_again(tmp_path):
    hv, engine = voice(tmp_path)
    how, first = hv.ask("nan", "Trace big B.", wait=3)
    assert how == "ready" and first[:4] == b"RIFF" and engine.said == [("nan", "Trace big B.")]
    how, again = hv.ask("nan", "  Trace  big B. ", wait=0)
    assert how == "ready" and again == first and len(engine.said) == 1            # not made twice
    kept = list((tmp_path / "voice").glob("*/*.wav"))
    assert len(kept) == 1 and "nan" not in str(kept[0]) and "Trace" not in str(kept[0])
    # another copy of the app, later: the clip is still there
    other, engine2 = voice(tmp_path)
    assert other.ask("nan", "Trace big B.")[0] == "ready" and engine2.said == []


def test_a_line_asked_for_before_the_voices_are_known_is_not_refused(tmp_path):
    engine = Engine()
    hv = HouseVoice(folder=tmp_path / "voice", send=engine, engine=lambda: "http://engine.test")
    assert hv.ask("nan", "The app has just started.", wait=0) == ("making", None)   # the screen's own voice, this once
    deadline = time.time() + 3
    while engine.listed < 1 and time.time() < deadline:
        time.sleep(0.02)
    time.sleep(0.05)
    assert hv.ask("nan", "The app has just started.", wait=3)[0] == "ready"
    assert hv.ask("nobody", "Hello.", wait=1) == ("no", None)


def test_a_line_that_is_not_ready_in_time_is_being_made_and_there_the_next_time(tmp_path):
    engine = Engine()
    engine.hold = threading.Event()
    hv, _ = voice(tmp_path, engine)
    assert hv.names() == ["nan"]
    began = time.time()
    assert hv.ask("nan", "A new line.", wait=0.2) == ("making", None)
    assert time.time() - began < 1.5
    assert hv.ask("nan", "A new line.", wait=0) == ("making", None) and len(engine.said) == 1   # asked for once
    engine.hold.set()
    assert hv.ask("nan", "A new line.", wait=3)[0] == "ready"
    assert len(engine.said) == 1


def test_what_cannot_be_said_is_refused(tmp_path):
    hv, engine = voice(tmp_path)
    assert hv.ask("somebody else", "Hello.", wait=1) == ("no", None)             # not a voice the engine has
    assert hv.ask("nan", "", wait=1) == ("no", None) and hv.ask("nan", "x" * 300, wait=1) == ("no", None)
    assert engine.said == []


def test_a_one_word_line_said_twice_is_made_again(tmp_path):
    twice = clip((0.1, False), (0.4, True), (0.6, False), (0.4, True), (0.2, False))
    once = clip((0.1, False), (0.4, True), (0.2, False))
    hv, engine = voice(tmp_path, Engine(answers=[twice, once]))
    how, got = hv.ask("nan", "bee", wait=3)
    assert how == "ready" and len(engine.said) == 2
    assert tidy(got)[1] < 0.5                                                    # the one said once


def test_said_twice_every_time_the_first_saying_is_kept(tmp_path):
    twice = clip((0.1, False), (0.4, True), (0.6, False), (0.4, True), (0.2, False))
    hv, engine = voice(tmp_path, Engine(answers=[twice, twice, twice]))
    how, got = hv.ask("nan", "bee", wait=3)
    assert how == "ready" and len(engine.said) == housevoice.TRIES
    assert tidy(got)[1] < 0.5 and tidy(got)[2] < housevoice.PAUSE


def test_a_sentence_is_made_once_whatever_its_length(tmp_path):
    long = clip((0.1, False), (1.0, True), (0.5, False), (1.2, True), (0.2, False))   # a pause in a sentence is a comma
    hv, engine = voice(tmp_path, Engine(answers=[long]))
    how, got = hv.ask("nan", "Yes! Bee and ball both start with B.", wait=3)
    assert how == "ready" and len(engine.said) == 1 and tidy(got)[1] > 2.5


def test_a_lone_letter_is_asked_of_the_engine_as_a_sentence_but_kept_under_its_own_line(tmp_path):
    hv, engine = voice(tmp_path)
    assert hv.ask("nan", "B", wait=3)[0] == "ready"
    assert engine.said == [("nan", "The letter B.")]
    assert hv.ask("nan", "B", wait=0)[0] == "ready" and len(engine.said) == 1


def test_lines_named_ahead_of_time_are_made_while_nobody_waits_and_a_waited_for_line_goes_first(tmp_path):
    engine = Engine()
    engine.hold = threading.Event()
    hv, _ = voice(tmp_path, engine)
    assert hv.ahead("nan", ["One.", "Two.", "Three.", "", 7, "x" * 300]) == 3
    assert hv.ahead("somebody else", ["One."]) == 0 and hv.ahead("nan", "One.") == 0
    time.sleep(0.15)                                                              # the first is being made
    assert hv.ask("nan", "Wanted now.", wait=0) == ("making", None)
    engine.hold.set()
    assert hv.ask("nan", "Wanted now.", wait=3)[0] == "ready"
    said = [line for _, line in engine.said]
    assert said.index("Wanted now.") <= 1                                         # ahead of what was only named
    deadline = time.time() + 5
    while len(engine.said) < 4 and time.time() < deadline:
        time.sleep(0.05)
    assert sorted(said[:0] + [line for _, line in engine.said]) == ["One.", "Three.", "Two.", "Wanted now."]
    assert hv.ahead("nan", ["One.", "Two."]) == 0                                 # kept already


def test_with_the_engine_away_a_game_is_told_at_once_and_it_is_tried_again_later(tmp_path):
    now = [1_800_000_000.0]
    engine = Engine()
    hv, _ = voice(tmp_path, engine, clock=lambda: now[0])
    assert hv.names() == ["nan"]
    engine.away = True
    began = time.time()
    assert hv.ask("nan", "The engine has gone.", wait=3) == ("no", None)          # no clip, and no long wait
    assert time.time() - began < 2
    assert hv.ask("nan", "Another.", wait=3) == ("no", None)
    engine.away = False
    assert hv.ask("nan", "Another.", wait=3) == ("no", None)                      # not asked again straight away
    now[0] += housevoice.AWAY_FOR + 1
    assert hv.ask("nan", "Another.", wait=3)[0] == "ready"


def test_a_box_without_an_engine_has_no_voices_and_says_so_quickly(tmp_path):
    engine = Engine()
    engine.away = True
    hv, _ = voice(tmp_path, engine)
    assert hv.names() == [] and hv.known() == [] and hv.ask("nan", "Hello.", wait=2) == ("no", None)
    assert hv.ahead("nan", ["Hello."]) == 0
    nowhere = HouseVoice(folder=tmp_path / "v2", send=engine, engine=lambda: "")
    assert nowhere.names() == []


def test_the_list_of_voices_is_not_asked_for_on_every_line_and_an_old_one_never_makes_a_line_wait(tmp_path):
    now = [1_800_000_000.0]
    engine = Engine()
    hv, _ = voice(tmp_path, engine, clock=lambda: now[0])
    assert hv.names() == ["nan"] and hv.names() == ["nan"] and engine.listed == 1
    assert hv.known() == ["nan"] and engine.listed == 1
    now[0] += housevoice.NAMES_FOR + 5
    engine.voices = ["nan", "pop"]
    assert hv.known() == ["nan"] and engine.listed == 1                           # a page being loaded wakes nothing
    assert hv.ask("nan", "Hello there.", wait=3)[0] == "ready"                    # the old list serves, and is asked for again
    deadline = time.time() + 3
    while engine.listed < 2 and time.time() < deadline:
        time.sleep(0.02)
    assert engine.listed == 2 and hv.names() == ["nan", "pop"]


def test_the_folder_is_kept_under_its_size_the_longest_unused_going_first(tmp_path):
    hv, engine = voice(tmp_path, keep_bytes=60_000)
    for n in range(4):
        assert hv.ask("nan", "Line number %d of them." % n, wait=3)[0] == "ready"
        past = time.time() - 1000 + n
        for path in (tmp_path / "voice").glob("*/*.wav"):
            if abs(path.stat().st_mtime - time.time()) < 5:
                os.utime(path, (past, past))
    hv._clear_old()
    left = list((tmp_path / "voice").glob("*/*.wav"))
    assert 0 < len(left) < 4 and sum(p.stat().st_size for p in left) <= 60_000
    assert hv.kept("nan", "Line number 0 of them.") is None and hv.kept("nan", "Line number 3 of them.") is not None
    assert hv.forget() == len(left) and list((tmp_path / "voice").glob("*/*.wav")) == []


# ---- the routes, and the setting ------------------------------------------------------------------

@pytest.fixture
def house(tmp_path, monkeypatch):
    engine = Engine()
    hv = HouseVoice(folder=tmp_path / "voice", send=engine, engine=lambda: "http://engine.test")
    monkeypatch.setattr(api, "_house_voice", hv)
    chosen = {"game_voice": ""}
    monkeypatch.setattr(api.settings, "get", lambda key, default=None: chosen.get(key, default))
    return engine, chosen


def test_a_page_is_told_which_voices_there_are_and_which_is_chosen(house):
    engine, chosen = house
    assert api.api_voice() == {"voices": ["nan"], "chosen": ""}
    chosen["game_voice"] = "nan"
    assert api.api_voice(wake=0) == {"voices": ["nan"], "chosen": "nan"}
    chosen["game_voice"] = "a voice that was deleted"
    assert api.api_voice()["chosen"] == ""                                        # the screens fall back to their own


def test_the_route_hands_out_a_clip_or_says_it_is_being_made_or_that_there_is_none(house):
    engine, _ = house
    api.api_voice()
    ready = api.api_voice_say(text="Find the letter M.", voice="nan", wait=3)
    assert ready.status_code == 200 and ready.media_type == "audio/wav" and ready.body[:4] == b"RIFF"
    assert "max-age" in ready.headers["cache-control"]
    engine.hold = threading.Event()
    making = api.api_voice_say(text="Not made yet.", voice="nan", wait=0)
    assert making.status_code == 202 and making.headers["cache-control"] == "no-store"
    engine.hold.set()
    assert api.api_voice_say(text="Hello.", voice="nobody", wait=1).status_code == 404
    assert api.api_voice_say(text="x" * 400, voice="nan", wait=1).status_code == 404


def test_the_voice_is_a_setting_anybody_may_see_and_the_engines_address_has_a_default():
    assert SPEC["game_voice"]["default"] == "" and not is_secret("game_voice") and SPEC["game_voice"]["group"] == "Voice"
    assert SPEC["voice_engine_url"]["default"].startswith("http://127.0.0.1:") and not SPEC["voice_engine_url"]["restart"]


def test_no_voice_and_no_clip_belongs_in_the_repository():
    root = Path(__file__).resolve().parent.parent
    assert not list(root.glob("**/*.wav")) or all("node_modules" in str(p) or "/static/" in str(p) for p in root.glob("**/*.wav"))
    assert str(housevoice.FOLDER).endswith("/.skydex/voice")                      # the run folder, outside the project
