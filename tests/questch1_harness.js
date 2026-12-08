// Runs Chapter 1 (static/js/questch1.js) outside a browser, with the files the page loads before it (the line
// maker, the cast, the clue engine, the book) and the expedition after it, and prints as JSON what
// tests/test_questch1.py looks at: every line the chapter can say, its mysteries made at every level, where
// saves of every kind stand (the first saves above all), the ways out of every encounter, and its map.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
globalThis.QuizDex = { register: () => {}, level: () => 8 };
globalThis.Cryptid = { fitDrawing: d => d };
const load = file => vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', file), 'utf8'), { filename: file });
['vary.js', 'cryptidfriends2.js', 'cryptidfriends.js', 'whodunit.js', 'questbook.js', 'questch1.js', 'quest.js'].forEach(load);

const B = globalThis.QuestBook, Q = globalThis.Quest, W = globalThis.Whodunit, V = globalThis.Vary, F = globalThis.CryptidFriends;
const C1 = B.CHAPTERS[1];
const out = { errors: [] };
const seeded = s => { let x = s; return () => { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; }; };

out.title = C1.title;
out.icon = C1.icon;
out.checks = Q.checkChapter(C1);
out.crimes = C1.crimes;
out.order = C1.order;
out.finaleNeeds = C1.finaleNeeds;

// ---- every line, every way of saying it (labels kept apart: they are buttons) ----
const facts = { name: 'Agent Pip Wobbleton', friend: 'Bigfoot', item: 'apple', places: 'the Misty Lake and the Night Fair', placesOr: 'the Misty Lake or the Night Fair' };
const fillIn = t => String(t).replace(/\{(\w+)\}/g, (m, k) => (k in facts ? facts[k] : m));
out.lines = [];
out.labels = [];
const line = (where, v) => {
  if (typeof v === 'string') out.lines.push([where, V.count(v), V.expand(v, 3000).map(fillIn)]);
  else if (Array.isArray(v)) v.forEach(x => line(where, x));
  else if (v && typeof v === 'object' && v.say !== undefined) line(where, v.say);
};
const P = C1.prologue;
['first', 'again', 'look', 'off'].forEach(k => line('prologue.' + k, P[k]));
P.brief.forEach((b, i) => line('prologue.brief' + i, b));
C1.order.forEach(site => {
  const S = C1.sites[site];
  line(site + '.visit', S.visit);
  S.stages.forEach(st => {
    const at = site + '.' + st.id;
    ['arrive', 'arriveLater', 'locked', 'bye'].forEach(k => line(at + '.' + k, st[k]));
    st.steps.forEach(x => {
      ['before', 'after', 'say', 'narrate'].forEach(k => line(at + '.' + x.id + '.' + k, x[k]));
      if (x.choice) {
        line(at + '.' + x.id + '.ask', x.choice.ask);
        x.choice.options.forEach(o => { line(at + '.' + x.id + '.' + o.id, o.say); out.labels.push([at + '.' + x.id + '.' + o.id, o.label, o.icon || '']); });
      }
      if (x.encounter) {
        const E = x.encounter;
        line(at + '.' + x.id + '.intro', E.intro);
        line(at + '.' + x.id + '.says', E.says);
        E.ways.forEach((w, i) => { line(at + '.' + x.id + '.way' + i, w.say); out.labels.push([at + '.' + x.id + '.way' + i, w.label, w.icon || '']); });
        Object.keys(E.outcomes).forEach(k => line(at + '.' + x.id + '.' + k, E.outcomes[k].say));
      }
    });
    if (st.meet) {
      ['peek', 'again', 'tell', 'token', 'bye'].forEach(k => line(at + '.meet.' + k, st.meet[k]));
      Object.keys(st.meet.deeds).forEach(d => st.meet.deeds[d].forEach((t, i) => line(at + '.deed.' + d + i, t)));
    }
  });
});
['lines', 'prof', 'slip', 'bye'].forEach(k => line('robodad.' + k, C1.robodad[k]));
line('riddles.who', C1.riddles.who);
Object.keys(C1.finale).forEach(k => line('finale.' + k, C1.finale[k]));
line('mapFirst', C1.mapFirst);
Object.keys(C1.mapNext).forEach(k => line('mapNext.' + k, C1.mapNext[k]));
Object.keys(C1.says).forEach(k => line('says.' + k, C1.says[k]));

// ---- the mysteries: every crime, every culprit, every level: a case with exactly one answer ----
out.crimeDefs = C1.crimes.map(c => { const d = W.CRIMES[c] || {}; return [c, !!W.CRIMES[c], d.title || '', d.stamp || '', d.suspects || [], d.sources || null, Object.keys(d.confess || {})]; });
out.cases = [];
C1.crimes.forEach(c => {
  const d = W.CRIMES[c];
  if (!d) return;
  const suspects = d.suspects && d.suspects.length ? d.suspects : C1.suspects;
  suspects.forEach(culprit => {
    for (let level = 3; level <= 14; level++) {
      for (let s = 1; s <= 5; s++) {
        let made = null;
        try { made = W.make({ crime: c, suspects, sources: d.sources || undefined, level, culprit, rng: seeded(s * 97 + level * 13 + culprit.length) }); } catch (e) { out.errors.push(`${c}/${culprit}/${level}: ${e}`); }
        out.cases.push([c, culprit, level, !!(made && W.valid(made)), made ? made.culprit : '', made ? made.clues.length : 0,
          made ? made.clues.map(k => k.from) : [], made ? made.clues.map(k => k.text) : [], made ? made.confess : '']);
      }
    }
  });
});
// what the professor says of each mystery, as the save that has it hears it
const save = extra => Object.assign(Q.newSave(), { hero: { name: 'Pip' }, chapter: 1, part: 'map' }, extra || {});
out.crimeLines = C1.crimes.map(c => {
  const S = save({ case: { crime: c, clues: [] } });
  return [c, Q.pickText(C1.prologue.brief[0], S, C1), Q.pickText(C1.prologue.look, S, C1), Q.pickText(C1.prologue.again, S, C1),
    Q.pickText(C1.finale.think, S, C1), Q.pickText(C1.finale.party, S, C1)];
});
// each mystery dealt to a new agent, then the next: every one comes before any comes round again
out.dealt = (() => { const S = save(); const got = []; for (let i = 0; i < C1.crimes.length * 2; i++) got.push(Q.dealCrime(S, C1, W.CRIMES, seeded(i + 3))); return got; })();

// ---- saves: where each stands ----
const where = S => Object.assign(Object.fromEntries(C1.order.map(id => [id, Q.siteState(S, C1, id).state])),
  { finale: Q.finaleReady(S, C1), stage: Object.fromEntries(C1.order.map(id => [id, (Q.siteState(S, C1, id).stage || {}).id || null])) });
const firstThree = { 'c1-prologue': true, 'c1-forest-read': true, 'c1-forest-bridge': true, 'c1-forest-meet': true, 'c1-lake-count': true, 'c1-lake-rescue': true,
  'c1-lake-meet': true, 'c1-robodad': true, 'c1-fair-science': true, 'c1-fair-circuit': true, 'c1-fair-meet': true };
const live = save({ done: Object.assign({}, firstThree), friends: ['bigfoot', 'nessie', 'mothman'], xp: 700, level: 5, items: ['glass', 'footprint', 'shell', 'glowbadge'], here: 'fair' });
const newer = (more, flags) => save({ done: Object.assign({}, firstThree, { 'c1-forest-trailhead': true }, more || {}), flags: Object.assign({ 'c1-trailhead': 'hurry' }, flags || {}) });
const st = (site, id) => ({ [`c1-${site}-${id}`]: true });
out.saves = {
  live: where(live),
  liveWhistled: where(save({ done: Object.assign({}, firstThree, { 'c1-finale-whistle': true }), part: 'finale' })),
  liveForestHalf: where(save({ done: { 'c1-prologue': true, 'c1-forest-read': true }, part: 'forest' })),
  liveLakeHalf: where(save({ done: { 'c1-prologue': true, 'c1-forest-read': true, 'c1-forest-bridge': true, 'c1-forest-meet': true, 'c1-lake-count': true }, part: 'lake' })),
  newThree: where(newer()),
  newSwamp: where(newer(st('swamp', 's1'))),
  newOneSecond: where(newer(Object.assign(st('swamp', 's1'), st('forest', 's2')))),
  newTwoSeconds: where(newer(Object.assign(st('swamp', 's1'), st('forest', 's2'), st('lake', 's2')))),
  newSecondsNoSwamp: where(newer(Object.assign(st('forest', 's2'), st('lake', 's2'), st('fair', 's2')))),
};
const SECONDS = ['forest', 'lake', 'fair', 'swamp'];
out.pairs = [];
SECONDS.forEach((a, i) => SECONDS.slice(i + 1).forEach(b => out.pairs.push([a, b, Q.finaleReady(save({ done: Object.assign({}, firstThree, st('swamp', 's1'), st(a, 's2'), st(b, 's2')), flags: { 'c1-trailhead': 'paint' } }), C1)])));
// the first save as the box keeps it, made plain: nothing lost
out.fresh = Q.fresh({ v: 2, hero: { name: 'Agent Pip', drawing: null, hat: 'pith', made: 5 }, xp: 700, items: ['glass', 'footprint', 'shell', 'glowbadge', 'biscuit'],
  hats: ['pith', 'propeller', 'wizard'], friends: ['bigfoot', 'nessie', 'mothman'], chapter: 1, part: 'map', here: 'fair', done: firstThree, solved: 0,
  case: { v: 1, crime: 'muffins', culprit: 'nessie', suspects: ['bigfoot', 'nessie', 'mothman', 'robodad'], clues: [{ id: 'k1', from: 'scene' }], traits: {} }, clues: ['k1'], t: 9 });
out.freshWhere = where(Object.assign(out.fresh));
out.mapChoose = { live: Q.pickText(C1.says.mapChoose, live, C1), fresh: Q.pickText(C1.says.mapChoose, newer(), C1) };
out.arrive = { live: Q.pickText(C1.finale.arrive, live, C1), fresh: Q.pickText(C1.finale.arrive, newer(), C1) };
// what the chapter's choices change later
const flagged = flags => save({ done: Object.assign({}, firstThree), flags });
out.later = {
  forestPainted: Q.pickText(C1.sites.forest.visit, flagged({ 'c1-trailhead': 'paint' }), C1),
  forestDevil: Q.pickText(C1.sites.forest.visit, flagged({ 'c1-trailhead': 'paint', 'c1-devilfriend': true }), C1),
  forestPlain: Q.pickText(C1.sites.forest.visit, flagged({ 'c1-trailhead': 'hurry' }), C1),
  pinesPainted: Q.pickText(C1.sites.forest.stages[1].arrive, flagged({ 'c1-trailhead': 'paint' }), C1),
  pinesPlain: Q.pickText(C1.sites.forest.stages[1].arrive, flagged({ 'c1-trailhead': 'hurry' }), C1),
  partyAll: Q.pickText(C1.finale.whistleDone, flagged({ 'c1-devilfriend': true, 'c1-doverfriend': true, 'c1-invite': 'yes' }), C1),
  partyNotInvited: Q.pickText(C1.finale.whistleDone, flagged({ 'c1-doverfriend': true, 'c1-invite': 'no' }), C1),
  partyLizard: Q.pickText(C1.finale.whistleDone, flagged({ 'c1-lizardfriend': true }), C1),
  partyNobody: Q.pickText(C1.finale.whistleDone, flagged({}), C1),
  skunkMuffins: Q.pickText(C1.sites.swamp.stages[1].steps.find(x => x.id === 'picnic').encounter.outcomes.befriend.say, save({ case: { crime: 'muffins', clues: [] } }), C1),
  skunkMap: Q.pickText(C1.sites.swamp.stages[1].steps.find(x => x.id === 'picnic').encounter.outcomes.befriend.say, save({ case: { crime: 'c1map', clues: [] } }), C1),
};
// the steps that only some agents play, and what decides
out.ifs = C1.order.flatMap(site => C1.sites[site].stages.flatMap(s => s.steps.filter(x => x.if !== undefined).map(x => [site, s.id, x.id, x.if])));

// ---- every encounter: its ways for an agent with nobody and nothing, and for the first three friends ----
out.ways = [];
C1.order.forEach(site => C1.sites[site].stages.forEach(s => s.steps.filter(x => x.encounter).forEach(x => {
  const plain = Q.waysOf(x.encounter, save(), C1).map(w => [w.kind, !!w.ok]);
  const three = Q.waysOf(x.encounter, save({ friends: ['bigfoot', 'nessie', 'mothman'], items: ['apple', 'biscuit', 'glowbadge'] }), C1).map(w => [w.kind, !!w.ok, w.helper || '']);
  const f = F.byId(x.encounter.who);
  out.ways.push([site, s.id, x.id, x.encounter.who, plain, three, f ? f.temper : null, Object.keys(x.encounter.outcomes),
    x.encounter.ways.map(w => w.then), x.encounter.ways.filter(w => w.mini).map(w => [w.mini, w.data || {}])]);
})));
// every challenge and its data
out.minis = B.challengesOf(C1).map(c => [c.key, c.mini, c.subject, c.data || null]);
// everything given exists
out.gives = [];
C1.order.forEach(site => C1.sites[site].stages.forEach(s => s.steps.forEach(x => {
  if (x.give) out.gives.push(x.give);
  if (x.encounter) Object.values(x.encounter.outcomes).forEach(o => { if (o.give) out.gives.push(o.give); });
  if (x.encounter) x.encounter.ways.forEach(w => { if (w.item) out.gives.push(w.item); });
})));
out.items = Object.keys(B.ITEMS);
out.hat = [C1.end.hat, !!B.HATS[C1.end.hat], C1.end.item];
// the map
out.map = C1.mapArt(C1.routes, Q.MAP_KIT);
out.stops = Object.entries(C1.stops).map(([id, s]) => [id, s.x, s.y, s.place, s.when]);
out.routes = Object.keys(C1.routes);
process.stdout.write(JSON.stringify(out));
