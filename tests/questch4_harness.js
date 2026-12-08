// Chapter 4 of Cryptid Quest (the abandoned lab) outside a browser: the page's own scripts are read as the page reads
// them, and what the tests look at is printed as JSON: what the engine says is wrong with the chapter (nothing, it is
// hoped), every line anyone says in it with every way it can be said, the buttons' words, the steps and their keys,
// the challenges it asks for, its three crimes made at every level and solved, the pin pad's codes, its places and
// hat painted on a pretend canvas, its critters drawn, and its map. Used by tests/test_questch4.py.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
globalThis.QuizDex = { register: () => {}, level: () => 8 };
globalThis.Cryptid = { fitDrawing: d => d };
const load = file => vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', file), 'utf8'), { filename: file });
['vary.js', 'genes.js', 'mutants.js', 'whodunit.js', 'cryptidfriends2.js', 'cryptidfriends.js', 'questbook.js', 'questch1.js', 'questch2.js',
  'questlab.js', 'questch4.js', 'quest.js'].forEach(load);
const B = globalThis.QuestBook, Q = globalThis.Quest, V = globalThis.Vary, Wd = globalThis.Whodunit, F = globalThis.CryptidFriends, L = globalThis.QuestLab;
const CH = B.CHAPTERS[4];
const out = { errors: [] };
const bad = (what, detail) => out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail).slice(0, 300)));
let seed = 11;
const seeded = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

out.has = { chapter: !!CH, title: CH && CH.title, n: CH && CH.n, crimes: CH && CH.crimes, sites: CH && Object.keys(CH.sites), order: CH && CH.order,
  ch1: !!B.CHAPTERS[1], ch2: !!B.CHAPTERS[2] };
out.check = CH ? Q.checkChapter(CH) : ['no chapter 4'];

// ---- every line anyone says, as written; every way it can be said, with its blanks filled ----
const BLANKS = { name: 'Pip', friend: 'Bigfoot', item: 'old gate key', thing: 'shiny acorn' };
const lines = [];       // [where, template, kind]
const say = (where, value, kind) => {
  if (value == null || value === '') return;
  if (typeof value === 'string') { lines.push([where, value, kind || 'line']); return; }
  if (Array.isArray(value)) {
    value.forEach((v, i) => {
      if (typeof v === 'string') lines.push([where + '.' + i, v, kind || 'line']);
      else if (v && typeof v === 'object') say(where + '.' + i + (v.if ? '[' + JSON.stringify(v.if) + ']' : ''), v.say !== undefined ? v.say : v.text, kind);
    });
  }
};
const labels = [];      // [where, label, hint]
if (CH) {
  say('mapFirst', CH.mapFirst, 'often');
  Object.keys(CH.mapNext).forEach(k => say('mapNext.' + k, CH.mapNext[k], 'often'));
  ['first', 'again', 'look', 'off'].forEach(k => say('prologue.' + k, CH.prologue[k]));
  CH.prologue.brief.forEach((b, i) => say('prologue.brief.' + i, b));
  Object.keys(CH.finale).forEach(k => say('finale.' + k, CH.finale[k]));
  CH.robodad.lines.forEach((l, i) => say('robodad.lines.' + i, l));
  ['prof', 'slip', 'bye'].forEach(k => say('robodad.' + k, CH.robodad[k]));
  say('riddles.who', CH.riddles.who);
  Object.keys(CH.happen).forEach(band => CH.happen[band].forEach(e => {
    say(`happen.${band}.${e.id}`, e.say); say(`happen.${band}.${e.id}.took`, e.took);
    (e.ways || []).forEach((w, i) => say(`happen.${band}.${e.id}.way${i}`, w.say));
    if (e.other) say(`happen.${band}.${e.id}.other`, e.other.say);
  }));
  Object.keys(CH.items).forEach(id => say('item.' + id, CH.items[id].say));
  Object.keys(CH.hats).forEach(id => say('hat.' + id, CH.hats[id].say));
  Object.keys(CH.sites).forEach(siteId => {
    const site = CH.sites[siteId];
    say(siteId + '.visit', site.visit, 'often');
    site.stages.forEach(st => {
      const at = `${siteId}.${st.id}`;
      ['locked', 'arrive', 'arriveLater', 'bye'].forEach(k => say(`${at}.${k}`, st[k], k === 'locked' ? 'often' : 'line'));
      st.steps.forEach(step => {
        const s = `${at}.${step.id}`;
        ['before', 'after', 'say', 'narrate'].forEach(k => say(`${s}.${k}`, step[k]));
        if (step.choice) {
          say(`${s}.ask`, step.choice.ask);
          step.choice.options.forEach(o => { say(`${s}.${o.id}.say`, o.say); labels.push([`${s}.${o.id}`, o.label, o.hint || '']); });
        }
        if (step.encounter) {
          const E = step.encounter;
          say(`${s}.intro`, E.intro); say(`${s}.says`, E.says);
          E.ways.forEach((w, i) => { say(`${s}.way${i}.say`, w.say); labels.push([`${s}.way${i}`, w.label, w.hint || '']); });
          Object.keys(E.outcomes).forEach(k => say(`${s}.${k}`, E.outcomes[k].say));
        }
      });
      if (st.meet) {
        const M = st.meet;
        ['peek', 'again', 'tell', 'token', 'bye'].forEach(k => say(`${at}.meet.${k}`, M[k]));
        Object.keys(M.deeds).forEach(d => M.deeds[d].forEach((l, i) => say(`${at}.meet.${d}.${i}`, l)));
      }
    });
  });
}
const fill = t => V.fill(t, BLANKS);
// the breeding challenge's reasons: phrases its own sentences finish with ("We need a critter with claws, to pick the lock.")
out.whys = [];
if (CH) Object.keys(CH.sites).forEach(siteId => CH.sites[siteId].stages.forEach(st => st.steps.forEach(x => { if (x.data && x.data.why) out.whys.push([`${siteId}.${st.id}.${x.id}`, x.data.why]); })));
out.lines = lines.map(([where, t, kind]) => ({ where, kind, count: V.count(t), ways: V.expand(t, 4000).map(fill) }));
out.labels = labels;

// ---- the steps: their ids, their keys in the save, what each asks for ----
out.steps = [];
out.minis = [];
if (CH) Object.keys(CH.sites).forEach(siteId => CH.sites[siteId].stages.forEach(st => {
  const ids = st.steps.map(x => x.id);
  out.steps.push({ site: siteId, stage: st.id, ids, needs: st.needs, optional: !!st.optional, meet: !!st.meet, friend: (CH.stops[siteId] || {}).friend || '' });
  st.steps.forEach(x => {
    if (x.mini) out.minis.push({ at: `${siteId}.${st.id}.${x.id}`, mini: x.mini, subject: x.subject, data: x.data || {} });
    if (x.encounter) x.encounter.ways.forEach(w => { if (w.mini) out.minis.push({ at: `${siteId}.${st.id}.${x.id}.way`, mini: w.mini, subject: w.subject || 'numbers', data: w.data || {} }); });
  });
}));
// the decisions at each site: its choices and its encounters (each with outcomes the story remembers)
out.decisions = {};
if (CH) Object.keys(CH.sites).forEach(siteId => {
  const all = CH.sites[siteId].stages.flatMap(st => st.steps);
  out.decisions[siteId] = { choices: all.filter(x => x.choice).map(x => x.id), encounters: all.filter(x => x.encounter).map(x => x.id) };
});
out.encounters = [];
if (CH) Object.keys(CH.sites).forEach(siteId => CH.sites[siteId].stages.forEach(st => st.steps.forEach(x => {
  if (!x.encounter) return;
  const f = F.byId(x.encounter.who);
  out.encounters.push({ at: `${siteId}.${st.id}.${x.id}`, who: x.encounter.who, cast: !!f, temper: f ? f.temper : '', ways: x.encounter.ways.map(w => (w.trait ? 'trait' : w.friend ? 'friend' : w.item ? 'item' : w.mini ? (w.kind ? 'kind+' + w.mini : w.mini) : w.kind ? 'kind' : '?')),
    open: x.encounter.ways.some(w => w.kind || w.mini), thens: x.encounter.ways.map(w => w.then), outcomes: Object.keys(x.encounter.outcomes) });
})));

// ---- the crimes: made at every level for every culprit, each sound, each solved by its clues alone ----
out.crimes = {};
(CH ? CH.crimes : []).forEach(id => {
  const def = Wd.CRIMES[id];
  const row = { title: def && def.title, stamp: def && def.stamp, suspects: def && def.suspects, sources: def && def.sources, made: 0, valid: 0, solved: 0, culprits: {}, texts: [], confess: [] };
  for (let level = 3; level <= 14; level++) {
    for (let s = 1; s <= 24; s++) {
      let c = null;
      const culprit = def.suspects[s % def.suspects.length];          // each suspect the culprit in turn
      try { c = Wd.make({ suspects: def.suspects, sources: def.sources, crime: id, level, culprit, rng: seeded(s * 977 + level * 31 + id.length) }); } catch (e) { bad(`${id} ${level} ${s}: make threw`, String(e)); continue; }
      if (c.culprit !== culprit) bad(`${id}: the culprit asked for was not the one made`, [culprit, c.culprit]);
      row.made += 1;
      if (c && Wd.valid(c)) row.valid += 1;
      const solved = (() => { try { return Wd.solve(c); } catch (e) { return null; } })();
      if (Array.isArray(solved) ? solved.length === 1 && solved[0] === c.culprit : solved === c.culprit) row.solved += 1;
      row.culprits[c.culprit] = (row.culprits[c.culprit] || 0) + 1;
      if (s <= 2) c.clues.forEach(k => row.texts.push(k.text));
    }
  }
  (def.suspects || []).forEach(sid => row.confess.push(def.confess[sid], def.said[sid][0], def.said[sid][1]));
  out.crimes[id] = row;
});
out.dealt = (() => {
  const S = Object.assign(Q.newSave(), { chapter: 4 });
  const seen = [];
  for (let i = 0; i < 4; i++) { const c = Q.dealCrime ? Q.dealCrime(S, CH, Wd.CRIMES, seeded(5 + i)) : null; seen.push(c); }
  return seen;
})();

// ---- the pin pad's codes, by level ----
out.pin = { levels: {}, notes: L.NOTES, score: [L.scoreOf(0, false), L.scoreOf(1, false), L.scoreOf(3, false), L.scoreOf(9, false), L.scoreOf(0, true)], lines: {} };
for (let level = 3; level <= 14; level++) {
  const row = { ways: new Set(), lengths: new Set(), lo: 99, hi: -1, keysOk: true, repeats: 0 };
  for (let s = 1; s <= 300; s++) {
    const c = L.codeFor(level, seeded(s * 13 + level));
    row.ways.add(c.way); row.lengths.add(c.digits.length);
    c.digits.forEach((d, i) => { row.lo = Math.min(row.lo, d); row.hi = Math.max(row.hi, d); if (!c.keys.includes(d)) row.keysOk = false; if (i && d === c.digits[i - 1]) row.repeats += 1; });
  }
  out.pin.levels[level] = { ways: [...row.ways], lengths: [...row.lengths], lo: row.lo, hi: row.hi, keysOk: row.keysOk, repeats: row.repeats };
}
Object.keys(L.LINES).forEach(k => { out.pin.lines[k] = { count: V.count(L.LINES[k]), ways: V.expand(L.LINES[k]) }; });

// ---- its places and hat on a pretend canvas, its critters drawn, its map ----
const pretend = () => {
  const calls = { n: 0, bad: [] };
  const target = {};
  const c = new Proxy(target, {
    get: (t, k) => {
      if (k === 'calls') return calls;
      if (k in t) return t[k];
      if (typeof k !== 'string') return undefined;
      return (...a) => { calls.n += 1; if (a.some(x => typeof x === 'number' && !Number.isFinite(x))) calls.bad.push(k); return { addColorStop() {} }; };
    },
    set: (t, k, v) => { t[k] = v; return true; },
  });
  return c;
};
out.places = {};
Object.keys(CH ? CH.places : {}).forEach(id => {
  const p = B.PLACES[id], whens = id === 'c4-labin' ? ['lit', 'dark', 'glow', 'flooded', 'tele'] : ['afternoon', 'sunset', 'starry'];
  out.places[id] = whens.map(when => {
    const c = pretend();
    let threw = '';
    try { p.back(c, 800, 600, when); if (p.live) [0, 0.4, 2.7].forEach(t => p.live(c, 800, 600, t, when)); if (p.front) p.front(c, 800, 600, 1, when); } catch (e) { threw = String(e); }
    return { when, calls: c.calls.n, bad: c.calls.bad, threw, water: p.water || null };
  });
});
out.hat = (() => { const c = pretend(); let threw = ''; try { B.HATS.goggles.draw(c, 1.2); } catch (e) { threw = String(e); } return { calls: c.calls.n, bad: c.calls.bad, threw, name: B.HATS.goggles.name }; })();
out.critters = Object.keys(B.FIGURES).filter(id => id.startsWith('critter-')).map(id => {
  const f = B.FIGURES[id];
  let svg = '';
  try { svg = f.svg(256); } catch (e) { svg = 'threw ' + e; }
  return { id, name: f.name, short: f.short, svg: svg.slice(0, 160), length: svg.length, xmlns: /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(svg), sized: /width="240" height="240"/.test(svg) };
});
out.map = (() => { try { const s = CH.mapArt(CH.routes, Q.MAP_KIT); return { length: s.length, title: /Deep Woods/.test(s), undefinedIn: /undefined|NaN/.test(s), paths: (s.match(/stroke-dasharray="2 12"/g) || []).length }; } catch (e) { return { threw: String(e) }; } })();
out.routes = CH ? Object.keys(CH.routes) : [];
out.stops = CH ? CH.stops : {};
out.cast = ['orangpendek', 'mawas', 'almas', 'mapinguari', 'nandibear', 'tatzelwurm', 'thunderbird', 'ozarkhowler', 'yowie'].map(id => {
  const f = F.byId(id);
  return { id, there: !!f, active: !!(f && F.isActive && F.isActive(id)), temper: f ? f.temper : '', traits: f ? f.traits : [] };
});
out.items = CH ? Object.keys(CH.items).map(id => Object.assign({ id }, B.ITEMS[id])) : [];
out.party = CH ? CH.party : [];
out.end = CH ? CH.end : {};
out.figuresKnown = Object.keys(B.FIGURES);
process.stdout.write(JSON.stringify(out));
