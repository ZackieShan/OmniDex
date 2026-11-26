"""What an encyclopedia says about a type of aircraft — so the AI card's facts are looked up, not remembered.

A language model asked for "three facts about the A380" will sometimes be confidently wrong (it
told us the A380 carries its passengers on a single deck). The opening of the type's Wikipedia
article is handed to it instead, and it is told to take its facts from that.

Two places to read from, the first that is set up:

* an offline Wikipedia served by Kiwix on your own network (works with the internet down):
      SKYDEX_WIKI_URL=http://127.0.0.1:8095
      SKYDEX_WIKI_BOOK=wikipedia_en_all        # the start of the book's name; the newest match is used
* Wikipedia's own summary service (needs the internet; no key).

Notes are kept per type in the ``aircraft_types`` table, so each type is looked up once.
Text from Wikipedia is CC BY-SA; the card says where its facts came from.
"""

from __future__ import annotations

import html
import json
import logging
import os
import re
import urllib.parse
import urllib.request
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)
_SKIP_TITLES = re.compile(r"crash|accident|incident|shootdown|operators|orders and deliveries|^category:|^list of|^file:|hijacking|disappearance", re.I)
_AGENT = {"User-Agent": "SkyDex/1.0 (family plane-spotting kiosk)"}


def _key(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", text.lower())


def candidates(names: List[str]) -> List[str]:
    """The names to try, most exact first: each as given, then with trailing variant words dropped
    ("Airbus A380 841" → "Airbus A380")."""
    found: List[str] = []
    for name in names:
        words = re.sub(r"\s+", " ", re.sub(r"\(.*?\)", " ", str(name or ""))).strip().split(" ")
        while len(words) >= 2:
            trial = " ".join(words)
            if trial not in found:
                found.append(trial)
            words = words[:-1]
    return found[:10]


def fits(title: str, asked: str) -> bool:
    """Is an article with this title about the type that was asked for? It must carry the model's
    own token: the part with a number in it ("A380", "777", "PC-12"), or — for a name with no
    number — its last word ("Dauntless")."""
    if _SKIP_TITLES.search(title):
        return False
    words = asked.split()
    numbered = [word for word in words if any(char.isdigit() for char in word)]
    tokens = numbered or words[-1:]
    have = _key(title)
    return all(_key(token) in have for token in tokens[:1]) and bool(tokens)


def lead(page_html: str, limit: int = 1300) -> str:
    """The opening paragraphs of an article page, as plain text."""
    paragraphs = []
    for block in re.findall(r"<p[^>]*>(.*?)</p>", page_html, re.S):
        text = re.sub(r"\s+", " ", re.sub(r"\[[^\]]{1,8}\]", "", html.unescape(re.sub(r"<[^>]+>", "", block)))).strip()
        if len(text) > 80:
            paragraphs.append(text)
        if sum(len(one) for one in paragraphs) >= limit:
            break
    text = " ".join(paragraphs)
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(". ", 1)[0] + "."            # cut at the limit: end on a whole sentence


class TypeNotes:
    def __init__(self, db: Any = None, wiki_url: Optional[str] = None, wiki_book: Optional[str] = None, online: Optional[bool] = None, timeout: float = 8.0):
        self.db = db
        self.url = (wiki_url if wiki_url is not None else os.environ.get("SKYDEX_WIKI_URL", "")).strip().rstrip("/")
        self.book_prefix = (wiki_book if wiki_book is not None else os.environ.get("SKYDEX_WIKI_BOOK", "")).strip() or "wikipedia_en_all"
        self.online = (os.environ.get("SKYDEX_WIKI_ONLINE", "1") != "0") if online is None else online
        self.timeout = timeout
        self._book: Optional[str] = None
        self._memory: Dict[str, Optional[Dict[str, str]]] = {}

    # ── reading ────────────────────────────────────────────────────────────

    def _get(self, address: str) -> Optional[bytes]:
        try:
            with urllib.request.urlopen(urllib.request.Request(address, headers=_AGENT), timeout=self.timeout) as answer:
                return answer.read()
        except Exception as problem:
            logger.debug("type notes: no answer from %s: %s", address.split("?")[0], problem)
            return None

    def _find_book(self) -> Optional[str]:
        if self._book is None:
            listing = self._get(f"{self.url}/catalog/v2/entries?count=-1") or b""
            names = sorted(set(re.findall(r'href="/content/([^"]+)"', listing.decode("utf-8", "replace"))))
            fitting = [name for name in names if name.startswith(self.book_prefix)]
            self._book = fitting[-1] if fitting else ""           # the newest (names end in a date)
        return self._book or None

    def _offline(self, asked: str) -> Optional[Dict[str, str]]:
        book = self._find_book()
        if not book:
            return None
        raw = self._get(f"{self.url}/suggest?" + urllib.parse.urlencode({"content": book, "term": asked, "count": 5}))
        try:
            offered = json.loads(raw or b"[]")
        except ValueError:
            return None
        for one in offered:
            title, path = str(one.get("value") or ""), one.get("path")
            if one.get("kind") != "path" or not path or not fits(title, asked):
                continue
            page = self._get(f"{self.url}/content/{book}/{urllib.parse.quote(str(path))}")
            text = lead((page or b"").decode("utf-8", "replace"))
            if text:
                return {"title": title, "text": text, "source": "Wikipedia (offline copy)", "url": f"https://en.wikipedia.org/wiki/{urllib.parse.quote(title.replace(' ', '_'))}"}
        return None

    def _online(self, asked: str) -> Optional[Dict[str, str]]:
        raw = self._get("https://en.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(asked.replace(" ", "_")))
        try:
            found = json.loads(raw or b"{}")
        except ValueError:
            return None
        title = str(found.get("title") or "")
        if found.get("type") != "standard" or not found.get("extract") or not fits(title, asked):
            return None
        return {"title": title, "text": str(found["extract"])[:1300], "source": "Wikipedia",
                "url": ((found.get("content_urls") or {}).get("desktop") or {}).get("page") or ""}

    # ── asking ─────────────────────────────────────────────────────────────

    def for_type(self, type_code: Optional[str], names: List[str]) -> Optional[Dict[str, str]]:
        """Notes on a type: {title, text, source, url}, or None when no article could be matched.
        ``names`` are what the type is called, best first (spec-sheet name, maker + model, model)."""
        code = (type_code or "").upper().strip()
        if code in self._memory:
            return self._memory[code]
        if code and self.db is not None:
            try:
                kept = json.loads((self.db.get_aircraft_type(code) or {}).get("facts_json") or "{}").get("wiki")
                if isinstance(kept, dict) and kept.get("text"):
                    self._memory[code] = kept
                    return kept
            except Exception:
                pass
        found = None
        for asked in candidates(names):
            found = (self._offline(asked) if self.url else None) or (self._online(asked) if self.online else None)
            if found:
                break
        if code:
            self._memory[code] = found
            if found and self.db is not None:
                try:
                    self.db.upsert_aircraft_type(code, name=found["title"], facts_json=json.dumps({"wiki": found}), wikipedia_url=found.get("url") or None)
                except Exception as problem:
                    logger.debug("type notes: could not keep %s: %s", code, problem)
        return found
