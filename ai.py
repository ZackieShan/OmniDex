"""The AI layer — a local language model writes what the hand-made tables could not.

OmniDex grew up on a Raspberry Pi, where every fact was a fixed string. On a bigger machine a
local model (any OpenAI-compatible server on the home network: llama.cpp / llama-swap, Ollama,
LM Studio) can write a card for EVERY airframe from what the kiosk really knows about it: its
type and maker, who flies it, where it has been coming from and going to, how often the family
has caught it. Nothing leaves the house, and with no model configured nothing changes.

    SKYDEX_AI_URL=http://127.0.0.1:9090/v1        # blank = off
    SKYDEX_AI_MODEL=gpt-oss-120b-fast

The model is given only facts from the database and is told to add nothing it was not given
about THIS aircraft (general knowledge about the aircraft TYPE is welcome — that is the point).
Cards are written once in the background and kept in the airframe's ``facts_json``; a card is
rewritten when the aircraft has been caught enough more times for its story to have changed.
"""

from __future__ import annotations

import json
import logging
import os
import re
import threading
import time
import urllib.request
from datetime import datetime
from typing import Any, Callable, Dict, List, Optional

logger = logging.getLogger(__name__)
CARD_VERSION = 4          # 2: routes checked first; 3: no invented looks or flight levels; 4: type facts from an encyclopedia
_ASK = """You write the collector card for one aircraft in a family's plane-spotting game. The readers are children (about 6 to 12) and their parents, at home near Long Island Sound, who spotted this aircraft flying past their house.

WHAT THE TRACKER KNOWS ABOUT THIS AIRCRAFT (the story may use only these):

{facts}

WHAT IS KNOWN ABOUT ITS TYPE, {type_name} (for "type_facts", "sounds_like", "look_for" and "wonder"):

{type_sheet}

Rules for the story: say nothing about this particular aircraft that is not listed above. Nobody has told you what it looks like, so do not mention its colours, paint, stripes or livery. Nobody has told you how high or how fast it was flying when it was caught, so do not say; the type's top speed and ceiling are limits of the type, not what this one was doing.

Write the card as one JSON object with exactly these keys:
- "title": a short nickname for this aircraft, 2 to 5 words, playful but true to what it is (no colours).
- "story": 2 or 3 short sentences about this aircraft and its visits to the family's sky, using only the first list. Plain words.
- "type_facts": a list of exactly 3 true, interesting facts about this TYPE of aircraft: how it flies, what it is for, something surprising. One sentence each. Where the second list quotes an encyclopedia, take the facts from it and say nothing that disagrees with it; otherwise use only what you are sure of, and leave out any number you are not sure of.
- "sounds_like": one sentence on what this type sounds like from the ground (jet whine, propeller buzz, helicopter thump, how loud).
- "look_for": one sentence on how to recognise this type by its shape (engines, wings, tail, size).
- "wonder": one question a curious child might ask about it, with its answer, as {{"q": "...", "a": "..."}}.

Reply with the JSON object only."""


class Writer:
    """Talks to the model server. Every call fails soft: no model, no card, no error on screen."""

    def __init__(self, url: Optional[str] = None, model: Optional[str] = None, timeout: float = 120.0, notes: Any = None):
        self.url = (url if url is not None else os.environ.get("SKYDEX_AI_URL", "")).strip().rstrip("/")
        self.model = (model if model is not None else os.environ.get("SKYDEX_AI_MODEL", "")).strip()
        self.timeout = timeout
        self.notes = notes                               # typenotes.TypeNotes: what an encyclopedia says about a type
        self._busy: Dict[str, float] = {}
        self._writing: set = set()                        # keys whose card is being written (or waiting its turn)
        self._lock = threading.Lock()
        self._gate = threading.Semaphore(1)              # one card at a time: the model is shared with the house
        self.written = 0
        self.failed = 0

    @property
    def enabled(self) -> bool:
        return bool(self.url and self.model)

    def ask(self, prompt: str, max_tokens: int = 1400) -> Optional[str]:
        if not self.enabled:
            return None
        body = json.dumps({"model": self.model, "messages": [{"role": "user", "content": prompt}], "max_tokens": max_tokens, "temperature": 0.6,
                           "stream": False, "reasoning_effort": "low"}).encode()
        request = urllib.request.Request(f"{self.url}/chat/completions", data=body, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(request, timeout=self.timeout) as answer:
                found = json.load(answer)
            return (found["choices"][0]["message"].get("content") or "").strip() or None
        except Exception as problem:
            logger.debug("AI writer got no answer: %s", problem)
            return None

    # ── airframe cards ─────────────────────────────────────────────────────

    def card_for(self, airframe: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """The kept card for an airframe, if it has one that is still current."""
        try:
            kept = json.loads(airframe.get("facts_json") or "{}").get("card")
        except (TypeError, ValueError):
            kept = None
        if not isinstance(kept, dict) or kept.get("v") != CARD_VERSION:
            return None
        return kept

    def stale(self, card: Optional[Dict[str, Any]], airframe: Dict[str, Any]) -> bool:
        """A card is rewritten when there is none, or the aircraft has since been caught about twice as often."""
        if card is None:
            return True
        seen = int(airframe.get("detection_count") or 0)
        return seen >= max(5, int(card.get("seen") or 0) * 2)

    def write_card(self, airframe: Dict[str, Any], sightings: List[Dict[str, Any]], specs: Optional[Dict[str, Any]], tags: List[str]) -> Optional[Dict[str, Any]]:
        facts = card_facts(airframe, sightings, tags)
        maker_model = " ".join(str(part) for part in (airframe.get("manufacturer"), airframe.get("model")) if part)
        type_name = (specs or {}).get("name") or maker_model or airframe.get("type_code") or "aircraft"
        looked_up = None
        if self.notes is not None:
            try:
                looked_up = self.notes.for_type(airframe.get("type_code"), [(specs or {}).get("name") or "", maker_model, str(airframe.get("model") or "")])
            except Exception as problem:
                logger.debug("type notes failed: %s", problem)
        prompt = _ASK.format(facts=facts, type_name=type_name, type_sheet=type_sheet(specs, looked_up))
        for attempt in range(3):
            card = read_card(self.ask(prompt + ("\nJSON only, no other text. Remember: nothing about how it looks or how high it flew." if attempt else "")))
            if card and not invented(f"{card['title']} {card['story']}", facts):
                card.update({"v": CARD_VERSION, "seen": int(airframe.get("detection_count") or 0), "written": int(time.time()), "model": self.model})
                if looked_up:
                    card["facts_from"] = {"title": looked_up["title"], "source": looked_up["source"], "url": looked_up.get("url", "")}
                self.written += 1
                return card
        self.failed += 1
        return None

    def writing(self, key: str) -> bool:
        """True while a card for ``key`` is being written or waiting its turn — what a page asks
        to know whether looking again shortly is worth it."""
        with self._lock:
            return key in self._writing

    def write_in_background(self, key: str, job: Callable[[], None]) -> bool:
        """Start one writing job per key; False when it is already being written (or was tried in the last 10 minutes)."""
        if not self.enabled:
            return False
        with self._lock:
            if time.time() - self._busy.get(key, 0) < 600:
                return False
            self._busy[key] = time.time()
            self._writing.add(key)

        def run() -> None:
            try:
                with self._gate:
                    try:
                        job()
                    except Exception as problem:
                        logger.debug("AI card for %s failed: %s", key, problem)
            finally:
                with self._lock:
                    self._writing.discard(key)

        threading.Thread(target=run, name=f"ai-card-{key}", daemon=True).start()
        return True


# Words that claim something nobody told the model: what the aircraft looks like, or what it was
# doing in the air. A story using one (that is not in the facts, e.g. inside an operator's name)
# is thrown back.
_LOOKS = re.compile(r"\b(livery|liveries|paint|painted|paintwork|stripe|stripes|striped|colou?r|colou?rs|colou?red|colou?rful|silver|silvery|golden|"
                    r"white|blue|red|green|yellow|black|orange|purple|pink|gr[ae]y|feet|ft|knots|mph|altitude)\b", re.I)


def invented(text: str, facts: str) -> List[str]:
    """Look-and-flight words in ``text`` that the facts sheet does not contain."""
    known = facts.lower()
    return sorted({word.lower() for word in _LOOKS.findall(text or "") if word.lower() not in known})


def type_sheet(specs: Optional[Dict[str, Any]], looked_up: Optional[Dict[str, str]] = None) -> str:
    """What is known about the TYPE: the spec table's limits (not what any one aircraft was doing)
    and, when one was found, the opening of its encyclopedia article."""
    lines = []
    if specs:
        bits = [f"{specs[key]} {unit}" for key, unit in (("speed_kt", "knots top speed"), ("range_nm", "nautical miles range"), ("ceiling_ft", "ft ceiling"),
                                                           ("seats", "seats"), ("engines", "engines")) if specs.get(key)]
        lines.append(f"- Role: {specs.get('role', 'aircraft')}")
        if bits:
            lines.append("- Limits of the type: " + ", ".join(bits))
    if looked_up and looked_up.get("text"):
        lines.append(f"- From the encyclopedia article “{looked_up.get('title', '')}”: {looked_up['text']}")
    return "\n".join(lines) or "- (nothing on file: use only what you are sure of)"


def card_facts(airframe: Dict[str, Any], sightings: List[Dict[str, Any]], tags: List[str]) -> str:
    """The grounding sheet: only what the database says about this aircraft, one labelled line each."""
    def day(stamp: Any) -> str:
        try:
            return datetime.fromtimestamp(float(stamp)).strftime("%B %Y")
        except (TypeError, ValueError, OSError):
            return ""

    lines = []
    for label, value in (("Registration", airframe.get("registration")), ("Type", " ".join(str(part) for part in (airframe.get("manufacturer"), airframe.get("model")) if part)),
                         ("Type code", airframe.get("type_code")), ("Operator", airframe.get("operator")), ("Built", airframe.get("year_built")),
                         ("Military", "yes" if airframe.get("is_military") else ""), ("Kind", ", ".join(tags) or airframe.get("primary_type")),
                         ("Game rarity", " — ".join(str(part) for part in (airframe.get("rarity"), airframe.get("rarity_reason")) if part)),
                         ("Times the family has caught it", airframe.get("detection_count")),
                         ("First caught", day(airframe.get("first_seen"))), ("Most recently caught", day(airframe.get("last_seen")))):
        if value not in (None, "", 0):
            lines.append(f"- {label}: {value}")
    routes: Dict[str, int] = {}
    for one in sightings:
        start, end = one.get("origin_city") or one.get("origin_airport"), one.get("dest_city") or one.get("dest_airport")
        if start and end:
            routes[f"{start} to {end}"] = routes.get(f"{start} to {end}", 0) + 1
    if routes:
        lines.append("- Trips it was on when caught: " + "; ".join(f"{route} ({count}x)" if count > 1 else route for route, count in sorted(routes.items(), key=lambda item: -item[1])[:6]))
    calls = sorted({str(one.get("callsign")).strip() for one in sightings if one.get("callsign")})
    if calls:
        lines.append("- Callsigns used: " + ", ".join(calls[:5]))
    shiny = sum(1 for one in sightings if one.get("shiny"))
    if shiny:
        lines.append(f"- Shiny catches among them: {shiny}")
    return "\n".join(lines) or "- (nothing is known beyond its transponder code)"


def read_card(text: Optional[str]) -> Optional[Dict[str, Any]]:
    """The model's reply as a card, or None if it is not one. Tolerates a fenced block and stray words around the object."""
    if not text:
        return None
    found = re.search(r"\{.*\}", text, re.S)
    if not found:
        return None
    try:
        raw = json.loads(found.group(0))
    except ValueError:
        return None
    if not isinstance(raw, dict):
        return None

    def line(value: Any, limit: int) -> str:
        return re.sub(r"\s+", " ", str(value or "")).strip()[:limit]

    facts = [line(fact, 260) for fact in (raw.get("type_facts") or []) if line(fact, 260)][:4] if isinstance(raw.get("type_facts"), list) else []
    wonder = raw.get("wonder") if isinstance(raw.get("wonder"), dict) else {}
    card = {"title": line(raw.get("title"), 60), "story": line(raw.get("story"), 600), "type_facts": facts, "sounds_like": line(raw.get("sounds_like"), 260),
            "look_for": line(raw.get("look_for"), 260), "wonder": {"q": line(wonder.get("q"), 200), "a": line(wonder.get("a"), 400)}}
    if not card["story"] or len(card["type_facts"]) < 2:
        return None
    return card
