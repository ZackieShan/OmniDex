/* OmniDex checkers.js — the rules of checkers, and how the tablet plays it.
 *
 * No drawing and no page in here: only the board, what may be moved on it, and a player that
 * thinks. (That is what lets the tests play whole games without a browser.)
 *
 * THE BOARD is sixty-four squares in an array, row by row from the top (row * 8 + column).
 * Only the dark squares are used: those where row + column is odd. Player 0 starts on the
 * three rows at the bottom and moves up the board; player 1 starts at the top and moves down.
 * On a square: 0 nothing, 1 a man of player 0, 2 a king of player 0, -1 and -2 the same for
 * player 1.
 *
 * THE RULES are those of American checkers (English draughts):
 *   - a man steps one square diagonally forward; a king one square diagonally either way;
 *   - a piece captures by jumping over a neighbouring piece of the other side onto the empty
 *     square behind it: men forward only, kings both ways. A piece that has jumped and can
 *     jump again goes on, with the same piece, until it cannot;
 *   - capturing is compulsory: where any capture can be made, only captures may be played
 *     (which one is the player's choice, and it need not be the longest);
 *   - a man that reaches the far row is crowned a king, and its move ends there;
 *   - the player to move who has no piece left, or none that can move, has lost. Eighty moves
 *     in a row (forty each) with no capture and no man moved are a draw.
 *
 * A MOVE is { from, path, takes }: the square the piece leaves, every square it lands on in
 * order (one for a step, several for a chain of jumps), and the squares of the pieces it
 * captures. A state is { board, turn, quiet } and nothing else, so it can be kept as JSON;
 * `quiet` counts the moves in a row with no capture and no man moved.
 *
 * THE TABLET (`think`) looks ahead: its moves, the answers to them, the answers to those, as
 * far as its level lets it, and it never stops looking in the middle of an exchange of
 * captures. Where it stops it values the position: pieces, kings, how far the men have come,
 * the back row kept, the middle held, a lead that grows as pieces are traded off, and (when
 * one side is ahead and few pieces are left) how near the stronger side's kings are to what
 * they hunt. Among moves it values alike it takes one by chance. Below the first of LEVELS it
 * mostly plays any move the rules allow, so that a small child can win.
 */
const CheckersRules = (function () {
  'use strict';

  const LEVELS = [6, 8, 10, 12];      // the levels at which the tablet's play really changes
  const QUIET = 80;                   // moves in a row with no capture and no man moved that make a draw
  const WIN = 100000;

  // ---- the board ----
  const DARK = [];                    // the thirty-two squares that are used
  const STEP = [], JUMP = [];         // for each square: the next square up-left, up-right, down-left, down-right, and the one behind it (-1 where the board ends)
  const square = (row, col) => (row >= 0 && row < 8 && col >= 0 && col < 8 ? row * 8 + col : -1);
  for (let s = 0; s < 64; s++) {
    const row = s >> 3, col = s & 7;
    if ((row + col) % 2) DARK.push(s);
    STEP.push([square(row - 1, col - 1), square(row - 1, col + 1), square(row + 1, col - 1), square(row + 1, col + 1)]);
    JUMP.push([square(row - 2, col - 2), square(row - 2, col + 2), square(row + 2, col - 2), square(row + 2, col + 2)]);
  }
  const UP = [0, 1], DOWN = [2, 3], BOTH = [0, 1, 2, 3];
  const waysOf = piece => (piece === 1 ? UP : (piece === -1 ? DOWN : BOTH));
  const crowns = (piece, at) => (piece === 1 && at < 8) || (piece === -1 && at >= 56);
  const NONE = [];
  const PATH = [], TAKES = [];        // where a chain of jumps is kept while it is being followed

  // ---- what may be played ----
  /** Every chain of jumps a piece can make from `here` (it left `from`, which is empty meanwhile). */
  function jumps(board, from, here, piece, path, takes, out) {
    const ways = waysOf(piece);
    let more = false;
    for (let k = 0; k < ways.length; k++) {
      const over = STEP[here][ways[k]], land = JUMP[here][ways[k]];
      if (land < 0 || board[land] !== 0) continue;
      const taken = board[over];
      if (taken === 0 || (taken > 0) === (piece > 0)) continue;
      more = true;
      board[over] = 0;                                  // it is gone at once, so it cannot be jumped twice
      path.push(land); takes.push(over);
      if (crowns(piece, land)) out.push({ from, path: path.slice(), takes: takes.slice() });      // crowned: the move ends here
      else jumps(board, from, land, piece, path, takes, out);
      path.pop(); takes.pop();
      board[over] = taken;
    }
    if (!more && takes.length) out.push({ from, path: path.slice(), takes: takes.slice() });
  }

  /** Every move the rules allow the side to move: the captures where there are any, else the steps. */
  function legal(board, side) {
    const capture = [], step = [];
    for (let n = 0; n < 32; n++) {
      const s = DARK[n], piece = board[s];
      if (piece === 0 || (piece > 0) !== (side === 0)) continue;
      board[s] = 0;
      jumps(board, s, s, piece, PATH, TAKES, capture);
      board[s] = piece;
      if (capture.length) continue;                     // a capture has been found: no step may be played
      const ways = waysOf(piece);
      for (let k = 0; k < ways.length; k++) {
        const to = STEP[s][ways[k]];
        if (to >= 0 && board[to] === 0) step.push({ from: s, path: [to], takes: NONE });
      }
    }
    return capture.length ? capture : step;
  }

  // ---- a game ----
  function start() {
    const board = new Array(64).fill(0);
    DARK.forEach(s => { const row = s >> 3; if (row < 3) board[s] = -1; else if (row > 4) board[s] = 1; });
    return { board, turn: 0, quiet: 0 };
  }
  /** How many pieces each player has on the board. */
  function count(state) {
    let mine = 0, theirs = 0;
    for (let n = 0; n < 32; n++) { const piece = state.board[DARK[n]]; if (piece > 0) mine += 1; else if (piece < 0) theirs += 1; }
    return [mine, theirs];
  }
  const plain = m => ({ from: m.from, path: m.path.slice(), takes: m.takes.slice() });
  /** Every legal move for the player whose turn it is (none once the game is over). */
  function moves(state) {
    if (state.quiet >= QUIET) return [];
    return legal(state.board.slice(), state.turn).map(plain);
  }
  /** Null while the game goes on, else who has won (null: nobody) and why. */
  function over(state) {
    if (!count(state)[state.turn]) return { winner: 1 - state.turn, why: 'none left' };
    if (!legal(state.board.slice(), state.turn).length) return { winner: 1 - state.turn, why: 'blocked' };
    if (state.quiet >= QUIET) return { winner: null, why: 'quiet' };
    return null;
  }
  const same = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, k) => v === b[k]);
  /** The state after a move. The state handed in is left as it was; a move the rules do not allow is thrown back. */
  function play(state, move) {
    const found = move && moves(state).find(m => m.from === move.from && same(m.path, move.path));
    if (!found) throw new Error('not a legal move');
    const board = state.board.slice(), piece = board[found.from], to = found.path[found.path.length - 1];
    board[found.from] = 0;
    found.takes.forEach(t => { board[t] = 0; });
    board[to] = crowns(piece, to) ? piece * 2 : piece;
    return { board, turn: 1 - state.turn, quiet: found.takes.length || Math.abs(piece) === 1 ? 0 : state.quiet + 1 };
  }

  // ---- the tablet's play ----
  const MAN = 100, KING = 165;
  const DOUBLE = [1, 8, 55, 62];                        // the two squares in each double corner, where a lone king is hardest to catch
  const far = (a, b) => Math.max(Math.abs((a >> 3) - (b >> 3)), Math.abs((a & 7) - (b & 7)));

  /** What a position is worth to player 0 (to player 1 it is worth the opposite). */
  function value(board) {
    let score = 0, men0 = 0, men1 = 0, kings0 = 0, kings1 = 0;
    for (let n = 0; n < 32; n++) {
      const s = DARK[n], piece = board[s];
      if (piece === 0) continue;
      const row = s >> 3, col = s & 7, mid = col >= 2 && col <= 5;
      if (piece === 1) { men0 += 1; score += MAN + 4 * (7 - row) + (row === 7 ? 9 : 0) + (mid ? 3 : 0); }
      else if (piece === -1) { men1 += 1; score -= MAN + 4 * row + (row === 0 ? 9 : 0) + (mid ? 3 : 0); }
      else {
        const worth = KING + (mid && row >= 2 && row <= 5 ? 8 : 0) - (col === 0 || col === 7 ? 6 : 0);
        if (piece === 2) { kings0 += 1; score += worth; } else { kings1 += 1; score -= worth; }
      }
    }
    const all = men0 + men1 + kings0 + kings1, lead = (men0 + 1.6 * kings0) - (men1 + 1.6 * kings1);
    score += lead * 80 / (all + 1);                     // a lead is worth more the fewer pieces are left: trade when ahead
    if (all <= 8 && lead !== 0 && kings0 + kings1 > 0) {
      // few pieces left and one side ahead: its kings should close in, and a king in a double corner is hard to catch
      const strong = lead > 0 ? 1 : -1;
      let chase = 0;
      for (let n = 0; n < 32; n++) {
        const s = DARK[n], piece = board[s];
        if (piece === 2 * strong) {
          let near = 8;
          for (let k = 0; k < 32; k++) { const other = board[DARK[k]]; if (other !== 0 && (other > 0) !== (strong > 0)) near = Math.min(near, far(s, DARK[k])); }
          chase -= 3 * near;
        } else if (piece === -2 * strong && DOUBLE.includes(s)) chase -= 10;
      }
      score += strong * chase;
    }
    return score;
  }

  let nodes = 0, most = 0, stopped = false, deep = 0, whole = true;
  const liked = new Int32Array(64 * 64);                 // steps that have cut a search short before are tried first

  function make(board, m) {
    const piece = board[m.from], to = m.path[m.path.length - 1];
    board[m.from] = 0;
    m.piece = piece;
    m.taken = m.takes.length ? m.takes.map(t => { const was = board[t]; board[t] = 0; return was; }) : NONE;
    board[to] = crowns(piece, to) ? piece * 2 : piece;
  }
  function unmake(board, m) {
    board[m.path[m.path.length - 1]] = 0;
    board[m.from] = m.piece;
    for (let k = 0; k < m.takes.length; k++) board[m.takes[k]] = m.taken[k];
  }
  /** The moves that look best are tried first: the longer capture; a step that crowns; a step that has paid before. */
  function sorted(board, list) {
    if (list.length < 2) return list;
    for (let k = 0; k < list.length; k++) {
      const m = list[k], to = m.path[m.path.length - 1];
      m.key = m.takes.length ? 1000 * m.takes.length : (crowns(board[m.from], to) ? 1e9 : liked[m.from * 64 + to]);
    }
    return list.sort((a, b) => b.key - a.key);
  }

  /** The best the side to move can be sure of, looking `depth` moves on (and further while captures are to be made). */
  function look(board, side, depth, alpha, beta, ply) {
    nodes += 1;
    if (nodes > most) { stopped = true; return 0; }
    const list = legal(board, side);
    if (!list.length) return ply - WIN;                 // nothing to move: lost, and the later the better
    const capture = list[0].takes.length > 0;
    if (depth <= 0 && !capture) return side === 0 ? value(board) : -value(board);
    sorted(board, list);
    for (let k = 0; k < list.length; k++) {
      const m = list[k];
      make(board, m);
      const score = -look(board, 1 - side, list.length === 1 && ply < 40 ? depth : depth - 1, -beta, -alpha, ply + 1);     // a move that is forced costs no depth
      unmake(board, m);
      if (stopped) return 0;
      if (score > alpha) {
        alpha = score;
        if (alpha >= beta) {
          if (!capture) liked[m.from * 64 + m.path[0]] += depth > 0 ? depth * depth : 1;
          break;
        }
      }
    }
    return alpha;
  }

  /**
   * The moves from a position with what each is worth, best first, looking deeper each time
   * round until `depth` is reached or `budget` positions have been looked at. A move plainly
   * worse than the best (by more than `margin`) is only known to be worse, not by how much.
   */
  function rank(state, depth, margin, budget) {
    const board = state.board.slice(), side = state.turn;
    let order = legal(board, side).map(m => ({ m, score: 0 })), kept = null;
    nodes = 0; most = budget; stopped = false; deep = 0; liked.fill(0);
    for (let d = 1; d <= depth; d++) {
      const round = [];
      let top = -Infinity;
      for (let k = 0; k < order.length && !stopped; k++) {
        const m = order[k].m, floor = top === -Infinity ? -Infinity : top - margin - 1;
        make(board, m);
        const score = -look(board, 1 - side, d - 1, -Infinity, -floor, 1);
        unmake(board, m);
        if (stopped) break;
        round.push({ m, score });
        if (score > top) top = score;
      }
      round.sort((a, b) => b.score - a.score);
      if (stopped) { if (round.length) kept = round; break; }      // out of positions: what this round did find out counts (the best of last round was looked at first)
      kept = order = round; deep = d;
      if (Math.abs(top) > WIN - 1000) break;            // the end of the game is in sight: nothing more to find
    }
    whole = board.every((piece, s) => piece === state.board[s]);       // every move tried was taken back
    return kept;
  }

  /** How a level plays: how far it looks, how many positions at most, how alike two moves must be to be a toss-up, how often it just plays anything. */
  function plan(level) {
    if (level >= 12) return { depth: 13, budget: 30000, margin: 2, stray: 0 };
    if (level >= 10) return { depth: 5, budget: 12000, margin: 5, stray: 0 };
    if (level >= 8) return { depth: 3, budget: 2500, margin: 8, stray: 0.04 };
    if (level >= 6) return { depth: 1, budget: 1200, margin: 12, stray: 0.15 };
    return { depth: 1, budget: 1200, margin: 12, stray: 0.85 };
  }

  /** The move the tablet makes at a level (3 to 14). `random` gives numbers from 0 to 1: the same numbers, the same move. */
  function think(state, level, random) {
    random = random || Math.random;
    nodes = 0; deep = 0;
    const list = moves(state);
    if (!list.length) return null;
    if (list.length === 1) return list[0];
    const how = plan(Number(level) || LEVELS[0]);
    const any = n => Math.min(n - 1, Math.floor(random() * n));
    if (how.stray && random() < how.stray) return list[any(list.length)];
    const found = rank(state, how.depth, how.margin, how.budget);
    if (!found) return list[any(list.length)];
    const good = found.filter(e => e.score >= found[0].score - how.margin);
    return plain(good[any(good.length)].m);
  }
  /** How many positions the last `think` looked at (for the tests: the work a level does). */
  const looked = () => nodes;
  /** How many moves on the last `think` looked, every move to that depth. */
  const reached = () => deep;
  /** Was the board the last `think` tried its moves on left as it found it? */
  const tidy = () => whole;

  return { LEVELS, QUIET, start, moves, play, over, think, count, value, plan, looked, reached, tidy };
})();
if (typeof window !== 'undefined') window.CheckersRules = CheckersRules;
if (typeof module !== 'undefined') module.exports = CheckersRules;
