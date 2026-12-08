// Runs static/js/fieldbook.js and fieldguide.js outside a browser and prints, as JSON, what Field Guide
// knows, every round it deals in many games at every level, every line it can say, and every picture it
// draws. Used by tests/test_fieldguide.py, which checks it all against facts of its own.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const js = name => fs.readFileSync(path.join(__dirname, '..', 'static', 'js', name), 'utf8');
globalThis.window = globalThis;
const registered = [];
globalThis.QuizDex = { register: g => registered.push(g) };
vm.runInThisContext(js('fieldbook.js'));
vm.runInThisContext(js('fieldguide.js'));
const B = globalThis.FieldBook, A = globalThis.FieldGuideArt;

// a random that is the same every run
function seeded(seed) {
  let h = (seed * 2654435761) >>> 0 || 1;
  return () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return (h % 1000003) / 1000003; };
}

const out = { errors: [], rounds: [], lines: [], pictures: {}, kinds: {} };
const bad = (what, detail) => out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail).slice(0, 300)));
const heard = new Set();
const said = (where, text) => { if (typeof text === 'string' && text && !heard.has(text)) { heard.add(text); out.lines.push([where, text]); } };
const pics = new Set();
const ids = list => (list || []).map(x => x.id);

// ---- what it knows ----
out.book = {
  animals: B.ANIMALS.map(a => ({ id: a.id, diet: a.diet, eyes: a.eyes, foods: a.foods, from: a.from, one: a.one, many: a.many, pic: a.pic })),
  foods: B.FOODS, things: B.THINGS, chains: B.CHAINS, strays: B.STRAYS, decomposers: B.DECOMPOSERS,
  rocks: B.ROCKS, kinds: Object.keys(B.KINDS), mohs: B.MOHS, tools: B.TOOLS, metals: B.METALS, metalQs: B.METAL_QS,
  cycle: B.CYCLE.map(s => s.id), turns: B.TURNS, magnetic: B.MAGNETIC, notMagnetic: B.NOT_MAGNETIC,
  living: B.LIVING, stones: B.STONES, handsOn: B.HANDS_ON, notForPlantEaters: B.NOT_FOR_PLANT_EATERS, notForMeatEaters: B.NOT_FOR_MEAT_EATERS,
  journal: B.journal(),
};
out.game = registered.map(g => ({ id: g.id, title: g.title, icon: g.icon, subject: g.subject, min: g.min, max: g.max, steps: g.steps, blurb: g.blurb, start: typeof g.start }));
Object.entries(B.SAYS).forEach(([k, t]) => said('says.' + k, t));
B.ANIMALS.forEach(a => said('animal.' + a.id, a.says));
Object.values(B.ROCKS).forEach(r => said('rock', r[3]));
Object.values(B.METALS).forEach(m => said('metal', m[2]));
Object.values(B.KINDS).forEach(k => said('kind', k.how));
['animals', 'chains', 'rocks'].forEach(k => out.book.journal[k].forEach(e => { said('journal.' + e.id, e.fact); pics.add(e.pic); }));
B.CHAINS.forEach(c => said('chain.' + c.id, B.chainSaid(c)));

// ---- the rounds of many games, at every level, for each half and both ----
const GAMES = Number(process.argv[2] || 40);
let seed = 1;
for (let level = 3; level <= 14; level++) {
  for (const half of ['living', 'rocks', 'both']) {
    for (let g = 0; g < GAMES; g++) {
      let rounds;
      try { rounds = B.deal(level, half, { rng: seeded(seed++) }); } catch (e) { bad(`deal ${level} ${half}`, String(e)); continue; }
      if (rounds.length !== 8) bad('a game is eight rounds', [level, half, rounds.length]);
      rounds.forEach((r, n) => {
        const k = `${B.band(level)}:${r.kind}`;
        out.kinds[k] = (out.kinds[k] || 0) + 1;
        ['ask', 'praise', 'miss'].forEach(f => said(r.kind + '.' + f, r[f]));
        (r.choices || []).concat(r.items || [], r.baskets || [], r.tray || []).forEach(c => { said(r.kind + '.name', c.name); if (c.pic) pics.add(c.pic); });
        (r.items || []).forEach(it => said(r.kind + '.why', it.why));
        (r.links || []).concat(r.chain || [], r.ring || []).forEach(c => { if (c.pic) pics.add(c.pic); });
        [r.show, r.also].forEach(x => { if (x) { if (x.pic) pics.add(x.pic); if (x.name) said(r.kind + '.show', x.name); } });
        out.rounds.push({
          level, half, n, game: `${level}:${half}:${g}`, kind: r.kind, part: r.half, skill: r.skill, item: r.item, ask: r.ask, answer: r.answer === undefined ? null : r.answer,
          choices: ids(r.choices), labels: (r.choices || []).map(c => c.label), pics: (r.choices || []).map(c => c.pic),
          items: (r.items || []).map(it => [it.id, it.answer, it.item]), baskets: ids(r.baskets),
          links: ids(r.links), tray: ids(r.tray), stray: r.stray || '', chain: ids(r.chain), ring: ids(r.ring), gap: r.gap === undefined ? null : r.gap, arrow: r.arrow === undefined ? null : r.arrow,
          show: r.show ? r.show.id || r.show.pic : null, flecks: r.flecks || 0, sees: B.sees(r),
        });
      });
    }
  }
}

// ---- what was missed comes back more often ----
const count = (marks, item) => {
  let n = 0;
  for (let g = 0; g < 300; g++) B.deal(7, 'living', { rng: seeded(90000 + g), marks }).forEach(r => { if (r.item === item) n += 1; });
  return n;
};
out.missed = { plain: count({}, 'food:koala'), missed: count({ nature: { 'food:koala': { right: 0, wrong: 4, streak: 0 } } }, 'food:koala'),
  known: count({ nature: { 'food:koala': { right: 6, wrong: 0, streak: 4 } } }, 'food:koala') };

// ---- every picture it draws ----
pics.forEach(key => { out.pictures[key] = A.pic(key); });
out.again = { granite: [A.pic('rock:granite'), A.pic('rock:granite')], seal: [A.pic('draw:seal'), A.pic('draw:seal')] };

process.stdout.write(JSON.stringify(out));
