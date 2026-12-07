/* OmniDex boardgames.js — the old games of a board and two sides, in QuizDex.
 *
 * Tic-tac-toe, four in a row, checkers, reversi, dots and boxes. Each is played by two people
 * at one screen, a move at a time, or by one against RoboDad, the tablet's own player. Every
 * player plays in the colour they picked; RoboDad is steel grey.
 *
 * One player at a time has the board. Whose turn it is stands lit above it, in that player's
 * colour; after a move by one of two people the board rests for a moment, so that the finger
 * which has just moved cannot make the other's move as well.
 *
 * How well RoboDad plays is set with a slider from 1 to 10, where the players are chosen and
 * above the board (it starts where the player's level puts it, and is kept for that player and
 * that game). Against RoboDad a move can be taken back, and an idea can be asked for.
 *
 * What a position is, which moves there are and how the tablet plays are in boardrules.js,
 * checkers.js and reversi.js. This file is the board, the fingers and the turns: one frame
 * (`run`) that every game is played in, and for each game how its board is drawn and what a
 * tap on it means.
 */
const BoardGames = (function () {
  'use strict';

  const INK = ['#30A7D7', '#FF8A3D'];                  // the two sides' colours in the game being played (set when it starts)
  const DARK = ['#1c6f92', '#b85a1e'];                 // each colour's shade, for a rim
  const BOT = { name: 'RoboDad', avatar: '🤖', bot: true, color: '#B8C4D0' };      // the tablet's own player, steel grey
  /** A colour's darker shade. */
  const shade = ink => '#' + [1, 3, 5].map(at => Math.round(parseInt(ink.slice(at, at + 2), 16) * 0.6).toString(16).padStart(2, '0')).join('');
  /**
   * The level RoboDad makes one move at. Its skill (1 to 10) is laid along the levels at which a
   * game's play changes: 1 is the lowest, 10 the highest, and between two of them it plays the
   * higher one's move as often as its skill is nearer to that one.
   */
  function levelFor(skill, steps, random) {
    if (steps.length < 2) return steps[0];
    const along = (Math.max(1, Math.min(10, skill)) - 1) / 9 * (steps.length - 1), at = Math.min(steps.length - 2, Math.floor(along));
    return (random || Math.random)() < along - at ? steps[at + 1] : steps[at];
  }
  const REST = 380;                                    // ms the board rests between two people's moves
  const THINKS = 520;                                  // ms the tablet takes over a move at least, so that it can be seen to move
  const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
  const line = (c, x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };

  /** A playing piece: a disc of a side's colour, with a rim and a little light on it. */
  function disc(c, x, y, r, side, alpha) {
    if (r <= 0) return;
    c.globalAlpha = alpha === undefined ? 1 : alpha;
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = INK[side]; c.fill();
    c.lineWidth = Math.max(1.5, r * 0.14); c.strokeStyle = DARK[side]; c.stroke();
    c.beginPath(); c.arc(x, y, r * 0.62, 3.6, 5.2); c.lineWidth = Math.max(1, r * 0.1); c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineCap = 'round'; c.stroke();
    c.globalAlpha = 1;
  }
  /** Where an idea is, or a move can be made: a ring that is plainly not a piece. */
  function ring(c, x, y, r, ink, dashed) {
    c.setLineDash(dashed ? [r * 0.5, r * 0.4] : []);
    c.beginPath(); c.arc(x, y, r, 0, 7); c.lineWidth = Math.max(2, r * 0.16); c.strokeStyle = ink; c.stroke();
    c.setLineDash([]);
  }
  /** The first player's cross, the second's ring. */
  function mark(c, x, y, r, side, wide) {
    c.lineCap = 'round'; c.lineWidth = wide; c.strokeStyle = INK[side];
    if (side === 0) { line(c, x - r, y - r, x + r, y + r); line(c, x + r, y - r, x - r, y + r); }
    else { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); }
  }

  // ---- each game: its rules, its board, and what a tap means ------------------------------------
  // draw(c, v): v.W and v.H are the board's size; v.p the position; v.seat[player] the side
  // (0 blue, 1 orange) of the player who moved first or second; v.moves the moves there are;
  // v.sel what is chosen; v.hint a move to show; v.anim { move, before, by, t } while a move is
  // being made; v.done how the game ended; v.mine true while a person may move.
  // tap(v, x, y) hands back { move } to make one, { sel } to choose something, or nothing.
  const GAMES = {};

  GAMES.ttt = {
    rules: () => BoardRules.TicTacToe, rounds: 5, shape: 1, time: () => 200,
    draw(c, v) {
      const u = v.W / 3, edge = u * 0.14;
      c.lineCap = 'round'; c.strokeStyle = '#42536a'; c.lineWidth = Math.max(4, v.W * 0.016);
      for (let k = 1; k < 3; k++) { line(c, k * u, edge, k * u, v.H - edge); line(c, edge, k * u, v.W - edge, k * u); }
      v.p.board.forEach((value, at) => {
        const x = (at % 3 + 0.5) * u, y = (Math.floor(at / 3) + 0.5) * u;
        if (!value) { if (v.hint && v.hint.at === at) ring(c, x, y, u * 0.3, '#ffcb05', true); return; }
        const grow = v.anim && v.anim.move.at === at ? ease(v.anim.t) : 1;
        mark(c, x, y, u * 0.28 * grow, v.seat[value === 1 ? 0 : 1], Math.max(6, v.W * 0.03));
      });
      if (v.done && v.done.line && !v.anim) {
        const a = v.done.line[0], b = v.done.line[2];
        c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = Math.max(5, v.W * 0.02); c.lineCap = 'round';
        line(c, (a % 3 + 0.5) * u, (Math.floor(a / 3) + 0.5) * u, (b % 3 + 0.5) * u, (Math.floor(b / 3) + 0.5) * u);
      }
    },
    tap(v, x, y) {
      const at = Math.min(2, Math.floor(y / (v.H / 3))) * 3 + Math.min(2, Math.floor(x / (v.W / 3)));
      return v.p.board[at] ? null : { move: { at } };
    },
  };

  GAMES.four = {
    rules: () => BoardRules.FourInARow, rounds: 3, shape: 7 / 6,
    time(move, before) { return 240 + 45 * (BoardRules.FourInARow.lands(before.board, move.col) + 1); },
    draw(c, v) {
      const F = BoardRules.FourInARow, u = v.W / 7, r = u * 0.4;
      c.fillStyle = '#1f2d3d'; c.fillRect(0, 0, v.W, v.H);
      const falling = v.anim ? { col: v.anim.move.col, row: F.lands(v.anim.before.board, v.anim.move.col) } : null;
      for (let row = 0; row < 6; row++) {
        for (let col = 0; col < 7; col++) {
          const x = (col + 0.5) * u, y = (row + 0.5) * u, value = v.p.board[row * 7 + col];
          c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#0c131b'; c.fill();
          if (!value || (falling && falling.col === col && falling.row === row)) continue;
          disc(c, x, y, r * 0.94, v.seat[value === 1 ? 0 : 1]);
        }
      }
      if (falling) {                                    // the disc on its way down, with a small bounce at the bottom
        const t = v.anim.t, end = (falling.row + 0.5) * u, fall = t < 0.8 ? Math.pow(t / 0.8, 2) : 1 - 0.06 * Math.sin((t - 0.8) / 0.2 * Math.PI);
        disc(c, (falling.col + 0.5) * u, -u * 0.5 + (end + u * 0.5) * fall, r * 0.94, v.anim.by);
      }
      if (v.hint && !v.anim) { const row = F.lands(v.p.board, v.hint.col); if (row >= 0) ring(c, (v.hint.col + 0.5) * u, (row + 0.5) * u, r * 0.8, '#ffcb05', true); }
      if (v.done && v.done.line && !v.anim) v.done.line.forEach(at => ring(c, (at % 7 + 0.5) * u, (Math.floor(at / 7) + 0.5) * u, r * 0.7, '#ffffff'));
    },
    tap(v, x) {
      const col = Math.max(0, Math.min(6, Math.floor(x / (v.W / 7))));
      return BoardRules.FourInARow.lands(v.p.board, col) < 0 ? null : { move: { col } };
    },
  };

  GAMES.boxes = {
    rules: () => BoardRules.DotsAndBoxes, rounds: 1, shape: 1, counts: true, time: () => 200,
    options: level => ({ n: BoardRules.DotsAndBoxes.size(level) }),
    /** The two dots a line joins, as [x1, y1, x2, y2] on a board W wide. */
    ends(n, k, W) {
      const edge = W * 0.09, u = (W - 2 * edge) / n;
      if (k < n * (n + 1)) { const row = Math.floor(k / n), col = k % n; return [edge + col * u, edge + row * u, edge + (col + 1) * u, edge + row * u]; }
      const j = k - n * (n + 1), row = Math.floor(j / (n + 1)), col = j % (n + 1);
      return [edge + col * u, edge + row * u, edge + col * u, edge + (row + 1) * u];
    },
    draw(c, v) {
      const D = BoardRules.DotsAndBoxes, n = v.p.n, edge = v.W * 0.09, u = (v.W - 2 * edge) / n;
      const fresh = v.anim ? v.anim.move.at : -1;
      v.p.boxes.forEach((owner, at) => {
        if (!owner) return;
        const side = v.seat[owner - 1], x = edge + (at % n) * u, y = edge + Math.floor(at / n) * u;
        const isNew = v.anim && D.beside(n, fresh).some(b => b[0] * n + b[1] === at) && !v.anim.before.boxes[at];
        c.globalAlpha = 0.3 * (isNew ? ease(v.anim.t) : 1);
        c.fillStyle = INK[side]; c.fillRect(x, y, u, u);
        c.globalAlpha = isNew ? ease(v.anim.t) : 1;
        c.font = `800 ${Math.round(u * 0.42)}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK[side];
        c.fillText(v.letters[side], x + u / 2, y + u / 2 + 1);
        c.globalAlpha = 1;
      });
      v.p.lines.forEach((owner, k) => {
        const e = this.ends(n, k, v.W);
        if (!owner) {
          c.lineCap = 'round'; c.setLineDash([2, 9]); c.lineWidth = 3; c.strokeStyle = v.hint && v.hint.at === k ? '#ffcb05' : '#34455a';
          if (v.hint && v.hint.at === k) { c.setLineDash([]); c.lineWidth = Math.max(5, v.W * 0.014); }
          line(c, e[0], e[1], e[2], e[3]); c.setLineDash([]);
          return;
        }
        const t = k === fresh ? ease(v.anim.t) : 1;
        c.lineCap = 'round'; c.lineWidth = Math.max(6, v.W * 0.018); c.strokeStyle = INK[v.seat[owner - 1]];
        line(c, e[0], e[1], e[0] + (e[2] - e[0]) * t, e[1] + (e[3] - e[1]) * t);
      });
      for (let row = 0; row <= n; row++) for (let col = 0; col <= n; col++) { c.beginPath(); c.arc(edge + col * u, edge + row * u, Math.max(5, v.W * 0.014), 0, 7); c.fillStyle = '#e9f1fa'; c.fill(); }
    },
    tap(v, x, y) {
      const n = v.p.n, u = (v.W * 0.82) / n;
      let best = -1, near = u * 0.46;
      v.p.lines.forEach((owner, k) => {
        if (owner) return;
        const e = this.ends(n, k, v.W), far = Math.hypot(x - (e[0] + e[2]) / 2, y - (e[1] + e[3]) / 2);
        if (far < near) { near = far; best = k; }
      });
      return best < 0 ? null : { move: { at: best } };
    },
  };

  GAMES.checkers = {
    rules: () => (typeof CheckersRules !== 'undefined' ? CheckersRules : null), rounds: 1, shape: 1, counts: true,
    time: move => 110 + 170 * move.path.length,
    draw(c, v) {
      const u = v.W / 8, r = u * 0.37, at = sq => [(sq % 8 + 0.5) * u, (Math.floor(sq / 8) + 0.5) * u];
      for (let sq = 0; sq < 64; sq++) { c.fillStyle = (Math.floor(sq / 8) + sq % 8) % 2 ? '#16212d' : '#384a5f'; c.fillRect((sq % 8) * u, Math.floor(sq / 8) * u, u, u); }
      const piece = (value, x, y, alpha) => {
        const side = v.seat[value > 0 ? 0 : 1];
        disc(c, x, y, r, side, alpha);
        if (Math.abs(value) === 2) {                    // a king wears a star
          c.globalAlpha = alpha === undefined ? 1 : alpha;
          c.font = `900 ${Math.round(r * 1.15)}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('★', x, y + r * 0.06);
          c.globalAlpha = 1;
        }
      };
      const board = v.anim ? v.anim.before.board : v.p.board;
      const going = v.anim ? v.anim.move : null;                            // a piece being moved by the game
      const begun = !going && v.sel && v.sel.sofar.length ? v.sel : null;   // a chain of jumps a finger has begun
      const taken = begun ? v.moves.filter(m => m.from === begun.from && begun.sofar.every((s, i) => m.path[i] === s))[0].takes.slice(0, begun.sofar.length) : [];
      board.forEach((value, sq) => {
        if (!value || (going && going.from === sq) || (begun && begun.from === sq)) return;
        const [x, y] = at(sq);
        if (going && going.takes.includes(sq)) { piece(value, x, y, 1 - ease(v.anim.t)); return; }
        piece(value, x, y, taken.includes(sq) ? 0.25 : 1);
      });
      if (going) {                                      // it slides from square to square along its way
        const way = [going.from].concat(going.path), along = v.anim.t * (way.length - 1), k = Math.min(way.length - 2, Math.floor(along)), part = ease(along - k);
        const a = at(way[k]), b = at(way[k + 1]);
        piece(v.anim.before.board[going.from], a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part);
        return;
      }
      if (begun) { const [x, y] = at(begun.sofar[begun.sofar.length - 1]); piece(v.p.board[begun.from], x, y); ring(c, x, y, r * 1.12, '#ffcb05'); }
      if (v.mine) {
        const can = new Set(v.moves.map(m => m.from));
        if (!v.sel) can.forEach(sq => { const [x, y] = at(sq); ring(c, x, y, r * 1.12, 'rgba(255,255,255,0.55)', true); });
        else {
          if (!begun) { const [x, y] = at(v.sel.from); ring(c, x, y, r * 1.12, '#ffcb05'); }
          const next = new Set(v.moves.filter(m => m.from === v.sel.from && v.sel.sofar.every((s, i) => m.path[i] === s)).map(m => m.path[v.sel.sofar.length]));
          next.forEach(sq => { const [x, y] = at(sq); c.beginPath(); c.arc(x, y, u * 0.16, 0, 7); c.fillStyle = '#7ee081'; c.fill(); });
        }
      }
      if (v.hint) { const a = at(v.hint.from), b = at(v.hint.path[v.hint.path.length - 1]); ring(c, a[0], a[1], r * 1.15, '#ffcb05', true); ring(c, b[0], b[1], r * 0.6, '#ffcb05', true); }
    },
    tap(v, x, y) {
      const u = v.W / 8, sq = Math.min(7, Math.floor(y / u)) * 8 + Math.min(7, Math.floor(x / u));
      if (v.sel) {
        const sofar = v.sel.sofar;
        const fits = v.moves.filter(m => m.from === v.sel.from && sofar.every((s, i) => m.path[i] === s) && m.path[sofar.length] === sq);
        const whole = fits.filter(m => m.path.length === sofar.length + 1);
        if (whole.length) return { move: whole[0] };
        if (fits.length) return { sel: { from: v.sel.from, sofar: sofar.concat([sq]) } };      // a chain of jumps, square by square
        if (sofar.length) return { sel: null };                                                // begun and left: begin again
      }
      return { sel: v.moves.some(m => m.from === sq) ? { from: sq, sofar: [] } : null };
    },
    says(v) { return v.moves.length && v.moves[0].takes && v.moves[0].takes.length ? 'A jump has to be taken.' : ''; },
  };

  GAMES.reversi = {
    rules: () => (typeof ReversiRules !== 'undefined' ? ReversiRules : null), rounds: 1, shape: 1, counts: true,
    time: move => (move.pass ? 0 : 420),
    draw(c, v) {
      const u = v.W / 8, r = u * 0.39, at = sq => [(sq % 8 + 0.5) * u, (Math.floor(sq / 8) + 0.5) * u];
      c.fillStyle = '#123a36'; c.fillRect(0, 0, v.W, v.H);
      c.strokeStyle = '#0a2422'; c.lineWidth = 2;
      for (let k = 1; k < 8; k++) { line(c, k * u, 0, k * u, v.H); line(c, 0, k * u, v.W, k * u); }
      const going = v.anim && !v.anim.move.pass ? v.anim.move : null;
      v.p.board.forEach((value, sq) => {
        if (!value) return;
        const [x, y] = at(sq), side = v.seat[value === 1 ? 0 : 1];
        if (going && going.at === sq) { disc(c, x, y, r * ease(v.anim.t), side); return; }
        if (going && going.flips.includes(sq)) {        // turning over: the old colour thins to nothing, the new one widens
          const t = v.anim.t, wide = Math.abs(Math.cos(Math.PI * t));
          c.save(); c.translate(x, y); c.scale(Math.max(0.04, wide), 1); disc(c, 0, 0, r, t < 0.5 ? 1 - side : side); c.restore();
          return;
        }
        disc(c, x, y, r, side);
      });
      if (v.mine && !v.anim) v.moves.forEach(m => { if (!m.pass) { const [x, y] = at(m.at); c.beginPath(); c.arc(x, y, u * 0.12, 0, 7); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fill(); } });
      if (v.hint && !v.hint.pass) { const [x, y] = at(v.hint.at); ring(c, x, y, r * 0.8, '#ffcb05', true); }
    },
    tap(v, x, y) {
      const u = v.W / 8, sq = Math.min(7, Math.floor(y / u)) * 8 + Math.min(7, Math.floor(x / u));
      const move = v.moves.find(m => m.at === sq);
      return move ? { move } : null;
    },
  };

  /** The score kept for a player who played the tablet: a win is 100, a draw 75, a game lost 25, taken over the games played. */
  function points(won, drawn, lost) {
    const played = won + drawn + lost;
    return played ? Math.round((100 * won + 75 * drawn + 25 * lost) / played) : 0;
  }

  /** One of the games, played to its end on the game screen. */
  function run(game, ctx, G) {
    const rules = G.rules();
    const sides = ctx.sides && ctx.sides.length ? ctx.sides.slice(0, 2) : [{ name: ctx.player || 'You', level: ctx.level, avatar: '⭐' }];
    const solo = sides.length < 2;
    const players = solo ? [sides[0], BOT] : sides;      // side 0 and side 1, each in its own colour
    [0, 1].forEach(k => { INK[k] = players[k].color || (k ? '#FF8A3D' : '#30A7D7'); DARK[k] = shade(INK[k]); });
    let skill = solo ? Math.max(1, Math.min(10, sides[0].skill || 5)) : 0;       // how well RoboDad plays, 1 to 10
    const letters = players.map(s => (s.bot ? '🤖' : String(s.name || '?').trim().charAt(0).toUpperCase()));
    const sized = Math.min(...sides.map(s => s.level || ctx.level));
    let round = 0, tally = [0, 0], drawn = 0, starter = 0;
    let position = null, seat = [0, 1], moves = [], history = [], sel = null, hint = null, anim = null, done = null, busy = true;
    let gone = false, frame = 0, W = 300, H = 300, scale = 1;
    const timers = new Set();
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!gone) fn(); }, ms); timers.add(id); };
    game.stop = () => { gone = true; cancelAnimationFrame(frame); timers.forEach(clearTimeout); timers.clear(); window.removeEventListener('resize', fit); };

    ctx.stage.innerHTML = `
      <div class="qg-round qg-board">
        <div class="qg-board-who">${[0, 1].map(k => `
          <div class="qg-board-side" data-side="${k}" style="--mine:${INK[k]}"><span class="qd-av">${players[k].avatar}</span><b>${_esc(players[k].name)}</b><em></em><i></i></div>`).join('')}</div>
        ${solo ? `<label class="qd-skill qg-board-skill"><span>How well RoboDad plays</span><input type="range" min="1" max="10" step="1" value="${skill}"><b>${skill}</b></label>` : ''}
        <div class="qg-board-sheet"><canvas class="qg-canvas" aria-label="The board"></canvas></div>
        <div class="qg-foot"><div class="qg-say" aria-live="polite"></div>
          ${solo ? '<button type="button" class="qg-again" data-do="back">↶ Take back</button><button type="button" class="qg-watch" data-do="idea">💡 Idea</button>' : ''}
          <button type="button" class="quiz-big" data-do="next" hidden>Next game ›</button></div>
      </div>`;
    const root = ctx.stage.querySelector('.qg-board');
    const sheet = root.querySelector('.qg-board-sheet'), canvas = root.querySelector('canvas'), pen = canvas.getContext('2d');
    const say = root.querySelector('.qg-say');
    const $ = found => root.querySelector(found);

    const sideOf = player => seat[player];               // the player who moves first (0) or second (1) in this game → blue (0) or orange (1)
    const turn = () => sideOf(position.turn);
    const isBot = side => !!players[side].bot;
    const named = side => players[side].name;
    const view = () => ({ W, H, p: position, seat, moves, sel, hint, anim, done, letters, mine: !busy && !done && !anim && !isBot(turn()) });

    function draw() {
      if (gone || !position) return;
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      pen.globalAlpha = 1; pen.setLineDash([]);
      pen.fillStyle = '#101a26'; pen.fillRect(0, 0, W, H);
      G.draw(pen, view());
    }
    /** The board is as big as the room there is: as wide as the screen, or as tall as what is left between the names and the buttons. */
    function fit() {
      if (gone) return;
      const slider = $('.qg-board-skill');
      const room = ctx.stage.clientHeight - $('.qg-board-who').offsetHeight - (slider ? slider.offsetHeight + 8 : 0) - root.querySelector('.qg-foot').offsetHeight - 30;
      W = Math.floor(Math.max(200, Math.min(ctx.stage.clientWidth - 6, Math.max(200, room) * G.shape)));
      H = Math.floor(W / G.shape);
      sheet.style.width = W + 'px'; sheet.style.height = H + 'px';
      scale = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
      draw();
    }
    window.addEventListener('resize', fit);

    function refresh() {
      sheet.dataset.at = JSON.stringify({ p: position, seat, round, busy, done, hint, sel, tally, drawn, skill, ink: INK.slice() });      // what is on the board, for a check to read
      const lit = done ? (done.winner === null ? -1 : sideOf(done.winner)) : turn();
      const has = G.counts ? rules.count(position) : null;
      [0, 1].forEach(side => {
        const el = $(`.qg-board-side[data-side="${side}"]`);
        el.classList.toggle('turn', side === lit);
        el.classList.toggle('won', !!done && side === lit);
        el.querySelector('em').textContent = has ? String(has[seat.indexOf(side)]) : '';
        el.querySelector('i').textContent = G.rounds > 1 ? '●'.repeat(tally[side]) : '';
      });
      if (solo) {
        $('[data-do="back"]').disabled = busy || !!done || !history.some(h => h.by === 0);
        $('[data-do="idea"]').disabled = busy || !!done || isBot(turn());
      }
      $('[data-do="next"]').hidden = !done;
      if (done) return;
      const extra = !busy && G.says ? G.says(view()) : '';
      const whose = isBot(turn()) ? 'RoboDad is thinking…' : (solo ? 'Your turn.' : `${players[turn()].name}'s turn.`);
      say.textContent = (G.rounds > 1 ? `Game ${round} of ${G.rounds}. ` : '') + whose + (extra ? ' ' + extra : '');
    }

    /** A move is shown being made, and then the game goes on. */
    function animate(move, before, by, then) {
      const ms = G.time(move, before);
      if (!ms) { anim = null; draw(); then(); return; }
      const began = performance.now();
      anim = { move, before, by, t: 0 };
      const tick = now => {
        if (gone) return;
        anim.t = Math.min(1, (now - began) / ms);
        draw();
        if (anim.t < 1) { frame = requestAnimationFrame(tick); return; }
        anim = null; draw(); then();
      };
      frame = requestAnimationFrame(tick);
    }

    function commit(move) {
      const before = position, by = turn();
      history.push({ position: before, by });
      position = rules.play(position, move);
      moves = rules.moves(position);
      sel = null; hint = null; busy = true;
      if (!move.pass) ctx.pop();
      refresh();
      animate(move, before, by, () => {
        const over = rules.over(position);
        if (over) { finish(over); return; }
        if (!solo && turn() !== by) later(step, REST); else step();      // two people: the board rests before the other's finger counts
      });
    }

    /** Whose move it is now, and what has to happen for it. */
    function step() {
      if (gone) return;
      const over = rules.over(position);
      if (over) { finish(over); return; }
      moves = rules.moves(position);
      if (moves.length === 1 && moves[0].pass) {                         // nothing this side can do: the turn passes
        busy = true; refresh();
        say.textContent = `${named(turn())} cannot move, so the turn passes.`;
        later(() => commit(moves[0]), 1300);
        return;
      }
      if (isBot(turn())) {
        busy = true; refresh(); draw();
        later(() => commit(rules.think(position, levelFor(skill, game.steps, Math.random), Math.random)), THINKS);
        return;
      }
      busy = false; refresh(); draw();
    }

    function finish(over) {
      done = over; busy = true;
      const winner = over.winner === null ? null : sideOf(over.winner);
      if (winner === null) drawn += 1; else tally[winner] += 1;
      const words = winner === null ? 'A draw.' : (isBot(winner) ? 'RoboDad wins this one.' : (solo ? 'You win!' : `${players[winner].name} wins!`));
      ctx.sound(winner === null || !isBot(winner));
      refresh(); draw();
      say.textContent = words + (G.counts && over.why === 'count' ? ` ${rules.count(position).slice().sort((a, b) => b - a).join(' to ')}.` : '');
      ctx.say(winner === null ? 'It is a draw.' : words);
      $('[data-do="next"]').textContent = round >= G.rounds ? 'See the result' : 'Next game ›';
    }

    function begin() {
      round += 1;
      seat = starter === 0 ? [0, 1] : [1, 0];           // who moves first changes from game to game
      position = rules.start(G.options ? G.options(sized) : undefined);
      moves = rules.moves(position);
      history = []; sel = null; hint = null; anim = null; done = null; busy = true;
      fit();
      refresh();
      ctx.say(solo ? (isBot(turn()) ? 'RoboDad starts.' : 'You start.') : `${players[turn()].name} starts.`);
      later(step, 350);
    }

    canvas.addEventListener('pointerup', event => {
      if (gone || busy || done || anim || isBot(turn())) return;
      const b = canvas.getBoundingClientRect();
      const got = G.tap(view(), (event.clientX - b.left) / b.width * W, (event.clientY - b.top) / b.height * H);
      if (!got) return;
      if (got.move) { commit(got.move); return; }
      if ('sel' in got) { sel = got.sel; hint = null; refresh(); draw(); }
    });
    const act = {
      next: () => {
        if (!done) return;
        if (round < G.rounds) { starter = 1 - starter; begin(); return; }
        if (solo) ctx.finish(points(tally[0], drawn, tally[1])); else ctx.finishDuel(tally, round);
      },
      back: () => {                                     // against the tablet: back to before the player's last move
        if (busy || done) return;
        let to = null;
        while (history.length) { const was = history.pop(); if (was.by === 0) { to = was; break; } }
        if (!to) return;
        position = to.position; moves = rules.moves(position); sel = null; hint = null;
        refresh(); draw();
      },
      idea: () => {
        if (busy || done || isBot(turn())) return;
        hint = rules.think(position, 14, Math.random);
        sel = null; refresh(); draw();
      },
    };
    root.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => act[b.dataset.do]()));
    const strength = root.querySelector('.qg-board-skill input');
    if (strength) strength.addEventListener('input', () => {             // RoboDad plays better or less well from its next move on
      skill = ctx.setSkill ? ctx.setSkill(Number(strength.value)) : Number(strength.value);
      root.querySelector('.qg-board-skill b').textContent = String(skill);
    });

    ctx.ahead(['You start.', 'RoboDad starts.', 'You win!', 'RoboDad wins this one.', 'It is a draw.'].concat(sides.map(s => `${s.name} starts.`), sides.map(s => `${s.name} wins!`)));
    requestAnimationFrame(() => { if (!gone) begin(); });
  }

  const LIST = [
    { id: 'ttt', title: 'Tic-Tac-Toe', icon: '⭕', min: 3, steps: [3, 5, 7, 9], blurb: 'Three in a row wins. Two players in turns, or one against RoboDad.' },
    { id: 'four', title: 'Four in a Row', icon: '🟡', min: 4, steps: [4, 6, 8, 10, 12], blurb: 'Drop a disc into a column. Four in a line wins: across, up or slanting.' },
    { id: 'boxes', title: 'Dots and Boxes', icon: '🔲', min: 4, steps: [4, 6, 8, 10, 12], blurb: 'Draw a line between two dots. Close a box and it is yours, and you go again.' },
    { id: 'checkers', title: 'Checkers', icon: '🔴', min: 5, blurb: 'Jump over the other side and take its pieces. Reach the far row for a king.' },
    { id: 'reversi', title: 'Reversi', icon: '⚫', min: 5, blurb: 'Trap the other side between two of yours, and what is trapped turns your colour.' },
  ];
  LIST.forEach(g => {
    const G = GAMES[g.id], rules = G.rules();
    if (!rules) return;                                  // (its rules are in a file that is not there)
    const steps = g.steps || [g.min].concat((rules.LEVELS || []).filter(l => l > g.min));
    QuizDex.register({
      id: g.id, title: g.title, icon: g.icon, subject: 'numbers', min: g.min, max: 14, steps, two: true, solo: true, alone: BOT.name, blurb: g.blurb,
      start(ctx) { run(this, ctx, G); },
    });
  });

  return { GAMES, LIST, BOT, points, levelFor, shade, disc, ring, mark };
})();
window.BoardGames = BoardGames;
