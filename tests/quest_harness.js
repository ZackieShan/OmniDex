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
load('vary.js');
load('questbook.js');
load('questch1.js');
load('questch2.js');
load('questlab.js');                                        // (Chapter 4's pin pad: what its lines and its tune say)
load('questch3.js');
load('questch4.js');
vm.runInThisContext(fs.readFileSync(path.join(__dirname, 'quest_practice.js'), 'utf8'), { filename: 'quest_practice.js' });   // (the tests' own chapter)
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

// ---- sites and stages: where an agent can go, for saves of every part ----
const C2 = B.CHAPTERS[2];
const saveAt = (ch, done, part, extra) => Object.assign(Q.newSave(), { hero: { name: 'Agent Pip' }, chapter: ch.n, part: part || 'map',
  done: Object.assign({ [ch.id + '-prologue']: true }, done || {}) }, extra || {});
const where = (S, ch) => Object.assign(Object.fromEntries(ch.order.map(id => [id, Q.siteState(S, ch, id).state])),
  { finale: Q.finaleReady(S, ch), next: Q.nextStop(S, ch), stage: Object.fromEntries(ch.order.map(id => [id, (Q.siteState(S, ch, id).stage || {}).id || null])) });
out.legacy = {
  shape: [C1, C2].map(ch => ({ order: ch.order, sites: Object.fromEntries(ch.order.map(id => [id, ch.sites[id].stages.map(st => ({ id: st.id, needs: st.needs, steps: st.steps.map(x => x.id), meet: !!st.meet }))])), crimes: ch.crimes })),
  c1: {
    start: where(saveAt(C1, {}, 'prologue'), C1),
    forestHalf: where(saveAt(C1, { 'c1-forest-read': true }, 'forest'), C1),
    forestMet: where(saveAt(C1, { 'c1-forest-read': true, 'c1-forest-bridge': true, 'c1-forest-meet': true }, 'lake'), C1),
    lakeHalf: where(saveAt(C1, { 'c1-forest-meet': true, 'c1-lake-count': true }, 'lake'), C1),
    allMet: where(saveAt(C1, { 'c1-forest-meet': true, 'c1-lake-meet': true, 'c1-fair-meet': true }, 'treehouse'), C1),
    finale: where(saveAt(C1, { 'c1-forest-meet': true, 'c1-lake-meet': true, 'c1-fair-meet': true, 'c1-finale-whistle': true }, 'finale'), C1),
    closed: where(saveAt(C1, { 'c1-forest-meet': true, 'c1-lake-meet': true, 'c1-fair-meet': true }, 'done'), C1),
    newKeys: where(saveAt(C1, { 'c1-forest-s1': true, 'c1-lake-s1': true }, 'map'), C1),
  },
  c2: {
    start: where(saveAt(C2, {}, 'prologue'), C2),
    mountain: where(saveAt(C2, { 'c2-desert-meet': true, 'c2-mountain-stars': true }, 'mountain'), C2),
    moonHalf: where(saveAt(C2, { 'c2-desert-meet': true, 'c2-mountain-meet': true, 'c2-moon-countdown': true }, 'moon'), C2),
    allMet: where(saveAt(C2, { 'c2-desert-meet': true, 'c2-mountain-meet': true, 'c2-moon-meet': true }, 'treehouse'), C2),
  },
  // the first step not yet done in a half-played stage: where the agent picks up
  resume: (() => {
    const S = saveAt(C1, { 'c1-forest-meet': true, 'c1-lake-count': true }, 'lake');
    const st = Q.siteState(S, C1, 'lake').stage;
    return st.steps.find(x => !S.done[Q.KEYS.step(C1, 'lake', st, x.id)]).id;
  })(),
};
// a chapter of the new kind: two sites open at once, a stage waiting for one elsewhere, one waiting for a choice
const T = B.shape({
  id: 'c9', n: 9, title: 'Practice', home: 'treehouse', party: ['raccoon'],
  stops: { treehouse: { name: 'The Clubhouse', x: 300, y: 548 }, meadow: { name: 'The Meadow', x: 128, y: 366 }, pond: { name: 'The Pond', x: 300, y: 160 }, cave: { name: 'The Cave', x: 472, y: 366 } },
  sites: {
    meadow: { stages: [{ steps: [{ id: 'hello', say: 'Hello.' }] }, { needs: ['pond.s1'], steps: [{ id: 'more', say: 'More.' }] }] },
    pond: { stages: [{ steps: [{ id: 'wave', say: 'A wave.' }] }] },
    cave: { stages: [{ needs: ['goats=help'], optional: true, locked: 'Not until you help the goats.', steps: [{ id: 'in', say: 'In we go.' }] }] },
  },
});
const T0 = () => Object.assign(Q.newSave(), { hero: { name: 'Agent Pip' }, chapter: 9, part: 'map', done: { 'c9-prologue': true } });
const doneT = (S, ...stages) => { stages.forEach(ref => { const [site, id] = ref.split('.'); S.done[`c9-${site}-${id}`] = true; }); return S; };
out.practice = {
  shape: { order: T.order, ids: Object.fromEntries(T.order.map(id => [id, T.sites[id].stages.map(st => st.id)])), crimes: T.crimes },
  fresh: where(T0(), T),
  meadowFirst: where(doneT(T0(), 'meadow.s1'), T),
  pondFirst: where(doneT(T0(), 'pond.s1'), T),
  both: where(doneT(T0(), 'meadow.s1', 'pond.s1'), T),
  allButCave: where(doneT(T0(), 'meadow.s1', 'pond.s1', 'meadow.s2'), T),
  goats: (() => { const S = T0(); Q.setFlags(S, T, { goats: 'help' }); return Object.assign(where(S, T), { flags: S.flags }); })(),
  keys: { stage: Q.KEYS.stage(T, 'meadow', T.sites.meadow.stages[1]), step: Q.KEYS.step(T, 'meadow', T.sites.meadow.stages[1], 'more'),
    first: Q.KEYS.step(T, 'meadow', T.sites.meadow.stages[0], 'hello'), meet: Q.KEYS.meet(T, 'meadow', T.sites.meadow.stages[1]) },
};
// every condition, for an agent with a few things to its name
const H = Object.assign(T0(), { friends: ['bigfoot'], items: ['apple'], met: ['skunkape'], done: { 'c9-prologue': true, 'c9-pond-s1': true },
  flags: { 'c9-goats': 'help', 'c9-brave': true, 'c1-other': true }, case: { crime: 'map', clues: [{ id: 'k1', from: 'scene' }, { id: 'k2', from: 'bigfoot' }] }, clues: ['k1'] });
const when = c => Q.holds(c, H, T);
out.holds = {
  yes: ['', null, true, [], 'pond.s1', 'goats', 'goats=help', 'brave', 'friend:bigfoot', 'item:apple', 'met:skunkape', 'trait:paws', 'clue:scene', 'crime:map',
    '!meadow.s1', '!goats=no', ['goats', 'brave'], { any: ['nope', 'brave'] }, { all: ['goats', 'brave'] }, { not: 'nope' }].map(when),
  no: [false, 'meadow.s1', 'nope', 'goats=no', 'other', 'friend:nessie', 'item:pear', 'met:yeti', 'trait:fly', 'clue:bigfoot', 'crime:muffins', '!brave',
    ['goats', 'nope'], { any: ['nope', 'nada'] }, { weird: 1 }, 'meadow.s9', 'odd:thing'].map(when),
  text: [Q.pickText('Plain.', H, T), Q.pickText(['A.', 'B.'], H, T), Q.pickText([{ if: 'nope', say: 'No.' }, { if: 'brave', say: 'Brave!' }, { say: 'Else.' }], H, T),
    Q.pickText([{ if: 'nope', say: 'No.' }, { say: 'Else.' }], H, T), Q.pickText({ if: 'nope', say: 'No.' }, H, T), Q.pickText(null, H, T)],
};

// ---- the practice chapter, every chapter, and a broken one: what is wrong, as a writer would hear it ----
const PR = B.shape(Object.assign({}, globalThis.QuestPractice));
out.checks = { practice: Q.checkChapter(PR), chapters: Object.values(B.CHAPTERS).map(ch => [ch.id, Q.checkChapter(ch)]) };
out.checks.broken = Q.checkChapter(B.shape({ id: 'c8', n: 8, home: 'treehouse', stops: { treehouse: {}, a: {} }, sites: {
  a: { stages: [{ steps: [
    { id: 'one', choice: { ask: 'Hm?', options: [{ id: 'x', label: 'X' }] } },
    { id: 'two', encounter: { who: 'skunkape', ways: [{ item: 'apple', label: 'Apple', then: 'nowhere' }], outcomes: {} } },
    { id: 'two', say: 'Again.' },
    { id: 'three', sets: 'BadFlag', say: 'A flag the save cannot keep.' },
    { id: 'a-step-with-a-name-far-too-long-to-keep', say: 'Too long.' },
    { id: 'four', take: 'moonrock', say: 'A thing nobody has.' },
  ] }, { needs: ['missing', 'b.s1', 'a.s9'], steps: [] }, { travel: 'nowhere', steps: [] }] },
  b: { stages: [{ steps: [] }] },
} }));
// an encounter's ways: in their order, which can be taken, and by whom
const E = PR.sites.pond.stages[0].steps[0].encounter;
const W0 = Object.assign(Q.newSave(), { hero: { name: 'Agent Pip' } });
const wayList = (S, ch, enc) => Q.waysOf(enc || E, S, ch || PR).map(x => [x.kind, x.ok, x.helper]);
out.ways2 = {
  none: wayList(W0),
  some: wayList(Object.assign(Q.newSave(), { hero: { name: 'Agent Pip' }, friends: ['nessie'], items: ['apple'] })),
  paws: wayList(W0, Object.assign({}, PR, { party: ['raccoon'] }), { ways: [{ kind: true, label: 'K', then: 'a' }, { trait: 'paws', label: 'P', then: 'a' }, { trait: 'fly', label: 'F', then: 'a' }] }),
};
out.practiceShape = { order: PR.order, sites: Object.fromEntries(PR.order.map(id => [id, PR.sites[id].stages.map(st => st.id)])), finaleNeeds: PR.finaleNeeds };
out.practiceShape.moves = {                                  // a stage that travels when it ends; the things its steps give (+) and take back (-)
  travel: PR.order.flatMap(id => PR.sites[id].stages.filter(st => st.travel).map(st => `${id}.${st.id}>${st.travel}`)),
  things: PR.order.flatMap(id => PR.sites[id].stages.flatMap(st => st.steps.filter(x => x.give || x.take).map(x => `${id}.${st.id}.${x.id}:${x.give ? '+' + x.give : ''}${x.take ? '-' + x.take : ''}`))),
};

// ---- crimes: each time a chapter is played, one not dealt yet comes first ----
const ch3 = { id: 'c7', crimes: ['muffins', 'map', 'bell'] };
const dealS = Q.newSave();
out.deals = Array.from({ length: 7 }, () => Q.dealCrime(dealS, ch3, { muffins: 1, map: 1, bell: 1 }, rng));
out.dealt = dealS.dealt.slice();
out.dealUnknown = Q.dealCrime(Q.newSave(), { id: 'c6', crimes: ['nothere'] }, { muffins: 1 }, rng);
out.dealOld = Q.dealCrime(Q.newSave(), { id: 'c1' }, null, rng);

// ---- a line with choices, told from one only to be filled in (a blank before the first bar included) ----
out.hasChoices = ['{It needs: {item}.|You need: {item}.}', '{a|b}', 'Hello {name}.', 'Spell ⟦rocket|it⟧.', '{friend} {waves|smiles}.', 'Plain.'].map(Q.hasChoices);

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
const facts = { name: 'Agent Pip Wobbleton', friend: 'Bigfoot', n: 12, hat: "Detective's cap", player: 'Kid 1', places: 'The Misty Lake and the Night Fair', placesOr: 'the Misty Lake or the Night Fair',
  thing: 'shiny acorn', suspect: 'Mothman', who: 'the Skunk Ape', where: 'the swamps of Florida', item: 'apple' };
const fillIn = text => String(text).replace(/\{(\w+)\}/g, (m, k) => (k in facts ? String(facts[k]) : m));
out.lines = [];
// every way each line can be said (vary.js), and how many ways there are
const V = globalThis.Vary;
out.ways = [];
const said = (where, text) => {
  if (typeof text !== 'string') return;
  const all = V.expand(text, 5000);
  out.ways.push([where, V.count(text), text.length]);
  all.forEach(t => out.lines.push([where, fillIn(t)]));
};
/** A line as a chapter may write it: a string, a list of them, or a list of { if, say } (every one of them). */
const sayAll = (where, v) => {
  if (typeof v === 'string') said(where, v);
  else if (Array.isArray(v)) v.forEach(x => sayAll(where, x));
  else if (v && typeof v === 'object' && (v.say !== undefined || v.text !== undefined)) sayAll(where, v.say !== undefined ? v.say : v.text);
};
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
  [PR.first, PR.again, PR.look, PR.off].concat(PR.brief).forEach(t => sayAll(pre + 'prologue', t));
  Object.keys(CH.sites).forEach(stop => {                     // every site, every stage (a stage s1 under the stop's own name)
    const site = CH.sites[stop];
    sayAll(pre + stop + '.visit', site.visit);
    site.stages.forEach(st => {
      const at = pre + stop + (st.id === 's1' ? '' : '.' + st.id);
      ['arrive', 'arriveLater', 'locked', 'bye'].forEach(k => sayAll(at + '.' + k, st[k]));
      st.steps.forEach(x => {
        ['before', 'after', 'say', 'narrate'].forEach(k => sayAll(at + '.' + x.id, x[k]));
        if (x.choice) { sayAll(at + '.' + x.id + '.ask', x.choice.ask); (x.choice.options || []).forEach(o => sayAll(at + '.' + x.id + '.' + o.id, o.say)); }
        if (x.encounter) {
          const E = x.encounter;
          sayAll(at + '.' + x.id + '.intro', E.intro); sayAll(at + '.' + x.id + '.says', E.says);
          (E.ways || []).forEach((w, i) => sayAll(at + '.' + x.id + '.way' + i, w.say));
          Object.keys(E.outcomes || {}).forEach(k => sayAll(at + '.' + x.id + '.' + k, E.outcomes[k].say));
        }
      });
      if (st.meet) {
        ['peek', 'again', 'tell', 'token', 'bye'].forEach(k => sayAll(at + '.meet.' + k, st.meet[k]));
        Object.keys(st.meet.deeds || {}).forEach(d => sayAll(at + '.deed.' + d, st.meet.deeds[d][0]));       // (the friend's own reply is said in the screen's voice)
      }
    });
  });
  sayAll(pre + 'robodad', CH.robodad.prof);
  Object.keys(CH.finale).forEach(k => sayAll(pre + 'finale.' + k, CH.finale[k]));
  sayAll(pre + 'mapFirst', CH.mapFirst);
  Object.keys(CH.mapNext || {}).forEach(k => sayAll(pre + 'mapNext.' + k, CH.mapNext[k]));
  Object.keys(CH.says || {}).forEach(k => sayAll(pre + 'says.' + k, CH.says[k]));
});

// ---- meeting the friends ----
const meetsOf = CH => CH.order.flatMap(stop => CH.sites[stop].stages.filter(st => st.meet).map(st => [stop, st]));
out.meet = meetsOf(C1).map(([stop, st]) => {
  const m = st.meet;
  return { stop, friend: st.friend || C1.stops[stop].friend, favourite: m.favourite, deeds: Object.keys(m.deeds), pairs: Object.values(m.deeds).every(p => Array.isArray(p) && p.length === 2 && p.every(x => typeof x === 'string' && x.length > 3)) };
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
out.routes = legs.map(([a, b]) => [a, b, !!Q.routeOf(a, b, C1.routes), !!Q.routeOf(b, a, C1.routes)]);      // (Chapter 1's own paths)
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
out.raccoon = Object.fromEntries(Object.keys(B.RACCOON).map(k => [k, typeof B.RACCOON[k] === 'string' ? V.expand(B.RACCOON[k]) : B.RACCOON[k]]));   // (every way each is said)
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
    legacy: !!CH.quests, paths: Object.keys(CH.routes || {}),          // (written the first way, its stops walked in order; or the new, in any order)
    friends: CH.order.map(s => CH.stops[s].friend), known: CH.order.map(s => !!(FR && FR.byId(CH.stops[s].friend))),
    tokens: CH.order.map(s => CH.stops[s].token).filter(Boolean), endHat: CH.end.hat, endItem: CH.end.item,
    suspects: CH.suspects, sources: CH.sources || null, crime: CH.crime || null, party: CH.party || null,
    challenges: B.challengesOf(CH).map(c => ({ key: c.key, mini: c.mini, subject: c.subject, stop: c.stop, data: c.data || null })),
    robodadLeg: CH.robodad.leg, riddleLegs: CH.riddles.legs, favourites: meetsOf(CH).map(([, st]) => st.meet.favourite),
    deeds: meetsOf(CH).map(([, st]) => Object.keys(st.meet.deeds)), tune: CH.tune || 'whistle',
  };
});
out.plural = B.PLURAL;
out.chapterHappen = Object.values(B.CHAPTERS).map(CH => [CH.id, CH.happen || {}]);
out.chapterPicks = (() => { const seen = new Set(); for (let i = 0; i < 400; i++) seen.add(B.happening('block', [], rng, (B.CHAPTERS[2].happen || {}).block).id); return [...seen]; })();

// (last: what a chapter brings is added to the book, so nothing above sees it)
// ---- what a chapter may bring of its own ----
const hatCanvas = () => { const calls = []; const c = new Proxy({}, { get: (t, k) => (k === 'calls' ? calls : (typeof k === 'string' ? (...a) => { calls.push(k); return { addColorStop() {} }; } : undefined)), set: () => true }); return c; };
const hooks = {};
const refuse = fn => { try { fn(); return 'taken'; } catch (e) { return 'refused'; } };
hooks.refused = [refuse(() => B.addPlace('Bad Id', { back() {} })), refuse(() => B.addPlace('dreamtest', {})), refuse(() => B.addFigure('x1', { name: 'X' })),
  refuse(() => B.addHat('hat1', { name: 'Odd hat' })), refuse(() => B.addItem('item1', { name: 'No icon' }))];
B.addPlace('testglade', { back(c, w, h, when) { c.fillRect(0, 0, w, h); }, water: 0.7 });
B.addFigure('testsprite', { name: 'The Test Sprite', short: 'the Test Sprite', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>', moves: 'fly', size: 0.4, plural: false });
B.addFigure('testflock', { name: 'The Test Flock', draw(c, x, y, h) { c.fillRect(x, y - h, 4, h); }, plural: true });
B.addHat('testcap', { name: 'Dream cap', draw(c, t) { c.fillRect(-16, -20, 32, 20); } });
B.addItem('testjar', { icon: '🍯', name: 'Jar of colors', use: 'Paints a gray thing', keep: true });
const hatPen = hatCanvas(); B.drawHat(hatPen, 'testcap', 0);
const shaped = B.shape({ id: 'c7', n: 7, home: 'treehouse', stops: { treehouse: {} }, sites: {},
  voices: { testbird: { who: 'she', pitch: 1.4, rate: 1 }, storyteller: { who: 'he', pitch: 0.1, rate: 2 } }, plural: ['testbirds'],
  places: { testcloud: { back() {} } }, figures: { testowl: { name: 'The Test Owl', draw() {} } }, hats: { testcrown: { name: 'Cloud crown', draw() {} } }, items: { testbell: { icon: '🔔', name: 'Dream bell' } } });
const bank = [{ id: 'dreamriddle', level: 5, q: 'I am a test riddle. What am I?', a: ['🧪', 'A test'], no: [['🍎', 'An apple'], ['🐶', 'A dog']] }];
const asked = new Set(); for (let i = 0; i < 200; i++) asked.add(B.riddleFor(6, [], rng, bank).id);
Object.assign(hooks, {
  place: !!B.PLACES.testglade && Q.ownPlace('testglade') === B.PLACES.testglade && Q.ownPlace('forest') === null,
  figure: !!Q.figureOf('testsprite') && Q.figureOf('bigfoot') === null, plural: B.PLURAL.includes('testflock') && !B.PLURAL.includes('testsprite'),
  hat: B.HATS.testcap.say === 'A dream cap.' && hatPen.calls.includes('fillRect'), item: B.ITEMS.testjar.keep === true && B.ITEMS.testjar.say === 'A jar of colors.',
  carried: { voice: B.VOICES.testbird && B.VOICES.testbird.pitch, storyteller: B.VOICES.storyteller.who, plural: B.PLURAL.includes('testbirds'),
    place: !!B.PLACES.testcloud, figure: !!B.FIGURES.testowl, hat: !!B.HATS.testcrown, item: !!B.ITEMS.testbell, same: shaped.id },
  riddles: { theirs: asked.has('dreamriddle'), ours: [...asked].some(id => id !== 'dreamriddle') },
});
const K = Q.MAP_KIT;
hooks.kit = { paper: K.paper("The Dream Map", '#5f3dc4'), paths: K.paths({ 'a>b': 'M0 0 L 10 10', 'b>c': 'M10 10 L 20 20' }), compass: K.compass(), tree: K.tree(10, 20, 1),
  hill: K.hill(84, 128, 62, 74, true), stars: K.stars([[1, 2, 3]]), esc: K.esc('<b>"x"</b>'), band: K.band('#000', 200) };
hooks.woods = Q.mapArt('c1', Object.assign({ 'treehouse>swamp': 'M300 548 L 60 560' }, Q.ROUTES));
out.hooks = hooks;

process.stdout.write(JSON.stringify(out));
