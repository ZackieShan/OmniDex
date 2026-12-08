"""vary.js: a line written once, with its choices in it, said a different way each time.

Every way a line can be said is counted and made; a choice may nest or be left out; a blank is filled in
afterwards; a hidden word (for captions) is left alone; and a player does not hear the same way twice
while there are ways left that they have not heard."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")

RUN = r"""
const V = require(process.argv[1]);
const out = {};
const t = '{Well|Oh|Goodness}, {look at that|would you look at {that|this}}{|, Agent {name}}! Which sign says ⟦forest|it⟧?';
out.count = V.count(t);
out.all = V.expand(t);
out.nested = V.expand('A {b|{c|d} e}{|!}');
out.blank = V.fill('Hello {name}, {missing} and {name}.', { name: 'Wobble' });
out.hidden = V.expand('Spell ⟦rocket|it⟧, {please|now}.');
out.parsedBlank = V.expand('{name} has {one|two} {thing}.');
let seed = 7; const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const memory = [];
out.run = Array.from({ length: out.count }, () => V.fresh(t, memory, rng, { name: 'Wobble' }));
out.memory = memory.length;
out.again = V.fresh(t, memory, rng, { name: 'Wobble' });               // all heard: one heard longest ago
const small = [];
for (let i = 0; i < 50; i++) V.fresh('{a|b|c|d|e|f|g|h|i|j} {k|l|m|n|o|p|q|r|s|t} line.', small, rng, {}, 30);
out.capped = small.length;
out.tidy = V.expand('{|Hmm. }It is {a|b} .');
out.marks = [V.mark('One line.'), V.mark('One line.'), V.mark('One line!')];
out.unclosed = V.pick('Odd {a|b line', rng);
process.stdout.write(JSON.stringify(out));
"""


@pytest.fixture(scope="module")
def told():
    if not NODE:
        pytest.skip("node is not installed")
    done = subprocess.run([NODE, "-e", RUN, str(ROOT / "static" / "js" / "vary.js")], capture_output=True, text=True, timeout=60)
    assert done.returncode == 0, done.stderr[-800:]
    return json.loads(done.stdout)


def test_every_way_a_line_can_be_said_is_counted_and_made(told):
    assert told["count"] == 18 and len(told["all"]) == 18 and len(set(told["all"])) == 18
    assert "Goodness, would you look at this, Agent {name}! Which sign says ⟦forest|it⟧?" in told["all"]
    assert told["nested"] == ["A b", "A b!", "A c e", "A c e!", "A d e", "A d e!"]


def test_blanks_are_filled_afterwards_and_hidden_words_are_left_alone(told):
    assert told["blank"] == "Hello Wobble, {missing} and Wobble."
    assert told["hidden"] == ["Spell ⟦rocket|it⟧, please.", "Spell ⟦rocket|it⟧, now."]
    assert told["parsedBlank"] == ["{name} has one {thing}.", "{name} has two {thing}."]


def test_a_player_hears_every_way_before_any_comes_round_again(told):
    assert len(set(told["run"])) == told["count"] == told["memory"]
    assert told["again"] == told["run"][0]                             # the one heard longest ago
    assert all("Wobble" in line or "Agent" not in line for line in told["run"])


def test_the_memory_is_kept_short_and_the_spaces_tidy(told):
    assert told["capped"] == 30
    assert told["tidy"] == ["It is a.", "It is b.", "Hmm. It is a.", "Hmm. It is b."]
    assert told["marks"][0] == told["marks"][1] != told["marks"][2]
    assert told["unclosed"] in ("Odd a", "Odd b line")                 # a slip in a line never breaks the game
