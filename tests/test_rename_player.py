"""scripts/rename_player.py: a player's name is changed everywhere it is kept, or nowhere.
The players are made up."""
import importlib.util
import os
import sqlite3
import sys
from pathlib import Path

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from database import Database  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("rename_player", ROOT / "scripts" / "rename_player.py")
rename_player = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rename_player)


@pytest.fixture
def played(tmp_path):
    path = str(tmp_path / "dex.db")
    db = Database(path)
    db.set_age("Little One", 5)                               # their cards
    db.set_age("Kid 2", 8)
    db.log_game_score("Little One", "trace", 80.0)
    db.log_game_score("Kid 2", "trace", 60.0)
    db.mark_skills("Little One", "trace", [("B", True), ("3", False)])
    return path


def rows(path, name):
    db = sqlite3.connect(path)
    try:
        return {t: db.execute(f'SELECT count(*) FROM "{t}" WHERE "{c}" = ?', (name,)).fetchone()[0] for t, c in rename_player.PLACES}
    finally:
        db.close()


def test_every_table_that_names_a_player_is_in_the_list(played):
    db = sqlite3.connect(played)
    with_names = set()
    for (table,) in db.execute("SELECT name FROM sqlite_master WHERE type = 'table'"):
        for row in db.execute(f'PRAGMA table_info("{table}")'):
            if row[1] == "name" and db.execute(f'SELECT count(*) FROM "{table}" WHERE name IN (?, ?)', ("Little One", "Kid 2")).fetchone()[0]:
                with_names.add(table)
    db.close()
    assert with_names <= {t for t, _ in rename_player.PLACES} and {"profiles", "kid_scores", "game_plays", "skill_marks"} <= with_names


def test_without_apply_nothing_is_changed_and_it_says_what_would_be(played):
    before = rows(played, "Little One")
    said = rename_player.rename(played, "Little One", "Bigger One")
    assert said == before and before["profiles"] == 1 and before["kid_scores"] == 1 and before["skill_marks"] == 2
    assert rows(played, "Little One") == before and sum(rows(played, "Bigger One").values()) == 0
    assert not list(Path(played).parent.glob("*.before-rename-*"))


def test_applied_everything_moves_to_the_new_name_and_a_copy_is_kept(played):
    before = rows(played, "Little One")
    said = rename_player.rename(played, "Little One", "Bigger One", apply=True)
    assert rows(played, "Bigger One") == before and sum(rows(played, "Little One").values()) == 0
    assert rows(played, "Kid 2")["kid_scores"] == 1                         # nobody else is touched
    copy = Path(said["copy kept at"])
    assert copy.exists() and rows(str(copy), "Little One") == before        # the copy is the database as it was
    card = Database(played).get_profiles(["Bigger One"])[0]
    assert card["age"] == 5 and card["best"]["trace"] == 80.0               # the card came along


def test_a_name_that_is_taken_or_was_never_there_changes_nothing(played):
    before = rows(played, "Little One")
    for old, new in (("Little One", "Kid 2"), ("Nobody", "Somebody"), ("Little One", "Little One"), ("Little One", " ")):
        with pytest.raises(ValueError):
            rename_player.rename(played, old, new, apply=True)
    assert rows(played, "Little One") == before and rows(played, "Kid 2")["kid_scores"] == 1
