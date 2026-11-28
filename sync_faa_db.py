#!/usr/bin/env python3
"""Download and import the FAA aircraft registration database.

The FAA publishes an update each working day at:
  https://www.faa.gov/aircraft/air_cert/aircraft_registry/releasable_aircraft_download

This script:
  1. Downloads ReleasableAircraft.zip
  2. Extracts MASTER.txt (aircraft) and ACFTREF.txt (reference data)
  3. Imports into SQLite for fast local lookups

Run manually:
    python3 sync_faa_db.py

Or add to crontab for monthly auto-update:
    0 3 1 * * cd ~/skydex && python3 sync_faa_db.py >> /tmp/skydex_faa_sync.log 2>&1
"""

from __future__ import annotations

import csv
import io
import logging
import os
import sqlite3
import sys
import urllib.request
import zipfile
from pathlib import Path

logger = logging.getLogger("faa_sync")

# FAA Registration Database URL
FAA_URL = "https://registry.faa.gov/database/ReleasableAircraft.zip"

# Default output path
DEFAULT_DB_PATH = os.path.expanduser("~/.skydex/faa_registry.db")


def setup_logging() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        handlers=[logging.StreamHandler(sys.stdout)],
    )


def download_zip(url: str, timeout: int = 60) -> bytes:
    """Download the FAA zip file into memory."""
    logger.info("Downloading FAA registry from %s ...", url)
    req = urllib.request.Request(url, headers={"User-Agent": "SkyDex/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = resp.read()
    logger.info("Downloaded %d bytes", len(data))
    return data


def _decode(raw: bytes) -> str:
    """The FAA's files are UTF-8 and begin with a byte-order mark; read as Latin-1 that mark
    turned the first column into "ï»¿N-NUMBER", and no row ever had an N-number."""
    try:
        return raw.decode("utf-8-sig")
    except UnicodeDecodeError:                      # an older edition in Latin-1
        text = raw.decode("latin-1")
        return text[3:] if text.startswith("\xef\xbb\xbf") else text


def extract_csv(zip_data: bytes, filename: str) -> list:
    """Extract a CSV file from the zip and return list of dicts."""
    logger.info("Extracting %s from zip...", filename)
    with zipfile.ZipFile(io.BytesIO(zip_data)) as zf:
        # The zip contains files like MASTER.txt, ACFTREF.txt, ENGINE.txt, etc.
        # Find the file matching the name
        names = zf.namelist()
        target = None
        for n in names:
            if n.upper().endswith(filename.upper()):
                target = n
                break
        if not target:
            raise FileNotFoundError(f"{filename} not found in zip. Contents: {names}")

        with zf.open(target) as f:
            # FAA releasable files are comma-delimited CSV. Column names and
            # values are padded with spaces, so strip the headers and
            # every value on import.
            content = _decode(f.read())
            reader = csv.DictReader(content.splitlines(), delimiter=",")
            if reader.fieldnames:
                reader.fieldnames = [(name or "").strip() for name in reader.fieldnames]
            rows = list(reader)
            logger.info("  %s: %d rows", filename, len(rows))
            return rows


def create_tables(conn: sqlite3.Connection) -> None:
    """Create the FAA registry tables."""
    conn.executescript("""
        DROP TABLE IF EXISTS faa_master;
        DROP TABLE IF EXISTS faa_acftref;
        DROP TABLE IF EXISTS faa_dereg;

        CREATE TABLE faa_master (
            n_number TEXT PRIMARY KEY,
            serial_number TEXT,
            mfr_mdl_code TEXT,
            eng_mfr_mdl TEXT,
            year_mfr TEXT,
            type_registrant TEXT,
            name TEXT,
            street TEXT,
            street2 TEXT,
            city TEXT,
            state TEXT,
            zip_code TEXT,
            region TEXT,
            county TEXT,
            country TEXT,
            last_action_date TEXT,
            cert_issue_date TEXT,
            certification TEXT,
            type_aircraft TEXT,
            type_engine TEXT,
            status_code TEXT,
            mode_s_code TEXT,
            fract_owner TEXT,
            air_worth_date TEXT,
            other_name_1 TEXT,
            other_name_2 TEXT,
            other_name_3 TEXT,
            other_name_4 TEXT,
            other_name_5 TEXT,
            expiration_date TEXT,
            unique_id TEXT,
            kit_mfr TEXT,
            kit_model TEXT,
            mode_s_code_hex TEXT
        );

        CREATE TABLE faa_acftref (
            code TEXT PRIMARY KEY,
            mfr TEXT,
            model TEXT,
            type_acft TEXT,
            type_eng TEXT,
            ac_cat TEXT,
            build_cert_ind TEXT,
            no_eng TEXT,
            no_seats TEXT,
            ac_weight TEXT,
            speed TEXT
        );

        -- Aircraft that have left the registry: who wore an N-number before, and until when.
        -- (N-numbers are handed on; this is how a catch can be matched to the aircraft of its day.)
        CREATE TABLE faa_dereg (
            n_number TEXT,
            serial_number TEXT,
            mfr_mdl_code TEXT,
            status_code TEXT,
            name TEXT,
            year_mfr TEXT,
            cert_issue_date TEXT,
            cancel_date TEXT,
            kit_mfr TEXT,
            kit_model TEXT,
            mode_s_code_hex TEXT
        );
        CREATE INDEX idx_faa_dereg_hex ON faa_dereg(mode_s_code_hex);

        CREATE INDEX idx_faa_master_hex ON faa_master(mode_s_code_hex);
        CREATE INDEX idx_faa_master_mfr ON faa_master(mfr_mdl_code);
        CREATE INDEX idx_faa_acftref_code ON faa_acftref(code);
    """)
    conn.commit()


def _field(row: dict, *names: str) -> str:
    """A value by its column name (the first spelling the file uses), without its padding."""
    for name in names:
        value = row.get(name)
        if value is not None:
            return str(value).strip()
    return ""


# faa_master's columns in table order, each with the header(s) the FAA has used for it.
MASTER_COLUMNS = [
    ("N-NUMBER",), ("SERIAL NUMBER",), ("MFR MDL CODE",), ("ENG MFR MDL",), ("YEAR MFR",), ("TYPE REGISTRANT",),
    ("NAME",), ("STREET",), ("STREET2",), ("CITY",), ("STATE",), ("ZIP CODE",), ("REGION",), ("COUNTY",), ("COUNTRY",),
    ("LAST ACTION DATE",), ("CERT ISSUE DATE",), ("CERTIFICATION",), ("TYPE AIRCRAFT",), ("TYPE ENGINE",),
    ("STATUS CODE",), ("MODE S CODE",), ("FRACT OWNER",), ("AIR WORTH DATE",),
    ("OTHER NAMES(1)", "OTHER NAME(1)"), ("OTHER NAMES(2)", "OTHER NAME(2)"), ("OTHER NAMES(3)", "OTHER NAME(3)"),
    ("OTHER NAMES(4)", "OTHER NAME(4)"), ("OTHER NAMES(5)", "OTHER NAME(5)"),
    ("EXPIRATION DATE",), ("UNIQUE ID",), ("KIT MFR",), ("KIT MODEL",), ("MODE S CODE HEX",),
]
ACFTREF_COLUMNS = ["CODE", "MFR", "MODEL", "TYPE-ACFT", "TYPE-ENG", "AC-CAT", "BUILD-CERT-IND", "NO-ENG", "NO-SEATS", "AC-WEIGHT", "SPEED"]


def import_master(conn: sqlite3.Connection, rows: list) -> int:
    """Import MASTER.txt into faa_master table. Returns how many aircraft were stored."""
    records = []
    for row in rows:
        record = [_field(row, *names) for names in MASTER_COLUMNS]
        if not record[0]:
            continue                                  # no N-number: nothing to file it under
        record[-1] = record[-1].upper()               # the Mode S hex, as the receiver reports it
        records.append(record)
    marks = ", ".join("?" * len(MASTER_COLUMNS))       # one per column (there used to be 33 for 34 values)
    conn.executemany(f"INSERT OR REPLACE INTO faa_master VALUES ({marks})", records)
    conn.commit()
    return conn.execute("SELECT COUNT(*) FROM faa_master").fetchone()[0]


def import_acftref(conn: sqlite3.Connection, rows: list) -> int:
    """Import ACFTREF.txt into faa_acftref table. Returns how many reference entries were stored."""
    records = []
    for row in rows:
        record = [_field(row, name) for name in ACFTREF_COLUMNS]
        if record[0]:
            records.append(record)
    marks = ", ".join("?" * len(ACFTREF_COLUMNS))
    conn.executemany(f"INSERT OR REPLACE INTO faa_acftref VALUES ({marks})", records)
    conn.commit()
    return conn.execute("SELECT COUNT(*) FROM faa_acftref").fetchone()[0]


DEREG_COLUMNS = [("N-NUMBER",), ("SERIAL-NUMBER", "SERIAL NUMBER"), ("MFR-MDL-CODE", "MFR MDL CODE"), ("STATUS-CODE", "STATUS CODE"), ("NAME",),
                 ("YEAR-MFR", "YEAR MFR"), ("CERT-ISSUE-DATE", "CERT ISSUE DATE"), ("CANCEL-DATE", "CANCEL DATE"), ("KIT MFR",), ("KIT MODEL",),
                 ("MODE S CODE HEX",)]


def import_dereg(conn: sqlite3.Connection, zip_data: bytes) -> int:
    """Import DEREG.txt (aircraft that have left the registry) into faa_dereg, a row at a time:
    the file is several hundred megabytes. Returns how many were stored; 0 when the zip has none."""
    with zipfile.ZipFile(io.BytesIO(zip_data)) as zf:
        target = next((n for n in zf.namelist() if n.upper().endswith("DEREG.TXT")), None)
        if not target:
            return 0
        marks = ", ".join("?" * len(DEREG_COLUMNS))
        with zf.open(target) as raw:
            reader = csv.reader(io.TextIOWrapper(raw, encoding="utf-8-sig", errors="replace", newline=""))
            head = [(name or "").strip() for name in next(reader, [])]
            where = [next((head.index(name) for name in names if name in head), None) for names in DEREG_COLUMNS]
            batch = []
            for row in reader:
                record = [row[i].strip() if i is not None and i < len(row) else "" for i in where]
                if not record[0]:
                    continue
                record[-1] = record[-1].upper()
                batch.append(record)
                if len(batch) >= 20000:
                    conn.executemany(f"INSERT INTO faa_dereg VALUES ({marks})", batch)
                    batch = []
            if batch:
                conn.executemany(f"INSERT INTO faa_dereg VALUES ({marks})", batch)
    conn.commit()
    return conn.execute("SELECT COUNT(*) FROM faa_dereg").fetchone()[0]


def lookup_hex(db_path: str, hex_code: str) -> dict:
    """Look up aircraft by ICAO 24-bit hex. Returns enrichment dict."""
    hex_code = hex_code.upper().strip()
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    cursor.execute("""
        SELECT m.*, r.mfr as manufacturer, r.model as model_name
        FROM faa_master m
        LEFT JOIN faa_acftref r ON m.mfr_mdl_code = r.code
        WHERE m.mode_s_code_hex = ?
    """, (hex_code,))

    row = cursor.fetchone()
    conn.close()

    if not row:
        return {}

    return {
        "registration": row["n_number"],
        "model": row["model_name"] or row["kit_model"],
        "manufacturer": row["manufacturer"] or row["kit_mfr"],
        "year_mfr": row["year_mfr"] or None,
        "type_code": row["type_aircraft"],
        "operator": row["name"],
        "status": row["status_code"],
        "source": "faa_registry",
    }


def build(zip_data: bytes, db_path: str) -> tuple:
    """Build the registry database from the zip and put it at ``db_path``.

    It is built beside the old one and swapped in only when it holds what the files held: a
    failed or empty import leaves the registry that was there in place. Returns
    (aircraft, reference entries)."""
    master_rows = extract_csv(zip_data, "MASTER.txt")
    acftref_rows = extract_csv(zip_data, "ACFTREF.txt")

    building = db_path + ".new"
    if os.path.exists(building):
        os.remove(building)
    conn = sqlite3.connect(building)
    try:
        create_tables(conn)
        master_count = import_master(conn, master_rows)
        acftref_count = import_acftref(conn, acftref_rows)
        dereg_count = import_dereg(conn, zip_data)
        logger.info("  faa_dereg:   %d past registrations", dereg_count)
    finally:
        conn.close()

    # Every row of both files has a key, so nearly all of them must have arrived.
    if master_count < 0.9 * len(master_rows) or acftref_count < 0.9 * len(acftref_rows) or not master_count:
        os.remove(building)
        raise RuntimeError(
            f"only {master_count} of {len(master_rows)} aircraft and {acftref_count} of {len(acftref_rows)} "
            "reference entries could be stored - has the FAA changed its file layout? The old registry is left in place.")
    os.replace(building, db_path)
    return master_count, acftref_count


def main() -> None:
    setup_logging()

    db_path = os.environ.get("FAA_DB_PATH", DEFAULT_DB_PATH)
    os.makedirs(os.path.dirname(db_path), exist_ok=True)

    logger.info("=" * 50)
    logger.info("FAA Registration DB Sync")
    logger.info("Database: %s", db_path)
    logger.info("=" * 50)

    try:
        # The FAA's server refuses clients that keep a library's default name ("Python-urllib",
        # "curl"): this script names itself, and is served. Should a download fail anyway, fetch
        # ReleasableAircraft.zip in a browser from
        #   https://www.faa.gov/aircraft/air_cert/aircraft_registry/releasable_aircraft_download
        # and hand the file over:   python3 sync_faa_db.py --zip ~/Downloads/ReleasableAircraft.zip
        local = None
        if "--zip" in sys.argv:
            local = os.path.expanduser(sys.argv[sys.argv.index("--zip") + 1])
        if local:
            logger.info("Reading %s", local)
            with open(local, "rb") as handle:
                zip_data = handle.read()
        else:
            zip_data = download_zip(FAA_URL)

        master_count, acftref_count = build(zip_data, db_path)

        logger.info("=" * 50)
        logger.info("Import complete:")
        logger.info("  faa_master:  %d aircraft", master_count)
        logger.info("  faa_acftref: %d reference entries", acftref_count)
        logger.info("=" * 50)

        # Quick test lookup
        test_conn = sqlite3.connect(db_path)
        test_cursor = test_conn.cursor()
        test_cursor.execute("SELECT mode_s_code_hex FROM faa_master WHERE mode_s_code_hex != '' LIMIT 1")
        test_row = test_cursor.fetchone()
        test_conn.close()
        if test_row:
            logger.info("Sample lookup for hex %s:", test_row[0])
            result = lookup_hex(db_path, test_row[0])
            for k, v in result.items():
                logger.info("  %s: %s", k, v)

    except Exception as e:
        logger.error("Sync failed: %s", e, exc_info=True)
        sys.exit(1)


if __name__ == "__main__":
    main()
