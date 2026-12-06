/* OmniDex duelgames.js — QuizDex's games for two, drawn with a finger.
 *
 *   Trace Race    each player writes a letter or number; the first to finish takes the round.
 *   Dot Dash      join the dots in order to draw a picture; the first to finish takes it.
 *   Paint Battle  one sheet, two colours, a few seconds: who covers more of it?
 *
 * The two sides of a game do not have to be the same age. Each side plays at its own player's
 * level: in Trace Race a small child gets big easy letters with arrows while a grown-up gets
 * small ones without; in Dot Dash one counts 1, 2, 3 while the other counts in sevens; in
 * Paint Battle the younger hand holds the wider brush.
 *
 * A game here is handed ctx.sides ([{ name, level, avatar }]) and ends with
 * ctx.finishDuel([wins of the first, wins of the second], rounds). Dot Dash can also be played
 * by one player; then it ends like any other game, with ctx.finish(score).
 */
(function () {
  'use strict';

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const COLORS = ['#30A7D7', '#FF8A3D'];              // the first player's colour, the second's

  /** The two halves of the screen, one for each side. `body(side, i)` gives what is inside one. */
  function halves(ctx, rounds, wins, body) {
    return `<div class="qg-duel ${ctx.sides.length < 2 ? 'alone' : ''}">${ctx.sides.map((s, i) => `
      <div class="qg-side" data-side="${i}" style="--mine:${COLORS[i]}">
        <div class="qg-side-head"><span class="qd-av">${s.avatar}</span><b>${_esc(s.name)}</b>
          <span class="qg-wins" aria-label="${wins[i]} won">${Array.from({ length: rounds }, (_, k) => `<i class="${k < wins[i] ? 'won' : ''}"></i>`).join('')}</span></div>
        <div class="qg-side-body">${body(s, i)}</div>
        <div class="qg-side-note" aria-live="polite"></div>
      </div>`).join('')}
      <div class="qg-count" hidden></div>
    </div>`;
  }

  /** Three, two, one, go: so both begin together. Resolves false if the game was left meanwhile. */
  async function countdown(ctx) {
    const el = ctx.stage.querySelector('.qg-count');
    if (!el) return ctx.alive();
    el.hidden = false;
    for (const word of ['3', '2', '1', 'Go!']) {
      if (!ctx.alive()) return false;
      el.textContent = word;
      el.classList.remove('beat');
      void el.offsetWidth;                             // so the beat plays again for each number
      el.classList.add('beat');
      ctx.pop();
      if (word === '3') ctx.say('Ready? Three, two, one, go!');
      await wait(word === 'Go!' ? 450 : 720);
    }
    el.hidden = true;
    return ctx.alive();
  }

  function note(ctx, i, text, cls) {
    const el = ctx.stage.querySelector(`.qg-side[data-side="${i}"] .qg-side-note`);
    if (el) { el.textContent = text; el.className = 'qg-side-note ' + (cls || ''); }
  }

  // ==========================================================================
  // TRACE RACE
  // ==========================================================================
  QuizDex.register({
    id: 'race', title: 'Trace Race', icon: '🏁', subject: 'letters', min: 3, max: 14, two: true,
    blurb: 'A letter each. Start at the green dot, follow the arrows. Who writes theirs first?',
    start(ctx) {
      const rounds = 5, wins = [0, 0];
      // past the letters' own top level the pool stays, the line gets narrower and the arrows are gone
      const hows = ctx.sides.map(s => {
        const how = QuizGames.tracing(Math.min(s.level, 6));
        return s.level > 6 ? Object.assign({}, how, { tol: 8, stray: 10, arrows: false }) : how;
      });
      let pads = [], timer = 0, round = 0;
      this.stop = () => { clearTimeout(timer); pads.forEach(p => p.destroy()); pads = []; };

      const next = async () => {
        clearTimeout(timer);
        pads.forEach(p => p.destroy());
        pads = [];
        if (!ctx.alive()) return;
        if (round >= rounds) return ctx.finishDuel(wins, rounds);
        // a letter each, of about the same length, so that neither has further to go
        const first = pick(hows[0].pool.filter(g => Strokes.has(g)));
        const length = Strokes.shape(first).total;
        const others = hows[1].pool.filter(g => Strokes.has(g) && g !== first);
        const second = others.slice().sort((a, b) => Math.abs(Strokes.shape(a).total - length) - Math.abs(Strokes.shape(b).total - length)).slice(0, 5);
        const glyphs = [first, pick(second)];
        ctx.stage.innerHTML = ctx.head(round, rounds, wins[0] + wins[1]) +
          halves(ctx, rounds, wins, (s, i) => `<div class="qg-trace"><canvas class="qg-canvas" width="480" height="480" aria-label="${_esc(s.name)}: ${_esc(QuizGames.glyphName(glyphs[i]))}"></canvas></div>`);
        let winner = -1, finished = 0;
        const over = () => {
          clearTimeout(timer);
          pads.forEach(p => p.shut());
          timer = setTimeout(() => { round += 1; next(); }, 1300);
        };
        pads = ctx.sides.map((s, i) => {
          const pad = Strokes.pad(ctx.stage.querySelector(`.qg-side[data-side="${i}"] canvas`), {
            tol: hows[i].tol, stray: hows[i].stray, arrows: hows[i].arrows, numbers: true,
            onStroke() { ctx.pop(); },
            onDone() {
              finished += 1;
              if (winner < 0) {
                winner = i;
                wins[i] += 1;
                ctx.sound(true);
                note(ctx, i, 'First! 🏁', 'won');
                const pips = ctx.stage.querySelectorAll(`.qg-side[data-side="${i}"] .qg-wins i`);
                if (pips[wins[i] - 1]) pips[wins[i] - 1].classList.add('won');
                ctx.say(`${s.name} is first!`);
                note(ctx, 1 - i, 'Keep going, finish yours!');
                timer = setTimeout(over, 9000);            // the other may still finish theirs
              } else {
                note(ctx, i, 'Finished! 👏');
              }
              if (finished >= 2) over();
            },
          });
          pad.set(glyphs[i]);
          pad.shut();
          note(ctx, i, QuizGames.glyphName(glyphs[i]));
          return pad;
        });
        if (!(await countdown(ctx))) return;
        pads.forEach(p => p.open());
      };
      next();
    },
  });

  // ==========================================================================
  // DOT DASH — pictures as dots on a page 100 wide and 100 tall, in the order they are joined.
  // Every picture is one line that ends where it began.
  // ==========================================================================
  const spikes = (n, far, near, turn) => Array.from({ length: n * 2 }, (_, i) => {
    const a = (turn + i * 180 / n) * Math.PI / 180, r = i % 2 ? near : far;
    return [Math.round(50 + r * Math.cos(a)), Math.round(50 + r * Math.sin(a))];
  });
  const PICTURES = [
    ['a house', '🏠', [[18, 90], [18, 46], [50, 14], [82, 46], [82, 90]]],
    ['a kite', '🪁', [[50, 8], [80, 40], [50, 92], [20, 40]]],
    ['an arrow', '⬆️', [[50, 8], [86, 46], [63, 46], [63, 92], [37, 92], [37, 46], [14, 46]]],
    ['a crown', '👑', [[14, 84], [10, 28], [30, 54], [50, 18], [70, 54], [90, 28], [86, 84]]],
    ['a bolt of lightning', '⚡', [[60, 6], [22, 52], [46, 52], [34, 94], [80, 40], [54, 40], [74, 6]]],
    ['a fish', '🐟', [[8, 50], [32, 26], [62, 30], [76, 43], [94, 26], [94, 74], [76, 57], [62, 70], [32, 74]]],
    ['a cat', '🐱', [[18, 10], [34, 30], [66, 30], [82, 10], [86, 58], [68, 84], [50, 92], [32, 84], [14, 58]]],
    ['a star', '⭐', spikes(5, 44, 18, -90)],
    ['a rocket', '🚀', [[50, 6], [66, 28], [66, 62], [84, 86], [64, 78], [58, 92], [42, 92], [36, 78], [16, 86], [34, 62], [34, 28]]],
    ['a heart', '❤️', [[50, 90], [18, 58], [10, 38], [16, 22], [30, 14], [43, 20], [50, 32], [57, 20], [70, 14], [84, 22], [90, 38], [82, 58]]],
    ['a tree', '🌲', [[50, 6], [70, 30], [58, 30], [78, 54], [62, 54], [86, 80], [57, 80], [57, 94], [43, 94], [43, 80], [14, 80], [38, 54], [22, 54], [42, 30], [30, 30]]],
    ['the sun', '☀️', spikes(8, 44, 28, -90)],
    ['a castle', '🏰', [[10, 92], [10, 28], [26, 28], [26, 44], [42, 44], [42, 14], [58, 14], [58, 44], [74, 44], [74, 28], [90, 28], [90, 92], [62, 92], [62, 66], [38, 66], [38, 92]]],
    ['a snowflake', '❄️', spikes(10, 44, 22, -90)],
  ];
  /** How a level plays Dot Dash: how many dots, what is written on them, and how soon the next one is shown. */
  function dotting(L) {
    if (L <= 3) return { dots: [4, 7], steps: [1], hint: 0, rule: 'Count: 1, 2, 3…' };
    if (L === 4) return { dots: [5, 10], steps: [1], hint: 2500, rule: 'Count: 1, 2, 3…' };
    if (L === 5) return { dots: [7, 12], steps: [1], hint: 5000, rule: 'Count: 1, 2, 3…' };
    if (L <= 7) return { dots: [10, 20], steps: [1, 2], hint: 9000, rule: '' };
    if (L <= 9) return { dots: [9, 20], steps: [2, 5, 10], hint: 0, rule: '' };
    return { dots: [9, 20], steps: [3, 4, 6, 7, 8, 9], hint: 0, rule: '' };
  }
  const ruleOf = step => (step === 1 ? 'Count: 1, 2, 3…' : `Count in ${step}s: ${step}, ${step * 2}, ${step * 3}…`);

  /** One player's sheet of dots. `opts`: { step, hint, color, onDot(i), onWrong(), onDone() } */
  function sheet(canvas, picture, opts) {
    const c = canvas.getContext('2d'), S = canvas.width, k = S / 100;
    const pts = picture[2], n = pts.length;
    const mid = [pts.reduce((sum, p) => sum + p[0], 0) / n, pts.reduce((sum, p) => sum + p[1], 0) / n];
    let at = 0, wrong = -1, wrongAt = 0, done = false, shut = false, alive = true, idle = Date.now(), frame = 0, finger = null;

    // Where each dot's number goes: beside its dot, on the sheet, and as clear of the other dots as
    // there is room for (a number that sits between two dots could belong to either). Of two
    // places as clear as each other, the one further from the middle of the picture.
    const labels = pts.map((p, i) => {
      let best = null;
      for (let a = 0; a < 16; a++) {
        const q = [p[0] + 9 * Math.cos(a * Math.PI / 8), p[1] + 9 * Math.sin(a * Math.PI / 8)];
        if (q[0] < 6 || q[0] > 94 || q[1] < 6 || q[1] > 95) continue;
        const clear = Math.min(...pts.map((o, j) => (j === i ? 99 : Math.hypot(o[0] - q[0], o[1] - q[1]))));
        const score = Math.min(clear, 15) + Math.hypot(q[0] - mid[0], q[1] - mid[1]) / 100;
        if (!best || score > best[2]) best = [q[0], q[1], score];
      }
      return best || [p[0], Math.min(94, p[1] + 9), 0];
    });

    function paint() {
      frame = 0;
      if (!alive) return;
      c.clearRect(0, 0, S, S);
      c.lineCap = 'round'; c.lineJoin = 'round';
      if (done) {                                        // the picture, coloured in
        c.beginPath();
        pts.forEach((p, i) => (i ? c.lineTo(p[0] * k, p[1] * k) : c.moveTo(p[0] * k, p[1] * k)));
        c.closePath();
        c.fillStyle = opts.color; c.globalAlpha = 0.28; c.fill(); c.globalAlpha = 1;
        c.strokeStyle = opts.color; c.lineWidth = 2.6 * k; c.stroke();
        c.font = `${24 * k}px system-ui, "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(picture[1], mid[0] * k, mid[1] * k);
        return;
      }
      if (at > 1) {                                      // the lines drawn so far
        c.beginPath();
        for (let i = 0; i < at; i++) (i ? c.lineTo(pts[i][0] * k, pts[i][1] * k) : c.moveTo(pts[i][0] * k, pts[i][1] * k));
        c.strokeStyle = opts.color; c.lineWidth = 2.2 * k; c.stroke();
      }
      const showNext = opts.hint === 0 ? false : Date.now() - idle > opts.hint;
      const beat = (Date.now() % 1000) / 1000;
      pts.forEach((p, i) => {
        const joined = i < at, next = i === at;
        if (next && (showNext || opts.always)) {
          c.beginPath(); c.arc(p[0] * k, p[1] * k, (5 + 4 * beat) * k, 0, 7);
          c.strokeStyle = `rgba(74,222,128,${0.8 * (1 - beat)})`; c.lineWidth = 1.2 * k; c.stroke();
        }
        c.beginPath(); c.arc(p[0] * k, p[1] * k, (joined ? 2.2 : 3.2) * k, 0, 7);
        c.fillStyle = i === wrong && Date.now() - wrongAt < 500 ? '#f87171' : (joined ? opts.color : '#e9edf3');
        c.fill();
        // the number sits on the outer side of its dot, away from the middle of the picture
        const lx = labels[i][0], ly = labels[i][1];
        c.font = `bold ${(String(opts.step * n).length > 2 ? 5.4 : 6.6) * k}px system-ui, "Segoe UI", Roboto, Arial, sans-serif`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = joined ? 'rgba(255,255,255,0.35)' : '#fff';
        c.fillText(String(opts.step * (i + 1)), lx * k, ly * k);
      });
      frame = setTimeout(() => { frame = 0; paint(); }, 90);
    }
    const repaint = () => { if (frame) clearTimeout(frame); paint(); };

    function touch(event, tap) {
      const box = canvas.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width * 100, y = (event.clientY - box.top) / box.height * 100;
      let near = -1, best = 9;                            // the dot under the finger, if any
      pts.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < best && i >= at) { best = d; near = i; } });
      if (near < 0) return;
      if (near === at) {
        at += 1; idle = Date.now(); wrong = -1;
        if (opts.onDot) opts.onDot(at);
        if (at >= n) { done = true; repaint(); if (opts.onDone) opts.onDone(); return; }
      } else if (tap && near !== wrong) {                 // a dot out of turn: only a fresh touch counts as a miss
        wrong = near; wrongAt = Date.now(); idle = Date.now() - 1e6;
        if (opts.onWrong) opts.onWrong();
      }
      repaint();
    }
    const down = event => {
      if (shut || done) return;
      event.preventDefault();
      finger = event.pointerId;
      try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not held */ }
      touch(event, true);
    };
    const move = event => { if (finger === event.pointerId && !shut && !done) { event.preventDefault(); touch(event, false); } };
    const up = event => { if (finger === event.pointerId) finger = null; };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    paint();
    return {
      shut() { shut = true; }, open() { shut = false; idle = Date.now(); },
      get at() { return at; }, get done() { return done; },
      destroy() {
        alive = false; if (frame) clearTimeout(frame);
        canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
        canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
      },
    };
  }

  QuizDex.register({
    id: 'dots', title: 'Dot Dash', icon: '✨', subject: 'numbers', min: 3, max: 14, two: true, solo: true,
    blurb: 'Join the dots in order and a picture appears. Count in ones, or in fives, or in sevens.',
    start(ctx) {
      const alone = ctx.sides.length < 2;
      const rounds = alone ? 4 : 3, wins = [0, 0];
      const hows = ctx.sides.map(s => dotting(s.level));
      // a picture both sides can do: as many dots as the side that can take fewer
      const most = Math.min(...hows.map(h => h.dots[1])), least = Math.min(...hows.map(h => h.dots[0]));
      const fit = PICTURES.filter(p => p[2].length >= least && p[2].length <= most);
      const order = fit.slice().sort(() => Math.random() - 0.5);
      let sheets = [], timer = 0, round = 0, right = 0, missed = 0;
      this.stop = () => { clearTimeout(timer); sheets.forEach(s => s.destroy()); sheets = []; };

      const next = async () => {
        clearTimeout(timer);
        sheets.forEach(s => s.destroy());
        sheets = [];
        if (!ctx.alive()) return;
        if (round >= rounds) return alone ? ctx.finish(100 * right / Math.max(1, right + missed)) : ctx.finishDuel(wins, rounds);
        const picture = order[round % order.length];
        const steps = hows.map(h => pick(h.steps));
        ctx.stage.innerHTML = ctx.head(round, rounds, alone ? round : wins[0] + wins[1]) +
          halves(ctx, rounds, wins, (s, i) => `<div class="qg-trace qg-dots"><canvas class="qg-canvas" width="480" height="480" aria-label="${_esc(s.name)}: dots to join, ${picture[2].length} of them"></canvas></div>`);
        let winner = -1, finished = 0;
        const over = () => {
          clearTimeout(timer);
          sheets.forEach(s => s.shut());
          timer = setTimeout(() => { round += 1; next(); }, 1700);
        };
        sheets = ctx.sides.map((s, i) => {
          note(ctx, i, ruleOf(steps[i]));
          const one = sheet(ctx.stage.querySelector(`.qg-side[data-side="${i}"] canvas`), picture, {
            step: steps[i], hint: hows[i].hint, always: s.level <= 3, color: COLORS[i],
            onDot(at) {
              right += 1;
              ctx.pop();
              if (s.level <= 5) ctx.say(String(steps[i] * at), { rate: 1 });   // a small child hears each number as it is joined
            },
            onWrong() { missed += 1; ctx.sound(false); note(ctx, i, `Not yet: find ${steps[i] * (one.at + 1)}`, 'miss'); },
            onDone() {
              finished += 1;
              if (alone) { ctx.sound(true); note(ctx, i, `It is ${picture[0]}! ${picture[1]}`, 'won'); ctx.say(`It is ${picture[0]}!`); return over(); }
              if (winner < 0) {
                winner = i;
                wins[i] += 1;
                ctx.sound(true);
                note(ctx, i, `First! It is ${picture[0]} ${picture[1]}`, 'won');
                const pips = ctx.stage.querySelectorAll(`.qg-side[data-side="${i}"] .qg-wins i`);
                if (pips[wins[i] - 1]) pips[wins[i] - 1].classList.add('won');
                ctx.say(`${s.name} is first! It is ${picture[0]}.`);
                note(ctx, 1 - i, 'Keep going, finish yours!');
                timer = setTimeout(over, 12000);
              } else {
                note(ctx, i, `Finished! ${picture[1]}`);
              }
              if (finished >= 2) over();
            },
          });
          one.shut();
          return one;
        });
        if (alone) { sheets[0].open(); ctx.say(steps[0] === 1 ? 'Join the dots. Start at number 1.' : `Join the dots. Count in ${steps[0]}s.`); return; }
        if (!(await countdown(ctx))) return;
        sheets.forEach(s => s.open());
      };
      next();
    },
  });

  // ==========================================================================
  // PAINT BATTLE — one sheet, a colour each. A finger that goes down on the left half paints the
  // first player's colour, on the right half the second's; after that it may go anywhere, and
  // paint over the other colour. The sheet is counted on a board of small squares.
  // ==========================================================================
  const COLS = 60, ROWS = 48;
  const paintFor = { seconds: 15 };                  // how long a round of painting lasts
  /** The younger the hand, the wider the brush (in squares of the board). */
  const brush = L => (L <= 4 ? 5.2 : (L <= 6 ? 4.2 : (L <= 9 ? 3.4 : 2.8)));

  QuizDex.register({
    id: 'paint', title: 'Paint Battle', icon: '🎨', subject: 'world', min: 3, max: 14, two: true,
    blurb: 'One sheet, two colours, fifteen seconds. Paint over each other: who covers more?',
    start(ctx) {
      const rounds = 3, wins = [0, 0];
      let timer = 0, tick = 0, round = 0, stopRound = null;
      this.stop = () => { clearTimeout(timer); clearInterval(tick); if (stopRound) stopRound(); };

      const next = async () => {
        clearTimeout(timer); clearInterval(tick);
        if (stopRound) { stopRound(); stopRound = null; }
        if (!ctx.alive()) return;
        if (round >= rounds) return ctx.finishDuel(wins, rounds);
        ctx.stage.innerHTML = ctx.head(round, rounds, wins[0] + wins[1]) +
          `<div class="qg-round qg-paint">
             <div class="qg-paint-names">${ctx.sides.map((s, i) => `<div style="--mine:${COLORS[i]}"><span class="qd-av">${s.avatar}</span><b>${_esc(s.name)}</b><span class="qg-wins">${Array.from({ length: rounds }, (_, k) => `<i class="${k < wins[i] ? 'won' : ''}"></i>`).join('')}</span><em data-share="${i}">0%</em></div>`).join('')}</div>
             <div class="qg-paint-sheet"><canvas class="qg-canvas" width="${COLS * 10}" height="${ROWS * 10}" aria-label="The sheet to paint: the left half starts ${_esc(ctx.sides[0].name)}'s colour, the right half ${_esc(ctx.sides[1].name)}'s"></canvas><div class="qg-count" hidden></div></div>
             <div class="qg-bar"><i style="width:100%"></i></div>
             <div class="qg-say" aria-live="polite">Start on your own side, then paint anywhere.</div>
           </div>`;
        const canvas = ctx.stage.querySelector('canvas'), c = canvas.getContext('2d');
        const bar = ctx.stage.querySelector('.qg-bar i'), line = ctx.stage.querySelector('.qg-say');
        const cell = canvas.width / COLS;
        const board = new Uint8Array(COLS * ROWS);          // 0 nobody's, 1 the first player's, 2 the second's
        const count = [0, 0, 0];
        const fingers = new Map();                           // which finger paints for whom, and where it was
        let open = false;
        c.fillStyle = '#12161c'; c.fillRect(0, 0, canvas.width, canvas.height);
        c.strokeStyle = 'rgba(255,255,255,0.18)'; c.setLineDash([8, 10]); c.lineWidth = 2;
        c.beginPath(); c.moveTo(canvas.width / 2, 0); c.lineTo(canvas.width / 2, canvas.height); c.stroke(); c.setLineDash([]);

        const dab = (who, x, y) => {                         // one dab of the brush, in squares
          const r = brush(ctx.sides[who].level);
          for (let yy = Math.max(0, Math.floor(y - r)); yy <= Math.min(ROWS - 1, Math.ceil(y + r)); yy++) {
            for (let xx = Math.max(0, Math.floor(x - r)); xx <= Math.min(COLS - 1, Math.ceil(x + r)); xx++) {
              if ((xx + 0.5 - x) ** 2 + (yy + 0.5 - y) ** 2 > r * r) continue;
              const i = yy * COLS + xx, was = board[i];
              if (was === who + 1) continue;
              if (was) count[was] -= 1;
              board[i] = who + 1; count[who + 1] += 1;
            }
          }
          c.beginPath(); c.arc(x * cell, y * cell, r * cell, 0, 7); c.fillStyle = COLORS[who]; c.fill();
        };
        const stroke = (who, from, to) => {
          const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 1.2));
          for (let s = 1; s <= steps; s++) dab(who, from[0] + (to[0] - from[0]) * s / steps, from[1] + (to[1] - from[1]) * s / steps);
        };
        const place = event => {
          const box = canvas.getBoundingClientRect();
          return [(event.clientX - box.left) / box.width * COLS, (event.clientY - box.top) / box.height * ROWS];
        };
        const shares = () => {
          const all = Math.max(1, count[1] + count[2]);
          const a = Math.round(100 * count[1] / all);
          return count[1] + count[2] ? [a, 100 - a] : [0, 0];
        };
        const show = () => { const s = shares(); ctx.stage.querySelectorAll('[data-share]').forEach((el, i) => { el.textContent = s[i] + '%'; }); };
        const down = event => {
          if (!open) return;
          event.preventDefault();
          const p = place(event);
          fingers.set(event.pointerId, { who: p[0] < COLS / 2 ? 0 : 1, at: p });
          try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not held */ }
          dab(fingers.get(event.pointerId).who, p[0], p[1]);
        };
        const move = event => {
          const f = fingers.get(event.pointerId);
          if (!open || !f) return;
          event.preventDefault();
          const p = place(event);
          stroke(f.who, f.at, p);
          f.at = p;
        };
        const up = event => fingers.delete(event.pointerId);
        canvas.addEventListener('pointerdown', down);
        canvas.addEventListener('pointermove', move);
        canvas.addEventListener('pointerup', up);
        canvas.addEventListener('pointercancel', up);
        stopRound = () => {
          open = false;
          canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
          canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
        };

        if (!(await countdown(ctx))) return;
        open = true;
        const began = Date.now(), length = paintFor.seconds;
        tick = setInterval(() => {
          if (!ctx.alive()) { clearInterval(tick); return; }
          const left = Math.max(0, length * 1000 - (Date.now() - began));
          bar.style.width = (left / (length * 10)) + '%';
          show();
          if (left > 0) return;
          clearInterval(tick);
          open = false;
          const s = shares();
          const tie = s[0] === s[1], won = s[0] > s[1] ? 0 : 1;
          if (!tie) wins[won] += 1;
          ctx.sound(!tie);
          line.textContent = tie ? 'A tie! Nobody takes this one.' : `${ctx.sides[won].name} covered more: ${s[won]}%`;
          ctx.say(tie ? 'A tie!' : `${ctx.sides[won].name} wins the round!`);
          const names = ctx.stage.querySelectorAll('.qg-paint-names > div');
          if (!tie && names[won]) { names[won].classList.add('won'); const pips = names[won].querySelectorAll('.qg-wins i'); if (pips[wins[won] - 1]) pips[wins[won] - 1].classList.add('won'); }
          timer = setTimeout(() => { round += 1; next(); }, 2600);
        }, 100);
      };
      next();
    },
  });

  window.DuelGames = { PICTURES, dotting, ruleOf, brush, COLORS, paintFor, sheet };
})();
