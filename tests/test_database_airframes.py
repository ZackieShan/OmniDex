"""Airframe records: what counts as having seen one."""
import os
import sqlite3
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from database import Database  # noqa: E402


def test_writing_facts_about_an_airframe_is_not_a_sighting(tmp_path):
    path = str(tmp_path / "skydex.db")
    db = Database(path)
    db.get_or_create_airframe("A01CBC")
    long_ago = time.time() - 60 * 86400
    raw = sqlite3.connect(path)
    raw.execute("UPDATE airframes SET last_seen = ? WHERE hex = 'A01CBC'", (long_ago,))
    raw.commit()
    raw.close()

    db.update_airframe("A01CBC", photo_url="https://example.org/p.jpg", facts_json='{"card": {}}', model="Falcon 10")
    kept = db.get_airframe("A01CBC")
    assert kept["model"] == "Falcon 10" and kept["photo_url"].endswith("p.jpg")
    assert abs(kept["last_seen"] - long_ago) < 1                      # looking it up did not make it fly past again

    db.increment_detection_count("A01CBC")                            # a real catch does
    assert time.time() - db.get_airframe("A01CBC")["last_seen"] < 5
