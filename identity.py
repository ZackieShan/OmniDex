"""Which aircraft is this? — the US registry as the judge of an airframe's identity.

A US aircraft's 24-bit address is tied to its N-number, and N-numbers are handed on. The
tracker's older aircraft file still describes the Falcon 10 that wore N106TW until 2018; the
Pilatus that wears it now flies over the house every day and was filed as that Falcon. Three
sources, in order of trust:

  the registry today   (faa_master)   who holds the number now, with the airframe's serial number
  the registry's past  (faa_dereg)    who held it before, and until when
  the old aircraft file (OpenSky)     type codes and airline names — right for as long as its
                                      serial number is the registry's serial number

The serial number settles it: the same serial is the same aircraft (keep what is on file, names
and all); a different serial is a different aircraft that took over the number.

``Registry.identify``        what an address is today — for the tracker, when it meets a new aircraft
``Registry.holder_between``  what it was between two moments — for catches already in the Dex
``correction``               what, if anything, should change on a stored airframe
"""

from __future__ import annotations

import logging
import os
import re
import sqlite3
import time
from collections import Counter, defaultdict
from typing import Any, Dict, List, Optional, Tuple

logger = logging.getLogger("skydex.identity")

# How well an aircraft is known to be the one that was caught.
PROVEN = "proven"        # it held the number through every catch
LIKELY = "likely"        # the aircraft on file had left the number before the first catch; this is the only later holder known
UNKNOWN = "unknown"      # the paperwork is newer than the catches and nothing says who held the number then


def norm(text: Any) -> str:
    """Letters and digits only, in capitals: 'PC-12/47E' and 'pc12 47e' are the same name."""
    return re.sub(r"[^A-Z0-9]", "", str(text or "").upper())


def serial_key(text: Any) -> str:
    """A serial number as it compares: '0084' and '84' are the same airframe."""
    return norm(text).lstrip("0")


def day(text: Any) -> Optional[float]:
    """The registry's dates ('20180509') as a moment; None for a blank or broken one."""
    text = str(text or "").strip()
    if len(text) != 8 or not text.isdigit():
        return None
    try:
        return time.mktime(time.strptime(text, "%Y%m%d"))
    except (ValueError, OverflowError):
        return None


# An owner on paper only: the bank or trust that holds a leased aircraft is not who flies it.
_PAPER_OWNER = re.compile(r"\b(TRUSTEE|TRUST|BANK)\b", re.I)


def flies_it(owner: Any) -> str:
    """The registered owner as an operator's name — or nothing, when it is a bank or a trust."""
    owner = str(owner or "").strip()
    return "" if _PAPER_OWNER.search(owner) else owner


# Type codes for models newer than the old aircraft file, which is where the others are learned.
NEW_TYPES = {"7378200": "B38M", "A321253NY": "A21N", "FALCON6X": "FA6X", "P2012TRAVELLER": "P212"}
# Names the old file files under the wrong or a superseded code. The registry's "B300" is the
# King Air 350 (the King Air 300 is plain "300"); the PA-46-600TP got its own code, M600.
SETTLED_TYPES = {"B300": "B350", "B300C": "B350", "PA46600TP": "M600"}


def same_type(a: Any, b: Any) -> bool:
    """Two type codes for the same type (E175 is filed as E75L by some sources)."""
    a, b = str(a or "").strip().upper(), str(b or "").strip().upper()
    if not a or not b:
        return False
    if a == b:
        return True
    try:
        from classifier import canonical_type
        return canonical_type(a) == canonical_type(b)
    except Exception:
        return False


class Registry:
    """The registry database built by sync_faa_db.py, read together with the old aircraft file."""

    def __init__(self, faa_db_path: str = "", opensky_db_path: str = ""):
        self.faa_db_path = os.path.expanduser(faa_db_path) if faa_db_path else ""
        self.opensky_db_path = os.path.expanduser(opensky_db_path) if opensky_db_path else ""
        self._votes: Optional[Dict[str, Counter]] = None    # model name -> how many of the old file's aircraft carry each type code
        self._has_past: Optional[bool] = None

    # ── reading ───────────────────────────────────────────────────────────────
    def _open(self, path: str) -> Optional[sqlite3.Connection]:
        if not (path and os.path.exists(path)):
            return None
        conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
        conn.row_factory = sqlite3.Row
        return conn

    def available(self) -> bool:
        return bool(self.faa_db_path and os.path.exists(self.faa_db_path))

    def current(self, hex_code: str) -> Optional[Dict[str, Any]]:
        """The aircraft that holds this address in the registry today."""
        conn = self._open(self.faa_db_path)
        if conn is None:
            return None
        try:
            row = conn.execute(
                """SELECT m.n_number, m.serial_number, m.name, m.year_mfr, m.cert_issue_date, m.kit_mfr, m.kit_model,
                          r.mfr AS mfr, r.model AS model
                   FROM faa_master m LEFT JOIN faa_acftref r ON m.mfr_mdl_code = r.code
                   WHERE m.mode_s_code_hex = ?""", (str(hex_code).upper().strip(),)).fetchone()
        except sqlite3.Error as problem:
            logger.debug("registry lookup failed for %s: %s", hex_code, problem)
            return None
        finally:
            conn.close()
        return self._holder(row, cancelled=None) if row else None

    def past(self, hex_code: str) -> List[Dict[str, Any]]:
        """Aircraft that held this address before and have left the registry, the latest to leave first."""
        conn = self._open(self.faa_db_path)
        if conn is None:
            return []
        try:
            if self._has_past is None:
                self._has_past = bool(conn.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'faa_dereg'").fetchone())
            if not self._has_past:
                return []
            rows = conn.execute(
                """SELECT d.n_number, d.serial_number, d.name, d.year_mfr, d.cert_issue_date, d.cancel_date, d.kit_mfr, d.kit_model,
                          r.mfr AS mfr, r.model AS model
                   FROM faa_dereg d LEFT JOIN faa_acftref r ON d.mfr_mdl_code = r.code
                   WHERE d.mode_s_code_hex = ?""", (str(hex_code).upper().strip(),)).fetchall()
        except sqlite3.Error as problem:
            logger.debug("registry history lookup failed for %s: %s", hex_code, problem)
            return []
        finally:
            conn.close()
        holders = [self._holder(row, cancelled=day(row["cancel_date"])) for row in rows]
        return sorted(holders, key=lambda h: h["cancelled"] or 0, reverse=True)

    @staticmethod
    def _holder(row: sqlite3.Row, cancelled: Optional[float]) -> Dict[str, Any]:
        number = (row["n_number"] or "").strip().upper()
        return {
            "registration": ("N" + number) if number and not number.startswith("N") else number,
            "serial": (row["serial_number"] or "").strip(),
            "manufacturer": (row["mfr"] or row["kit_mfr"] or "").strip(),
            "model": (row["model"] or row["kit_model"] or "").strip(),
            "year_built": (row["year_mfr"] or "").strip(),
            "owner": (row["name"] or "").strip(),
            "cert_issued": day(row["cert_issue_date"]),
            "cancelled": cancelled,                     # None: still registered
        }

    def old_file(self, hex_code: str) -> Optional[Dict[str, Any]]:
        """What the old aircraft file says about this address (it may describe an earlier holder)."""
        conn = self._open(self.opensky_db_path)
        if conn is None:
            return None
        try:
            code = str(hex_code).strip()
            row = conn.execute("SELECT * FROM opensky_aircraft WHERE icao24 = ? OR icao24 = ?", (code.lower(), code.upper())).fetchone()
        except sqlite3.Error as problem:
            logger.debug("old aircraft file lookup failed for %s: %s", hex_code, problem)
            return None
        finally:
            conn.close()
        if not row:
            return None
        keys = row.keys()
        get = lambda name: (row[name] or "").strip() if name in keys and row[name] else ""       # noqa: E731
        return {
            "registration": get("registration"), "serial": get("serialnumber"), "manufacturer": get("manufacturername"),
            "model": get("model"), "type_code": get("typecode").upper(), "operator": get("operator") or get("owner"),
            "year_built": get("built")[:4],
        }

    def _learned(self, model: str) -> Counter:
        if self._votes is None:
            votes: Dict[str, Counter] = defaultdict(Counter)
            conn = self._open(self.opensky_db_path)
            if conn is not None:
                try:
                    for name, code, count in conn.execute(
                            "SELECT model, typecode, COUNT(*) FROM opensky_aircraft "
                            "WHERE typecode IS NOT NULL AND typecode != '' AND model IS NOT NULL AND model != '' GROUP BY model, typecode"):
                        votes[norm(name)][str(code).upper()] += count
                except sqlite3.Error as problem:
                    logger.debug("could not learn type codes from the old aircraft file: %s", problem)
                finally:
                    conn.close()
            self._votes = dict(votes)
        return self._votes.get(norm(model)) or Counter()

    def types_for(self, model: str) -> List[str]:
        """Every ICAO type code a model name can stand for, the likeliest first. The registry's
        'BD-100-1A10' is a Challenger 300 (CL30) and a Challenger 350 (CL35) alike; 'PC-12/47E'
        is only ever a PC12. Learned from the old file: each code that at least 15 in 100 of its
        aircraft of that model carry."""
        tally = self._learned(model)
        total = sum(tally.values())
        codes = [code for code, count in tally.most_common() if count >= 0.15 * total]
        settled = SETTLED_TYPES.get(norm(model))
        if settled:
            codes = [settled] + [code for code in codes if code != settled]
        if not codes and norm(model) in NEW_TYPES:
            codes = [NEW_TYPES[norm(model)]]
        return codes

    def type_for(self, model: str) -> Optional[str]:
        """The type code to file a model under — when the name settles it (two in three of the
        old file's aircraft of that model agree). None for a name that could be either of two."""
        if norm(model) in SETTLED_TYPES:
            return SETTLED_TYPES[norm(model)]
        tally = self._learned(model)
        total = sum(tally.values())
        if total:
            code, count = tally.most_common(1)[0]
            return code if count >= total * 2 / 3 else None
        return NEW_TYPES.get(norm(model))

    def type_of(self, holder: Dict[str, Any]) -> Optional[str]:
        """The type code of a registry holder: by its model name and, where that name stands
        for two types, by its serial number. BD-100-1A10 is the Challenger 300 up to serial
        20457 and the Challenger 350 from 20501."""
        model = holder.get("model") or ""
        code = self.type_for(model)
        if code is None and norm(model) == "BD1001A10":
            digits = re.sub(r"\D", "", holder.get("serial") or "")
            if digits:
                return "CL35" if int(digits) >= 20500 else "CL30"
        return code

    # ── judging ───────────────────────────────────────────────────────────────
    def same_airframe(self, holder: Dict[str, Any], old: Optional[Dict[str, Any]]) -> Optional[bool]:
        """Is the old file's aircraft the registry's? True/False by serial number; when one side
        has no serial, by the model; None when the old file knows nothing."""
        if not old:
            return None
        ours, theirs = serial_key(holder.get("serial")), serial_key(old.get("serial"))
        if ours and theirs:
            return ours == theirs
        if old.get("model") and holder.get("model"):
            return norm(old["model"]) == norm(holder["model"]) or same_type(old.get("type_code"), self.type_for(holder["model"]))
        return None

    def describe(self, holder: Dict[str, Any], old: Optional[Dict[str, Any]]) -> Dict[str, Any]:
        """A registry holder as the tracker files an airframe. While the old file describes the
        same airframe its type code, model name and airline are kept (they read better than the
        registry's: 'A220-300' for 'BD-500-1A11', the airline for the bank that owns the jet)."""
        same = self.same_airframe(holder, old)
        told = old if same else {}
        found = {
            "registration": holder.get("registration"),
            "type_code": told.get("type_code") or self.type_of(holder),
            "model": told.get("model") or holder.get("model"),
            "manufacturer": told.get("manufacturer") or holder.get("manufacturer"),
            "operator": told.get("operator") or flies_it(holder.get("owner")),
            "year_built": holder.get("year_built") or told.get("year_built"),
        }
        return {key: value for key, value in found.items() if value}

    def identify(self, hex_code: str) -> Dict[str, Any]:
        """What this address is today: registration, type_code, model, manufacturer, operator,
        year_built (only what is known). The registry decides which aircraft; without a registry
        entry the old file is all there is."""
        holder = self.current(hex_code)
        old = self.old_file(hex_code)
        if holder:
            return self.describe(holder, old)
        if old:
            return {key: old[key] for key in ("registration", "type_code", "model", "manufacturer", "operator", "year_built") if old.get(key)}
        return {}

    def holder_between(self, hex_code: str, first: float, last: float) -> Tuple[Optional[Dict[str, Any]], str, str]:
        """The aircraft that wore this address from ``first`` to ``last`` (the first and last catch):
        (holder, how sure, why). (None, UNKNOWN, why) when the registry cannot say."""
        holder = self.current(hex_code)
        earlier = self.past(hex_code)

        # One that has since left the registry but was still on it at the last catch.
        through = [h for h in earlier if h["cancelled"] and h["cancelled"] >= last and (not h["cert_issued"] or h["cert_issued"] <= first)]
        if through:
            leaver = min(through, key=lambda h: h["cancelled"])
            return leaver, PROVEN, "on the registry through every catch (it left on %s)" % time.strftime("%Y-%m-%d", time.localtime(leaver["cancelled"]))
        if any(h["cancelled"] and first <= h["cancelled"] < last for h in earlier):
            return None, UNKNOWN, "the number changed hands between the first and the last catch"
        if not holder:
            return None, UNKNOWN, "not on the registry"
        if holder["cert_issued"] and holder["cert_issued"] <= first:
            return holder, PROVEN, "has held the number since before the first catch"
        # Its certificate is newer than the catches: a renewal, a new owner — or a new aircraft.
        old = self.old_file(hex_code)
        old_serial = serial_key((old or {}).get("serial"))
        if old_serial and any(serial_key(h["serial"]) == old_serial and h["cancelled"] and h["cancelled"] < first for h in earlier):
            return holder, LIKELY, "the aircraft on file left the number before the first catch; this is the only later holder on record"
        return holder, UNKNOWN, "its certificate is newer than the catches, and nothing on record says who held the number then"


# Fields of an airframe that say which aircraft it is.
IDENTITY = ("registration", "type_code", "model", "manufacturer", "operator", "year_built")


def correction(stored: Dict[str, Any], registry: Registry, first: float, last: float,
               names: Optional[Dict[str, str]] = None) -> Tuple[Dict[str, Any], str, str]:
    """What should change on a stored airframe caught between ``first`` and ``last``.

    Returns (changes, kind, why). ``kind`` is
      'replace'  it is filed as an aircraft that no longer wore the number when it was caught
      'fill'     blanks that the registry can fill in (nothing on file is overwritten)
      'keep'     what is on file is right, or as good as the registry's
      'unsure'   the registry cannot say which aircraft it was then — its identity is left alone

    The registration is the exception to "left alone": a US address and its N-number are one
    and the same whoever holds them, so a missing or foreign one is always put right.

    ``names`` maps a registry model name to the name the Dex already uses for it (so a JetBlue
    A220 filed anew is an 'A220-300' like its sisters, not a 'BD-500-1A11').
    """
    hex_code = str(stored.get("hex") or "").upper()
    holder, sure, why = registry.holder_between(hex_code, first, last)
    if not holder:
        return {}, "unsure", why
    old = registry.old_file(hex_code)
    truth = registry.describe(holder, old)
    filed = lambda field: str(stored.get(field) or "").strip()                              # noqa: E731
    usual = lambda model: (names or {}).get(norm(holder.get("model")), model)               # noqa: E731

    changes: Dict[str, Any] = {}
    if truth.get("registration") and norm(filed("registration")) != norm(truth["registration"]):
        changes["registration"] = truth["registration"]

    # Is something else on file than the aircraft the registry names? A type code is the same
    # aircraft when it is any of the codes the registry's model name can stand for.
    possible = [code for code in [truth.get("type_code")] + registry.types_for(holder.get("model") or "") if code]
    fits = any(same_type(filed("type_code"), code) for code in possible)
    if filed("model"):
        other = not (norm(filed("model")) in (norm(holder.get("model")), norm(truth.get("model"))) or fits)
    else:
        other = bool(filed("type_code") and possible) and not fits

    if other:
        # It is put right only when what is on file is the old file's aircraft, the registry shows
        # that one is not this one (another serial number), and this one is known to be the one caught.
        from_old_file = bool(old) and ((filed("model") and norm(filed("model")) == norm(old.get("model")))
                                       or same_type(filed("type_code"), old.get("type_code")))
        if sure == UNKNOWN:
            return changes, "unsure", why
        if not from_old_file or registry.same_airframe(holder, old) is not False:
            return changes, "unsure", "what is on file differs from the registry, but not in a way the registry can settle"
        by_registry = registry.describe(holder, None)              # nothing from the old file: it describes the other aircraft
        by_registry["model"] = usual(by_registry.get("model"))
        for field in ("model", "manufacturer", "type_code", "operator", "year_built"):
            value = by_registry.get(field) or None
            if (filed(field) or None) != (str(value) if value is not None else None):
                changes[field] = value
        return changes, "replace", why

    if not filed("model"):
        if sure == UNKNOWN:
            return changes, "unsure", why          # no telling who it was: the tracker fills it in when it is next seen
        if truth.get("model"):
            changes["model"] = usual(truth["model"])
    # The right aircraft: fill what is missing, overwrite nothing.
    for field in ("manufacturer", "type_code", "operator", "year_built"):
        if not filed(field) and truth.get(field) and sure != UNKNOWN:
            changes[field] = truth[field]
    return changes, ("fill" if changes else "keep"), why
