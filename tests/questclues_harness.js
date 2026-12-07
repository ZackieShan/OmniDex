// Runs static/js/whodunit.js and static/js/questlessons.js outside a browser (with cryptidfriends.js and
// quizgames.js, whose words and sums they borrow) and prints, as JSON, what the tests look at: every case
// made for many seeds at every level, checked here for exactly one answer and the level's rules, every
// line that can be said, examples, and the lessons' questions at every level. Used by tests/test_questclues.py.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
globalThis.QuizDex = { register() {} };
globalThis._esc = s => String(s);
globalThis._shuffle = a => a;
const load = name => vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', name), 'utf8'), { filename: name });
['cryptidfriends.js', 'quizgames.js', 'whodunit.js', 'questlessons.js'].forEach(load);
const W = globalThis.Whodunit, Q = globalThis.QuestLessons, F = globalThis.CryptidFriends;

/** The same numbers every run: a seed gives its own. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const out = { errors: [], cases: 0, culprits: {}, kinds: { evidence: 0, not: 0, alibi: 0 }, lines: [], examples: {}, sources: [], lessons: {}, tiers: {}, borrowed: 0, mixed: 0 };
const bad = (what, detail) => { if (out.errors.length < 60) out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail).slice(0, 600))); };
const lines = new Set();
const CH1 = ['bigfoot', 'nessie', 'mothman', 'robodad'];

function look(c, opts) {
  out.cases += 1;
  const fits = k => c.suspects.filter(id => W._clueFits(k, id, c.traits));
  const answer = W.solve(c);
  if (answer !== c.culprit) bad('a case without exactly one answer', { level: c.level, culprit: c.culprit, answer, clues: c.clues.map(k => [k.from, k.kind, k.tag || k.clears]) });
  if (!W.fits(c, c.culprit)) bad('a clue that does not fit the culprit', c.clues);
  const wantFrom = ['scene'].concat(c.suspects.filter(id => id !== 'robodad'), c.suspects.includes('robodad') ? ['robodad'] : []);
  if (JSON.stringify(c.clues.map(k => k.from)) !== JSON.stringify(wantFrom)) bad('clues not one per source, in order', [c.clues.map(k => k.from), wantFrom]);
  c.clues.forEach(k => {
    out.kinds[k.kind] = (out.kinds[k.kind] || 0) + 1;
    lines.add(k.text);
    if (!k.icon || !k.short || !k.text) bad('a clue without its picture or words', k);
    if (k.kind === 'alibi' && (k.clears === c.culprit || k.clears === k.from)) bad('an alibi for the culprit or for oneself', k);
    if (k.from === 'scene' && k.kind === 'alibi') bad('an alibi found at the scene', k);
    if (k.from === c.culprit && k.kind !== 'alibi' && fits(k).length < 2) bad("the culprit's own clue gives it away", k);
    const many = fits(k).length;
    if (k.from === 'scene' && many < 2 && !opts.loose) bad('the scene alone gives the answer away', { level: c.level, k });
    if (c.level >= 6 && many < 2 && !opts.loose) bad('a clue gives the answer away on its own above level 5', { level: c.level, k });
  });
  const tier = W.tierOf(c.level), nots = c.clues.filter(k => k.kind === 'not').length, alibis = c.clues.filter(k => k.kind === 'alibi').length;
  if (tier === 1 && nots) bad('a "not" clue for a pre-reader', c.clues);
  if (tier === 3 && !nots && !opts.loose) bad('no "not" clue at level 9 and up', { level: c.level, clues: c.clues.map(k => k.kind) });
  if (alibis > 2 && !opts.loose) bad('more than two alibis', c.clues.map(k => k.kind));
  out.tiers[tier] = out.tiers[tier] || { cases: 0, nots: 0, alibis: 0 };
  out.tiers[tier].cases += 1; out.tiers[tier].nots += nots; out.tiers[tier].alibis += alibis;
  c.suspects.filter(id => id !== c.culprit).forEach(id => {
    if (!c.why || !c.why[id]) bad('an innocent suspect without its why', id);
    else lines.add(c.why[id]);
    if (!W.ruledOut(c, id)) bad('an innocent suspect nothing rules out', id);
  });
  if (!c.confess) bad('no confession', c.culprit); else lines.add(c.confess);
  const size = JSON.stringify(c).length;
  if (size > 4096) bad('a case over 4 KB', size);
  if (!opts.loose && c.level >= 6) {                                   // suspense: the first two clues leave two or more
    const both = c.suspects.filter(id => W._clueFits(c.clues[0], id, c.traits) && W._clueFits(c.clues[1], id, c.traits));
    if (both.length < 2) bad('the first two clues already give it away above level 5', c.clues.slice(0, 2));
  }
}

// Chapter One's four, every culprit, every level, many seeds
for (let level = 3; level <= 14; level++) {
  CH1.forEach(culprit => {
    for (let seed = 1; seed <= 50; seed++) {
      const c = W.make({ suspects: CH1, level, culprit, rng: seeded(seed * 131 + level * 7 + culprit.length) });
      look(c, {});
      if (seed === 1 && (level === 4 || level === 7 || level === 11)) out.examples[level + ':' + culprit] = c;
    }
  });
}
// the culprit changes from case to case when it is not chosen
for (let seed = 1; seed <= 400; seed++) {
  const c = W.make({ level: 3 + (seed % 12), rng: seeded(seed * 17 + 3) });
  out.culprits[c.culprit] = (out.culprits[c.culprit] || 0) + 1;
  look(c, {});
}
// any three to five of all the suspects, for later chapters: still exactly one answer (the rules may loosen)
const ALL = Object.keys(W.TRAITS);
for (let seed = 1; seed <= 400; seed++) {
  const r = seeded(seed * 29 + 11);
  const n = 3 + Math.floor(r() * 3), pool = ALL.slice(), mine = [];
  while (mine.length < n) mine.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  const c = W.make({ suspects: mine, level: 3 + Math.floor(r() * 12), rng: r });
  out.mixed += 1;
  look(c, { loose: true });
}
// a case that is not whole is not taken as one
const broken = JSON.parse(JSON.stringify(W.make({ suspects: CH1, level: 7, culprit: 'nessie', rng: seeded(5) })));
broken.clues = broken.clues.slice(0, 1);
out.brokenValid = !!W.valid(broken);
out.wholeValid = !!W.valid(W.make({ suspects: CH1, level: 7, culprit: 'nessie', rng: seeded(5) }));
// every friend's name, and RoboDad's drawing on a pretend canvas
out.names = ALL.map(id => [id, W.nameOf(id), W.titleOf(id)]);
out.friendIds = F.ids();
function pretend(tally) {
  const grad = { addColorStop() {} };
  const numbers = (name, args) => args.forEach(a => { if (typeof a === 'number' && !Number.isFinite(a)) tally.bad.push([name].concat(args)); });
  const fixed = {
    createLinearGradient: (...a) => { numbers('createLinearGradient', a); return grad; },
    save: () => { tally.depth += 1; }, restore: () => { tally.depth -= 1; if (tally.depth < 0) tally.under = true; },
    ellipse: (...a) => { tally.calls += 1; numbers('ellipse', a); if (!(a[2] >= 0 && a[3] >= 0)) tally.bad.push(['a negative radius'].concat(a)); },
    arc: (...a) => { tally.calls += 1; numbers('arc', a); if (!(a[2] >= 0)) tally.bad.push(['a negative radius'].concat(a)); },
  };
  return new Proxy({}, {
    get(kept, key) { if (key in fixed) return fixed[key]; if (key in kept) return kept[key]; return (...a) => { tally.calls += 1; numbers(String(key), a); }; },
    set(kept, key, value) { kept[key] = value; return true; },
  });
}
out.robo = [];
[0, 0.1, 0.5, 1.37, 3.7, 3.75, 9.9, 60.2].forEach(t => {
  const tally = { calls: 0, depth: 0, bad: [], under: false };
  const box = W.drawRobo(pretend(tally), 100, 200, 150, t);
  out.robo.push({ t, calls: tally.calls, depth: tally.depth, under: tally.under, bad: tally.bad.length, box });
});

// ---- the lessons, at every level ----
for (let level = 3; level <= 14; level++) {
  const L = out.lessons[level] = { read: {}, count: {}, science: [] };
  Object.keys(Q.ROUTES).forEach(place => { L.read[place] = Q.signs(level, seeded(level * 3 + place.length), place); });
  Object.keys(Q.THINGS).forEach(things => { L.count[things] = Q.counts(level, seeded(level * 5 + things.length), things, 'Nessie'); });
  for (let seed = 1; seed <= 12; seed++) L.science.push(Q.sciences(level, seeded(seed * 41 + level), 'light'));
}
out.light = Q.LIGHT;
out.borrowed = Q._borrowed('light').length;
out.lines = [...lines];
process.stdout.write(JSON.stringify(out));
