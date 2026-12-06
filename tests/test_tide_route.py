"""The tide is asked of an outside service that can take ten seconds to answer. The route must
not keep the rest of the server waiting meanwhile."""
import asyncio
import os
import sys
import threading
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import api  # noqa: E402


class SlowTide:
    """Stands in for the tide service on a slow day."""
    STATIONS = {}
    station_id = ""

    def __init__(self):
        self.ran_in = None

    def fetch(self):
        self.ran_in = threading.get_ident()
        time.sleep(0.3)
        return {"state": "Falling", "level_ft": 6.8}


def test_a_slow_tide_does_not_hold_up_the_rest(monkeypatch):
    slow = SlowTide()
    monkeypatch.setattr(api, "_tide", slow)
    beats = []

    async def both():
        async def heart():                          # anything else the server has to do meanwhile
            for _ in range(12):
                beats.append(time.monotonic())
                await asyncio.sleep(0.02)
        pulse = asyncio.ensure_future(heart())
        found = await api.get_tide()
        await pulse
        return found

    started = time.monotonic()
    found = asyncio.run(both())
    assert found == {"state": "Falling", "level_ft": 6.8}
    assert slow.ran_in is not None and slow.ran_in != threading.get_ident()      # not on the loop's own thread
    during = [b for b in beats if b - started < 0.28]
    assert len(during) >= 6, len(during)                                         # the rest went on while the tide was awaited
