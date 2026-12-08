"""Cryptid Quest: a field agent of Professor Sasquatch's society, kept on the box.

Each player has one agent (their hero's drawing, name and hat, their level and experience, what is
in their backpack, the professor's friends they have won over, where they are in a chapter, and the
case they are solving). The page sends the whole agent after every step; it is looked at here before
it is kept: only what an agent is made of, every value in its bounds, the drawing checked as Doodle
Bug checks one, the name as Cryptid Corner checks a creature's.

A child can also say out loud what their hero does when meeting a friend ("I give him a cookie").
``Ear.hear`` works out which of the game's own choices it means: by its words first, and only when
those do not settle it by asking the box's small model (``cryptid_model``, the one Cryptid Corner's
stories use), whose answer must be one of the choices. What was said is never kept.
"""
import json
import logging
import math
import re
import threading
import unicodedata
import urllib.request
from typing import Any, Callable, Dict, List, Optional

import cryptid
import doodle

logger = logging.getLogger(__name__)

SAVE_MOST = 160_000          # characters of an agent as JSON (the drawing is most of it)
CASE_MOST = 6_000            # characters of the case being solved
ID = re.compile(r"^[a-z0-9][a-z0-9_-]{0,31}$")
DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")
MARK = re.compile(r"^[a-z0-9]{1,8}$")          # a line as heard, as a short mark (vary.js)
HEARD_MOST = 400                                # the lines a player is remembered to have heard lately
FLAGS_MOST = 400                                # the choices made and what came of them, every chapter
DONE_MOST = 900                                 # the steps done, every chapter
TEXT_MOST = 240


def _id(value: Any) -> str:
    return value if isinstance(value, str) and ID.match(value) else ""


def _ids(value: Any, most: int) -> List[str]:
    out: List[str] = []
    for item in value if isinstance(value, list) else []:
        if _id(item) and item not in out:
            out.append(item)
        if len(out) >= most:
            break
    return out


def _marks(value: Any, most: int) -> List[str]:
    """The newest `most` marks of what was heard, oldest first, each once."""
    out: List[str] = []
    for item in value if isinstance(value, list) else []:
        if isinstance(item, str) and MARK.match(item):
            if item in out:
                out.remove(item)
            out.append(item)
    return out[-most:]


def _flags(value: Any) -> Dict[str, Any]:
    """Choices and what came of them: an id each, and true or an id as its value."""
    out: Dict[str, Any] = {}
    if isinstance(value, dict):
        for key in list(value.keys())[:FLAGS_MOST]:
            v = value[key]
            if not _id(key):
                continue
            if v is True:
                out[key] = True
            elif _id(v):
                out[key] = v
    return out


def _int(value: Any, lo: int, hi: int, default: int) -> int:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return default
    if not math.isfinite(number):
        return default
    return max(lo, min(hi, int(number)))


def _text(value: Any, most: int = TEXT_MOST) -> str:
    """A short line of plain text: no control characters, at most `most` characters."""
    if not isinstance(value, str):
        return ""
    text = "".join(ch for ch in unicodedata.normalize("NFC", value) if unicodedata.category(ch)[0] != "C" or ch == " ")
    return " ".join(text.split())[:most]


def _plain(value: Any, depth: int = 0) -> Any:
    """A copy of a small piece of JSON (the case being solved): short texts, few keys, nothing deep.
    None where something does not belong."""
    if depth > 4:
        return None
    if isinstance(value, bool) or value is None:
        return value
    if isinstance(value, (int, float)):
        return value if math.isfinite(value) else None
    if isinstance(value, str):
        return _text(value)
    if isinstance(value, list):
        return [_plain(v, depth + 1) for v in value[:16]]
    if isinstance(value, dict):
        out = {}
        for key in list(value.keys())[:24]:
            if isinstance(key, str) and re.match(r"^[A-Za-z0-9_-]{1,32}$", key):
                out[key] = _plain(value[key], depth + 1)
        return out
    return None


def kept_save(body: Any) -> Optional[Dict[str, Any]]:
    """An agent as it will be kept, or None when what came is not one."""
    if not isinstance(body, dict):
        return None
    hero = body.get("hero")
    if not isinstance(hero, dict):
        return None
    name = cryptid.creature_name(hero.get("name"))
    if not name:
        return None
    drawing = doodle.drawing(hero.get("drawing")) if hero.get("drawing") is not None else None
    out: Dict[str, Any] = {
        "v": _int(body.get("v"), 1, 9, 1),
        "hero": {"name": name, "drawing": drawing, "hat": _id(hero.get("hat")), "made": float(_int(hero.get("made"), 0, 4_102_444_800, 0))},
        "xp": _int(body.get("xp"), 0, 10_000_000, 0),
        "level": _int(body.get("level"), 1, 99, 1),
        "items": _ids(body.get("items"), 80),
        "hats": _ids(body.get("hats"), 60),
        "friends": _ids(body.get("friends"), 60),
        "chapter": _int(body.get("chapter"), 1, 99, 1),
        "part": _id(body.get("part")) or "prologue",
        "here": _id(body.get("here")) or "treehouse",
        "done": {},
        "paid": {},
        "solved": _int(body.get("solved"), 0, 100_000, 0),
        "case": None,
        "clues": _ids(body.get("clues"), 12),
        "lost": [{"kind": x["kind"], "id": x["id"]} for x in (body.get("lost") if isinstance(body.get("lost"), list) else [])
                 if isinstance(x, dict) and x.get("kind") in ("item", "hat") and _id(x.get("id"))][:12],
        "riddles": _ids(body.get("riddles"), 40),
        "hints": _ids(body.get("hints"), 4),
        "events": _ids(body.get("events"), 16),
        "heard": _marks(body.get("heard"), HEARD_MOST),
        "flags": _flags(body.get("flags")),
        "met": _ids(body.get("met"), 120),
        "dealt": _ids(body.get("dealt"), 60),
        "t": float(_int(body.get("t"), 0, 4_102_444_800, 0)),
    }
    done = body.get("done")
    if isinstance(done, dict):
        for key in list(done.keys())[:DONE_MOST]:
            if _id(key) and done[key]:
                out["done"][key] = True
    paid = body.get("paid")
    if isinstance(paid, dict):
        for key in list(paid.keys())[:DONE_MOST]:
            if _id(key) and isinstance(paid[key], str) and DAY.match(paid[key]):
                out["paid"][key] = paid[key]
    case = body.get("case")
    if isinstance(case, dict):
        plain = _plain(case)
        if isinstance(plain, dict) and isinstance(plain.get("clues"), list) and len(json.dumps(plain)) <= CASE_MOST:
            out["case"] = plain
    if len(json.dumps(out)) > SAVE_MOST:
        return None
    return out


def agent_card(name: str, save: Dict[str, Any]) -> Dict[str, Any]:
    """What the clubhouse wall shows of an agent."""
    hero = save.get("hero") or {}
    return {"name": name, "hero": {"name": hero.get("name", ""), "drawing": hero.get("drawing"), "hat": hero.get("hat", "")},
            "level": save.get("level", 1), "friends": list(save.get("friends") or []), "solved": save.get("solved", 0)}


# ---- what a child said they do ---------------------------------------------------------------
SAID_MOST = 120
_WORD = re.compile(r"[^\W\d_]+(?:'[^\W\d_]+)?", re.UNICODE)
WAIT = 9.0                    # seconds the model is given; a child is waiting


def tidy_said(text: Any) -> str:
    """What was heard, as plain words (letters, spaces, apostrophes), lower case, at most SAID_MOST characters."""
    if not isinstance(text, str):
        return ""
    words = _WORD.findall(unicodedata.normalize("NFC", text).lower().replace("’", "'"))
    return " ".join(words)[:SAID_MOST].strip()


def choices_of(value: Any) -> List[Dict[str, Any]]:
    """The game's choices as sent: [{id, label, words}], at most 8, each checked."""
    out = []
    for item in value if isinstance(value, list) else []:
        if not isinstance(item, dict) or not _id(item.get("id")):
            continue
        label = _text(item.get("label"), 40)
        words = [w.lower() for w in (item.get("words") if isinstance(item.get("words"), list) else [])
                 if isinstance(w, str) and re.match(r"^[a-z]{2,16}$", w.lower())][:16]
        if any(c["id"] == item["id"] for c in out):
            continue
        out.append({"id": item["id"], "label": label or item["id"], "words": words})
        if len(out) >= 8:
            break
    return out


def by_words(said: str, choices: List[Dict[str, Any]]) -> List[str]:
    """The choices whose words were said."""
    heard = set(said.split())
    return [c["id"] for c in choices if heard & set(c["words"])]


def _send(url: str, body: Dict[str, Any], timeout: float = WAIT) -> Dict[str, Any]:
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode())


class Ear:
    """Works out what a child meant, one at a time."""

    def __init__(self, engine: Callable[[], str], model: Callable[[], str], send: Optional[Callable[..., Dict[str, Any]]] = None):
        self._engine = engine
        self._model = model
        self._send = send or _send
        self._one = threading.Lock()

    def on(self) -> bool:
        return bool((self._model() or "").strip() and (self._engine() or "").strip())

    def hear(self, said: Any, choices: Any) -> Dict[str, str]:
        """{"pick": one of the choices' ids, or "" for none of them; "how": "words", "model", "off" or "none"}."""
        text, options = tidy_said(said), choices_of(choices)
        if not text or not options or cryptid._blocked(text):
            return {"pick": "", "how": "none"}
        hits = by_words(text, options)
        if len(hits) == 1:
            return {"pick": hits[0], "how": "words"}
        if not self.on():
            return {"pick": hits[0] if hits else "", "how": "off"}
        ids = [c["id"] for c in options]
        listed = "\n".join(f"- {c['id']}: {c['label']}" for c in options)
        messages = [
            {"role": "system", "content": ("You help a children's adventure game. A young child said what their hero does on meeting a "
                                           "friendly creature. Choose the one action from the list that best matches what the child said, "
                                           "or none if no action matches. Answer only with JSON.")},
            {"role": "user", "content": f"The child said: \"{text}\"\nActions:\n{listed}"},
        ]
        schema = {"type": "object", "properties": {"pick": {"type": "string", "enum": ids + ["none"]}}, "required": ["pick"]}
        if not self._one.acquire(timeout=WAIT):
            return {"pick": hits[0] if hits else "", "how": "busy"}
        try:
            said_back = self._send((self._engine() or "").strip().rstrip("/") + "/v1/chat/completions", {
                "model": (self._model() or "").strip(), "messages": messages, "max_tokens": 24, "temperature": 0, "stream": False,
                "response_format": {"type": "json_schema", "json_schema": {"name": "answer", "schema": schema}}}, WAIT)
            pick = json.loads(said_back["choices"][0]["message"]["content"]).get("pick", "")
        except Exception as e:                      # the words alone, then
            logger.info("quest ear: %s", type(e).__name__)
            return {"pick": hits[0] if hits else "", "how": "off"}
        finally:
            self._one.release()
        return {"pick": pick if pick in ids else "", "how": "model"}
