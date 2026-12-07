"""Tune Builder on the server: what a kept tune is.

The page builds and plays a tune by itself (static/js/tunes.js). The server only keeps the
tunes the household chose to keep, so that every screen has them. What a page sends is made
plain here before it is kept: a tune is steps, notes and drum hits within what the sheet
has, and nothing else comes through."""
from typing import Any, Dict, List, Optional

VOICES = ("piano", "box", "robot", "wood", "flute", "pluck")
DRUMS = ("clap", "tick", "boom")
LOW, HIGH = 60, 79                 # the notes there are: C4 up to G5 (MIDI numbers)
BAR = 8                            # a tune is whole bars of eight steps
STEPS_MOST = 128
NOTES_MOST = 640
HITS_MOST = 384
TEMPO = (50, 220)
NATURALS = (0, 2, 4, 5, 7, 9, 11)


def _whole(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _row(note: int) -> int:
    """The row a note lies in: its own, or for a sharp the row of the note it is the sharp of."""
    return note if note % 12 in NATURALS else note - 1


def tune(sent: Any) -> Optional[Dict[str, Any]]:
    """What a page sends as a tune, made plain, or None when it is not one."""
    if not isinstance(sent, dict):
        return None
    length, notes, hits, tempo = sent.get("length"), sent.get("notes"), sent.get("drums"), sent.get("tempo")
    if not _whole(length) or not (BAR <= length <= STEPS_MOST) or length % BAR:
        return None
    if not isinstance(notes, list) or not isinstance(hits, list) or len(notes) > NOTES_MOST or len(hits) > HITS_MOST:
        return None
    if isinstance(tempo, bool) or not isinstance(tempo, (int, float)) or tempo != tempo or not (TEMPO[0] <= tempo <= TEMPO[1]):
        return None
    plain_notes: List[List[Any]] = []
    plain_hits: List[List[Any]] = []
    seen = set()
    for one in notes:
        if not isinstance(one, list) or len(one) != 3 or not _whole(one[0]) or not _whole(one[1]) or not isinstance(one[2], str):
            return None
        step, note, voice = one
        if not (0 <= step < length) or not (LOW <= note <= HIGH) or voice not in VOICES:
            return None
        if (step, _row(note)) in seen:                 # a square holds one note
            continue
        seen.add((step, _row(note)))
        plain_notes.append([step, note, voice])
    for one in hits:
        if not isinstance(one, list) or len(one) != 2 or not _whole(one[0]) or not isinstance(one[1], str):
            return None
        step, drum = one
        if not (0 <= step < length) or drum not in DRUMS:
            return None
        if (step, drum) in seen:
            continue
        seen.add((step, drum))
        plain_hits.append([step, drum])
    if not plain_notes and not plain_hits:             # an empty sheet is not a tune
        return None
    plain_notes.sort(key=lambda n: (n[0], n[1]))
    plain_hits.sort(key=lambda d: (d[0], DRUMS.index(d[1])))
    return {"v": 1, "tempo": int(round(tempo)), "length": length, "notes": plain_notes, "drums": plain_hits}


def kept(body: Any) -> Optional[Dict[str, Any]]:
    """What the page sends to keep a tune: the tune and the picture it wears. None when it is not that."""
    if not isinstance(body, dict):
        return None
    made = tune(body.get("tune"))
    cover = body.get("cover")
    if made is None or not isinstance(cover, str) or not (1 <= len(cover) <= 16):
        return None
    if any(ord(ch) < 32 or ch in "<>&\"'" for ch in cover) or cover.strip() != cover:
        return None
    return {"cover": cover, "tune": made}
