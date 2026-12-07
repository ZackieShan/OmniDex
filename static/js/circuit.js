/* OmniDex circuit.js — Circuit Builder, QuizDex's game of batteries and bulbs.
 *
 * There is a board of pegs. A part sits between two pegs that are next to each other: a wire,
 * a battery, a bulb, a switch, and further on a resistor, an LED, a diode, a capacitor, a fan,
 * a buzzer, a push button. The board is alive all the time: the moment a loop is whole the
 * electricity goes round it, shown as dots that move (faster for more amps), the bulb glows by
 * what flows through it, too much pops it, and a wire straight across a battery makes it hot.
 *
 * With a finger: draw from peg to peg to lay wire (or the part that is chosen, the way the
 * finger went); tap a gap to put the chosen part there; tap a switch to work it, a popped bulb
 * for a new one, any other part to choose it. The chosen part can be turned round, given
 * another value (a resistor's ohms, a capacitor's farads) or taken away, and its volts and
 * amps are shown.
 *
 * Twenty-eight tasks in five parts: BUILD one that does what is asked, MEND one that does not
 * work, and WORK OUT one by its numbers. A task knows by itself when it has been done, and
 * says what is still missing while it has not.
 *
 * Besides them there is the sandbox: a board sixteen times as big, seen through a window that
 * can be moved and widened, with every part there is and three kinds more that make a build run
 * by itself (a clock, a relay in pieces, a counter). A player keeps eight builds there.
 *
 * How the electricity is worked out, and the tasks themselves, are in circuitsim.js. This file
 * is the board, the fingers and the show.
 */
const Circuit = (function () {
  'use strict';

  const C = CircuitSim;
  const W = 640, H = 392, X0 = 40, Y0 = 36, U = 80;       // the board in its own units: a peg every 80
  const KEEP = 'quiz_circuit';
  const INK = { loose: '#f0a550', fixed: '#8ea3b8', dot: '#fff7c2', edge: '#0c1218', text: '#e9f1fa', dim: '#9fb3c8' };
  const LED_INK = { red: [255, 82, 82], yellow: [255, 212, 59], green: [64, 214, 127], blue: [79, 157, 255] };
  const BANDS = ['#15171a', '#7a4a21', '#d63a2f', '#f08a24', '#f2d024', '#3aa655', '#2f6fd6', '#8a4fc7', '#8b8f94', '#f5f5f5'];   // a resistor's stripes, 0 to 9
  const BODY = { wire: 0, cell: 26, bulb: 15, switch: 14, button: 13, res: 20, led: 12, diode: 16, cap: 11, fan: 17, buzzer: 14, clock: 14, coil: 16, contact: 14, opener: 14, count: 18 };   // half the length of each part's body, as it is measured in body()
  const BIG = 1.3;                                         // and how much bigger than that a body is drawn
  const SHORT_NAME = { button: 'Button', coil: 'Coil', contact: 'Contact', opener: 'Opener' };
  const RELAY_INK = { A: '#ff8a3d', B: '#30a7d7', C: '#3ddc84', D: '#b57bff' };                    // each relay's colour: its coil and its contacts wear it
  const BULB_INK = { white: [255, 243, 168], red: [255, 118, 108], yellow: [255, 214, 90], green: [118, 255, 160], blue: [120, 182, 255] };   // a lit bulb, by its colour
  const PRAISE = ['You did it!', 'That is it!', 'Well done!', 'It works!'];
  const BUZZ_FOR = 4;                                      // seconds a buzzer is heard at a stretch, in a task
  const QUIET_AFTER = 20;                                  // in the sandbox, where things run by themselves: seconds after the last touch for which buzzers are heard
  const BUILDS = 8;                                        // how many builds a player keeps in the sandbox

  const xy = n => [X0 + C.colOf(n) * U, Y0 + C.rowOf(n) * U];
  const mid = p => { const a = xy(p.a), b = xy(p.b); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const rgb = (ink, alpha) => `rgba(${ink[0]},${ink[1]},${ink[2]},${alpha})`;
  const ledInk = p => LED_INK[C.valueOf(p)] || LED_INK.red;

  /** Draw inside a part's own frame: its `a` end at -40, its `b` end at +40. */
  function within(c, p, draw) {
    const a = xy(p.a), b = xy(p.b), angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    c.save();
    c.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    c.rotate(angle);
    draw(angle);
    c.restore();
  }

  /** One part, drawn in its own frame. `o`: t (seconds, for what moves), angle (to keep signs upright), full (the volts a full capacitor has). */
  function body(c, p, o) {
    o = o || {};
    const t = o.t || 0, lead = p.fixed ? INK.fixed : INK.loose;
    const line = (x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
    const dot = (x, y, r, ink) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = ink; c.fill(); };
    const box = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
    const leads = half => {
      c.lineCap = 'round';
      c.strokeStyle = INK.edge; c.lineWidth = 8; line(-40, 0, -half * BIG, 0); line(half * BIG, 0, 40, 0);
      c.strokeStyle = lead; c.lineWidth = 5; line(-40, 0, -half * BIG, 0); line(half * BIG, 0, 40, 0);
      c.scale(BIG, BIG);                                   // what follows is the body
    };
    const upright = (text, x, y, size, ink) => {
      c.save(); c.translate(x, y); c.rotate(-(o.angle || 0));
      c.font = `800 ${size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink; c.fillText(text, 0, 0.5);
      c.restore();
    };
    const crack = () => { c.strokeStyle = '#0b0e12'; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-3, -11); c.lineTo(2, -4); c.lineTo(-3, 1); c.lineTo(3, 9); c.stroke(); };

    switch (p.kind) {
      case 'wire':
        c.lineCap = 'round';
        c.strokeStyle = INK.edge; c.lineWidth = 8; line(-40, 0, 40, 0);
        c.strokeStyle = lead; c.lineWidth = 5; line(-40, 0, 40, 0);
        break;
      case 'cell': {
        leads(BODY.cell);
        const cells = Math.max(1, Math.round(C.valueOf(p) / 1.5));
        box(-24, -12, 46, 24, 5); c.fillStyle = '#3b4552'; c.fill();
        c.save(); box(-24, -12, 46, 24, 5); c.clip(); c.fillStyle = '#f5b83d'; c.fillRect(5, -12, 17, 24); c.restore();
        box(22, -5, 4, 10, 2); c.fillStyle = '#f5b83d'; c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 1.5; c.lineCap = 'butt';
        for (let k = 1; k < cells; k++) line(-24 + 29 * k / cells, -12, -24 + 29 * k / cells, 12);       // a pack shows its cells
        box(-24, -12, 46, 24, 5); c.lineWidth = 2; c.strokeStyle = INK.edge; c.stroke();
        upright('+', 13.5, 0, 14, '#3a2a05');
        if (cells < 3) upright('−', -14, 0, 14, '#c9d4df');
        if (Math.abs(p.i || 0) > C.SHORT) {                                                             // a short circuit: it is getting hot
          c.globalAlpha = 0.4 + 0.25 * Math.sin(t * 10);
          box(-27, -15, 56, 30, 7); c.fillStyle = '#ff4d3d'; c.fill();
          c.globalAlpha = 1;
        }
        break;
      }
      case 'bulb': {
        leads(BODY.bulb);
        const g = C.glow(p), k = Math.min(1, g);
        c.beginPath(); c.arc(0, 0, 15, 0, 7);
        const lit = BULB_INK[C.valueOf(p)] || BULB_INK.white;
        c.fillStyle = p.blown ? '#2b2e34' : (g > 1.25 && lit === BULB_INK.white ? '#fffbe6' : `rgb(${Math.round(29 + (lit[0] - 29) * k)},${Math.round(39 + (lit[1] - 39) * k)},${Math.round(51 + (lit[2] - 51) * k)})`);
        c.fill();
        c.lineWidth = 2; c.strokeStyle = p.blown ? '#5d6875' : '#b8c7d6'; c.stroke();
        c.lineWidth = 1.6; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = p.blown ? '#5d6875' : (g > 0.15 ? '#8a5a00' : '#8795a3');
        if (p.blown) { line(-15, 0, -9, 3); line(-9, 3, -5, -3); line(15, 0, 9, 3); line(9, 3, 6, -2); crack(); }
        else { c.beginPath(); c.moveTo(-15, 0); c.lineTo(-9, 3); c.lineTo(-5, -4); c.lineTo(-1, 3); c.lineTo(3, -4); c.lineTo(7, 3); c.lineTo(9, 3); c.lineTo(15, 0); c.stroke(); }
        break;
      }
      case 'switch': {
        leads(BODY.switch);
        const ink = p.on ? '#7ee081' : '#e6edf3', x = p.on ? 14 : 9, y = p.on ? 0 : -14;
        c.lineCap = 'round';
        c.strokeStyle = INK.edge; c.lineWidth = 8; line(-14, 0, x, y);
        c.strokeStyle = ink; c.lineWidth = 5; line(-14, 0, x, y);
        dot(-14, 0, 4.5, '#c9d4df'); dot(14, 0, 4.5, '#c9d4df'); dot(x, y, 3.2, ink);
        break;
      }
      case 'button': {
        leads(BODY.button);
        const y = p.on ? -4 : -11;
        dot(-13, 0, 4, '#c9d4df'); dot(13, 0, 4, '#c9d4df');
        c.lineCap = 'round';
        c.strokeStyle = INK.edge; c.lineWidth = 7; line(-15, y, 15, y);
        c.strokeStyle = p.on ? '#7ee081' : '#e6edf3'; c.lineWidth = 4; line(-15, y, 15, y);
        box(-8, y - 10, 16, 8, 3); c.fillStyle = '#e5484d'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK.edge; c.stroke();
        break;
      }
      case 'res': {
        leads(BODY.res);
        box(-20, -8, 40, 16, 6); c.fillStyle = '#dcc69b'; c.fill();
        const v = C.valueOf(p), m = Math.floor(Math.log10(v) + 1e-9) - 1;
        const first = Math.floor(v / Math.pow(10, m + 1) + 1e-9), second = Math.floor(v / Math.pow(10, m) + 1e-9) % 10;
        c.save(); box(-20, -8, 40, 16, 6); c.clip();
        [[-15, first], [-9, second], [-3, m]].forEach(([x, n]) => { c.fillStyle = BANDS[Math.max(0, Math.min(9, n))]; c.fillRect(x, -8, 4, 16); });
        c.fillStyle = '#c9a227'; c.fillRect(10, -8, 4, 16);
        c.restore();
        box(-20, -8, 40, 16, 6); c.lineWidth = 2; c.strokeStyle = INK.edge; c.stroke();
        break;
      }
      case 'led': {
        leads(BODY.led);
        const ink = ledInk(p), g = Math.min(1, C.glow(p));
        c.beginPath(); c.arc(0, 0, 12, 0, 7);
        c.fillStyle = p.blown ? '#3a3d42' : rgb(ink, 0.32 + 0.68 * g); c.fill();
        c.lineWidth = 2; c.strokeStyle = p.blown ? '#6b7785' : rgb(ink, 1); c.stroke();
        c.beginPath(); c.moveTo(-6, -6); c.lineTo(-6, 6); c.lineTo(4, 0); c.closePath(); c.fillStyle = 'rgba(255,255,255,0.92)'; c.fill();      // the way it lets electricity through
        c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = 2; c.lineCap = 'butt'; line(5, -6, 5, 6);
        if (p.blown) crack();
        break;
      }
      case 'diode': {
        leads(BODY.diode);
        box(-16, -7.5, 32, 15, 3); c.fillStyle = '#20262e'; c.fill();
        c.fillStyle = '#c9d4df'; c.fillRect(9, -7.5, 4, 15);
        box(-16, -7.5, 32, 15, 3); c.lineWidth = 2; c.strokeStyle = '#7b8896'; c.stroke();
        c.beginPath(); c.moveTo(-10, -5); c.lineTo(-10, 5); c.lineTo(0, 0); c.closePath(); c.fillStyle = '#fff'; c.fill();
        break;
      }
      case 'cap': {
        leads(BODY.cap);
        const level = Math.min(1, Math.abs(p.vc || 0) / (o.full || 3));
        box(-11, -16, 22, 32, 5); c.fillStyle = '#1e3b5c'; c.fill();
        if (level > 0.01) {                                                 // how full it is
          c.save(); box(-11, -16, 22, 32, 5); c.clip();
          c.fillStyle = 'rgba(94,224,255,0.88)'; c.fillRect(-11, 16 - 32 * level, 22, 32 * level);
          c.restore();
        }
        box(-11, -16, 22, 32, 5); c.lineWidth = 2; c.strokeStyle = '#8fc1f0'; c.stroke();
        break;
      }
      case 'fan': {
        leads(BODY.fan);
        c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fillStyle = '#131b25'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#9fb3c8'; c.stroke();
        c.save(); c.rotate(p.spin || 0);
        for (let k = 0; k < 3; k++) { c.rotate(Math.PI * 2 / 3); c.beginPath(); c.ellipse(8, 0, 7, 3.6, 0.5, 0, 7); c.fillStyle = '#7fd1ff'; c.fill(); }
        c.restore();
        dot(0, 0, 3.5, '#e6edf3');
        break;
      }
      case 'buzzer': {
        leads(BODY.buzzer);
        c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fillStyle = '#23272e'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#7b8896'; c.stroke();
        dot(0, 0, 3.5, '#07090c');
        if (Math.abs(p.i || 0) >= C.BUZZES) {                               // it is sounding
          c.strokeStyle = '#ffd43b'; c.lineWidth = 2; c.lineCap = 'round';
          [0, 0.5].forEach(shift => {
            const k = (t * 3 + shift) % 1, r = 18 + 9 * k;
            c.globalAlpha = 1 - k;
            c.beginPath(); c.arc(0, 0, r, -2.2, -0.94); c.stroke();
            c.beginPath(); c.arc(0, 0, r, 0.94, 2.2); c.stroke();
          });
          c.globalAlpha = 1;
        }
        break;
      }
      case 'clock': {                                    // a dial whose hand goes round once for each closing and opening
        leads(BODY.clock);
        const span = 2 * (C.valueOf(p) || 0.5), hand = ((o.now || 0) % span) / span * Math.PI * 2;
        c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fillStyle = '#18222e'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = p.on ? '#7ee081' : '#8795a3'; c.stroke();
        c.save(); c.rotate(hand - (o.angle || 0)); c.strokeStyle = '#e6edf3'; c.lineWidth = 2.2; c.lineCap = 'round'; line(0, 0, 0, -10); c.restore();
        dot(0, 0, 2, '#e6edf3');
        break;
      }
      case 'coil': {                                     // a relay's coil: it lights up in its relay's colour while it pulls
        leads(BODY.coil);
        const which = C.valueOf(p) || 'A', ink = RELAY_INK[which] || RELAY_INK.A, pulled = !!(o.pulled && o.pulled[which]);
        box(-16, -10, 32, 20, 4); c.fillStyle = pulled ? ink : '#1b2530'; c.fill(); c.lineWidth = 2; c.strokeStyle = ink; c.stroke();
        c.strokeStyle = pulled ? '#0c1218' : ink; c.lineWidth = 1.6; c.lineCap = 'round';
        for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(-9 + k * 6, 4, 3, Math.PI, 0); c.stroke(); }
        upright(which, 0, -4, 9.5, pulled ? '#0c1218' : '#e6edf3');
        break;
      }
      case 'contact': case 'opener': {                   // a switch its relay works: a contact shuts when the relay pulls, an opener opens
        leads(BODY.contact);
        const which = C.valueOf(p) || 'A', ink = RELAY_INK[which] || RELAY_INK.A, shut = !!p.on, x = shut ? 14 : 9, y = shut ? 0 : -14;
        c.lineCap = 'round';
        c.strokeStyle = INK.edge; c.lineWidth = 8; line(-14, 0, x, y);
        c.strokeStyle = ink; c.lineWidth = 5; line(-14, 0, x, y);
        dot(-14, 0, 4.5, '#c9d4df'); dot(14, 0, 4.5, '#c9d4df');
        upright(which, 0, 14, 9.5, ink);
        if (p.kind === 'opener') { c.save(); c.translate(0, 14); c.rotate(-(o.angle || 0)); c.strokeStyle = ink; c.lineWidth = 1.6; line(-4, -6.5, 4, -6.5); c.restore(); }      // a stroke over its letter: "not"
        break;
      }
      case 'count': {                                    // a small window with a number in it
        leads(BODY.count);
        box(-18, -12, 36, 24, 4); c.fillStyle = '#0b1016'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#7b8896'; c.stroke();
        upright(String(Math.min(9999, p.n || 0)), 0, 0, 13, '#7ee081');
        break;
      }
      default: break;
    }
  }

  /** What is flowing through a part, as dots along it (hidden where its body is). */
  function flow(c, p) {
    const i = p.i || 0;
    if (Math.abs(i) < 5e-5) return;
    const a = xy(p.a), b = xy(p.b), half = (BODY[p.kind] || 0) * BIG;
    c.fillStyle = INK.dot;
    c.globalAlpha = Math.min(1, 0.6 + Math.abs(i));
    for (let s = (((p.ph || 0) % 20) + 20) % 20; s < U; s += 20) {
      if (Math.abs(s - U / 2) < half) continue;
      c.beginPath(); c.arc(a[0] + (b[0] - a[0]) * s / U, a[1] + (b[1] - a[1]) * s / U, 2.8, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
  }

  /** A part's numbers, in the two short lines written beside it. */
  function numbersOf(p) {
    switch (p.kind) {
      case 'cell': return [C.volts(C.valueOf(p)), C.amps(p.i)];
      case 'bulb': return p.blown ? ['popped'] : [C.amps(p.i), C.volts(p.v)];
      case 'res': return [C.ohms(C.valueOf(p)), C.volts(p.v) + ' · ' + C.amps(p.i)];
      case 'led': return p.blown ? ['popped'] : [C.amps(p.i), C.volts(p.v)];
      case 'diode': return [C.amps(p.i), C.volts(p.v)];
      case 'cap': return [C.farads(C.valueOf(p)), C.volts(p.vc)];
      case 'fan': case 'buzzer': case 'coil': return [C.amps(p.i)];
      case 'clock': return [C.valueWords ? C.valueWords(p) : ''];
      default: return [];
    }
  }
  function label(c, p, cols, rows) {
    const lines = numbersOf(p).filter(Boolean);
    if (!lines.length) return;
    const a = xy(p.a), b = xy(p.b), flat = a[1] === b[1], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
    const under = C.rowOf(p.a) < (rows || C.ROWS) - 1, right = C.colOf(p.a) < (cols || C.COLS) - 1;      // the last row writes above itself, the last column to its left
    c.textBaseline = 'middle'; c.lineJoin = 'round';
    lines.forEach((text, n) => {
      c.font = (n ? '600 10.5px' : '800 12px') + ' system-ui, sans-serif';
      c.textAlign = flat ? 'center' : (right ? 'left' : 'right');
      const tx = flat ? x : x + (right ? 29 : -29);
      const ty = flat ? (under ? y + 36 + n * 12 : y - 36 - (lines.length - 1 - n) * 12) : y - (lines.length - 1) * 6 + n * 12;
      c.lineWidth = 3.5; c.strokeStyle = 'rgba(8,13,19,0.92)'; c.strokeText(text, tx, ty);
      c.fillStyle = n ? INK.dim : INK.text; c.fillText(text, tx, ty);
    });
  }

  /** An idea, in dashes: what could be added, and a ring round what could be changed or taken away. */
  function hint(c, mark, t) {
    const p = { a: mark.a, b: mark.b, kind: mark.kind || 'wire' };
    if (mark.what === 'add') {
      c.globalAlpha = 0.6;
      within(c, p, angle => {
        if (p.kind === 'wire') { c.setLineDash([7, 7]); c.lineCap = 'butt'; c.lineWidth = 4; c.strokeStyle = '#ffffff'; c.beginPath(); c.moveTo(-34, 0); c.lineTo(34, 0); c.stroke(); c.setLineDash([]); }
        else body(c, p, { t, angle });
      });
      c.globalAlpha = 1;
      if (p.kind === 'wire') return;
    }
    const m = mid(p);
    c.setLineDash([5, 5]); c.lineWidth = 3; c.strokeStyle = mark.what === 'rub' ? '#ff6b5e' : '#ffcb05';
    c.beginPath(); c.arc(m[0], m[1], 36 + 2 * Math.sin((t || 0) * 5), 0, 7); c.stroke();
    c.setLineDash([]);
  }

  /**
   * The board, as much of it as is seen. `S` is how many canvas dots one unit is; `o`: t,
   * numbers, sel (the chosen part), ghost (an idea), path (pegs a finger has passed), tool,
   * view ({ zoom, x, y }: how much bigger than its own size the board is drawn, and which
   * point of it is in the top left corner), w and h (the window's size in units).
   */
  function paint(c, S, board, o) {
    o = o || {};
    const view = o.view || { zoom: 1, x: 0, y: 0 }, z = view.zoom, w = o.w || W, h = o.h || H;
    const cols = board.cols || C.COLS, rows = board.rows || C.ROWS;
    c.setTransform(S, 0, 0, S, 0, 0);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.setLineDash([]);
    c.fillStyle = '#080e15'; c.fillRect(0, 0, w, h);                       // what lies beyond the board's edge
    c.setTransform(S * z, 0, 0, S * z, -view.x * S * z, -view.y * S * z);
    c.fillStyle = '#101a26'; c.fillRect(0, 0, 2 * X0 + (cols - 1) * U, 2 * Y0 + (rows - 1) * U);
    const dot = (x, y, r, ink) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = ink; c.fill(); };
    const left = view.x - 60, right = view.x + w / z + 60, top = view.y - 60, bottom = view.y + h / z + 60;
    const parts = board.parts.filter(p => { const m = mid(p); return m[0] >= left && m[0] <= right && m[1] >= top && m[1] <= bottom; });      // only what is in the window is drawn
    if (z >= 0.34) {
      const c0 = Math.max(0, Math.floor((left - X0) / U)), c1 = Math.min(cols - 1, Math.ceil((right - X0) / U));
      const r0 = Math.max(0, Math.floor((top - Y0) / U)), r1 = Math.min(rows - 1, Math.ceil((bottom - Y0) / U));
      for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) dot(X0 + col * U, Y0 + row * U, 3.2, '#2f4154');
    }
    const full = Math.max(1.5, board.parts.reduce((sum, p) => sum + (p.kind === 'cell' ? C.valueOf(p) : 0), 0));
    const how = angle => ({ t: o.t, angle, full, now: board.t || 0, pulled: board.pulled });
    (o.ghost || []).forEach(mark => { const there = mark.what === 'add' ? C.at(board, mark.a, mark.b) : null; if (!there || there.kind !== mark.kind) hint(c, mark, o.t); });   // (an idea taken up is not drawn any more)
    parts.forEach(p => { if (p.kind === 'wire') within(c, p, angle => body(c, p, how(angle))); });
    if (z >= 0.4) parts.forEach(p => flow(c, p));
    parts.forEach(p => { if (p.kind !== 'wire') within(c, p, angle => body(c, p, how(angle))); });
    if (z >= 0.34) {
      const joints = new Set();
      parts.forEach(p => { joints.add(p.a); joints.add(p.b); });
      joints.forEach(n => { const at = xy(n); dot(at[0], at[1], 5.4, INK.edge); dot(at[0], at[1], 3.8, '#d5dee8'); });
    }
    // the light of what glows
    c.globalCompositeOperation = 'lighter';
    parts.forEach(p => {
      const g = C.glow(p);
      if (g < 0.05) return;
      const m = mid(p), bulb = p.kind === 'bulb', r = (bulb ? 26 : 20) + (bulb ? 44 : 28) * Math.min(1.4, g);
      const own = bulb ? (BULB_INK[C.valueOf(p)] || BULB_INK.white) : null;
      const ink = bulb ? (own !== BULB_INK.white ? own : (g > 1.25 ? [255, 250, 225] : [255, 226, 120])) : ledInk(p);
      const light = c.createRadialGradient(m[0], m[1], 2, m[0], m[1], r);
      light.addColorStop(0, rgb(ink, Math.min(0.85, 0.2 + 0.5 * g)));
      light.addColorStop(1, rgb(ink, 0));
      c.fillStyle = light; c.beginPath(); c.arc(m[0], m[1], r, 0, 7); c.fill();
    });
    c.globalCompositeOperation = 'source-over';
    if (o.numbers && z >= 0.7) parts.forEach(p => label(c, p, cols, rows));
    if (o.sel && board.parts.includes(o.sel)) {
      within(c, o.sel, () => { c.setLineDash([6, 5]); c.lineWidth = 2.5; c.strokeStyle = '#ffcb05'; c.beginPath(); c.roundRect(-41, -26, 82, 52, 13); c.stroke(); c.setLineDash([]); });
    }
    if (o.path && o.path.length) {                         // a line being drawn, from peg to peg
      const pegs = o.tool === 'wire' ? o.path : o.path.slice(0, 2);
      c.setLineDash([8, 6]); c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,0.85)';
      c.beginPath();
      pegs.forEach((n, k) => { const at = xy(n); if (k) c.lineTo(at[0], at[1]); else c.moveTo(at[0], at[1]); });
      c.stroke(); c.setLineDash([]);
      const last = xy(pegs[pegs.length - 1]);
      c.lineWidth = 2.5; c.strokeStyle = '#ffcb05'; c.beginPath(); c.arc(last[0], last[1], 11, 0, 7); c.stroke();
    }
  }

  /** The peg a point is at (within `reach`), or null. */
  function pegAt(x, y, reach, cols, rows) {
    const col = Math.round((x - X0) / U), row = Math.round((y - Y0) / U);
    if (col < 0 || col >= (cols || C.COLS) || row < 0 || row >= (rows || C.ROWS)) return null;
    return Math.hypot(x - (X0 + col * U), y - (Y0 + row * U)) <= reach ? C.peg(col, row) : null;
  }
  /** The gap between two pegs that a point is nearest to: { a, b, far } (a is the left or the upper peg). */
  function gapAt(x, y, cols, rows) {
    cols = cols || C.COLS; rows = rows || C.ROWS;
    const found = [];
    const col = Math.floor((x - X0) / U), row = Math.round((y - Y0) / U);
    if (col >= 0 && col < cols - 1 && row >= 0 && row < rows) found.push({ a: C.peg(col, row), b: C.peg(col + 1, row), far: Math.hypot(x - (X0 + (col + 0.5) * U), y - (Y0 + row * U)) });
    const col2 = Math.round((x - X0) / U), row2 = Math.floor((y - Y0) / U);
    if (col2 >= 0 && col2 < cols && row2 >= 0 && row2 < rows - 1) found.push({ a: C.peg(col2, row2), b: C.peg(col2, row2 + 1), far: Math.hypot(x - (X0 + col2 * U), y - (Y0 + (row2 + 0.5) * U)) });
    found.sort((p, q) => p.far - q.far);
    return found[0] || null;
  }
  /** How far a point is from the stretch between two pegs. */
  function farFrom(x, y, p) {
    const a = xy(p.a), b = xy(p.b), dx = b[0] - a[0], dy = b[1] - a[1];
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - (a[0] + dx * k), y - (a[1] + dy * k));
  }
  /** A part put down with a tap: a battery's plus end is up or to the right, an arrow points right or down. */
  function tapped(kind, gap) {
    const flat = C.rowOf(gap.a) === C.rowOf(gap.b);
    return kind === 'cell' && !flat ? [gap.b, gap.a] : [gap.a, gap.b];
  }

  /** In words, the part that is chosen and what it is doing. */
  function describe(p, numbers) {
    const name = C.KINDS[p.kind].name;
    if (p.blown) return `${name}: popped. Tap it for a new one.`;
    switch (p.kind) {
      case 'cell': return `${name}: ${C.volts(C.valueOf(p))}` + (numbers ? `, giving ${C.amps(p.i)}` : '');
      case 'switch': return `${name}: ${p.on ? 'closed' : 'open'}`;
      case 'button': return name;
      case 'cap': return `${name}: holding ${C.volts(p.vc)}`;
      case 'clock': return `${name}: shut for ${C.valueOf(p)} s, then open for as long`;
      case 'coil': return `Coil of relay ${C.valueOf(p)}` + (numbers ? `: ${C.amps(p.i)} through it` : '');
      case 'contact': return `Contact of relay ${C.valueOf(p)}: ${p.on ? 'shut' : 'open'} (it shuts when the relay pulls)`;
      case 'opener': return `Opener of relay ${C.valueOf(p)}: ${p.on ? 'shut' : 'open'} (it opens when the relay pulls)`;
      case 'count': return `${name}: ${p.n || 0}`;
      case 'led': return `${name}, ${C.valueOf(p)}` + (numbers ? `: ${C.amps(p.i)} through it, ${C.volts(p.v)} across it` : '');
      default: return name + (numbers ? `: ${C.amps(p.i)} through it` + (p.kind === 'wire' ? '' : `, ${C.volts(p.v)} across it`) : '');
    }
  }

  QuizDex.register({
    id: 'circuit', title: 'Circuit Builder', icon: '⚡', subject: 'science', min: 4, max: 14, steps: [4, 6, 8, 10],
    tasks: true,                                       // it has tasks and no rounds: what a task is worth in game time it says itself (ctx.earn)
    blurb: 'Batteries, bulbs and switches, up to LEDs and capacitors. Build circuits, mend broken ones.',
    start(ctx) {
      const help = C.asked(ctx.level);
      const who = ctx.player || 'somebody';              // whose stars and whose builds these are, on this screen
      let kept = {};
      try { kept = JSON.parse(localStorage.getItem(KEEP) || '{}') || {}; } catch (e) { kept = {}; }
      if (typeof kept !== 'object') kept = {};
      const mine = kept[who] = (kept[who] && typeof kept[who] === 'object') ? kept[who] : {};
      if (!mine.done || typeof mine.done !== 'object') mine.done = {};
      const save = () => { try { localStorage.setItem(KEEP, JSON.stringify(kept)); return true; } catch (e) { return false; } };      // (false: this screen has no room left)
      const SAND = C.SAND || { cols: 32, rows: 20 };     // the sandbox's board
      const BENCH = { id: 'bench', bench: true, big: true, name: 'The sandbox', tip: 'A big board to build anything on.', have: help.bench };

      let at = C.MISSIONS.findIndex(m => !mine.done[m.id]);              // the first task not done yet; all done: the workbench
      let mission = null, board = C.blank(), undo = [], tool = 'wire', sel = null, shownFor = null, ghost = null, won = false, gone = false, frame = 0;
      let finger = null, path = null, downAt = null, lastAt = null, moved = false, pressed = null, stroke = null, listed = false;
      let dirty = true, lastCheck = 0, lastTime = 0, said = null, t = 0, buzzing = 0, noted = '', notedUntil = -1, wins = 0, finished = false;
      let view = { zoom: 1, x: 0, y: 0 }, panning = null, pinch = null, lastTouch = 0, saveTimer = 0;
      const buzz = new Map(), touches = new Map();       // the notes that are sounding; the fingers that are on the board
      this.stop = () => {
        gone = true; cancelAnimationFrame(frame); sound(null);
        if (mission && mission.bench) { clearTimeout(saveTimer); keep(); }
        if (wins && !finished && ctx.player) {            // a task was done and the player simply left: the score is kept all the same
          finished = true;
          try { fetch('/api/game/score', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: ctx.player, game: 'circuit', score: C.score(mine.done, ctx.level) }) }).catch(() => { /* next time */ }); } catch (e) { /* next time */ }
        }
      };
      ctx.ahead(C.MISSIONS.slice(Math.max(0, at), Math.max(0, at) + 2).map(m => m.tip));

      ctx.stage.innerHTML = `
        <div class="qg-round qg-circuit">
          <div class="qg-bridge-top">
            <button type="button" class="qg-again" data-do="back" aria-label="The task before">‹</button>
            <button type="button" class="qg-bridge-name" data-do="list" aria-label="All the tasks"><b></b><span class="qg-circuit-sort"></span></button>
            <button type="button" class="qg-again" data-do="bench" aria-label="The sandbox: a big board to build anything on">🧰</button>
            <button type="button" class="qg-again" data-do="on" aria-label="The next task">›</button>
          </div>
          <button type="button" class="qg-circuit-ask" data-do="hear" title="Hear it again"><span></span></button>
          <div class="qg-circuit-sheet"><canvas class="qg-canvas" width="1280" height="784" aria-label="The board. Draw from peg to peg to lay wire. Tap a gap to put a part there."></canvas>
            <div class="qg-circuit-view" hidden><button type="button" data-do="zoomout" aria-label="See more of the board">&minus;</button><button type="button" data-do="zoomin" aria-label="See it closer">+</button><button type="button" class="qg-tool" data-tool="move" aria-label="Move the board">✋</button></div>
            <div class="qg-bridge-list" hidden></div></div>
          <div class="qg-circuit-part"><span class="qg-circuit-what"></span><span class="qg-circuit-acts"></span></div>
          <div class="qg-circuit-kinds" role="group" aria-label="What to build with"></div>
          <div class="qg-circuit-tools">
            <button type="button" class="qg-tool" data-tool="rub">✖ Rub out</button>
            <button type="button" class="qg-again" data-do="undo">↶ Undo</button>
            <button type="button" class="qg-clear" data-do="clear">Start over</button>
            <button type="button" class="qg-watch" data-do="idea">💡 Idea</button>
            <button type="button" class="qg-again qg-circuit-num" data-do="numbers" aria-pressed="false">🔢 Numbers</button>
          </div>
          <div class="qg-foot"><div class="qg-say" aria-live="polite"></div>
            <button type="button" class="quiz-big qg-circuit-next" data-do="next" hidden>Next ›</button>
            <button type="button" class="qg-skip" data-do="done">I am done</button></div>
        </div>`;
      const root = ctx.stage.querySelector('.qg-circuit');
      const canvas = root.querySelector('canvas'), pen = canvas.getContext('2d');
      const say = root.querySelector('.qg-say'), list = root.querySelector('.qg-bridge-list');
      const $ = found => root.querySelector(found);

      const forced = () => !!(help.numbers || mission.numbers);          // the numbers belong to this level, or to this task
      const numbers = () => forced() || !!mine.numbers;
      const canSet = p => !!C.KINDS[p.kind].values && (mission.bench || ['res', 'cap', 'led'].includes(p.kind));   // in a task only what the task is about can be changed; in the sandbox everything
      const talk = words => { if (words !== said) { said = words; say.textContent = words; } };
      const note = (words, seconds) => { noted = words; notedUntil = t + (seconds || 2.5); talk(words); };      // said for a moment, over whatever else there is to say
      const keep = () => {                               // the sandbox's build, kept as it is now
        if (!Array.isArray(mine.builds)) mine.builds = [];
        mine.builds[mine.build || 0] = C.copyOf(board);
        if (!save() && !gone) note('This screen has no room left to keep this build. Clear a build you do not want.', 6);
      };
      const bump = () => { dirty = true; notedUntil = -1; lastTouch = t; if (mission.bench) { clearTimeout(saveTimer); saveTimer = setTimeout(() => { if (!gone && mission.bench) keep(); }, 600); } };
      /** The build that is open in the sandbox, made plain. A workbench from before the sandbox is carried into the first build, once. */
      const sandbox = () => {
        if (!Array.isArray(mine.builds)) {
          mine.builds = [];
          const old = mine.bench && C.fromOld ? C.plain(C.fromOld(mine.bench)) : null;
          if (old && old.parts.length) {
            const big = C.blank(SAND.cols, SAND.rows), by = C.peg(12, 7);
            old.parts.forEach(q => { const more = {}; ['value', 'on', 'n'].forEach(k => { if (q[k] !== undefined) more[k] = q[k]; }); C.put(big, q.kind, q.a + by, q.b + by, more); });
            mine.builds[0] = C.copyOf(big);
          }
          delete mine.bench;
        }
        mine.build = Number.isInteger(mine.build) && mine.build >= 0 && mine.build < BUILDS ? mine.build : 0;
        const kept = mine.builds[mine.build] ? C.plain(mine.builds[mine.build]) : null;
        return kept && kept.cols === SAND.cols && kept.rows === SAND.rows ? kept : C.blank(SAND.cols, SAND.rows);
      };
      /** Where a board's parts are: [left, top, right, bottom] in the board's own units (its middle, when it is empty). */
      const bounds = b => {
        if (!b.parts.length) { const m = [X0 + ((b.cols || C.COLS) - 1) * U / 2, Y0 + ((b.rows || C.ROWS) - 1) * U / 2]; return [m[0], m[1], m[0], m[1]]; }
        const box = [1e9, 1e9, -1e9, -1e9];
        b.parts.forEach(q => { const m = mid(q); box[0] = Math.min(box[0], m[0]); box[1] = Math.min(box[1], m[1]); box[2] = Math.max(box[2], m[0]); box[3] = Math.max(box[3], m[1]); });
        return box;
      };
      /** The window stays on the board, and shows no less than its own size and no more than all of the board. */
      const clampView = () => {
        const wide = 2 * X0 + ((board.cols || C.COLS) - 1) * U, tall = 2 * Y0 + ((board.rows || C.ROWS) - 1) * U;
        view.zoom = Math.max(Math.min(W / wide, H / tall), Math.min(1.2, view.zoom));
        const w = W / view.zoom, h = H / view.zoom;
        view.x = wide <= w ? (wide - w) / 2 : Math.max(0, Math.min(wide - w, view.x));
        view.y = tall <= h ? (tall - h) / 2 : Math.max(0, Math.min(tall - h, view.y));
      };
      /** Closer or further away, about a point of the window (its middle, when none is given). */
      const zoomBy = (by, cx, cy) => {
        if (!mission.big) return;
        cx = cx === undefined ? W / 2 : cx; cy = cy === undefined ? H / 2 : cy;
        const wx = view.x + cx / view.zoom, wy = view.y + cy / view.zoom;
        view.zoom *= by; clampView();
        view.x = wx - cx / view.zoom; view.y = wy - cy / view.zoom; clampView();
      };
      const remember = () => { undo.push(C.copyOf(board)); if (undo.length > 40) undo.shift(); };

      // ---- sounds: a buzzer that buzzes, a bulb that pops ----
      function sound(notes) {                            // the notes that should be sounding now (a set of hertz), or nothing
        const want = notes || new Set();
        buzz.forEach((osc, hz) => { if (!want.has(hz)) { try { osc.stop(); } catch (e) { /* it had stopped */ } buzz.delete(hz); } });
        want.forEach(hz => {
          if (buzz.has(hz) || buzz.size >= 4) return;
          try {
            if (typeof SkyDexAudio === 'undefined' || !SkyDexAudio.init()) return;
            const audio = SkyDexAudio.ctx, osc = audio.createOscillator(), gain = audio.createGain();
            osc.type = 'square'; osc.frequency.value = hz;
            gain.gain.value = 0.035 * (typeof getVolume === 'function' ? getVolume() : 0.85);
            osc.connect(gain); gain.connect(audio.destination); osc.start();
            buzz.set(hz, osc);
          } catch (e) { /* a game is never stopped by its sounds */ }
        });
      }
      function pop() {
        try {
          if (typeof SkyDexAudio === 'undefined' || !SkyDexAudio.init()) return;
          const audio = SkyDexAudio.ctx, now = audio.currentTime, osc = audio.createOscillator(), gain = audio.createGain();
          osc.type = 'triangle'; osc.frequency.setValueAtTime(520, now); osc.frequency.exponentialRampToValueAtTime(70, now + 0.16);
          gain.gain.setValueAtTime(0.22 * (typeof getVolume === 'function' ? getVolume() : 0.85), now); gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
          osc.connect(gain); gain.connect(audio.destination); osc.start(now); osc.stop(now + 0.2);
        } catch (e) { /* a game is never stopped by its sounds */ }
      }

      // ---- the top, the tools, the chosen part ----
      const refresh = () => {
        $('.qg-bridge-name b').textContent = mission.bench ? '🏗️ The sandbox' : `${at + 1}. ${mission.name}`;
        $('.qg-circuit-sort').textContent = mission.bench ? `build ${(mine.build || 0) + 1} of ${BUILDS} · ${board.parts.length} parts · tap for your builds` : `${C.KIND_MARK[mission.kind]} ${C.KIND_WORD[mission.kind]}${mine.done[mission.id] ? ' · ⭐ done' : ''}`;
        root.classList.toggle('sand', !!mission.big);
        $('.qg-circuit-view').hidden = !mission.big;
        $('[data-do="idea"]').hidden = !!mission.bench;
        $('.qg-circuit-ask span').textContent = mission.tip;
        $('[data-do="back"]').disabled = at <= 0;
        $('[data-do="on"]').disabled = at < 0 || at >= C.MISSIONS.length - 1;
        $('[data-do="back"]').hidden = $('[data-do="on"]').hidden = !!mission.bench;        // (the sandbox is not one of a row of tasks)
        $('[data-do="bench"]').textContent = mission.bench ? '‹ Tasks' : '🧰 Sandbox';
        $('[data-do="idea"]').disabled = !!mission.bench;
        $('[data-do="idea"]').classList.toggle('on', !!ghost);
        $('[data-do="clear"]').textContent = mission.bench ? 'Clear it all' : 'Start over';
        const num = $('[data-do="numbers"]');
        num.classList.toggle('on', numbers()); num.setAttribute('aria-pressed', String(numbers())); num.disabled = forced();
        $('[data-do="next"]').hidden = !won;
        $('[data-do="next"]').textContent = at >= C.MISSIONS.length - 1 ? 'All the tasks' : 'Next ›';
        $('[data-do="done"]').hidden = won;
        root.classList.toggle('won', won);
      };
      const pick = kind => {
        tool = kind;
        root.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === kind));
      };
      const choose = part => { sel = part; shownFor = null; showPart(); };
      function showPart() {
        const what = $('.qg-circuit-what'), acts = $('.qg-circuit-acts');
        if (sel && !board.parts.includes(sel)) sel = null;
        if (!sel) {
          what.textContent = tool === 'rub' ? 'Rub out: tap or wipe over what should go.' : (tool === 'move' ? 'Move: drag the board. Two fingers move it too, and pinch it closer.' : 'Tap a part to choose it.');
          if (shownFor !== 'none') { acts.innerHTML = ''; shownFor = 'none'; }
          return;
        }
        what.textContent = describe(sel, numbers()) + (sel.fixed && !C.KINDS[sel.kind].way && !canSet(sel) ? ' (fixed to the board)' : '');
        const now = [sel.a, sel.b, sel.kind, C.valueOf(sel), sel.blown ? 1 : 0].join();
        if (shownFor === now) return;                     // the buttons stay as they are while a finger may be on one
        shownFor = now;
        const K = C.KINDS[sel.kind], bits = [];
        if (K.way) bits.push('<button type="button" data-act="turn">⇄ Turn round</button>');
        if (canSet(sel)) bits.push(`<button type="button" data-act="less" aria-label="Less" ${C.stepValue(sel, -1) === null ? 'disabled' : ''}>&minus;</button><b>${_esc(C.valueWords(sel))}</b><button type="button" data-act="more" aria-label="More" ${C.stepValue(sel, 1) === null ? 'disabled' : ''}>+</button>`);
        if (sel.kind === 'count') bits.push('<button type="button" data-act="zero">Back to 0</button>');
        if (!sel.fixed) bits.push('<button type="button" data-act="off">✖ Take away</button>');
        acts.innerHTML = bits.join('');
        acts.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
          if (!sel || !board.parts.includes(sel)) return;
          const act = b.dataset.act;
          remember();
          if (act === 'turn') C.turn(sel);
          else if (act === 'less' || act === 'more') { const to = C.stepValue(sel, act === 'more' ? 1 : -1); if (to !== null) sel.value = to; }
          else if (act === 'zero') sel.n = 0;
          else if (act === 'off') { C.rub(board, sel.a, sel.b); sel = null; }
          ctx.pop();
          bump(); shownFor = null; showPart();
        }));
      }

      const open = (index, quiet) => {
        at = index;
        mission = at < 0 ? BENCH : C.MISSIONS[at];
        board = mission.bench ? sandbox() : C.startOf(mission);
        undo = []; sel = null; shownFor = null; won = false; path = null; pressed = null; stroke = null; finger = null; said = null; dirty = true; notedUntil = -1;
        panning = null; pinch = null; touches.clear(); lastTouch = t;
        view = { zoom: 1, x: 0, y: 0 };
        if (mission.big) { const box = bounds(board); view.x = (box[0] + box[2]) / 2 - W / 2; view.y = (box[1] + box[3]) / 2 - H / 2; clampView(); }      // the window opens on what is built
        ghost = !mission.bench && help.idea && mission.kind === 'build' ? C.idea(mission) : null;
        if (at >= 0) mine.last = at;
        mine.at = at; save();
        const kinds = $('.qg-circuit-kinds');
        kinds.innerHTML = mission.have.map(kind =>
          `<button type="button" class="qg-tool qg-circuit-kind" data-tool="${kind}" aria-label="${_esc(C.KINDS[kind].name)}"><canvas width="96" height="48"></canvas><span>${_esc(SHORT_NAME[kind] || C.KINDS[kind].name)}</span></button>`).join('')
          || '<span class="qg-circuit-none">Nothing to add here. Tap a part to choose it.</span>';
        kinds.classList.toggle('many', mission.have.length > 8);
        kinds.querySelectorAll('[data-tool]').forEach(b => {
          const k = b.querySelector('canvas').getContext('2d');
          k.setTransform(1, 0, 0, 1, 48, 24);
          body(k, { a: 0, b: 1, kind: b.dataset.tool, on: b.dataset.tool === 'opener' }, { t: 0, angle: 0 });
          b.addEventListener('click', () => { pick(b.dataset.tool); choose(null); });
        });
        pick(mission.tool || mission.have[0] || 'hand');
        refresh(); showPart();
        talk('');
        ctx.ahead([mission.why || ''].concat(C.MISSIONS.slice(at + 1, at + 2).map(m => m.tip)).filter(Boolean));
        if (!quiet) ctx.say(mission.big ? 'The sandbox. Build anything you like.' : mission.tip);
      };

      // ---- all the tasks, to choose from ----
      const shut = () => { listed = false; list.hidden = true; };
      const showList = () => {
        listed = true;
        list.hidden = false;
        list.innerHTML = `<div class="qg-circuit-tasks">${C.PARTS.map((title, n) => `
            <b>${n + 1}. ${_esc(title)}</b>
            <div>${C.MISSIONS.map((m, i) => (m.part !== n + 1 ? '' : `<button type="button" class="${i === at ? 'on' : ''} ${i >= help.count ? 'extra' : ''} ${mine.done[m.id] ? 'done' : ''}" data-task="${i}" aria-label="${i + 1}. ${_esc(m.name)}${mine.done[m.id] ? ', done' : ''}"><i>${i + 1}</i><span>${mine.done[m.id] ? '⭐' : C.KIND_MARK[m.kind]}</span></button>`)).join('')}</div>`).join('')}</div>
          <div class="qg-circuit-under"><button type="button" class="qg-again" data-task="-1">🏗️ The sandbox</button><button type="button" class="qg-again" data-task="">Back</button></div>`;
        list.querySelectorAll('[data-task]').forEach(b => b.addEventListener('click', () => {
          shut();
          if (b.dataset.task !== '' && Number(b.dataset.task) !== at) open(Number(b.dataset.task));
        }));
      };

      // ---- the sandbox's builds, to choose from: each as a small picture ----
      const thumb = (small, kept) => {
        const box = bounds(kept), pad = 70, w = Math.max(small.width, box[2] - box[0] + 2 * pad), h = Math.max(small.height, box[3] - box[1] + 2 * pad), z = Math.min(small.width / w, small.height / h);
        paint(small.getContext('2d'), 1, kept, { view: { zoom: z, x: (box[0] + box[2]) / 2 - small.width / z / 2, y: (box[1] + box[3]) / 2 - small.height / z / 2 }, w: small.width, h: small.height, t: 0 });
      };
      const showBuilds = () => {
        clearTimeout(saveTimer); keep();
        listed = true;
        list.hidden = false;
        list.innerHTML = `<div class="qg-circuit-builds">${Array.from({ length: BUILDS }, (_, n) => {
          const count = mine.builds[n] && Array.isArray(mine.builds[n].parts) ? mine.builds[n].parts.length : 0;
          return `<button type="button" class="${n === mine.build ? 'on' : ''}" data-build="${n}" aria-label="Build ${n + 1}, ${count ? count + ' parts' : 'empty'}"><canvas width="240" height="132"></canvas><b>${n + 1}</b><span>${count ? count + ' parts' : 'empty'}</span></button>`;
        }).join('')}</div>
          <div class="qg-circuit-under"><button type="button" class="qg-again" data-build="">Back</button></div>`;
        list.querySelectorAll('canvas').forEach((small, n) => { const kept = mine.builds[n] ? C.plain(mine.builds[n]) : null; if (kept && kept.parts.length) thumb(small, kept); });
        list.querySelectorAll('[data-build]').forEach(b => b.addEventListener('click', () => {
          shut();
          if (b.dataset.build === '' || Number(b.dataset.build) === mine.build) return;
          mine.build = Number(b.dataset.build); save();
          open(-1, true);
        }));
      };

      // ---- a task done ----
      const win = () => {
        won = true; wins += 1;
        // where the house lets learning games come first, a task is worth game time: two stars the first time it is
        // solved, one when it is solved again on another day (and nothing for solving it over and over)
        const today = new Date().toDateString(), before = !!mine.done[mission.id];
        if (!mine.paid || typeof mine.paid !== 'object') mine.paid = {};
        if (mine.paid[mission.id] !== today) { mine.paid[mission.id] = today; if (ctx.earn) ctx.earn(before ? 1 : 2); }
        mine.done[mission.id] = 1; save();
        ghost = null;
        ctx.sound(true);
        talk('⭐ ' + mission.why);
        refresh();
        ctx.say(PRAISE[at % PRAISE.length] + ' ' + mission.why);
      };
      const sheet = root.querySelector('.qg-circuit-sheet');
      const check = () => {
        sheet.dataset.at = JSON.stringify({ view, big: !!mission.big, build: mine.build || 0, parts: board.parts.length, lit: board.parts.filter(q => C.lit(q)).length,
          pulled: board.pulled || {}, counts: board.parts.filter(q => q.kind === 'count').map(q => q.n || 0), notes: [...buzz.keys()] });      // for a check to read
        if (mission.big) $('.qg-circuit-sort').textContent = `build ${(mine.build || 0) + 1} of ${BUILDS} · ${board.parts.length} parts · tap for your builds`;
        const for_now = t < notedUntil ? noted : null;
        if (mission.bench) { talk(for_now || (board.parts.length ? C.SAYS[C.why(board)] || '' : 'An empty board. Pick a part, then tap between two pegs to put it there.')); return; }
        if (won) { talk(for_now || '⭐ ' + mission.why); return; }
        const verdict = mission.goal(board);
        if (verdict === true) { win(); return; }
        talk(for_now || (typeof verdict === 'string' ? verdict : (C.SAYS[C.why(board)] || '')));
      };

      // ---- fingers on the board ----
      const place = event => { const b = canvas.getBoundingClientRect(); return [view.x + (event.clientX - b.left) / b.width * W / view.zoom, view.y + (event.clientY - b.top) / b.height * H / view.zoom]; };
      const refuse = why => { if (why === 'fixed') note('That one is fixed to the board.'); };
      const rubAt = p => {
        const part = board.parts.map(q => [farFrom(p[0], p[1], q), q]).filter(f => f[0] < 20).sort((f, g) => f[0] - g[0]).map(f => f[1])[0];
        if (!part) return;
        if (part.fixed) { refuse('fixed'); return; }
        if (!stroke) { stroke = true; remember(); }
        C.rub(board, part.a, part.b);
        ctx.pop(); bump();
      };
      const reach = p => {                                 // the pegs the finger has come to, in the order it came to them
        if (!path) { const first = pegAt(p[0], p[1], 26, board.cols, board.rows); if (first !== null) path = [first]; return; }
        const last = path[path.length - 1], next = pegAt(p[0], p[1], 30, board.cols, board.rows);
        if (next === null || next === last || !C.near(next, last)) return;
        if (path.length > 1 && path[path.length - 2] === next) path.pop(); else path.push(next);
      };
      const put = (kind, a, b) => {
        if (board.parts.length >= 1400 && !C.at(board, a, b)) { note('The board is full. Rub something out first.'); return false; }
        const before = C.copyOf(board), got = C.put(board, kind, a, b);
        if (!got.ok) { refuse(got.why); return false; }
        undo.push(before); if (undo.length > 40) undo.shift();
        return true;
      };
      const lay = pegs => {
        if (tool === 'wire') {
          const before = C.copyOf(board);
          let laid = 0, why = '';
          for (let n = 1; n < pegs.length && board.parts.length < 1400; n++) { const got = C.put(board, 'wire', pegs[n - 1], pegs[n]); if (got.ok) laid += 1; else why = why || got.why; }
          if (!laid) { refuse(why); return; }
          undo.push(before); if (undo.length > 40) undo.shift();
        } else if (!C.KINDS[tool] || !put(tool, pegs[0], pegs[1])) return;
        ctx.pop(); choose(null); bump();
      };
      const tap = p => {
        const gap = gapAt(p[0], p[1], board.cols, board.rows);
        if (!gap || gap.far > 36) { choose(null); return; }
        const part = C.at(board, gap.a, gap.b);
        if (part && part.blown) { remember(); C.mend(part); ctx.pop(); bump(); choose(null); return; }          // a new bulb, a new LED
        if (part && part.kind === 'switch') { part.on = !part.on; ctx.pop(); bump(); return; }
        if (part && !(part.kind === 'wire' && !part.fixed && C.KINDS[tool] && tool !== 'wire')) { choose(sel === part ? null : part); return; }
        if (!C.KINDS[tool]) { choose(null); return; }
        const ends = tapped(tool, gap);                    // an empty gap, or a loose wire the chosen part takes the place of
        if (put(tool, ends[0], ends[1])) { ctx.pop(); choose(null); bump(); }
      };
      const spot = event => { const b = canvas.getBoundingClientRect(); return [(event.clientX - b.left) / b.width * W, (event.clientY - b.top) / b.height * H, Date.now()]; };      // in the window, and when
      const two = () => { const [a, b] = [...touches.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, far: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])) }; };
      const down = event => {
        if (listed) return;
        event.preventDefault();
        lastTouch = t;
        try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not held */ }
        touches.forEach((at, id) => { if (Date.now() - at[2] > 8000) touches.delete(id); });      // (a finger whose lifting was never heard of is not waited for for ever)
        touches.set(event.pointerId, spot(event));
        if (mission.big && touches.size === 2) {           // a second finger: whatever the first was doing is dropped, and the two move the board
          path = null; stroke = null; panning = null; moved = true;
          if (pressed) { pressed.on = false; pressed = null; bump(); }
          finger = null;
          pinch = two();
          return;
        }
        if (finger !== null || touches.size > 1) return;
        finger = event.pointerId;
        const p = place(event);
        downAt = p; lastAt = p; moved = false; path = null; pressed = null; stroke = null;
        if (tool === 'rub') { rubAt(p); return; }
        const gap = gapAt(p[0], p[1], board.cols, board.rows), part = gap && gap.far < 24 ? C.at(board, gap.a, gap.b) : null;
        if (part && part.kind === 'button') { pressed = part; part.on = true; bump(); return; }                     // held down for as long as the finger is
        if (tool === 'move' && mission.big) { panning = spot(event); return; }
        if (C.KINDS[tool]) reach(p);
      };
      const move = event => {
        if (touches.has(event.pointerId)) touches.set(event.pointerId, spot(event));
        if (pinch && touches.size === 2) {
          event.preventDefault();
          const now = two();
          view.x -= (now.x - pinch.x) / view.zoom; view.y -= (now.y - pinch.y) / view.zoom;
          zoomBy(now.far / pinch.far, now.x, now.y);
          pinch = now;
          return;
        }
        if (finger !== event.pointerId) return;
        event.preventDefault();
        if (panning) {
          const at = spot(event);
          if (Math.hypot(at[0] - panning[0], at[1] - panning[1]) > 6) moved = true;
          view.x -= (at[0] - panning[0]) / view.zoom; view.y -= (at[1] - panning[1]) / view.zoom; clampView();
          panning = at;
          return;
        }
        const p = place(event);
        if (Math.hypot(p[0] - downAt[0], p[1] - downAt[1]) > 22) moved = true;
        if (tool === 'rub') { rubAt(p); lastAt = p; return; }
        if (pressed || !C.KINDS[tool]) { lastAt = p; return; }
        const far = Math.hypot(p[0] - lastAt[0], p[1] - lastAt[1]), steps = Math.max(1, Math.ceil(far / 8));       // a fast finger skips no peg
        for (let n = 1; n <= steps; n++) reach([lastAt[0] + (p[0] - lastAt[0]) * n / steps, lastAt[1] + (p[1] - lastAt[1]) * n / steps]);
        lastAt = p;
      };
      const up = event => {
        touches.delete(event.pointerId);
        if (pinch) { if (touches.size < 2) pinch = null; return; }
        if (finger !== event.pointerId) return;
        finger = null;
        const pegs = path;
        path = null;
        if (tool === 'rub') { stroke = null; return; }
        if (pressed) { pressed.on = false; pressed = null; bump(); return; }
        if (panning) { panning = null; if (!moved) tap(downAt); return; }
        if (pegs && pegs.length > 1) { lay(pegs); return; }
        if (!moved) tap(downAt);
      };
      canvas.addEventListener('pointerdown', down);
      canvas.addEventListener('pointermove', move);
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);
      canvas.addEventListener('wheel', event => {          // (a mouse's wheel, where there is one)
        if (!mission.big) return;
        event.preventDefault();
        const at = spot(event);
        zoomBy(event.deltaY < 0 ? 1.15 : 1 / 1.15, at[0], at[1]);
      }, { passive: false });

      // ---- the buttons ----
      $('[data-tool="rub"]').addEventListener('click', () => { pick('rub'); choose(null); });
      $('[data-tool="move"]').addEventListener('click', () => { pick(tool === 'move' ? (mission.have[0] || 'hand') : 'move'); choose(null); });
      const act = {
        back: () => { if (at > 0) open(at - 1); },
        on: () => { if (at >= 0 && at < C.MISSIONS.length - 1) open(at + 1); },
        next: () => { if (at >= 0 && at < C.MISSIONS.length - 1) open(at + 1); else showList(); },
        list: () => { if (listed) shut(); else if (mission.big) showBuilds(); else showList(); },
        bench: () => { shut(); if (mission.bench) { clearTimeout(saveTimer); keep(); } open(at < 0 ? Math.max(0, Math.min(C.MISSIONS.length - 1, Number(mine.last) || 0)) : -1); },
        zoomin: () => zoomBy(1.5),
        zoomout: () => zoomBy(1 / 1.5),
        undo: () => { if (undo.length) { board = undo.pop(); sel = null; shownFor = null; bump(); showPart(); } },
        clear: () => { remember(); board = mission.bench ? C.blank(SAND.cols, SAND.rows) : C.startOf(mission); sel = null; shownFor = null; bump(); showPart(); },
        idea: () => { if (mission.bench) return; ghost = ghost ? null : C.idea(mission); refresh(); if (ghost) note('One idea, in dashes.'); },
        numbers: () => { if (forced()) return; mine.numbers = !mine.numbers; save(); refresh(); showPart(); },
        hear: () => { ctx.say(won ? mission.why : mission.tip); },
        done: () => { finished = true; ctx.finish(C.score(mine.done, ctx.level)); },
      };
      root.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => act[b.dataset.do]()));

      // ---- the board, alive ----
      const loop = now => {
        if (gone) return;
        if (!ctx.alive()) { sound(null); return; }         // the game is over: its end is on the screen
        frame = requestAnimationFrame(loop);
        if (lastTime && now - lastTime < (document.documentElement.classList.contains('lite') ? 30 : 14)) return;      // 60 times a second is plenty; 30 on a screen that is saving its strength
        const dt = Math.min(0.05, lastTime ? Math.max(0.001, (now - lastTime) / 1000) : 0.016);
        lastTime = now; t += dt;
        const steps = board.parts.some(p => p.kind === 'cap') ? Math.max(1, Math.min(board.parts.length > 300 ? 3 : 12, Math.round(dt / C.DT))) : 1;
        let popped = false;
        for (let n = 0; n < steps; n++) if (C.step(board, dt / steps).length) popped = true;
        if (popped) { pop(); note('Pop!', 1.2); dirty = true; shownFor = null; }
        board.parts.forEach(p => {
          const i = p.i || 0;
          if (Math.abs(i) > 5e-5) p.ph = (p.ph || 0) + Math.sign(i) * Math.min(200, 110 * Math.sqrt(Math.abs(i))) * dt;
          if (p.kind === 'fan') p.spin = (p.spin || 0) + Math.max(-40, Math.min(40, 62 * i)) * dt;
        });
        const notes = new Set();                           // every buzzer that has enough to sound, by its own note
        board.parts.forEach(p => { if (p.kind === 'buzzer' && Math.abs(p.i || 0) >= C.BUZZES) notes.add(Number(C.valueOf(p)) || 410); });
        buzzing = notes.size ? buzzing + dt : 0;
        // a buzzer left on is heard for a few seconds and then only seen; in the sandbox, where a clock can beep for ever, for a while after the last touch
        sound((mission.big ? t - lastTouch > QUIET_AFTER : buzzing >= BUZZ_FOR) ? null : notes);
        if (dirty || now - lastCheck > 250) { lastCheck = now; dirty = false; check(); showPart(); }
        paint(pen, canvas.width / W, board, { t, numbers: numbers(), sel, ghost, path, tool, view });
      };

      if (at < 0) at = -1;
      const where = Number.isInteger(mine.at) && mine.at >= -1 && mine.at < C.MISSIONS.length ? mine.at : at;
      open(where >= 0 && mine.done[C.MISSIONS[where].id] ? at : where);                   // back where this player was, unless that one is done
      frame = requestAnimationFrame(loop);
    },
  });

  return { paint, body, pegAt, gapAt, farFrom, tapped, describe, numbersOf, W, H, X0, Y0, U };
})();
window.Circuit = Circuit;
