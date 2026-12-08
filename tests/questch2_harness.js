// Runs Chapter 2 (static/js/questch2.js) outside a browser, with the book, the cast, the clue board, the circuit
// challenge and the expedition's own rules (quest.js), and prints as JSON what tests/test_questch2.py looks at:
// its places and stages, what opens them, every line it can say (every way of each), its three crimes and the
// cases made from them, where saves of every part (the live chapter's included) go next, and its decisions.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
globalThis.QuizDex = { register: () => {}, level: () => 8 };
globalThis.Cryptid = { fitDrawing: d => d };
const load = file => vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', file), 'utf8'), { filename: file });
['vary.js', 'cryptidfriends2.js', 'cryptidfriends.js', 'whodunit.js', 'bridgephys.js', 'circuitsim.js', 'tunes.js', 'questbuild.js',
  'questbook.js', 'questch1.js', 'questch2.js', 'quest.js'].forEach(load);
const V = globalThis.Vary, B = globalThis.QuestBook, Q = globalThis.Quest, W = globalThis.Whodunit, QB = globalThis.QuestBuild, F = globalThis.CryptidFriends;
const C2 = B.CHAPTERS[2];
const out = { errors: [] };
const bad = (what, detail) => out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));

/** The same random numbers every run, so that a failure can be had again. */
function seeded(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

// ---- its shape ----
out.shape = {
  order: C2.order, crime: C2.crime, crimes: C2.crimes, suspects: C2.suspects, sources: C2.sources,
  sites: Object.fromEntries(C2.order.map(id => [id, C2.sites[id].stages.map(st => ({ id: st.id, needs: st.needs, optional: !!st.optional,
    steps: st.steps.map(x => x.id), meet: !!st.meet, kinds: st.steps.map(x => (x.choice ? 'choice' : (x.encounter ? 'encounter' : (x.mini ? 'mini:' + x.mini : (x.narrate ? 'narrate' : 'say'))))) }))])),
  boards: C2.order.flatMap(id => C2.sites[id].stages.flatMap(st => st.steps)).flatMap(x => [x].concat(x.encounter ? x.encounter.ways : []))
    .filter(x => x.mini === 'circuit').map(x => x.data.lights),
  knownBoards: Object.keys(QB.BOARDS),
  problems: Q.checkChapter(C2),
  tease: C2.finale.tease,
};

// ---- every line, every way ----
const facts = { name: 'Agent Pip Wobbleton', friend: 'The Greys', item: 'star translator', thing: 'shiny acorn' };
const fillIn = text => String(text).replace(/\{(\w+)\}/g, (m, k) => (k in facts ? String(facts[k]) : m));
out.lines = [];           // [where, way, count of ways]
out.labels = [];          // a button's words: [where, label]
const said = (where, text) => {
  if (text == null || text === '') return;
  if (Array.isArray(text)) { text.forEach((t, i) => said(where + '.' + i, t && typeof t === 'object' && !Array.isArray(t) ? (t.say !== undefined ? t.say : t.text) : t)); return; }
  if (typeof text === 'object') { said(where, text.say !== undefined ? text.say : text.text); return; }
  const n = V.count(text);
  V.expand(text, 5000).forEach(t => out.lines.push([where, fillIn(t), n]));
};
const P = C2.prologue;
said('prologue.first', P.first); said('prologue.again', P.again); said('prologue.look', P.look); said('prologue.off', P.off);
P.brief.forEach((b, i) => said('prologue.brief' + i, b));
said('mapFirst', C2.mapFirst);
Object.keys(C2.mapNext).forEach(k => said('mapNext.' + k, C2.mapNext[k]));
said('riddles.who', C2.riddles.who);
Object.keys(C2.finale).forEach(k => said('finale.' + k, C2.finale[k]));
C2.order.forEach(site => {
  said(site + '.visit', C2.sites[site].visit);
  C2.sites[site].stages.forEach(st => {
    const at = `${site}.${st.id}`;
    ['arrive', 'arriveLater', 'locked', 'bye'].forEach(k => said(`${at}.${k}`, st[k]));
    st.steps.forEach(x => {
      ['before', 'after', 'say', 'narrate'].forEach(k => said(`${at}.${x.id}.${k}`, x[k]));
      if (x.choice) {
        said(`${at}.${x.id}.ask`, x.choice.ask);
        x.choice.options.forEach(o => { said(`${at}.${x.id}.${o.id}.say`, o.say); out.labels.push([`${at}.${x.id}.${o.id}`, o.label]); });
      }
      if (x.encounter) {
        const e = x.encounter;
        said(`${at}.${x.id}.intro`, e.intro); said(`${at}.${x.id}.says`, e.says);
        e.ways.forEach((w, i) => { said(`${at}.${x.id}.way${i}`, w.say); out.labels.push([`${at}.${x.id}.way${i}`, w.label]); });
        Object.keys(e.outcomes).forEach(k => said(`${at}.${x.id}.${k}`, e.outcomes[k].say));
      }
    });
    if (st.meet) {
      const M = st.meet;
      ['peek', 'again', 'tell', 'token', 'bye'].forEach(k => said(`${at}.meet.${k}`, M[k]));
      Object.keys(M.deeds).forEach(d => { said(`${at}.deed.${d}.0`, M.deeds[d][0]); said(`${at}.deed.${d}.1`, M.deeds[d][1]); });
    }
  });
});
out.robodad = [].concat(C2.robodad.lines, [C2.robodad.prof, C2.robodad.slip, C2.robodad.bye]);

// ---- its crimes: every one makes sound cases, at every level, whoever did it ----
out.crimes = {};
(C2.crimes || []).forEach(id => {
  const crime = W.CRIMES[id];
  if (!crime) { bad('a crime that is not there', id); return; }
  const got = { suspects: crime.suspects, sources: crime.sources, title: crime.title, made: 0, valid: 0, oneCulprit: 0, crimeOk: 0, lines: [] };
  for (let level = 3; level <= 14; level++) {
    crime.suspects.forEach(culprit => {
      for (let seed = 1; seed <= 6; seed++) {
        const c = W.make({ crime: id, suspects: crime.suspects, sources: crime.sources, level, culprit, rng: seeded(seed * 131 + level * 7 + culprit.length) });
        got.made += 1;
        if (W.valid(c)) got.valid += 1;
        if (c.culprit === culprit) got.oneCulprit += 1;
        if (c.crime === id) got.crimeOk += 1;
        if (level === 7 && seed === 1) c.clues.forEach(k => got.lines.push(k.text));
      }
    });
  }
  Object.values(crime.said || {}).forEach(pair => got.lines.push(pair[0], pair[1]));
  Object.values(crime.says || {}).forEach(t => got.lines.push(t));
  out.crimes[id] = got;
});

// ---- where an agent goes next: saves of every part ----
const saveAt = (done, flags, extra) => Object.assign(Q.newSave(), { hero: { name: 'Agent Pip' }, chapter: 2, part: 'map',
  done: Object.assign({ 'c2-prologue': true }, done || {}), flags: Object.fromEntries(Object.entries(flags || {}).map(([k, v]) => ['c2-' + k, v])) }, extra || {});
const where = S => Object.assign(Object.fromEntries(C2.order.map(id => [id, Q.siteState(S, C2, id).state])),
  { finale: Q.finaleReady(S, C2), next: Q.nextStop(S, C2), stage: Object.fromEntries(C2.order.map(id => [id, (Q.siteState(S, C2, id).stage || {}).id || null])) });
const met = { 'c2-desert-meet': true, 'c2-mountain-meet': true, 'c2-moon-meet': true };
out.saves = {
  // as the live chapter kept them (no flags of the new stages)
  liveStart: where(saveAt({}, {})),
  liveDesertHalf: where(saveAt({ 'c2-desert-read': true }, {})),
  liveDesertMet: where(saveAt({ 'c2-desert-read': true, 'c2-desert-rescue': true, 'c2-desert-meet': true }, {})),
  liveMountainHalf: where(saveAt({ 'c2-desert-meet': true, 'c2-mountain-stars': true }, {})),
  liveMoonHalf: where(saveAt({ 'c2-desert-meet': true, 'c2-mountain-meet': true, 'c2-moon-countdown': true, 'c2-moon-rocket': true }, {})),
  liveAllMet: where(saveAt(met, {})),
  liveClosed: where(saveAt(met, {}, { part: 'done' })),
  // a new agent, the radio mended: the dunes and the mountain both open, a choice of where next
  radio: where(saveAt({ 'c2-desert-meet': true }, { radio: true })),
  // everything opened, nothing of the second stages done: no clubhouse yet
  allOpened: where(saveAt(met, { radio: true, beaconlit: true, landed: true })),
  twoOfThree: where(saveAt(Object.assign({ 'c2-desert-s2': true, 'c2-mountain-s2': true }, met), { radio: true, beaconlit: true, landed: true })),
  allDone: where(saveAt(Object.assign({ 'c2-desert-s2': true, 'c2-mountain-s2': true, 'c2-moon-s2': true }, met), { radio: true, beaconlit: true, landed: true })),
  // a save mid-way through the moon's second stage picks up at the step after the one done
  resume: (() => {
    const S = saveAt(met, { radio: true, beaconlit: true, landed: true, earthrise: 'watch' });
    S.done['c2-desert-s2'] = true; S.done['c2-mountain-s2'] = true; S.done['c2-moon-s2-earthrise'] = true;
    const st = Q.siteState(S, C2, 'moon').stage;
    return st.steps.find(x => !S.done[Q.KEYS.step(C2, 'moon', st, x.id)] && (x.if === undefined || Q.holds(x.if, S, C2))).id;
  })(),
};
// the keys the save keeps for the new stages
out.keys = { stage: Q.KEYS.stage(C2, 'moon', C2.sites.moon.stages[1]), step: Q.KEYS.step(C2, 'moon', C2.sites.moon.stages[1], 'ignition'),
  oldStep: Q.KEYS.step(C2, 'desert', C2.sites.desert.stages[0], 'read'), radioStep: Q.KEYS.step(C2, 'desert', C2.sites.desert.stages[0], 'radio') };

// ---- its decisions, and what each changes later ----
const conds = [];
const walk = v => {
  if (v == null) return;
  if (Array.isArray(v)) { v.forEach(walk); return; }
  if (typeof v === 'object') { Object.keys(v).forEach(k => { if ((k === 'if' || k === 'needs') && typeof v[k] === 'string') conds.push(v[k]); if (k === 'if' || k === 'needs' || k === 'any' || k === 'all' || k === 'not') walkCond(v[k]); walk(v[k]); }); }
};
const walkCond = c => { if (typeof c === 'string') conds.push(c); else if (Array.isArray(c)) c.forEach(walkCond); else if (c && typeof c === 'object') ['any', 'all'].forEach(k => (c[k] || []).forEach(walkCond)); if (c && c.not !== undefined) walkCond(c.not); };
walk(C2.sites); walk(C2.finale); walkCond(C2.finaleNeeds);
out.conds = [...new Set(conds)];
out.decisions = [];
C2.order.forEach(site => C2.sites[site].stages.forEach(st => st.steps.forEach(x => {
  if (!x.choice && !x.encounter) return;
  const gives = x.choice ? x.choice.options.filter(o => o.give).map(o => o.give) : Object.values(x.encounter.outcomes).filter(o => o.give).map(o => o.give);
  out.decisions.push({ site, stage: st.id, id: x.id, kind: x.choice ? 'choice' : 'encounter', gives,
    used: out.conds.some(c => c.replace(/^!/, '').split('=')[0] === x.id) });
})));

// ---- the cast it meets ----
out.cast = C2.order.flatMap(id => C2.sites[id].stages.flatMap(st => st.steps)).filter(x => x.encounter).map(x => {
  const f = F.byId(x.encounter.who);
  return { who: x.encounter.who, known: !!f, active: !!(F.isActive ? F.isActive(x.encounter.who) : f), temper: f && f.temper, traits: f && f.traits,
    ways: x.encounter.ways.map(w => (w.trait ? 'trait:' + w.trait : (w.friend ? 'friend:' + w.friend : (w.item ? 'item:' + w.item : (w.kind ? 'kind' : 'learn:' + w.mini))))) };
});
out.items = Object.keys(B.ITEMS);

process.stdout.write(JSON.stringify(out));
