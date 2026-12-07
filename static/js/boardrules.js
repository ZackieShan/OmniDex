/* OmniDex boardrules.js — the rules of three old games, and how the tablet plays them.
 *
 * No drawing and no page in here: only what a position is, which moves there are, who has won,
 * and which move the tablet makes at a level. (That is what lets the tests play whole games
 * without a browser.) Checkers and reversi are in files of their own, made the same way.
 *
 *   TIC-TAC-TOE     three in a row on a board of nine squares
 *   FOUR IN A ROW   discs dropped into seven columns, six high; four in a line wins
 *   DOTS AND BOXES  a line between two dots at a time; whoever draws a box's fourth side has
 *                   the box and moves again; most boxes wins
 *
 * Every game has the same few things:
 *   start(options)              a new game: a position, as plain data, with `turn` (0 or 1)
 *   moves(position)             every move there is for whoever's turn it is
 *   play(position, move)        the position after the move (a new one: the old one is left alone)
 *   over(position)              null while the game goes on, else { winner: 0 | 1 | null, ... }
 *   think(position, level, random)   the tablet's move at a level from 3 to 14
 *   count(position)             what each side has (boxes, discs)
 *   LEVELS                      the levels at which the tablet's play changes
 *
 * THE TABLET'S PLAY. At the lowest levels it plays any move at all, so that a small child wins.
 * Then it takes a win when one is there and stops one when it must; then it looks ahead, a
 * little further at each step. Tic-tac-toe is looked through to the end from level 9 (it cannot
 * be beaten then, only held to a draw). Four in a row is searched up to seven moves deep, with
 * a count of the lines of four still open to each side for what lies beyond. In dots and boxes
 * it learns in turn: to take a box, not to give one away, to give away the fewest when it must,
 * and at the top to leave the last two boxes of a row so as to keep the move.
 */
const BoardRules = (function () {
  'use strict';

  const pick = (list, random) => list[Math.min(list.length - 1, Math.floor((random || Math.random)() * list.length))];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  /** The move, as the game itself lists it (a move that came back from somewhere else is found again by what it says). */
  function legal(game, position, move) {
    const found = game.moves(position).find(m => same(m, move));
    if (!found) throw new Error('not a move: ' + JSON.stringify(move));
    return found;
  }

  // ---- tic-tac-toe ---------------------------------------------------------------------------
  // board: nine squares, row by row; 0 empty, 1 the player who moved first, -1 the other
  const ROWS_OF_THREE = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const SEEN = new Map();                               // boards already looked through to the end (there are fewer than six thousand)
  const TicTacToe = {
    LEVELS: [3, 5, 7, 9],
    start() { return { board: [0, 0, 0, 0, 0, 0, 0, 0, 0], turn: 0 }; },
    over(p) {
      for (const line of ROWS_OF_THREE) {
        const sum = p.board[line[0]] + p.board[line[1]] + p.board[line[2]];
        if (sum === 3 || sum === -3) return { winner: sum > 0 ? 0 : 1, line, why: 'three' };
      }
      return p.board.every(v => v) ? { winner: null, why: 'full' } : null;
    },
    moves(p) { return this.over(p) ? [] : p.board.map((v, at) => (v ? null : { at })).filter(Boolean); },
    play(p, move) {
      legal(this, p, move);
      const board = p.board.slice();
      board[move.at] = p.turn === 0 ? 1 : -1;
      return { board, turn: 1 - p.turn };
    },
    count(p) { return [p.board.filter(v => v === 1).length, p.board.filter(v => v === -1).length]; },
    /** What a board is worth to the side `me` (1 or -1), who is to move, looked through to the end: more for a win that comes sooner, 0 for a draw. */
    worth(board, me) {
      const known = board.join('') + me, kept = SEEN.get(known);
      if (kept !== undefined) return kept;
      let worth = null;
      for (const line of ROWS_OF_THREE) if (board[line[0]] === -me && board[line[1]] === -me && board[line[2]] === -me) worth = -1 - board.filter(v => !v).length;   // the other side has just made three
      if (worth === null) {
        const free = board.map((v, at) => (v ? -1 : at)).filter(at => at >= 0);
        if (!free.length) worth = 0;
        else {
          worth = -99;
          for (const at of free) { board[at] = me; worth = Math.max(worth, -this.worth(board, -me)); board[at] = 0; }
        }
      }
      SEEN.set(known, worth);
      return worth;
    },
    think(p, level, random) {
      random = random || Math.random;
      const moves = this.moves(p), me = p.turn;
      const wins = who => moves.filter(m => { const b = p.board.slice(); b[m.at] = who === 0 ? 1 : -1; const done = this.over({ board: b, turn: 0 }); return done && done.winner === who; });
      if (level >= 9) {                                 // looked through to the end: it cannot be beaten
        const side = me === 0 ? 1 : -1, board = p.board.slice();
        const valued = moves.map(m => { board[m.at] = side; const worth = -this.worth(board, -side); board[m.at] = 0; return [worth, m]; });
        const best = Math.max(...valued.map(v => v[0]));
        return pick(valued.filter(v => v[0] === best).map(v => v[1]), random);
      }
      if (level >= 5) {
        const mine = wins(me), theirs = wins(1 - me);
        if (mine.length && (level >= 7 || random() < 0.7)) return pick(mine, random);
        if (theirs.length && (level >= 7 || random() < 0.5)) return pick(theirs, random);
        if (level >= 7) {                               // the middle, then a corner
          if (!p.board[4]) return { at: 4 };
          const corners = moves.filter(m => [0, 2, 6, 8].includes(m.at));
          if (corners.length) return pick(corners, random);
        }
      }
      return pick(moves, random);
    },
  };

  // ---- four in a row --------------------------------------------------------------------------
  // board: seven columns, six rows, row by row from the top (row * 7 + column); 0 empty, 1 the first player, -1 the other
  const COLS = 7, ROWS = 6;
  const FOURS = [];                                     // every line of four there is on the board
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      [[0, 1], [1, 0], [1, 1], [1, -1]].forEach(([dr, dc]) => {
        const end = [r + 3 * dr, c + 3 * dc];
        if (end[0] < ROWS && end[1] >= 0 && end[1] < COLS) FOURS.push([0, 1, 2, 3].map(k => (r + k * dr) * COLS + c + k * dc));
      });
    }
  }
  const MIDDLE_FIRST = [3, 2, 4, 1, 5, 0, 6];
  const FourInARow = {
    LEVELS: [4, 6, 8, 10, 12],
    COLS, ROWS, FOURS, seen: 0,
    /**
     * How a level looks ahead: so many moves deep at least (`from`) and at most (`deep`), going
     * two deeper for as long as the positions looked at so far leave room under `most`; and how
     * much worse than its best a move may be for it still to be chosen now and then (`loose`).
     * (Always an odd number of moves: the look of a board is judged best straight after the
     * tablet's own move. Measured: three ahead beats four, and five beats six.)
     */
    plan(level) {
      if (level >= 12) return { from: 5, deep: 15, most: 150000, loose: 0 };
      if (level >= 10) return { from: 5, deep: 5, most: 0, loose: 2 };
      return { from: 3, deep: 3, most: 0, loose: 2 };
    },
    start() { return { board: new Array(COLS * ROWS).fill(0), turn: 0 }; },
    /** The row a disc dropped into a column comes to rest in, or -1 when the column is full. */
    lands(board, col) { for (let r = ROWS - 1; r >= 0; r--) if (!board[r * COLS + col]) return r; return -1; },
    over(p) {
      for (const line of FOURS) {
        const sum = p.board[line[0]] + p.board[line[1]] + p.board[line[2]] + p.board[line[3]];
        if (sum === 4 || sum === -4) return { winner: sum > 0 ? 0 : 1, line, why: 'four' };
      }
      return p.board.slice(0, COLS).every(v => v) ? { winner: null, why: 'full' } : null;
    },
    moves(p) { return this.over(p) ? [] : MIDDLE_FIRST.filter(col => !p.board[col]).sort((a, b) => a - b).map(col => ({ col })); },
    play(p, move) {
      legal(this, p, move);
      const board = p.board.slice();
      board[this.lands(board, move.col) * COLS + move.col] = p.turn === 0 ? 1 : -1;
      return { board, turn: 1 - p.turn };
    },
    count(p) { return [p.board.filter(v => v === 1).length, p.board.filter(v => v === -1).length]; },
    /**
     * How good a board looks to the side `me` (1 or -1): the lines of four still open to it, less
     * those open to the other. Three with the fourth square open is worth most, and more still
     * when that square is in a row the side will get to fill: as the columns fill up, the player
     * who moved first is left the squares in the odd rows (counted from the bottom) and the
     * other those in the even rows.
     */
    looks(board, me) {
      let total = 0;
      for (const line of FOURS) {
        let mine = 0, theirs = 0, gap = -1;
        for (let k = 0; k < 4; k++) { const v = board[line[k]]; if (v === me) mine += 1; else if (v) theirs += 1; else gap = line[k]; }
        if (mine && theirs) continue;
        if (mine === 3 || theirs === 3) {
          const whose = mine ? me : -me, odd = (ROWS - Math.floor(gap / COLS)) % 2 === 1;
          const worth = 40 + ((whose === 1) === odd ? 35 : 0);
          total += mine ? worth : -worth - 4;
        } else if (mine) total += mine === 2 ? 8 : 1;
        else if (theirs) total -= theirs === 2 ? 8 : 1;
      }
      for (let r = 0; r < ROWS; r++) { const v = board[r * COLS + 3]; if (v === me) total += 3; else if (v) total -= 3; }       // the middle column is worth having
      return total;
    },
    wonBy(board, at) {                                  // has the disc just put at `at` made four?
      const me = board[at], r0 = Math.floor(at / COLS), c0 = at % COLS;
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        let run = 1;
        for (const way of [1, -1]) {
          let r = r0 + dr * way, c = c0 + dc * way;
          while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r * COLS + c] === me) { run += 1; r += dr * way; c += dc * way; }
        }
        if (run >= 4) return true;
      }
      return false;
    },
    /** The search: what the board is worth to `me`, who is to move, looking `deep` moves ahead. */
    search(board, me, deep, low, high) {
      this.seen += 1;
      let any = false, best = -1e9;
      for (const col of MIDDLE_FIRST) {
        const row = this.lands(board, col);
        if (row < 0) continue;
        any = true;
        const at = row * COLS + col;
        board[at] = me;
        let worth;
        if (this.wonBy(board, at)) worth = 100000 + deep;                   // sooner is better
        else if (deep <= 1) worth = this.looks(board, me);
        else worth = -this.search(board, -me, deep - 1, -high, -Math.max(low, best));
        board[at] = 0;
        if (worth > best) best = worth;
        if (best >= high) break;
      }
      return any ? best : 0;                            // a full board: a draw
    },
    think(p, level, random) {
      random = random || Math.random;
      const moves = this.moves(p), me = p.turn === 0 ? 1 : -1, board = p.board.slice();
      const makes = (who, col) => { const at = this.lands(board, col) * COLS + col; board[at] = who; const won = this.wonBy(board, at); board[at] = 0; return won; };
      const mine = moves.filter(m => makes(me, m.col)), theirs = moves.filter(m => makes(-me, m.col));
      if (level < 8) {
        const sure = level >= 6;
        if (mine.length && (sure || random() < 0.5)) return pick(mine, random);
        if (theirs.length && (sure || random() < 0.3)) return pick(theirs, random);
        if (sure) {                                     // not a move that hands the other a four on top of it
          const safe = moves.filter(m => { const row = this.lands(board, m.col); if (row < 1) return true; board[row * COLS + m.col] = me; const gives = makes(-me, m.col); board[row * COLS + m.col] = 0; return !gives; });
          if (safe.length) return pick(safe, random);
        }
        return pick(moves, random);
      }
      if (mine.length) return pick(mine, random);
      const plan = this.plan(level);
      let valued = [], best = 0;
      this.seen = 0;
      for (let deep = plan.from; deep <= plan.deep; deep += 2) {
        valued = moves.map(m => {
          const at = this.lands(board, m.col) * COLS + m.col;
          board[at] = me;
          const worth = -this.search(board, -me, deep - 1, -1e9, 1e9);
          board[at] = 0;
          return [worth, m];
        });
        best = Math.max(...valued.map(v => v[0]));
        if (Math.abs(best) > 90000 || this.seen * 30 > plan.most) break;    // the end is in sight, or two moves deeper would be too many positions to look at
      }
      return pick(valued.filter(v => v[0] >= best - plan.loose).map(v => v[1]), random);       // a little chance among moves worth about the same
    },
  };

  // ---- dots and boxes -------------------------------------------------------------------------
  // n boxes a side. Lines are numbered: first the ones lying flat, row by row ((n + 1) rows of n),
  // then the ones standing up (n rows of n + 1). lines[k]: 0 not drawn, 1 or 2 by whom (the
  // first player or the other). boxes[row * n + col]: 0 nobody's, 1 or 2 whose.
  const DotsAndBoxes = {
    LEVELS: [4, 6, 8, 10, 12],
    /** How many boxes a side a level plays on. */
    size(level) { return level <= 5 ? 3 : (level <= 9 ? 4 : 5); },
    start(options) {
      const n = Math.max(2, Math.min(6, (options && options.n) || 3));
      return { n, lines: new Array(2 * n * (n + 1)).fill(0), boxes: new Array(n * n).fill(0), turn: 0 };
    },
    flat(n, row, col) { return row * n + col; },                         // the line over box (row, col); under it is flat(n, row + 1, col)
    upright(n, row, col) { return n * (n + 1) + row * (n + 1) + col; },   // the line left of box (row, col); right of it is upright(n, row, col + 1)
    /** The four lines round a box. */
    round(n, row, col) { return [this.flat(n, row, col), this.flat(n, row + 1, col), this.upright(n, row, col), this.upright(n, row, col + 1)]; },
    /** The boxes a line is a side of (one at the edge, two inside), as [row, col]. */
    beside(n, k) {
      const found = [];
      if (k < n * (n + 1)) { const row = Math.floor(k / n), col = k % n; if (row > 0) found.push([row - 1, col]); if (row < n) found.push([row, col]); }
      else { const j = k - n * (n + 1), row = Math.floor(j / (n + 1)), col = j % (n + 1); if (col > 0) found.push([row, col - 1]); if (col < n) found.push([row, col]); }
      return found;
    },
    drawn(p, row, col) { return this.round(p.n, row, col).filter(k => p.lines[k]).length; },
    over(p) {
      if (p.boxes.some(b => !b)) return null;
      const [a, b] = this.count(p);
      return { winner: a === b ? null : (a > b ? 0 : 1), why: 'count' };
    },
    moves(p) { return this.over(p) ? [] : p.lines.map((v, at) => (v ? null : { at })).filter(Boolean); },
    /** The position after a line is drawn (not asked whether it may be: play() asks). */
    put(p, at) {
      const next = { n: p.n, lines: p.lines.slice(), boxes: p.boxes.slice(), turn: p.turn };
      next.lines[at] = p.turn + 1;
      let made = 0;
      this.beside(p.n, at).forEach(([row, col]) => { if (this.drawn(next, row, col) === 4) { next.boxes[row * p.n + col] = p.turn + 1; made += 1; } });
      if (!made) next.turn = 1 - p.turn;                // a box made: the same player moves again
      return next;
    },
    play(p, move) { legal(this, p, move); return this.put(p, move.at); },
    count(p) { return [p.boxes.filter(b => b === 1).length, p.boxes.filter(b => b === 2).length]; },
    /** The lines that would finish a box now. */
    takes(p) { return this.moves(p).filter(m => this.beside(p.n, m.at).some(([row, col]) => this.drawn(p, row, col) === 3)); },
    /** The lines that neither finish a box nor give one away (no box gets its third side). */
    safe(p) { return this.moves(p).filter(m => this.beside(p.n, m.at).every(([row, col]) => this.drawn(p, row, col) < 2)); },
    /** How many boxes the next player could take in a row from here, taking every one there is. */
    feast(p) {
      let now = p, eaten = 0;
      for (;;) {
        const take = this.takes(now)[0];
        if (!take) return eaten;
        const who = now.turn;
        now = this.put(now, take.at);
        eaten += this.count(now)[who] - this.count(p)[who] - eaten;
      }
    },
    /**
     * The last two boxes of a row that is being eaten: box A has three sides, and the box B on
     * the other side of A's open line has two. Drawing B's far line instead of taking both
     * leaves the two to the other player, who then has to move afterwards. Hands back that
     * far line, or null when this is not such an end.
     */
    lastTwo(p) {
      const n = p.n, open = [];
      for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) if (!p.boxes[row * n + col] && this.drawn(p, row, col) === 3) open.push([row, col]);
      if (open.length !== 1) return null;
      const [row, col] = open[0];
      const gap = this.round(n, row, col).find(k => !p.lines[k]);
      const other = this.beside(n, gap).find(b => b[0] !== row || b[1] !== col);
      if (!other || this.drawn(p, other[0], other[1]) !== 2) return null;
      const far = this.round(n, other[0], other[1]).find(k => !p.lines[k] && k !== gap);
      const beyond = this.beside(n, far).find(b => b[0] !== other[0] || b[1] !== other[1]);
      if (beyond && this.drawn(p, beyond[0], beyond[1]) >= 2) return null;       // the row goes on: these are not its last two
      return { at: far };
    },
    think(p, level, random) {
      random = random || Math.random;
      const moves = this.moves(p), takes = this.takes(p);
      if (level < 6) return takes.length && random() < 0.5 ? pick(takes, random) : pick(moves, random);
      if (takes.length) {
        if (level >= 12) {                              // keep the move: leave the last two, when what would have to be given away next is more than that
          const far = this.lastTwo(p);
          if (far && !this.safe(p).length) {
            let after = p;
            while (this.takes(after).length) after = this.put(after, this.takes(after)[0].at);         // everything taken: what then?
            const next = this.over(after) ? [] : this.moves(after);
            const least = next.length ? Math.min(...next.map(m => this.feast(this.put(after, m.at)))) : 0;
            if (least >= 3) return far;
          }
        }
        return pick(takes, random);
      }
      if (level < 8) return pick(moves, random);
      const safe = this.safe(p);
      if (safe.length) return pick(safe, random);
      if (level < 10) return pick(moves, random);
      const valued = moves.map(m => [this.feast(this.put(p, m.at)), m]);          // a box has to be given: give the fewest
      const least = Math.min(...valued.map(v => v[0]));
      return pick(valued.filter(v => v[0] === least).map(v => v[1]), random);
    },
  };

  return { TicTacToe, FourInARow, DotsAndBoxes, pick, same, legal };
})();
if (typeof window !== 'undefined') window.BoardRules = BoardRules;
if (typeof module !== 'undefined') module.exports = BoardRules;
