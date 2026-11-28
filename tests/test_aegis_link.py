"""The optional Aegis link (aegis.py): shape conversion, and failing soft."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from aegis import AegisClient, tide_shape  # noqa: E402

AEGIS_TIDE = {"station": {"id": "8467150", "name": "Bridgeport", "state": "CT"}, "height": 0.3048, "state": "rising",
              "turns": [{"time": "2026-12-01T09:32:00+00:00", "height": 2.051, "type": "high"}, {"time": "2026-12-01T15:53:00+00:00", "height": 0.163, "type": "low"},
                        {"time": "2026-12-01T21:56:00+00:00", "height": 1.983, "type": "high"}]}


def test_tide_is_reshaped_for_the_screens():
    found = tide_shape(AEGIS_TIDE)
    assert found["station_id"] == "8467150" and found["station_name"] == "Bridgeport, CT" and found["source"] == "aegis"
    assert found["current_height_ft"] == 1.0 and found["tide_state"] == "rising"
    assert [event["type"] for event in found["predictions"]] == ["H", "L", "H"]
    assert abs(found["next_high"]["height_ft"] - 6.729) < 0.01 and abs(found["next_low"]["height_ft"] - 0.535) < 0.01
    assert len(found["next_high"]["time"]) == 5 and found["sea_condition"].startswith("Incoming tide")
    assert tide_shape(None) is None and tide_shape({"turns": []}) is None


def test_no_aegis_changes_nothing():
    off = AegisClient(url="", token="")
    assert off.enabled is False and off.tide() is None and off.outdoor_times() is None
    assert AegisClient(url="http://x", token="").enabled is False
    away = AegisClient(url="http://127.0.0.1:9", token="ody_test")       # nothing listens there
    assert away.enabled is True and away.tide() is None and away.outdoor_times() is None
