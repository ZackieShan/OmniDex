// Runs static/js/checkers.js and static/js/reversi.js outside a browser and prints what they do
// as JSON: the rules on boards set up here, how many positions can be reached from the start,
// and whole games between the tablet's levels. Used by tests/test_board_rules.py.
// The games between levels are played side by side (one thread a pairing), with numbers that
// are the same every time, so the same games are played on every run.
'use strict';
const path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

const RULES = { checkers: require(path.join(__dirname, '..', 'static', 'js', 'checkers.js')), reversi: require(path.join(__dirname, '..', 'static', 'js', 'reversi.js')) };
const GAMES = 20;                       // games in a pairing: ten with the stronger level moving first, ten second
const LONGEST = 400;                    // moves after which a game between two levels is called a draw

/** Numbers from 0 to 1 that are the same every time for the same seed. */
function numbers(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One game: `first` (a level) moves first. Every move the tablet makes goes through play(), which throws at one the rules do not allow. */
function game(R, first, second, seed) {
  const random = [numbers(seed * 2 + 1), numbers(seed * 2 + 2)], slow = [0, 0], most = [0, 0], opening = [];
  let state = R.start(), moved = 0, untidy = 0;
  while (!R.over(state) && moved < LONGEST) {
    const who = state.turn, began = process.hrtime.bigint();
    const move = R.think(state, who === 0 ? first : second, random[who]);
    slow[who] = Math.max(slow[who], Number(process.hrtime.bigint() - began) / 1e6);
    most[who] = Math.max(most[who], R.looked());
    if (!R.tidy()) untidy += 1;
    if (moved < 10) opening.push(move.pass ? 'pass' : (move.at !== undefined ? move.at : move.from + '-' + move.path.join('-')));
    state = R.play(state, move);
    moved += 1;
  }
  const end = R.over(state);
  return { winner: end ? end.winner : null, why: end ? end.why : 'long', moved, slow, most, untidy, opening: opening.join(' '), count: R.count(state) };
}

/** Twenty games between two levels: how many the higher one won, lost and drew, and the work both did. */
function pairing(name, high, low) {
  const R = RULES[name], got = { high, low, won: 0, lost: 0, drawn: 0, moved: 0, untidy: 0, slow: {}, most: {}, openings: [], ends: {} };
  for (let g = 0; g < GAMES; g++) {
    const leads = g % 2 === 0;                         // the higher level moves first in every other game
    const one = leads ? game(R, high, low, 500 + g) : game(R, low, high, 500 + g), side = leads ? 0 : 1;
    if (one.winner === null) got.drawn += 1; else if (one.winner === side) got.won += 1; else got.lost += 1;
    got.moved += one.moved; got.untidy += one.untidy;
    got.slow[high] = Math.max(got.slow[high] || 0, one.slow[side]); got.slow[low] = Math.max(got.slow[low] || 0, one.slow[1 - side]);
    got.most[high] = Math.max(got.most[high] || 0, one.most[side]); got.most[low] = Math.max(got.most[low] || 0, one.most[1 - side]);
    got.openings.push(one.opening);
    got.ends[one.why] = (got.ends[one.why] || 0) + 1;
  }
  return got;
}

if (!isMainThread) {
  parentPort.postMessage(pairing(workerData.name, workerData.high, workerData.low));
} else {
  const out = { errors: [] };
  const bad = (what, detail) => out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));
  const again = thing => JSON.parse(JSON.stringify(thing));
  const alike = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const throws = work => { try { work(); return false; } catch (e) { return true; } };
  const reach = (R, state, depth) => (depth ? R.moves(state).reduce((n, m) => n + reach(R, R.play(state, m), depth - 1), 0) : 1);
  const at = (row, col) => row * 8 + col;
  /** A board with nothing on it but what is listed: [[row, col, piece], ...]. */
  const board = pieces => { const b = new Array(64).fill(0); pieces.forEach(([row, col, piece]) => { b[at(row, col)] = piece; }); return b; };

  // ---- checkers ----
  {
    const R = RULES.checkers, start = R.start();
    const set = (pieces, turn, quiet) => ({ board: board(pieces), turn: turn || 0, quiet: quiet || 0 });
    const lines = state => R.moves(state).map(m => m.from + '>' + m.path.join('>') + (m.takes.length ? ' x' + m.takes.join(',') : '')).sort();
    const first = R.moves(start);
    const before = JSON.stringify(start), after = R.play(start, first[0]);
    // a capture that must be made, with a quiet step elsewhere that may not
    const must = set([[4, 3, 1], [3, 4, -1], [5, 0, 1]]);
    // a chain of two jumps that can go on two ways
    const chain = set([[6, 1, 1], [5, 2, -1], [3, 4, -1], [3, 2, -1]]);
    // a man that jumps onto the far row, from where a king could jump on
    const crown = set([[2, 1, 1], [1, 2, -1], [1, 4, -1]]), crowned = R.play(crown, R.moves(crown)[0]);
    const king = set([[3, 2, 2], [0, 7, -1]]), kingBack = set([[3, 2, 2], [4, 3, -1]]), manBack = set([[3, 2, 1], [4, 3, -1]]);
    const down = set([[4, 3, -1], [5, 4, 1]], 1);                                   // player 1's men go down the board
    const ring = set([[5, 2, 2], [4, 3, -1], [2, 3, -1], [2, 1, -1], [4, 1, -1], [0, 7, -1]]), ringed = R.play(ring, R.moves(ring)[0]);      // a king that jumps all the way round, back to where it set off
    const stuck = set([[1, 0, 1], [0, 1, -1]]);                                     // player 0's only man has nowhere to go
    const quietOne = set([[3, 2, 2], [4, 5, -2]], 0, R.QUIET - 1), quietEnd = R.play(quietOne, R.moves(quietOne)[0]);
    const manMoves = R.play(set([[5, 0, 1], [3, 2, 2], [0, 7, -2]], 0, 50), { from: at(5, 0), path: [at(4, 1)] });
    const takes = R.play(set([[3, 2, 2], [4, 3, -1], [0, 7, -2]], 0, 50), { from: at(3, 2), path: [at(5, 4)] });
    const kingMoves = R.play(set([[3, 2, 2], [0, 7, -2]], 0, 50), { from: at(3, 2), path: [at(2, 1)] });
    out.checkers = {
      levels: R.LEVELS, quiet: R.QUIET,
      start: { turn: start.turn, quietCount: start.quiet, keys: Object.keys(start).sort(), count: R.count(start),
        top: start.board.slice(0, 24), middle: start.board.slice(24, 40), bottom: start.board.slice(40), moves: lines(start) },
      reach: [1, 2, 3, 4, 5, 6].map(depth => reach(R, start, depth)),
      rules: {
        untouched: JSON.stringify(start) === before && after.turn === 1 && after !== start && after.board !== start.board,
        refused: [{ from: at(5, 0), path: [at(4, 0)] }, { from: at(2, 1), path: [at(3, 2)] }, { from: at(5, 0), path: [at(3, 2)] }, { from: at(5, 0) }, null, {}].map(m => throws(() => R.play(start, m))),
        json: alike(R.play(again(start), again(first[2])), R.play(start, first[2])) && alike(again(after), after),
        must: lines(must), chain: lines(chain),
        crown: lines(crown), crowned: [crowned.board[at(0, 3)], crowned.board[at(1, 2)], crowned.board[at(1, 4)], crowned.turn],
        king: lines(king), kingBack: lines(kingBack), manBack: lines(manBack), down: lines(down),
        ring: lines(ring), ringed: [ringed.board[at(5, 2)], R.count(ringed), ring.board[at(4, 3)]],
        stuck: [R.over(stuck), R.moves(stuck).length],
        noneLeft: [R.over(set([[0, 1, -1]], 0)), R.over(set([[7, 0, 1]], 1)), R.over(set([[7, 0, 1], [0, 1, -1]], 1))],
        quiet: [R.over(quietOne), quietEnd.quiet, R.over(quietEnd), R.moves(quietEnd).length],
        counts: [manMoves.quiet, takes.quiet, kingMoves.quiet],
      },
    };
  }

  // ---- reversi ----
  {
    const R = RULES.reversi, start = R.start();
    const set = (pieces, turn) => ({ board: board(pieces), turn: turn || 0 });
    const spots = state => R.moves(state).map(m => (m.pass ? 'pass' : m.at)).sort((a, b) => a - b);
    const first = R.moves(start), before = JSON.stringify(start), after = R.play(start, first[0]);
    // player 1 cannot move (a corner disc cannot be caught), player 0 can
    const pass = set([[0, 0, 1], [0, 1, -1]], 1), passed = R.play(pass, { pass: true }), last = R.play(passed, R.moves(passed)[0]);
    // a disc of player 1 on each of the eight sides of an empty square, a disc of player 0 behind each
    const eight = set([-1, 0, 1].flatMap(dr => [-1, 0, 1].flatMap(dc => (dr || dc ? [[3 + dr, 3 + dc, -1], [3 + 2 * dr, 3 + 2 * dc, 1]] : []))));
    const round = R.moves(eight).find(m => m.at === at(3, 3));
    const gap = set([[0, 0, 1], [0, 1, -1], [0, 3, -1]]);                            // a gap in the row: nothing is caught across it
    const edge = set([[0, 6, 1], [0, 7, -1]]);                                      // the end of one line and the start of the next are not neighbours
    // a whole game with any legal move at each turn
    const random = numbers(7);
    let state = start, moved = 0, passes = 0, wrong = 0;
    while (!R.over(state) && moved < 200) {
      const list = R.moves(state);
      if (!list.length) { wrong += 1; break; }
      const move = list[Math.floor(random() * list.length)];
      if (move.pass) passes += 1;
      const next = R.play(state, again(move));
      const [a, b] = R.count(state), [c, d] = R.count(next);
      if (next.turn !== 1 - state.turn || (move.pass ? c + d !== a + b : c + d !== a + b + 1)) wrong += 1;
      state = next; moved += 1;
    }
    const end = R.over(state), final = R.count(state);
    out.reversi = {
      levels: R.LEVELS,
      start: { turn: start.turn, keys: Object.keys(start).sort(), count: R.count(start), discs: [27, 28, 35, 36].map(s => start.board[s]), moves: spots(start), flips: first.map(m => m.flips) },
      reach: [1, 2, 3, 4, 5, 6].map(depth => reach(R, start, depth)),
      rules: {
        untouched: JSON.stringify(start) === before && after.turn === 1 && after.board !== start.board,
        refused: [{ at: 0 }, { at: 27 }, { pass: true }, { at: 19, flips: [] }, null, {}].map(m => throws(() => R.play(start, m))),
        json: alike(R.play(again(start), again(first[1])), R.play(start, first[1])),
        pass: [spots(pass), R.over(pass), passed.turn, alike(passed.board, pass.board), throws(() => R.play(pass, { at: 2 }))],
        afterPass: [spots(passed), R.moves(passed)[0].flips, R.over(last), R.moves(last).length, R.count(last)],
        eight: round ? round.flips.slice().sort((a, b) => a - b) : null,
        gap: spots(gap), edge: spots(edge),
        whole: { ended: !!end, wrong, moved, passes, final, winner: end && end.winner, why: end && end.why, empty: state.board.filter(v => v === 0).length },
      },
    };
  }

  // ---- the tablet: a legal move at every level, the same move for the same numbers ----
  Object.keys(RULES).forEach(name => {
    const R = RULES[name], start = R.start(), told = [];
    let state = start;
    for (let n = 0; n < 6; n++) state = R.play(state, R.think(state, 6, numbers(n)));          // a position a few moves into a game
    for (let level = 3; level <= 14; level++) {
      const one = R.think(state, level, numbers(40 + level)), two = R.think(again(state), level, numbers(40 + level));
      if (!alike(one, two)) bad(name + ': the same numbers gave another move', level);
      if (throws(() => R.play(state, one))) bad(name + ': the tablet made a move the rules do not allow', level);
      R.think(start, level, () => 0.999);                 // from the start, and never just playing anything: the work a level does when it thinks
      told.push(R.looked());
    }
    out[name].think = { looked: told, plans: [3, 6, 8, 10, 12, 14].map(level => R.plan(level)), noMove: R.think(name === 'checkers' ? { board: new Array(64).fill(0), turn: 0, quiet: 0 } : { board: new Array(64).fill(1), turn: 0 }, 12) };
  });

  // ---- whole games between the levels ----
  const pairs = [];
  Object.keys(RULES).forEach(name => {
    const levels = RULES[name].LEVELS, top = levels[levels.length - 1];
    pairs.push([name, top, 3]);
    levels.forEach((level, k) => pairs.push([name, level, k ? levels[k - 1] : level - 1]));
  });
  const play = ([name, high, low]) => new Promise(resolve => {
    try {
      const worker = new Worker(__filename, { workerData: { name, high, low } });
      worker.once('message', resolve);
      worker.once('error', () => resolve(pairing(name, high, low)));
    } catch (e) { resolve(pairing(name, high, low)); }             // no threads here: one after another
  });
  Promise.all(pairs.map(play)).then(results => {
    Object.keys(RULES).forEach(name => { out[name].games = {}; out[name].slowest = {}; out[name].most = {}; });
    results.forEach((got, k) => {
      const name = pairs[k][0], mine = out[name];
      mine.games[got.high + ' v ' + got.low] = { won: got.won, lost: got.lost, drawn: got.drawn, moves: Math.round(got.moved / GAMES), ends: got.ends, different: new Set(got.openings).size, untidy: got.untidy };
      [got.high, got.low].forEach(level => {
        mine.slowest[level] = Math.max(mine.slowest[level] || 0, Math.round(got.slow[level] * 10) / 10);
        mine.most[level] = Math.max(mine.most[level] || 0, got.most[level]);
      });
    });
    console.log(JSON.stringify(out));
  });
}
