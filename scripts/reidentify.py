#!/usr/bin/env python3
"""Check every caught US aircraft in the Dex against the FAA registry and, with --apply, put
the wrong ones right.

N-numbers are handed on, and the tracker's older aircraft file describes whoever wore a number
years ago: a Pilatus that flies over every day was filed as the Falcon 10 that wore N106TW
until 2018. For each caught aircraft this asks the registry which airframe wore the number
between the first and the last catch (identity.py), and then:

  filed as another aircraft   its model, maker, type code, owner and year are replaced — only
                              when the registry shows by serial number that the aircraft on
                              file is a different one, and that this one was the one caught
  blanks                      a missing model, type code, registration, owner or year is filled
                              in; nothing that is on file is overwritten
  right as it is              left alone, with the name the Dex already uses ("A220-300" is
                              kept where the registry says "BD-500-1A11")
  the registry cannot say     left alone (the paperwork is newer than the catches, the number
                              changed hands between them, the aircraft has left the registry)

Catches, sightings, routes, dates and counts are never touched: only what an airframe is called.

    python3 scripts/reidentify.py                 # what would change (nothing is written but the report)
    python3 scripts/reidentify.py --apply         # back the database up, then put them right
    python3 scripts/reidentify.py --undo          # back up, then put every airframe back as it was

--apply writes a full copy beside the database first (skydex.db.before-reidentify-<date>) and
keeps, on each airframe it changes, what was there before (facts_json["was"]) — that is what
--undo reads. Stop the tracker while applying, and start it afterwards: it re-grades rarity
from the corrected types when it starts.

The registry database is built by sync_faa_db.py (with its DEREG file: the past holders).
"""
import argparse
import json
import os
import sqlite3
import sys
import time
from collections import Counter, defaultdict

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

from classifier import Classifier                                     # noqa: E402
from config import SkyDexConfig                                       # noqa: E402
from identity import Registry, correction, norm, same_type           # noqa: E402

US_CIVIL = (0xA00001, 0xADF7C7)          # the block of addresses that are N-numbers
FIELDS = ("registration", "model", "manufacturer", "type_code", "operator", "year_built")


def us_civil(hex_code: str) -> bool:
    try:
        return US_CIVIL[0] <= int(hex_code, 16) <= US_CIVIL[1]
    except (TypeError, ValueError):
        return False


def usual_names(rows, registry: Registry) -> dict:
    """registry model name -> what the Dex calls it, where nearly all of its airframes that are
    filed right agree on a name (BD-500-1A11 -> A220-300)."""
    votes = defaultdict(Counter)
    for row in rows:
        model = str(row["model"] or "").strip()
        if not model:
            continue
        holder, _sure, _why = registry.holder_between(row["hex"], row["first"], row["last"])
        if not holder or not holder.get("model"):
            continue
        truth = registry.describe(holder, registry.old_file(row["hex"]))
        if norm(model) in (norm(holder["model"]), norm(truth.get("model"))) or same_type(row["type_code"], truth.get("type_code")):
            votes[norm(holder["model"])][model] += 1
    names = {}
    for key, tally in votes.items():
        name, count = tally.most_common(1)[0]
        if count >= 3 and count >= 0.8 * sum(tally.values()):
            names[key] = name
    return names


def backup(db: sqlite3.Connection, path: str, tag: str) -> str:
    target = f"{path}.before-{tag}-{time.strftime('%Y%m%d-%H%M%S')}"
    copy = sqlite3.connect(target)
    db.backup(copy)
    copy.close()
    return target


def undo(db: sqlite3.Connection, path: str) -> int:
    rows = db.execute("SELECT hex, facts_json FROM airframes WHERE facts_json LIKE '%\"was\"%'").fetchall()
    todo = []
    for row in rows:
        try:
            facts = json.loads(row["facts_json"] or "{}")
        except (TypeError, ValueError):
            continue
        entries = [entry for entry in facts.get("was") or [] if isinstance(entry, dict) and entry.get("by") == "reidentify"]
        if entries:
            todo.append((row["hex"], facts, entries))
    if not todo:
        print("Nothing to undo: no airframe carries a record of a correction.")
        return 0
    print(f"Backup written: {backup(db, path, 'reidentify-undo')}")
    for hex_code, facts, entries in todo:
        fields = {}
        for entry in reversed(entries):                    # the oldest record of a field is how it first was
            fields.update(entry.get("fields") or {})
        facts["was"] = [entry for entry in facts.get("was") or [] if entry not in entries]
        if not facts["was"]:
            del facts["was"]
        facts.pop("card", None)                             # written about the corrected identity
        columns = [name for name in fields if name in FIELDS + ("primary_type", "is_military")]
        db.execute(f"UPDATE airframes SET {', '.join(name + ' = ?' for name in columns)}{', ' if columns else ''}facts_json = ? WHERE hex = ?",
                   [fields[name] for name in columns] + [json.dumps(facts), hex_code])
    db.commit()
    print(f"{len(todo)} airframes put back as they were. Restart the tracker.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true", help="back up, then put the wrong identities right and fill the blanks")
    parser.add_argument("--undo", action="store_true", help="back up, then put every corrected airframe back as it was")
    parser.add_argument("--db", default="", help="the Dex database (default: the configured one)")
    parser.add_argument("--registry", default="", help="the registry database built by sync_faa_db.py (default: the configured one)")
    parser.add_argument("--report", default="", help="where to write the full list (default: beside the Dex database)")
    args = parser.parse_args()

    config = SkyDexConfig()
    path = os.path.expanduser(args.db or config.db_path)
    writing = args.apply or args.undo
    db = sqlite3.connect(path if writing else f"file:{path}?mode=ro", uri=not writing, timeout=30)
    db.row_factory = sqlite3.Row
    if args.undo:
        return undo(db, path)

    registry = Registry(args.registry or config.faa_db_path, config.opensky_db_path)
    check = sqlite3.connect(f"file:{registry.faa_db_path}?mode=ro", uri=True) if registry.available() else None
    known = check.execute("SELECT COUNT(*) FROM faa_master").fetchone()[0] if check else 0
    past = check.execute("SELECT COUNT(*) FROM faa_dereg").fetchone()[0] if check and check.execute(
        "SELECT 1 FROM sqlite_master WHERE name = 'faa_dereg'").fetchone() else 0
    if check:
        check.close()
    if known < 1000:
        print(f"The registry database ({registry.faa_db_path or 'not configured'}) is missing or empty. Run sync_faa_db.py first.")
        return 1

    rows = []
    for row in db.execute(
            """SELECT a.*, (SELECT MIN(started_at) FROM sightings s WHERE s.hex = a.hex) AS first_catch,
                           (SELECT MAX(ended_at) FROM sightings s WHERE s.hex = a.hex) AS last_catch
               FROM airframes a WHERE a.detection_count > 0"""):
        if us_civil(row["hex"]):
            item = dict(row)
            item["first"] = item["first_catch"] or item["first_seen"] or 0
            item["last"] = max(item["last_catch"] or 0, item["first"]) or item["last_seen"] or item["first"]
            rows.append(item)

    names = usual_names(rows, registry)
    classifier = Classifier()
    kinds, reasons, filled = Counter(), Counter(), Counter()
    plan, lines = [], []
    for row in rows:
        changes, kind, why = correction(row, registry, row["first"], row["last"], names)
        kinds[kind] += 1
        if kind == "unsure":
            reasons[why] += 1
        if kind == "replace":
            kinds["catches of the replaced"] += row["detection_count"] or 0
        for field in changes:
            if kind != "replace":
                filled[field] += 1
        if not changes and kind != "unsure":
            continue
        after = dict(row, **changes)
        extra = {}
        if "model" in changes or "type_code" in changes:              # what kind of aircraft it is may have changed with it
            classes = classifier.classify(after)
            primary = classes[0]["type"] if classes else "Aircraft"
            military = 1 if any(c["type"] == "Sentinel" for c in classes) else 0
            if primary != row["primary_type"]:
                extra["primary_type"] = primary
            if military != (row["is_military"] or 0):
                extra["is_military"] = military
        if changes:
            plan.append((row, changes, extra, kind, why))
        lines.append((kind, row["detection_count"] or 0, row["hex"], after.get("registration") or "", why,
                      "; ".join(f"{field}: {row[field] or '—'} -> {value or '—'}" for field, value in changes.items()) or "(nothing changed)",
                      row["rarity"] or ""))

    report = os.path.expanduser(args.report) if args.report else os.path.join(os.path.dirname(path), f"reidentify-{time.strftime('%Y%m%d-%H%M%S')}.tsv")
    with open(report, "w", encoding="utf-8") as handle:
        handle.write("kind\tcatches\thex\tregistration\twhy\tchanges\trarity today\n")
        for line in sorted(lines, key=lambda l: (("replace", "unsure", "fill", "keep").index(l[0]), -l[1])):
            handle.write("\t".join(str(part) for part in line) + "\n")

    print(f"{len(rows):,} caught US aircraft checked against the registry ({known:,} aircraft, {past:,} past registrations).\n")
    print(f"  filed as another aircraft, put right   {kinds['replace']:>6,}   (between them {kinds['catches of the replaced']:,} catches)")
    print(f"  blanks filled in                        {kinds['fill']:>6,}   " + ", ".join(f"{field} {count:,}" for field, count in filled.most_common()))
    print(f"  right as they are                       {kinds['keep']:>6,}")
    print(f"  left alone: the registry cannot say     {kinds['unsure']:>6,}")
    for why, count in reasons.most_common():
        print(f"      {count:>5,}  {why}")
    replaced = sorted((entry for entry in plan if entry[3] == "replace"), key=lambda entry: -(entry[0]["detection_count"] or 0))
    if replaced:
        print("\n  The most-caught that were filed as another aircraft:")
        for row, changes, _extra, _kind, _why in replaced[:15]:
            print(f"    {row['detection_count']:>4} catches  {changes.get('registration') or row['registration'] or row['hex']:<8} "
                  f"{row['model'] or '—'} ({row['type_code'] or '—'})  ->  {changes.get('model', row['model'])} ({changes.get('type_code', row['type_code']) or '—'})")
    print(f"\nThe full list: {report}")

    if not args.apply:
        print("\nNothing was changed. Run again with --apply to put these right (a backup is made first; --undo puts them back).")
        return 0

    print(f"\nBackup written: {backup(db, path, 'reidentify')}")
    now = time.time()
    for row, changes, extra, kind, why in plan:
        try:
            facts = json.loads(row["facts_json"] or "{}")
        except (TypeError, ValueError):
            facts = {}
        if not isinstance(facts, dict):
            facts = {}
        everything = dict(changes, **extra)
        facts.setdefault("was", []).append({"at": now, "by": "reidentify", "kind": kind, "why": why,
                                            "fields": {field: row[field] for field in everything}})
        if kind == "replace":
            facts.pop("card", None)                # its written card is about the other aircraft
        db.execute(f"UPDATE airframes SET {', '.join(field + ' = ?' for field in everything)}, facts_json = ? WHERE hex = ?",
                   list(everything.values()) + [json.dumps(facts), row["hex"]])
    db.commit()
    print(f"{len(plan):,} airframes updated. Start the tracker: it re-grades rarity from the corrected types.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
