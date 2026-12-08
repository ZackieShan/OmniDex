// Runs static/js/questbook.js and static/js/quest.js outside a browser and prints, as JSON, what the
// tests look at: an agent made plain, where an agent goes next, the stars a challenge is worth, names,
// levels, the dice, every line the professor says, the friends' reactions, the hats drawn on a
// pretend canvas, and the map's paths. Used by tests/test_quest.py.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
let registered = null;
globalThis.QuizDex = { register: game => { registered = game; }, level: () => 8 };
globalThis.Cryptid = { fitDrawing: d => d };               // (the game fits a drawing as Cryptid Corner does; here it is taken as it is)
const load = file => vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', file), 'utf8'), { filename: file });
load('questbook.js');
load('questch1.js');
load('questch2.js');
load('quest.js');
const B = globalThis.QuestBook, Q = globalThis.Quest;
const out = { errors: [] };
const bad = (what, detail) => out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));
let seed = 7;
const rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

out.registered = registered ? { id: registered.id, title: registered.title, subject: registered.subject, min: registered.min, max: registered.max, steps: registered.steps, tasks: registered.tasks } : null;

// ---- an agent made plain ----
const C1 = B.CHAPTERS[1];
out.fresh = {
  nothing: Q.fresh(null),
  rubbish: Q.fresh({ hero: 'me', xp: 'lots', items: [1, 'glass', 'glass', 'Bad Id', 'torch'], done: { 'c1-forest-read': 1, 'NOPE': 1, 'c1-lake-count': 0 },
    paid: { 'c1-forest-read': '2026-12-07', 'c1-x': 'yesterday' }, part: 'forest' }),
  kept: Q.fresh({ hero: { name: 'Agent Pip', drawing: { start: [], lines: [] }, hat: 'pith', made: 5 }, xp: 80, items: ['glass'], hats: ['pith'], friends: ['bigfoot'],
    part: 'lake', here: 'forest', done: { 'c1-prologue': true, 'c1-forest-meet': true }, clues: ['k1', 'k2'], case: { clues: [{ id: 'k1' }] }, solved: 1, t: 9 }),
};

// ---- where an agent goes next ----
const agent = done => Object.assign(Q.newSave(), { hero: { name: 'Agent Pip' }, part: 'forest', done });
out.next = {
  none: Q.nextStop(Q.newSave(), C1),
  first: Q.nextStop(agent({}), C1),
  second: Q.nextStop(agent({ 'c1-forest-meet': true }), C1),
  third: Q.nextStop(agent({ 'c1-forest-meet': true, 'c1-lake-meet': true }), C1),
  home: Q.nextStop(agent({ 'c1-forest-meet': true, 'c1-lake-meet': true, 'c1-fair-meet': true }), C1),
  closed: Q.nextStop(Object.assign(agent({}), { part: 'done' }), C1),
};

// ---- stars ----
const paidToday = Object.assign(Q.newSave(), { paid: { 'c1-forest-read': '2026-12-07' } });
out.stars = {
  well: Q.starsFor(Q.newSave(), 'c1-forest-read', { done: true, first: true, score: 100 }, '2026-12-07'),
  helped: Q.starsFor(Q.newSave(), 'c1-forest-read', { done: true, first: false, score: 40 }, '2026-12-07'),
  goodScore: Q.starsFor(Q.newSave(), 'c1-forest-read', { done: true, first: false, score: 70 }, '2026-12-07'),
  again: Q.starsFor(paidToday, 'c1-forest-read', { done: true, first: true, score: 100 }, '2026-12-07'),
  nextDay: Q.starsFor(paidToday, 'c1-forest-read', { done: true, first: true, score: 100 }, '2026-12-08'),
  left: Q.starsFor(Q.newSave(), 'c1-forest-read', { done: false }, '2026-12-07'),
};

// ---- names ----
out.names = [];
for (let i = 0; i < 300; i++) out.names.push(B.nameIdeas(rng));

// ---- levels ----
out.levels = [];
for (let xp = 0; xp <= 3000; xp += 5) out.levels.push([xp, B.levelAt(xp), B.xpFor(B.levelAt(xp)), B.xpFor(B.levelAt(xp) + 1)]);

// ---- the dice: a band for every roll, and the happenings in each ----
out.bands = Array.from({ length: 20 }, (_, i) => B.bandFor(i + 1));
out.happen = B.HAPPEN;
out.happening = (() => { const seen = []; for (let i = 0; i < 8; i++) seen.push(B.happening('block', seen, rng).id); return seen; })();

// ---- every line the professor says, with its blanks filled ----
const facts = { name: 'Agent Pip Wobbleton', friend: 'Bigfoot', n: 12, hat: "Detective's cap", player: 'Kid 1' };
const fillIn = text => String(text).replace(/\{(\w+)\}/g, (m, k) => (k in facts ? String(facts[k]) : m));
out.lines = [];
const said = (where, text) => { if (typeof text === 'string') out.lines.push([where, fillIn(text)]); };
Object.keys(B.SAYS).forEach(k => {
  const v = B.SAYS[k];
  if (Array.isArray(v)) v.forEach(t => said('SAYS.' + k, t));
  else if (typeof v === 'string') said('SAYS.' + k, v);
  else Object.keys(v).forEach(s => said('SAYS.' + k + '.' + s, v[s]));
});
Object.keys(B.HATS).forEach(h => said('HATS.' + h, B.HATS[h].say));
Object.keys(B.ITEMS).forEach(i => said('ITEMS.' + i, B.ITEMS[i].say));
Object.keys(B.HAPPEN).forEach(band => B.HAPPEN[band].forEach(e => {
  said('HAPPEN.' + e.id, e.say);
  if (e.took) said('HAPPEN.' + e.id + '.took', e.took.replace('{thing}', 'shiny acorn'));
  if (e.saved) said('HAPPEN.' + e.id + '.saved', e.saved);
  (e.ways || []).forEach((w, i) => said('HAPPEN.' + e.id + '.way' + i, w.say));
  if (e.other) said('HAPPEN.' + e.id + '.other', e.other.say);
}));
Object.values(B.CHAPTERS).forEach(CH => Object.keys(CH.happen || {}).forEach(band => CH.happen[band].forEach(e => {     // a chapter's own road
  said(CH.id + '.HAPPEN.' + e.id, e.say);
  if (e.took) said(CH.id + '.HAPPEN.' + e.id + '.took', e.took.replace('{thing}', 'shiny acorn'));
  (e.ways || []).forEach((w, i) => said(CH.id + '.HAPPEN.' + e.id + '.way' + i, w.say));
  if (e.other) said(CH.id + '.HAPPEN.' + e.id + '.other', e.other.say);
})));
said('LOST_WHERE', B.LOST_WHERE); said('LOST_NONE', B.LOST_NONE);
Object.keys(B.SIDE).forEach(k => Object.keys(B.SIDE[k]).filter(f => typeof B.SIDE[k][f] === 'string' && f !== 'reward').forEach(f => said('SIDE.' + k + '.' + f, B.SIDE[k][f].replace('{suspect}', 'Mothman').replace('{thing}', 'shiny acorn'))));
Object.keys(B.USED).forEach(k => said('USED.' + k, B.USED[k]));
Object.keys(B.LOSE).forEach(k => ['took', 'where', 'nothing'].forEach(f => said('LOSE.' + k + '.' + f, B.LOSE[k][f].replace('{thing}', 'shiny acorn'))));
const P = C1.prologue;
Object.values(B.CHAPTERS).forEach(CH => {                     // every chapter's lines (Chapter 1's under their old names)
  const pre = CH.n === 1 ? '' : CH.id + '.', PR = CH.prologue;
  [PR.first, PR.again, PR.look, PR.off].concat(PR.brief).forEach(t => said(pre + 'prologue', t));
  Object.keys(CH.quests).forEach(stop => {
    const q = CH.quests[stop];
    said(pre + stop + '.arrive', q.arrive);
    said(pre + stop + '.arriveLater', q.arriveLater);
    q.steps.forEach(s => { said(pre + stop + '.' + s.id, s.before); said(pre + stop + '.' + s.id, s.after); });
    ['peek', 'again', 'tell', 'token', 'bye'].forEach(k => said(pre + stop + '.meet.' + k, q.meet[k]));
    Object.keys(q.meet.deeds).forEach(d => said(pre + stop + '.deed.' + d, q.meet.deeds[d][0]));       // (the friend's own reply is said in the screen's voice)
  });
  said(pre + 'robodad', CH.robodad.prof);
  Object.keys(CH.finale).forEach(k => said(pre + 'finale.' + k, CH.finale[k]));
  said(pre + 'mapFirst', CH.mapFirst);
  Object.keys(CH.mapNext || {}).forEach(k => said(pre + 'mapNext.' + k, CH.mapNext[k]));
});

// ---- meeting the friends ----
out.meet = Object.keys(C1.quests).map(stop => {
  const m = C1.quests[stop].meet;
  return { stop, friend: C1.stops[stop].friend, favourite: m.favourite, deeds: Object.keys(m.deeds), pairs: Object.values(m.deeds).every(p => Array.isArray(p) && p.length === 2 && p.every(x => typeof x === 'string' && x.length > 3)) };
});
out.deeds = Object.keys(B.DEEDS);
out.deedWords = Object.keys(B.DEEDS).map(k => [k, B.DEEDS[k].words]);

// ---- hats on a pretend canvas ----
function pretend(tally) {
  const grad = { addColorStop() {} };
  const numbers = (name, args) => args.forEach(a => { if (typeof a === 'number' && !Number.isFinite(a)) tally.bad.push([name].concat(args)); });
  const fixed = {
    createLinearGradient: () => grad, createRadialGradient: () => grad, measureText: s => ({ width: String(s).length * 6 }),
    save: () => { tally.depth += 1; }, restore: () => { tally.depth -= 1; if (tally.depth < 0) tally.under = true; },
    ellipse: (...a) => { tally.calls += 1; numbers('ellipse', a); if (!(a[2] >= 0 && a[3] >= 0)) tally.bad.push(['a negative radius'].concat(a)); },
    arc: (...a) => { tally.calls += 1; numbers('arc', a); if (!(a[2] >= 0)) tally.bad.push(['a negative radius'].concat(a)); },
  };
  return new Proxy({}, {
    get(kept, key) { if (key in fixed) return fixed[key]; if (key in kept) return kept[key]; return (...a) => { tally.calls += 1; numbers(String(key), a); }; },
    set(kept, key, value) { kept[key] = value; return true; },
  });
}
out.hats = Object.keys(B.HATS).map(h => {
  const tally = { calls: 0, depth: 0, bad: [], under: false };
  [0, 0.37, 2.5].forEach(t => { try { B.drawHat(pretend(tally), h, t); } catch (e) { tally.bad.push(String(e)); } });
  return { hat: h, calls: tally.calls, depth: tally.depth, bad: tally.bad, under: tally.under };
});
out.hatLists = { useful: Object.fromEntries(Object.keys(B.ITEMS).map(i => [i, B.ITEMS[i].use || ''])), starter: B.STARTER_HATS, level: B.LEVEL_HATS, end: C1.end.hat, items: Object.keys(B.ITEMS), starterItems: B.STARTER_ITEMS, tokens: Object.keys(C1.stops).map(s => C1.stops[s].token).filter(Boolean), endItem: C1.end.item };

// ---- the challenges and the map ----
out.challenges = B.challengesOf(C1).map(c => ({ key: c.key, mini: c.mini, subject: c.subject, stop: c.stop }));
out.stops = Object.keys(C1.stops);
out.order = C1.order;
out.home = C1.home;
const legs = [[C1.home, C1.order[0]]].concat(C1.order.slice(1).map((s, i) => [C1.order[i], s]), [[C1.order[C1.order.length - 1], C1.home]]);
out.routes = legs.map(([a, b]) => [a, b, !!Q.routeOf(a, b), !!Q.routeOf(b, a)]);
out.robodadLeg = C1.robodad.leg;
out.suspects = C1.suspects;

// ---- a deck never says the same line twice running ----
const deck = Q.deckOf({ a: ['one', 'two', 'three'], b: ['only'], c: 'plain {name}' }, rng);
out.deck = { a: Array.from({ length: 60 }, () => deck('a')), b: [deck('b'), deck('b')], c: deck('c', { name: 'Pip' }) };

// ---- an agent's picture: where the hat goes ----
const drawing = { start: [], lines: [{ color: '#fff', width: 3, pts: [[40, 30], [60, 30], [60, 70], [40, 70]] }], eyes: [[45, 40], [55, 40]], parts: [{ kind: 'leg', at: [45, 70] }] };
out.art = Q.heroArt(drawing);
out.artEmpty = Q.heroArt(null);

// ---- the cast's voices, from what a screen has ----
const android = [{ name: 'en-us-x-iol-local', lang: 'en-US' }, { name: 'en-us-x-sfg-local', lang: 'en-US' }, { name: 'en-gb-x-gba-local', lang: 'en-GB' },
  { name: 'en-gb-x-rjs-local', lang: 'en-GB' }, { name: 'de-de-x-nfh-local', lang: 'de-DE' }];
const desk = [{ name: 'Google US English', lang: 'en-US' }, { name: 'Google UK English Female', lang: 'en-GB' }, { name: 'Google UK English Male', lang: 'en-GB' }];
const plain = [{ name: 'English United States', lang: 'en-US' }, { name: 'English United Kingdom', lang: 'en-GB' }];
out.cast = {
  android: Q.castVoices(android, ''), desk: Q.castVoices(desk, ''), plain: Q.castVoices(plain, ''),
  chosen: Q.castVoices(plain, 'English United States'), gone: Q.castVoices(plain, 'A Voice No Longer Here'),
  none: Q.castVoices([{ name: 'Deutsch', lang: 'de-DE' }], ''), nothing: Q.castVoices(null, ''),
};
out.voices = B.VOICES;

// ---- the slower ladder, and an agent kept on the first one ----
out.ladder = { first: [0, 30, 75, 80, 150, 249, 250, 400].map(x => [x, B.xpFromFirst(x), B.levelAt(B.xpFromFirst(x))]),
  migrated: Q.fresh({ v: 1, hero: { name: 'Agent Pip' }, xp: 80 }), kept: Q.fresh({ v: 2, hero: { name: 'Agent Pip' }, xp: 80 }),
  lost: Q.fresh({ hero: { name: 'Agent Pip' }, lost: [{ kind: 'item', id: 'acorn' }, { kind: 'hat', id: 'wizard' }, { kind: 'shoe', id: 'x' }, { kind: 'item', id: 'BAD' }], riddles: ['sun', 'dog'] }) };

// ---- riddles and the raccoon ----
out.riddles = B.RIDDLES;
out.riddleFor = [3, 5, 7, 9, 12, 14].map(level => { const got = new Set(); for (let i = 0; i < 200; i++) got.add(B.riddleFor(level, [], rng).id); return [level, [...got]]; });
out.riddleFresh = (() => { const seen = []; for (let i = 0; i < 6; i++) seen.push(B.riddleFor(5, seen, rng).id); return seen; })();
out.raccoon = B.RACCOON;
out.chapterRiddles = C1.riddles;
out.side = B.SIDE; out.used = B.USED; out.lose = B.LOSE;
out.ducklings = [3, 5, 6, 8, 9, 14].map(level => { const all = []; for (let i = 0; i < 300; i++) all.push(B.ducklings(level, rng)); return [level, all]; });

// ---- every chapter: its stops, paths, friends, gifts, hat and challenges ----
let FR = null;
try { load('cryptidfriends.js'); FR = globalThis.CryptidFriends; } catch (e) { bad('the friends file', String(e)); }
out.chapters = Object.values(B.CHAPTERS).map(CH => {
  const legs2 = [[CH.home, CH.order[0]]].concat(CH.order.slice(1).map((s, i) => [CH.order[i], s]), [[CH.order[CH.order.length - 1], CH.home]]);
  return {
    id: CH.id, n: CH.n, title: CH.title, icon: CH.icon || '', order: CH.order, home: CH.home, stops: Object.keys(CH.stops),
    routes: legs2.map(([a, b]) => [a, b, !!Q.routeOf(a, b, CH.routes), !!Q.routeOf(b, a, CH.routes)]),
    friends: CH.order.map(s => CH.stops[s].friend), known: CH.order.map(s => !!(FR && FR.byId(CH.stops[s].friend))),
    tokens: CH.order.map(s => CH.stops[s].token), endHat: CH.end.hat, endItem: CH.end.item,
    suspects: CH.suspects, sources: CH.sources || null, crime: CH.crime || null, party: CH.party || null,
    challenges: B.challengesOf(CH).map(c => ({ key: c.key, mini: c.mini, subject: c.subject, stop: c.stop, data: c.data || null })),
    robodadLeg: CH.robodad.leg, riddleLegs: CH.riddles.legs, favourites: CH.order.map(s => CH.quests[s].meet.favourite),
    deeds: CH.order.map(s => Object.keys(CH.quests[s].meet.deeds)), tune: CH.tune || 'whistle',
  };
});
out.plural = B.PLURAL;
out.chapterHappen = Object.values(B.CHAPTERS).map(CH => [CH.id, CH.happen || {}]);
out.chapterPicks = (() => { const seen = new Set(); for (let i = 0; i < 400; i++) seen.add(B.happening('block', [], rng, (B.CHAPTERS[2].happen || {}).block).id); return [...seen]; })();

process.stdout.write(JSON.stringify(out));
