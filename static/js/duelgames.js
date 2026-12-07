/* OmniDex duelgames.js — QuizDex's games for two, drawn with a finger.
 *
 *   Trace Race    a letter or number each: who writes theirs faster?
 *   Dot Dash      join the dots in order to draw a picture: who is faster?
 *   Paint Battle  a sheet each and a few seconds each: who covers more of theirs?
 *
 * One player at a time. Two players at one screen get in each other's way, so a round is two
 * turns: the whole screen is the first player's, then it is handed over, then it is the second
 * player's, and then the two turns are compared. Who goes first changes with every round.
 * Between turns a card in the next player's colour says whose turn it is and waits for a tap;
 * its button wakes a moment after the card appears, so that a finger still busy with the turn
 * before cannot start the next one.
 *
 * The two players do not have to be the same age. Each plays at their own level: in Trace Race
 * a small child gets big easy letters with arrows while a grown-up gets small ones without; in
 * Dot Dash one counts 1, 2, 3 while the other counts in sevens; in Paint Battle the younger
 * hand holds the wider brush.
 *
 * A game here is handed ctx.sides ([{ name, level, avatar }]) and ends with
 * ctx.finishDuel([wins of the first, wins of the second], rounds). Dot Dash can also be played
 * by one player; then it ends like any other game, with ctx.finish(score).
 */
(function () {
  'use strict';

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const shuffled = list => list.slice().sort(() => Math.random() - 0.5);
  const COLORS = ['#30A7D7', '#FF8A3D'];              // the first player's colour and the second's, where a player has none of their own
  /** The colour a side plays in: the player's own (picked on the Players page or where the players are chosen), else the side's. */
  const inkOf = (side, i) => (side && side.color) || COLORS[i];
  // How long things last, in milliseconds (a check may shorten them): the button of the card
  // that hands the screen over stays asleep for `arm`; a turn's result is shown for `shown` and
  // a round's for `settled`; a turn of writing ends after `race` at the latest, one of dots after `dots`.
  const turnsFor = { arm: 1100, shown: 1500, settled: 3200, race: 40000, dots: 90000 };
  const paintFor = { seconds: 7 };                    // how long a turn of painting lasts

  const tenths = ms => Math.round(ms / 100);
  const seconds = ms => (tenths(ms) / 10).toFixed(1) + ' s';

  function note(ctx, text, cls) {
    const el = ctx.stage.querySelector('.qg-side-note');
    if (el) { el.textContent = text; el.className = 'qg-side-note ' + (cls || ''); }
  }

  /** Three, two, one, go. Resolves false if the game was left meanwhile. */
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

  // ==========================================================================
  // TAKING TURNS
  // ==========================================================================
  const pips = (wins, rounds, i) => `<span class="qg-wins" aria-label="${wins[i]} won">${Array.from({ length: rounds }, (_, k) => `<i class="${k < wins[i] ? 'won' : ''}"></i>`).join('')}</span>`;
  /** The line of rounds across the top: one dot for each, filled as they are settled. */
  const roundsLine = (round, rounds) => `<div class="qd-dots" aria-label="Round ${Math.min(round + 1, rounds)} of ${rounds}">${Array.from({ length: rounds }, (_, k) => `<i class="${k < round ? 'done' : (k === round ? 'here' : '')}"></i>`).join('')}</div>`;
  /** Both players, and the rounds each has taken. */
  const board = (ctx, wins, rounds) => `<div class="qg-score">${ctx.sides.map((s, k) =>
    `<div style="--mine:${inkOf(s, k)}"><span class="qd-av">${s.avatar}</span><b>${_esc(s.name)}</b>${pips(wins, rounds, k)}</div>`).join('')}</div>`;

  /** Whose turn it is: a card in that player's colour that waits for that player's tap.
   *  o: { round, rounds, wins, line (what the turn asks for), beat (what there is to beat, in words) }
   *  Resolves true once the player is ready (and never, if the game is left before that). */
  function handOver(ctx, i, o) {
    const s = ctx.sides[i], other = ctx.sides[1 - i];
    ctx.stage.innerHTML = roundsLine(o.round, o.rounds) + `
      <div class="qg-round qg-pass" data-side="${i}" style="--mine:${inkOf(s, i)}">
        <div class="qg-pass-card">
          <span class="qg-pass-av">${s.avatar}</span>
          <b class="qg-pass-name">${_esc(s.name)}</b>
          <span class="qg-pass-turn">your turn!</span>
          <span class="qg-pass-line">${_esc(o.line)}</span>
          ${o.beat ? `<span class="qg-pass-beat">${_esc(o.beat)}</span>` : ''}
          <button type="button" class="quiz-big qg-pass-go" data-do="ready" disabled>I am ready!</button>
        </div>
        <div class="qg-pass-other"><span class="qd-av">${other.avatar}</span>${_esc(other.name)} watches 👀</div>
        ${board(ctx, o.wins, o.rounds)}
      </div>`;
    return new Promise(resolve => {
      const button = ctx.stage.querySelector('[data-do="ready"]');
      setTimeout(() => {
        if (!ctx.alive() || !ctx.stage.contains(button)) return;
        button.disabled = false;
        button.classList.add('awake');
      }, turnsFor.arm);
      button.addEventListener('click', () => {
        if (button.disabled) return;
        button.disabled = true;
        ctx.pop();
        resolve(ctx.alive());
      });
      ctx.say(`${s.name}, your turn!`);
    });
  }

  /** One player's screen for a turn: whose it is, the clock, what there is to beat, the sheet.
   *  o: { round, rounds, cls, clock (what the clock shows first), beat (in words), bar (is the bar
   *  shown), sheet (its html), meter (true for a meter under the sheet), mark (where the other got to on it) } */
  function frame(ctx, i, o) {
    const s = ctx.sides[i];
    ctx.stage.innerHTML = roundsLine(o.round, o.rounds) + `
      <div class="qg-round qg-turn ${o.cls || ''}" data-side="${i}" style="--mine:${inkOf(s, i)}">
        <div class="qg-turn-head"><span class="qd-av">${s.avatar}</span><b>${_esc(s.name)}</b>
          ${o.beat ? `<span class="qg-turn-beat">to beat <b>${_esc(o.beat)}</b></span>` : ''}
          <span class="qg-turn-clock">${_esc(o.clock)}</span></div>
        <div class="qg-bar ${o.bar ? '' : 'idle'}"><i style="width:100%"></i></div>
        <div class="qg-turn-sheet">${o.sheet}<div class="qg-count" hidden></div></div>
        ${o.meter ? `<div class="qg-meter"><i></i>${o.mark == null ? '' : `<u style="left:${o.mark}%"></u>`}</div>` : ''}
        <div class="qg-side-note" aria-live="polite"></div>
      </div>`;
    return ctx.stage.querySelector('.qg-turn');
  }

  /** Something of the house has put itself over the game (a weather warning, a rare catch on its
   *  stage). The player cannot reach the sheet then, so a turn's clock waits until it has gone. */
  const covered = () => !!(document.getElementById('wx-takeover') || document.querySelector('#catch-stage.on'));
  /** Time that counts: it stands still while the game is covered. `spent()` is in milliseconds. */
  function counting() {
    let ms = 0, last = Date.now();
    return { spent() { const now = Date.now(); if (!covered()) ms += now - last; last = now; return ms; } };
  }

  /** The clock of a turn. Where there is a time to beat, the bar runs out as that time goes by.
   *  o: { beat (milliseconds, or 0), cap (the longest the turn may last), passed(), out() } */
  function stopwatch(root, o) {
    const face = root.querySelector('.qg-turn-clock'), bar = root.querySelector('.qg-bar i');
    const time = counting();
    let behind = false;
    let id = setInterval(() => {
      const ms = time.spent();
      face.textContent = seconds(ms);
      if (o.beat) {
        bar.style.width = Math.max(0, 100 - 100 * ms / o.beat) + '%';
        if (ms > o.beat && !behind) { behind = true; if (o.passed) o.passed(); }
      }
      if (ms >= o.cap) o.out();
    }, 100);
    return {
      stop() {
        const ms = time.spent();
        if (id) { clearInterval(id); id = 0; face.textContent = seconds(ms); }
        return ms;
      },
    };
  }

  /** Of two turns against the clock, which takes the round: 0 or 1, or -1 for a tie. A turn that
   *  was finished beats one that was not; two finished ones are told apart by the time as it was
   *  shown (to a tenth of a second); two unfinished ones by how far each got. */
  function faster(results) {
    const a = results[0], b = results[1];
    if (a.done !== b.done) return a.done ? 0 : 1;
    if (a.done) return tenths(a.ms) === tenths(b.ms) ? -1 : (a.ms < b.ms ? 0 : 1);
    const far = r => r.at / Math.max(1, r.of);
    return far(a) === far(b) ? -1 : (far(a) > far(b) ? 0 : 1);
  }
  /** What a game against the clock says about its turns. */
  const clocked = {
    wins: faster,
    shows: r => (r.done ? seconds(r.ms) : 'not finished'),
    dare: (r, name) => (r.done ? `${name} took ${seconds(r.ms)}. Can you beat it?` : `${name} did not finish. Finish yours and the round is yours!`),
    cheer(won, results, sides) {
      if (won < 0) return results[0].done ? 'A tie! The same time.' : 'Nobody finished this one.';
      if (!results[won].done) return `${sides[won].name} got further!`;
      return results[1 - won].done ? `${sides[won].name} was faster!` : `${sides[won].name} takes the round!`;
    },
  };

  /** A round's two turns side by side, and who takes it. Resolves false if the game was left. */
  async function settled(ctx, o) {
    const cheer = o.game.cheer(o.won, o.results, ctx.sides);
    ctx.stage.innerHTML = roundsLine(o.round + 1, o.rounds) + `
      <div class="qg-round qg-settled">
        <div class="qg-settled-cheer">${o.won < 0 ? '🤝' : '🏁'} ${_esc(cheer)}</div>
        <div class="qg-settled-rows">${ctx.sides.map((s, i) =>
          `<div class="${i === o.won ? 'won' : ''}" style="--mine:${inkOf(s, i)}"><span class="qd-av">${s.avatar}</span><b>${_esc(s.name)}</b><em>${_esc(o.game.shows(o.results[i]))}</em>${pips(o.wins, o.rounds, i)}</div>`).join('')}</div>
      </div>`;
    if (o.won < 0) ctx.pop(); else ctx.sound(true);
    ctx.say(cheer);
    await wait(turnsFor.settled);
    return ctx.alive();
  }

  /** Who plays first and who second in a round: it changes with every round, and the player who
   *  started the last game of a pair does not start the next one. */
  const order = (round, lead) => ((round + lead) % 2 ? [1, 0] : [0, 1]);
  const leads = {};                                    // who started each pair's last game (until the page is loaded again)

  /** A game for two, one player at a time.
   *  game: { rounds,
   *          deal(round)          what the round is played with,
   *          line(i, dealt, round)   what the card that hands the screen over asks of player i,
   *          play(i, o)           a promise of that turn's result (null if the game was left);
   *                               o: { round, rounds, wins, dealt, rival (the other's result, if they have played) }
   *          wins(results)        0, 1 or -1 (a tie),
   *          shows(result), dare(result, name), cheer(won, results, sides)   the words for them } */
  async function turns(ctx, game) {
    const rounds = game.rounds, wins = [0, 0];
    const pair = ctx.sides.map(s => s.name).join('\n');
    const lead = leads[pair] = pair in leads ? 1 - leads[pair] : 0;       // a game straight after another: the other one starts
    ctx.ahead(ctx.sides.flatMap(s => [`${s.name}, your turn!`, game.cheer(0, [{ done: true }, { done: true }], [s, s])]).concat(['Ready? Three, two, one, go!']));
    for (let round = 0; round < rounds; round++) {
      const dealt = game.deal(round), results = [null, null];
      for (const i of order(round, lead)) {
        const rival = results[1 - i];
        const ready = await handOver(ctx, i, { round, rounds, wins, line: game.line(i, dealt, round), beat: rival ? game.dare(rival, ctx.sides[1 - i].name) : '' });
        if (!ready) return;
        results[i] = await game.play(i, { round, rounds, wins, dealt, rival });
        if (!results[i] || !ctx.alive()) return;
      }
      const won = game.wins(results);
      if (won >= 0) wins[won] += 1;
      if (!(await settled(ctx, { round, rounds, wins, results, won, game }))) return;
    }
    ctx.finishDuel(wins, rounds);
  }

  // ==========================================================================
  // TRACE RACE
  // ==========================================================================
  QuizDex.register({
    id: 'race', title: 'Trace Race', icon: '🏁', subject: 'letters', min: 3, max: 14, two: true,
    blurb: 'A letter each, one player at a time. Start at the green dot, follow the arrows. Who writes theirs faster?',
    start(ctx) {
      // past the letters' own top level the pool stays, the line gets narrower and the arrows are gone
      const hows = ctx.sides.map(s => {
        const how = QuizGames.tracing(Math.min(s.level, 6));
        return s.level > 6 ? Object.assign({}, how, { tol: 8, stray: 10, arrows: false }) : how;
      });
      const had = new Set();
      let live = null;                                 // rids the screen of the turn being played
      this.stop = () => { if (live) live(); };

      turns(ctx, Object.assign({}, clocked, {
        rounds: 3,
        // a letter each, of about the same length, so that neither has further to go
        deal() {
          const fresh = pool => { const left = pool.filter(g => Strokes.has(g) && !had.has(g)); return left.length ? left : pool.filter(g => Strokes.has(g)); };
          const first = pick(fresh(hows[0].pool));
          const length = Strokes.shape(first).total;
          const others = fresh(hows[1].pool).filter(g => g !== first);
          const second = pick(others.sort((a, b) => Math.abs(Strokes.shape(a).total - length) - Math.abs(Strokes.shape(b).total - length)).slice(0, 5));
          had.add(first); had.add(second);
          return [first, second];
        },
        line: (i, glyphs) => `Write ${QuizGames.glyphName(glyphs[i])} as fast as you can.`,
        play(i, o) {
          return new Promise(resolve => {
            const s = ctx.sides[i], glyph = o.dealt[i], beat = o.rival && o.rival.done ? o.rival.ms : 0;
            const root = frame(ctx, i, {
              round: o.round, rounds: o.rounds, clock: seconds(0), beat: beat ? seconds(beat) : '', bar: !!beat,
              sheet: `<div class="qg-trace"><canvas class="qg-canvas" width="720" height="720" aria-label="${_esc(s.name)}: ${_esc(QuizGames.glyphName(glyph))}"></canvas></div>`,
            });
            let watch = null, over = false;
            const end = async done => {
              if (over) return;
              over = true;
              const ms = watch ? watch.stop() : 0;
              const result = { done, ms, at: pad.at, of: Strokes.shape(glyph).strokes.length };
              pad.shut();
              if (done) ctx.sound(true); else ctx.pop();
              note(ctx, done ? `Done! ${seconds(ms)}` : 'Time is up!', done ? 'won' : '');
              await wait(turnsFor.shown);
              live = null;
              pad.destroy();
              resolve(ctx.alive() ? result : null);
            };
            const pad = Strokes.pad(root.querySelector('canvas'), {
              tol: hows[i].tol, stray: hows[i].stray, arrows: hows[i].arrows, numbers: true,
              onStroke() { ctx.pop(); },
              onDone() { end(true); },
            });
            live = () => { live = null; over = true; if (watch) watch.stop(); pad.destroy(); resolve(null); };
            pad.set(glyph);
            pad.shut();
            note(ctx, QuizGames.glyphName(glyph));
            countdown(ctx).then(go => {
              if (!go || over) return;
              pad.open();
              watch = stopwatch(root, { beat, cap: turnsFor.race, passed() { note(ctx, 'Keep going, finish yours!'); }, out() { end(false); } });
            });
          });
        },
      }));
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
    ['a diamond', '🔷', [[50, 8], [88, 50], [50, 92], [12, 50]]],
    ['a boomerang', '🪃', [[50, 10], [90, 86], [50, 62], [10, 86]]],
    ['a gem', '💎', [[30, 18], [70, 18], [92, 44], [50, 92], [8, 44]]],
    ['a mountain', '⛰️', [[8, 88], [30, 34], [46, 58], [66, 14], [92, 88]]],
    ['a bow', '🎀', [[10, 22], [50, 42], [90, 22], [90, 78], [50, 58], [10, 78]]],
    ['an hourglass', '⏳', [[20, 10], [80, 10], [58, 50], [80, 90], [20, 90], [42, 50]]],
    ['an arrow', '⬆️', [[50, 8], [86, 46], [63, 46], [63, 92], [37, 92], [37, 46], [14, 46]]],
    ['a crown', '👑', [[14, 84], [10, 28], [30, 54], [50, 18], [70, 54], [90, 28], [86, 84]]],
    ['a bolt of lightning', '⚡', [[60, 6], [22, 52], [46, 52], [34, 94], [80, 40], [54, 40], [74, 6]]],
    ['a top hat', '🎩', [[30, 14], [70, 14], [70, 64], [92, 64], [92, 84], [8, 84], [8, 64], [30, 64]]],
    ['a stop sign', '🛑', [[34, 10], [66, 10], [90, 34], [90, 66], [66, 90], [34, 90], [10, 66], [10, 34]]],
    ['a fish', '🐟', [[8, 50], [32, 26], [62, 30], [76, 43], [94, 26], [94, 74], [76, 57], [62, 70], [32, 74]]],
    ['a cat', '🐱', [[18, 10], [34, 30], [66, 30], [82, 10], [86, 58], [68, 84], [50, 92], [32, 84], [14, 58]]],
    ['a star', '⭐', spikes(5, 44, 18, -90)],
    ['a T-shirt', '👕', [[32, 12], [68, 12], [92, 32], [80, 48], [68, 40], [68, 90], [32, 90], [32, 40], [20, 48], [8, 32]]],
    ['a rocket', '🚀', [[50, 6], [66, 28], [66, 62], [84, 86], [64, 78], [58, 92], [42, 92], [36, 78], [16, 86], [34, 62], [34, 28]]],
    ['a heart', '❤️', [[50, 90], [18, 58], [10, 38], [16, 22], [30, 14], [43, 20], [50, 32], [57, 20], [70, 14], [84, 22], [90, 38], [82, 58]]],
    ['a plus sign', '➕', [[38, 10], [62, 10], [62, 38], [90, 38], [90, 62], [62, 62], [62, 90], [38, 90], [38, 62], [10, 62], [10, 38], [38, 38]]],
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

  /** A picture for each player, for each round of a game for two: two different pictures with
   *  the same number of dots, so that neither has further to go and the one who plays second has
   *  not just watched theirs being drawn. Where only one picture has that many dots, both get it. */
  function deal(fit, rounds) {
    const byDots = {};
    shuffled(fit).forEach(p => { (byDots[p[2].length] = byDots[p[2].length] || []).push(p); });
    const pairs = [], lone = [];
    Object.keys(byDots).forEach(n => {
      const list = byDots[n];
      while (list.length >= 2) pairs.push([list.pop(), list.pop()]);
      if (list.length) lone.push([list[0], list[0]]);
    });
    const all = shuffled(pairs).concat(shuffled(lone));
    return Array.from({ length: rounds }, (_, round) => all[round % all.length]);
  }

  /** One player's sheet of dots. `opts`: { step, hint, color, onDot(i), onWrong(), onDone() } */
  function sheet(canvas, picture, opts) {
    const c = canvas.getContext('2d'), S = canvas.width, k = S / 100;
    const pts = picture[2], n = pts.length;
    const mid = [pts.reduce((sum, p) => sum + p[0], 0) / n, pts.reduce((sum, p) => sum + p[1], 0) / n];
    let at = 0, wrong = -1, wrongAt = 0, done = false, shut = false, alive = true, idle = Date.now(), frame = 0, finger = null;
    canvas.dataset.picture = picture[0];               // which picture this sheet holds (a check reads it)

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
    blurb: 'Join the dots in order and a picture appears. Count in ones, or in fives, or in sevens. Alone, or two taking turns.',
    start(ctx) {
      const hows = ctx.sides.map(s => dotting(s.level));
      // a picture both players can do: as many dots as the one who can take fewer
      const most = Math.min(...hows.map(h => h.dots[1])), least = Math.min(...hows.map(h => h.dots[0]));
      const fit = PICTURES.filter(p => p[2].length >= least && p[2].length <= most);
      let live = null, timer = 0;                      // `live` rids the screen of the sheet being played
      this.stop = () => { clearTimeout(timer); if (live) live(); };

      if (ctx.sides.length < 2) {                      // alone: four pictures, and a score
        const s = ctx.sides[0], rounds = 4, order = shuffled(fit);
        let round = 0, right = 0, missed = 0;
        const next = () => {
          clearTimeout(timer);
          if (live) live();
          if (!ctx.alive()) return;
          if (round >= rounds) return ctx.finish(100 * right / Math.max(1, right + missed));
          const picture = order[round % order.length], step = pick(hows[0].steps);
          ctx.stage.innerHTML = ctx.head(round, rounds, round) + `
            <div class="qg-duel alone"><div class="qg-side" data-side="0" style="--mine:${inkOf(s, 0)}">
              <div class="qg-side-head"><span class="qd-av">${s.avatar}</span><b>${_esc(s.name)}</b></div>
              <div class="qg-trace qg-dots"><canvas class="qg-canvas" width="480" height="480" aria-label="${_esc(s.name)}: dots to join, ${picture[2].length} of them"></canvas></div>
              <div class="qg-side-note" aria-live="polite"></div>
            </div></div>`;
          note(ctx, ruleOf(step));
          const one = sheet(ctx.stage.querySelector('canvas'), picture, {
            step, hint: hows[0].hint, always: s.level <= 3, color: inkOf(s, 0),
            onDot(at) {
              right += 1;
              ctx.pop();
              if (s.level <= 5) ctx.say(String(step * at), { rate: 1 });   // a small child hears each number as it is joined
            },
            onWrong() { missed += 1; ctx.sound(false); note(ctx, `Not yet: find ${step * (one.at + 1)}`, 'miss'); },
            onDone() {
              ctx.sound(true);
              note(ctx, `It is ${picture[0]}! ${picture[1]}`, 'won');
              ctx.say(`It is ${picture[0]}!`);
              one.shut();
              timer = setTimeout(() => { round += 1; next(); }, 1700);
            },
          });
          live = () => { live = null; one.destroy(); };
          ctx.say(step === 1 ? 'Join the dots. Start at number 1.' : `Join the dots. Count in ${step}s.`);
        };
        return next();
      }

      const rounds = 3, dealt = deal(fit, rounds);
      turns(ctx, Object.assign({}, clocked, {
        rounds,
        // who gets which picture of the two is left to chance; each counts their own way
        deal: round => ({ pictures: shuffled(dealt[round]), steps: hows.map(h => pick(h.steps)) }),
        line: (i, d) => `Join the dots as fast as you can. ${ruleOf(d.steps[i])}`,
        play(i, o) {
          return new Promise(resolve => {
            const s = ctx.sides[i], picture = o.dealt.pictures[i], step = o.dealt.steps[i];
            const beat = o.rival && o.rival.done ? o.rival.ms : 0;
            const root = frame(ctx, i, {
              round: o.round, rounds: o.rounds, clock: seconds(0), beat: beat ? seconds(beat) : '', bar: !!beat,
              sheet: `<div class="qg-trace qg-dots"><canvas class="qg-canvas" width="720" height="720" aria-label="${_esc(s.name)}: dots to join, ${picture[2].length} of them"></canvas></div>`,
            });
            let watch = null, over = false;
            const end = async done => {
              if (over) return;
              over = true;
              const ms = watch ? watch.stop() : 0;
              const result = { done, ms, at: one.at, of: picture[2].length };
              one.shut();
              if (done) { ctx.sound(true); ctx.say(`It is ${picture[0]}!`); } else ctx.pop();
              note(ctx, done ? `It is ${picture[0]}! ${picture[1]} ${seconds(ms)}` : 'Time is up!', done ? 'won' : '');
              await wait(turnsFor.shown + (done ? 500 : 0));       // the picture is looked at for a moment
              live = null;
              one.destroy();
              resolve(ctx.alive() ? result : null);
            };
            const one = sheet(root.querySelector('canvas'), picture, {
              step, hint: hows[i].hint, always: s.level <= 3, color: inkOf(s, i),
              onDot(at) {
                ctx.pop();
                if (s.level <= 5 && at < picture[2].length) ctx.say(String(step * at), { rate: 1 });   // a small child hears each number as it is joined
              },
              onWrong() { ctx.sound(false); note(ctx, `Not yet: find ${step * (one.at + 1)}`, 'miss'); },
              onDone() { end(true); },
            });
            live = () => { live = null; over = true; if (watch) watch.stop(); one.destroy(); resolve(null); };
            one.shut();
            note(ctx, ruleOf(step));
            countdown(ctx).then(go => {
              if (!go || over) return;
              one.open();
              watch = stopwatch(root, { beat, cap: turnsFor.dots, passed() { note(ctx, 'Keep going, finish yours!'); }, out() { end(false); } });
            });
          });
        },
      }));
    },
  });

  // ==========================================================================
  // PAINT BATTLE — a sheet each, a few seconds each, one finger: who covers more of theirs?
  // The sheet is counted on a board of small squares.
  // ==========================================================================
  const COLS = 60, ROWS = 48;
  /** The younger the hand, the wider the brush (in squares of the board); and the brush is
   *  smaller in every round, so the last one is the hardest to cover a sheet with. */
  const SHRINK = [1, 0.75, 0.55];
  const brush = (L, round) => (L <= 4 ? 4.4 : (L <= 6 ? 3.4 : (L <= 9 ? 2.6 : 2.1))) * SHRINK[Math.min(round || 0, SHRINK.length - 1)];

  QuizDex.register({
    id: 'paint', title: 'Paint Battle', icon: '🎨', subject: 'world', min: 3, max: 14, two: true,
    blurb: 'A sheet each, seven seconds each, one player at a time, and a smaller brush every round. Who covers more of theirs?',
    start(ctx) {
      let live = null;                                 // rids the screen of the turn being played
      this.stop = () => { if (live) live(); };

      turns(ctx, {
        rounds: 3,
        deal: () => null,
        line: (i, dealt, round) => ['Paint as much of the sheet as you can, with one finger.', 'A smaller brush this round. Paint as much as you can!', 'The smallest brush of all. Paint as much as you can!'][Math.min(round, 2)],
        wins: results => (results[0].share === results[1].share ? -1 : (results[0].share > results[1].share ? 0 : 1)),
        shows: r => r.share + '%',
        dare: (r, name) => `${name} covered ${r.share}%. Can you beat it?`,
        cheer: (won, results, sides) => (won < 0 ? 'A tie!' : `${sides[won].name} covered more!`),
        play(i, o) {
          return new Promise(resolve => {
            const s = ctx.sides[i];
            const root = frame(ctx, i, {
              round: o.round, rounds: o.rounds, cls: 'qg-paint', clock: '0%', beat: o.rival ? o.rival.share + '%' : '', bar: true,
              meter: true, mark: o.rival ? o.rival.share : null,
              sheet: `<div class="qg-paint-sheet"><canvas class="qg-canvas" width="${COLS * 12}" height="${ROWS * 12}" aria-label="${_esc(s.name)}: the sheet to paint"></canvas></div>`,
            });
            const canvas = root.querySelector('canvas'), c = canvas.getContext('2d');
            const face = root.querySelector('.qg-turn-clock'), bar = root.querySelector('.qg-bar i'), meter = root.querySelector('.qg-meter i');
            const cell = canvas.width / COLS, r = brush(s.level, o.round);
            // which squares have paint on them: counted on squares half the size of the brush's own unit,
            // so that the thin brush of the last round is counted as fairly as the wide one of the first
            const FINE = 2, across = COLS * FINE, deep = ROWS * FINE;
            const board = new Uint8Array(across * deep);
            let covered = 0, open = false, over = false, tick = 0;
            let finger = null, last = null, movedAt = 0;        // one finger paints: the first one down
            c.fillStyle = '#12161c'; c.fillRect(0, 0, canvas.width, canvas.height);

            const share = () => Math.round(100 * covered / board.length);
            const dab = (x, y) => {                              // one dab of the brush
              const fx = x * FINE, fy = y * FINE, fr = r * FINE;
              for (let yy = Math.max(0, Math.floor(fy - fr)); yy <= Math.min(deep - 1, Math.ceil(fy + fr)); yy++) {
                for (let xx = Math.max(0, Math.floor(fx - fr)); xx <= Math.min(across - 1, Math.ceil(fx + fr)); xx++) {
                  if ((xx + 0.5 - fx) ** 2 + (yy + 0.5 - fy) ** 2 > fr * fr || board[yy * across + xx]) continue;
                  board[yy * across + xx] = 1; covered += 1;
                }
              }
              c.beginPath(); c.arc(x * cell, y * cell, r * cell, 0, 7); c.fillStyle = inkOf(ctx.sides[i], i); c.fill();
            };
            const stroke = (from, to) => {
              const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 1.2));
              for (let n = 1; n <= steps; n++) dab(from[0] + (to[0] - from[0]) * n / steps, from[1] + (to[1] - from[1]) * n / steps);
            };
            const place = event => {
              const box = canvas.getBoundingClientRect();
              return [(event.clientX - box.left) / box.width * COLS, (event.clientY - box.top) / box.height * ROWS];
            };
            const down = event => {
              // a second finger is left out (it may be the other player's), unless the first has gone still
              if (!open || (finger !== null && Date.now() - movedAt < 600)) return;
              event.preventDefault();
              finger = event.pointerId; last = place(event); movedAt = Date.now();
              try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not held */ }
              dab(last[0], last[1]);
            };
            const move = event => {
              if (!open || finger !== event.pointerId) return;
              event.preventDefault();
              const p = place(event);
              stroke(last, p);
              last = p; movedAt = Date.now();
            };
            const up = event => { if (finger === event.pointerId) finger = null; };
            canvas.addEventListener('pointerdown', down);
            canvas.addEventListener('pointermove', move);
            canvas.addEventListener('pointerup', up);
            canvas.addEventListener('pointercancel', up);
            const shut = () => {
              open = false;
              clearInterval(tick);
              canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
              canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
            };
            live = () => { live = null; over = true; shut(); resolve(null); };
            note(ctx, ['One finger. Ready?', 'A smaller brush. Ready?', 'The smallest brush. Ready?'][Math.min(o.round, 2)]);

            countdown(ctx).then(go => {
              if (!go || over) return;
              open = true;
              note(ctx, 'Paint!');
              const time = counting(), length = paintFor.seconds * 1000;
              tick = setInterval(async () => {
                if (!ctx.alive()) { clearInterval(tick); return; }
                const left = Math.max(0, length - time.spent());
                bar.style.width = (100 * left / length) + '%';
                face.textContent = share() + '%';
                meter.style.width = share() + '%';
                if (left > 0 || over) return;
                over = true;
                shut();
                const result = { share: share() };
                ctx.sound(true);
                note(ctx, `${result.share}% of the sheet!`, 'won');
                await wait(turnsFor.shown);
                live = null;
                resolve(ctx.alive() ? result : null);
              }, 100);
            });
          });
        },
      });
    },
  });

  window.DuelGames = { PICTURES, dotting, ruleOf, brush, COLORS, paintFor, turnsFor, sheet, deal, faster, order };
})();
