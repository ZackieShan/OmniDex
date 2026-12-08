// Runs static/js/genes.js and static/js/mutants.js outside a browser and prints, as JSON, what
// tests/test_mutants.py checks: the kinds and their genes, thousands of babies (do Mendel's
// ratios hold?), every challenge a level deals over many deals (with what is needed to work its
// answer out again in Python), family trees, the mutation ray, the mice on the snowy hill, and
// every creature drawn. Nothing here talks to a network; the games' hub is stood in for.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function define(name, value) { Object.defineProperty(globalThis, name, { value, configurable: true, writable: true }); }
define('window', globalThis);
const registered = [];
define('QuizDex', { register: g => registered.push(g) });
const js = name => fs.readFileSync(path.join(__dirname, '..', 'static', 'js', name), 'utf8');
vm.runInThisContext(`function _esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }`);
vm.runInThisContext(js('genes.js'));
vm.runInThisContext(js('mutants.js'));
const G = globalThis.Genes, M = globalThis.Mutants;

const out = { errors: [] };
const bad = (what, detail) => out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail).slice(0, 300)));

// ---- the game as the hub sees it ----
const game = registered.find(g => g.id === 'mutants');
out.game = game ? { id: game.id, title: game.title, icon: game.icon, subject: game.subject, min: game.min, max: game.max, steps: game.steps, blurb: game.blurb } : null;

// ---- the kinds ----
out.kinds = {};
Object.keys(G.KINDS).forEach(k => {
  const K = G.KINDS[k];
  out.kinds[k] = { noun: K.noun, nouns: K.nouns, sexes: K.sexes, lab: K.lab, main: K.main,
    genes: K.genes.map(gn => ({ id: gn.id, D: gn.D.l, r: gn.r.l, Dw: gn.D.w, rw: gn.r.w, from: gn.from, fixed: gn.fixed, ray: gn.ray, blend: gn.blend })) };
});
out.labs = G.LABS;
out.names = { monster: G.MONSTER_NAMES, pet: G.PET_NAMES };
out.steps = G.STEPS;

// ---- Mendel's ratios, from many babies ----
const rng = G.seeded(12345);
const many = (p, q, n, look) => { const counts = {}; for (let i = 0; i < n; i++) { const b = G.baby(p, q, rng); const key = look(b); counts[key] = (counts[key] || 0) + 1; } return counts; };
const mk = (k, set) => G.make(k, set, { id: 'x' });
const N = 40000;
out.mendel = {
  n: N,
  carriers: many(mk('monster', { color: 'Dr' }), mk('monster', { color: 'Dr' }), N, b => G.lookOf(G.geneOf('monster', 'color'), b.genes.color)),
  genotypes: many(mk('monster', { color: 'Dr' }), mk('monster', { color: 'Dr' }), N, b => G.keyOf(G.geneOf('monster', 'color'), b.genes.color)),
  testcross: many(mk('monster', { color: 'Dr' }), mk('monster', { color: 'rr' }), N, b => G.lookOf(G.geneOf('monster', 'color'), b.genes.color)),
  pure: many(mk('monster', { color: 'DD' }), mk('monster', { color: 'rr' }), 2000, b => G.keyOf(G.geneOf('monster', 'color'), b.genes.color)),
  peas: many(mk('pea', { shape: 'Dr', seed: 'Dr' }), mk('pea', { shape: 'Dr', seed: 'Dr' }), N, b => G.looks(b).shape + G.looks(b).seed),
  snap: many(mk('snap', { color: 'Dr' }), mk('snap', { color: 'Dr' }), N, b => G.looks(b).color),
  // each copy comes from a parent: never a letter neither parent has
  stray: (() => { let n = 0; for (let i = 0; i < 5000; i++) { const p = mk('gpig', { coat: 'DD', hair: 'rr' }), q = mk('gpig', { coat: 'rr', hair: 'rr' }); const b = G.baby(p, q, rng); if (b.genes.coat.join('') !== 'Bb' || b.genes.hair.join('') !== 'ss') n += 1; } return n; })(),
  sexes: many(mk('fly', {}), mk('fly', {}), 4000, b => b.sex || 'none'),
  chances: {
    BbxBb_r: G.chance(mk('monster', { color: 'Dr' }), mk('monster', { color: 'Dr' }), { color: 'r' }),
    two_rr: G.chance(mk('monster', { color: 'Dr', horns: 'Dr' }), mk('monster', { color: 'Dr', horns: 'Dr' }), { color: 'r', horns: 'r' }),
    snap_mid: G.chance(mk('snap', { color: 'Dr' }), mk('snap', { color: 'Dr' }), { color: 'mid' }),
  },
};

// ---- every challenge a level deals: kept small, with what it takes to work the answer out again ----
const plain = c => (c ? { kind: c.kind, id: c.id || '', name: c.name || '', sex: c.sex || '', genes: c.genes, p: c.p || null, gen: c.gen == null ? null : c.gen } : null);
const SEEDS = Number(process.env.MUTANTS_SEEDS || 60);
out.deals = {};
for (let level = 4; level <= 14; level++) {
  const games = [];
  for (let s = 1; s <= SEEDS; s++) {
    let deal;
    try { deal = G.deal(level, G.seeded(level * 100003 + s)); } catch (e) { bad(`level ${level} seed ${s} would not deal`, String(e)); continue; }
    games.push(deal.map(c => ({
      type: c.type, kind: c.kind, item: c.item, band: c.band, pick: c.pick, show: c.show, genes: c.genes, right: c.right,
      ask: c.ask, before: c.before || '', praise: c.praise, miss: c.miss, fill: !!c.fill, hatch: !!c.hatch, rule: c.rule || '', want: c.want || '',
      choices: c.choices.map(x => ({ id: x.id, text: x.text, say: x.say, num: typeof x.num === 'number' ? x.num : null, pic: plain(x.pic), pics: x.pics ? x.pics.map(plain) : null })),
      parents: (c.parents || []).map(plain), babies: (c.babies || []).map(plain), candidates: (c.candidates || []).map(plain),
      family: c.family ? { people: c.family.people.map(plain), couples: c.family.couples } : null,
      square: c.square || null, square16: c.square16 ? { rows: c.square16.rows, cols: c.square16.cols, genes: c.square16.genes, cells: c.square16.cells } : null,
      herd: c.herd || null,
      isRight: c.pick === 'one' ? c.choices.filter(x => G.isRight(c, x.id)).map(x => x.id) : null,
    })));
  }
  out.deals[level] = games;
}
out.types = G.TYPES;
out.pool = G.POOL.map(band => band.map(([t]) => t));
out.facts = G.FACTS.map(f => ({ from: f[0], to: f[1], id: f[2], ask: f[3], right: f[4], wrong: [f[5], f[6]], why: f[7] }));

// ---- trees in the lab ----
out.trees = {};
['monster', 'pea', 'gpig', 'lab', 'fly'].forEach(k => {
  const levels = {};
  [4, 6, 8, 10, 12, 14].forEach(level => {
    const t = G.newTree(k, level, G.seeded(level));
    levels[level] = { inPlay: G.inPlay(k, level), founders: t.list.map(plain), shown: G.shown(k, level, t.list) };
  });
  // a tree grown as far as it goes
  const t = G.newTree(k, 12, G.seeded(7)), r = G.seeded(9), log = [];
  const pairFor = list => {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      if (!G.KINDS[k].sexes || list[i].sex !== list[j].sex) return [list[i], list[j]];
    }
    return null;
  };
  for (let gen = 0; gen < 3; gen++) {
    const row = G.rowOf(t, gen), pair = pairFor(row);
    if (!pair) { log.push({ gen, none: true }); continue; }
    const got = G.breed(t, pair[0].id, pair[1].id, r);
    log.push({ gen, ok: got.ok, why: got.why || '', babies: got.babies ? got.babies.map(plain) : [] });
  }
  const last = G.rowOf(t, 3), tallPair = pairFor(last);
  const tall = tallPair ? G.breed(t, tallPair[0].id, tallPair[1].id, r) : { ok: false, why: 'tall' };
  const same = G.breed(t, t.list[0].id, t.list[0].id, r);
  let sexes = { ok: true };
  if (G.KINDS[k].sexes) { const two = t.list.filter(c => c.sex === 'f').slice(0, 2); if (two.length === 2) sexes = G.breed(t, two[0].id, two[1].id, r); }
  // a full row: babies until the second row has eight
  const t2 = G.newTree(k, 8, G.seeded(3)), pr = pairFor(t2.list);
  const fills = [];
  for (let i = 0; i < 3; i++) fills.push(G.breed(t2, pr[0].id, pr[1].id, r).ok);
  const comer = G.newcomer(t2, 8, r);
  out.trees[k] = { levels, grown: log, tree: t.list.map(plain), tall: tall.why || '', same: same.why || '', sexes: sexes.why || '', fills, rowFull: G.rowOf(t2, 1).length, newcomer: comer.ok && plain(comer.c) };
});
// what is kept is looked at before it is used
const goodTree = G.newTree('monster', 8, G.seeded(1));
G.breed(goodTree, 'c1', 'c2', G.seeded(2));
const kept = JSON.parse(JSON.stringify(goodTree));
out.plain = {
  same: JSON.stringify(G.plainTree(kept, 'monster')) === JSON.stringify(kept),
  wrongKind: G.plainTree(kept, 'pea'),
  notATree: [G.plainTree(null, 'monster'), G.plainTree('x', 'monster'), G.plainTree({ kind: 'monster', list: 'no' }, 'monster'), G.plainTree({ kind: 'monster', list: [] }, 'monster')],
  badLetters: (() => { const t = JSON.parse(JSON.stringify(kept)); t.list[0].genes.color = ['B', 'X']; t.list[1].genes.horns = ['H']; return G.plainTree(t, 'monster').list.map(c => c.id); })(),
  badRows: (() => { const t = JSON.parse(JSON.stringify(kept)); t.list[2].gen = 7; t.list[3].gen = -1; t.list[4].gen = 'one'; return G.plainTree(t, 'monster').list.map(c => c.id); })(),
  badNames: (() => { const t = JSON.parse(JSON.stringify(kept)); t.list[0].name = '<img src=x>'; t.list[1].name = 'A very long name for a monster indeed'; return G.plainTree(t, 'monster').list.slice(0, 2).map(c => c.name); })(),
  lostParents: (() => { const t = JSON.parse(JSON.stringify(kept)); t.list = t.list.filter(c => c.id !== 'c1'); return G.plainTree(t, 'monster').list.filter(c => c.p).length; })(),
  tooMany: (() => { const t = JSON.parse(JSON.stringify(kept)); for (let i = 0; i < 40; i++) t.list.push(Object.assign({}, t.list[0], { id: 'c' + (100 + i), gen: 0, p: null })); return G.rowOf(G.plainTree(t, 'monster'), 0).length; })(),
};

// ---- the mutation ray ----
out.ray = {};
['monster', 'pea', 'gpig', 'lab', 'fly'].forEach(k => {
  const c = G.make(k, {}, { id: 'z' }), gn = G.rayGene(k);
  const first = G.zap(c, G.seeded(5)), after1 = G.lookOf(gn, c.genes[gn.id]);
  const second = G.zap(c, G.seeded(6)), after2 = G.lookOf(gn, c.genes[gn.id]);
  const third = G.zap(c, G.seeded(7));
  out.ray[k] = { gene: gn.id, first, after1, second, after2, third, zapped: c.zapped };
});
out.ray.snap = G.zap(G.make('snap', {}, { id: 'z' }));

// ---- the mice on the snowy hill ----
let up = 0, all = 0;
const ends = [];
for (let s = 1; s <= 500; s++) {
  const h = G.herd(G.seeded(s));
  if (h.length !== 11 || h.some(y => y.white + y.brown !== 20)) bad('a herd of the wrong size', h);
  if (h[10].white > h[0].white) up += 1;
  if (h[10].white === 20) all += 1;
  ends.push(h[10].white);
}
out.herd = { runs: 500, up, all, mean: ends.reduce((a, x) => a + x, 0) / ends.length, flat: G.herd(G.seeded(3), { white: 0.6, brown: 0.6 }) };

// ---- every creature drawn ----
const combos = k => {
  const genes = G.KINDS[k].genes, out2 = [];
  const keys = genes.map(gn => (gn.blend ? ['DD', 'Dr', 'rr'] : ['DD', 'Dr', 'rr']));
  const walk = (i, set) => {
    if (i === genes.length) { out2.push(Object.assign({}, set)); return; }
    keys[i].forEach(key => { set[genes[i].id] = key; walk(i + 1, set); });
  };
  walk(0, {});
  return out2;
};
out.art = [];
const pickArt = G.seeded(99);
Object.keys(G.KINDS).forEach(k => {
  const list = combos(k);
  list.forEach((set, i) => {
    if (list.length > 40 && pickArt() > 0.33) return;            // (a third of the monsters' 2187, picked at random, is plenty)
    ['f', 'm'].forEach(sex => {
      const c = G.make(k, set, { id: 'a', sex });
      out.art.push({ kind: k, set, sex, svg: M.draw(c) });
    });
  });
  out.art.push({ kind: k, cover: true, svg: M.cover(k) });
});
out.beads = [];
Object.keys(G.KINDS).forEach(k => G.KINDS[k].genes.forEach(gn => ['DD', 'Dr', 'rr'].forEach(key => [false, true].forEach(lt => {
  if (gn.blend) return;
  out.beads.push({ kind: k, gene: gn.id, key, letters: lt, svg: M.beadPair(gn, [key[0] === 'D' ? gn.D.l : gn.r.l, key[1] === 'D' ? gn.D.l : gn.r.l], lt) });
}))));
out.helix = M.helix(220, 96, 2);
out.describe = {
  monster: G.describe(G.make('monster', { color: 'rr', horns: 'DD', eyes: 'rr', glow: 'rr' }), ['color', 'horns', 'eyes']),
  pea: G.describe(G.make('pea', { flower: 'rr', shape: 'rr', seed: 'rr', height: 'rr' }), ['flower', 'shape', 'seed', 'height']),
  gpig: G.describe(G.make('gpig', { coat: 'rr', hair: 'rr', albino: 'rr' }), ['coat', 'hair']),
  lab: [G.describe(G.make('lab', { coat: 'rr' })), G.describe(G.make('lab', { coat: 'DD', yellow: 'rr' }))],
  fly: G.describe(G.make('fly', { wings: 'rr', body: 'rr', eyes: 'rr' }), ['wings', 'body']),
  hidden: [G.hiddenWords(G.make('monster', { color: 'Dr' }), ['color']), G.hiddenWords(G.make('pea', { flower: 'Dr', shape: 'Dr', seed: 'Dr' }), ['flower', 'shape', 'seed']), G.hiddenWords(G.make('monster', { color: 'DD' }), ['color'])],
};

process.stdout.write(JSON.stringify(out));
