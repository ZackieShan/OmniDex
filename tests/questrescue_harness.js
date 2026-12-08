// Runs static/js/questrescue.js (Cryptid Quest's Draw to the Rescue) outside a browser and prints, as
// JSON, what it decides (what helps, at every level), what it would say, and what every play-out does
// from its first moment to well after its end, painted on a pretend canvas. Used by
// tests/test_questrescue.py. Nothing here talks to a network.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

/** A canvas that draws nothing: it counts what it is asked, and notes anything a real one would refuse
 *  (a negative radius throws in a browser) or anything that is not a number. */
function pretend(tally) {
  const grad = { addColorStop() {} };
  const numbers = (name, args) => args.forEach(a => { if (typeof a === 'number' && !Number.isFinite(a)) tally.bad.push([name].concat(args)); });
  const fixed = {
    createLinearGradient: (...a) => { numbers('createLinearGradient', a); return grad; },
    createRadialGradient: (...a) => { numbers('createRadialGradient', a); return grad; },
    measureText: s => ({ width: String(s).length * 12 }),
    getImageData: () => ({ data: [61, 143, 216, 255] }),
    save: () => { tally.depth += 1; tally.saves += 1; },
    restore: () => { tally.depth -= 1; if (tally.depth < 0) tally.under = true; },
    ellipse: (...a) => { tally.calls += 1; numbers('ellipse', a); if (!(a[2] >= 0 && a[3] >= 0)) tally.bad.push(['a negative radius'].concat(a)); },
    arc: (...a) => { tally.calls += 1; numbers('arc', a); if (!(a[2] >= 0)) tally.bad.push(['a negative radius'].concat(a)); },
    drawImage: (...a) => { tally.calls += 1; tally.images += 1; numbers('drawImage', a.slice(1)); },
  };
  return new Proxy({}, {
    get(kept, key) {
      if (key in fixed) return fixed[key];
      if (key in kept) return kept[key];
      return (...a) => { tally.calls += 1; numbers(String(key), a); };
    },
    set(kept, key, value) {
      kept[key] = value;
      if (typeof value === 'number' && !Number.isFinite(value)) tally.bad.push(['set ' + String(key), value]);
      return true;
    },
  });
}
const tallied = () => ({ calls: 0, depth: 0, saves: 0, images: 0, bad: [], under: false });

function define(name, value) { Object.defineProperty(globalThis, name, { value, configurable: true, writable: true }); }
define('window', globalThis);
define('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
define('document', {
  getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
  createElement: () => { const t = tallied(); return { width: 0, height: 0, getContext: () => pretend(t) }; },
  body: { contains: () => true },
});
define('fetch', () => Promise.reject(new Error('no network here')));
define('QuizDex', { register() {} });
define('_esc', s => String(s == null ? '' : s));

const run = name => vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', name), 'utf8'), { filename: name });
run('doodle.js');
run('cryptid.js');
run('cryptidfriends.js');
run('questrescue.js');

const R = globalThis.QuestRescue;
const out = { errors: [], minis: typeof (globalThis.QuestMinis || {}).rescue, things: R.THINGS, hows: R.HOWS, mine: R.MINE, scribble: R.SCRIBBLE, acts: R.ACTS };
const bad = (what, detail) => out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));
function roller(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

// ---- what helps, at every level ----
out.problems = {};
Object.keys(R.PROBLEMS).forEach(key => {
  const P = R.PROBLEMS[key], HOWS = P.hows || R.HOWS, TH = P.things || R.THINGS;
  const mine = { place: P.place, friend: P.friend, offer: P.offer, young: P.young, levels: {} };
  for (let level = 3; level <= 14; level++) {
    const row = { banned: P.banned(level), hint: P.hint(level), hintAfter: R.hintAfter(level), outcomes: {}, choices: [], lines: [] };
    P.offer.concat([R.SCRIBBLE, 'a thing nobody offered']).forEach(name => { row.outcomes[name] = R.outcome(key, name, level, ''); });
    Object.keys(HOWS).concat(['', 'dig', 'sail']).forEach(how => { row.outcomes['mine:' + how] = R.outcome(key, R.MINE, level, how); });   // (sail: the lake's, for any other problem)
    row.hintOutcome = R.outcome(key, row.hint, level, '');
    // the order of the pictures changes with the roll, and what is offered does not
    const roll = roller(level * 7 + 1);
    for (let i = 0; i < 3; i++) row.choices.push(R.choicesFor(key, level, roll));
    const plan = R.planFor(key, roller(level * 13 + 5));
    row.lines = R.linesOf(key, level, plan);
    row.said = {};                                        // what each outcome is said with, as planned
    P.offer.concat([R.SCRIBBLE]).forEach(name => { row.said[name] = R.lineFor(key, name, row.outcomes[name] || R.outcome(key, name, level, ''), plan); });
    Object.keys(HOWS).concat(['']).forEach(how => { row.said['mine:' + how] = R.lineFor(key, R.MINE, row.outcomes['mine:' + how], plan); });
    row.plan = plan;
    mine.levels[level] = row;
  }
  // every line it could ever say, whatever was planned
  const S = P.says;
  // (the professor's own lines, with the problem's own wording where it has one: the ledge asks "something else" its own way)
  const his = Object.entries(R.SAYS).flatMap(([k, v]) => [].concat(k === 'other' && S.other ? S.other : (k === 'again' && S.again ? S.again : v)));
  mine.every = [].concat(S.ask, Object.values(S.rule), Object.values(S.go).flat().flatMap(l => P.offer.concat([R.MINE]).map(n => R.fill(l, n, TH))), S.yay,
    Object.values(S.silly), [S.scribble, S.cheer], Object.values(P.refused || { sail: 'woke', swim: 'cold' }).map(k => S[k]), his.filter(l => !/\{/.test(l)),
    R.SAYS.saw.flatMap(l => P.offer.map(n => R.fill(l, n, TH))), P.offer.flatMap(n => [R.fill(R.SAYS.hint, n, TH), R.fill(R.SAYS.lend, n, TH)]),
    S.goal ? Object.values(S.rule).map(r => S.goal + ' ' + r) : []);
  if (S.cry || S.thanks) mine.theirs = [].concat(S.cry || [], S.thanks || []);      // what the friend says in their own voice
  out.problems[key] = mine;
});
out.scores = [0, 1, 2, 3, 4, 5, 9].map(m => [m, R.scoreFor(m, false), R.scoreFor(m, true)]);
out.words = ['a boat', 'a fishing rod', 'the sun', 'a person', 'a monster', R.MINE].map(n => R.words(n));
out.lent = Object.keys(R.LENT).map(name => ({ name, drawing: R.LENT[name], fits: (() => { try { return !!globalThis.Cryptid.fitDrawing(R.LENT[name]); } catch (e) { return false; } })() }));

// ---- every play-out, moment by moment, and painted ----
const finite = (v, where) => {
  if (v === null || v === undefined) return true;
  if (typeof v === 'number') { if (!Number.isFinite(v)) { bad('a number that is not one', where); return false; } return true; }
  if (Array.isArray(v)) return v.every((x, i) => finite(x, where + '[' + i + ']'));
  if (typeof v === 'object') return Object.keys(v).every(k => finite(v[k], where + '.' + k));
  return true;
};
const fitted = globalThis.Cryptid.fitDrawing(R.LENT['a boat']);
out.plays = {};
R.ACTS.forEach(kind => {
  const play = R.act(kind), seen = { T: play.T, frames: 0, hatAt: {}, end: null, thingBox: [1e9, 1e9, -1e9, -1e9], hatWhere: [], paintBad: 0, unbalanced: 0, calls: 0 };
  for (let t = 0; t <= play.T + 2.5; t += 0.05) {
    const f = play.at(t);
    seen.frames += 1;
    finite(f, kind + '@' + t.toFixed(2));
    if (f.thing) { seen.thingBox = [Math.min(seen.thingBox[0], f.thing.x), Math.min(seen.thingBox[1], f.thing.y), Math.max(seen.thingBox[2], f.thing.x), Math.max(seen.thingBox[3], f.thing.y)]; }
    if (f.hat && seen.hatWhere[seen.hatWhere.length - 1] !== f.hat.where) seen.hatWhere.push(f.hat.where);
    // painted, with the drawing and with only its picture, its thought shown and not
    [{ drawing: fitted, water: '#3d8fd8', words: '?' }, { drawing: null, emoji: '⛵', words: '' }].forEach(look => {
      const tally = tallied();
      try { R.paint(pretend(tally), Object.assign({ bg: { width: 800, height: 600 } }, look), f, t); } catch (e) { bad('a frame threw', [kind, t, String(e)]); return; }
      seen.calls = Math.max(seen.calls, tally.calls);
      if (tally.bad.length) { seen.paintBad += tally.bad.length; if (seen.paintBad <= 2) bad('a frame asked for what a canvas cannot do', [kind, t.toFixed(2), tally.bad.slice(0, 2)]); }
      if (tally.depth !== 0 || tally.under) { seen.unbalanced += 1; if (seen.unbalanced <= 2) bad('a frame left the canvas changed', [kind, t.toFixed(2), tally.depth]); }
    });
  }
  const last = play.at(play.T + 2), head = R.headAt(play.T + 2);
  seen.end = { hat: last.hat, head, nessie: last.nessie, thing: last.thing };
  out.plays[kind] = seen;
});
out.rest = (() => { const f = R.rest(3.3); finite(f, 'rest'); return f; })();
out.unknownAct = R.act('nobody knows this one').T;

// ---- Chapter 2's ledge: its own scene, every play-out moment by moment, and painted ----
const V = R.VIEWS.ledge, LP = R.PROBLEMS.ledge;
out.hatView = R.VIEWS.hat.act === R.act && R.VIEWS.hat.rest === R.rest && R.VIEWS.hat.paint === R.paint && R.VIEWS.hat.ACTS === R.ACTS && !R.VIEWS.hat.setting &&
  R.PROBLEMS.hat.things === R.THINGS && R.PROBLEMS.hat.hows === R.HOWS;
out.ledge = { acts: V.ACTS, things: LP.things, hows: LP.hows, refused: LP.refused, sillyAct: LP.sillyAct, pics: R.PICS, ledge: R.LEDGE, plays: {}, settings: {} };
const ladder = globalThis.Cryptid.fitDrawing(R.LENT['a ladder']);
V.ACTS.forEach(kind => {
  const play = V.act(kind), seen = { T: play.T, frames: 0, thingBox: [1e9, 1e9, -1e9, -1e9], manBox: [1e9, 1e9, -1e9, -1e9], where: [], moods: [], minSq: 1, strung: 0, paintBad: 0, unbalanced: 0, calls: 0 };
  for (let t = 0; t <= play.T + 2.5; t += 0.05) {
    const f = play.at(t);
    seen.frames += 1;
    finite(f, 'ledge ' + kind + '@' + t.toFixed(2));
    if (f.thing) { seen.thingBox = [Math.min(seen.thingBox[0], f.thing.x), Math.min(seen.thingBox[1], f.thing.y), Math.max(seen.thingBox[2], f.thing.x), Math.max(seen.thingBox[3], f.thing.y)]; seen.minSq = Math.min(seen.minSq, f.thing.sq == null ? 1 : f.thing.sq); }
    if (f.man) {
      seen.manBox = [Math.min(seen.manBox[0], f.man.x), Math.min(seen.manBox[1], f.man.y), Math.max(seen.manBox[2], f.man.x), Math.max(seen.manBox[3], f.man.y)];
      if (seen.where[seen.where.length - 1] !== f.man.where) seen.where.push(f.man.where);
    }
    if (seen.moods[seen.moods.length - 1] !== f.mood) seen.moods.push(f.mood);
    if (f.lines && f.lines.length) seen.strung += 1;
    // painted: with the drawing, with only its picture, and as the problem is first shown (no drawing, his call for help)
    [{ drawing: ladder, words: '?', yay: 'Thank you!' }, { drawing: null, emoji: '🚁', words: '', yay: '' }, { drawing: ladder, hide: true, words: 'Help!' }].forEach(look => {
      const tally = tallied();
      try { V.paint(pretend(tally), Object.assign({ bg: { width: 800, height: 600 } }, look), f, t); } catch (e) { bad('a ledge frame threw', [kind, t, String(e)]); return; }
      seen.calls = Math.max(seen.calls, tally.calls);
      if (tally.bad.length) { seen.paintBad += tally.bad.length; if (seen.paintBad <= 2) bad('a ledge frame asked for what a canvas cannot do', [kind, t.toFixed(2), tally.bad.slice(0, 2)]); }
      if (tally.depth !== 0 || tally.under) { seen.unbalanced += 1; if (seen.unbalanced <= 2) bad('a ledge frame left the canvas changed', [kind, t.toFixed(2), tally.depth]); }
    });
  }
  const last = play.at(play.T + 2);
  seen.end = { man: last.man, mood: last.mood, thing: last.thing };
  out.ledge.plays[kind] = seen;
});
out.ledge.unknownAct = V.act('nobody knows this one').T;
out.ledge.rest = (() => { const f = V.rest(3.3); finite(f, 'ledge rest'); return f; })();
// the rock, painted into the desert at times of day there are, and at one there is not
['afternoon', 'lunch', 'sunset', 'midnight', 'rainy', 'no such time'].forEach(when => {
  const tally = tallied();
  try { V.setting(pretend(tally), when); } catch (e) { bad('the rock threw', [when, String(e)]); }
  out.ledge.settings[when] = { calls: tally.calls, bad: tally.bad.length, balanced: tally.depth === 0 && !tally.under };
});

process.stdout.write(JSON.stringify(out));
