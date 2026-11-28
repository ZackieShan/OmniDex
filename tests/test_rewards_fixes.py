"""Reward bookkeeping that used to go wrong: plays that stopped counting, trophies that re-locked,
credits claimed twice."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from achievements import ACHIEVEMENTS, compute_achievements  # noqa: E402
from database import Database  # noqa: E402


def test_every_game_played_counts_toward_the_challenges(tmp_path):
    db = Database(str(tmp_path / "skydex.db"))
    for score in (40, 90, 60, 20, 80, 10):                    # six games; only the best three scores are kept…
        db.log_game_score("Kid 1", "flags", score)
    stats = db.get_challenge_stats()
    assert stats["games_today"] == 6 and stats["games_week"] == 6        # …but all six were played
    assert db.log_game_score("Kid 1", "flags", 95) is True and db.log_game_score("Kid 1", "flags", 50) is False


def test_an_earned_achievement_stays_earned():
    aid, _title, _desc, key, threshold, _icon, _domain = ACHIEVEMENTS[0]
    now = {a["id"]: a for a in compute_achievements({key: threshold})}
    assert now[aid]["unlocked"] is True
    later = {a["id"]: a for a in compute_achievements({key: 0}, earned={aid: 1.0})}      # the counter fell (old records tidied away)
    assert later[aid]["unlocked"] is True and later[aid]["progress"] == threshold
    assert {a["id"]: a for a in compute_achievements({key: 0})}[aid]["unlocked"] is False     # never earned: still locked


def test_one_spotter_credit_per_catch(tmp_path):
    db = Database(str(tmp_path / "skydex.db"))
    assert db.log_spotter("Kid 1", "air", "N106TW") is True
    assert db.log_spotter("Kid 2", "air", "N106TW") is False             # somebody already called that one
    assert db.log_spotter("Kid 2", "air", "N205EX") is True
    assert db.log_spotter("Kid 2", "air", "N106TW", once_within_seconds=0) is True      # another day, another catch
    assert db.get_challenge_stats()["spotter_today"] == 3
