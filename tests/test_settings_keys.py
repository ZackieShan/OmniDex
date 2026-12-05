"""A key kept in the settings is saved and used, and never sent back to a page. The key here is made up."""
import json
import os
import stat
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import settings as settings_module  # noqa: E402
from settings import SPEC, Settings, is_secret  # noqa: E402

MADE_UP = "made-up-key-0000"


def test_a_saved_key_is_used_by_the_server_and_shown_to_no_page(tmp_path):
    kept = Settings(tmp_path / "settings.json")
    assert is_secret("tomtom_key") and not is_secret("night_dim_enabled")
    said = kept.set_many({"tomtom_key": "  " + MADE_UP + " \n", "night_dim_enabled": False})
    assert said["errors"] == {} and said["applied"] == {"tomtom_key": True, "night_dim_enabled": False}
    assert kept.get("tomtom_key") == MADE_UP                      # the server has it, without the stray spaces
    page = kept.client_values()
    assert page["tomtom_key"] is True and page["night_dim_enabled"] is False
    admin = kept.as_admin_payload()
    item = {s["key"]: s for s in admin["spec"]}["tomtom_key"]
    assert item["value"] == "" and item["set"] is True and item["secret"] is True and admin["values"]["tomtom_key"] == ""
    for sent in (page, admin, said):
        assert MADE_UP not in json.dumps(sent)


def test_no_key_saved_says_so_and_removing_one_works(tmp_path):
    kept = Settings(tmp_path / "settings.json")
    assert kept.client_values()["tomtom_key"] is False
    assert {s["key"]: s for s in kept.as_admin_payload()["spec"]}["tomtom_key"]["set"] is False
    kept.set_many({"tomtom_key": MADE_UP})
    assert kept.set_many({"tomtom_key": ""})["applied"] == {"tomtom_key": False}
    assert kept.get("tomtom_key") == "" and kept.client_values()["tomtom_key"] is False


def test_the_file_that_may_hold_a_key_is_its_owners_alone(tmp_path):
    path = tmp_path / "settings.json"
    kept = Settings(path)
    kept.set_many({"tomtom_key": MADE_UP})
    assert stat.S_IMODE(path.stat().st_mode) == 0o600
    assert Settings(path).get("tomtom_key") == MADE_UP            # and it is read back on the next start


def test_every_secret_setting_is_text_and_never_needs_a_restart():
    secrets = [key for key in SPEC if is_secret(key)]
    assert "tomtom_key" in secrets
    for key in secrets:
        assert SPEC[key]["type"] == "str" and SPEC[key]["default"] == "", key
    assert settings_module.SETTINGS_PATH.name == "settings.json"
