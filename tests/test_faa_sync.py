"""The FAA registry import: the files as the FAA really sends them."""
import io
import os
import sqlite3
import zipfile

import pytest

import sync_faa_db
from enrichment import LocalDbClient

BOM = b"\xef\xbb\xbf"
MASTER_HEAD = ("N-NUMBER,SERIAL NUMBER,MFR MDL CODE,ENG MFR MDL,YEAR MFR,TYPE REGISTRANT,NAME,STREET,STREET2,CITY,STATE,ZIP CODE,"
               "REGION,COUNTY,COUNTRY,LAST ACTION DATE,CERT ISSUE DATE,CERTIFICATION,TYPE AIRCRAFT,TYPE ENGINE,STATUS CODE,MODE S CODE,"
               "FRACT OWNER,AIR WORTH DATE,OTHER NAMES(1),OTHER NAMES(2),OTHER NAMES(3),OTHER NAMES(4),OTHER NAMES(5),EXPIRATION DATE,"
               "UNIQUE ID,KIT MFR, KIT MODEL,MODE S CODE HEX,")
ACFTREF_HEAD = "CODE,MFR,MODEL,TYPE-ACFT,TYPE-ENG,AC-CAT,BUILD-CERT-IND,NO-ENG,NO-SEATS,AC-WEIGHT,SPEED,TC-DATA-SHEET,TC-DATA-HOLDER,"


def _master(n, code, owner, year, hex_code, other=""):
    cells = [f"{n:<5}", "1234      ", code, "52041", year, "3", f"{owner:<50}", "1 MAIN ST   ", "", "ANYTOWN   ", "CT", "06601", "E", "001", "US",
             "20260101", "20200101", "1T", "5", "3 ", "V ", "50000001", " ", "20200101", f"{other:<20}", "", "", "", "", "20300101", "00123456", "", "",
             f"{hex_code:<10}", ""]
    return ",".join(cells)


def _zip(master_rows, acftref_rows, bom=BOM):
    data = io.BytesIO()
    with zipfile.ZipFile(data, "w") as z:
        z.writestr("MASTER.txt", bom + ("\r\n".join([MASTER_HEAD] + master_rows) + "\r\n").encode("utf-8"))
        z.writestr("ACFTREF.txt", bom + ("\r\n".join([ACFTREF_HEAD] + acftref_rows) + "\r\n").encode("utf-8"))
    return data.getvalue()


ZIP = _zip(
    [_master("106TW", "7102802", "TRADEWIND AVIATION LLC", "2019", "a01cbc ", other="GOODSPEED AIR"), _master("12345", "2072436", "JANE DOE", "1978", "A061D9")],
    ["7102802,PILATUS AIRCRAFT LTD          ,PC-12/47E           ,4,2 ,1,0,01,011,CLASS 1,0000,               ,                                                  ,",
     "2072436,CESSNA                        ,172N                ,4,1 ,1,0,01,004,CLASS 1,0105,               ,                                                  ,"],
)


def test_the_first_column_survives_the_mark_at_the_start_of_the_file():
    rows = sync_faa_db.extract_csv(ZIP, "MASTER.txt")
    assert list(rows[0])[0] == "N-NUMBER" and rows[0]["N-NUMBER"].strip() == "106TW"
    assert "KIT MODEL" in rows[0]                                  # its header has a space in front
    assert list(sync_faa_db.extract_csv(ZIP, "ACFTREF.txt")[0])[0] == "CODE"
    # an older edition without the mark reads the same
    assert list(sync_faa_db.extract_csv(_zip([_master("9", "1", "X", "2000", "A00001")], [], bom=b""), "MASTER.txt")[0])[0] == "N-NUMBER"


def test_every_aircraft_is_stored_and_found_by_its_hex(tmp_path):
    path = str(tmp_path / "faa_registry.db")
    assert sync_faa_db.build(ZIP, path) == (2, 2)
    conn = sqlite3.connect(path)
    row = conn.execute("SELECT n_number, name, mode_s_code_hex, other_name_1, year_mfr FROM faa_master WHERE n_number = '106TW'").fetchone()
    conn.close()
    assert row == ("106TW", "TRADEWIND AVIATION LLC", "A01CBC", "GOODSPEED AIR", "2019")     # padding gone, hex in capitals
    found = sync_faa_db.lookup_hex(path, "a01cbc")
    assert found["registration"] == "106TW" and found["model"] == "PC-12/47E" and found["manufacturer"] == "PILATUS AIRCRAFT LTD"
    # …and the way the tracker itself asks
    assert LocalDbClient(faa_db_path=path).lookup_hex("A01CBC") == {
        "registration": "N106TW", "model": "PC-12/47E", "manufacturer": "PILATUS AIRCRAFT LTD", "operator": "TRADEWIND AVIATION LLC", "year_built": "2019"}
    assert not os.path.exists(path + ".new")


def test_an_import_that_stores_nothing_leaves_the_old_registry_alone(tmp_path):
    path = str(tmp_path / "faa_registry.db")
    sync_faa_db.build(ZIP, path)
    strange = io.BytesIO()
    with zipfile.ZipFile(strange, "w") as z:                                      # a layout this script does not know
        z.writestr("MASTER.txt", "TAIL;OWNER\r\n106TW;SOMEONE\r\n9;ELSE\r\n")
        z.writestr("ACFTREF.txt", "KEY;MAKER\r\n1;X\r\n")
    with pytest.raises(RuntimeError, match="old registry is left in place"):
        sync_faa_db.build(strange.getvalue(), path)
    assert sync_faa_db.lookup_hex(path, "A01CBC")["model"] == "PC-12/47E"        # still the good one
    assert not os.path.exists(path + ".new")
