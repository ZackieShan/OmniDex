"""Type notes (typenotes.py): matching a type to its encyclopedia article, and reading its opening."""
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from typenotes import TypeNotes, candidates, fits, lead  # noqa: E402


def test_names_are_tried_from_exact_to_general():
    assert candidates(["Airbus A380 841"]) == ["Airbus A380 841", "Airbus A380"]
    assert candidates(["", "Cessna 172 Skyhawk", "172"]) == ["Cessna 172 Skyhawk", "Cessna 172"]
    assert candidates(["DHC-8-402 (Dehavilland)"]) == []                         # a bare model number alone is not searched for


def test_an_article_must_be_about_the_type():
    assert fits("Airbus A380", "Airbus A380 841") and fits("Pilatus PC-12", "Pilatus PC 12") and fits("Douglas SBD Dauntless", "Douglas Dauntless")
    assert not fits("Airbus A380 operators", "Airbus A380")
    assert not fits("2021 Milan Pilatus PC-12 crash", "Pilatus PC-12")
    assert not fits("Category:Aviation accidents and incidents involving the Sikorsky UH-60 Black Hawk", "Sikorsky UH-60")
    assert not fits("Airbus A350", "Airbus A380") and not fits("Boeing", "Boeing 777")


def test_the_opening_is_plain_text():
    page = "<html><p>short</p><p>The <b>Airbus A380</b> is a large wide-body airliner<sup>[1]</sup>, developed and produced by Airbus from 2003 to 2021.&nbsp;It is the " \
           "world's largest passenger airliner and the only full-length double-deck jet airliner.</p><p>" + "Second paragraph. " * 100 + "</p></html>"
    text = lead(page, limit=400)
    assert text.startswith("The Airbus A380 is a large wide-body airliner, developed") and "double-deck" in text and "[1]" not in text and "<" not in text
    assert len(text) <= 401 and text.endswith(".") and lead("<p>too short</p>") == ""


class Kept:
    def __init__(self):
        self.rows = {}

    def get_aircraft_type(self, code):
        return self.rows.get(code)

    def upsert_aircraft_type(self, code, **fields):
        self.rows[code] = fields


def test_a_type_is_looked_up_once_and_kept(monkeypatch):
    db = Kept()
    notes = TypeNotes(db, wiki_url="http://kiwix.example", wiki_book="wikipedia_en_all", online=False)
    asked = []

    def answer(address):
        asked.append(address)
        if "/catalog/" in address:
            return b'<a href="/content/wikipedia_en_all_maxi_2025-01"></a><a href="/content/wikipedia_en_all_maxi_2026-08"></a><a href="/content/wikipedia_en_medicine_maxi_2026-10"></a>'
        if "/suggest" in address:
            return json.dumps([{"kind": "path", "value": "Airbus A380 operators", "path": "Airbus_A380_operators"},
                               {"kind": "path", "value": "Airbus A380", "path": "Airbus_A380"}]).encode() if "A380+841" not in address else b"[]"
        return ("<p>The Airbus A380 is a large wide-body airliner, developed and produced by Airbus. It is the only full-length double-deck jet airliner.</p>").encode()

    monkeypatch.setattr(notes, "_get", answer)
    found = notes.for_type("A388", ["", "Airbus A380 841", "A380 841"])
    assert found["title"] == "Airbus A380" and "double-deck" in found["text"] and found["source"] == "Wikipedia (offline copy)"
    assert any("wikipedia_en_all_maxi_2026-08/Airbus_A380" in address for address in asked)          # the newest book, the right article
    assert json.loads(db.rows["A388"]["facts_json"])["wiki"]["title"] == "Airbus A380"
    before = len(asked)
    assert notes.for_type("a388", ["Airbus A380"]) == found and len(asked) == before                  # not asked again
    again = TypeNotes(db, wiki_url="http://kiwix.example", online=False)
    monkeypatch.setattr(again, "_get", lambda address: (_ for _ in ()).throw(AssertionError("looked up again")))
    assert again.for_type("A388", ["Airbus A380"])["title"] == "Airbus A380"                           # kept across restarts


def test_no_article_means_no_notes(monkeypatch):
    notes = TypeNotes(None, wiki_url="http://kiwix.example", online=False)
    monkeypatch.setattr(notes, "_get", lambda address: None)
    assert notes.for_type("XQ99", ["Nobody Knows 99"]) is None
