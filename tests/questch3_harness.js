// Runs Chapter 3 (static/js/questch3.js, the Dream World) outside a browser, with the book, the engine, the cast,
// the case maker and the tune challenge it builds on, and prints as JSON what tests/test_questch3.py looks at:
// what the engine's own check says of it, every line it can say (every way of every line), its three crimes made
// at every level for every culprit, every order its places can be played in, its decisions and what they change,
// its places, hat and map drawn on pretend canvases, its songs at every level, and its song-making challenge.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
globalThis.QuizDex = { register() {}, level: () => 8 };
globalThis.Cryptid = { fitDrawing: d => d };
globalThis._esc = s => String(s);
globalThis._shuffle = a => a;
const load = file => vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', file), 'utf8'), { filename: file });
['vary.js', 'cryptidfriends2.js', 'cryptidfriends.js', 'quizgames.js', 'whodunit.js', 'tunes.js', 'questbuild.js', 'questbook.js',
  'questch1.js', 'questch2.js', 'questch3.js', 'quest.js'].forEach(load);
const B = globalThis.QuestBook, Q = globalThis.Quest, W = globalThis.Whodunit, V = globalThis.Vary, F = globalThis.CryptidFriends;
const QB = globalThis.QuestBuild, T = globalThis.Tunes, Compose = globalThis.QuestCompose;
const C3 = B.CHAPTERS[3];
const out = { errors: [] };
const bad = (what, detail) => { if (out.errors.length < 80) out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail).slice(0, 500))); };

function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

out.chapter = C3 ? { id: C3.id, n: C3.n, title: C3.title, icon: C3.icon, order: C3.order, crimes: C3.crimes, suspects: C3.suspects, sources: C3.sources,
  end: C3.end, tune: C3.tune, stops: Object.keys(C3.stops), sites: Object.fromEntries(Object.keys(C3.sites).map(id => [id, C3.sites[id].stages.map(st => ({ id: st.id, optional: !!st.optional, steps: st.steps.length }))])) } : null;
out.checks = C3 ? Q.checkChapter(C3) : ['no chapter 3'];

// ---- every line it can say, every way ----
const facts = { name: 'Wobble', friend: 'Bigfoot', item: 'paintbrush', thing: 'shiny acorn' };
const fillIn = text => String(text).replace(/\{(\w+)\}/g, (m, k) => (k in facts ? facts[k] : m));
out.lines = []; out.ways = []; out.labels = [];
const said = (where, value) => {
  if (value == null) return;
  if (Array.isArray(value)) { value.forEach((v, i) => said(`${where}[${i}]`, v)); return; }
  if (typeof value === 'object') { if (value.say !== undefined) said(where + '.say', value.say); return; }
  if (typeof value !== 'string') return;
  out.ways.push([where, V.count(value)]);
  V.expand(value, 5000).forEach(t => out.lines.push([where, fillIn(t)]));
};
const label = (where, text) => { if (typeof text === 'string') out.labels.push([where, text]); };
if (C3) {
  const P = C3.prologue;
  ['first', 'again', 'look', 'off'].forEach(k => said('prologue.' + k, P[k]));
  P.brief.forEach((b, i) => said('prologue.brief' + i, b));
  said('mapFirst', C3.mapFirst);
  Object.keys(C3.mapNext).forEach(k => said('mapNext.' + k, C3.mapNext[k]));
  Object.keys(C3.finale).forEach(k => said('finale.' + k, C3.finale[k]));
  Object.keys(C3.robodad).filter(k => k !== 'leg').forEach(k => said('robodad.' + k, C3.robodad[k]));
  said('riddles.who', C3.riddles.who);
  Object.keys(C3.happen).forEach(band => C3.happen[band].forEach(e => {
    said(`happen.${e.id}`, e.say);
    if (e.took) said(`happen.${e.id}.took`, e.took);
    (e.ways || []).forEach((w, i) => said(`happen.${e.id}.way${i}`, w.say));
    if (e.other) said(`happen.${e.id}.other`, e.other.say);
  }));
  Object.keys(C3.items).forEach(k => said('items.' + k, C3.items[k].say));
  Object.keys(C3.hats).forEach(k => said('hats.' + k, C3.hats[k].say));
  Object.keys(C3.sites).forEach(site => {
    const S = C3.sites[site];
    said(site + '.visit', S.visit);
    S.stages.forEach(st => {
      const at = `${site}.${st.id}`;
      ['arrive', 'arriveLater', 'locked', 'bye'].forEach(k => said(`${at}.${k}`, st[k]));
      st.steps.forEach(step => {
        const w = `${at}.${step.id}`;
        ['say', 'narrate', 'before', 'after'].forEach(k => said(`${w}.${k}`, step[k]));
        if (step.choice) { said(`${w}.ask`, step.choice.ask); step.choice.options.forEach(o => { said(`${w}.${o.id}`, o.say); label(`${w}.${o.id}.label`, o.label); }); }
        if (step.encounter) {
          const E = step.encounter;
          said(`${w}.intro`, E.intro); said(`${w}.says`, E.says);
          E.ways.forEach((x, i) => { said(`${w}.way${i}`, x.say); label(`${w}.way${i}.label`, x.label); });
          Object.keys(E.outcomes).forEach(k => said(`${w}.${k}`, E.outcomes[k].say));
        }
      });
      if (st.meet) {
        const M = st.meet;
        ['peek', 'again', 'tell', 'token', 'bye'].forEach(k => said(`${at}.meet.${k}`, M[k]));
        Object.keys(M.deeds).forEach(d => { said(`${at}.deed.${d}`, M.deeds[d][0]); said(`${at}.deed.${d}.reply`, M.deeds[d][1]); });
        out.meets = (out.meets || []).concat([{ site, friend: C3.stops[site].friend, favourite: M.favourite, deeds: Object.keys(M.deeds) }]);
      }
    });
  });
  // the songs, and the song-making challenge's own lines
  ['songbird', 'lullaby'].forEach(id => {
    const tn = QB.TUNES[id], own = (globalThis.QuestDreamSongs || {})[id];
    if (!tn || !own) { bad('a tune that is not there', id); return; }
    said(`tune.${id}.intro`, own.intro); own.miss.forEach((m, i) => said(`tune.${id}.miss${i}`, m)); own.done.forEach((m, i) => said(`tune.${id}.done${i}`, m));
    // as the challenge reads them: one way each time, never a brace
    out.tuneRead = (out.tuneRead || []).concat([tn.intro, ...tn.miss, ...tn.done].map(x => [id, x]));
  });
  Object.keys(Compose.LINES).forEach(k => {
    const v = Compose.LINES[k];
    if (Array.isArray(v)) v.forEach((t, i) => said(`compose.${k}${i}`, t)); else Object.keys(v).forEach(r => said(`compose.${k}.${r}`, v[r]));
  });
}
out.deeds = Object.keys(B.DEEDS);

// ---- the three crimes, at every level, for every culprit ----
out.crimes = {};
(C3 ? C3.crimes : []).forEach(id => {
  const crime = W.CRIMES[id];
  if (!crime) { bad('a crime that is not there', id); return; }
  const tally = { title: crime.title, stamp: crime.stamp, suspects: crime.suspects, sources: crime.sources, tags: Object.keys(crime.tags), traits: crime.traits,
    shorts: Object.values(crime.tags).flatMap(t => [t.short].concat(t.not ? [t.not.short] : [])).concat(Object.values(crime.alibi).map(a => a.short)),
    files: Object.values(crime.tags).map(t => t.file), said: Object.keys(crime.said), alibis: Object.keys(crime.alibi), cases: 0, culprits: {}, kinds: {}, lines: [] };
  const lines = new Set();
  for (let level = 3; level <= 14; level++) {
    crime.suspects.forEach(culprit => {
      for (let s = 1; s <= 25; s++) {
        const c = W.make({ suspects: crime.suspects, sources: crime.sources, crime: id, level, culprit, rng: seeded(s * 977 + level * 31 + culprit.length) });
        tally.cases += 1;
        if (!W.valid(c) || c.culprit !== culprit || W.solve(c) !== culprit) bad(`${id}: a case without exactly one answer`, { level, culprit, clues: c.clues.map(k => [k.from, k.kind, k.tag || k.clears]) });
        tally.culprits[c.culprit] = (tally.culprits[c.culprit] || 0) + 1;
        c.clues.forEach(k => { tally.kinds[k.kind] = (tally.kinds[k.kind] || 0) + 1; lines.add(k.text); });
        lines.add(c.confess);
        Object.values(c.why || {}).forEach(t => lines.add(t));
      }
    });
  }
  Object.values(crime.says).forEach(t => lines.add(t));
  tally.lines = [...lines];
  out.crimes[id] = tally;
});

// ---- every order the dream can be played in: never stuck, the finale at the end, the picnic only for a kind agent ----
function playAll() {
  const required = [], optional = [];
  Object.keys(C3.sites).forEach(site => C3.sites[site].stages.forEach(st => (st.optional ? optional : required).push(`${site}.${st.id}`)));
  const result = { required, optional, states: 0, stuck: [], endings: 0, ready: true, firstOpen: [] };
  const seen = new Set();
  const save = done => { const S = Object.assign(Q.newSave(), { chapter: 3, part: 'map' }); S.done = Object.assign({ 'c3-prologue': true }, done); S.flags = {}; return S; };
  const open = S => Object.keys(C3.sites).filter(site => Q.siteState(S, C3, site).state === 'open');
  const walk = done => {
    const key = Object.keys(done).sort().join();
    if (seen.has(key)) return;
    seen.add(key);
    result.states += 1;
    const S = save(done), now = open(S);
    if (!Object.keys(done).length) result.firstOpen = now;
    const left = required.filter(ref => { const [site, id] = ref.split('.'); return !S.done[Q.KEYS.stage(C3, site, C3.sites[site].stages.find(x => x.id === id))]; });
    if (!left.length) { result.endings += 1; if (!Q.finaleReady(S, C3)) result.ready = false; return; }
    if (!now.length) { result.stuck.push(left); return; }
    now.forEach(site => {
      const st = Q.siteState(S, C3, site).stage;
      walk(Object.assign({}, done, { [Q.KEYS.stage(C3, site, st)]: true }));
    });
  };
  walk({});
  // the picnic: shut for an agent who made no friend of a troublemaker, open for one who did
  const all = {};
  required.forEach(ref => { const [site, id] = ref.split('.'); all[Q.KEYS.stage(C3, site, C3.sites[site].stages.find(x => x.id === id))] = true; });
  const plain = save(all), kind = save(all);
  kind.flags[Q.KEYS.flag(C3, 'yeren')] = 'befriend';
  result.picnic = { plain: Q.siteState(plain, C3, 'meadow').state, kind: Q.siteState(kind, C3, 'meadow').state };
  return result;
}
out.orders = C3 ? playAll() : null;

// ---- decisions, and what they change later: per place, the choices and encounters whose answers are asked about again ----
function decisions() {
  const asked = new Set();
  const conds = c => {
    if (c == null) return;
    if (Array.isArray(c)) { c.forEach(conds); return; }
    if (typeof c === 'object') { ['any', 'all'].forEach(k => (c[k] || []).forEach(conds)); if (c.not !== undefined) conds(c.not); return; }
    const x = String(c).replace(/^!/, '');
    if (!x.includes(':') && !x.includes('.')) asked.add(x.split('=')[0]);
  };
  const lineConds = v => { if (Array.isArray(v)) v.forEach(x => { if (x && typeof x === 'object') { conds(x.if); lineConds(x.say); } }); };
  const walkAll = (obj, depth) => {
    if (!obj || typeof obj !== 'object' || depth > 12) return;
    if (Array.isArray(obj)) { obj.forEach(o => walkAll(o, depth + 1)); return; }
    if (obj.if !== undefined) conds(obj.if);
    if (obj.needs !== undefined) conds(obj.needs);
    Object.keys(obj).forEach(k => walkAll(obj[k], depth + 1));
  };
  walkAll(C3, 0);
  lineConds(C3.finale.whistleDone); lineConds(C3.finale.tease);
  const per = {};
  Object.keys(C3.sites).forEach(site => {
    per[site] = [];
    C3.sites[site].stages.forEach(st => st.steps.forEach(step => {
      if (!step.choice && !step.encounter) return;
      const sets = [];
      const add = v => { if (!v) return; if (typeof v === 'string') sets.push(v); else if (Array.isArray(v)) v.forEach(add); else Object.keys(v).forEach(k => sets.push(k)); };
      if (step.choice) step.choice.options.forEach(o => add(o.sets));
      if (step.encounter) Object.values(step.encounter.outcomes).forEach(o => add(o.sets));
      if (asked.has(step.id) || sets.some(f => asked.has(f))) per[site].push(step.id);
    }));
  });
  return { asked: [...asked].sort(), per };
}
out.decisions = C3 ? decisions() : null;

// ---- who it meets: all of them the household's real folklore, or Dewdrop ----
out.cast = [];
if (C3) Object.keys(C3.sites).forEach(site => C3.sites[site].stages.forEach(st => st.steps.forEach(step => {
  if (step.encounter) out.cast.push([step.encounter.who, !!F.byId(step.encounter.who), F.isActive ? F.isActive(step.encounter.who) : true, (F.byId(step.encounter.who) || {}).temper || '']);
})));
if (C3) Object.keys(C3.stops).forEach(s => { const f = C3.stops[s].friend; if (f) out.cast.push([f, !!F.byId(f), F.isActive ? F.isActive(f) : true, (F.byId(f) || {}).temper || '']); });

// ---- the places, the hat and the map, on pretend canvases ----
function pretend(tally) {
  const grad = { addColorStop() {} };
  const numbers = (name, args) => args.forEach(a => { if (typeof a === 'number' && !Number.isFinite(a)) tally.bad.push([name].concat(args)); });
  const fixed = {
    createLinearGradient: (...a) => { numbers('createLinearGradient', a); return grad; },
    createRadialGradient: (...a) => { numbers('createRadialGradient', a); if (!(a[2] >= 0 && a[5] >= 0)) tally.bad.push(['a negative radius'].concat(a)); return grad; },
    measureText: s => ({ width: String(s).length * 6 }),
    save: () => { tally.depth += 1; }, restore: () => { tally.depth -= 1; if (tally.depth < 0) tally.under = true; },
    ellipse: (...a) => { tally.calls += 1; numbers('ellipse', a); if (!(a[2] >= 0 && a[3] >= 0)) tally.bad.push(['a negative radius'].concat(a)); },
    arc: (...a) => { tally.calls += 1; numbers('arc', a); if (!(a[2] >= 0)) tally.bad.push(['a negative radius'].concat(a)); },
  };
  return new Proxy({}, {
    get(kept, key) { if (key in fixed) return fixed[key]; if (key in kept) return kept[key]; return (...a) => { tally.calls += 1; numbers(String(key), a); }; },
    set(kept, key, value) { kept[key] = value; return true; },
  });
}
out.places = [];
if (C3) Object.keys(C3.places).forEach(id => {
  const place = B.PLACES[id];
  ['gray', 'bloom', 'gate', 'open', 'twilight', 'dim', 'bright', 'midnight'].forEach(when => {
    [[800, 600], [640, 260]].forEach(([w, h]) => {
      const tally = { calls: 0, depth: 0, bad: [], under: false };
      const c = pretend(tally);
      try {
        place.back(c, w, h, when);
        [0, 1.7, 33.3].forEach(t => { if (place.live) place.live(c, w, h, t, when); if (place.front) place.front(c, w, h, t, when); });
      } catch (e) { tally.bad.push(String(e)); }
      out.places.push({ id, when, w, h, registered: !!place, calls: tally.calls, depth: tally.depth, bad: tally.bad.slice(0, 3), under: tally.under, water: place && place.water });
    });
  });
});
out.hat = (() => {
  const tally = { calls: 0, depth: 0, bad: [], under: false };
  [0, 0.37, 2.5].forEach(t => { try { B.drawHat(pretend(tally), 'nightcap', t); } catch (e) { tally.bad.push(String(e)); } });
  return { registered: !!B.HATS.nightcap, calls: tally.calls, depth: tally.depth, bad: tally.bad, under: tally.under, starter: B.STARTER_HATS.includes('nightcap'), level: B.LEVEL_HATS.includes('nightcap') };
})();
out.items = C3 ? Object.keys(C3.items).map(id => ({ id, registered: !!B.ITEMS[id], icon: B.ITEMS[id] && B.ITEMS[id].icon, keep: !!(B.ITEMS[id] && B.ITEMS[id].keep), use: B.ITEMS[id] && B.ITEMS[id].use })) : [];
out.map = C3 ? (() => { try { return C3.mapArt(C3.routes, Q.MAP_KIT); } catch (e) { bad('the map', String(e)); return ''; } })() : '';

// ---- the songs at every level: a phrase on the pipes the level has ----
out.songs = {};
['songbird', 'lullaby'].forEach(id => {
  const tn = QB.TUNES[id];
  out.songs[id] = [];
  for (let level = 3; level <= 14; level++) {
    try {
      const ph = QB.tunePhrase(tn, level, seeded(level));
      const rowsOk = ph.notes.every(([step, note]) => ph.rows.includes(note) && Number.isInteger(step) && step >= 0 && step < ph.length);
      out.songs[id].push({ level, count: ph.notes.length, length: ph.length, rowsOk, steps: ph.notes.map(n => n[0]), voice: ph.voice });
    } catch (e) { bad(`the ${id} at level ${level}`, String(e)); }
  }
});

// ---- the song-making challenge's rules ----
out.compose = { plans: [], checks: [] };
for (let level = 3; level <= 14; level++) out.compose.plans.push(Compose.plan(level));
const tryOut = (song, level) => ({ song, level, wrong: Compose.check(song, Compose.plan(level)) });
[[[3, 1, 4, 2], 4], [[3, 1, 4], 4], [[2, 4, 3, 1, 2, 0], 7], [[2, 4, 3, 1, 2, 3], 7], [[0, 1, 3, 4, 2, 1, 2, 0], 11], [[4, 1, 2, 3, 2, 1, 2, 0], 11],
  [[0, 1, 2, 3, 4, 5, 6, 0], 12], [[0, 1, 2, 3, 4, 5, 6, 6], 12], [[0, 0, 0, 0, 0, 0, 0, 0], 13], [[0, 2, 6, 6, 2, 1, 3, 0], 14]].forEach(([song, level]) => out.compose.checks.push(tryOut(song, level)));
// every plan can be met, and a random song meets "none" at once
out.compose.possible = out.compose.plans.map(plan => {
  const songs = [[0, 1, 2, 3], [0, 2, 4, 3, 1, 0], [0, 1, 3, 5, 6, 4, 2, 0]];
  return !!songs.find(s => s.length === plan.length && s.every(n => n < plan.pads) && Compose.check(s, plan) === '');
});

process.stdout.write(JSON.stringify(out));
