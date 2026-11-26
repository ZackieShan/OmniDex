#!/usr/bin/env python3
"""Find (and, with --apply, put right) two kinds of wrong history.

1. **Impossible routes.** Routes are looked up by flight number, which is reused around the
   world, so the history holds legs like "San Juan → St Barthélemy" for aircraft caught over
   Connecticut (see routes.py). Every stored route is checked against where the aircraft was.
   With --apply the origin and destination of the impossible legs are blanked (they read as
   "unknown"); the sightings and detections themselves, and every route that could be right, stay.
2. **"Last seen" later than the last sighting.** Saving a photo or any other fact about an
   airframe used to stamp it as seen at that moment, so browsing the Dex moved the dates. With
   --apply each such airframe's "last seen" goes back to the end of its last real sighting.

    python3 scripts/fix_history.py                 # report only
    python3 scripts/fix_history.py --apply         # back the database up, then put both right

--apply first writes a full copy beside the database: skydex.db.before-history-fix-<date>.
"""
from __future__ import annotations

import argparse
import os
import sqlite3
import sys
import time
from collections import Counter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

from config import SkyDexConfig          # noqa: E402
from enrichment import AirportResolver   # noqa: E402
from routes import plausible             # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true", help="back up, then blank the impossible routes and reset the wrong last-seen dates")
    parser.add_argument("--db", default="", help="database file (default: the configured one)")
    args = parser.parse_args()

    config = SkyDexConfig()
    path = os.path.expanduser(args.db or config.db_path)
    airports = AirportResolver(config.airports_db_path)
    home = (config.location.lat, config.location.lon)
    spots = {}

    def spot(code):
        if code not in spots:
            found = airports.resolve(code) if code else None
            spots[code] = (found["lat"], found["lon"]) if found and found.get("lat") is not None and found.get("lon") is not None else None
        return spots[code]

    db = sqlite3.connect(path if args.apply else f"file:{path}?mode=ro", uri=not args.apply, timeout=30)
    report = {}
    bad_pairs: Counter = Counter()
    to_clear = {"sightings": [], "detections": []}
    for table, where in (("sightings", None), ("detections", "row")):
        columns = "id, origin_airport, dest_airport" + (", lat, lon" if where else "")
        total = bad = unjudged = 0
        for row in db.execute(f"SELECT {columns} FROM {table} WHERE origin_airport IS NOT NULL AND origin_airport != '' AND dest_airport IS NOT NULL AND dest_airport != ''"):
            total += 1
            lat, lon = (row[3], row[4]) if where and row[3] is not None and row[4] is not None else home     # a detection knows where the aircraft was
            verdict = plausible(spot(row[1]), spot(row[2]), lat, lon)
            if verdict is None:
                unjudged += 1
            elif verdict is False:
                bad += 1
                bad_pairs[(row[1], row[2])] += 1
                to_clear[table].append(row[0])
        report[table] = (total, bad, unjudged)

    for table, (total, bad, unjudged) in report.items():
        share = f"{100 * bad / total:.1f}%" if total else "—"
        print(f"{table}: {total:,} with a route; {bad:,} impossible ({share}); {unjudged:,} could not be judged (airport position unknown)")
    print("Commonest impossible routes:")
    for (origin, dest), count in bad_pairs.most_common(12):
        names = [(airports.resolve(code) or {}).get("city") or code for code in (origin, dest)]
        print(f"  {count:>6,}  {origin} → {dest}   ({names[0]} → {names[1]})")

    # "Last seen" more than an hour after the end of the airframe's last real sighting.
    drifted = db.execute("""SELECT a.hex, a.last_seen, m.last FROM airframes a
                            JOIN (SELECT hex, MAX(COALESCE(ended_at, started_at)) AS last FROM sightings GROUP BY hex) m ON m.hex = a.hex
                            WHERE a.last_seen - m.last > 3600""").fetchall()
    caught = db.execute("SELECT COUNT(*) FROM airframes WHERE detection_count > 0").fetchone()[0]
    days = sorted((seen - last) / 86400 for _hex, seen, last in drifted)
    print(f"\nlast seen: {len(drifted):,} of {caught:,} caught airframes show a date later than their last real sighting"
          + (f" (typically {days[len(days) // 2]:.0f} days later, at most {days[-1]:.0f})" if days else ""))

    if not args.apply:
        print("\nNothing was changed. Run again with --apply to put these right (a backup is made first).")
        return 0
    backup = f"{path}.before-history-fix-{time.strftime('%Y%m%d-%H%M%S')}"
    copy = sqlite3.connect(backup)
    db.backup(copy)
    copy.close()
    print(f"\nBackup written: {backup}")
    for table, ids in to_clear.items():
        for start in range(0, len(ids), 500):
            chunk = ids[start:start + 500]
            db.execute(f"UPDATE {table} SET origin_airport = NULL, dest_airport = NULL WHERE id IN ({','.join('?' * len(chunk))})", chunk)
    db.executemany("UPDATE airframes SET last_seen = ? WHERE hex = ?", [(last, hex_code) for hex_code, _seen, last in drifted])
    db.commit()
    print(f"Blanked the route on {len(to_clear['sightings']):,} sightings and {len(to_clear['detections']):,} detections.")
    print(f"Reset 'last seen' on {len(drifted):,} airframes to their last real sighting.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
