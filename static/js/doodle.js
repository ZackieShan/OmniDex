/* OmniDex doodle.js — Doodle Bug, QuizDex's drawing game.
 *
 * A shape is on the sheet (a circle, a squiggle, a triangle) and the player is asked to make a
 * thing out of it ("turn this circle into a pig"). They draw with a finger, say where its eyes
 * go, and the drawing comes alive: it trots, swims, stomps or flies about the sheet, blinks,
 * and says its line. Then it is judged, by a model that looks at the picture when the box has
 * one (doodle.py), by the game's own meter when it has not. One to four players take turns at
 * the same thing, and the best drawing of the round wins it.
 *
 * A drawing is kept as the lines that were drawn, not as a picture: that is what lets it move.
 * Everything is measured on a sheet 100 wide and 100 tall.
 *
 *   drawing = { start: [line…], lines: [line…], eyes: [[x, y]…] }     line = { color, width, pts: [[x, y]…] }
 */
const Doodle = (function () {
  'use strict';

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const ring = (cx, cy, rx, ry, from, to) => Array.from({ length: 41 }, (_, i) => {
    const a = ((from || 0) + ((to === undefined ? 360 : to) - (from || 0)) * i / 40) * Math.PI / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });

  // ---- the shapes a doodle starts from: [what it is called, its lines] -------------------
  const SHAPES = {
    circle: ['a circle', [ring(50, 54, 21, 21)]],
    oval: ['an oval', [ring(50, 56, 29, 16)]],
    square: ['a square', [[[31, 36], [69, 36], [69, 74], [31, 74], [31, 36]]]],
    triangle: ['a triangle', [[[50, 28], [75, 73], [25, 73], [50, 28]]]],
    squiggle: ['a squiggly line', [Array.from({ length: 41 }, (_, i) => [18 + i * 1.6, 56 + 9 * Math.sin(i / 3.4)])]],
    zigzag: ['a zigzag line', [[[16, 62], [28, 44], [40, 62], [52, 44], [64, 62], [76, 44], [86, 60]]]],
    dome: ['half a circle', [ring(50, 66, 26, 26, 180, 360).concat([[24, 66]])]],
    twins: ['two circles', [ring(35, 58, 12, 12), ring(65, 58, 12, 12)]],
    spiral: ['a spiral', [Array.from({ length: 61 }, (_, i) => { const a = i / 60 * 5 * Math.PI, r = 2 + i * 0.3; return [50 + r * Math.cos(a), 56 + r * Math.sin(a)]; })]],
    cloud: ['a bumpy cloud', [ring(36, 58, 11, 9, 100, 290).concat(ring(47, 47, 11, 9, 190, 350), ring(62, 50, 10, 9, 230, 400), ring(60, 63, 12, 8, 330, 520), ring(44, 66, 10, 7, 20, 170))]],
    line: ['a straight line', [[[16, 64], [84, 64]]]],
  };

  // ---- what to make of each: [the thing, its picture, how it moves, what it says] --------
  // The first four of each row are the easiest, for the youngest players.
  const IDEAS = {
    circle: [['a pig', '🐷', 'trot', 'Oink! Oink!'], ['a cat', '🐱', 'trot', 'Meow!'], ['the sun', '☀️', 'shine', ''], ['a ladybug', '🐞', 'trot', ''],
             ['a lion', '🦁', 'trot', 'Roar!'], ['a bear', '🐻', 'stomp', 'Grrr!'], ['a balloon', '🎈', 'float', ''], ['a clock', '🕒', 'shine', 'Tick, tock!'], ['an owl', '🦉', 'fly', 'Hoo! Hoo!']],
    oval: [['a fish', '🐟', 'swim', 'Blub, blub!'], ['a bee', '🐝', 'fly', 'Bzzzz!'], ['a car', '🚗', 'drive', 'Beep, beep!'], ['a mouse', '🐭', 'trot', 'Squeak!'],
           ['a whale', '🐳', 'swim', 'Whoosh!'], ['a rocket', '🚀', 'blast', 'Blast off!'], ['a submarine', '🚢', 'swim', 'Ping!'], ['a hippo', '🦛', 'stomp', '']],
    square: [['a robot', '🤖', 'stomp', 'Beep. Boop.'], ['a house', '🏠', 'float', ''], ['a present', '🎁', 'hop', 'Surprise!'], ['a truck', '🚚', 'drive', 'Honk! Honk!'],
             ['a monster', '👾', 'stomp', 'Roar!'], ['a castle', '🏰', 'float', ''], ['a bus', '🚌', 'drive', 'Beep, beep!'], ['a dice', '🎲', 'hop', '']],
    triangle: [['a tree', '🌲', 'float', ''], ['a sailing boat', '⛵', 'swim', 'Ahoy!'], ['a tent', '⛺', 'float', ''], ['a mountain', '⛰️', 'shine', ''],
               ['a shark', '🦈', 'swim', 'Chomp!'], ['a rocket', '🚀', 'blast', 'Blast off!'], ['a volcano', '🌋', 'shine', 'Boom!'], ['a dinosaur', '🦖', 'stomp', 'Rawr!']],
    squiggle: [['a snake', '🐍', 'slither', 'Hisss!'], ['a monster', '👾', 'stomp', 'Roar!'], ['a caterpillar', '🐛', 'slither', 'Munch, munch!'], ['a river', '🏞️', 'float', ''],
               ['a dragon', '🐉', 'fly', 'Roar!'], ['a roller coaster', '🎢', 'shine', 'Wheee!'], ['a sea monster', '🦕', 'swim', 'Splash!']],
    zigzag: [['a crown', '👑', 'shine', ''], ['a crocodile', '🐊', 'trot', 'Snap!'], ['a dinosaur', '🦖', 'stomp', 'Rawr!'], ['a monster', '👾', 'stomp', 'Roar!'],
             ['a dragon', '🐉', 'fly', 'Roar!'], ['a mountain', '⛰️', 'shine', ''], ['a hedgehog', '🦔', 'trot', 'Sniff!']],
    dome: [['a turtle', '🐢', 'trot', ''], ['a rainbow', '🌈', 'shine', ''], ['an umbrella', '☂️', 'float', ''], ['a ladybug', '🐞', 'trot', ''],
           ['a hedgehog', '🦔', 'trot', 'Sniff!'], ['a spaceship', '🛸', 'fly', 'Beep!'], ['a jellyfish', '🎐', 'float', ''], ['an igloo', '🏔️', 'float', 'Brrr!']],
    twins: [['a car', '🚗', 'drive', 'Beep, beep!'], ['an owl', '🦉', 'fly', 'Hoo! Hoo!'], ['a frog', '🐸', 'hop', 'Ribbit!'], ['a bicycle', '🚲', 'drive', 'Ring, ring!'],
            ['a butterfly', '🦋', 'fly', ''], ['a train', '🚂', 'drive', 'Choo! Choo!'], ['a pair of glasses', '👓', 'float', '']],
    spiral: [['a snail', '🐌', 'trot', ''], ['a lollipop', '🍭', 'shine', 'Yum!'], ['a sheep', '🐑', 'trot', 'Baa!'], ['a flower', '🌸', 'shine', ''],
             ['a tornado', '🌪️', 'shine', 'Whoosh!'], ['a monster', '👾', 'stomp', 'Roar!']],
    cloud: [['a sheep', '🐑', 'trot', 'Baa!'], ['a tree', '🌳', 'float', ''], ['a flower', '🌸', 'shine', ''], ['a monster', '👾', 'stomp', 'Roar!'],
            ['a poodle', '🐩', 'trot', 'Woof!'], ['a lion', '🦁', 'trot', 'Roar!'], ['a bear', '🐻', 'stomp', 'Grrr!']],
    line: [['a train', '🚂', 'drive', 'Choo! Choo!'], ['a boat', '⛵', 'swim', 'Ahoy!'], ['a caterpillar', '🐛', 'slither', 'Munch, munch!'], ['a bridge', '🌉', 'float', ''],
           ['a skateboard', '🛹', 'drive', 'Wheee!'], ['a snake', '🐍', 'slither', 'Hisss!'], ['a bird on a wire', '🐦', 'float', 'Tweet!']],
  };
  /** What a level may be asked for: the youngest get the plainest shapes and the easiest things. */
  function menu(L) {
    const shapes = L <= 5 ? ['circle', 'oval', 'square', 'triangle', 'squiggle'] : Object.keys(SHAPES);
    return shapes.map(shape => ({ shape, ideas: L <= 5 ? IDEAS[shape].slice(0, 4) : IDEAS[shape] }));
  }

  // ---- the crayons (the sheet is dark; for the judge the drawing is put on white) ---------
  const CRAYONS = ['#f4f6f8', '#FFCB05', '#ff9f43', '#ff5d5d', '#ff7ac6', '#b388ff', '#4dabf7', '#4ade80', '#c08552'];
  const ON_WHITE = { '#f4f6f8': '#22262c', '#FFCB05': '#d99a00', '#4ade80': '#1faa59', '#c9d1d9': '#30363d' };
  const START_INK = '#c9d1d9';

  // ---- how a living drawing moves: a time in seconds gives a shift, a turn and a stretch ---
  const tri = x => 2 * Math.abs(2 * (x - Math.floor(x + 0.5))) - 1;       // a triangle wave, -1 to 1
  const MOVES = {
    trot: t => ({ dx: 13 * Math.sin(t * 0.8), dy: -2.4 * Math.abs(Math.sin(t * 6)), rot: 0.045 * Math.sin(t * 6), sx: 1, sy: 1 - 0.035 * Math.abs(Math.sin(t * 6)), flip: Math.cos(t * 0.8) < 0 }),
    stomp: t => { const s = Math.abs(Math.sin(t * 2.4)); return { dx: 9 * Math.sin(t * 0.45), dy: -5.5 * Math.sqrt(s), rot: 0.03 * Math.sin(t * 2.4), sx: 1 + 0.07 * (1 - s) ** 6, sy: 1 - 0.07 * (1 - s) ** 6, flip: Math.cos(t * 0.45) < 0 }; },
    swim: t => ({ dx: 13 * Math.sin(t * 0.7), dy: 3 * Math.sin(t * 1.7), rot: 0.06 * Math.sin(t * 1.7), sx: 1, sy: 1, flip: Math.cos(t * 0.7) < 0, wave: [1.5, 0.22, 5.5] }),
    fly: t => ({ dx: 14 * Math.sin(t * 0.8), dy: -7 + 6 * Math.sin(t * 1.6), rot: 0.09 * Math.cos(t * 0.8), sx: 1, sy: 1 + 0.08 * Math.sin(t * 15), flip: Math.cos(t * 0.8) < 0 }),
    slither: t => ({ dx: 10 * Math.sin(t * 0.6), dy: 0, rot: 0, sx: 1, sy: 1, flip: Math.cos(t * 0.6) < 0, wave: [2.6, 0.3, 7] }),
    drive: t => ({ dx: 16 * tri(t * 0.16), dy: 0.5 * Math.sin(t * 22), rot: 0.012 * Math.sin(t * 9), sx: 1, sy: 1, flip: tri(t * 0.16 + 0.25) > 0 }),
    shine: t => ({ dx: 0, dy: 0, rot: 0.13 * Math.sin(t * 1.3), sx: 1 + 0.05 * Math.sin(t * 3.2), sy: 1 + 0.05 * Math.sin(t * 3.2), flip: false }),
    float: t => ({ dx: 3 * Math.sin(t * 0.6), dy: 3.5 * Math.sin(t * 1.3), rot: 0.04 * Math.sin(t * 0.9), sx: 1, sy: 1, flip: false }),
    hop: t => { const p = (t * 1.3) % 1, up = 4 * p * (1 - p); return { dx: 12 * Math.sin(t * 0.5), dy: -17 * up, rot: 0, sx: 1 + 0.1 * (1 - up) ** 8, sy: 1 - 0.1 * (1 - up) ** 8, flip: Math.cos(t * 0.5) < 0 }; },
    blast: t => {                                     // shakes, shoots off the top, comes back from below
      const p = t % 4.4;
      if (p < 1.1) return { dx: 0.8 * Math.sin(t * 60), dy: 0, rot: 0, sx: 1, sy: 1, flip: false };
      if (p < 2.3) return { dx: 0, dy: -130 * ((p - 1.1) / 1.2) ** 2, rot: 0, sx: 0.96, sy: 1.06, flip: false };
      if (p < 3.3) return { dx: 0, dy: 110 * (1 - (p - 2.3)) ** 2, rot: 0, sx: 1, sy: 1, flip: false };
      return { dx: 0, dy: 0, rot: 0.03 * Math.sin(t * 5), sx: 1, sy: 1, flip: false };
    },
  };
  const STILL = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, flip: false };
  // a little unrest for every point of every line, new eight times a second: the look of a drawing that is alive
  const unrest = (a, b, c) => { const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return (n - Math.floor(n)) - 0.5; };

  /** Draw a drawing. `o`: { t, kind (a living drawing moves), white (for the judge), at: [x, y, size] on the canvas }. */
  function paint(c, drawing, o) {
    const at = o.at, k = at[2] / 100;
    const m = o.kind ? (MOVES[o.kind] || MOVES.float)(o.t) : STILL;
    const beat = Math.floor((o.t || 0) * 8);
    c.save();
    c.translate(at[0], at[1]);
    c.beginPath(); c.rect(0, 0, at[2], at[2]); c.clip();
    if (o.white) { c.fillStyle = '#fff'; c.fillRect(0, 0, at[2], at[2]); }
    c.translate((50 + m.dx) * k, (56 + m.dy) * k);
    c.rotate(m.rot);
    c.scale(m.sx * (m.flip ? -1 : 1), m.sy);
    c.translate(-50 * k, -56 * k);
    const place = (p, line, i) => {
      let x = p[0], y = p[1];
      if (m.wave) y += m.wave[0] * Math.sin(m.wave[1] * x + m.wave[2] * o.t);
      if (o.kind) { x += 0.8 * unrest(line, i, beat); y += 0.8 * unrest(line + 57, i, beat); }
      return [x * k, y * k];
    };
    c.lineCap = 'round'; c.lineJoin = 'round';
    drawing.start.concat(drawing.lines).forEach((line, n) => {
      if (!line.pts.length) return;
      c.strokeStyle = o.white ? (ON_WHITE[line.color] || line.color) : line.color;
      c.lineWidth = line.width * k;
      c.beginPath();
      line.pts.forEach((p, i) => { const q = place(p, n, i); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
      if (line.pts.length === 1) { const q = place(line.pts[0], n, 0); c.lineTo(q[0] + 0.01, q[1]); }
      c.stroke();
    });
    // its eyes: they look about, and blink
    const blink = o.kind && ((o.t + 0.4) % 3.3) < 0.14;
    (drawing.eyes || []).forEach((eye, n) => {
      const q = place(eye, 900 + n, 0);
      c.save();
      c.translate(q[0], q[1]);
      if (blink) c.scale(1, 0.12);
      c.beginPath(); c.arc(0, 0, 4.4 * k, 0, 7); c.fillStyle = '#fff'; c.fill();
      c.lineWidth = 0.7 * k; c.strokeStyle = '#111'; c.stroke();
      const look = o.kind ? [1.5 * Math.cos(o.t * 1.1), 1.2 * Math.sin(o.t * 1.7)] : [0.6, 0.4];
      c.beginPath(); c.arc(look[0] * k, look[1] * k, 2 * k, 0, 7); c.fillStyle = '#111'; c.fill();
      c.restore();
    });
    c.restore();
  }

  /** The drawing as a picture on white, for the judge. */
  function picture(drawing) {
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = 384;
    paint(sheet.getContext('2d'), drawing, { at: [0, 0, 384], white: true, t: 0 });
    return sheet.toDataURL('image/png');
  }

  // ---- the sheet to draw on -------------------------------------------------------------
  /** opts: { start: lines, onChange() } -> { drawing(), undo(), clear(), setColor(c), setWidth(w), lock(), eyes(on, then), alive(kind), destroy() } */
  function sheet(canvas, opts) {
    const c = canvas.getContext('2d'), S = canvas.width;
    const drawing = { start: opts.start, lines: [], eyes: [] };
    let color = CRAYONS[0], width = 2.6, finger = null, line = null, locked = false, wantEyes = null, kind = '', frame = 0, began = 0, gone = false;
    const place = event => { const b = canvas.getBoundingClientRect(); return [(event.clientX - b.left) / b.width * 100, (event.clientY - b.top) / b.height * 100]; };
    const draw = () => {
      c.clearRect(0, 0, S, S);
      paint(c, drawing, { at: [0, 0, S], kind, t: kind ? (Date.now() - began) / 1000 : 0 });
    };
    const loop = () => { if (gone || !kind) return; draw(); frame = requestAnimationFrame(loop); };
    const down = event => {
      if (gone) return;
      event.preventDefault();
      if (wantEyes) {                                  // where its eyes go: a touch for each
        drawing.eyes.push(place(event));
        draw();
        if (drawing.eyes.length >= 2) { const then = wantEyes; wantEyes = null; setTimeout(then, 350); }
        return;
      }
      if (locked || finger !== null) return;
      finger = event.pointerId;
      try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not held */ }
      line = { color, width, pts: [place(event)] };
      drawing.lines.push(line);
      draw();
    };
    const move = event => {
      if (finger !== event.pointerId || !line) return;
      event.preventDefault();
      const p = place(event), last = line.pts[line.pts.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.7) return;
      line.pts.push(p);
      draw();
    };
    const up = event => {
      if (finger !== event.pointerId) return;
      finger = null; line = null;
      if (opts.onChange) opts.onChange();
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    draw();
    return {
      drawing: () => drawing,
      count: () => ({ lines: drawing.lines.length, colours: new Set(drawing.lines.map(l => l.color)).size,
                      ink: drawing.lines.reduce((sum, l) => sum + l.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l.pts[i][0], p[1] - l.pts[i][1]), 0), 0) }),
      setColor(value) { color = value; }, setWidth(value) { width = value; },
      undo() { if (!locked) { drawing.lines.pop(); draw(); if (opts.onChange) opts.onChange(); } },
      clear() { if (!locked) { drawing.lines.length = 0; draw(); if (opts.onChange) opts.onChange(); } },
      lock() { locked = true; finger = null; line = null; },
      /** Ask where the eyes go: two touches, then `then` is called. noEyes() skips it. */
      eyes(then) { wantEyes = then; },
      noEyes() { const then = wantEyes; wantEyes = null; if (then) then(); },
      /** It comes alive. */
      alive(how) { kind = how; began = Date.now(); cancelAnimationFrame(frame); loop(); },
      destroy() {
        gone = true; cancelAnimationFrame(frame);
        canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
        canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
      },
    };
  }

  // ---- the game's own meter, for a box without a judge -------------------------------------
  /** A score, 1 to 10, from how much was drawn: lines, colours, eyes. Never mean, never a 10.
   *  It cannot tell a pig from a scribble, so it praises what it can count. */
  function meter(count, eyes, thing) {
    if (!count.lines) return { score: 1, sees: '', says: 'I can only see the shape. Draw all over it next time!', match: 'empty' };
    const score = Math.min(9, 4 + (count.lines >= 3 ? 1 : 0) + (count.lines >= 7 ? 1 : 0) + (count.colours >= 2 ? 1 : 0) + (count.colours >= 3 ? 1 : 0) + (eyes ? 1 : 0));
    const what = `What ${thing.replace(/^the /, 'a ')}!`;
    const more = count.colours >= 3 ? ' So many colours!' : (eyes ? ' I love its eyes.' : (count.lines >= 7 ? ' So much to look at.' : ''));
    return { score, sees: '', says: what + more, match: '' };
  }
  const stars = score => Math.max(1, Math.min(5, Math.round(score / 2)));

  /** Ask the box's judge about a drawing. Resolves with its verdict, or the meter's when there is none in time. */
  function judged(drawing, count, idea, shapeName, others) {
    const own = meter(count, drawing.eyes.length, idea[0]);
    if (!count.lines) return Promise.resolve(own);
    const asked = fetch('/api/doodle/judge', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: picture(drawing), asked: idea[0], shape: shapeName, others, strokes: count.lines, colours: count.colours }),
    }).then(r => r.json()).then(v => (v && typeof v.score === 'number' && v.says ? v : own)).catch(() => own);
    return Promise.race([asked, wait(20000).then(() => own)]);
  }

  // ==========================================================================
  // DOODLE BUG
  // ==========================================================================
  QuizDex.register({
    id: 'bug', title: 'Doodle Bug', icon: '🐛', subject: 'world', min: 3, max: 14, party: true,
    blurb: 'A shape, and something to make of it. Draw it, give it eyes, and it comes alive.',
    start(ctx) {
      const players = ctx.sides, alone = players.length < 2;
      const rounds = alone ? 3 : 2;
      // one thing to draw for each round: the shape and the things come from the youngest player's level
      const choices = menu(Math.min(...players.map(p => p.level)));
      const asked = [];
      while (asked.length < rounds) {
        const one = pick(choices), idea = pick(one.ideas);
        if (!asked.some(a => a.idea[0] === idea[0])) asked.push({ shape: one.shape, idea });
      }
      const totals = players.map(() => 0), kept = [];           // kept: every drawing with its verdict, for the end
      let tool = null, turn = 0, round = 0, timer = 0;
      this.stop = () => { clearInterval(timer); if (tool) { tool.destroy(); tool = null; } };
      ctx.ahead(asked.map(a => `Turn ${SHAPES[a.shape][0]} into ${a.idea[0]}!`).concat(asked.map(a => a.idea[3]).filter(Boolean),
        ['Where do its eyes go? Tap two times.', 'It is alive!', 'The judge is looking.'], players.map(p => `${p.name}, your turn!`)));

      const next = () => {
        clearInterval(timer);
        if (tool) { tool.destroy(); tool = null; }
        if (!ctx.alive()) return;
        if (round >= rounds) return finish();
        const player = players[turn], job = asked[round], idea = job.idea, shape = SHAPES[job.shape];
        const ask = `Turn ${shape[0]} into ${idea[0]}!`;
        ctx.stage.innerHTML = ctx.head(round, rounds, alone ? totals[0] : round) +
          `<div class="qg-round qg-doodle">
             <div class="qg-ask"><span class="qg-doodle-pic" aria-hidden="true">${idea[1]}</span> Turn ${_esc(shape[0])} into <b>${_esc(idea[0])}</b>${alone ? '' : ` <i class="qg-doodle-who"><span class="qd-av">${player.avatar}</span>${_esc(player.name)}</i>`}</div>
             <div class="qg-doodle-sheet"><canvas class="qg-canvas" width="720" height="720" aria-label="The sheet to draw on. It starts with ${_esc(shape[0])}."></canvas>
               <div class="qg-doodle-over" hidden></div><div class="qg-doodle-says" hidden></div></div>
             <div class="qg-doodle-tools">
               <div class="qg-crayons" role="group" aria-label="Crayons">${CRAYONS.map((c, i) => `<button type="button" class="${i ? '' : 'on'}" data-color="${c}" style="--ink:${c}" aria-label="Crayon ${i + 1}"></button>`).join('')}</div>
               <button type="button" class="qg-thick" data-width="2.6" aria-label="A thin line"><i style="--w:6px"></i></button>
               <button type="button" class="qg-thick" data-width="5.4" aria-label="A thick line"><i style="--w:13px"></i></button>
             </div>
             ${alone ? '' : '<div class="qg-bar"><i style="width:100%"></i></div>'}
             <div class="qg-foot"><button type="button" class="qg-again" data-do="hear">🔊 Again</button><button type="button" class="qg-again" data-do="undo">↶ Undo</button><button type="button" class="qg-clear" data-do="clear">Start over</button><button type="button" class="quiz-big" data-do="done">Done ✓</button><div class="qg-say" aria-live="polite"></div></div>
           </div>`;
        const root = ctx.stage.querySelector('.qg-doodle');
        const over = root.querySelector('.qg-doodle-over'), bubble = root.querySelector('.qg-doodle-says');
        const line = root.querySelector('.qg-say');
        const mine = tool = sheet(root.querySelector('canvas'), { start: shape[1].map(pts => ({ color: START_INK, width: 2.6, pts })) });
        root.querySelectorAll('[data-color]').forEach(b => b.addEventListener('click', () => {
          root.querySelectorAll('[data-color]').forEach(o => o.classList.toggle('on', o === b));
          mine.setColor(b.dataset.color);
        }));
        const thick = Array.from(root.querySelectorAll('[data-width]'));
        thick[0].classList.add('on');
        thick.forEach(b => b.addEventListener('click', () => { thick.forEach(o => o.classList.toggle('on', o === b)); mine.setWidth(Number(b.dataset.width)); }));
        root.querySelector('[data-do="undo"]').addEventListener('click', () => mine.undo());
        root.querySelector('[data-do="clear"]').addEventListener('click', () => mine.clear());
        root.querySelector('[data-do="hear"]').addEventListener('click', () => ctx.say(ask, { always: true }));
        let done = false;

        const reveal = async () => {                      // eyes are in: it comes alive, and is judged
          if (!ctx.alive() || mine !== tool) return;
          over.hidden = true;
          const count = mine.count();
          const verdict = judged(mine.drawing(), count, idea, shape[0], pick3(choices, idea[0]));
          mine.alive(idea[2]);
          ctx.sound(true);
          if (idea[3]) { bubble.textContent = idea[3]; bubble.hidden = false; }
          line.textContent = 'It is alive!';
          await ctx.say(idea[3] || 'It is alive!');
          if (!ctx.alive() || mine !== tool) return;
          line.textContent = 'The judge is looking…';
          const [v] = await Promise.all([verdict, wait(1600)]);
          if (!ctx.alive() || mine !== tool) return;
          bubble.hidden = true;
          totals[turn] += v.score;
          kept.push({ player: turn, round, drawing: mine.drawing(), kind: idea[2], idea, verdict: v });
          const last = round === rounds - 1 && turn === players.length - 1;
          root.querySelector('.qg-foot').innerHTML = `
            <div class="qg-verdict">
              <div class="qg-verdict-stars" aria-label="${stars(v.score)} of 5 stars">${[1, 2, 3, 4, 5].map(i => `<span class="${i <= stars(v.score) ? 'won' : ''}">★</span>`).join('')}<b>${v.score}<small>/10</small></b></div>
              ${v.sees ? `<div class="qg-verdict-sees">The judge sees: <b>${_esc(v.sees)}</b></div>` : ''}
              <div class="qg-verdict-says">${_esc(v.says)}</div>
            </div>
            <button type="button" class="quiz-big" data-do="on">${last ? (alone ? 'Finish' : 'Who won?') : (alone ? 'Next doodle' : 'Next player')}</button>`;
          root.querySelector('[data-do="on"]').addEventListener('click', () => {
            turn += 1;
            if (turn >= players.length) { turn = 0; round += 1; }
            next();
          });
          ctx.say(v.says);
        };
        const finishDrawing = () => {
          if (done || !ctx.alive()) return;
          done = true;
          clearInterval(timer);
          mine.lock();
          root.querySelector('.qg-doodle-tools').hidden = true;
          const bar = root.querySelector('.qg-bar');
          if (bar) bar.hidden = true;
          root.querySelector('.qg-foot').innerHTML = '<div class="qg-say" aria-live="polite"></div>';
          if (!mine.count().lines) return reveal();      // nothing was drawn: nothing to put eyes on
          over.innerHTML = '<span>👀 Where do its eyes go? Tap two times.</span><button type="button" class="qg-skip">No eyes</button>';
          over.hidden = false;
          ctx.say('Where do its eyes go? Tap two times.');
          mine.eyes(reveal);
          over.querySelector('button').addEventListener('click', () => mine.noEyes());
        };
        root.querySelector('[data-do="done"]').addEventListener('click', finishDrawing);
        if (!alone) {                                    // a turn lasts a minute and a half
          const until = Date.now() + 90000, bar = root.querySelector('.qg-bar i');
          timer = setInterval(() => {
            const left = until - Date.now();
            bar.style.width = Math.max(0, left / 900) + '%';
            if (left <= 0) finishDrawing();
          }, 250);
        }
        ctx.say(alone ? ask : `${player.name}, your turn! ${ask}`);
      };
      // three other things of the game, for the judge to choose among
      const pick3 = (list, not) => {
        const names = [...new Set(list.flatMap(one => one.ideas.map(i => i[0])))].filter(n => n !== not);
        return names.sort(() => Math.random() - 0.5).slice(0, 6);
      };

      const finish = () => {
        if (alone) return ctx.finish(10 * totals[0] / rounds);
        // on the end screen each player's best drawing is alive again, small
        ctx.finishParty(totals, rounds * 10, (el, i) => {
          const best = kept.filter(k => k.player === i).sort((a, b) => b.verdict.score - a.verdict.score)[0];
          if (!best) return;
          const small = document.createElement('canvas');
          small.width = small.height = 220;
          el.appendChild(small);
          const pen = small.getContext('2d'), began = Date.now();
          const loop = () => {
            if (!document.body.contains(small)) return;
            pen.clearRect(0, 0, 220, 220);
            paint(pen, best.drawing, { at: [0, 0, 220], kind: best.kind, t: (Date.now() - began) / 1000 });
            requestAnimationFrame(loop);
          };
          loop();
        });
      };
      next();
    },
  });

  return { SHAPES, IDEAS, MOVES, CRAYONS, menu, meter, stars, paint, picture, sheet };
})();
window.Doodle = Doodle;
