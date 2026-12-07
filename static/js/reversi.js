/* OmniDex reversi.js — the rules of reversi, and how the tablet plays it.
 *
 * No drawing and no page in here: only the board, where a disc may be put, and a player that
 * thinks. (That is what lets the tests play whole games without a browser.)
 *
 * THE BOARD is sixty-four squares in an array, row by row from the top (row * 8 + column):
 * 0 nothing, 1 a disc of player 0, -1 a disc of player 1. The game starts with two discs each
 * on the four squares in the middle, and player 0 moves first.
 *
 * THE RULES: a disc is put on an empty square so that, in at least one of the eight directions,
 * a row of the other player's discs lies between it and another disc of one's own; every such
 * row is turned over. A player who cannot put a disc anywhere passes, and the other plays
 * again. When neither can, the game is over and whoever has more discs has won.
 *
 * A MOVE is { at, flips }: the square the disc is put on and the squares that are turned over;
 * or { pass: true } when there is nothing else to do. A state is { board, turn } and nothing
 * else, so it can be kept as JSON.
 *
 * THE TABLET (`think`) looks ahead: its moves, the answers to them, the answers to those, as
 * far as its level lets it. Where it stops it values the position, and not by counting discs:
 * early on, many discs are a burden. What counts is the corners (a disc there can never be
 * turned), the squares beside an empty corner (which give the corner away), the edges that
 * hang on a corner one owns, and how many moves each player has. When few squares are left it
 * plays the game out to its end and goes by the count. Among moves it values alike it takes
 * one by chance. Below the first of LEVELS it mostly puts a disc anywhere the rules allow, so
 * that a small child can win.
 */
const ReversiRules = (function () {
  'use strict';

  const LEVELS = [6, 8, 10, 12];      // the levels at which the tablet's play really changes
  const WON = 20000;                  // what a game won is worth, before the count is added

  // ---- the board ----
  // For each square, the rows of squares that run from it in each direction, nearest first.
  // (Only rows of two or more: a shorter one has no room for a disc to turn and one to hold it.
  // A row ends at the edge of the board: it never runs on into the next line.)
  const RAYS = [];
  for (let s = 0; s < 64; s++) {
    const rays = [];
    for (const [dr, dc] of [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]) {
      const ray = [];
      for (let row = (s >> 3) + dr, col = (s & 7) + dc; row >= 0 && row < 8 && col >= 0 && col < 8; row += dr, col += dc) ray.push(row * 8 + col);
      if (ray.length > 1) rays.push(ray);
    }
    RAYS.push(rays);
  }
  const sign = player => (player === 0 ? 1 : -1);

  // ---- what may be played ----
  /** The discs that turn over when `me` (1 or -1) puts a disc on a square, or null when none would. */
  function turned(board, s, me) {
    const rays = RAYS[s];
    let out = null;
    for (let k = 0; k < rays.length; k++) {
      const ray = rays[k];
      if (board[ray[0]] !== -me) continue;
      let n = 1;
      while (n < ray.length && board[ray[n]] === -me) n += 1;
      if (n < ray.length && board[ray[n]] === me) {
        if (!out) out = [];
        for (let i = 0; i < n; i++) out.push(ray[i]);
      }
    }
    return out;
  }
  /** Would a disc put there turn anything? (The same question, answered without a list.) */
  function turns(board, s, me) {
    const rays = RAYS[s];
    for (let k = 0; k < rays.length; k++) {
      const ray = rays[k];
      if (board[ray[0]] !== -me) continue;
      let n = 1;
      while (n < ray.length && board[ray[n]] === -me) n += 1;
      if (n < ray.length && board[ray[n]] === me) return true;
    }
    return false;
  }
  function legal(board, me) {
    const list = [];
    for (let s = 0; s < 64; s++) {
      if (board[s] !== 0) continue;
      const flips = turned(board, s, me);
      if (flips) list.push({ at: s, flips });
    }
    return list;
  }
  /** How many squares a player could put a disc on. */
  function room(board, me) {
    let n = 0;
    for (let s = 0; s < 64; s++) if (board[s] === 0 && turns(board, s, me)) n += 1;
    return n;
  }

  // ---- a game ----
  function start() {
    const board = new Array(64).fill(0);
    board[28] = board[35] = 1;
    board[27] = board[36] = -1;
    return { board, turn: 0 };
  }
  /** How many discs each player has on the board. */
  function count(state) {
    let mine = 0, theirs = 0;
    for (let s = 0; s < 64; s++) { if (state.board[s] > 0) mine += 1; else if (state.board[s] < 0) theirs += 1; }
    return [mine, theirs];
  }
  /** Every legal move for the player whose turn it is; a pass, and nothing else, when that player cannot move but the other can; none once the game is over. */
  function moves(state) {
    const me = sign(state.turn), list = legal(state.board, me);
    if (list.length) return list;
    return room(state.board, -me) ? [{ pass: true }] : [];
  }
  /** Null while the game goes on, else who has won (null: nobody) and why. */
  function over(state) {
    if (room(state.board, 1) || room(state.board, -1)) return null;
    const [mine, theirs] = count(state);
    return { winner: mine === theirs ? null : (mine > theirs ? 0 : 1), why: 'count' };
  }
  /** The state after a move. The state handed in is left as it was; a move the rules do not allow is thrown back. */
  function play(state, move) {
    const list = moves(state);
    const found = move && (move.pass ? list.find(m => m.pass) : list.find(m => !m.pass && m.at === move.at));
    if (!found) throw new Error('not a legal move');
    const board = state.board.slice();
    if (!found.pass) {
      const me = sign(state.turn);
      board[found.at] = me;
      found.flips.forEach(s => { board[s] = me; });
    }
    return { board, turn: 1 - state.turn };
  }

  // ---- the tablet's play ----
  // What a square is worth to hold: a corner a great deal, the squares beside a corner less than
  // nothing (while the corner is empty they give it away), the edges something.
  const HOLD = [
    120, -20, 20, 5, 5, 20, -20, 120,
    -20, -45, -5, -5, -5, -5, -45, -20,
    20, -5, 15, 3, 3, 15, -5, 20,
    5, -5, 3, 3, 3, 3, -5, 5,
    5, -5, 3, 3, 3, 3, -5, 5,
    20, -5, 15, 3, 3, 15, -5, 20,
    -20, -45, -5, -5, -5, -5, -45, -20,
    120, -20, 20, 5, 5, 20, -20, 120,
  ];
  // each corner, the three squares beside it, and the two edges that run from it (the step along each)
  const CORNERS = [[0, [1, 8, 9], [1, 8]], [7, [6, 15, 14], [-1, 8]], [56, [57, 48, 49], [1, -8]], [63, [62, 55, 54], [-1, -8]]];

  /** What a position is worth to `me` (1 or -1), with `empty` squares left. */
  function value(board, me, empty) {
    let score = 0, mine = 0, theirs = 0;
    for (let s = 0; s < 64; s++) {
      const v = board[s];
      if (v === me) { mine += 1; score += HOLD[s]; } else if (v === -me) { theirs += 1; score -= HOLD[s]; }
    }
    for (let k = 0; k < 4; k++) {
      const corner = CORNERS[k][0], who = board[corner];
      if (who === 0) continue;
      const beside = CORNERS[k][1], edges = CORNERS[k][2];
      for (let i = 0; i < 3; i++) { const v = board[beside[i]]; if (v !== 0) score -= (v === me ? 1 : -1) * HOLD[beside[i]]; }      // the corner is taken: the squares beside it give nothing away any more
      for (let i = 0; i < 2; i++) {                      // discs in a row from a corner one owns can never be turned
        for (let s = corner + edges[i], n = 0; n < 6 && board[s] === who; s += edges[i], n++) score += (who === me ? 1 : -1) * 14;
      }
    }
    score += 9 * (room(board, me) - room(board, -me));  // who has more to choose from
    if (empty <= 14) score += (mine - theirs) * (15 - empty) * 2;                 // towards the end the count is what matters
    else score -= (mine - theirs);                      // before that, fewer discs leave the other less to turn
    return score;
  }
  /** The game is over: what the count is worth to `me`. */
  function settled(board, me) {
    let lead = 0;
    for (let s = 0; s < 64; s++) lead += board[s];
    lead *= me;
    return lead > 0 ? WON + 10 * lead : (lead < 0 ? 10 * lead - WON : 0);
  }

  let nodes = 0, most = 0, stopped = false, deep = 0, work = 0, whole = true;

  function put(board, m, me) { board[m.at] = me; const f = m.flips; for (let k = 0; k < f.length; k++) board[f[k]] = me; }
  function lift(board, m, me) { board[m.at] = 0; const f = m.flips; for (let k = 0; k < f.length; k++) board[f[k]] = -me; }

  /**
   * The best `me` can be sure of, looking `depth` moves on. `out`: play it out to the very end
   * and go by the count alone. A pass costs no depth; `passed` says the other has just passed.
   */
  function look(board, me, depth, alpha, beta, empty, passed, out) {
    nodes += 1;
    if (nodes > most) { stopped = true; return 0; }
    const list = legal(board, me);
    if (!list.length) {
      if (passed || empty === 0) return settled(board, me);                       // neither can move
      return -look(board, -me, depth, -beta, -alpha, empty, true, out);
    }
    if (depth <= 0 && !out) return value(board, me, empty);
    if (list.length > 1) {
      if (out && empty > 4) {                            // near the end, first the moves that leave the other the least to do
        for (let k = 0; k < list.length; k++) { const m = list[k]; put(board, m, me); m.key = -8 * room(board, -me) + (HOLD[m.at] > 100 ? 100 : 0); lift(board, m, me); }
      } else for (let k = 0; k < list.length; k++) list[k].key = HOLD[list[k].at];
      list.sort((a, b) => b.key - a.key);
    }
    for (let k = 0; k < list.length; k++) {
      const m = list[k];
      put(board, m, me);
      const score = -look(board, -me, depth - 1, -beta, -alpha, empty - 1, false, out);
      lift(board, m, me);
      if (stopped) return 0;
      if (score > alpha) { alpha = score; if (alpha >= beta) break; }
    }
    return alpha;
  }

  /** One round of looking from the root: every move with what it is worth, best first. Null if it ran out of positions before the first move was done. */
  function round(board, me, order, depth, margin, empty, out) {
    const found = [];
    let top = -Infinity;
    for (let k = 0; k < order.length; k++) {
      const m = order[k].m, floor = top === -Infinity ? -Infinity : top - margin - 1;
      put(board, m, me);
      const score = -look(board, -me, depth - 1, -Infinity, -floor, empty - 1, false, out);
      lift(board, m, me);
      if (stopped) break;
      found.push({ m, score });
      if (score > top) top = score;
    }
    found.sort((a, b) => b.score - a.score);
    return found.length ? found : null;
  }

  /** How a level plays: how far it looks, how many positions at most, with how many squares left it plays the game out, how alike two moves must be to be a toss-up, how often it just plays anything. */
  function plan(level) {
    if (level >= 12) return { depth: 12, budget: 14000, end: 12, margin: 2, stray: 0 };
    if (level >= 10) return { depth: 4, budget: 6000, end: 8, margin: 5, stray: 0 };
    if (level >= 8) return { depth: 2, budget: 2500, end: 5, margin: 8, stray: 0.05 };
    if (level >= 6) return { depth: 1, budget: 1000, end: 2, margin: 12, stray: 0.2 };
    return { depth: 1, budget: 1000, end: 0, margin: 12, stray: 0.85 };
  }

  /** The move the tablet makes at a level (3 to 14). `random` gives numbers from 0 to 1: the same numbers, the same move. */
  function think(state, level, random) {
    random = random || Math.random;
    work = 0; deep = 0;
    const list = moves(state);
    if (!list.length) return null;
    if (list.length === 1) return list[0];
    const how = plan(Number(level) || LEVELS[0]);
    const any = n => Math.min(n - 1, Math.floor(random() * n));
    if (how.stray && random() < how.stray) return list[any(list.length)];
    const board = state.board.slice(), me = sign(state.turn);
    let empty = 0;
    for (let s = 0; s < 64; s++) if (board[s] === 0) empty += 1;
    let order = list.map(m => ({ m, score: HOLD[m.at] })).sort((a, b) => b.score - a.score), kept = null, margin = how.margin;
    nodes = 0; most = how.budget; stopped = false; deep = 0; work = 0;
    for (let d = 1; d <= how.depth && !stopped; d++) {                            // deeper each time round, the best of last time first
      const found = round(board, me, order, d, how.margin, empty, false);
      if (!found) break;
      kept = found;
      if (stopped) break;                                // what this round did find out counts
      order = found; deep = d;
      if (d >= empty) break;                             // it has looked to the end of the game
    }
    work = nodes;
    if (empty <= how.end) {                              // few squares left: play it out and go by the count
      nodes = 0; most = 4 * how.budget; stopped = false;
      const found = round(board, me, order, 64, 0, empty, true);
      if (found && !stopped) { kept = found; margin = 0; deep = empty; }
      work += nodes;
    }
    whole = board.every((disc, s) => disc === state.board[s]);          // every move tried was taken back
    if (!kept) return list[any(list.length)];
    const good = kept.filter(e => e.score >= kept[0].score - margin);
    const m = good[any(good.length)].m;
    return { at: m.at, flips: m.flips.slice() };
  }
  /** How many positions the last `think` looked at, and how many moves on it looked (for the tests: the work a level does). */
  const looked = () => work;
  const reached = () => deep;
  /** Was the board the last `think` tried its moves on left as it found it? */
  const tidy = () => whole;

  return { LEVELS, start, moves, play, over, think, count, value, plan, looked, reached, tidy };
})();
if (typeof window !== 'undefined') window.ReversiRules = ReversiRules;
if (typeof module !== 'undefined') module.exports = ReversiRules;
