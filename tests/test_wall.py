"""OmniDex on a tablet on the wall: the address that switches it on, the question the tablet
keeps asking the server, and what the page's own script does on a made-up tablet."""
import asyncio
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

import api

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")


# ---- the server's part ---------------------------------------------------

def test_the_wall_address_switches_the_mode_on_and_shows_the_main_screen():
    reply = asyncio.run(api.wall_page())
    assert reply.status_code == 303
    assert reply.headers["location"] == "/?wall=1"
    assert reply.headers["cache-control"] == "no-store"


def test_the_ping_names_this_start_of_the_server_and_is_never_kept():
    reply = asyncio.run(api.wall_ping())
    assert json.loads(reply.body) == {"v": api.STATIC_VERSION}
    assert reply.headers["cache-control"] == "no-store"


def test_the_list_of_other_apps_is_not_fetched_on_the_wall(monkeypatch):
    class Linked:
        url = "https://home.test"
    monkeypatch.setattr(api, "_aegis", Linked())
    body = asyncio.run(api.aegis_drawer_loader()).body.decode()
    guard = "if(document.documentElement.classList.contains('wall'))return;"
    assert guard in body
    assert body.index(guard) < body.index("createElement('script')")      # decided before anything is fetched
    assert "https://home.test/static/drawer.js" in body


def test_every_page_loads_the_wall_script_before_it_is_drawn():
    for name in ("index.html", "dex.html", "admin.html"):
        page = (ROOT / "templates" / name).read_text()
        head = page[:page.index("</head>")]
        assert "js/wall.js" in head, name
        assert "css/wall.css" in head, name
        assert "SKYDEX_V" in head, name
        # the script changes the page's width, so it has to come after the tag that sets it
        assert head.index('name="viewport"') < head.index("js/wall.js"), name
    index = (ROOT / "templates" / "index.html").read_text()
    assert index.index("css/phone.css") < index.index("css/wall.css")       # the wall sheet has the last word


def test_the_wall_sheet_touches_nothing_outside_wall_mode():
    sheet = (ROOT / "static" / "css" / "wall.css").read_text()
    sheet = re.sub(r"/\*.*?\*/", "", sheet, flags=re.S)
    selectors = []
    for chunk in re.findall(r"([^{}]+)\{[^{}]*\}", sheet):
        for selector in chunk.split(","):
            selector = selector.strip()
            if selector and not selector.startswith("@"):
                selectors.append(selector)
    assert len(selectors) > 20
    # Only the note and the size row (which exist on a wall tablet alone) may be styled without the class.
    for selector in selectors:
        assert selector.startswith("html.wall") or selector.startswith("#wall-note") or selector.startswith(".wall-size"), selector


# ---- the page's part, on a made-up tablet ----------------------------------

def tablet(**want):
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "wall_harness.js"), json.dumps(want)],
                          capture_output=True, text=True, timeout=30)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


SCALED = ", user-scalable=no, viewport-fit=cover"
AS_IT_WAS = "width=device-width, initial-scale=1.0, user-scalable=no, viewport-fit=cover"


def test_opened_once_it_stays_on_and_the_address_is_tidied():
    first = tablet(search="?wall=1")
    assert first["on"] and first["classes"] == ["wall"]
    assert first["kept"] == {"omnidex_wall": "1"}
    assert first["calls"]["shown"] == "/"                       # ?wall=1 does not stay in the address
    later = tablet(kept={"omnidex_wall": "1"})
    assert later["on"] and later["classes"] == ["wall"]


def test_an_ordinary_screen_is_left_exactly_as_it_was():
    plain = tablet()
    assert not plain["on"] and plain["classes"] == [] and plain["meta"] == AS_IT_WAS
    assert plain["calls"]["timers"] == 0 and plain["calls"]["fetched"] == []


def test_it_can_be_switched_off_again():
    off = tablet(search="?wall=0", kept={"omnidex_wall": "1", "omnidex_wall_size": "large"})
    assert not off["on"] and off["classes"] == [] and off["meta"] == AS_IT_WAS
    assert "omnidex_wall" not in off["kept"]


def test_with_storage_switched_off_the_address_still_decides():
    asked = tablet(search="?wall=1", storageOff=True)
    assert asked["on"]
    assert not tablet(storageOff=True)["on"]


def test_the_page_is_laid_out_narrower_and_scaled_up_to_the_glass():
    assert tablet(search="?wall=1", screen=[1280, 800])["meta"] == "width=1024" + SCALED
    assert tablet(search="?wall=1", screen=[1440, 900])["meta"] == "width=1024" + SCALED
    assert tablet(search="?wall=1", screen=[800, 1280])["meta"] == "width=700" + SCALED      # upright
    assert tablet(search="?wall=1", screen=[900, 1440])["meta"] == "width=700" + SCALED


def test_it_only_ever_scales_up():
    # A phone that opened the wall address keeps its own width: nothing may get smaller.
    assert tablet(search="?wall=1", screen=[390, 844])["meta"] == AS_IT_WAS
    assert tablet(search="?wall=1", screen=[844, 390])["meta"] == AS_IT_WAS
    # "Small" on a tablet that is exactly that wide changes nothing; on a wider one it still scales up.
    assert tablet(search="?wall=1", screen=[1280, 800], steps=[["size", "small"]])["meta"] == AS_IT_WAS
    assert tablet(search="?wall=1", screen=[1440, 900], steps=[["size", "small"]])["meta"] == "width=1280" + SCALED


def test_the_size_is_chosen_on_the_tablet_and_remembered():
    big = tablet(search="?wall=1", steps=[["size", "large"]])
    assert big["meta"] == "width=900" + SCALED and big["size"] == "large"
    assert big["kept"]["omnidex_wall_size"] == "large"
    assert re.search(r'class="drawer-pill on"[^>]*>Large<', big["rows"])
    assert big["rows"].count('class="drawer-pill on"') == 1
    again = tablet(kept={"omnidex_wall": "1", "omnidex_wall_size": "large"})
    assert again["meta"] == "width=900" + SCALED
    # A size nobody offers is ignored, and a spoiled setting falls back to the middle one.
    assert tablet(search="?wall=1", steps=[["size", "enormous"]])["size"] == "medium"
    assert tablet(kept={"omnidex_wall": "1", "omnidex_wall_size": "enormous"})["meta"] == "width=1024" + SCALED


def test_nothing_leads_out_of_the_app():
    seen = tablet(search="?wall=1", steps=[
        ["click", "https://elsewhere.test/page"],        # another site: stopped
        ["click", "https://dex.test/dex/ABC123"],        # this app: allowed
        ["click", "https://dex.test:8443/"],             # same machine, another app's port: stopped
    ])
    assert seen["calls"]["prevented"] == 2
    assert seen["opened"] is None                         # window.open does nothing


def test_after_a_restart_it_loads_the_new_page_once_nobody_is_touching_it():
    busy = tablet(kept={"omnidex_wall": "1"}, pageV="A", serverV="B", steps=[["ping"], ["tick"]])
    assert busy["state"]["stale"] and busy["calls"]["replaced"] is None        # someone touched it just now
    idle = tablet(kept={"omnidex_wall": "1"}, pageV="A", serverV="B", steps=[["ping"], ["idle", 60000], ["tick"]])
    assert idle["calls"]["replaced"] == "/"
    same = tablet(kept={"omnidex_wall": "1"}, pageV="A", serverV="A", steps=[["ping"], ["idle", 60000], ["tick"]])
    assert not same["state"]["stale"] and same["calls"]["replaced"] is None


def test_it_never_leaves_for_a_page_the_server_cannot_serve():
    down = tablet(kept={"omnidex_wall": "1"}, pathname="/admin", serverDown=True,
                  steps=[["ping"], ["ping"], ["idle", 6 * 60000], ["tick"]])
    assert down["state"]["misses"] == 2
    assert down["calls"]["replaced"] is None                # still on the page it had
    up = tablet(kept={"omnidex_wall": "1"}, pathname="/admin", steps=[["idle", 6 * 60000], ["tick"]])
    assert up["calls"]["replaced"] == "/"                   # an idle settings page goes back to the main screen
