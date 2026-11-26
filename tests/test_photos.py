"""Aircraft photos: addresses that moved, photos that are gone, and the small copies."""
import io
import urllib.error
from pathlib import Path

import pytest

import api


OLD = "https://airport-data.com/images/aircraft/001/709/001709151.jpg"
NEW = "https://image.airport-data.com/aircraft/001/709/001709151.jpg"


def test_a_moved_address_is_read_as_it_is_served_today():
    assert api._moved(OLD) == NEW
    assert api._moved(NEW) == NEW
    assert api._moved("https://cdn.jetphotos.com/full/5/1_2.jpg") == "https://cdn.jetphotos.com/full/5/1_2.jpg"
    assert api._moved(None) is None and api._moved("") == ""


def test_the_kept_sizes():
    assert api._thumb_width(0) == 0 and api._thumb_width(-5) == 0
    assert api._thumb_width(1) == 240 and api._thumb_width(240) == 240
    assert api._thumb_width(241) == 480 and api._thumb_width(960) == 960
    assert api._thumb_width(5000) == 960            # never a size nobody keeps


class _Planes:
    def __init__(self, url):
        self.row = {"hex": "ABC123", "registration": "N1", "photo_url": url}
        self.saved = {}

    def get_airframe(self, hex_code):
        return dict(self.row)

    def update_airframe(self, hex_code, **fields):
        self.saved.update(fields)


@pytest.fixture
def photos(tmp_path, monkeypatch):
    monkeypatch.setattr(api, "_photo_dir", Path(tmp_path))
    monkeypatch.setattr(api, "_photo_cache", {})
    monkeypatch.setattr(api, "_fetch_refused", {})
    return tmp_path


def test_a_photo_on_file_at_the_old_address_is_fetched_from_the_new_one(photos, monkeypatch):
    asked = []
    monkeypatch.setattr(api, "_db", _Planes(OLD))
    monkeypatch.setattr(api, "_fetch_image", lambda url: asked.append(url) or ("image/jpeg", b"\xff\xd8\xffphoto"))
    monkeypatch.setattr(api, "_resolve_aircraft_photo", lambda h, r: pytest.fail("no need to look it up again"))
    assert api._find_aircraft_photo("ABC123") == ("image/jpeg", b"\xff\xd8\xffphoto")
    assert asked == [NEW]
    assert (photos / "aircraft" / "ABC123").read_bytes() == b"\xff\xd8\xffphoto"      # kept: fetched once


def _gone(url):
    raise urllib.error.HTTPError(url, 404, "Not Found", None, None)


def test_a_photo_that_is_gone_is_looked_up_again_and_the_new_address_kept(photos, monkeypatch):
    planes = _Planes("https://old.example/gone.jpg")
    monkeypatch.setattr(api, "_db", planes)
    monkeypatch.setattr(api, "_fetch_image", lambda url: _gone(url) if "gone" in url else ("image/jpeg", b"\xff\xd8\xfffresh"))
    monkeypatch.setattr(api, "_resolve_aircraft_photo", lambda h, r: ("https://new.example/here.jpg", "A. Spotter"))
    assert api._find_aircraft_photo("ABC123") == ("image/jpeg", b"\xff\xd8\xfffresh")
    assert planes.saved == {"photo_url": "https://new.example/here.jpg", "photo_credit": "A. Spotter"}


def test_no_connection_is_not_a_reason_to_look_it_up_again(photos, monkeypatch):
    def offline(url):
        raise urllib.error.URLError("no route to host")
    planes = _Planes("https://old.example/fine.jpg")
    monkeypatch.setattr(api, "_db", planes)
    monkeypatch.setattr(api, "_fetch_image", offline)
    monkeypatch.setattr(api, "_resolve_aircraft_photo", lambda h, r: pytest.fail("offline: nothing to look up"))
    assert api._find_aircraft_photo("ABC123") is None
    assert planes.saved == {}


def _jpeg(width, height):
    Image = pytest.importorskip("PIL.Image")
    out = io.BytesIO()
    Image.new("RGB", (width, height), (40, 90, 160)).save(out, "JPEG", quality=92)
    return out.getvalue()


def test_a_small_copy_is_made_once_and_kept(photos):
    Image = pytest.importorskip("PIL.Image")
    full = ("image/jpeg", _jpeg(1600, 1000))
    kind, data = api._thumb("aircraft", "ABC123", 240, full)
    small = Image.open(io.BytesIO(data))
    assert kind == "image/jpeg" and small.width == 240 and small.height == 150      # same shape
    assert len(data) < len(full[1]) / 4
    kept = photos / "aircraft-w240" / "ABC123"
    assert kept.read_bytes() == data
    kept.write_bytes(b"\xff\xd8\xffkept")                                           # the second ask reads the kept one
    assert api._thumb("aircraft", "ABC123", 240, full) == ("image/jpeg", b"\xff\xd8\xffkept")


def test_a_photo_already_small_is_sent_as_it_is(photos):
    pytest.importorskip("PIL.Image")
    assert api._thumb("aircraft", "ABC123", 480, ("image/jpeg", _jpeg(400, 300))) is None
    assert api._thumb("aircraft", "ABC123", 480, ("image/jpeg", b"not a picture")) is None
    assert not (photos / "aircraft-w480").exists()


def test_the_photo_address_serves_the_small_copy_and_the_photo(photos, monkeypatch):
    pytest.importorskip("PIL.Image")
    big = _jpeg(1600, 1000)
    monkeypatch.setattr(api, "_db", _Planes("https://cdn.example/big.jpg"))
    monkeypatch.setattr(api, "_fetch_image", lambda url: ("image/jpeg", big))
    small = api.get_photo("abc123", w=200)
    assert small.status_code == 200 and small.media_type == "image/jpeg" and len(small.body) < len(big) / 4
    assert "ABC123" not in api._photo_cache                       # the big one was not kept in memory for it
    assert api.get_photo("abc123", w=200).body == small.body      # from disk the second time
    assert api.get_photo("abc123").body == big                    # the photo itself, unchanged
    monkeypatch.setattr(api, "_db", _Planes(None))
    monkeypatch.setattr(api, "_resolve_aircraft_photo", lambda h, r: (None, None))
    assert api.get_photo("FFFFFF", w=200).status_code == 404      # no photo: the page shows the type badge
