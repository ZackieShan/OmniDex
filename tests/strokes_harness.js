// Runs static/js/strokes.js outside a browser and writes every letter and number with a made-up
// finger: the right way, backwards, out of order, and by scribbling. Prints what happened as
// JSON. Used by tests/test_strokes.py. Nothing here talks to a network or draws anything.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function define(name, value) { Object.defineProperty(globalThis, name, { value, configurable: true, writable: true }); }
define('window', globalThis);
define('requestAnimationFrame', fn => setTimeout(fn, 0));
define('cancelAnimationFrame', id => clearTimeout(id));
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', 'strokes.js'), 'utf8'));

// A canvas that draws nothing and hands the page's listeners back, 100 wide and 100 tall.
function canvas() {
  const heard = {};
  const pen = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  return {
    width: 100, height: 100, dataset: {}, heard,
    getContext: () => pen,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    addEventListener: (name, fn) => { heard[name] = fn; },
    removeEventListener: () => {},
    setPointerCapture: () => {},
  };
}
// One finger along a line of places on the page: down on the first, through the rest, up.
const BOX = { left: 0, top: 0, width: 100, height: 100 };
function drag(c, places, id) {
  const event = p => { const at = Strokes.onScreen(p, BOX); return { pointerId: id || 1, clientX: at[0], clientY: at[1], preventDefault() {} }; };
  c.heard.pointerdown(event(places[0]));
  places.slice(1).forEach(p => c.heard.pointermove(event(p)));
  c.heard.pointerup(event(places[places.length - 1]));
}
function write(glyph, how, finger) {
  const c = canvas();
  const seen = { strokes: 0, done: false, lost: 0 };
  const pad = Strokes.pad(c, Object.assign({ onStroke() { seen.strokes += 1; }, onDone() { seen.done = true; }, onLost() { seen.lost += 1; } }, how));
  pad.set(glyph);
  finger(c, Strokes.shape(glyph), pad);
  seen.at = pad.at;
  pad.destroy();
  return seen;
}
const sweep = (rows, wide) => rows.reduce((line, y, i) => line.concat(i % 2 ? [[50 + wide, y], [50 - wide, y]] : [[50 - wide, y], [50 + wide, y]]), []);
const rowsDown = Array.from({ length: 17 }, (_, i) => 3 + i * 6), rowsUp = rowsDown.slice().reverse();

// the three ways a level sets the pad (static/js/quizgames.js: tracing())
const LEVELS = { small: { tol: 13, stray: 30 }, five: { tol: 10.5, stray: 20 }, six: { tol: 9, stray: 12 } };
const out = { glyphs: [], problems: [], notWritten: [], backwards: [], outOfOrder: [], scribbled: [], wobbly: [], strokes: {} };

Object.keys(Strokes.GLYPHS).forEach(glyph => {
  const sh = Strokes.shape(glyph);
  out.glyphs.push(glyph);
  out.strokes[glyph] = sh.strokes.length;
  sh.strokes.forEach((s, i) => {
    s.pts.forEach(p => { if (!(p[0] >= 4 && p[0] <= 96 && p[1] >= 4 && p[1] <= 99.5)) out.problems.push(`${glyph} stroke ${i + 1} leaves the page at ${p.map(v => v.toFixed(1))}`); });
    for (let k = 1; k < s.pts.length; k++) {
      const jump = Math.hypot(s.pts[k][0] - s.pts[k - 1][0], s.pts[k][1] - s.pts[k - 1][1]);
      if (jump > 1.6) out.problems.push(`${glyph} stroke ${i + 1} has a gap of ${jump.toFixed(1)}`);
    }
    if (!s.dot && s.len < 12) out.problems.push(`${glyph} stroke ${i + 1} is only ${s.len.toFixed(1)} long`);
  });
  if (sh.strokes.length > 4) out.problems.push(`${glyph} has ${sh.strokes.length} strokes`);

  Object.entries(LEVELS).forEach(([level, how]) => {
    // the way it is written: every stroke in order, from its start to its end
    const right = write(glyph, how, (c, shape) => shape.strokes.forEach(s => drag(c, s.pts)));
    if (!right.done || right.strokes !== sh.strokes.length) out.notWritten.push(`${glyph} at ${level}: ${JSON.stringify(right)}`);
    // a hand that wobbles to either side of the line (more in the middle of a stroke than at its two ends)
    const wobble = write(glyph, how, (c, shape) => shape.strokes.forEach(s => drag(c, s.pts.map((p, k) => {
      const sway = 0.55 * how.tol * Math.min(1, k / 6, (s.pts.length - 1 - k) / 6);
      return [p[0] + sway * Math.sin(k / 3), p[1] + sway * Math.cos(k / 4)];
    }))));
    if (!wobble.done) out.wobbly.push(`${glyph} at ${level}: ${JSON.stringify(wobble)}`);
    // every stroke from its end to its start
    const back = write(glyph, how, (c, shape) => shape.strokes.forEach(s => { if (!s.dot) drag(c, s.pts.slice().reverse()); else drag(c, s.pts); }));
    if (back.done) out.backwards.push(`${glyph} at ${level}`);
    // the last stroke first
    if (sh.strokes.length > 1) {
      const early = write(glyph, how, (c, shape) => drag(c, shape.strokes[shape.strokes.length - 1].pts));
      if (early.at !== 0) out.outOfOrder.push(`${glyph} at ${level}`);
    }
    // scribbling across the whole sheet, top to bottom and bottom to top, in one go and row by row
    [['down', rowsDown], ['up', rowsUp]].forEach(([way, rows]) => {
      const one = write(glyph, how, c => drag(c, sweep(rows, 44)));
      const many = write(glyph, how, c => rows.forEach((y, i) => drag(c, i % 2 ? [[94, y], [6, y]] : [[6, y], [94, y]])));
      if (one.done) out.scribbled.push(`${glyph} at ${level}: one long scribble ${way}`);
      if (many.done) out.scribbled.push(`${glyph} at ${level}: a row at a time ${way}`);
    });
  });
});
console.log(JSON.stringify(out));
