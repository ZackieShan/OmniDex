"""Speech in a voice recorded on this box.

The box that runs OmniDex may also run a voice engine that speaks in a voice somebody in the
house recorded (an OpenAI-style ``/v1/audio/speech`` server). When it does, and a recorded
voice is chosen in the menu, the games speak in that voice instead of the screen's own.

Two things make that work for a small child's game, where a line has to come at once:

  - A line is made once and kept. The games say the same few hundred lines over and over, so
    after the first time a line costs nothing. The clips live under ``~/.skydex/voice/``.
  - A page says how long it will wait. A line that is ready comes back at once; one the engine
    can make in that time comes back a little later; for one that would take longer the page is
    told "being made" and speaks with the screen's own voice this once.

A game can also name lines it is about to need (``ahead``): those are made when nothing is
waiting. One line is made at a time, whoever asks.

Nothing here knows whose voice it is. The names come from the engine at run time, and the
clips are a person's voice: they stay in the run folder and never belong in a repository.
"""

from __future__ import annotations

import array
import collections
import hashlib
import io
import json
import logging
import os
import re
import threading
import time
import urllib.error
import urllib.request
import wave
from pathlib import Path
from typing import Any, Callable, Deque, Dict, List, Optional, Tuple

logger = logging.getLogger(__name__)

FOLDER = Path(os.path.expanduser("~/.skydex/voice"))
ENGINE = "http://127.0.0.1:9090"
MODEL = "chatterbox-tts"

MAX_TEXT = 220                # a game line, not a speech
KEEP_BYTES = 400 * 1024 * 1024
WAITING_MOST = 40             # lines somebody is waiting for
LATER_MOST = 600              # lines asked for ahead of time
NAMES_FOR = 60.0              # how long the list of voices is believed
AWAY_FOR = 20.0               # after the engine failed, how long before it is tried again
TRIES = 3                     # a very short line is made again when it comes out too long

QUIET = 600                   # below this (of 32768) is silence
PAUSE = 0.22                  # a silence this long inside a one-word line: it was said twice
LEAD, TAIL = 0.04, 0.16       # silence kept before and after the sound, in seconds


def clean(text: Any) -> str:
    """A line as it will be spoken and kept: one line of plain text, or '' when it is not one."""
    if not isinstance(text, str):
        return ""
    text = re.sub(r"\s+", " ", text).strip()
    if not text or len(text) > MAX_TEXT or any(ord(ch) < 32 for ch in text):
        return ""
    return text


def key_of(voice: str, text: str) -> str:
    return hashlib.sha256((voice + "\0" + text).encode("utf-8")).hexdigest()[:40]


def spoken(text: str) -> str:
    """What the engine is asked to say for a line. A letter on its own is beyond it (it babbles),
    so it is asked for a short sentence instead."""
    if re.fullmatch(r"[A-Za-z]", text):
        return "The letter %s." % text.upper()
    return text


def longest_for(text: str) -> Optional[float]:
    """How long the sound of a very short line may be, in seconds; None for an ordinary line.

    The engine often says a one-word line twice ("bee. bee."). A line of one or two short
    words that lasts longer than this, or has a pause in the middle, is made again."""
    words = re.findall(r"[A-Za-z']+|\d+", text)
    if not words or len(words) > 2:
        return None
    letters = sum(len(w) if not w.isdigit() else 5 * len(w) for w in words)
    if letters > 16:
        return None
    return 0.55 + 0.085 * letters


def tidy(wav: bytes, first_part: bool = False) -> Tuple[bytes, float, float]:
    """A clip with the silence before and after the sound cut away; how long the sound lasts;
    and the longest pause inside it, in seconds. With ``first_part`` only what comes before
    the first long pause is kept. A clip that is not plain 16-bit sound is handed back as it
    came. ValueError for something that is not a clip, or is silent."""
    try:
        with wave.open(io.BytesIO(wav)) as w:
            channels, width, rate, count = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
            frames = w.readframes(count)
    except (wave.Error, EOFError, ValueError):
        raise ValueError("not a sound clip")
    if width != 2 or channels != 1 or rate <= 0 or not count:
        return wav, count / float(rate or 1), 0.0
    samples = array.array("h")
    samples.frombytes(frames[: count * 2])
    step = max(1, rate // 200)                       # 5 ms at a time
    first = last = None
    pause = 0.0
    cut_at = None                                    # where the first long pause begins
    for at in range(0, len(samples), step):
        piece = samples[at: at + step]
        if max(max(piece), -min(piece)) > QUIET:
            if first is None:
                first = at
            elif (at - last) / float(rate) >= PAUSE:
                if cut_at is None:
                    cut_at = last
                    if first_part:
                        break
            if last is not None:
                pause = max(pause, (at - last) / float(rate))
            last = at + len(piece)
    if first is None:
        raise ValueError("a silent clip")
    if first_part and cut_at is not None:
        last = cut_at
    begin = max(0, first - int(LEAD * rate))
    end = min(len(samples), last + int(TAIL * rate))
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(samples[begin:end].tobytes())
    return out.getvalue(), (last - first) / float(rate), pause


def _send(url: str, body: Optional[Dict[str, Any]] = None, timeout: float = 90.0) -> bytes:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"} if data else {})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


class HouseVoice:
    """Lines spoken in a recorded voice: asked of the engine once, kept, handed out."""

    def __init__(self, folder: Optional[Path] = None, send: Optional[Callable[..., bytes]] = None,
                 clock: Callable[[], float] = time.time, engine: Optional[Callable[[], str]] = None,
                 model: str = MODEL, keep_bytes: int = KEEP_BYTES):
        self.folder = Path(folder) if folder else FOLDER
        self._send = send or _send
        self._clock = clock
        self._engine = engine or (lambda: ENGINE)
        self.model = model
        self.keep_bytes = keep_bytes
        self._lock = threading.Lock()
        self._wake = threading.Condition(self._lock)
        self._waiting: Deque[Tuple[str, str]] = collections.deque()     # (voice, text) somebody waits for
        self._later: Deque[Tuple[str, str]] = collections.deque()       # asked for ahead of time
        self._making: Dict[str, threading.Event] = {}                    # key -> set when made, or given up
        self._names: List[str] = []
        self._asking = False
        self._names_at = -1e9
        self._away_until = -1e9
        self._worker: Optional[threading.Thread] = None
        self._written = 0
        self.made = 0
        self.failed = 0

    # ---- the engine ----------------------------------------------------------------
    def _base(self) -> str:
        return (self._engine() or "").strip().rstrip("/")

    def _ask_names(self) -> List[str]:
        """Ask the engine which voices it has. Asking also wakes it: it sleeps after a few idle
        minutes and takes some seconds to start."""
        base = self._base()
        found: List[str] = []
        try:
            if base:
                said = json.loads(self._send(f"{base}/upstream/{self.model}/v1/voices", None, 40.0))
                found = sorted(str(v) for v in (said.get("voices") or []) if isinstance(v, str) and 0 < len(v) <= 60)
        except Exception as e:                          # no engine here, or it did not start
            logger.debug("voice engine did not list its voices: %s", type(e).__name__)
            with self._lock:
                self._away_until = self._clock() + AWAY_FOR
                self._names, self._names_at, self._asking = [], self._clock(), False
            return []
        with self._lock:
            self._names, self._names_at, self._asking = found, self._clock(), False
        return list(found)

    def names(self, wait: bool = True) -> List[str]:
        """The recorded voices the engine has. Empty when there is no engine, or it is away.

        A list that has grown old is still handed out, and asked for again behind the scenes:
        a game line never waits for the engine to wake. Only the very first question waits,
        and only when ``wait`` is true."""
        now = self._clock()
        with self._lock:
            known, age = list(self._names), now - self._names_at
            if age < NAMES_FOR or now < self._away_until:
                return known
            again = not self._asking
            if again and (known or not wait):
                self._asking = True
        if known or not wait:
            if again:
                threading.Thread(target=self._ask_names, daemon=True).start()
            return known
        return self._ask_names()

    def known(self) -> List[str]:
        """The voices as last heard of, without asking the engine again (which would wake it).
        Asks only when it has never been asked."""
        with self._lock:
            never = self._names_at < -1e8
            if not never:
                return list(self._names)
        return self.names()

    def warm(self) -> None:
        """Wake the engine before it is needed."""
        with self._lock:
            if self._asking or self._clock() < self._away_until:
                return
            self._asking = True
        threading.Thread(target=self._ask_names, daemon=True).start()

    # ---- the kept clips -------------------------------------------------------------
    def _path(self, voice: str, text: str) -> Path:
        return self.folder / hashlib.sha256(voice.encode("utf-8")).hexdigest()[:12] / (key_of(voice, text) + ".wav")

    def kept(self, voice: str, text: str) -> Optional[bytes]:
        path = self._path(voice, text)
        try:
            data = path.read_bytes()
        except OSError:
            return None
        try:
            os.utime(path, None)                        # used just now: the last to be cleared away
        except OSError:
            pass
        return data

    def _keep(self, voice: str, text: str, clip: bytes) -> None:
        path = self._path(voice, text)
        path.parent.mkdir(parents=True, exist_ok=True)
        try:
            os.chmod(self.folder, 0o700)
        except OSError:
            pass
        tmp = path.with_suffix(".part")
        tmp.write_bytes(clip)
        os.replace(tmp, path)
        self._written += 1
        if self._written % 40 == 1:
            self._clear_old()

    def _clear_old(self) -> None:
        """Keep the folder under its size: the clips not used for longest go first."""
        clips = []
        for path in self.folder.glob("*/*.wav"):
            try:
                st = path.stat()
                clips.append((st.st_mtime, st.st_size, path))
            except OSError:
                continue
        total = sum(c[1] for c in clips)
        for _, size, path in sorted(clips):
            if total <= self.keep_bytes:
                break
            try:
                path.unlink()
                total -= size
            except OSError:
                pass

    def forget(self) -> int:
        """Throw the kept clips away (the voice was recorded again). Says how many."""
        gone = 0
        for path in self.folder.glob("*/*.wav"):
            try:
                path.unlink()
                gone += 1
            except OSError:
                pass
        return gone

    # ---- making a line ----------------------------------------------------------------
    def _make(self, voice: str, text: str) -> Optional[bytes]:
        base = self._base()
        if not base:
            return None
        said = spoken(text)
        limit = longest_for(said)
        best: Optional[Tuple[float, bytes, bytes]] = None            # how long, the tidied clip, as it came
        for _ in range(TRIES if limit else 1):
            raw = self._send(f"{base}/v1/audio/speech", {"model": self.model, "input": said, "voice": voice}, 90.0)
            try:
                clip, lasts, pause = tidy(raw)
            except ValueError:                           # silence, or not sound at all: try once more
                continue
            if not limit or (lasts <= limit and pause < PAUSE):
                return clip
            if best is None or lasts < best[0]:
                best = (lasts, clip, raw)
        if best is None:
            return None
        try:                                             # said twice every time: keep the first saying, if it is short enough
            clip, lasts, _ = tidy(best[2], first_part=True)
            if limit and lasts <= limit:
                return clip
        except ValueError:
            pass
        return best[1]

    def _work(self) -> None:
        while True:
            with self._wake:
                while not self._waiting and not self._later:
                    self._wake.wait(timeout=120)
                    if not self._waiting and not self._later:
                        self._worker = None
                        return
                voice, text = self._waiting.popleft() if self._waiting else self._later.popleft()
            key = key_of(voice, text)
            try:
                if self.kept(voice, text) is None:
                    clip = self._make(voice, text)
                    if clip:
                        self._keep(voice, text, clip)
                        self.made += 1
                    else:
                        self.failed += 1
            except urllib.error.HTTPError as e:          # the engine refused this one line, or is broken
                self.failed += 1
                if e.code >= 500:
                    self._gone()
            except OSError as e:                         # the engine went away
                self.failed += 1
                logger.debug("the voice engine is away: %s", type(e).__name__)
                self._gone()
            except Exception as e:
                self.failed += 1
                logger.debug("a line could not be made: %s", type(e).__name__)
            finally:
                with self._lock:
                    done = self._making.pop(key, None)
                if done:
                    done.set()

    def _gone(self) -> None:
        """The engine is away: nothing is asked of it for a while, and what was in line is let go."""
        with self._lock:
            self._away_until = self._clock() + AWAY_FOR
            dropped = list(self._waiting) + list(self._later)
            self._waiting.clear()
            self._later.clear()
            events = [self._making.pop(key_of(voice, text), None) for voice, text in dropped]
        for done in events:
            if done:
                done.set()

    def _queue(self, voice: str, text: str, waiting: bool) -> Optional[threading.Event]:
        """Put a line in line to be made. None when there is no room, or the engine is away."""
        key = key_of(voice, text)
        with self._wake:
            if self._clock() < self._away_until:
                return None
            done = self._making.get(key)
            if done is not None:
                if waiting and (voice, text) in self._later:         # somebody waits for it now: move it up
                    self._later.remove((voice, text))
                    self._waiting.append((voice, text))
                return done
            line = self._waiting if waiting else self._later
            if len(line) >= (WAITING_MOST if waiting else LATER_MOST):
                return None
            done = self._making[key] = threading.Event()
            line.append((voice, text))
            if self._worker is None:
                self._worker = threading.Thread(target=self._work, daemon=True, name="house-voice")
                self._worker.start()
            self._wake.notify()
            return done

    def _has(self, voice: str) -> Optional[bool]:
        """Whether the engine has this voice; None while that is still being found out (the
        engine has never been asked, and is being asked now)."""
        with self._lock:
            never = self._names_at < -1e8 and self._clock() >= self._away_until
        names = self.names(wait=False)
        if never and not names:
            return None
        return voice in names

    def ask(self, voice: str, text: Any, wait: float = 0.0) -> Tuple[str, Optional[bytes]]:
        """A line in a recorded voice.

        ("ready", clip) when it is kept or was made within ``wait`` seconds; ("making", None)
        when it is being made and will be there next time; ("no", None) when it cannot be:
        not a line, not a voice the engine has, or the engine is away."""
        text = clean(text)
        has = self._has(voice) if text else False
        if has is None:
            return "making", None                        # not known yet which voices there are: next time
        if not has:
            return "no", None
        clip = self.kept(voice, text)
        if clip is not None:
            return "ready", clip
        done = self._queue(voice, text, waiting=True)
        if done is None:
            return "no", None
        if wait > 0 and done.wait(min(float(wait), 5.0)):
            clip = self.kept(voice, text)
            return ("ready", clip) if clip is not None else ("no", None)
        return "making", None

    def ahead(self, voice: str, texts: Any) -> int:
        """Lines a game is about to need: made when nobody is waiting. Says how many were taken."""
        if not isinstance(texts, list) or not self._has(voice):
            return 0
        taken = 0
        for text in texts[:200]:
            text = clean(text)
            if not text or self._path(voice, text).exists():
                continue
            if self._queue(voice, text, waiting=False) is None:
                break
            taken += 1
        return taken

    def state(self) -> Dict[str, Any]:
        with self._lock:
            return {"waiting": len(self._waiting), "later": len(self._later), "made": self.made, "failed": self.failed}
