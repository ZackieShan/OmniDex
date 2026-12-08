// Runs static/js/whodunit.js and static/js/questlessons.js outside a browser (with cryptidfriends.js and
// quizgames.js, whose words and sums they borrow) and prints, as JSON, what the tests look at: every case
// made for many seeds at every level (Chapter 1's muffins and Chapter 2's Glow Battery), checked here for
// exactly one answer and the level's rules, every line that can be said, examples, digests of Chapter 1 as it
// is made, the drawings on pretend canvases, and the lessons' questions at every level. Used by
// tests/test_questclues.py.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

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

const out = { errors: [], cases: 0, culprits: {}, kinds: { evidence: 0, not: 0, alibi: 0 }, lines: [], examples: {}, sources: [], lessons: {}, tiers: {}, borrowed: 0, mixed: 0,
  battery: { cases: 0, culprits: {}, kinds: { evidence: 0, not: 0, alibi: 0 }, tiers: {}, examples: {}, tags: {} } };
const bad = (what, detail) => { if (out.errors.length < 60) out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail).slice(0, 600))); };
const lines = new Set();
const CH1 = ['bigfoot', 'nessie', 'mothman', 'robodad'];
const CH2 = ['greys', 'nordics', 'raccoon', 'robodad'], CH2_FROM = ['scene', 'littlemen', 'greys', 'nordics', 'robodad'];

function look(c, opts) {
  const stats = opts.stats || out;
  stats.cases += 1;
  const fits = k => c.suspects.filter(id => W._clueFits(k, id, c.traits));
  const answer = W.solve(c);
  if (answer !== c.culprit) bad('a case without exactly one answer', { level: c.level, culprit: c.culprit, answer, clues: c.clues.map(k => [k.from, k.kind, k.tag || k.clears]) });
  if (!W.fits(c, c.culprit)) bad('a clue that does not fit the culprit', c.clues);
  const wantFrom = opts.from || ['scene'].concat(c.suspects.filter(id => id !== 'robodad'), c.suspects.includes('robodad') ? ['robodad'] : []);
  if (JSON.stringify(c.clues.map(k => k.from)) !== JSON.stringify(wantFrom)) bad('clues not one per source, in order', [c.clues.map(k => k.from), wantFrom]);
  if (opts.crime && c.crime !== opts.crime) bad('a case of the wrong crime', [c.crime, opts.crime]);
  c.clues.forEach(k => {
    stats.kinds[k.kind] = (stats.kinds[k.kind] || 0) + 1;
    if (stats.tags && k.tag) stats.tags[k.kind + ':' + k.tag] = (stats.tags[k.kind + ':' + k.tag] || 0) + 1;
    lines.add(k.text);
    if (!k.icon || !k.short || !k.text) bad('a clue without its picture or words', k);
    if (k.kind === 'alibi' && (k.clears === c.culprit || k.clears === k.from)) bad('an alibi for the culprit or for oneself', k);
    if (k.from === 'scene' && k.kind === 'alibi') bad('an alibi found at the scene', k);
    if (k.from === c.culprit && k.kind !== 'alibi' && fits(k).length < 2) bad("the culprit's own clue gives it away", k);
    const many = fits(k).length;
    if (k.from === 'scene' && many < 2 && !opts.loose) bad('the scene alone gives the answer away', { level: c.level, k });
    if (c.level >= 6 && many < 2 && !opts.loose) bad('a clue gives the answer away on its own above level 5', { level: c.level, k });
    // each crime keeps to its own place: no muffins at the crash site, no Glow Battery in the treehouse
    if (c.crime === 'battery' && /muffin|treehouse/i.test(k.text + k.short)) bad('a muffin clue in the Glow Battery case', k);
    if (c.crime === 'muffins' && /glow battery|the crash/i.test(k.text + k.short)) bad('a Glow Battery clue in the muffin case', k);
  });
  const tier = W.tierOf(c.level), nots = c.clues.filter(k => k.kind === 'not').length, alibis = c.clues.filter(k => k.kind === 'alibi').length;
  if (tier === 1 && nots) bad('a "not" clue for a pre-reader', c.clues);
  if (tier === 3 && !nots && !opts.loose) bad('no "not" clue at level 9 and up', { level: c.level, clues: c.clues.map(k => k.kind) });
  if (alibis > 2 && !opts.loose) bad('more than two alibis', c.clues.map(k => k.kind));
  stats.tiers[tier] = stats.tiers[tier] || { cases: 0, nots: 0, alibis: 0 };
  stats.tiers[tier].cases += 1; stats.tiers[tier].nots += nots; stats.tiers[tier].alibis += alibis;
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
      look(c, { crime: 'muffins' });
      if (seed === 1 && (level === 4 || level === 7 || level === 11)) out.examples[level + ':' + culprit] = c;
    }
  });
}
// the culprit changes from case to case when it is not chosen
for (let seed = 1; seed <= 400; seed++) {
  const c = W.make({ level: 3 + (seed % 12), rng: seeded(seed * 17 + 3) });
  out.culprits[c.culprit] = (out.culprits[c.culprit] || 0) + 1;
  look(c, { crime: 'muffins' });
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

// ---- Chapter 2: who took the Glow Battery? every culprit, every level, many seeds, under the strict rules ----
for (let level = 3; level <= 14; level++) {
  CH2.forEach(culprit => {
    for (let seed = 1; seed <= 50; seed++) {
      const c = W.make({ crime: 'battery', suspects: CH2, sources: CH2_FROM, level, culprit, rng: seeded(seed * 137 + level * 11 + culprit.length) });
      look(c, { crime: 'battery', from: CH2_FROM, stats: out.battery });
      if (seed === 1 && (level === 4 || level === 7 || level === 11)) out.battery.examples[level + ':' + culprit] = c;
    }
  });
}
// asked for with no more than the crime: the same four and the same five who tell, and the culprit changes
for (let seed = 1; seed <= 400; seed++) {
  const c = W.make({ crime: 'battery', level: 3 + (seed % 12), rng: seeded(seed * 23 + 5) });
  out.battery.culprits[c.culprit] = (out.battery.culprits[c.culprit] || 0) + 1;
  look(c, { crime: 'battery', from: CH2_FROM, stats: out.battery });
}
// a crime it does not know is Chapter 1's, and a source nobody knows is left out
out.unknownCrime = W.make({ crime: 'toString', level: 7, rng: seeded(3) }).crime;
out.oddSources = W.make({ crime: 'battery', sources: ['littlemen', 'nobody', 'greys', 'greys', 'nordics', 'robodad'], level: 7, rng: seeded(4) }).clues.map(k => k.from);
// the board's own lines for each crime, and the confessions as they are said
Object.values(W.CRIMES).forEach(crime => {
  Object.values(crime.says).forEach(line => lines.add(line));
  Object.values(crime.said).forEach(pair => pair.forEach(line => lines.add(line)));
});
out.crimes = Object.fromEntries(Object.entries(W.CRIMES).map(([id, crime]) => [id, { title: crime.title, stamp: crime.stamp, suspects: crime.suspects, sources: crime.sources,
  said: Object.keys(crime.said), alibis: Object.keys(crime.alibi), shorts: Object.values(crime.tags).flatMap(t => [t.short].concat(t.not ? [t.not.short] : [])).concat(Object.values(crime.alibi).map(a => a.short)),
  files: Object.values(crime.tags).map(t => t.file), tags: Object.keys(crime.tags), traits: crime.traits }]));

// a case that is not whole is not taken as one
const broken = JSON.parse(JSON.stringify(W.make({ suspects: CH1, level: 7, culprit: 'nessie', rng: seeded(5) })));
broken.clues = broken.clues.slice(0, 1);
out.brokenValid = !!W.valid(broken);
out.wholeValid = !!W.valid(W.make({ suspects: CH1, level: 7, culprit: 'nessie', rng: seeded(5) }));
const brokenBattery = JSON.parse(JSON.stringify(W.make({ crime: 'battery', level: 7, culprit: 'greys', rng: seeded(6) })));
brokenBattery.clues = brokenBattery.clues.slice(0, 1);
out.brokenBatteryValid = !!W.valid(brokenBattery);

// ---- Chapter 1 as it is made, to the letter: a digest of every muffin case and every lesson it had ----
// (Number Flight's sums use Math.random, held to a seed here)
function digestOf(fn) { const h = crypto.createHash('sha256'); fn(x => h.update(JSON.stringify(x))); return h.digest('hex'); }
out.muffinDigest = digestOf(add => {
  for (let level = 3; level <= 14; level++) CH1.forEach(culprit => { for (let seed = 1; seed <= 50; seed++) add(W.make({ suspects: CH1, level, culprit, rng: seeded(seed * 131 + level * 7 + culprit.length) })); });
  for (let seed = 1; seed <= 400; seed++) add(W.make({ level: 3 + (seed % 12), rng: seeded(seed * 17 + 3) }));
});
const OLD_PLACES = ['forest', 'lake', 'fair', 'treehouse', 'mountain', 'castle', 'beach', 'farm'];
const OLD_THINGS = ['bubbles', 'fish', 'ducks', 'stars', 'acorns', 'lanterns', 'footprints'];
out.lessonDigest = digestOf(add => {
  const keep = Math.random;
  try {
    for (let level = 3; level <= 14; level++) {
      // (as said: a caption hides the word, the voice says it as before)
      OLD_PLACES.forEach(place => add(JSON.parse(Q.spoken(JSON.stringify(Q.signs(level, seeded(level * 3 + place.length), place))))));
      OLD_THINGS.forEach(things => ['Nessie', 'Bigfoot', 'the Moon Rabbit', ''].forEach(friend => { Math.random = seeded(level * 13 + things.length); add(Q.counts(level, seeded(level * 5 + things.length), things, friend)); }));
      for (let seed = 1; seed <= 12; seed++) add(Q.sciences(level, seeded(seed * 41 + level), 'light'));
    }
  } finally { Math.random = keep; }
});

// what a caption shows of every signpost question: never the word, nor the letter, asked for
out.captions = [];
for (let level = 3; level <= 14; level++) {
  Object.keys(Q.ROUTES).forEach(place => {
    for (let seed = 1; seed <= 4; seed++) Q.signs(level, seeded(seed * 97 + level * 11 + place.length), place).forEach(r => {
      if (r.tier <= 3) out.captions.push({ tier: r.tier, word: r.word, said: Q.spoken(r.say), shown: Q.shown(r.say), ask: r.ask });
    });
  });
}

// a chapter's own crime, and a suspect the crime has no traits for: read from the cast
const fakeCast = { testbeast: { id: 'testbeast', name: 'The Test Beast', short: 'the Test Beast', size: 1.4, habitats: ['forest', 'lake'], moves: 'walk', traits: ['fly', 'strong', 'swim'] },
  testherd: { id: 'testherd', name: 'The Test Herd', short: 'the Test Herd', size: 0.5, habitats: ['moon'], moves: 'hop', traits: ['tiny', 'paws'], plural: true } };
const realById = F.byId;
F.byId = id => fakeCast[id] || realById(id);
try {
  W.addCrime({ id: 'testmap', title: 'Who took the map?', stamp: '🗺️', sorry: "{S} {is} sorry. 'I only wanted to look at it!'" });
  out.addedCrime = { known: !!W.CRIMES.testmap, title: W.crimeOf('testmap').title, borrowed: W.crimeOf('testmap').tags === W.CRIMES.muffins.tags };
  out.derived = { beast: W.traitsFor(W.CRIMES.muffins, 'testbeast'), herd: W.traitsFor(W.CRIMES.muffins, 'testherd'), nobody: W.traitsFor(W.CRIMES.muffins, 'nobodyatall'),
    battery: W.traitsFor(W.CRIMES.battery, 'testbeast'), many: [W.isMany('testherd'), W.isMany('testbeast'), W.isMany('greys')] };
  const made = [];
  for (let seed = 1; seed <= 60; seed++) {
    const c = W.make({ crime: 'testmap', suspects: ['bigfoot', 'testbeast', 'testherd', 'robodad'], level: 3 + (seed % 12), rng: seeded(seed * 7 + 1) });
    made.push({ valid: !!W.valid(c), crime: c.crime, suspects: c.suspects, culprit: c.culprit, confess: c.confess, names: c.suspects.map(id => W.nameOf(id)) });
  }
  out.testCases = made;
  try { W.addCrime({ title: 'no id' }); out.noId = 'taken'; } catch (e) { out.noId = 'refused'; }
} finally { F.byId = realById; }

// every friend's name, and the drawings on a pretend canvas
out.names = [...new Set(ALL.concat(F.ids()))].map(id => [id, W.nameOf(id), W.titleOf(id)]);      // the board's own suspects, and every one of the cast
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
const drawn = draw => [0, 0.1, 0.5, 1.37, 3.7, 3.75, 4.32, 9.9, 60.2].map(t => {
  const tally = { calls: 0, depth: 0, bad: [], under: false };
  const box = draw(pretend(tally), t);
  return { t, calls: tally.calls, depth: tally.depth, under: tally.under, bad: tally.bad.length, box };
});
out.robo = drawn((c, t) => W.drawRobo(c, 100, 200, 150, t));
out.raccoon = drawn((c, t) => W.drawRaccoon(c, 100, 200, 150, t));
out.nordic = drawn((c, t) => W._drawNordic(c, 100, 200, 150, t));
// each card drawn whole: RoboDad's, the raccoon's, the Nordics' own (where the friends have no picture of them)
out.cards = ['robodad', 'raccoon', 'nordics', 'nobody'].map(id => {
  const tally = { calls: 0, depth: 0, bad: [], under: false };
  const keep = globalThis.CryptidFriends;
  if (id === 'nordics' && keep && keep.byId) globalThis.CryptidFriends = Object.assign({}, keep, { byId: x => (x === 'nordics' ? null : keep.byId(x)) });
  try { W.portrait({ width: 240, height: 240, getContext: () => pretend(tally) }, id, 1.3); } finally { globalThis.CryptidFriends = keep; }
  return { id, calls: tally.calls, depth: tally.depth, under: tally.under, bad: tally.bad.length };
});

// ---- the lessons, at every level ----
const TOPICS = ['stars', 'planets', 'rockets', 'space'];
for (let level = 3; level <= 14; level++) {
  const L = out.lessons[level] = { read: {}, count: {}, science: [], counted: {}, topics: {} };
  Object.keys(Q.ROUTES).forEach(place => { L.read[place] = Q.signs(level, seeded(level * 3 + place.length), place); });
  Object.keys(Q.THINGS).forEach(things => { L.count[things] = Q.counts(level, seeded(level * 5 + things.length), things, 'Nessie'); });
  // Chapter 2's things with the friends they may be counted with, and with none
  [['craters', 'the Little Green Men'], ['craters', 'the Nordics'], ['craters', ''], ['aliens', 'the Little Green Men'], ['aliens', ''], ['craters', 'Nessie']].forEach(([things, friend]) => {
    L.counted[things + ':' + (friend || 'nobody')] = Q.counts(level, seeded(level * 7 + things.length + friend.length), things, friend);
  });
  for (let seed = 1; seed <= 12; seed++) L.science.push(Q.sciences(level, seeded(seed * 41 + level), 'light'));
  TOPICS.forEach(topic => { L.topics[topic] = []; for (let seed = 1; seed <= 12; seed++) L.topics[topic].push(Q.sciences(level, seeded(seed * 43 + level + topic.length), topic)); });
}
out.light = Q.LIGHT;
out.banks = { stars: Q.STARS, planets: Q.PLANETS, rockets: Q.ROCKETS };
out.borrowed = Q._borrowed('light').length;
out.borrowedBy = Object.fromEntries(TOPICS.map(topic => [topic, Q._borrowed(topic).map(q => q[1])]));
out.lines = [...lines];
process.stdout.write(JSON.stringify(out));
