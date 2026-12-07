/* OmniDex circuitsim.js — the little world Circuit Builder is played in.
 *
 * No drawing and no page in here: only the board, the parts on it, and how electricity gets
 * round them. (That is what lets the tests build circuits and run them without a browser.)
 *
 * THE BOARD is a grid of pegs, eight across and five down. A part sits between two pegs that
 * are next to each other, one part to a gap:
 *
 *   WIRE        lets everything through
 *   BATTERY     pushes: 1.5 volts a cell, out of its plus end (in the code its kind is 'cell',
 *               its `a` peg is the minus end and its `b` peg the plus end)
 *   BULB        glows by what flows through it; too much and it pops
 *   SWITCH      a gap that opens and closes; PUSH BUTTON: closed only while it is held
 *   RESISTOR    holds electricity back, by its ohms
 *   LED, DIODE  let electricity through one way only, from `a` to `b`, and keep some volts
 *               for themselves; an LED lights, and pops with more than a few hundredths of an amp
 *   CAPACITOR   fills up and gives back, by its farads
 *   FAN, BUZZER turn, and sound, by what flows through them
 *
 * HOW IT IS WORKED OUT. Every part is, for the length of one small step of time, a way through
 * with a certain ease (1 / ohms) and, for some, a push of its own: I = ease x (Va - Vb) + push.
 * A battery is its volts behind a small resistance of its own; a capacitor is what it would be
 * if it had to change its volts within the step; an LED that is conducting is its own volts
 * behind a few ohms, and one that is not conducting is a gap. What flows into every peg must
 * flow out of it again: that gives one line of sums for each peg, and solving them all at once
 * gives the volts at every peg (`solve()`). Which LEDs and diodes conduct is found by trying:
 * solve, look for one that is in the wrong state (conducting backwards, or blocking more than
 * its volts), change the first such one, solve again. Wires have a thousandth of an ohm, so
 * that the amps in each piece of wire are known and can be shown moving.
 *
 * THE TASKS (`MISSIONS`) each start from a board, say what is to be done, and know when it has
 * been done (`goal(board)`: true, or a sentence that says what is still missing, or false).
 * Each carries its own answer, which the tests build and run: no task is left without one.
 */
const CircuitSim = (function () {
  'use strict';

  const COLS = 8, ROWS = 5;
  const WIRE = 0.001;                 // ohms of one piece of wire, or of a closed switch
  const LEAK = 1e-7;                  // every peg leaks this little to nowhere: keeps the sums solvable when something hangs loose
  const DT = 1 / 240;                 // one step of time, in seconds
  const POP_AFTER = 0.25;             // how long a bulb or an LED stands too much before it pops
  const SHORT = 3;                    // amps out of a battery that mean a short circuit

  const KINDS = {
    wire:   { name: 'Wire' },
    cell:   { name: 'Battery', way: true, values: [1.5, 3, 4.5, 6, 9], value: 1.5 },
    bulb:   { name: 'Bulb', ohms: 5, watts: 0.45, most: 0.7, load: true },
    switch: { name: 'Switch' },
    button: { name: 'Push button' },
    res:    { name: 'Resistor', values: [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000], value: 100 },
    led:    { name: 'LED', way: true, ohms: 5, rated: 0.02, most: 0.04, values: ['red', 'yellow', 'green', 'blue'], value: 'red', load: true },
    diode:  { name: 'Diode', way: true, ohms: 0.5, drop: 0.6 },
    cap:    { name: 'Capacitor', values: [0.001, 0.0047, 0.1, 0.47, 1], value: 0.0047 },
    fan:    { name: 'Fan', ohms: 10, load: true },
    buzzer: { name: 'Buzzer', ohms: 30, load: true },
  };
  const LED_DROP = { red: 1.8, yellow: 2.0, green: 2.2, blue: 3.0 };      // the volts an LED keeps for itself, by its colour
  const BUZZES = 0.02;                // amps that make a buzzer sound

  // ---- pegs ----
  const peg = (col, row) => row * COLS + col;
  const colOf = n => n % COLS;
  const rowOf = n => Math.floor(n / COLS);
  const onBoard = n => Number.isInteger(n) && n >= 0 && n < COLS * ROWS;
  const near = (a, b) => onBoard(a) && onBoard(b) && Math.abs(colOf(a) - colOf(b)) + Math.abs(rowOf(a) - rowOf(b)) === 1;
  const key = (a, b) => (a < b ? a + '-' + b : b + '-' + a);

  // ---- a part ----
  const valueOf = p => (p.value !== undefined ? p.value : KINDS[p.kind].value);
  const dropOf = p => (p.kind === 'led' ? LED_DROP[valueOf(p)] || LED_DROP.red : KINDS.diode.drop);
  /** The ohms of a part that has ohms of its own (a battery's are inside it). */
  function ohmsOf(p) {
    if (p.kind === 'res') return valueOf(p);
    if (p.kind === 'cell') return valueOf(p) / 30;                       // a twentieth of an ohm a cell
    return KINDS[p.kind].ohms || 0;
  }

  /** How a part lets electricity through during one step: [ease, push], or null for a gap. */
  function model(p, dt) {
    switch (p.kind) {
      case 'wire': return [1 / WIRE, 0];
      case 'switch': case 'button': return p.on ? [1 / WIRE, 0] : null;
      case 'cell': { const g = 1 / ohmsOf(p); return [g, g * valueOf(p)]; }
      case 'bulb': return p.blown ? null : [1 / KINDS.bulb.ohms, 0];
      case 'res': return [1 / valueOf(p), 0];
      case 'fan': case 'buzzer': return [1 / KINDS[p.kind].ohms, 0];
      case 'led': case 'diode': {
        if (p.blown || !p.cond) return null;
        const g = 1 / KINDS[p.kind].ohms;
        return [g, -g * dropOf(p)];
      }
      case 'cap': { const g = valueOf(p) / dt; return [g, -g * (p.vc || 0)]; }
      default: return null;
    }
  }

  /** Rows of sums, one for each peg, solved in place: the last column is what each row adds up to. */
  function gauss(M, N) {
    for (let c = 0; c < N; c++) {
      let best = c, size = Math.abs(M[c][c]);
      for (let r = c + 1; r < N; r++) { const s = Math.abs(M[r][c]); if (s > size) { size = s; best = r; } }
      if (size < 1e-18) continue;
      if (best !== c) { const t = M[c]; M[c] = M[best]; M[best] = t; }
      const row = M[c], d = row[c];
      for (let r = c + 1; r < N; r++) {
        const other = M[r], f = other[c] / d;
        if (f === 0) continue;
        for (let k = c; k <= N; k++) other[k] -= f * row[k];
      }
    }
    const x = new Float64Array(N);
    for (let r = N - 1; r >= 0; r--) {
      let sum = M[r][N];
      for (let k = r + 1; k < N; k++) sum -= M[r][k] * x[k];
      x[r] = Math.abs(M[r][r]) < 1e-18 ? 0 : sum / M[r][r];
    }
    return x;
  }

  /** The volts across every part (`v`, from a to b) and the amps through it (`i`, from a to b), for one step of `dt` seconds. */
  function solve(board, dt) {
    const parts = board.parts, index = new Map();
    const use = n => { let k = index.get(n); if (k === undefined) { k = index.size; index.set(n, k); } return k; };
    const ends = parts.map(p => [use(p.a), use(p.b)]);
    const N = index.size;
    if (!N) return;
    const oneWay = [];
    parts.forEach((p, k) => { if ((p.kind === 'led' || p.kind === 'diode') && !p.blown) oneWay.push(k); });
    for (let pass = 0; pass < 4 * oneWay.length + 8; pass++) {
      const M = Array.from({ length: N }, () => new Float64Array(N + 1));
      for (let n = 0; n < N; n++) M[n][n] = LEAK;
      const how = parts.map(p => model(p, dt));
      how.forEach((m, k) => {
        if (!m) return;
        const a = ends[k][0], b = ends[k][1], g = m[0], j = m[1];
        M[a][a] += g; M[b][b] += g; M[a][b] -= g; M[b][a] -= g;
        M[a][N] -= j; M[b][N] += j;
      });
      const volts = gauss(M, N);
      parts.forEach((p, k) => {
        p.v = volts[ends[k][0]] - volts[ends[k][1]];
        p.i = how[k] ? how[k][0] * p.v + how[k][1] : 0;
      });
      // an LED or a diode in the wrong state: the first such one changes, and the sums are done again
      let wrong = -1;
      for (const k of oneWay) {
        const p = parts[k];
        if (p.cond ? p.i < -1e-9 : p.v > dropOf(p) + 1e-9) { wrong = k; break; }
      }
      if (wrong < 0) break;
      parts[wrong].cond = !parts[wrong].cond;
    }
  }

  /** One step of time. What popped during it is handed back: [{ what: 'pop', part }]. */
  function step(board, dt) {
    dt = dt || DT;
    solve(board, dt);
    const events = [];
    board.parts.forEach(p => {
      if (p.kind === 'cap') p.vc = p.v;
      const most = KINDS[p.kind].most;
      if (!most || p.blown) return;
      const much = p.kind === 'led' ? p.i : Math.abs(p.i);
      if (much > most) {
        p.over = (p.over || 0) + dt;
        if (p.over >= POP_AFTER) { p.blown = true; p.over = 0; p.i = 0; p.cond = false; events.push({ what: 'pop', part: p }); }
      } else if (p.over) p.over = Math.max(0, p.over - dt);
    });
    board.t = (board.t || 0) + dt;
    return events;
  }

  /** Let the board run for a while. Everything that popped is handed back. */
  function settle(board, seconds, dt) {
    dt = dt || 1 / 120;
    const events = [];
    for (let n = Math.max(1, Math.round(seconds / dt)); n > 0; n--) step(board, dt).forEach(e => events.push(e));
    return events;
  }

  // ---- what a part is doing ----
  /** How brightly a bulb or an LED glows: 0 dark, 1 as bright as it is made to be, more than 1 too bright. */
  function glow(p) {
    if (!p || p.blown) return 0;
    const i = p.i || 0;
    if (p.kind === 'bulb') return Math.min(2, Math.sqrt(i * i * KINDS.bulb.ohms / KINDS.bulb.watts));
    if (p.kind === 'led') return i > 0 ? Math.min(1.5, Math.sqrt(i / KINDS.led.rated)) : 0;
    return 0;
  }
  const lit = p => glow(p) >= 0.2;
  const bright = p => glow(p) >= 0.75;
  const of = (board, kind) => board.parts.filter(p => p.kind === kind);
  const tagged = (board, tag) => board.parts.find(p => p.tag === tag) || null;
  /** A battery is giving far more than anything should take: a short circuit. */
  const short = board => board.parts.some(p => p.kind === 'cell' && Math.abs(p.i || 0) > SHORT);
  /** The amps the batteries give (the most any one of them gives). */
  const out = board => board.parts.reduce((most, p) => (p.kind === 'cell' ? Math.max(most, p.i || 0) : most), 0);
  const buzzing = board => board.parts.some(p => p.kind === 'buzzer' && Math.abs(p.i || 0) >= BUZZES);
  const flowing = board => board.parts.some(p => KINDS[p.kind].load && !p.blown && Math.abs(p.i || 0) > 5e-4);

  // ---- building ----
  const blank = () => ({ parts: [] });
  function at(board, a, b) { const k = key(a, b); return board.parts.find(p => key(p.a, p.b) === k) || null; }

  /** Put a part between two pegs. A wire never pushes another part out; a part that is fixed stays. */
  function put(board, kind, a, b, more) {
    if (!KINDS[kind] || !near(a, b)) return { ok: false, why: 'where' };
    const was = at(board, a, b);
    if (was && was.fixed) return { ok: false, why: 'fixed' };
    if (was && kind === 'wire') return { ok: false, why: 'taken' };
    if (was) board.parts.splice(board.parts.indexOf(was), 1);
    const part = Object.assign({ a, b, kind }, more || {});
    board.parts.push(part);
    return { ok: true, part, was: was || null };
  }
  function rub(board, a, b) {
    const was = at(board, a, b);
    if (!was || was.fixed) return null;
    board.parts.splice(board.parts.indexOf(was), 1);
    return was;
  }
  /** Turn a part round: its two ends change places. */
  function turn(p) {
    const a = p.a; p.a = p.b; p.b = a;
    ['v', 'i', 'vc'].forEach(k => { if (p[k]) p[k] = -p[k]; });
    p.cond = false;
    return p;
  }
  /** The next value up or down a part can have (a resistor's ohms, a capacitor's farads ...), or null. */
  function stepValue(p, by) {
    const values = KINDS[p.kind].values;
    if (!values) return null;
    const to = values.indexOf(valueOf(p)) + by;
    return to >= 0 && to < values.length ? values[to] : null;
  }
  function mend(p) { p.blown = false; p.over = 0; p.cond = false; return p; }

  const KEPT = ['value', 'on', 'blown', 'fixed', 'tag'];
  /** A board as it was built: the parts and how they are set, without what is flowing just now. */
  function copyOf(board) {
    return { parts: board.parts.map(p => { const c = { a: p.a, b: p.b, kind: p.kind }; KEPT.forEach(k => { if (p[k] !== undefined) c[k] = p[k]; }); return c; }) };
  }
  const sign = board => board.parts.map(p => [p.a, p.b, p.kind, p.value === undefined ? '' : p.value, p.on ? 1 : 0, p.blown ? 1 : 0].join(',')).join(';');

  /** A board somebody kept, made plain: only parts that can be, one to a gap. Null if it is no board. */
  function plain(sent) {
    if (!sent || !Array.isArray(sent.parts) || sent.parts.length > 2 * COLS * ROWS) return null;
    const board = blank(), seen = new Set();
    for (const p of sent.parts) {
      if (!p || !KINDS[p.kind] || !near(p.a, p.b) || seen.has(key(p.a, p.b))) return null;
      seen.add(key(p.a, p.b));
      const one = { a: p.a, b: p.b, kind: p.kind };
      const values = KINDS[p.kind].values;
      if (p.value !== undefined) { if (!values || !values.includes(p.value)) return null; one.value = p.value; }
      if (p.on) one.on = true;
      if (p.blown && KINDS[p.kind].most) one.blown = true;
      board.parts.push(one);
    }
    return board;
  }

  /** A board from a list: [kind, col, row, col, row, more] for a part, ['run', [[col, row], ...], more] for wire laid from corner to corner. */
  function build(list, fixed) {
    const board = blank();
    const lay = (kind, a, b, more) => {
      const got = put(board, kind, a, b, Object.assign(fixed ? { fixed: true } : {}, more || {}));
      if (!got.ok) throw new Error('cannot build ' + kind + ' at ' + a + '-' + b + ': ' + got.why);
      if (got.part.loose) { delete got.part.loose; delete got.part.fixed; }
      return got.part;
    };
    (list || []).forEach(item => {
      if (item[0] === 'run') eachStep(item[1], (a, b) => lay('wire', a, b, item[2]));
      else lay(item[0], peg(item[1], item[2]), peg(item[3], item[4]), item[5]);
    });
    return board;
  }
  function eachStep(corners, fn) {
    for (let n = 1; n < corners.length; n++) {
      let [c, r] = corners[n - 1];
      const [c2, r2] = corners[n];
      if (c !== c2 && r !== r2) throw new Error('a run of wire goes straight from corner to corner');
      while (c !== c2 || r !== r2) {
        const nc = c + Math.sign(c2 - c), nr = r + Math.sign(r2 - r);
        fn(peg(c, r), peg(nc, nr));
        c = nc; r = nr;
      }
    }
  }
  /** Do to a board what a task's answer says: add, lay a run of wire, rub out, turn, set a value, switch, mend. */
  function apply(board, ops) {
    (ops || []).forEach(op => {
      if (op[0] === 'run') { eachStep(op[1], (a, b) => { if (!put(board, 'wire', a, b).ok) throw new Error('no room for wire at ' + a + '-' + b); }); return; }
      if (op[0] === 'add') {
        const got = put(board, op[1], peg(op[2], op[3]), peg(op[4], op[5]), op[6]);
        if (!got.ok) throw new Error('cannot add ' + op[1] + ': ' + got.why);
        return;
      }
      const a = peg(op[1], op[2]), b = peg(op[3], op[4]), part = at(board, a, b);
      if (!part) throw new Error('nothing at ' + op.slice(1, 5).join(','));
      if (op[0] === 'rub') { if (!rub(board, a, b)) throw new Error('it is fixed'); }
      else if (op[0] === 'turn') turn(part);
      else if (op[0] === 'set') part.value = op[5];
      else if (op[0] === 'on') part.on = !!op[5];
      else if (op[0] === 'mend') mend(part);
      else throw new Error('what is ' + op[0]);
    });
    return board;
  }

  // ---- "what if": the same board, built again, set as asked, and run for a while ----
  const memo = new WeakMap();
  /** Work something out about a board once: it is kept until the board is changed. */
  function once(board, name, work) {
    const now = sign(board);
    let kept = memo.get(board);
    if (!kept || kept.sign !== now) { kept = { sign: now, got: {} }; memo.set(board, kept); }
    if (!(name in kept.got)) kept.got[name] = work();
    return kept.got[name];
  }
  /** Switches and push buttons: all of them on or off (true, false), or some by their tag or their place in the list. */
  function setAll(board, on, but) {
    board.parts.forEach((p, k) => {
      if (p.kind !== 'switch' && p.kind !== 'button') return;
      if (on === true || on === false) p.on = on;
      else if (on && typeof on === 'object') { if (p.tag && p.tag in on) p.on = !!on[p.tag]; else if (k in on) p.on = !!on[k]; }
      if (but && (but.includes(k) || (p.tag && but.includes(p.tag)))) p.on = !p.on;
    });
    return board;
  }
  /**
   * The board built afresh (capacitors empty), with its switches set (`how.on`: true, false, or
   * { tag or place: on }; `how.off`: those the other way), some parts turned round (`how.turn`),
   * and run for `seconds`. Its `pops` says how many parts popped.
   */
  function tryOut(board, how, seconds) {
    how = how || {};
    seconds = seconds === undefined ? 1 : seconds;
    return once(board, 'try' + JSON.stringify([how, seconds]), () => {
      const b = copyOf(board);
      setAll(b, how.on, how.off);
      if (how.turn) b.parts.forEach((p, k) => { if (how.turn.includes(k) || (p.tag && how.turn.includes(p.tag))) turn(p); });
      b.pops = settle(b, seconds).length;
      return b;
    });
  }

  /** Is there a way from one end of this part round to its other end, through a battery, that needs nothing but more push? */
  function joined(board, part) {
    const ways = new Map();
    let cell = false;
    board.parts.forEach(p => {
      if (p === part || p.blown || p.kind === 'cap' || ((p.kind === 'switch' || p.kind === 'button') && !p.on)) return;
      [[p.a, p.b], [p.b, p.a]].forEach(([from, to]) => { if (!ways.has(from)) ways.set(from, []); ways.get(from).push([to, p]); });
    });
    const seen = new Set([part.a]), next = [part.a];
    while (next.length) {
      (ways.get(next.pop()) || []).forEach(([to, p]) => {
        if (seen.has(to)) return;
        seen.add(to); next.push(to);
      });
    }
    if (!seen.has(part.b)) return false;
    board.parts.forEach(p => { if (p.kind === 'cell' && seen.has(p.a) && seen.has(p.b)) cell = true; });
    return cell;
  }

  /** In a word, what the board is doing, or why it is doing nothing. The words are in SAYS. */
  function why(board) {
    const parts = board.parts;
    const cells = parts.filter(p => p.kind === 'cell');
    if (short(board)) return 'short';
    if (parts.some(p => p.kind === 'bulb' && p.blown)) return 'popped';
    if (parts.some(p => p.kind === 'led' && p.blown)) return 'ledpopped';
    if (!parts.some(p => KINDS[p.kind].load)) return 'noload';
    if (!cells.length) return 'nocell';
    if (flowing(board)) return 'flows';
    const open = parts.filter(p => (p.kind === 'switch' || p.kind === 'button') && !p.on);
    if (open.length && flowing(tryOut(board, { on: true }, 0.1))) return open.some(p => p.kind === 'switch') ? 'switch' : 'button';
    if (cells.length > 1) for (let k = 0; k < parts.length; k++) if (parts[k].kind === 'cell' && flowing(tryOut(board, { on: true, turn: [k] }, 0.1))) return 'against';
    for (let k = 0; k < parts.length; k++) {
      if ((parts[k].kind === 'led' || parts[k].kind === 'diode') && !parts[k].blown && flowing(tryOut(board, { on: true, turn: [k] }, 0.1))) return parts[k].kind === 'led' ? 'ledback' : 'diodeback';
    }
    if (parts.some(p => p.kind === 'led' && !p.blown && (p.v || 0) > 0.3 && joined(board, p))) return 'morepush';
    if (parts.some(p => p.kind === 'cap' && Math.abs(p.vc || 0) > 0.2)) return 'capfull';
    return 'gap';
  }
  const SAYS = {
    short: 'Short circuit! The electricity has a way round with nothing to slow it down, and the battery is getting hot. Find that way and break it.',
    popped: 'A bulb has popped. Tap it for a new one.',
    ledpopped: 'An LED has popped. Tap it for a new one.',
    noload: '',
    nocell: 'There is no battery, so nothing pushes.',
    flows: '',
    switch: 'The switch is open. Tap it.',
    button: 'Hold the push button down.',
    against: 'The batteries push against each other. Tap one, then turn it round.',
    ledback: 'An LED is the wrong way round. Tap it, then turn it round.',
    diodeback: 'The diode is the wrong way round. Tap it, then turn it round.',
    morepush: 'The LED needs more push than that.',
    capfull: 'The capacitor is full, so nothing more flows.',
    gap: 'Nothing flows yet. The electricity needs a way all the way round.',
  };

  // ---- numbers, as they are shown ----
  const trim = (x, places) => String(Number(x.toFixed(places)));
  function volts(x) { const v = Math.abs(x || 0); return (v < 0.005 ? '0' : trim(v, 2)) + ' V'; }
  function amps(x) {
    const a = Math.abs(x || 0);
    if (a < 0.00005) return '0 A';
    if (a < 0.00995) return trim(a * 1000, 1) + ' mA';
    if (a < 0.0995) return trim(a * 1000, 0) + ' mA';
    return trim(a, a < 9.95 ? 2 : 0) + ' A';
  }
  function ohms(x) { return x >= 1000 ? trim(x / 1000, 1) + ' kΩ' : trim(x, x < 10 ? 2 : 0) + ' Ω'; }
  function farads(x) { return x < 0.05 ? trim(x * 1e6, 0) + ' µF' : trim(x, 2) + ' F'; }
  function watts(x) { const w = Math.abs(x || 0); return (w < 0.0005 ? '0' : trim(w, w < 0.1 ? 3 : 2)) + ' W'; }
  /** A part's value in words: "3 V", "200 Ω", "4700 µF", "green". */
  function valueWords(p) {
    const v = valueOf(p);
    if (p.kind === 'cell') return volts(v);
    if (p.kind === 'res') return ohms(v);
    if (p.kind === 'cap') return farads(v);
    return v === undefined ? '' : String(v);
  }

  // ---- the tasks ----
  const bulbs = b => of(b, 'bulb');
  const leds = b => of(b, 'led');
  /** Nothing is hot, nothing has popped, and nothing would pop if it were left as it is. */
  const fine = b => !short(b) && !b.parts.some(p => p.blown) && !tryOut(b, null, 1).pops;
  /** The board built afresh, to be set and run step by step. */
  const fresh = b => copyOf(b);

  const loopOf = (thing, more) => [                                       // a battery, one thing in the top rail, and a gap in the bottom rail
    ['cell', 1, 3, 1, 2, more && more.cell], ['run', [[1, 2], [1, 1], [3, 1]]], [thing, 3, 1, 4, 1, more && more.thing],
    ['run', [[4, 1], [6, 1], [6, 3], [4, 3]]], ['run', [[3, 3], [1, 3]]],
  ];
  const rails = (to, cell) => [                                           // a battery at the left, a rail above and a rail below
    ['cell', 0, 3, 0, 2, cell], ['run', [[0, 2], [0, 1], [to, 1]]], ['run', [[0, 3], [to, 3]]],
  ];

  const MISSIONS = [
    // ---- 1: bulbs and batteries ----
    { id: 'glow', part: 1, kind: 'build', name: 'Light it up',
      tip: 'The bulb is dark. Draw a wire across the gap.',
      why: 'Electricity flows only when it has a way all the way round. That round way is a circuit.',
      have: ['wire'], start: loopOf('bulb'), answer: [['add', 'wire', 3, 3, 4, 3]],
      goal: b => fine(b) && bulbs(b).some(lit) },
    { id: 'loop', part: 1, kind: 'build', name: 'Round the loop',
      tip: 'Join the battery to the bulb with wires: one way there, and one way back.',
      why: 'Out of one end of the battery, through the bulb, and back to the other end: a loop.',
      have: ['wire'], start: [['cell', 2, 2, 2, 1], ['bulb', 5, 1, 5, 2]],
      answer: [['run', [[2, 1], [5, 1]]], ['run', [[5, 2], [2, 2]]]],
      goal: b => fine(b) && bulbs(b).some(lit) },
    { id: 'gap', part: 1, kind: 'fix', name: 'Find the gap',
      tip: 'This one is broken. Find the gap and close it.',
      why: 'One gap anywhere in the loop stops all of it.',
      have: ['wire'],
      start: [['cell', 0, 3, 0, 2], ['run', [[0, 2], [0, 1], [3, 1]]], ['bulb', 3, 1, 4, 1], ['run', [[4, 1], [7, 1], [7, 3], [5, 3]]], ['run', [[4, 3], [0, 3]]]],
      answer: [['add', 'wire', 4, 3, 5, 3]],
      goal: b => fine(b) && bulbs(b).some(lit) },
    { id: 'switch', part: 1, kind: 'build', name: 'On and off',
      tip: 'Put a switch in the gap. Then tap it.',
      why: 'A switch is a gap that opens and closes. Open, nothing flows. Closed, the loop is whole.',
      have: ['switch', 'wire'], start: loopOf('bulb'), answer: [['add', 'switch', 3, 3, 4, 3, { on: true }]],
      goal: b => {
        if (!of(b, 'switch').length) return bulbs(b).some(lit) ? 'It glows, but it cannot be turned off. Rub the wire out and put a switch there.' : false;
        const on = tryOut(b, { on: true }), off = tryOut(b, { on: false });
        if (on.pops || short(on) || !bulbs(on).some(lit)) return false;
        if (bulbs(off).some(lit)) return 'The switch has to be in the loop, so that it can break it.';
        return bulbs(b).some(lit) ? true : 'Tap the switch to turn the light on.';
      } },
    { id: 'row', part: 1, kind: 'build', name: 'Two in a row',
      tip: 'Put a second bulb in the gap. Watch what happens to the light.',
      why: 'Two bulbs in one loop share the push of the battery, so each is dimmer.',
      have: ['bulb', 'wire'],
      start: [['cell', 1, 3, 1, 2], ['run', [[1, 2], [1, 1], [2, 1]]], ['bulb', 2, 1, 3, 1], ['wire', 3, 1, 4, 1], ['run', [[5, 1], [6, 1], [6, 3], [1, 3]]]],
      answer: [['add', 'bulb', 4, 1, 5, 1]],
      goal: b => {
        if (!fine(b)) return false;
        const on = bulbs(b).filter(lit);
        if (on.length >= 2 && !on.some(bright)) return true;
        return on.length === 1 ? 'One bright bulb. Put a second bulb in the gap, not a wire.' : false;
      } },
    { id: 'side', part: 1, kind: 'build', name: 'Side by side',
      tip: 'Give the second bulb its own way to the battery and back.',
      why: 'Side by side, each bulb has a loop of its own, so both are bright. The battery works twice as hard.',
      have: ['wire'],
      start: rails(3).concat([['bulb', 3, 1, 3, 2], ['wire', 3, 2, 3, 3], ['bulb', 6, 1, 6, 2]]),
      answer: [['run', [[3, 1], [6, 1]]], ['run', [[6, 2], [6, 3], [3, 3]]]],
      goal: b => {
        if (!fine(b)) return false;
        const on = bulbs(b).filter(lit);
        if (on.filter(bright).length >= 2) return true;
        return on.length >= 2 ? 'Both glow, but dimly: they share one loop. Give each its own way to the battery.' : false;
      } },
    { id: 'push', part: 1, kind: 'build', name: 'More push',
      tip: 'Two bulbs want more push. Put a second battery in the gap.',
      why: 'Batteries in a row add their push: two make twice the volts.',
      have: ['cell', 'wire'],
      start: [['cell', 0, 3, 0, 2], ['wire', 0, 1, 1, 1], ['bulb', 1, 1, 2, 1], ['wire', 2, 1, 3, 1], ['bulb', 3, 1, 4, 1], ['run', [[4, 1], [5, 1], [5, 3], [0, 3]]]],
      answer: [['add', 'cell', 0, 2, 0, 1]],
      goal: b => {
        if (!fine(b)) return false;
        const on = bulbs(b).filter(lit);
        if (on.filter(bright).length >= 2) return true;
        return on.length >= 2 ? 'They glow, but dimly. Put a second battery in the gap, not a wire.' : false;
      } },
    { id: 'against', part: 1, kind: 'fix', name: 'Back to front',
      tip: 'Nothing glows. One battery is the wrong way round. Tap it, then turn it round.',
      why: 'A battery pushes out of its plus end. Two that push against each other get nowhere.',
      have: [],
      start: [['cell', 0, 3, 0, 2], ['cell', 0, 1, 0, 2], ['wire', 0, 1, 1, 1], ['bulb', 1, 1, 2, 1], ['wire', 2, 1, 3, 1], ['bulb', 3, 1, 4, 1], ['run', [[4, 1], [5, 1], [5, 3], [0, 3]]]],
      answer: [['turn', 0, 1, 0, 2]],
      goal: b => fine(b) && bulbs(b).filter(bright).length >= 2 },
    { id: 'toomuch', part: 1, kind: 'fix', name: 'Too much!',
      tip: 'Pop! Three batteries are too much for one bulb. Make it glow without popping.',
      why: 'Too much push drives too much electricity through a bulb, and it burns out.',
      have: ['wire', 'bulb'],
      start: [['cell', 0, 4, 0, 3, { loose: true }], ['cell', 0, 3, 0, 2, { loose: true }], ['cell', 0, 2, 0, 1, { loose: true }], ['run', [[0, 1], [3, 1]], { loose: true }], ['bulb', 3, 1, 4, 1],
        ['run', [[4, 1], [6, 1], [6, 4], [0, 4]], { loose: true }]],
      answer: [['rub', 0, 2, 0, 1], ['add', 'wire', 0, 2, 0, 1], ['mend', 3, 1, 4, 1]],
      goal: b => {
        if (short(b)) return false;
        if (b.parts.some(p => p.blown)) {
          const mended = once(b, 'mended', () => { const t = fresh(b); t.parts.forEach(p => { if (p.blown) mend(p); }); const pops = settle(t, 1).length; return !pops && bulbs(t).some(lit); });
          return mended ? 'Now tap the popped bulb for a new one.' : 'Still too much push for one bulb. Take a battery away, or add bulbs to share it.';
        }
        return fine(b) && bulbs(b).some(lit);
      } },
    { id: 'sneak', part: 1, kind: 'fix', name: 'The sneaky wire',
      tip: 'The bulb is dark and the battery is getting hot. One wire lets the electricity sneak past the bulb. Find it and rub it out.',
      why: 'Electricity takes the easy way. A wire straight across is a short circuit: it takes everything, and heats the battery.',
      have: [], tool: 'rub',
      start: rails(5).concat([['run', [[2, 1], [2, 3]], { loose: true }], ['bulb', 5, 1, 5, 2], ['wire', 5, 2, 5, 3]]),
      answer: [['rub', 2, 1, 2, 2]],
      goal: b => fine(b) && bulbs(b).some(lit) },

    // ---- 2: switches, a bell and a fan ----
    { id: 'both', part: 2, kind: 'build', name: 'Both at once',
      tip: 'Join it up so that the bulb lights only when both switches are on.',
      why: 'Two switches in a row: the loop is whole only when both are closed.',
      have: ['wire'],
      start: [['cell', 0, 3, 0, 2], ['wire', 0, 2, 0, 1], ['switch', 2, 1, 3, 1, { tag: 'S1' }], ['switch', 4, 1, 5, 1, { tag: 'S2' }], ['wire', 6, 1, 6, 2], ['bulb', 6, 2, 6, 3], ['run', [[6, 3], [0, 3]]]],
      answer: [['run', [[0, 1], [2, 1]]], ['add', 'wire', 3, 1, 4, 1], ['add', 'wire', 5, 1, 6, 1], ['on', 2, 1, 3, 1, true], ['on', 4, 1, 5, 1, true]],
      goal: b => {
        const t = (x, y) => { const got = tryOut(b, { on: { S1: x, S2: y } }); return !got.pops && !short(got) && bulbs(got).some(lit); };
        if (!t(true, true)) return false;
        if (t(true, false) || t(false, true) || t(false, false)) return 'The light must go out when either switch is off.';
        return bulbs(b).some(lit) ? true : 'Turn both switches on.';
      } },
    { id: 'either', part: 2, kind: 'build', name: 'Either one',
      tip: 'Join the two switches in so that either one can light the bulb.',
      why: 'Two switches side by side: either one closes a way round.',
      have: ['wire'],
      start: [['cell', 0, 3, 0, 2], ['run', [[0, 2], [0, 1], [3, 1]]], ['switch', 3, 0, 4, 0, { tag: 'S1' }], ['switch', 3, 2, 4, 2, { tag: 'S2' }], ['run', [[4, 1], [6, 1]]], ['bulb', 6, 1, 6, 2],
        ['run', [[6, 2], [6, 3], [0, 3]]]],
      answer: [['add', 'wire', 3, 1, 3, 0], ['add', 'wire', 4, 0, 4, 1], ['add', 'wire', 3, 1, 3, 2], ['add', 'wire', 4, 2, 4, 1], ['on', 3, 0, 4, 0, true]],
      goal: b => {
        const t = (x, y) => { const got = tryOut(b, { on: { S1: x, S2: y } }); return !got.pops && !short(got) && bulbs(got).some(lit); };
        if (t(false, false)) return 'The light must go out when both switches are off.';
        if (!t(true, true)) return false;
        if (!t(true, false) || !t(false, true)) return 'Each switch must be able to light it on its own.';
        return bulbs(b).some(lit) ? true : 'Turn one switch on.';
      } },
    { id: 'each', part: 2, kind: 'build', name: 'A switch each',
      tip: 'Give each bulb a switch of its own.',
      why: 'A switch only stops the loop it sits in. That is how every room of a house has its own light.',
      have: ['switch', 'wire'],
      start: [['cell', 0, 3, 0, 2], ['run', [[0, 2], [0, 1], [6, 1]], { loose: true }], ['run', [[0, 3], [6, 3]], { loose: true }], ['wire', 3, 1, 3, 2, { loose: true }], ['bulb', 3, 2, 3, 3, { tag: 'B1' }],
        ['wire', 6, 1, 6, 2, { loose: true }], ['bulb', 6, 2, 6, 3, { tag: 'B2' }]],
      answer: [['add', 'switch', 3, 1, 3, 2, { on: true }], ['add', 'switch', 6, 1, 6, 2, { on: true }]],
      goal: b => {
        const places = b.parts.map((p, k) => (p.kind === 'switch' ? k : -1)).filter(k => k >= 0);
        if (!places.length) return false;
        const all = tryOut(b, { on: true });
        if (all.pops || short(all) || !lit(tagged(all, 'B1')) || !lit(tagged(all, 'B2'))) return false;
        let own1 = false, own2 = false, both = false;
        places.forEach(k => {
          const got = tryOut(b, { on: true, off: [k] });
          const d1 = !lit(tagged(got, 'B1')), d2 = !lit(tagged(got, 'B2'));
          if (d1 && !d2) own1 = true;
          if (d2 && !d1) own2 = true;
          if (d1 && d2) both = true;
        });
        if (own1 && own2) return true;
        if (own1 || own2) return 'One bulb has its switch. Now the other one.';
        return both ? 'That switch turns both off. Each bulb wants a switch of its own.' : false;
      } },
    { id: 'bell', part: 2, kind: 'build', name: 'The door bell',
      tip: 'Make a door bell: put the push button in the gap, then hold it down.',
      why: 'A push button closes the loop only while a finger is on it.',
      have: ['button', 'wire'], start: loopOf('buzzer'), answer: [['add', 'button', 3, 3, 4, 3, { on: true }]],
      goal: b => {
        if (!of(b, 'button').length) return buzzing(b) ? 'It never stops! Rub the wire out and put the push button there.' : false;
        const down = tryOut(b, { on: true }), up = tryOut(b, { on: false });
        if (short(down) || !buzzing(down)) return false;
        if (buzzing(up)) return 'The push button has to be in the loop, so that it can break it.';
        return buzzing(b) ? true : 'Hold the push button down.';
      } },
    { id: 'fan', part: 2, kind: 'fix', name: 'The other way',
      tip: 'Make the fan spin the other way.',
      why: 'Electricity flows one way round: out of the plus end and back to the minus end. Turn the battery round and it flows the other way.',
      have: [],
      start: [['cell', 1, 3, 1, 2], ['run', [[1, 2], [1, 1], [3, 1]]], ['fan', 3, 1, 4, 1], ['run', [[4, 1], [6, 1], [6, 3], [1, 3]]]],
      answer: [['turn', 1, 3, 1, 2]],
      goal: b => { const fan = of(b, 'fan')[0]; return !!fan && !short(b) && (fan.i || 0) < -0.05; } },

    // ---- 3: volts, amps and ohms ----
    { id: 'amps', part: 3, kind: 'learn', name: 'Count the amps', numbers: true,
      tip: 'Amps count how much electricity flows. One bulb takes 0.3 amps. Make the battery give 0.6.',
      why: 'Two bulbs side by side take twice the amps of one.',
      have: ['bulb', 'wire'],
      start: rails(3).concat([['bulb', 3, 1, 3, 2], ['wire', 3, 2, 3, 3]]),
      answer: [['run', [[3, 1], [6, 1]]], ['add', 'bulb', 6, 1, 6, 2], ['run', [[6, 2], [6, 3], [3, 3]]]],
      goal: b => {
        if (!fine(b)) return false;
        const amp = out(b);
        if (amp >= 0.5 && amp <= 0.68) return true;
        return amp > 0.68 ? 'That is more than 0.6 amps.' : false;
      } },
    { id: 'fewer', part: 3, kind: 'learn', name: 'Half as much', numbers: true,
      tip: 'Now make the battery give only 0.15 amps: half of what one bulb takes.',
      why: 'Two bulbs in a row are twice as hard to push through, so half the amps flow.',
      have: ['bulb', 'wire'],
      start: [['cell', 1, 3, 1, 2], ['run', [[1, 2], [1, 1], [2, 1]]], ['bulb', 2, 1, 3, 1], ['run', [[3, 1], [6, 1], [6, 3], [1, 3]], { loose: true }]],
      answer: [['add', 'bulb', 4, 1, 5, 1]],
      goal: b => {
        if (!fine(b)) return false;
        const amp = out(b);
        if (amp >= 0.12 && amp <= 0.18) return true;
        return amp > 0.01 && amp < 0.12 ? 'Fewer than 0.15 amps now. Take a bulb out again.' : false;
      } },
    { id: 'resistor', part: 3, kind: 'build', name: 'The resistor', numbers: true,
      tip: 'A resistor holds electricity back. Put one in the gap. Then tap it and change its ohms until the bulb glows dimly.',
      why: 'More ohms, fewer amps. A resistor gives a circuit just as much electricity as it should have.',
      have: ['res', 'wire'], start: loopOf('bulb', { cell: { value: 3 } }), answer: [['add', 'res', 3, 3, 4, 3, { value: 20 }]],
      goal: b => {
        if (!fine(b)) return false;
        const g = glow(bulbs(b)[0]);
        if (!of(b, 'res').length) return g >= 0.75 ? 'Bright! Now rub the wire out and put a resistor there to hold the electricity back.' : false;
        if (g >= 0.25 && g <= 0.55) return true;
        return g > 0.55 ? 'Still bright. Tap the resistor and give it more ohms.' : 'Too dark now. Tap the resistor and give it fewer ohms.';
      } },
    { id: 'ohm', part: 3, kind: 'learn', name: "Ohm's law", numbers: true,
      tip: 'Volts divided by ohms makes amps. The battery has 3 volts. Change the resistor until 30 milliamps flow.',
      why: "3 volts divided by 100 ohms is 0.03 amps: 30 milliamps. That rule is Ohm's law.",
      have: [],
      start: [['cell', 1, 3, 1, 2, { value: 3 }], ['run', [[1, 2], [1, 1], [3, 1]]], ['res', 3, 1, 4, 1, { value: 500 }], ['run', [[4, 1], [6, 1], [6, 3], [1, 3]]]],
      answer: [['set', 3, 1, 4, 1, 100]],
      goal: b => {
        const amp = out(b);
        if (amp >= 0.028 && amp <= 0.032) return true;
        return amp > 0.032 ? 'Too many amps. More ohms hold more back.' : (amp > 1e-4 ? 'Too few amps. Fewer ohms let more through.' : false);
      } },
    { id: 'share', part: 3, kind: 'learn', name: 'Sharing the volts', numbers: true,
      tip: "Two resistors in a row share the battery's 3 volts. Make the left one take 2 volts and the right one 1.",
      why: 'In a row, twice the ohms takes twice the volts.',
      have: [],
      start: [['cell', 1, 3, 1, 2, { value: 3 }], ['run', [[1, 2], [1, 1], [2, 1]]], ['res', 2, 1, 3, 1, { value: 100, tag: 'R1' }], ['wire', 3, 1, 4, 1], ['res', 4, 1, 5, 1, { value: 100, tag: 'R2' }],
        ['run', [[5, 1], [6, 1], [6, 3], [1, 3]]]],
      answer: [['set', 2, 1, 3, 1, 200]],
      goal: b => {
        const left = Math.abs(tagged(b, 'R1').v || 0), right = Math.abs(tagged(b, 'R2').v || 0);
        return left >= 1.9 && left <= 2.1 && right >= 0.9 && right <= 1.1;
      } },

    // ---- 4: LEDs and diodes ----
    { id: 'led', part: 4, kind: 'build', name: 'The LED', numbers: true,
      tip: 'An LED is a small light that needs very little. Too much pops it. Put a resistor in the gap to protect it.',
      why: 'An LED on its own lets far too much through. A resistor in its loop keeps the amps small.',
      have: ['res', 'wire'], start: loopOf('led', { cell: { value: 3 } }), answer: [['add', 'res', 3, 3, 4, 3]],
      goal: b => {
        if (leds(b).some(p => p.blown)) return of(b, 'res').length ? 'Now tap the popped LED for a new one.' : 'Pop! Too many amps for an LED. Rub the wire out, put a resistor there, and tap the LED for a new one.';
        return fine(b) && leds(b).some(lit);
      } },
    { id: 'ledway', part: 4, kind: 'fix', name: 'Which way round?', numbers: true,
      tip: 'This LED stays dark. It is the wrong way round. Tap it, then turn it round.',
      why: 'An LED lets electricity through one way only: the way its arrow points.',
      have: [],
      start: [['cell', 1, 3, 1, 2, { value: 3 }], ['run', [[1, 2], [1, 1], [3, 1]]], ['led', 4, 1, 3, 1], ['run', [[4, 1], [6, 1], [6, 3], [4, 3]]], ['res', 3, 3, 4, 3, { value: 100 }], ['run', [[3, 3], [1, 3]]]],
      answer: [['turn', 3, 1, 4, 1]],
      goal: b => fine(b) && leds(b).some(lit) },
    { id: 'ledpick', part: 4, kind: 'learn', name: 'Just enough', numbers: true,
      tip: 'This LED is happiest with about 20 milliamps: between 10 and 30. Change the resistor until it has that.',
      why: 'The LED keeps 1.8 volts for itself. The resistor has the rest, and its ohms decide the amps.',
      have: [],
      start: [['cell', 1, 3, 1, 2, { value: 4.5 }], ['run', [[1, 2], [1, 1], [3, 1]]], ['led', 3, 1, 4, 1], ['run', [[4, 1], [6, 1], [6, 3], [4, 3]]], ['res', 3, 3, 4, 3, { value: 5000 }], ['run', [[3, 3], [1, 3]]]],
      answer: [['set', 3, 3, 4, 3, 200]],
      goal: b => {
        const led = leds(b)[0];
        if (led.blown) return 'Pop! That was too many amps. Give the resistor more ohms, then tap the LED for a new one.';
        if (!fine(b)) return false;
        if (led.i >= 0.01 && led.i <= 0.03) return true;
        return led.i > 0.03 ? 'Too many amps for the LED. More ohms hold more back.' : (led.i > 1e-4 ? 'The LED wants more amps. Fewer ohms let more through.' : false);
      } },
    { id: 'oneway', part: 4, kind: 'build', name: 'One-way street', numbers: true,
      tip: 'A diode is a one-way street. Put one in the gap so that the bulb lights now, but would not if the battery were turned round.',
      why: 'A diode lets electricity through the way its arrow points, and blocks the other way.',
      have: ['diode', 'wire'], start: loopOf('bulb', { cell: { value: 3, tag: 'E' } }), answer: [['add', 'diode', 4, 3, 3, 3]],
      goal: b => {
        if (!of(b, 'diode').length) return bulbs(b).some(lit) ? 'It glows. Now rub the wire out and put a diode in the gap.' : false;
        const now = tryOut(b, null), back = tryOut(b, { turn: ['E'] });
        if (now.pops || back.pops) return false;
        const here = bulbs(now).some(lit), there = bulbs(back).some(lit);
        if (here && !there) return true;
        if (!here && there) return 'The diode is the wrong way round. Tap it, then turn it round.';
        return here ? 'The diode has to be in the loop.' : false;
      } },
    { id: 'redgreen', part: 4, kind: 'build', name: 'Red or green', numbers: true,
      tip: 'Add a second LED, so that one lights with the battery this way round, and the other when the battery is turned.',
      why: 'Two LEDs facing opposite ways show which way the electricity is flowing.',
      have: ['led', 'wire'],
      start: [['cell', 0, 3, 0, 2, { value: 3, tag: 'E' }], ['run', [[0, 2], [0, 1], [1, 1]]], ['res', 1, 1, 2, 1, { value: 100 }], ['run', [[2, 1], [6, 1]]], ['run', [[0, 3], [6, 3]]],
        ['led', 3, 1, 3, 2], ['wire', 3, 2, 3, 3], ['wire', 6, 2, 6, 3]],
      answer: [['add', 'led', 6, 2, 6, 1, { value: 'green' }]],
      goal: b => {
        if (leds(b).length < 2) return false;
        if (leds(b).some(p => p.blown)) return 'Tap the popped LED for a new one.';
        const now = tryOut(b, null), back = tryOut(b, { turn: ['E'] });
        if (now.pops || back.pops) return false;
        const on = t => t.parts.map((p, k) => (p.kind === 'led' && lit(p) ? k : -1)).filter(k => k >= 0);
        const here = on(now), there = on(back);
        if (here.length === 1 && there.length === 1 && here[0] !== there[0]) return true;
        return here.length + there.length > 0 && (!here.length || !there.length) ? 'Only one way round lights anything. Turn the new LED round, so that each has a direction of its own.' : false;
      } },

    // ---- 5: capacitors ----
    { id: 'cap', part: 5, kind: 'build', name: 'The capacitor', numbers: true,
      tip: 'A capacitor fills up with electricity, like a bucket. Put it in the gap. Switch on, then off, and watch the LED.',
      why: 'The capacitor filled while the switch was on. With the battery cut off, it emptied through the LED.',
      have: ['cap', 'wire'], play: [['on', 'S1', true], ['wait', 2], ['on', 'S1', false], ['wait', 0.3]],
      start: [['cell', 0, 3, 0, 2, { value: 3 }], ['run', [[0, 2], [0, 1], [1, 1]]], ['switch', 1, 1, 2, 1, { tag: 'S1' }], ['run', [[2, 1], [6, 1]]], ['run', [[0, 3], [6, 3]]], ['wire', 4, 2, 4, 3],
        ['res', 6, 1, 6, 2, { value: 200 }], ['led', 6, 2, 6, 3]],
      answer: [['add', 'cap', 4, 1, 4, 2]],
      goal: b => {
        if (!of(b, 'cap').length) return false;
        const after = once(b, 'afterglow', () => { const t = fresh(b); setAll(t, true); settle(t, 2); setAll(t, false); settle(t, 0.5); return { lit: leds(t).some(lit), pops: t.parts.some(p => p.blown) }; });
        if (after.pops) return false;
        if (!after.lit) return 'The LED still goes out at once. The capacitor wants one end on each rail.';
        const s = tagged(b, 'S1');
        if (!s.on && leds(b).some(lit)) return true;
        return s.on ? 'Now switch it off, and watch the LED.' : 'Switch it on to fill the capacitor. Then switch it off and watch.';
      } },
    { id: 'fade', part: 5, kind: 'learn', name: 'A long glow', numbers: true,
      tip: 'Make the glow last longer than 5 seconds after the switch is off. Tap the capacitor to change it.',
      why: 'Farads say how much a capacitor holds. More farads: a longer glow.',
      have: [], play: [['on', 'S1', true], ['wait', 3], ['on', 'S1', false], ['wait', 1]],
      start: [['cell', 0, 3, 0, 2, { value: 3 }], ['run', [[0, 2], [0, 1], [1, 1]]], ['switch', 1, 1, 2, 1, { tag: 'S1' }], ['run', [[2, 1], [6, 1]]], ['run', [[0, 3], [6, 3]]], ['cap', 4, 1, 4, 2, { value: 0.0047 }],
        ['wire', 4, 2, 4, 3], ['res', 6, 1, 6, 2, { value: 200 }], ['led', 6, 2, 6, 3]],
      answer: [['set', 4, 1, 4, 2, 0.1]],
      goal: b => {
        const after = once(b, 'fade', () => { const t = fresh(b); setAll(t, true); settle(t, 3); setAll(t, false); settle(t, 5, 1 / 60); return { lit: leds(t).some(lit), pops: t.parts.some(p => p.blown) }; });
        if (after.pops) return false;
        if (!after.lit) return 'It still fades too soon. More farads hold more.';
        const s = tagged(b, 'S1');
        return !s.on && leds(b).some(lit) ? true : 'Now try it: switch on, then off, and count how long it glows.';
      } },
    { id: 'flash', part: 5, kind: 'build', name: 'The flash', numbers: true,
      tip: 'A camera flash: the capacitor fills slowly through the resistor and empties all at once through the bulb. Put it in the gap, wait, then press the button.',
      why: 'Filled slowly, emptied fast: that is how a small battery makes a big flash.',
      have: ['cap', 'wire'], play: [['wait', 20], ['on', 'P1', true], ['wait', 0.05]],
      start: [['cell', 0, 3, 0, 2, { value: 3 }], ['run', [[0, 2], [0, 1], [1, 1]]], ['res', 1, 1, 2, 1, { value: 50 }], ['run', [[2, 1], [6, 1]]], ['run', [[0, 3], [6, 3]]], ['wire', 4, 2, 4, 3],
        ['button', 6, 1, 6, 2, { tag: 'P1' }], ['bulb', 6, 2, 6, 3]],
      answer: [['add', 'cap', 4, 1, 4, 2, { value: 0.1 }]],
      goal: b => {
        if (!of(b, 'cap').length) return false;
        const got = once(b, 'flash', () => {
          const t = fresh(b), bulb = () => bulbs(t)[0];
          setAll(t, false); settle(t, 20, 1 / 60);
          const full = Math.max(...of(t, 'cap').map(c => Math.abs(c.vc || 0)));
          setAll(t, true); settle(t, 0.1, DT);
          const first = glow(bulb());
          settle(t, 3, 1 / 60);
          return { full, first, then: glow(bulb()), pops: t.parts.some(p => p.blown) };
        });
        if (got.pops) return false;
        if (got.first < 1) return got.full < 2.2 ? 'That one takes too long to fill. Try fewer farads.' : 'The flash is over too soon to see. More farads hold more.';
        if (got.then >= 0.3) return got.full < 2.6 ? 'That one takes too long to fill. Try fewer farads.' : 'The bulb must go dark again after the flash.';
        return tagged(b, 'P1').on ? true : 'Wait while the capacitor fills. Then press the button.';
      } },
  ];
  const PARTS = ['Bulbs and batteries', 'Switches, a bell and a fan', 'Volts, amps and ohms', 'LEDs and diodes', 'Capacitors'];
  const KIND_MARK = { build: '🔧', fix: '🩹', learn: '🎓' };
  const KIND_WORD = { build: 'Build it', fix: 'Mend it', learn: 'Work it out' };

  /** The board a task starts from. Everything on it stays where it is unless the task says it is loose. */
  const startOf = mission => build(mission.start, true);
  /** The task's own answer, done to its starting board. */
  function solved(mission) {
    const board = startOf(mission);
    settle(board, 1);                                   // what pops at the start has popped before anybody can mend it
    return apply(board, mission.answer);
  }
  /** What a player does once the answer is built, where a task is only done when something has been tried (`play`): switch, wait, press. */
  function perform(board, mission) {
    (mission.play || []).forEach(act => {
      if (act[0] === 'wait') settle(board, act[1], act[1] > 5 ? 1 / 60 : DT);
      else if (act[0] === 'on') tagged(board, act[1]).on = !!act[2];
    });
    settle(board, 0.05, DT);
    return board;
  }
  /** What the answer adds, changes and takes away, as pegs: for the idea shown in dashes. */
  function idea(mission) {
    const marks = [];
    (mission.answer || []).forEach(op => {
      if (op[0] === 'run') eachStep(op[1], (a, b) => marks.push({ what: 'add', kind: 'wire', a, b }));
      else if (op[0] === 'add') marks.push({ what: 'add', kind: op[1], a: peg(op[2], op[3]), b: peg(op[4], op[5]) });
      else if (op[0] !== 'on') marks.push({ what: op[0], a: peg(op[1], op[2]), b: peg(op[3], op[4]) });
    });
    return marks;
  }

  /** What a level is asked for and how much help it is given: how many of the tasks count for its score, whether the idea is shown from the start, whether the numbers are. */
  function asked(L) {
    const basics = ['wire', 'cell', 'bulb', 'switch', 'button', 'fan', 'buzzer'];
    if (L <= 5) return { count: 10, idea: true, numbers: false, bench: basics };
    if (L <= 7) return { count: 15, idea: false, numbers: false, bench: basics };
    if (L <= 9) return { count: 20, idea: false, numbers: true, bench: basics.concat(['res', 'led']) };
    return { count: MISSIONS.length, idea: false, numbers: true, bench: basics.concat(['res', 'led', 'diode', 'cap']) };
  }
  /** The score for the tasks done, of those that count for the level. */
  function score(done, L) {
    const count = asked(L).count;
    return Math.min(100, Math.round(100 * MISSIONS.slice(0, count).filter(m => done[m.id]).length / count));
  }

  return { COLS, ROWS, DT, SHORT, BUZZES, KINDS, LED_DROP, MISSIONS, PARTS, KIND_MARK, KIND_WORD, SAYS,
    peg, colOf, rowOf, near, key, valueOf, dropOf, ohmsOf, blank, at, put, rub, turn, stepValue, mend, copyOf, sign, plain, build, apply,
    solve, step, settle, glow, lit, bright, of, tagged, short, out, buzzing, flowing, once, setAll, tryOut, why,
    volts, amps, ohms, farads, watts, valueWords, startOf, solved, perform, idea, asked, score };
})();
if (typeof window !== 'undefined') window.CircuitSim = CircuitSim;
if (typeof module !== 'undefined') module.exports = CircuitSim;
