"""Name That!: the things to be named, and where their pictures come from.

The bank (static/data/namethat.json) holds, for six kinds of thing, a name, a clue that is a
fact about it, and the name of a picture on Wikimedia Commons that somebody has looked at.
This module reads the bank, says what is wrong with it (the tests ask), and knows the address
a picture is fetched from. The pictures themselves are fetched once by the running app and
kept in its own folder: they are not part of this project.

static/js/namethat.js deals the questions; `apart()` here follows the same rule, so that the
tests can say whether every question has enough answers to offer.
"""
from __future__ import annotations

import hashlib
import io
import json
import logging
import re
import urllib.parse
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

logger = logging.getLogger("skydex.namethat")

BANK_PATH = Path(__file__).resolve().parent / "static" / "data" / "namethat.json"
WIDTH = 960                    # the width a picture is fetched at: one of the sizes Wikimedia keeps ready
SMALL = 480                    # the width of a picture that is one answer among several
SAID = 220                     # the longest line the recorded voice makes ahead of time
# Of every rank, what one board needs when small players, readers and grown-ups share it
# (see BANDS in static/js/namethat.js): three of rank 1, four of rank 2, two of rank 3.
NEEDED = {1: 3, 2: 4, 3: 2}
# Words too common to tell one name from another.
DULL = {"fish", "bird", "with", "that", "this", "from", "great", "giant"}
PICTURE = re.compile(r"\.(jpe?g|png|webp|gif|tiff?)$", re.I)

_read: Optional[Tuple[float, Dict[str, Any]]] = None


def slug(name: str) -> str:
    """'a Tasmanian devil' -> 'tasmanian-devil': what an entry is called in an address."""
    return re.sub(r"[^a-z0-9]+", "-", re.sub(r"^(an?|the) ", "", name.lower())).strip("-")


def bank(path: Path = BANK_PATH) -> Dict[str, Any]:
    """The bank as it is on disk (read again when the file has changed)."""
    global _read
    stamp = path.stat().st_mtime
    if path == BANK_PATH and _read and _read[0] == stamp:
        return _read[1]
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    if path == BANK_PATH:
        _read = (stamp, data)
    return data


def find(category: str, key: str, b: Optional[Dict[str, Any]] = None) -> Optional[list]:
    """The entry called ``key`` in a category, or None."""
    for c in (b or bank()).get("categories", []):
        if c.get("id") == category:
            return next((e for e in c.get("entries", []) if slug(e[0]) == key), None)
    return None


def address(file: str, width: int = WIDTH) -> str:
    """Where a looked-at picture is fetched from, no wider than ``width``."""
    return ("https://commons.wikimedia.org/wiki/Special:FilePath/"
            + urllib.parse.quote(file.replace(" ", "_")) + f"?width={int(width)}")


def stamp(file: str) -> str:
    """A few letters that change when an entry is given another picture, so a screen that
    kept the old one asks again."""
    return hashlib.sha1(file.encode("utf-8")).hexdigest()[:6] if file else ""


def pictures(b: Optional[Dict[str, Any]] = None) -> List[str]:
    """Every picture the bank names, once each."""
    return sorted({e[4] for c in (b or bank()).get("categories", []) for e in c.get("entries", []) if e[4]})


def served(b: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """The bank as the game is handed it: an entry is [name, how hard, clue, picture stamp]."""
    return {"categories": [
        {"id": c["id"], "name": c["name"], "short": c["short"], "picture": c["picture"], "asks": c["asks"],
         "kin": c.get("kin") or [],
         "entries": [[e[0], e[2], e[3], stamp(e[4])] for e in c["entries"]]}
        for c in (b or bank())["categories"]]}


def words(name: str) -> List[str]:
    return re.findall(r"[a-z]+", name.lower())


def telling(name: str) -> List[str]:
    """The words of a name that tell it from others."""
    return [w for w in words(name) if len(w) >= 4 and w not in DULL]


def says(clue: str, name: str) -> List[str]:
    """The telling words of ``name`` that ``clue`` says."""
    low = clue.lower()
    return [w for w in telling(name) if re.search(r"\b" + re.escape(w) + r"\b", low)]


def apart(category: Dict[str, Any]) -> Callable[[list, list], bool]:
    """Whether two entries must never be answers to the same question: their names end in
    the same word (two owls), the clue of one speaks of the other, or they are listed as kin
    (the clue of one would fit the other)."""
    kin = [set(group) for group in category.get("kin") or []]

    def never(a: list, b: list) -> bool:
        if a[0] == b[0]:
            return True
        if (words(a[0]) or [""])[-1] == (words(b[0]) or [""])[-1]:
            return True
        if says(a[3], b[0]) or says(b[3], a[0]):
            return True
        return any(a[0] in group and b[0] in group for group in kin)

    return never


def problems(b: Optional[Dict[str, Any]] = None) -> List[str]:
    """What is wrong with a bank, in words. An empty list means it can be played."""
    b = b or bank()
    out: List[str] = []
    categories = b.get("categories") or []
    if len(categories) != 6:
        out.append(f"there are {len(categories)} categories, the board has six columns")
    seen_ids = set()
    for c in categories:
        cid = str(c.get("id") or "?")
        if cid in seen_ids:
            out.append(f"{cid}: two categories with this id")
        seen_ids.add(cid)
        for key in ("name", "short", "picture", "asks"):
            if not c.get(key) or not isinstance(c.get(key), str):
                out.append(f"{cid}: no {key}")
        if len(str(c.get("short") or "")) > 8:
            out.append(f"{cid}: its short name does not fit the top of a column")
        entries = c.get("entries") or []
        names = [e[0] for e in entries if isinstance(e, list) and e]
        slugs: Dict[str, str] = {}
        for e in entries:
            if not (isinstance(e, list) and len(e) == 5 and all(isinstance(e[i], str) for i in (0, 1, 3, 4))):
                out.append(f"{cid}: an entry is not [name, article, rank, clue, picture]: {str(e)[:60]}")
                continue
            name, article, rank, clue, picture = e
            key = slug(name)
            if not key or not article:
                out.append(f"{cid}: {name!r} has no name or no article")
            if key in slugs:
                out.append(f"{cid}: {name!r} and {slugs[key]!r} would share an address")
            slugs[key] = name
            if rank not in (1, 2, 3):
                out.append(f"{cid}: {name!r} has rank {rank!r}")
            if len(clue) < 30 or len(clue) > SAID or clue[-1] not in ".!?":
                out.append(f"{cid}: the clue for {name!r} is too short, too long to be said in one piece, or does not end")
            if says(clue, name):
                out.append(f"{cid}: the clue for {name!r} says {says(clue, name)}")
            if picture and (not PICTURE.search(picture) or "/" in picture or "?" in picture):
                out.append(f"{cid}: the picture of {name!r} is not the name of a picture file: {picture[:60]}")
        whole = [e for e in entries if isinstance(e, list) and len(e) == 5]
        for group in c.get("kin") or []:
            for name in group:
                if name not in names:
                    out.append(f"{cid}: kin names {name!r}, which is not an entry")
        for rank, wanted in NEEDED.items():
            have = sum(1 for e in whole if e[2] == rank)
            if have < wanted + 2:
                out.append(f"{cid}: only {have} of rank {rank}; a board needs {wanted} and some to spare")
        never = apart(c)
        for e in whole:
            near = [o for o in whole if not never(e, o) and abs(o[2] - e[2]) <= 1]
            if len(near) < 3:
                out.append(f"{cid}: {e[0]!r} has only {len(near)} others near its rank to be offered with")
    return out


def small(data: bytes, width: int) -> Optional[bytes]:
    """A JPEG of a picture no wider than ``width``, on white where the picture is see-through
    (a drawing of a dinosaur cut out of its background). None if it cannot be made."""
    try:
        from PIL import Image, ImageOps
        image = ImageOps.exif_transpose(Image.open(io.BytesIO(data)))
        if image.mode in ("RGBA", "LA") or (image.mode == "P" and "transparency" in image.info):
            image = image.convert("RGBA")
            ground = Image.new("RGB", image.size, (255, 255, 255))
            ground.paste(image, mask=image.split()[-1])
            image = ground
        else:
            image = image.convert("RGB")
        if image.width > width:
            image.thumbnail((width, width * 3), Image.LANCZOS)
        out = io.BytesIO()
        image.save(out, "JPEG", quality=84, optimize=True, progressive=True)
        return out.getvalue()
    except Exception as e:
        logger.debug("no small copy at %s: %s", width, e)
        return None
