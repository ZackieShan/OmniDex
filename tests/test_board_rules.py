"""Checkers and reversi: the rules, and how the tablet plays them.

Both are plain logic with no page in it (static/js/checkers.js, static/js/reversi.js), so they
are run outside a browser: tests/rules_harness.js sets up boards, counts the positions that can
be reached from the start, and plays whole games between the tablet's levels, twenty a pairing,
with numbers that are the same on every run. That takes a quarter of a minute, once.
"""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")


@pytest.fixture(scope="module")
def rules():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, str(ROOT / "tests" / "rules_harness.js")], capture_output=True, text=True, timeout=600)
    assert done.returncode == 0, done.stderr[-800:]
    found = json.loads(done.stdout)
    assert found["errors"] == [], found["errors"][:6]
    return found


# ---- checkers --------------------------------------------------------------------------------

def test_checkers_starts_with_twelve_men_each_on_the_dark_squares(rules):
    start = rules["checkers"]["start"]
    assert start["keys"] == ["board", "quiet", "turn"] and start["turn"] == 0 and start["quietCount"] == 0
    assert start["count"] == [12, 12]
    row = lambda piece, odd: [piece if (col % 2 == 1) == odd else 0 for col in range(8)]
    assert start["top"] == row(-1, True) + row(-1, False) + row(-1, True)          # player 1, at the top
    assert start["middle"] == [0] * 16
    assert start["bottom"] == row(1, False) + row(1, True) + row(1, False)         # player 0, at the bottom, moves up
    assert start["moves"] == ["40>33", "42>33", "42>35", "44>35", "44>37", "46>37", "46>39"]


def test_checkers_reaches_as_many_positions_as_the_game_is_known_to(rules):
    assert rules["checkers"]["reach"] == [7, 49, 302, 1469, 7361, 36768]


def test_a_state_is_plain_and_play_leaves_it_alone(rules):
    for game in ("checkers", "reversi"):
        found = rules[game]["rules"]
        assert found["untouched"] is True and found["json"] is True, game
    # what the rules do not allow is thrown back: a straight step, the other side's piece, a jump over nothing, half a move, nothing
    assert rules["checkers"]["rules"]["refused"] == [True] * 6
    # reversi: an empty square that turns nothing, a square that is taken, a pass when there is a move, nothing. (The flips that
    # come with a move are not believed: they are worked out again, so a right square with wrong flips is played rightly.)
    assert rules["reversi"]["rules"]["refused"] == [True, True, True, False, True, True]


def test_a_capture_must_be_made_and_a_chain_of_jumps_is_one_move(rules):
    found = rules["checkers"]["rules"]
    assert found["must"] == ["35>21 x28"]                                # the man with a quiet step elsewhere may not take it
    assert found["chain"] == ["49>35>17 x42,26", "49>35>21 x42,28"]      # two jumps, and two ways to go on: two moves
    assert found["down"] == ["35>53 x44"]                                # player 1's men go down the board
    # a king that jumps all the way round comes back to the square it left: either way round, four pieces
    assert found["ring"] == ["42>24>10>28>42 x33,17,19,35", "42>28>10>24>42 x35,19,17,33"]
    assert found["ringed"] == [2, [1, 1], -1]                            # it stands where it stood, four are gone, and the board asked about is as it was


def test_a_man_is_crowned_on_the_far_row_and_stops_there(rules):
    found = rules["checkers"]["rules"]
    assert found["crown"] == ["17>3 x10"]                                # from there a king could jump on: the move ends all the same
    assert found["crowned"] == [2, 0, -1, 1]                             # a king; the piece it took is gone; the other still stands; the turn has passed
    assert found["king"] == ["26>17", "26>19", "26>33", "26>35"]         # a king steps both ways
    assert found["kingBack"] == ["26>44 x35"] and found["manBack"] == ["26>17", "26>19"]      # and jumps backwards, which a man does not


def test_how_a_game_of_checkers_ends(rules):
    found = rules["checkers"]["rules"]
    assert found["stuck"] == [{"winner": 1, "why": "blocked"}, 0]
    assert found["noneLeft"] == [{"winner": 1, "why": "none left"}, {"winner": 0, "why": "none left"}, None]
    assert rules["checkers"]["quiet"] == 80
    assert found["quiet"] == [None, 80, {"winner": None, "why": "quiet"}, 0]          # eighty moves with no capture and no man moved: a draw
    assert found["counts"] == [0, 0, 51]                                 # a man moved and a capture start the count again; a king's step adds one


# ---- reversi ---------------------------------------------------------------------------------

def test_reversi_starts_with_two_discs_each_in_the_middle(rules):
    start = rules["reversi"]["start"]
    assert start["keys"] == ["board", "turn"] and start["turn"] == 0 and start["count"] == [2, 2]
    assert start["discs"] == [-1, 1, 1, -1]                              # squares 27, 28, 35, 36
    assert start["moves"] == [19, 26, 37, 44] and start["flips"] == [[27], [27], [36], [36]]


def test_reversi_reaches_as_many_positions_as_the_game_is_known_to(rules):
    assert rules["reversi"]["reach"] == [4, 12, 56, 244, 1396, 8200]


def test_a_player_who_cannot_move_passes_and_the_count_decides(rules):
    found = rules["reversi"]["rules"]
    assert found["pass"] == [["pass"], None, 0, True, True]              # nothing but the pass; the game goes on; the turn passes, the board stays; no other move is taken
    assert found["afterPass"] == [[2], [1], {"winner": 0, "why": "count"}, 0, [3, 0]]
    whole = found["whole"]
    assert whole["ended"] is True and whole["wrong"] == 0 and whole["why"] == "count"
    assert sum(whole["final"]) + whole["empty"] == 64
    lead = whole["final"][0] - whole["final"][1]
    assert whole["winner"] == (None if lead == 0 else (0 if lead > 0 else 1))


def test_discs_turn_in_all_eight_directions_but_not_across_a_gap_or_round_the_edge(rules):
    found = rules["reversi"]["rules"]
    assert found["eight"] == [18, 19, 20, 26, 28, 34, 35, 36]
    assert found["gap"] == [2]                                           # square 4 has a gap between it and its own disc
    assert found["edge"] == ["pass"]                                     # square 8 is not beside square 7: a row ends at the edge of the board


# ---- the tablet ------------------------------------------------------------------------------

@pytest.mark.parametrize("game", ["checkers", "reversi"])
def test_each_level_plays_better_than_the_one_below(rules, game):
    found = rules[game]
    levels = found["levels"]
    assert levels == sorted(set(levels)) and 3 < levels[0] and levels[-1] <= 14
    games = found["games"]
    top = games[f"{levels[-1]} v 3"]
    assert top["won"] >= 18, top                                         # the top level against the lowest, ten games moving first and ten second
    pairs = [(levels[0], levels[0] - 1)] + [(levels[k], levels[k - 1]) for k in range(1, len(levels))]
    for high, low in pairs:
        one = games[f"{high} v {low}"]
        assert one["won"] + one["lost"] + one["drawn"] == 20 and one["won"] > one["lost"], (high, low, one)
    for name, one in games.items():
        assert "long" not in one["ends"], (name, one)                    # every game came to an end of its own
        assert one["untidy"] == 0, (name, one)                           # and every move the tablet tried in its head was taken back
        assert one["different"] >= 10, (name, one)                       # twenty games are not one game played twenty times


@pytest.mark.parametrize("game", ["checkers", "reversi"])
def test_a_level_does_no_more_work_than_it_is_allowed(rules, game):
    found = rules[game]
    plans = dict(zip([3, 6, 8, 10, 12, 14], found["think"]["plans"]))
    assert plans[12] == plans[14] and plans[3]["stray"] > 0.5 > plans[6]["stray"] > plans[8]["stray"] >= plans[10]["stray"] == plans[12]["stray"] == 0
    assert plans[3]["depth"] <= plans[6]["depth"] < plans[8]["depth"] < plans[10]["depth"] < plans[12]["depth"]
    assert plans[6]["budget"] <= plans[8]["budget"] <= plans[10]["budget"] <= plans[12]["budget"]
    # the positions looked at in the games above: never more than the level's allowance (reversi may spend four times
    # that again when it plays the last squares out), which is what keeps a move quick on a slow screen
    spare = 5 if game == "reversi" else 1
    for level, most in found["most"].items():
        allowed = plans[min(k for k in plans if k >= int(level))]["budget"] if int(level) > 3 else plans[3]["budget"]
        assert most <= spare * allowed + 2, (level, most)
    looked = dict(zip(range(3, 15), found["think"]["looked"]))          # the positions looked at from the start, level by level, when it thinks
    assert looked[3] == looked[5] == looked[6] == looked[7] < looked[8] == looked[9] < looked[10] == looked[11] < looked[12] == looked[13] == looked[14]
    assert looked[12] <= plans[12]["budget"] + 1
    assert found["think"]["noMove"] is None                              # no move to make: none is made up
    # how long the slowest move of each level took here, in thousandths of a second (a loose bound: this box may be busy)
    assert max(found["slowest"].values()) < 1500, found["slowest"]
