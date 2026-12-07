"""The judge of QuizDex's drawing games.

A child is given a shape and asked to turn it into something ("make this circle a pig"). When
the box that runs OmniDex also runs a small model that can look at pictures, that model judges
the drawing. It is asked in two steps, because a small model agrees with whatever it is told:

  1. It is shown the drawing and a list of things, and picks the one the drawing looks most
     like. The list holds what was asked for among other things, a scribble, and the bare
     shape; it is not told which of them was asked for.
  2. The score is worked out HERE, from what it picked and from how much was drawn. When the
     drawing does show the thing, the model then writes a sentence of praise that names a part
     it likes. For everything else the words are ready-made ones: asked to be kind about a
     drawing of the wrong thing, a small model starts praising it as the right one.

Without such a model (the setting is empty, or it does not answer) nothing is judged here and
the page falls back on its own meter.

Cryptid Quest's Draw to the Rescue asks a plainer question (Judge.which): nothing in particular was
asked for, the child drew whatever might help, and the model only names it from the page's list.
Whether that thing helps is worked out on the page, in code.

The model is any OpenAI-style ``/v1/chat/completions`` server that takes pictures, at the
address in the ``voice_engine_url`` setting (the same model server the recorded voice uses).
"""

from __future__ import annotations

import base64
import json
import logging
import re
import threading
import urllib.request
from typing import Any, Callable, Dict, List, Optional

logger = logging.getLogger(__name__)

IMAGE_MOST = 400_000          # bytes of picture: a finger drawing on white is far smaller
THING = re.compile(r"^[A-Za-z][A-Za-z '\-]{1,38}$")
PLAIN = re.compile(r"^[A-Za-z0-9 ,.!?'’:;()\-]{3,150}$")
SCRIBBLE = "a scribble"
WHICH_MOST = 20               # things a page may offer the judge to choose among


def _send(url: str, body: Dict[str, Any], timeout: float = 40.0) -> Dict[str, Any]:
    req = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.load(resp)


def picture(data_url: Any) -> Optional[str]:
    """A drawing as the page sends it (a PNG as a data: address), if it is one and not too big."""
    if not isinstance(data_url, str) or not data_url.startswith("data:image/png;base64,") or len(data_url) > IMAGE_MOST * 4 // 3 + 64:
        return None
    try:
        raw = base64.b64decode(data_url.split(",", 1)[1], validate=True)
    except (ValueError, IndexError):
        return None
    if not raw.startswith(b"\x89PNG\r\n\x1a\n") or len(raw) > IMAGE_MOST:
        return None
    return data_url


def thing(value: Any) -> str:
    """The name of a thing to draw ("a pig"), or '' when it is not one."""
    if not isinstance(value, str) or any(ord(ch) < 32 for ch in value):
        return ""
    value = re.sub(r" +", " ", value).strip()
    return value if THING.match(value) else ""


# ---- the gallery: a doodle that is kept is made plain first ------------------------------------
COLOUR = re.compile(r"^#[0-9a-fA-F]{6}$")
MOVE = re.compile(r"^[a-z]{2,12}$")
PARTS = ("mouth", "nose", "arm", "leg")
LINES_MOST, POINTS_MOST, PARTS_MOST = 400, 12000, 40


def _point(value: Any) -> Optional[List[float]]:
    if not isinstance(value, list) or len(value) != 2:
        return None
    try:
        x, y = float(value[0]), float(value[1])
    except (TypeError, ValueError):
        return None
    if not (-60.0 <= x <= 160.0 and -60.0 <= y <= 160.0):         # (this also turns away NaN)
        return None
    return [round(x, 1), round(y, 1)]


def drawing(value: Any) -> Optional[Dict[str, Any]]:
    """A drawing as the page sends it for keeping, made plain: its lines, its eyes and what was
    stuck on, and nothing else. None when it is not a drawing, or is more than a finger draws."""
    if not isinstance(value, dict):
        return None
    points = 0

    def lines(raw: Any) -> Optional[List[Dict[str, Any]]]:
        nonlocal points
        if not isinstance(raw, list) or len(raw) > LINES_MOST:
            return None
        out = []
        for line in raw:
            if not isinstance(line, dict) or not isinstance(line.get("color"), str) or not COLOUR.match(line["color"]):
                return None
            try:
                width = float(line.get("width"))
            except (TypeError, ValueError):
                return None
            pts = line.get("pts")
            if not (0.3 <= width <= 14.0) or not isinstance(pts, list):
                return None
            plain = [_point(p) for p in pts]
            if any(p is None for p in plain):
                return None
            points += len(plain)
            out.append({"color": line["color"], "width": round(width, 1), "pts": plain})
        return out

    start, drawn = lines(value.get("start")), lines(value.get("lines"))
    eyes = [_point(p) for p in value.get("eyes") or []] if isinstance(value.get("eyes") or [], list) else None
    if start is None or drawn is None or eyes is None or any(p is None for p in eyes) or len(eyes) > 12 or points > POINTS_MOST:
        return None
    parts = []
    raw = value.get("parts") or []
    if not isinstance(raw, list) or len(raw) > PARTS_MOST:
        return None
    for part in raw:
        if not isinstance(part, dict) or part.get("kind") not in PARTS:
            return None
        at = _point(part.get("at"))
        colour = part.get("color") if isinstance(part.get("color"), str) and COLOUR.match(part["color"]) else "#f4f6f8"
        if at is None:
            return None
        one: Dict[str, Any] = {"kind": part["kind"], "at": at, "color": colour}
        if part.get("to") is not None:
            to = _point(part.get("to"))
            if to is None:
                return None
            one["to"] = to
        parts.append(one)
    if not drawn and not parts and not eyes:
        return None                                                # nothing was drawn: nothing to keep
    return {"start": start, "lines": drawn, "eyes": eyes, "parts": parts}


def kept(body: Any) -> Optional[Dict[str, Any]]:
    """What the page sends to keep a doodle, made plain, or None when it is not that."""
    if not isinstance(body, dict):
        return None
    made = drawing(body.get("drawing"))
    name_of, shape = thing(body.get("thing")), thing(body.get("shape"))
    picture_of = body.get("picture")
    move = body.get("move")
    says, verdict = body.get("says") or "", body.get("verdict") or ""
    score = body.get("score")
    if made is None or not name_of or not shape or not isinstance(move, str) or not MOVE.match(move):
        return None
    if not isinstance(picture_of, str) or not (1 <= len(picture_of) <= 16) or any(ord(ch) < 32 or ch in "<>&\"'" for ch in picture_of):
        return None
    if not isinstance(says, str) or not isinstance(verdict, str) or len(says) > 60 or len(verdict) > 220 or any(ord(ch) < 32 for ch in says + verdict):
        return None
    if isinstance(score, bool) or not isinstance(score, int) or not (0 <= score <= 10):
        return None
    return {"thing": name_of, "shape": shape, "picture": picture_of, "move": move, "says": says, "verdict": verdict, "score": score, "drawing": made}


def choices_of(value: Any) -> List[str]:
    """The things a page offers the judge to choose among: each a thing's name, at most WHICH_MOST
    of them, none twice, and never the scribble (which is always added here)."""
    out: List[str] = []
    for one in (value if isinstance(value, list) else [])[:WHICH_MOST]:
        name = thing(one)
        if name and name != SCRIBBLE and name not in out:
            out.append(name)
    return out


def score_for(shows: str, asked: str, bare: str, strokes: int, colours: int) -> int:
    """The score, 1 to 10, from what the drawing was seen to show and how much was drawn.

    The thing asked for: 8, and up to 10 for a drawing with many lines and several colours.
    Something else, well enough drawn to be named: 5 or 6. A scribble: 3 or 4. The bare
    starting shape: 1."""
    busy = 1 if strokes >= 8 else 0
    if shows == bare:
        return 1
    if shows == SCRIBBLE:
        return 3 + busy
    if shows == asked:
        return 8 + busy + (1 if colours >= 3 else 0)
    return 5 + busy


def stock(shows: str, asked: str, bare: str) -> str:
    """The sentence said when the model does not write one."""
    if shows == bare:
        return "I can only see the shape. Draw all over it next time!"
    if shows == SCRIBBLE:
        return "What a wild scribble! Next time, show me %s." % asked
    if shows == asked:
        return "That is %s all right. I love it!" % asked
    the = re.sub(r"^an? ", "the ", asked)
    ways = ("I see %s! I asked for %s, but I like it." % (shows, asked), "That looks like %s to me. Where is %s hiding?" % (shows, the),
            "Ha! I see %s! I was waiting for %s." % (shows, asked))
    return ways[sum(map(ord, shows + asked)) % len(ways)]


class Judge:
    """Looks at one drawing at a time."""

    def __init__(self, engine: Callable[[], str], model: Callable[[], str], send: Optional[Callable[..., Dict[str, Any]]] = None):
        self._engine = engine
        self._model = model
        self._send = send or _send
        self._one = threading.Lock()

    def on(self) -> bool:
        return bool((self._model() or "").strip() and (self._engine() or "").strip())

    def _chat(self, messages: List[Dict[str, Any]], schema: Dict[str, Any], tokens: int, warmth: float) -> Dict[str, Any]:
        said = self._send((self._engine() or "").strip().rstrip("/") + "/v1/chat/completions", {
            "model": self._model().strip(), "temperature": warmth, "max_tokens": tokens, "messages": messages,
            "response_format": {"type": "json_schema", "json_schema": {"name": "answer", "schema": schema}}})
        return json.loads(said["choices"][0]["message"]["content"])

    def look(self, image: str, asked: str, shape: str, others: Any, strokes: Any = 0, colours: Any = 0) -> Optional[Dict[str, Any]]:
        """{score, sees, says, match} for a drawing, or None when it cannot be judged here.

        ``strokes`` and ``colours`` are how many lines the child drew and in how many colours,
        as the page counted them. A sheet nobody drew on is not shown to the model at all (it
        is apt to see a face in a bare circle): the page's own count settles that."""
        image = picture(image)
        asked, shape = thing(asked), thing(shape)
        if not image or not asked or not shape or not self.on():
            return None
        counted = isinstance(strokes, int) and not isinstance(strokes, bool)
        strokes = strokes if counted else 0
        colours = colours if isinstance(colours, int) and not isinstance(colours, bool) else 0
        bare = "just %s, nothing added" % shape
        if counted and strokes <= 0:
            return {"score": 1, "sees": shape, "says": stock(bare, asked, bare), "match": "empty"}
        named: List[str] = []
        for other in (others if isinstance(others, list) else [])[:8]:
            other = thing(other)
            if other and other != asked and other not in named:
                named.append(other)
        # what was asked for sits among the others, in a place that depends on its name and not on being the answer
        choices = sorted(named + [asked]) + [SCRIBBLE, bare]
        choices = list(dict.fromkeys(choices))
        with self._one:
            try:
                seen = self._chat([
                    {"role": "system", "content": "You look at rough finger drawings made by small children and say plainly what they show. Answer with JSON only."},
                    {"role": "user", "content": [
                        {"type": "image_url", "image_url": {"url": image}},
                        {"type": "text", "text": "Which one of these does the drawing look most like? " + "; ".join(choices) + ".\n"
                                                 "'shows': your pick, copied exactly. 'details': the parts you can make out, in a few words."}]}],
                    {"type": "object", "properties": {"shows": {"type": "string", "enum": choices}, "details": {"type": "string", "maxLength": 90}},
                     "required": ["shows", "details"]}, 70, 0.1)
                shows = seen.get("shows") if seen.get("shows") in choices else SCRIBBLE
                details = seen.get("details") if isinstance(seen.get("details"), str) else ""
            except Exception as e:
                logger.debug("the judge did not look: %s", type(e).__name__)
                return None
            score = score_for(shows, asked, bare, strokes, colours)
            says = ""
            try:
                if shows != asked:
                    raise LookupError("ready-made words are kinder, and truer, here than anything a small model writes")
                brief = "The drawing does show %s. You can make out: %s. Praise it, and name one part you like." % (asked, details or "its shape")
                wrote = self._chat([
                    {"role": "system", "content": "You are the warm, funny judge of a drawing game for children of four to eight. One or two short sentences, plain words, no scores, no emoji, no advice. Answer with JSON only."},
                    {"role": "user", "content": "A child was asked to turn %s into %s. %s\n'says': your one sentence to the child, at most twenty words." % (shape, asked, brief)}],
                    {"type": "object", "properties": {"says": {"type": "string", "maxLength": 140}}, "required": ["says"]}, 60, 0.6)
                says = re.sub(r"\s+", " ", wrote.get("says") or "").strip()
            except Exception as e:
                logger.debug("the judge wrote nothing: %s", type(e).__name__)
        if not PLAIN.match(says):
            says = stock(shows, asked, bare)
        return {"score": score, "sees": shape if shows == bare else shows, "says": says,
                "match": "yes" if shows == asked else ("empty" if shows == bare else ("scribble" if shows == SCRIBBLE else "other"))}

    def which(self, image: Any, choices: Any, strokes: Any = 0) -> Optional[Dict[str, Any]]:
        """What a drawing shows, named from the page's own list: {"shows": one of the list, or
        "a scribble"}. None when it cannot be judged here (no judge, a picture or a list that is not
        one, no answer in time): the page then asks the child what it is.

        Nothing was asked for, so the model is told nothing but the list, in an order that is the
        list's own. A sheet nobody drew on is not shown to it at all."""
        image = picture(image)
        named = choices_of(choices)
        if not image or len(named) < 2 or not self.on():
            return None
        if isinstance(strokes, int) and not isinstance(strokes, bool) and strokes <= 0:
            return {"shows": SCRIBBLE}
        listed = sorted(named) + [SCRIBBLE]
        with self._one:
            try:
                seen = self._chat([
                    {"role": "system", "content": "You look at rough finger drawings made by small children and say plainly what they show. Answer with JSON only."},
                    {"role": "user", "content": [
                        {"type": "image_url", "image_url": {"url": image}},
                        {"type": "text", "text": "Which one of these does the drawing look most like? " + "; ".join(listed) + ".\n"
                                                 "'shows': your pick, copied exactly."}]}],
                    {"type": "object", "properties": {"shows": {"type": "string", "enum": listed}}, "required": ["shows"]}, 40, 0.1)
            except Exception as e:
                logger.debug("the judge did not look: %s", type(e).__name__)
                return None
        shows = seen.get("shows") if isinstance(seen, dict) else None
        return {"shows": shows if shows in listed else SCRIBBLE}
