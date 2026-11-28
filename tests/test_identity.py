"""Which aircraft is this? — the registry as judge, by serial number and by date."""
import sqlite3
import time

import pytest

import sync_faa_db
from identity import LIKELY, PROVEN, UNKNOWN, Registry, correction, day, norm, same_type, serial_key

DAY = 86400.0
FIRST = time.mktime((2026, 7, 1, 12, 0, 0, 0, 0, -1))        # the family's first catch
LAST = time.mktime((2026, 9, 20, 12, 0, 0, 0, 0, -1))        # and their last


@pytest.fixture
def registry(tmp_path):
    faa = str(tmp_path / "faa_registry.db")
    conn = sqlite3.connect(faa)
    sync_faa_db.create_tables(conn)
    master = lambda n, serial, code, owner, year, cert, hex_code: conn.execute(          # noqa: E731
        "INSERT INTO faa_master (n_number, serial_number, mfr_mdl_code, name, year_mfr, cert_issue_date, mode_s_code_hex) VALUES (?,?,?,?,?,?,?)",
        (n, serial, code, owner, year, cert, hex_code))
    dereg = lambda n, serial, code, owner, cert, cancel, hex_code: conn.execute(         # noqa: E731
        "INSERT INTO faa_dereg (n_number, serial_number, mfr_mdl_code, name, cert_issue_date, cancel_date, mode_s_code_hex) VALUES (?,?,?,?,?,?,?)",
        (n, serial, code, owner, cert, cancel, hex_code))
    for code, mfr, model in (("PC12", "PILATUS AIRCRAFT LTD", "PC-12/47E"), ("FA10", "DASSAULT", "FALCON 10"), ("A220", "AIRBUS CANADA LP", "BD-500-1A11"),
                             ("C700", "TEXTRON AVIATION INC", "700"), ("H900", "HAWKER BEECHCRAFT", "HAWKER 900XP"), ("C172", "CESSNA", "172N"),
                             ("G700", "GULFSTREAM AEROSPACE CORP", "GVIII-G700"), ("MYST", "SOMEBODY", "MYSTERY 1"),
                             ("CL3X", "BOMBARDIER INC", "BD-100-1A10"), ("F6X", "DASSAULT AVIATION", "FALCON 6X")):
        conn.execute("INSERT INTO faa_acftref (code, mfr, model) VALUES (?,?,?)", (code, mfr, model))
    # A01CBC: the Pilatus has worn N106TW since 2018; the Falcon 10 left the number that year.
    master("106TW", "1109", "PC12", "TW LEASING LLC", "2009", "20180601", "A01CBC")
    dereg("106TW", "84", "FA10", "TITAN INTERNATIONAL INC", "20100917", "20180509", "A01CBC")
    # A35FC2: a JetBlue A220, the same airframe the old file knows (by serial), under its friendlier name.
    master("3162J", "55210", "A220", "WILMINGTON TRUST CO TRUSTEE", "2023", "20230301", "A35FC2")
    # A358BD: its sister — which the old file still has as a 1944 trainer.
    master("3145J", "55252", "A220", "BANK OF UTAH TRUSTEE", "2024", "20240215", "A358BD")
    # AC559F: a new jet certificated AFTER the catches; nothing says who wore the number in the summer.
    master("894QS", "700-0123", "C700", "NETJETS SALES INC", "2026", "20261106", "AC559F")
    # A446MA: certificate reissued after the catches, but the airliner on file left the number in 2018.
    master("446MA", "4697123", "PC12", "SOMEONE LLC", "2015", "20261124", "A561FB")
    dereg("446MA", "E2111", "H900", "MINDEN AIR CORP", "20100526", "20180323", "A561FB")
    # A0AAAA: caught while a Cessna wore the number; it left the registry after the last catch, and a jet has it now.
    master("1AA", "87001", "G700", "NEW OWNER LLC", "2026", "20261101", "A0AAAA")
    dereg("1AA", "17265432", "C172", "JANE DOE", "20150101", "20261005", "A0AAAA")
    # A0BBBB: changed hands in the middle of the catches.
    master("1BB", "9", "PC12", "X LLC", "2020", "20260815", "A0BBBB")
    dereg("1BB", "17299999", "C172", "JOHN ROE", "20120101", "20260801", "A0BBBB")
    # A0CCCC: only the registry knows it. A0DDDD: a model the old file has never seen.
    master("1CC", "17288888", "C172", "A PILOT", "1979", "20200101", "A0CCCC")
    master("1DD", "M-1", "MYST", "A BUILDER", "2021", "20210101", "A0DDDD")
    # A0EEEE: a new Challenger took over the number from an older one. A0FFFF: a type newer than the old file.
    master("1EE", "20777", "CL3X", "NEW JET LLC", "2019", "20190601", "A0EEEE")
    master("1FF", "6X-12", "F6X", "WELLS FARGO TRUST CO NA TRUSTEE", "2025", "20250301", "A0FFFF")
    conn.commit()
    conn.close()

    old = str(tmp_path / "opensky_aircraft.db")
    conn = sqlite3.connect(old)
    conn.execute("CREATE TABLE opensky_aircraft (icao24 TEXT, registration TEXT, manufacturername TEXT, model TEXT, typecode TEXT, serialnumber TEXT, operator TEXT, owner TEXT, built TEXT)")
    rows = [("a01cbc", "N106TW", "Dassault", "Falcon 10", "FA10", "84", "", "Titan International Inc", "1976"),
            ("a35fc2", "N3162J", "Airbus", "A220-300", "BCS3", "55210", "JetBlue Airways", "", "2023"),
            ("a358bd", "N3145J", "North American", "SNJ-5 Texan", "T6", "88-18189", "", "Someone", "1944"),
            ("ac559f", "N894QS", "Hawker Beechcraft", "Hawker 900XP", "H900", "HA-0094", "NetJets", "", "2008"),
            ("a561fb", "N446MA", "British Aerospace", "146 200", "B462", "E2111", "", "Minden Air", "1988"),
            ("a0aaaa", "N1AA", "Cessna", "172N", "C172", "17265432", "", "Jane Doe", "1978"),
            ("a0bbbb", "N1BB", "Cessna", "172N", "C172", "17299999", "", "John Roe", "1978"),
            ("a0eeee", "N1EE", "Bombardier", "Challenger 350", "CL35", "20555", "Corporate Air", "", "2015"),
            ("a0ffff", "N1FF", "Cessna", "Citation Bravo", "C55B", "550-1001", "", "Bravo Group", "2001")]
    # …and enough others for it to know which type code goes with which model name
    rows += [("b%05d" % i, "", "Pilatus", "PC-12/47E", "PC12", str(i), "", "", "") for i in range(5)]
    rows += [("c%05d" % i, "", "Airbus", "BD-500-1A11", "BCS3", str(i), "", "", "") for i in range(3)]
    rows += [("d%05d" % i, "", "Cessna", "172N", "C172", str(i), "", "", "") for i in range(4)] + [("d99999", "", "Cessna", "172N", "C182", "x", "", "", "")]
    rows += [("e%05d" % i, "", "Textron", "700", "C700", str(i), "", "", "") for i in range(2)]
    rows += [("f%05d" % i, "", "Gulfstream", "GVIII-G700", "GA7C", str(i), "", "", "") for i in range(2)]
    # a registry name that stands for two types: the Challenger 300 and the 350
    rows += [("g%05d" % i, "", "Bombardier", "BD-100-1A10", "CL30", str(i), "", "", "") for i in range(5)]
    rows += [("h%05d" % i, "", "Bombardier", "BD-100-1A10", "CL35", str(i), "", "", "") for i in range(4)]
    conn.executemany("INSERT INTO opensky_aircraft VALUES (?,?,?,?,?,?,?,?,?)", rows)
    conn.commit()
    conn.close()
    return Registry(faa, old)


def test_small_helpers():
    assert norm("PC-12/47E") == norm("pc12 47e") == "PC1247E"
    assert serial_key("0084") == serial_key("84") == "84" and serial_key("") == ""
    assert day("20180509") is not None and day("") is None and day("2018") is None and day("20181399") is None
    assert same_type("E175", "E75L") and same_type("pc12", "PC12") and not same_type("FA10", "PC12") and not same_type("", "PC12")


def test_the_model_name_says_the_type_code(registry):
    assert registry.type_for("PC-12/47E") == "PC12" and registry.type_for("bd-500-1a11") == "BCS3"
    assert registry.type_for("172N") == "C172"                    # most of them, not the odd one out
    assert registry.type_for("MYSTERY 1") is None and registry.types_for("MYSTERY 1") == []
    # a name that stands for two types settles nothing, and both are possible
    assert registry.type_for("BD-100-1A10") is None and registry.types_for("BD-100-1A10") == ["CL30", "CL35"]
    assert registry.types_for("PC-12/47E") == ["PC12"]
    # a type newer than the old file
    assert registry.type_for("FALCON 6X") == "FA6X" and registry.types_for("Falcon 6X") == ["FA6X"]
    # names the old file gets wrong: the registry's B300 is the King Air 350
    assert registry.type_for("B300") == "B350" and registry.types_for("B300")[0] == "B350"
    # …and where the name stands for two types, the serial number says which
    assert registry.type_of({"model": "BD-100-1A10", "serial": "20127"}) == "CL30"
    assert registry.type_of({"model": "BD-100-1A10", "serial": "20777"}) == "CL35"
    assert registry.type_of({"model": "BD-100-1A10", "serial": ""}) is None
    assert registry.type_of({"model": "PC-12/47E", "serial": "1109"}) == "PC12"


def test_what_an_address_is_today(registry):
    # the number was handed on: the registry's aircraft, nothing from the old file's Falcon
    assert registry.identify("A01CBC") == {"registration": "N106TW", "type_code": "PC12", "model": "PC-12/47E", "manufacturer": "PILATUS AIRCRAFT LTD",
                                           "operator": "TW LEASING LLC", "year_built": "2009"}
    # the same airframe: the old file's friendlier name, type code and airline are kept
    assert registry.identify("a35fc2") == {"registration": "N3162J", "type_code": "BCS3", "model": "A220-300", "manufacturer": "Airbus",
                                           "operator": "JetBlue Airways", "year_built": "2023"}
    # only the registry knows it
    assert registry.identify("A0CCCC") == {"registration": "N1CC", "type_code": "C172", "model": "172N", "manufacturer": "CESSNA", "operator": "A PILOT", "year_built": "1979"}
    assert "type_code" not in registry.identify("A0DDDD")         # a model nobody has a code for
    assert registry.identify("FFFFFF") == {}


def test_who_wore_the_number_when_it_was_caught(registry):
    holder, sure, why = registry.holder_between("A01CBC", FIRST, LAST)
    assert holder["model"] == "PC-12/47E" and sure == PROVEN and "before the first catch" in why
    holder, sure, why = registry.holder_between("AC559F", FIRST, LAST)
    assert holder["model"] == "700" and sure == UNKNOWN            # certificated after the catches: who knows
    holder, sure, why = registry.holder_between("A561FB", FIRST, LAST)
    assert holder["model"] == "PC-12/47E" and sure == LIKELY       # the airliner on file left the number in 2018
    holder, sure, why = registry.holder_between("A0AAAA", FIRST, LAST)
    assert holder["model"] == "172N" and sure == PROVEN and "left on 2026-10-05" in why      # the Cessna, not today's jet
    holder, sure, why = registry.holder_between("A0BBBB", FIRST, LAST)
    assert holder is None and "changed hands" in why
    assert registry.holder_between("FFFFFF", FIRST, LAST)[0] is None


def stored(hex_code, **fields):
    return dict({"hex": hex_code, "registration": "", "type_code": "", "model": "", "manufacturer": "", "operator": "", "year_built": ""}, **fields)


def test_filed_as_the_aircraft_that_used_to_wear_the_number(registry):
    falcon = stored("A01CBC", registration="N106TW", type_code="FA10", model="Falcon 10", manufacturer="Dassault", operator="Titan International Inc", year_built="1976")
    changes, kind, why = correction(falcon, registry, FIRST, LAST)
    assert kind == "replace"
    assert changes == {"model": "PC-12/47E", "manufacturer": "PILATUS AIRCRAFT LTD", "type_code": "PC12", "operator": "TW LEASING LLC", "year_built": "2009"}
    # its sister is called what the Dex already calls that model
    texan = stored("A358BD", registration="N3145J", type_code="T6", model="SNJ-5 Texan", manufacturer="North American", operator="Someone", year_built="1944")
    changes, kind, _ = correction(texan, registry, FIRST, LAST, names={norm("BD-500-1A11"): "A220-300"})
    assert kind == "replace" and changes["model"] == "A220-300" and changes["type_code"] == "BCS3"
    assert changes["operator"] is None          # the Texan's owner goes; the bank that owns the jet is not who flies it
    # a type newer than the old file gets its code from the short list
    changes, kind, _ = correction(stored("A0FFFF", registration="N1FF", type_code="C55B", model="Citation Bravo", operator="Bravo Group"), registry, FIRST, LAST)
    assert kind == "replace" and changes["model"] == "FALCON 6X" and changes["type_code"] == "FA6X" and changes["operator"] is None
    # the paperwork is newer than the catches, but the airliner on file was long gone: put right
    changes, kind, _ = correction(stored("A561FB", registration="N446MA", type_code="B462", model="146 200"), registry, FIRST, LAST)
    assert kind == "replace" and changes["model"] == "PC-12/47E"
    # only a stale type code on file, no model: the same
    changes, kind, _ = correction(stored("A01CBC", type_code="FA10"), registry, FIRST, LAST)
    assert kind == "replace" and changes["type_code"] == "PC12" and changes["model"] == "PC-12/47E" and changes["registration"] == "N106TW"


def test_the_same_aircraft_keeps_what_is_on_file(registry):
    a220 = stored("A35FC2", registration="N3162J", type_code="BCS3", model="A220-300", manufacturer="Airbus", operator="JetBlue Airways", year_built="2023")
    assert correction(a220, registry, FIRST, LAST) == ({}, "keep", "has held the number since before the first catch")
    # blanks are filled, nothing is overwritten
    a220.update(operator="", year_built="", manufacturer="")
    changes, kind, _ = correction(a220, registry, FIRST, LAST)
    assert kind == "fill" and changes == {"manufacturer": "Airbus", "operator": "JetBlue Airways", "year_built": "2023"}
    # another airframe took over the number, but what is on file is a type the registry's name can stand for:
    # a Challenger 350 stays a Challenger 350 (the registry calls the 300 and the 350 the same)
    challenger = stored("A0EEEE", registration="N1EE", type_code="CL35", model="Challenger 350", manufacturer="Bombardier", operator="Corporate Air", year_built="2015")
    assert correction(challenger, registry, FIRST, LAST)[:2] == ({}, "keep")
    # …and a blank one of that name gets the type its serial number says (20777: a Challenger 350)
    changes, kind, _ = correction(stored("A0EEEE"), registry, FIRST, LAST)
    assert kind == "fill" and changes["model"] == "BD-100-1A10" and changes["type_code"] == "CL35" and changes["operator"] == "NEW JET LLC"
    # the registry's own name for it is as good as the old file's
    assert correction(stored("A35FC2", registration="N3162J", type_code="BCS3", model="BD-500-1A11", manufacturer="X", operator="Y", year_built="2023"), registry, FIRST, LAST)[1] == "keep"


def test_blanks_are_filled_from_the_registry(registry):
    changes, kind, _ = correction(stored("A0CCCC"), registry, FIRST, LAST)
    assert kind == "fill" and changes == {"registration": "N1CC", "model": "172N", "manufacturer": "CESSNA", "type_code": "C172", "operator": "A PILOT", "year_built": "1979"}
    # caught while the Cessna wore the number: the Cessna, though a jet has the number today
    changes, kind, _ = correction(stored("A0AAAA"), registry, FIRST, LAST)
    assert kind == "fill" and changes["model"] == "172N" and changes["type_code"] == "C172" and changes["registration"] == "N1AA"


def test_when_the_registry_cannot_say_nothing_is_guessed(registry):
    # certificated after the catches, and no record of who wore the number in the summer
    hawker = stored("AC559F", registration="N894QS", type_code="H900", model="Hawker 900XP", operator="NetJets")
    changes, kind, why = correction(hawker, registry, FIRST, LAST)
    assert (changes, kind) == ({}, "unsure") and "newer than the catches" in why
    # the same for a blank one — except its number, which belongs to the address whoever holds it
    assert correction(stored("AC559F"), registry, FIRST, LAST)[:2] == ({"registration": "N894QS"}, "unsure")
    # changed hands between the catches; not on the registry at all
    assert correction(stored("A0BBBB", model="172N"), registry, FIRST, LAST)[:2] == ({}, "unsure")
    assert correction(stored("FFFFFF", model="Something"), registry, FIRST, LAST)[:2] == ({}, "unsure")
    # on file is neither the registry's aircraft nor the old file's: not ours to settle
    odd = stored("A01CBC", registration="N106TW", type_code="GLF4", model="G-IV")
    assert correction(odd, registry, FIRST, LAST)[:2] == ({}, "unsure")
    # a registration that cannot belong to a US address is put right all the same
    assert correction(stored("AC559F", registration="P4-MGU", type_code="H900", model="Hawker 900XP"), registry, FIRST, LAST)[0] == {"registration": "N894QS"}
