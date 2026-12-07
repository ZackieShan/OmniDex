"""OmniDex on a tablet on the wall: the address that switches it on, the question the tablet
keeps asking the server, what a screen tells the server about itself, and what the page's own
script does on a made-up screen."""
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


def test_the_page_splitter_is_loaded_last_and_only_works_on_the_wall():
    index = (ROOT / "templates" / "index.html").read_text()
    scripts = re.findall(r"js/([a-z]+)\.js", index[index.index("</head>"):])
    assert scripts[-1] == "pages"                                   # after every script whose views it lays out
    script = (ROOT / "static" / "js" / "pages.js").read_text()
    code = script[script.index("(function () {"):]
    first = [line.strip() for line in code.splitlines() if line.strip() and not line.strip().startswith("//")][2]
    assert first == "if (!window.Wall || !window.Wall.on) return;"   # the first thing it does is leave other screens alone
    if NODE:
        done = subprocess.run([NODE, "--check", str(ROOT / "static" / "js" / "pages.js")], capture_output=True, text=True)
        assert done.returncode == 0, done.stderr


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


# ---- what a screen says about itself -----------------------------------------

class Sent:
    """A request as the route sees it: some headers and a body."""

    def __init__(self, body, length=None):
        self.raw = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.headers = {"content-length": str(len(self.raw) if length is None else length)}

    async def body(self):
        return self.raw


def said(**more):
    report = {"id": "abc12345", "wall": True, "size": 1024, "want": 1024, "sw": 1280, "sh": 800, "dpr": 1.5,
              "iw": 1024, "ih": 640, "meta": "width=1024, user-scalable=no, viewport-fit=cover",
              "ua": "MadeUpBrowser/1.0 (a test tablet)", "path": "/", "orient": "landscape-primary"}
    report.update(more)
    return report


def test_a_screen_report_is_kept_in_memory_and_listed_newest_first(monkeypatch):
    monkeypatch.setattr(api, "_SCREENS", {})
    assert asyncio.run(api.wall_hello(Sent(said()))) == {"ok": True}
    assert asyncio.run(api.wall_hello(Sent(said(id="zzz99999", wall=False, iw=390)))) == {"ok": True}
    assert asyncio.run(api.wall_hello(Sent(said(iw=900, size=900)))) == {"ok": True}      # the first screen again
    listed = asyncio.run(api.wall_screens())["screens"]
    assert [row["id"] for row in listed] == ["abc12345", "zzz99999"]                        # one row a screen, newest first
    assert listed[0]["iw"] == 900 and listed[0]["size"] == 900 and listed[0]["wall"] is True
    assert listed[0]["ua"] == "MadeUpBrowser/1.0 (a test tablet)"
    assert 0 <= listed[0]["ago"] < 5 and "at" in listed[0]


def test_a_screen_says_which_english_voices_it_has(monkeypatch):
    monkeypatch.setattr(api, "_SCREENS", {})
    voices = "English United States|en-US;English United Kingdom|en-GB;" + "A Made-Up Voice|en-AU;" * 20
    assert asyncio.run(api.wall_hello(Sent(said(voices=voices)))) == {"ok": True}
    row = asyncio.run(api.wall_screens())["screens"][0]
    assert row["voices"].startswith("English United States|en-US;English United Kingdom|en-GB;") and len(row["voices"]) == 300


def test_only_what_a_report_may_hold_is_kept(monkeypatch):
    monkeypatch.setattr(api, "_SCREENS", {})
    odd = said(sw="1280", sh=float("nan"), dpr=True, iw=10 ** 9, wall="yes", ua="x" * 900 + "\n\x00tail",
               secret="keep me out", nested={"a": 1})
    assert asyncio.run(api.wall_hello(Sent(json.dumps(odd).encode()))) == {"ok": True}
    row = asyncio.run(api.wall_screens())["screens"][0]
    assert "secret" not in row and "nested" not in row
    assert "sw" not in row and "sh" not in row and "dpr" not in row and "iw" not in row     # not plain, sane numbers
    assert "wall" not in row                                                              # not a yes/no
    assert len(row["ua"]) == 300 and "\n" not in row["ua"]


def test_reports_that_are_not_reports_are_refused(monkeypatch):
    monkeypatch.setattr(api, "_SCREENS", {})
    refused = {"ok": False}
    assert asyncio.run(api.wall_hello(Sent(b"not json"))) == refused
    assert asyncio.run(api.wall_hello(Sent([1, 2, 3]))) == refused
    assert asyncio.run(api.wall_hello(Sent(said(id="../etc")))) == refused
    assert asyncio.run(api.wall_hello(Sent(said(id="ABC12345")))) == refused
    assert asyncio.run(api.wall_hello(Sent(said(id=12345678)))) == refused
    assert asyncio.run(api.wall_hello(Sent(said(ua="y" * 5000)))) == refused               # too long to be one
    assert asyncio.run(api.wall_hello(Sent(said(), length=10 ** 7))) == refused            # says it is huge: not read
    assert asyncio.run(api.wall_screens())["screens"] == []


def test_only_the_newest_screens_are_kept(monkeypatch):
    monkeypatch.setattr(api, "_SCREENS", {})
    for n in range(api._SCREENS_KEPT + 6):
        assert asyncio.run(api.wall_hello(Sent(said(id="screen%02d" % n)))) == {"ok": True}
    listed = asyncio.run(api.wall_screens())["screens"]
    assert len(listed) == api._SCREENS_KEPT
    assert listed[0]["id"] == "screen%02d" % (api._SCREENS_KEPT + 5) and listed[-1]["id"] == "screen06"


# ---- the page's part, on a made-up screen ------------------------------------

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
    assert first["on"] and first["classes"] == ["wall", "wall-kiosk", "wall-wide"]
    assert first["kept"]["omnidex_wall"] == "1"
    assert first["calls"]["shown"] == "/"                       # ?wall=1 does not stay in the address
    later = tablet(kept={"omnidex_wall": "1"})
    assert later["on"] and later["classes"] == ["wall", "wall-kiosk", "wall-wide"]


def test_an_ordinary_screen_is_left_exactly_as_it_was():
    plain = tablet(steps=[["later"]])
    assert not plain["on"] and plain["classes"] == [] and plain["meta"] == AS_IT_WAS
    assert plain["calls"]["intervals"] == 0                      # nothing keeps running
    assert plain["calls"]["fetched"] == ["/api/wall/hello"]      # it says once what it is drawing on, and no more
    assert plain["asked_later"] == [4000]


def test_it_can_be_switched_off_again():
    off = tablet(search="?wall=0", kept={"omnidex_wall": "1", "omnidex_wall_size": "900"})
    assert not off["on"] and off["classes"] == [] and off["meta"] == AS_IT_WAS
    assert "omnidex_wall" not in off["kept"]


def test_with_storage_switched_off_the_address_still_decides():
    asked = tablet(search="?wall=1", storageOff=True)
    assert asked["on"]
    assert not tablet(storageOff=True)["on"]


def test_the_page_is_laid_out_at_the_kiosk_width_and_scaled_to_the_glass():
    assert tablet(search="?wall=1", screen=[1280, 800])["meta"] == "width=1024" + SCALED
    assert tablet(search="?wall=1", screen=[1440, 900])["meta"] == "width=1024" + SCALED
    assert tablet(search="?wall=1", screen=[800, 1280])["meta"] == "width=700" + SCALED      # upright
    assert tablet(search="?wall=1", screen=[900, 1440])["meta"] == "width=700" + SCALED


def test_a_tablet_gets_the_chosen_width_whatever_its_own_pixel_count():
    # Two 13-inch tablets, one counting 960 pixels across and one 1500: the same step must come
    # out the same size on the glass, so both are laid out 1024 wide.
    assert tablet(search="?wall=1", screen=[960, 600])["meta"] == "width=1024" + SCALED
    assert tablet(search="?wall=1", screen=[1500, 940])["meta"] == "width=1024" + SCALED
    # ... and every step does something on both
    assert tablet(search="?wall=1", screen=[960, 600], steps=[["step", -1]])["meta"] == "width=1152" + SCALED
    assert tablet(search="?wall=1", screen=[960, 600], steps=[["step", 1]])["meta"] == "width=960" + SCALED


def test_a_browser_that_ignores_the_width_setting_is_zoomed_instead():
    # Chrome on a big tablet lays every page out at the window's own width, whatever the page
    # asks for. The same picture is then reached by zoom: 1098 pixels of window, 1024 of layout.
    deaf = tablet(search="?wall=1", screen=[1098, 686], ignoresWidth=True, steps=[["ready"]])
    assert deaf["zoom"] == "1.0723" and deaf["zoomVar"] == "1.0723"
    assert deaf["classes"] == ["wall", "wall-kiosk", "wall-wide", "wall-zoom"]
    assert deaf["state"]["laidOut"] == 1024
    assert deaf["kept"]["omnidex_wall_fit"] == "zoom"
    # every step of the size now does something there too, and the layout is told how wide it is
    bigger = tablet(search="?wall=1", screen=[1098, 686], ignoresWidth=True, steps=[["ready"], ["step", 1], ["step", 1], ["later"]])
    assert bigger["size"] == 900 and bigger["zoom"] == "1.22" and bigger["state"]["laidOut"] == 900
    biggest = tablet(search="?wall=1", screen=[1098, 686], ignoresWidth=True, steps=[["ready"]] + [["step", 1]] * 9 + [["later"]])
    assert biggest["size"] == 780 and biggest["state"]["laidOut"] == 780
    assert biggest["classes"] == ["wall", "wall-kiosk", "wall-narrow", "wall-wide", "wall-zoom"]   # the header's narrow fitting
    smaller = tablet(search="?wall=1", screen=[1098, 686], ignoresWidth=True, steps=[["ready"], ["step", -1], ["step", -1], ["later"]])
    assert smaller["size"] == 1280 and smaller["zoom"] == "0.8578" and smaller["state"]["laidOut"] == 1280
    assert smaller["classes"] == ["wall", "wall-wide", "wall-zoom"]                         # wider than the kiosk: its frame keeps its border


def test_the_way_that_worked_is_remembered_for_the_first_frame():
    # Next time the zoom is on before the page is read (no jump), and it is checked again afterwards.
    before = tablet(kept={"omnidex_wall": "1", "omnidex_wall_fit": "zoom"}, screen=[1098, 686], ignoresWidth=True)
    assert before["zoom"] == "1.0723" and "wall-zoom" in before["classes"]
    # A browser that honours the setting after all (the app was moved to another browser, say) drops the zoom.
    changed = tablet(kept={"omnidex_wall": "1", "omnidex_wall_fit": "zoom"}, screen=[1280, 800], steps=[["ready"]])
    assert changed["zoom"] == "" and changed["classes"] == ["wall", "wall-kiosk", "wall-wide"]
    assert "omnidex_wall_fit" not in changed["kept"] and changed["state"]["laidOut"] == 1024


def test_a_browser_that_honours_the_setting_is_never_zoomed():
    for screen in ([1280, 800], [960, 600], [1500, 940], [800, 1280]):
        fine = tablet(search="?wall=1", screen=screen, steps=[["ready"], ["step", 1], ["later"], ["resize"]])
        assert fine["zoom"] == "" and "wall-zoom" not in fine["classes"], screen
        assert "omnidex_wall_fit" not in fine["kept"], screen


def test_the_layout_is_told_how_wide_it_is():
    assert tablet(search="?wall=1", screen=[1280, 800], steps=[["ready"]])["classes"] == ["wall", "wall-kiosk", "wall-wide"]
    roomy = tablet(search="?wall=1", screen=[1280, 800], steps=[["ready"], ["step", -1], ["later"]])       # 1152 across
    assert roomy["classes"] == ["wall", "wall-wide"]
    upright = tablet(search="?wall=1", screen=[800, 1280], steps=[["ready"]])                # 700 across
    assert upright["classes"] == ["wall", "wall-kiosk", "wall-narrow", "wall-tight", "wall-wide"]
    phone_layout = tablet(search="?wall=1", screen=[800, 1280], steps=[["ready"], ["step", 1], ["step", 1], ["later"]])   # 615 across
    assert phone_layout["classes"] == ["wall"]                                                # the phone sheet takes over
    # A zoomed page never gets the phone layout, so there the tablet layout carries on below 640
    # (with the header fitted further) and stops getting narrower at 560.
    step_up = tablet(search="?wall=1", screen=[686, 1098], ignoresWidth=True, steps=[["ready"], ["step", 1], ["step", 1], ["later"]])
    assert step_up["state"]["laidOut"] == 615 and step_up["zoom"] == "1.1154"
    assert step_up["classes"] == ["wall", "wall-kiosk", "wall-narrow", "wall-slim", "wall-tight", "wall-wide", "wall-zoom"]
    zoomed = tablet(search="?wall=1", screen=[686, 1098], ignoresWidth=True, steps=[["ready"]] + [["step", 1]] * 9 + [["later"]])
    assert zoomed["state"]["laidOut"] == 560 and "wall-wide" in zoomed["classes"] and "wall-slim" in zoomed["classes"]
    # upright at 100% that tablet is within a hair of the wanted 700 across: left as it is, no zoom
    as_is = tablet(search="?wall=1", screen=[686, 1098], ignoresWidth=True, steps=[["ready"]])
    assert as_is["zoom"] == "" and as_is["state"]["laidOut"] == 686
    assert as_is["classes"] == ["wall", "wall-kiosk", "wall-narrow", "wall-tight", "wall-wide"]
    phone = tablet(search="?wall=1", screen=[390, 844], steps=[["ready"]])
    assert phone["classes"] == ["wall"] and phone["zoom"] == ""                               # a phone is never zoomed


def test_which_way_up_is_decided_by_the_majority():
    # A browser that always claims to be on its side (desktop ones do), in an upright window:
    # the screen's shape and the window's shape outvote it.
    liar = tablet(search="?wall=1", screen=[800, 1280], claims="landscape-primary", steps=[["ready"]])
    assert liar["meta"] == "width=700" + SCALED
    # A browser that never swaps the screen's width and height (some do not), turned on its side:
    # what it claims and the window's shape outvote the screen's numbers.
    fixed = tablet(search="?wall=1", screen=[820, 1180], window=[1180, 820], claims="landscape-primary", steps=[["ready"]])
    assert fixed["meta"] == "width=1024" + SCALED
    # ... and upright again
    upright = tablet(search="?wall=1", screen=[820, 1180], window=[820, 1180], claims="portrait-primary", steps=[["ready"]])
    assert upright["meta"] == "width=700" + SCALED


def test_a_phone_is_only_ever_scaled_up():
    # A phone that opened the wall address keeps its own width: nothing may get smaller.
    assert tablet(search="?wall=1", screen=[390, 844])["meta"] == AS_IT_WAS
    assert tablet(search="?wall=1", screen=[844, 390])["meta"] == AS_IT_WAS


def test_the_size_is_stepped_on_the_tablet_and_remembered():
    big = tablet(search="?wall=1", steps=[["step", 1], ["step", 1]])
    assert big["meta"] == "width=900" + SCALED and big["size"] == 900
    assert big["kept"]["omnidex_wall_size"] == "900"
    assert ">114%<" in big["rows"] and big["rows"].count("wall-step") == 2
    again = tablet(kept={"omnidex_wall": "1", "omnidex_wall_size": "900"})
    assert again["meta"] == "width=900" + SCALED
    # the ends of the scale: the button that would go further is switched off, and pressing on stays put
    most = tablet(search="?wall=1", steps=[["step", 1]] * 12)
    assert most["size"] == 780 and re.search(r'aria-label="Bigger" disabled', most["rows"])
    assert not re.search(r'aria-label="Smaller" disabled', most["rows"])
    least = tablet(search="?wall=1", steps=[["step", -1]] * 12)
    assert least["size"] == 1440 and re.search(r'aria-label="Smaller" disabled', least["rows"])
    # a width nobody offers is ignored, and a spoiled setting falls back to the kiosk width
    assert tablet(search="?wall=1", steps=[["size", 5000]])["size"] == 1024
    assert tablet(kept={"omnidex_wall": "1", "omnidex_wall_size": "enormous"})["meta"] == "width=1024" + SCALED


def test_the_three_names_the_first_version_kept_still_mean_their_widths():
    assert tablet(kept={"omnidex_wall": "1", "omnidex_wall_size": "small"})["meta"] == "width=1280" + SCALED
    assert tablet(kept={"omnidex_wall": "1", "omnidex_wall_size": "medium"})["meta"] == "width=1024" + SCALED
    assert tablet(kept={"omnidex_wall": "1", "omnidex_wall_size": "large"})["meta"] == "width=900" + SCALED


def test_a_wall_tablet_tells_the_server_what_it_is_drawing_on():
    seen = tablet(search="?wall=1", screen=[1280, 800], steps=[["step", 1], ["later"]])
    hellos = seen["calls"]["hellos"]
    assert hellos, "no report was sent"
    last = hellos[-1]
    assert last["wall"] is True and last["size"] == 960 and last["want"] == 960
    assert last["sw"] == 1280 and last["sh"] == 800 and last["dpr"] == 1.5
    assert last["meta"] == "width=960" + SCALED and last["path"] == "/"
    assert last["zoom"] == 1 and last["ew"] == 960 and last["full"] is False
    assert re.fullmatch(r"[a-z0-9]{8}", last["id"]) and seen["kept"]["omnidex_screen_id"] == last["id"]
    assert set(last) <= set(("id",) + api._SCREEN_NUMBERS + api._SCREEN_FLAGS + api._SCREEN_WORDS)   # nothing the server would not keep
    again = tablet(kept={"omnidex_wall": "1", "omnidex_screen_id": "abc12345"}, steps=[["later"]])
    assert again["calls"]["hellos"][-1]["id"] == "abc12345"                                         # the same screen next time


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


def test_it_does_not_load_afresh_while_music_is_playing():
    playing = tablet(kept={"omnidex_wall": "1"}, pageV="A", serverV="B", playing=True, steps=[["ping"], ["idle", 60000], ["tick"]])
    assert playing["state"]["stale"] and playing["calls"]["replaced"] is None      # the new page waits for the music to end
    stopped = tablet(kept={"omnidex_wall": "1"}, pageV="A", serverV="B", playing=False, steps=[["ping"], ["idle", 60000], ["tick"]])
    assert stopped["calls"]["replaced"] == "/"


def test_it_never_leaves_for_a_page_the_server_cannot_serve():
    down = tablet(kept={"omnidex_wall": "1"}, pathname="/admin", serverDown=True,
                  steps=[["ping"], ["ping"], ["idle", 6 * 60000], ["tick"]])
    assert down["state"]["misses"] == 2
    assert down["calls"]["replaced"] is None                # still on the page it had
    up = tablet(kept={"omnidex_wall": "1"}, pathname="/admin", steps=[["idle", 6 * 60000], ["tick"]])
    assert up["calls"]["replaced"] == "/"                   # an idle settings page goes back to the main screen


HOMES = {"atmo": "atmo-forecast", "land": "land-road", "ether": "ether-tuner"}
LEFT_ALONE = [["idle", 6 * 60000], ["tick"]]


def test_left_alone_it_returns_to_the_view_its_world_opens_on():
    # AtmoDex opens on the forecast, so that is where a screen left on another AtmoDex view goes back to.
    sky = tablet(kept={"omnidex_wall": "1"}, sky={"mode": "atmo", "currentView": "atmo"}, homes=HOMES, steps=LEFT_ALONE)
    assert sky["calls"]["views"] == ["atmo-forecast"]
    planes = tablet(kept={"omnidex_wall": "1"}, sky={"mode": "air", "currentView": "dex"}, homes=HOMES, steps=LEFT_ALONE)
    assert planes["calls"]["views"] == ["contacts"]
    trains = tablet(kept={"omnidex_wall": "1"}, sky={"mode": "land", "currentView": "land"}, homes=HOMES, steps=LEFT_ALONE)
    assert trains["calls"]["views"] == ["land-road"]
    # already there: nothing is touched; and one tidy-up for each time it is left, not one every tick
    there = tablet(kept={"omnidex_wall": "1"}, sky={"mode": "atmo", "currentView": "atmo-forecast"}, homes=HOMES,
                   steps=LEFT_ALONE + [["tick"], ["tick"]])
    assert there["calls"]["views"] == []
    once = tablet(kept={"omnidex_wall": "1"}, sky={"mode": "sea", "currentView": "stats"}, homes=HOMES,
                  steps=LEFT_ALONE + [["tick"], ["tick"]])
    assert once["calls"]["views"] == ["contacts"]
    # someone is using it: left where it is
    used = tablet(kept={"omnidex_wall": "1"}, sky={"mode": "atmo", "currentView": "atmo-guide"}, homes=HOMES,
                  steps=[["idle", 60000], ["tick"]])
    assert used["calls"]["views"] == []


def test_left_on_the_weather_map_it_goes_back_to_the_forecast():
    on_map = tablet(kept={"omnidex_wall": "1"}, sky={"mode": "atmo", "currentView": "atmo-forecast"}, homes=HOMES,
                    elements={"view-atmo-forecast": ["view", "active", "station-on"]}, steps=LEFT_ALONE)
    assert on_map["calls"]["views"] == ["atmo-forecast"]        # showing the view again puts the ten-day pane back
    on_days = tablet(kept={"omnidex_wall": "1"}, sky={"mode": "atmo", "currentView": "atmo-forecast"}, homes=HOMES,
                     elements={"view-atmo-forecast": ["view", "active"]}, steps=LEFT_ALONE)
    assert on_days["calls"]["views"] == []


# ---- a page that names its own tabs, and the bar that says what is playing ----

def test_world_radio_names_its_own_pages_and_turns_to_the_stations():
    radio = (ROOT / "static" / "js" / "etherdex.js").read_text()
    for mark in ('id="radiomap" data-wall-pin', 'id="radio-now" data-wall-pin', 'data-wall-page="Places"',
                 'data-wall-page="Countries"', 'id="radio-stations" data-wall-page="Stations"',
                 'id="radio-fact" data-wall-page="Story"', 'id="radio-shelf" data-wall-page="Saved"'):
        assert radio.count(mark) == 1, mark
    assert "WallPages.show('view-ether-tuner', 'Stations')" in radio      # picking a country shows its stations
    pages = (ROOT / "static" / "js" / "pages.js").read_text()
    for part in ("function layNamed", "data-wall-alone", "show: show", "SMALLEST_MAP"):
        assert part in pages, part


def test_what_is_playing_has_a_bar_of_its_own_on_the_wall():
    index = (ROOT / "templates" / "index.html").read_text()
    assert index.count('id="now-bar" hidden') == 1 and index.index('id="now-bar"') < index.index('id="fact-ticker"')
    for part in ('id="nb-title"', 'id="nb-vol"', 'id="nb-stop" onclick="stopAllAudio()"'):
        assert part in index, part
    sheet = (ROOT / "static" / "css" / "wall.css").read_text()
    assert "html.wall #vol-wrap { display: none !important; }" in sheet      # the header keeps its room
    assert "html.wall #global-stop { display: none !important; }" in sheet
    assert "html.wall #now-bar:not([hidden]) + #fact-ticker { display: none; }" in sheet
    # outside wall mode the bar is never shown: the header has the room there
    assert "#now-bar { display: none; }" in (ROOT / "static" / "css" / "pokedex.css").read_text()
    controls = (ROOT / "static" / "js" / "controls.js").read_text()
    assert "window.SkyDexPlayers" in controls and "getElementById('now-bar')" in controls
