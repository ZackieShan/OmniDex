/* OmniDex genes.js — Mutant Maker: how traits are handed down, without a screen.
 *
 * A creature carries two copies of every gene, one from each parent. A copy is written as a
 * letter: a capital for the dominant version, a small letter for the recessive one. The
 * dominant look shows wherever there is a capital, so a recessive look needs two small
 * letters. A baby takes one copy of each gene from each parent, at random. These are the rules
 * Mendel found with his pea plants; two real exceptions (incomplete dominance and
 * codominance) are met at the top levels.
 *
 * This file knows the kinds (made-up monsters, and real teaching examples: Mendel's pea
 * plants, guinea pigs, Labradors and fruit flies), which genes are in play at a level, babies,
 * the mutation ray, family trees (what is kept of one is looked at before it is used), the
 * exact chances of a cross, what a family tree proves about who carries a hidden gene, a mouse
 * family on a snowy hill for natural selection, and the challenges each level deals. It
 * draws nothing: mutants.js is the screen, and tests/mutants_harness.js runs this under Node.
 */
const Genes = (function () {
  'use strict';

  const STEPS = [4, 6, 8, 10, 12];             // where the game changes: one band each
  const ROWS = 4, PER_ROW = 8, LITTER = 4;     // a family tree: four generations, eight a row, four babies at a time
  const ROUNDS = 8;                            // challenges in a game

  const band = level => { let b = 0; STEPS.forEach((s, i) => { if (level >= s) b = i; }); return b; };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const art = w => (/^[aeiou]/i.test(w) ? 'an' : 'a');
  const list = bits => (bits.length <= 1 ? bits.join('') : bits.slice(0, -1).join(', ') + ' and ' + bits[bits.length - 1]);
  const pick = (rng, xs) => xs[Math.floor(rng() * xs.length)];
  const shuffle = (rng, xs) => { const a = xs.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /** A repeatable stream of numbers from 0 to 1, for the tests. */
  function seeded(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ---- the kinds and their genes ----------------------------------------------------------
  // A gene: what it is about; its dominant version (D) and its recessive one (r), each with its
  // letter, its words and the color of its bead; `from`: the level from which the creatures of
  // a lab differ in it (before that they all have two copies of the `fixed` one); `ray`: the
  // gene the mutation ray changes. A `blend` gene has no dominant version: one copy of each
  // gives a look between the two (incomplete dominance) or both at once (codominance).
  const gene = (id, about, D, r, more) => Object.assign({ id, about, D: { l: D[0], w: D[1], ink: D[2] }, r: { l: r[0], w: r[1], ink: r[2] }, from: 99, fixed: 'D', ray: false, blend: '' }, more || {});
  const KINDS = {
    monster: {
      noun: 'monster', nouns: 'monsters', baby: 'baby', babies: 'babies', sexes: false, lab: 'monster', short: 'mo', genes: [
        gene('color', 'body color', ['B', 'blue', '#4ea3ff'], ['b', 'pink', '#ff8fc8'], { from: 4 }),
        gene('horns', 'horn', ['H', 'horns', '#f1dfb8'], ['h', 'no horns', '#9aa3b0'], { from: 6, fixed: 'r' }),
        gene('eyes', 'eye', ['E', 'two eyes', '#ffffff'], ['e', 'one eye', '#ffe27a'], { from: 8 }),
        gene('spots', 'spot', ['S', 'spots', '#7c5cff'], ['s', 'no spots', '#9aa3b0'], { from: 10, fixed: 'r' }),
        gene('wings', 'wing', ['W', 'wings', '#b49cff'], ['w', 'no wings', '#9aa3b0'], { from: 12, fixed: 'r' }),
        gene('tail', 'tail', ['L', 'a long tail', '#7ee0b5'], ['l', 'a curly tail', '#ffb86b'], { from: 12 }),
        gene('glow', 'glow', ['N', 'no glow', '#9aa3b0'], ['n', 'a glow', '#c6ff7a'], { ray: true }),
      ],
    },
    pea: {
      noun: 'pea plant', nouns: 'pea plants', baby: 'baby plant', babies: 'baby plants', sexes: false, lab: 'animal', short: 'pe', genes: [
        gene('flower', 'flower color', ['P', 'purple flowers', '#9b5de5'], ['p', 'white flowers', '#f4f1ea'], { from: 4 }),
        gene('shape', 'seed shape', ['R', 'round seeds', '#e9d96b'], ['r', 'wrinkled seeds', '#bfae4c'], { from: 6 }),
        gene('seed', 'seed color', ['Y', 'yellow seeds', '#f2d64b'], ['y', 'green seeds', '#7cc243'], { from: 8 }),
        gene('height', 'height', ['T', 'tall', '#5fbf5a'], ['t', 'short', '#a6d99a'], { from: 10 }),
        gene('pod', 'pod color', ['G', 'green pods', '#4caf50'], ['g', 'yellow pods', '#f2d64b'], { ray: true }),
      ],
    },
    gpig: {
      noun: 'guinea pig', nouns: 'guinea pigs', baby: 'pup', babies: 'pups', sexes: true, lab: 'animal', short: 'gp', genes: [
        gene('coat', 'fur color', ['B', 'black fur', '#2b2b30'], ['b', 'brown fur', '#8a5a33'], { from: 4 }),
        gene('hair', 'hair', ['S', 'short hair', '#c9a27a'], ['s', 'long hair', '#e8c9a0'], { from: 6 }),
        gene('albino', 'albino', ['C', 'color', '#b07a4a'], ['c', 'albino', '#fbf7f2'], { ray: true }),
      ],
    },
    lab: {
      noun: 'Labrador', nouns: 'Labradors', baby: 'puppy', babies: 'puppies', sexes: true, lab: 'animal', short: 'la', genes: [
        gene('coat', 'fur color', ['B', 'black fur', '#26262b'], ['b', 'chocolate fur', '#6b3e26'], { from: 4 }),
        gene('yellow', 'yellow', ['E', 'not yellow', '#4a4a52'], ['e', 'yellow fur', '#e8c37a'], { from: 12, ray: true }),
      ],
    },
    fly: {
      noun: 'fruit fly', nouns: 'fruit flies', baby: 'baby fly', babies: 'baby flies', sexes: true, lab: 'animal', short: 'fl', genes: [
        gene('wings', 'wing', ['V', 'normal wings', '#cfe8ff'], ['v', 'tiny wings', '#7fa6d1'], { from: 4 }),
        gene('body', 'body color', ['E', 'a tan body', '#c9a46a'], ['e', 'a black body', '#2e2a28'], { from: 6 }),
        gene('eyes', 'eye color', ['R', 'red eyes', '#d9332f'], ['r', 'brown eyes', '#7a4a2a'], { ray: true }),
      ],
    },
    // Cryptid Quest's lab critter, bred in the abandoned lab for the traits that solve its problems. Which copy is
    // dominant is chosen so that the puzzles teach: big ears, webbed feet and the glow are recessive (two carriers
    // must be found), claws and a long neck are dominant (one copy is enough).
    critter: {
      noun: 'lab critter', nouns: 'lab critters', baby: 'baby', babies: 'babies', sexes: false, lab: '', short: 'cr', genes: [
        gene('ears', 'ear', ['E', 'small ears', '#7fd1b9'], ['e', 'big ears', '#ff9fbf'], { from: 3 }),
        gene('claws', 'claw', ['C', 'claws', '#f1dfb8'], ['c', 'soft paws', '#ffc7d6'], { from: 3 }),
        gene('feet', 'foot', ['F', 'plain feet', '#c9a27a'], ['f', 'webbed feet', '#ff9f43'], { from: 3 }),
        gene('glow', 'glow', ['G', 'no glow', '#9aa3b0'], ['g', 'a glow', '#c6ff7a'], { from: 3, ray: true }),
        gene('neck', 'neck', ['N', 'a long neck', '#7ee0b5'], ['n', 'a short neck', '#b8c0cc'], { from: 3 }),
      ],
    },
    // only in the challenges: the two real exceptions, and the mice on the snowy hill
    snap: {
      noun: 'snapdragon', nouns: 'snapdragons', baby: 'baby plant', babies: 'baby plants', sexes: false, lab: '', short: 'sn', genes: [
        gene('color', 'flower color', ['R', 'red', '#e5383b'], ['W', 'white', '#f4f1ea'], { from: 12, blend: 'incomplete', mid: ['pink', '#ff8fab'] }),
      ],
    },
    cattle: {
      noun: 'cow', nouns: 'cattle', baby: 'calf', babies: 'calves', sexes: true, lab: '', short: 'ca', genes: [
        gene('coat', 'coat', ['R', 'red', '#a0432a'], ['W', 'white', '#f4f1ea'], { from: 12, blend: 'co', mid: ['roan', '#c98b7a'] }),
      ],
    },
    mouse: {
      noun: 'mouse', nouns: 'mice', baby: 'baby mouse', babies: 'baby mice', sexes: false, lab: '', short: 'ms', genes: [
        gene('fur', 'fur color', ['B', 'brown fur', '#8a6a4a'], ['b', 'white fur', '#f6f3ee'], { from: 12 }),
      ],
    },
  };
  Object.keys(KINDS).forEach(k => { KINDS[k].id = k; KINDS[k].main = KINDS[k].genes[0].id; });
  const LABS = { monster: ['monster'], animal: ['pea', 'gpig', 'lab', 'fly'] };

  // How the first gene of each kind of the labs is spoken of: its two looks, one creature, a
  // baby, babies, "is pink" / "has white flowers", its beads, its gene, the question about it,
  // and how its babies arrive.
  const beadWord = (big, w) => `${big ? 'a big' : 'a small'} ${w} bead`;
  const beadsWord = (big, w) => `${big ? 'big' : 'small'} ${w} beads`;
  const TALK = {
    monster: { D: 'blue', r: 'pink', label: w => cap(w), a: w => `${art(w)} ${w} monster`, two: w => `Two ${w} monsters`, kid: w => `${art(w)} ${w} baby`, kids: w => `${w} babies`,
      is: w => `is ${w}`, are: w => `are ${w}`, be: w => `be ${w}`, they: w => `they are all ${w}`, bead: beadWord, beads: beadsWord, gene: w => `${w} gene`, what: 'What color is it?',
      came: 'hatched', before: 'Tap the eggs to see their babies!' },
    pea: { D: 'purple', r: 'white', label: w => `${cap(w)} flowers`, a: w => `a pea plant with ${w} flowers`, two: w => `Two pea plants with ${w} flowers`,
      kid: w => `a baby plant with ${w} flowers`, kids: w => `baby plants with ${w} flowers`,
      is: w => `has ${w} flowers`, are: w => `have ${w} flowers`, be: w => `have ${w} flowers`, they: w => `they all have ${w} flowers`, bead: beadWord, beads: beadsWord,
      gene: w => `${w}-flower gene`, what: 'What color are its flowers?', came: 'grew', before: 'Tap the seeds to see them grow!' },
    gpig: { D: 'black', r: 'brown', label: w => cap(w), a: w => `${art(w)} ${w} guinea pig`, two: w => `Two ${w} guinea pigs`, kid: w => `${art(w)} ${w} pup`, kids: w => `${w} pups`,
      is: w => `is ${w}`, are: w => `are ${w}`, be: w => `be ${w}`, they: w => `they are all ${w}`, bead: beadWord, beads: beadsWord, gene: w => `${w} gene`, what: 'What color is its fur?',
      came: 'were born', before: 'Tap each blanket to meet the pups!' },
    lab: { D: 'black', r: 'chocolate', label: w => cap(w), a: w => `a ${w} Labrador`, two: w => `Two ${w} Labradors`, kid: w => `a ${w} puppy`, kids: w => `${w} puppies`,
      is: w => `is ${w}`, are: w => `are ${w}`, be: w => `be ${w}`, they: w => `they are all ${w}`, bead: beadWord, beads: beadsWord, gene: w => `${w} gene`, what: 'What color is its fur?',
      came: 'were born', before: 'Tap each blanket to meet the puppies!' },
    fly: { D: 'normal', r: 'tiny', label: w => `${cap(w)} wings`, a: w => `a fruit fly with ${w} wings`, two: w => `Two fruit flies with ${w} wings`,
      kid: w => `a baby fly with ${w} wings`, kids: w => `baby flies with ${w} wings`,
      is: w => `has ${w} wings`, are: w => `have ${w} wings`, be: w => `have ${w} wings`, they: w => `they all have ${w} wings`,
      bead: (big, w) => `${big ? 'a big' : 'a small'} bead for ${w} wings`, beads: (big, w) => `${big ? 'big' : 'small'} beads for ${w} wings`,
      gene: w => `${w}-wing gene`, what: 'What are its wings like?', came: 'hatched', before: 'Tap the eggs to see the baby flies!' },
  };

  // ---- names ---------------------------------------------------------------------------------
  // Made up, and not anybody's given name.
  const MONSTER_NAMES = ['Blorp', 'Gribble', 'Fuzzwump', 'Snorkel', 'Wobble', 'Zib', 'Plonk', 'Grumbo', 'Squidge', 'Bloop', 'Wumble', 'Nubbin',
    'Splodge', 'Glop', 'Zorp', 'Quib', 'Flub', 'Gloop', 'Snibble', 'Wizzle', 'Bonk', 'Toot', 'Mumble', 'Bumble', 'Jibber', 'Wonk', 'Zonk', 'Blib',
    'Snoot', 'Plop', 'Gonk', 'Scrumble', 'Flumph', 'Grobble', 'Twizzle', 'Splat', 'Blurb', 'Fribble', 'Squonk', 'Wibble', 'Gubble', 'Snorf',
    'Klunk', 'Trundle', 'Floop', 'Zubble', 'Brumble', 'Snizzle'];
  const PET_NAMES = ['Biscuit', 'Pudding', 'Nugget', 'Pickle', 'Waffle', 'Noodle', 'Peanut', 'Button', 'Pebble', 'Sprout', 'Dumpling', 'Crumpet',
    'Toffee', 'Fudge', 'Muffin', 'Bagel', 'Pretzel', 'Truffle', 'Popcorn', 'Cupcake', 'Jellybean', 'Nutmeg', 'Pumpkin', 'Brownie', 'Mochi',
    'Tater', 'Meatball', 'Tofu', 'Scone', 'Churro', 'Wafer', 'Gumdrop', 'Pancake', 'Doughnut', 'Cracker', 'Marshmallow'];
  /** A name for a creature of this kind that this tree has not used yet (pea plants and flies are numbered, as in a real lab). */
  function nameFor(k, taken, n, rng) {
    if (k === 'pea') return 'Plant ' + n;
    if (k === 'fly') return 'Fly ' + n;
    const pool = k === 'monster' ? MONSTER_NAMES : PET_NAMES;
    const free = pool.filter(x => !taken.has(x));
    if (free.length) return pick(rng, free);
    for (let i = 2; ; i++) { const name = pick(rng, pool) + ' ' + i; if (!taken.has(name)) return name; }
  }

  // ---- genes, looks and words ------------------------------------------------------------------
  const kindOf = k => KINDS[k] || null;
  const geneOf = (k, id) => (KINDS[k] ? KINDS[k].genes.find(x => x.id === id) || null : null);
  /** The two letters of a gene, the dominant one first ("Bb"), as a textbook writes them. */
  const letters = (gn, pair) => (pair[0] === gn.D.l || pair[1] !== gn.D.l ? pair[0] + pair[1] : pair[1] + pair[0]);
  /** 'DD', 'Dr' or 'rr': how many dominant copies, whatever the letters. */
  const keyOf = (gn, pair) => { const n = (pair[0] === gn.D.l) + (pair[1] === gn.D.l); return n === 2 ? 'DD' : (n === 1 ? 'Dr' : 'rr'); };
  const pairOf = (gn, key) => [key[0] === 'D' ? gn.D.l : gn.r.l, key[1] === 'D' ? gn.D.l : gn.r.l];
  const lettersOf = (gn, key) => letters(gn, pairOf(gn, key));
  /** How a gene shows: 'D' or 'r', or for a blend gene 'D', 'mid' or 'r'. */
  function lookOf(gn, pair) {
    const n = (pair[0] === gn.D.l) + (pair[1] === gn.D.l);
    if (gn.blend) return n === 2 ? 'D' : (n === 1 ? 'mid' : 'r');
    return n > 0 ? 'D' : 'r';
  }
  function looks(c) { const out = {}; KINDS[c.kind].genes.forEach(gn => { out[gn.id] = lookOf(gn, c.genes[gn.id]); }); return out; }
  /** Does it carry a hidden recessive copy of this gene (one capital, one small letter)? */
  const carries = (c, id) => { const gn = geneOf(c.kind, id); return !!gn && !gn.blend && keyOf(gn, c.genes[id]) === 'Dr'; };
  /** The genes the creatures of a lab differ in at a level (the ray's own gene only where it is in play by itself). */
  const inPlay = (k, level) => KINDS[k].genes.filter(gn => gn.from <= level).map(gn => gn.id);
  /** The genes worth showing for these creatures: those in play, and any in which one of them is not as everybody starts. */
  function shown(k, level, creatures) {
    const on = new Set(inPlay(k, level));
    KINDS[k].genes.forEach(gn => {
      const base = gn.fixed === 'r' ? gn.r.l : gn.D.l;
      if ((creatures || []).some(c => c && c.genes && c.genes[gn.id] && (c.genes[gn.id][0] !== base || c.genes[gn.id][1] !== base))) on.add(gn.id);
    });
    return KINDS[k].genes.map(gn => gn.id).filter(id => on.has(id));
  }

  /** A creature: genes given as 'DD' / 'Dr' / 'rr' (or as two letters); the rest as everybody starts. */
  function make(k, set, extra) {
    const K = KINDS[k], genes = {};
    K.genes.forEach(gn => {
      const want = set ? set[gn.id] : undefined;
      if (Array.isArray(want)) genes[gn.id] = want.slice(0, 2);
      else if (typeof want === 'string') genes[gn.id] = pairOf(gn, want);
      else { const f = gn.fixed === 'r' ? gn.r.l : gn.D.l; genes[gn.id] = [f, f]; }
    });
    const c = Object.assign({ kind: k, genes }, extra || {});
    if (K.sexes && !c.sex) c.sex = 'f';
    if (!K.sexes) delete c.sex;
    return c;
  }
  /** A baby: one copy of every gene from each parent, each picked at random. For animals the first parent is the mom. */
  function baby(p, q, rng, extra) {
    const K = KINDS[p.kind], genes = {};
    K.genes.forEach(gn => { genes[gn.id] = [p.genes[gn.id][rng() < 0.5 ? 0 : 1], q.genes[gn.id][rng() < 0.5 ? 0 : 1]]; });
    const c = Object.assign({ kind: p.kind, genes }, extra || {});
    if (K.sexes) c.sex = rng() < 0.5 ? 'f' : 'm';
    return c;
  }

  /** How a creature looks, in words: "a pink monster with horns and one eye". `on`: the genes to speak of. */
  function describe(c, on) {
    const L = looks(c), has = id => !on || on.indexOf(id) >= 0;
    const withs = bits => (bits.length ? ' with ' + list(bits) : '');
    if (c.kind === 'monster') {
      const bits = [];
      if (has('horns')) bits.push(L.horns === 'D' ? 'horns' : 'no horns');
      if (has('eyes')) bits.push(L.eyes === 'D' ? 'two eyes' : 'one eye');
      if (has('spots')) bits.push(L.spots === 'D' ? 'spots' : 'no spots');
      if (has('wings')) bits.push(L.wings === 'D' ? 'wings' : 'no wings');
      if (has('tail')) bits.push(L.tail === 'D' ? 'a long tail' : 'a curly tail');
      const glow = L.glow === 'r' ? 'glowing ' : '';
      const color = has('color') ? (L.color === 'D' ? 'blue ' : 'pink ') : '';
      const first = glow || color || 'monster';
      return `${art(first)} ${glow}${color}monster${withs(bits)}`;
    }
    if (c.kind === 'pea') {
      const tall = has('height') ? (L.height === 'D' ? 'tall ' : 'short ') : '';
      const seeds = [];
      if (has('shape')) seeds.push(L.shape === 'D' ? 'round' : 'wrinkled');
      if (has('seed')) seeds.push(L.seed === 'D' ? 'yellow' : 'green');
      const bits = [];
      if (has('flower')) bits.push(`${L.flower === 'D' ? 'purple' : 'white'} flowers`);
      if (seeds.length) bits.push(`${seeds.join(' ')} seeds`);
      if (L.pod === 'r' || (on && has('pod'))) bits.push(`${L.pod === 'D' ? 'green' : 'yellow'} pods`);
      return `a ${tall}pea plant${withs(bits)}`;
    }
    if (c.kind === 'gpig') {
      const hair = has('hair') ? withs([L.hair === 'D' ? 'short hair' : 'long hair']) : '';
      if (L.albino === 'r') return `an albino guinea pig${hair}`;
      return `${L.coat === 'D' ? 'a black' : 'a brown'} guinea pig${hair}`;
    }
    if (c.kind === 'lab') return L.yellow === 'r' ? 'a yellow Labrador' : `${L.coat === 'D' ? 'a black' : 'a chocolate'} Labrador`;
    if (c.kind === 'critter') {
      const bits = ['ears', 'claws', 'feet', 'neck'].filter(has).map(id => { const gn = geneOf('critter', id); return L[id] === 'D' ? gn.D.w : gn.r.w; });
      return `${L.glow === 'r' ? 'a glowing' : 'a'} lab critter${withs(bits)}`;
    }
    if (c.kind === 'fly') {
      const bits = [];
      if (has('wings')) bits.push(L.wings === 'D' ? 'normal wings' : 'tiny wings');
      if (L.eyes === 'r' || (on && has('eyes'))) bits.push(L.eyes === 'D' ? 'red eyes' : 'brown eyes');
      const body = has('body') ? (L.body === 'D' ? 'tan ' : 'black ') : '';
      return `a ${body}fruit fly${withs(bits)}`;
    }
    const gn = KINDS[c.kind].genes[0], l = L[gn.id];
    const w = l === 'mid' ? gn.mid[0] : (l === 'D' ? gn.D.w : gn.r.w);
    return `${art(w)} ${w} ${KINDS[c.kind].noun}`;
  }
  /** The hidden genes it carries, in words: "a hidden pink gene", or "hidden genes for pink and no horns" ('' for none). */
  function hiddenWords(c, on) {
    const K = KINDS[c.kind], T = TALK[c.kind], out = [];
    K.genes.forEach(gn => {
      if (on && on.indexOf(gn.id) < 0) return;
      if (gn.blend || keyOf(gn, c.genes[gn.id]) !== 'Dr') return;
      out.push(gn);
    });
    if (!out.length) return '';
    if (out.length === 1) return out[0].id === K.main && T ? `a hidden ${T.gene(T.r)}` : `a hidden gene for ${out[0].r.w}`;
    return `hidden genes for ${list(out.map(gn => gn.r.w.replace(/^an? /, '')))}`;
  }

  // ---- chances: exact, by every way two parents' copies can meet ----------------------------
  /** For one gene: how many of the 4 squares of the Punnett square are DD, Dr and rr. */
  function odds(gn, a, b) {
    const out = { DD: 0, Dr: 0, rr: 0 };
    a.forEach(x => b.forEach(y => { const n = (x === gn.D.l) + (y === gn.D.l); out[n === 2 ? 'DD' : (n === 1 ? 'Dr' : 'rr')] += 1; }));
    return out;
  }
  /** The chance of a baby of p and q that is as wanted: { gene: 'D' | 'mid' | 'r' (a look) or 'DD' | 'Dr' | 'rr' }. [ways, out of]. */
  function chance(p, q, want) {
    let ways = 1, of = 1;
    Object.keys(want).forEach(id => {
      const gn = geneOf(p.kind, id), o = odds(gn, p.genes[id], q.genes[id]), w = want[id];
      let n;
      if (w === 'D') n = gn.blend ? o.DD : o.DD + o.Dr;
      else if (w === 'mid') n = o.Dr;
      else if (w === 'r') n = o.rr;
      else n = o[w] || 0;
      ways *= n; of *= 4;
    });
    return [ways, of];
  }
  /** The Punnett square of one gene: the first parent's copies down the side, the second's along the top. */
  function square(p, q, id) {
    const gn = geneOf(p.kind, id), rows = p.genes[id].slice(), cols = q.genes[id].slice();
    return { gene: id, rows, cols, cells: rows.map(x => cols.map(y => letters(gn, [x, y]))) };
  }
  /** The square of two genes at once: each parent's four kinds of egg or pollen (one copy of each gene), and the 16 babies. */
  function square16(p, q, ids) {
    const [g1, g2] = ids.map(id => geneOf(p.kind, id));
    const halves = c => { const out = []; c.genes[g1.id].forEach(a => c.genes[g2.id].forEach(b => out.push(a + b))); return out; };
    const rows = halves(p), cols = halves(q);
    const cells = rows.map(x => cols.map(y => ({ a: letters(g1, [x[0], y[0]]), b: letters(g2, [x[1], y[1]]),
      looks: [lookOf(g1, [x[0], y[0]]), lookOf(g2, [x[1], y[1]])] })));
    return { genes: ids, rows, cols, cells };
  }

  /** What a family tree proves: the ids of those who look dominant and MUST carry a hidden copy,
   *  whichever genes everybody really has (every way the family could be is tried). */
  function mustCarry(people, id) {
    if (!people.length) return [];
    const gn = geneOf(people[0].kind, id), at = {};
    people.forEach((x, i) => { at[x.id] = i; });
    const opts = people.map(x => (lookOf(gn, x.genes[id]) === 'r' ? ['rr'] : ['DD', 'Dr']));
    const must = people.map(() => true), now = new Array(people.length);
    let any = false;
    const made = (a, b, c) => a.split('').some(x => b.split('').some(y => [x, y].sort().join('') === c));
    (function walk(i) {
      if (i === people.length) {
        for (let j = 0; j < people.length; j++) {
          const x = people[j];
          if (x.p && !made(now[at[x.p[0]]], now[at[x.p[1]]], now[j])) return;
        }
        any = true;
        now.forEach((g, j) => { if (g !== 'Dr') must[j] = false; });
        return;
      }
      opts[i].forEach(o => { now[i] = o; walk(i + 1); });
    })(0);
    return any ? people.filter((x, j) => must[j]).map(x => x.id) : [];
  }

  // ---- the mutation ray -------------------------------------------------------------------------
  const rayGene = k => (KINDS[k] ? KINDS[k].genes.find(gn => gn.ray) || null : null);
  /** The ray changes one dominant copy of the kind's ray gene into the recessive one. Says what came of it:
   *  'hidden' (one copy changed: carried, not seen), 'shows' (now both are changed), 'already' or 'none'. */
  function zap(c, rng) {
    const gn = rayGene(c.kind);
    if (!gn) return 'none';
    const pair = c.genes[gn.id], at = [0, 1].filter(i => pair[i] === gn.D.l);
    if (!at.length) return 'already';
    pair[at.length === 2 ? (rng && rng() < 0.5 ? 1 : 0) : at[0]] = gn.r.l;
    c.zapped = Math.min(9, (c.zapped || 0) + 1);
    return pair[0] === gn.r.l && pair[1] === gn.r.l ? 'shows' : 'hidden';
  }

  // ---- family trees in the lab ------------------------------------------------------------------
  /** The first four of a tree: between them they have every look of every gene in play, and hidden copies. */
  function founders(k, level, rng) {
    const K = KINDS[k], on = inPlay(k, level), taken = new Set(), out = [];
    const rota = ['DD', 'rr', 'Dr', 'Dr'];
    for (let i = 0; i < 4; i++) {
      const set = {};
      on.forEach((id, j) => { set[id] = rota[(i + j * 3) % 4]; });
      const c = make(k, set, { id: 'c' + (i + 1), gen: 0, p: null });
      if (K.sexes) c.sex = i % 2 ? 'm' : 'f';
      c.name = nameFor(k, taken, i + 1, rng);
      taken.add(c.name);
      out.push(c);
    }
    return out;
  }
  function newTree(k, level, rng) {
    const list = founders(k, level, rng || Math.random);
    return { v: 1, kind: k, n: list.length, list };
  }
  const rowOf = (tree, gen) => tree.list.filter(c => c.gen === gen);
  /** Somebody new comes to live in the lab, with genes of their own (the top row). */
  function newcomer(tree, level, rng, sex) {
    if (rowOf(tree, 0).length >= PER_ROW) return { ok: false, why: 'full' };
    const k = tree.kind, set = {};
    inPlay(k, level).forEach(id => { set[id] = pick(rng, ['DD', 'Dr', 'Dr', 'rr']); });
    tree.n += 1;
    const c = make(k, set, { id: 'c' + tree.n, gen: 0, p: null });
    if (KINDS[k].sexes) c.sex = sex === 'm' || sex === 'f' ? sex : (rng() < 0.5 ? 'f' : 'm');
    c.name = nameFor(k, new Set(tree.list.map(x => x.name)), tree.n, rng);
    tree.list.push(c);
    return { ok: true, c };
  }
  /** Two of a tree have babies: up to four, in the row below the lower of the two. For animals one must be a mom and one a dad. */
  function breed(tree, aId, bId, rng) {
    const a = tree.list.find(c => c.id === aId), b = tree.list.find(c => c.id === bId);
    if (!a || !b) return { ok: false, why: 'missing' };
    if (a === b) return { ok: false, why: 'same' };
    let mom = a, dad = b;
    if (KINDS[tree.kind].sexes) {
      if (a.sex === b.sex) return { ok: false, why: 'sexes' };
      if (a.sex === 'm') { mom = b; dad = a; }
    }
    const gen = Math.max(a.gen, b.gen) + 1;
    if (gen >= ROWS) return { ok: false, why: 'tall' };
    const room = PER_ROW - rowOf(tree, gen).length;
    if (room <= 0) return { ok: false, why: 'full', gen };
    const babies = [], taken = new Set(tree.list.map(x => x.name));
    for (let i = 0; i < Math.min(LITTER, room); i++) {
      tree.n += 1;
      const c = baby(mom, dad, rng, { id: 'c' + tree.n, gen, p: [mom.id, dad.id] });
      c.name = nameFor(tree.kind, taken, tree.n, rng);
      taken.add(c.name);
      babies.push(c);
      tree.list.push(c);
    }
    return { ok: true, babies, gen };
  }
  /** A kept tree, looked at before it is used: anything that is not as a tree is, is left out. */
  function plainTree(t, k) {
    const K = KINDS[k];
    if (!K || !K.lab || !t || typeof t !== 'object' || t.kind !== k || !Array.isArray(t.list)) return null;
    const out = { v: 1, kind: k, n: 0, list: [] }, ids = new Set(), count = {};
    const lettersOk = (gn, pair) => Array.isArray(pair) && pair.length === 2 && pair.every(x => x === gn.D.l || x === gn.r.l);
    t.list.slice(0, ROWS * PER_ROW).forEach(raw => {
      if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !/^c\d{1,4}$/.test(raw.id) || ids.has(raw.id)) return;
      const gen = Number(raw.gen);
      if (!Number.isInteger(gen) || gen < 0 || gen >= ROWS || (count[gen] || 0) >= PER_ROW) return;
      if (!raw.genes || typeof raw.genes !== 'object' || !K.genes.every(gn => lettersOk(gn, raw.genes[gn.id]))) return;
      const c = { id: raw.id, kind: k, gen, genes: {}, p: null, name: '' };
      K.genes.forEach(gn => { c.genes[gn.id] = raw.genes[gn.id].slice(); });
      c.name = typeof raw.name === 'string' && /^[A-Za-z][A-Za-z0-9 ]{0,15}$/.test(raw.name) ? raw.name : 'No name';
      if (K.sexes) c.sex = raw.sex === 'm' ? 'm' : 'f';
      if (Array.isArray(raw.p) && raw.p.length === 2 && raw.p.every(id => ids.has(id)) && raw.p[0] !== raw.p[1]) c.p = raw.p.slice();
      if (Number.isInteger(raw.zapped) && raw.zapped > 0) c.zapped = Math.min(raw.zapped, 9);
      ids.add(c.id);
      count[gen] = (count[gen] || 0) + 1;
      out.list.push(c);
      out.n = Math.max(out.n, Number(c.id.slice(1)));
    });
    if (!out.list.length) return null;
    out.n = Math.max(out.n, Number.isInteger(t.n) && t.n < 10000 ? t.n : 0);
    return out;
  }

  // ---- natural selection: a mouse family on a snowy hill ----------------------------------------
  /** Twenty mice, a few of them white. Every winter an owl hunts: white on snow is hard to see, so more
   *  white mice live to have babies. What each of eleven years looked like: { white, brown, caught }. */
  function herd(rng, o) {
    o = o || {};
    const size = o.size || 20, years = o.years || 10, q = o.start == null ? 0.35 : o.start;
    const live = { white: o.white == null ? 0.75 : o.white, brown: o.brown == null ? 0.5 : o.brown };
    const white = m => m[0] === 'b' && m[1] === 'b';
    let mice = [];
    for (let i = 0; i < size; i++) mice.push([rng() < q ? 'b' : 'B', rng() < q ? 'b' : 'B']);
    const count = (ms, caught) => ({ white: ms.filter(white).length, brown: ms.filter(m => !white(m)).length, caught: caught || null });
    const out = [count(mice)];
    for (let y = 1; y <= years; y++) {
      let lived = mice.filter(m => rng() < (white(m) ? live.white : live.brown));
      const caught = { white: mice.filter(white).length - lived.filter(white).length, brown: mice.filter(m => !white(m)).length - lived.filter(m => !white(m)).length };
      if (lived.length < 2) lived = mice.slice(0, 2);
      const next = [];
      while (next.length < size) {
        const a = pick(rng, lived);
        let b = pick(rng, lived);
        if (b === a) b = lived[(lived.indexOf(a) + 1) % lived.length];
        next.push([a[rng() < 0.5 ? 0 : 1], b[rng() < 0.5 ? 0 : 1]]);
      }
      mice = next;
      out.push(count(mice, caught));
    }
    return out;
  }

  // ===========================================================================================
  // The challenges
  // ===========================================================================================
  // Every challenge is data: what is asked, who is shown, the choices, which are right, and
  // what is said after. `pick`: 'one' (tap one choice; `right` lists the ones that are right),
  // 'pair' (tap two of the creatures shown; `right` lists the right pairs), 'many' (tap every one
  // that is right, then Done; `right` is the whole set). `fill`: the Punnett square is filled in,
  // square by square, before the choices open. `hatch`: babies hatch from the parents after the
  // answer; `babies`: babies that are shown (for 'count', hatched by taps before the question).
  // The screen draws it; tests/mutants_harness.js checks every one a level can deal.
  const FOURTHS = ['0 in 4', '1 in 4', '2 in 4', '3 in 4', '4 in 4'];
  const choice = (id, text, more) => Object.assign({ id, text, say: text }, more || {});
  const sexed = (k, c, sex) => { if (KINDS[k].sexes) c.sex = sex; return c; };
  const parents = (k, keyA, keyB, id) => {
    const gid = id || KINDS[k].main;
    return [sexed(k, make(k, { [gid]: keyA }, { id: 'pa' }), 'f'), sexed(k, make(k, { [gid]: keyB }, { id: 'pb' }), 'm')];
  };
  const lookPic = (k, key, id) => make(k, { [KINDS[k].main]: key }, { id });
  const crossName = (gn, a, b) => lettersOf(gn, a) + 'x' + lettersOf(gn, b);
  const itemOf = (type, k, v) => `${type}:${KINDS[k].short}${v ? ':' + v : ''}`.slice(0, 24);

  /** What two parents' babies will look like (one gene), and why: with beads (bands 0 and 1). */
  function predictWhy(k, a, b) {
    const T = TALK[k], K = KINDS[k], key = [a, b].sort().join('');
    if (key === 'DDrr') return `One parent gives ${T.bead(true, T.D)}, the other ${T.bead(false, T.r)}. The big bead wins: ${T.they(T.D)}.`;
    if (key === 'DDDD') return `Both parents only have ${T.beads(true, T.D)} to give, so ${T.they(T.D)}.`;
    if (key === 'rrrr') return `Both parents only have ${T.beads(false, T.r)} to give, so ${T.they(T.r)}.`;
    if (key === 'DDDr') return `One parent only has ${T.beads(true, T.D)}, so every ${K.baby} gets one. The big bead wins: ${T.they(T.D)}.`;
    if (key === 'DrDr') return `Each parent can give either bead. Two small beads make ${T.kid(T.r)}; otherwise ${T.D} wins.`;
    return `One parent can give a big bead or a small one, the other only small ones. So each ${K.baby} could go either way.`;
  }

  const MAKERS = {
    /** Which look will the babies have? Bands 0 and 1 (with beads); from band 1 "either" can be right. */
    predict(B, rng) {
      const k = pick(rng, ['monster', 'monster', 'pea', 'gpig', 'lab', 'fly']), T = TALK[k], K = KINDS[k], gn = geneOf(k, K.main);
      const crosses = B === 0 ? [['DD', 'rr'], ['DD', 'DD'], ['rr', 'rr'], ['DD', 'Dr']] : [['Dr', 'Dr'], ['Dr', 'rr'], ['DD', 'rr'], ['DD', 'Dr'], ['Dr', 'Dr']];
      const [a, b] = shuffle(rng, pick(rng, crosses));
      const [pa, pb] = parents(k, a, b);
      const dWays = chance(pa, pb, { [K.main]: 'D' })[0];
      const right = dWays === 4 ? 'D' : (dWays === 0 ? 'r' : 'either');
      const choices = [choice('D', T.label(T.D), { pic: lookPic(k, 'DD', 'cD') }), choice('r', T.label(T.r), { pic: lookPic(k, 'rr', 'cr') })];
      if (B >= 1) choices.push(choice('either', 'It could be either', { pics: [lookPic(k, 'DD', 'cD2'), lookPic(k, 'rr', 'cr2')] }));
      const why = predictWhy(k, a, b);
      return {
        type: 'predict', kind: k, item: itemOf('predict', k, crossName(gn, a, b)), show: 'beads', genes: [K.main],
        ask: `These two ${K.nouns} will have ${K.babies}. What will their ${K.babies} look like?`,
        parents: [pa, pb], hatch: true, pick: 'one', choices, right: [right],
        praise: `Yes! ${why}`, miss: why,
      };
    },
    /** The same with two genes (band 1): both crosses certain, four pictures. */
    predict2(B, rng) {
      const k = pick(rng, ['monster', 'monster', 'pea']), K = KINDS[k], ids = k === 'monster' ? ['color', 'horns'] : ['flower', 'shape'];
      const certain = [['DD', 'rr'], ['DD', 'DD'], ['rr', 'rr'], ['DD', 'Dr']];
      const x = shuffle(rng, pick(rng, certain)), y = shuffle(rng, pick(rng, certain));
      const pa = sexed(k, make(k, { [ids[0]]: x[0], [ids[1]]: y[0] }, { id: 'pa' }), 'f');
      const pb = sexed(k, make(k, { [ids[0]]: x[1], [ids[1]]: y[1] }, { id: 'pb' }), 'm');
      const looksOf = (l1, l2) => make(k, { [ids[0]]: l1 === 'D' ? 'DD' : 'rr', [ids[1]]: l2 === 'D' ? 'DD' : 'rr' }, { id: 'c' + l1 + l2 });
      const want = [chance(pa, pb, { [ids[0]]: 'D' })[0] === 4 ? 'D' : 'r', chance(pa, pb, { [ids[1]]: 'D' })[0] === 4 ? 'D' : 'r'];
      const choices = shuffle(rng, [['D', 'D'], ['D', 'r'], ['r', 'D'], ['r', 'r']].map(([l1, l2]) => {
        const c = looksOf(l1, l2);
        return choice(l1 + l2, cap(describe(c, ids).replace(/^an? /, '')), { pic: c });
      }));
      const said = describe(looksOf(want[0], want[1]), ids);
      const why = `Each gene is handed down by itself, so every ${K.baby} is the same: ${said}.`;
      return {
        type: 'predict2', kind: k, item: itemOf('predict2', k, x.join('') + y.join('')), show: 'beads', genes: ids,
        ask: `These two ${K.nouns} will have ${K.babies}. Which picture shows their ${K.babies}?`,
        parents: [pa, pb], hatch: true, pick: 'one', choices, right: [want.join('')],
        praise: `Yes! ${why}`, miss: why,
      };
    },
    /** One creature's two beads: which look shows? (band 0) */
    beads(B, rng) {
      const k = pick(rng, ['monster', 'monster', 'pea', 'gpig', 'lab']), T = TALK[k], K = KINDS[k];
      const key = pick(rng, ['Dr', 'Dr', 'rr', 'DD']);
      const c = sexed(k, make(k, { [K.main]: key }, { id: 'pa' }), 'f');
      const have = key === 'Dr' ? `${T.bead(true, T.D)} and ${T.bead(false, T.r)}` : (key === 'DD' ? `two ${T.beads(true, T.D)}` : `two ${T.beads(false, T.r)}`);
      const why = key === 'Dr' ? `The big bead hides the small one, so it ${T.is(T.D)}. The ${T.r} bead is still there, hidden.`
        : (key === 'DD' ? `Both beads are big ${T.D} ones, so it ${T.is(T.D)}.` : `With two small ${T.r} beads and no big one, it ${T.is(T.r)}.`);
      return {
        type: 'beads', kind: k, item: itemOf('beads', k, key), show: 'beads', genes: [K.main],
        ask: `This ${K.noun} has ${have}. ${T.what}`,
        parents: [c], pick: 'one',
        choices: [choice('D', T.label(T.D), { pic: lookPic(k, 'DD', 'cD') }), choice('r', T.label(T.r), { pic: lookPic(k, 'rr', 'cr') })],
        right: [key === 'rr' ? 'r' : 'D'], praise: `Yes! ${why}`, miss: why,
      };
    },
    /** Four babies come, one tap each; then count those with the recessive look (bands 0 and 1). */
    count(B, rng) {
      const k = pick(rng, ['monster', 'monster', 'pea', 'gpig', 'fly']), T = TALK[k], K = KINDS[k], gn = geneOf(k, K.main);
      const [a, b] = shuffle(rng, pick(rng, [['Dr', 'Dr'], ['Dr', 'rr'], ['Dr', 'Dr']]));
      const [pa, pb] = parents(k, a, b);
      const kids = [0, 1, 2, 3].map(i => baby(pa, pb, rng, { id: 'k' + i }));
      const n = kids.filter(c => lookOf(gn, c.genes[K.main]) === 'r').length;
      const why = `${n === 0 ? 'None' : n} of them ${n === 1 ? T.is(T.r) : T.are(T.r)}. Which bead each ${K.baby} gets is up to chance, so every time is a surprise.`;
      return {
        type: 'count', kind: k, item: itemOf('count', k, crossName(gn, a, b)), show: 'beads', genes: [K.main],
        before: T.before, ask: `How many ${T.kids(T.r)} ${T.came}?`,
        parents: [pa, pb], babies: kids, pick: 'one',
        choices: [0, 1, 2, 3, 4].map(i => choice(String(i), String(i), { num: i })), right: [String(n)],
        praise: `Yes! ${why}`, miss: why,
      };
    },
    /** Pick two parents who can make the look asked for (bands 0 to 2). */
    makeit(B, rng) {
      const k = pick(rng, ['monster', 'monster', 'pea']), T = TALK[k], K = KINDS[k], gn = geneOf(k, K.main);
      let keys, ask, rule;
      if (B === 0) { keys = ['rr', 'rr', 'DD', 'DD']; rule = 'all-r'; ask = `Can you make ${T.kid(T.r)}? Pick two ${K.nouns}.`; }
      else if (B === 1) { keys = ['Dr', 'Dr', 'DD', 'DD']; rule = 'could-r'; ask = `${cap(T.they(T.D))}. Which two could have ${T.kid(T.r)}? Look at their hidden beads.`; }
      else {
        rule = pick(rng, ['could-r', 'all-r', 'all-D']);
        keys = rule === 'could-r' ? ['Dr', 'rr', 'DD', 'DD'] : (rule === 'all-r' ? ['rr', 'rr', 'Dr', 'DD'] : ['DD', 'rr', 'Dr', 'rr']);
        ask = rule === 'could-r' ? `Pick two ${K.nouns} that could have ${T.kid(T.r)}.`
          : `Pick two ${K.nouns} whose ${K.babies} will all ${T.be(rule === 'all-r' ? T.r : T.D)}.`;
      }
      const taken = new Set();
      const cands = shuffle(rng, keys).map((key, i) => {
        const c = make(k, { [K.main]: key }, { id: 'm' + i });
        c.name = nameFor(k, taken, i + 1, rng);
        taken.add(c.name);
        return c;
      });
      const want = rule === 'all-D' ? 'D' : 'r';
      const good = (x, y) => { const w = chance(x, y, { [K.main]: want })[0]; return rule === 'could-r' ? w > 0 : w === 4; };
      const right = [];
      for (let i = 0; i < cands.length; i++) for (let j = i + 1; j < cands.length; j++) if (good(cands[i], cands[j])) right.push([cands[i].id, cands[j].id]);
      const ways = rule === 'could-r' ? chance(cands.find(c => c.id === right[0][0]), cands.find(c => c.id === right[0][1]), { [K.main]: 'r' })[0] : 0;
      const why = rule === 'all-r' ? `Only parents with nothing but ${T.gene(T.r)}s to give are sure to have nothing but ${T.kids(T.r)}.`
        : (rule === 'all-D' ? `A parent with two ${T.D} genes gives one to every ${K.baby}, and one is enough: ${T.they(T.D)}.`
          : `Each parent needs a ${T.gene(T.r)} to give. Then about 1 ${K.baby} in ${ways === 1 ? 4 : 2} ${T.is(T.r)}.`);
      return {
        type: 'makeit', kind: k, item: itemOf('makeit', k, rule), show: B <= 1 ? 'beads' : 'letters', genes: [K.main],
        ask, candidates: cands, hatch: true, pick: 'pair', rule, want,
        choices: cands.map(c => choice(c.id, c.name, { pic: c })), right,
        praise: `Yes! ${why}`, miss: why,
      };
    },
    /** Two with the dominant look had a baby with the recessive one: how? (bands 1 and 2) */
    how(B, rng) {
      const k = pick(rng, ['monster', 'monster', 'pea', 'gpig', 'lab', 'fly']), T = TALK[k], K = KINDS[k], gn = geneOf(k, K.main);
      const [pa, pb] = parents(k, 'Dr', 'Dr');
      const kid = sexed(k, make(k, { [K.main]: 'rr' }, { id: 'kid' }), rng() < 0.5 ? 'f' : 'm');
      const letter = B >= 2 ? ` Both were ${lettersOf(gn, 'Dr')}; the ${K.baby} got ${gn.r.l} from each: ${lettersOf(gn, 'rr')}.` : '';
      const why = `Each parent had one hidden ${T.gene(T.r)} and passed it on. With two of them, it shows.${letter}`;
      return {
        type: 'how', kind: k, item: itemOf('how', k), show: 'reveal', genes: [K.main],
        ask: `${T.two(T.D)} had ${T.kid(T.r)}! How can that be?`,
        parents: [pa, pb], babies: [kid], pick: 'one',
        choices: shuffle(rng, [
          choice('hidden', `Both parents had a hidden ${T.gene(T.r)}`),
          choice('strong', `${cap(T.r)} is stronger than ${T.D}`),
          choice('chose', `The ${K.baby} chose to look like that`),
          choice('food', k === 'pea' ? 'Something in the soil changed it' : 'Something it ate changed it'),
        ]), right: ['hidden'],
        praise: `Yes! ${why}`, miss: why,
      };
    },
    /** A family of three: which parent must hide the recessive gene? (bands 1 and 2) */
    carrier(B, rng) {
      const k = pick(rng, ['monster', 'monster', 'gpig', 'lab']), T = TALK[k], K = KINDS[k];
      const both = rng() < 0.5;
      const keys = both ? ['Dr', 'Dr'] : (rng() < 0.5 ? ['Dr', 'rr'] : ['rr', 'Dr']);
      const [pa, pb] = parents(k, keys[0], keys[1]);
      pa.name = k === 'monster' ? pick(rng, MONSTER_NAMES.slice(0, 20)) : 'Mom';
      pb.name = k === 'monster' ? pick(rng, MONSTER_NAMES.slice(20, 40)) : 'Dad';
      const kid = sexed(k, make(k, { [K.main]: 'rr' }, { id: 'kid' }), 'f');
      const right = both ? 'both' : (keys[0] === 'Dr' ? 'pa' : 'pb');
      const domName = keys[0] === 'Dr' ? pa.name : pb.name;
      const why = both ? `The ${K.baby} needs a ${T.gene(T.r)} from each parent, and neither parent shows it. So each one hides one.`
        : `The ${K.baby} needs a ${T.gene(T.r)} from each parent. The ${T.r} one gave one, so ${domName} must hide the other.`;
      return {
        type: 'carrier', kind: k, item: itemOf('carrier', k, both ? 'both' : 'one'), show: B >= 2 ? 'letters-after' : 'reveal', genes: [K.main],
        ask: `This ${K.baby} ${T.is(T.r)}. Which parent must have a hidden ${T.gene(T.r)}?`,
        parents: [pa, pb], babies: [kid], pick: 'one',
        choices: [choice('pa', pa.name, { pic: pa }), choice('pb', pb.name, { pic: pb }), choice('both', 'Both of them', { pics: [pa, pb] })],
        right: [right], praise: `Yes! ${why}`, miss: why,
      };
    },
    /** Fill in the Punnett square, then the chances (bands 2 and 3). */
    punnett(B, rng) {
      const k = pick(rng, ['monster', 'monster', 'pea', 'gpig', 'lab', 'fly']), T = TALK[k], K = KINDS[k], gn = geneOf(k, K.main);
      const [a, b] = shuffle(rng, pick(rng, [['Dr', 'Dr'], ['Dr', 'Dr'], ['Dr', 'rr'], ['DD', 'rr'], ['DD', 'Dr'], ['rr', 'rr']]));
      const [pa, pb] = parents(k, a, b);
      const sq = square(pa, pb, K.main), o = odds(gn, pa.genes[K.main], pb.genes[K.main]);
      const ask = B >= 3 ? pick(rng, ['r', 'D', 'Dr']) : 'r';
      const n = ask === 'r' ? o.rr : (ask === 'D' ? o.DD + o.Dr : o.Dr);
      const what = ask === 'r' ? T.kid(T.r) : (ask === 'D' ? T.kid(T.D) : `${art(K.baby)} ${K.baby} that hides a ${T.gene(T.r)}`);
      const cell = ask === 'r' ? lettersOf(gn, 'rr') : (ask === 'D' ? `${lettersOf(gn, 'DD')} or ${lettersOf(gn, 'Dr')}` : lettersOf(gn, 'Dr'));
      const why = `${n} of the 4 squares ${n === 1 ? 'is' : 'are'} ${cell}, so the chances are ${n} in 4.`;
      return {
        type: 'punnett', kind: k, item: itemOf('punnett', k, crossName(gn, a, b) + (ask === 'r' ? '' : ask)), show: 'letters', genes: [K.main],
        before: 'Tap each square to fill it in.', ask: `What are the chances of ${what}?`,
        parents: [pa, pb], square: sq, fill: true, pick: 'one',
        choices: FOURTHS.map((t, i) => choice(String(i), t, { num: i })), right: [String(n)],
        praise: `Yes! ${why}`, miss: why,
      };
    },
    /** Letters and looks (band 2). */
    letters(B, rng) {
      const k = pick(rng, ['monster', 'monster', 'pea', 'gpig', 'lab', 'fly']), T = TALK[k], K = KINDS[k], gn = geneOf(k, K.main);
      const v = pick(rng, ['rec', 'dom', 'kids']);
      const DD = lettersOf(gn, 'DD'), Dr = lettersOf(gn, 'Dr'), rr = lettersOf(gn, 'rr');
      if (v === 'rec') {
        const c = sexed(k, make(k, { [K.main]: 'rr' }, { id: 'pa' }), 'f');
        return {
          type: 'letters', kind: k, item: itemOf('letters', k, 'rec'), show: 'none', genes: [K.main],
          ask: `${cap(T.D)} is written ${gn.D.l} and ${T.r} is written ${gn.r.l}. What letters does ${T.a(T.r)} have?`,
          parents: [c], pick: 'one', choices: shuffle(rng, [choice('rr', rr), choice('Dr', Dr), choice('DD', DD)]), right: ['rr'],
          praise: `Yes! ${rr}: a recessive look only shows with two small letters, one from each parent.`,
          miss: `It is ${rr}: a recessive look only shows with two small letters, one from each parent.`,
        };
      }
      if (v === 'dom') {
        const c = sexed(k, make(k, { [K.main]: 'DD' }, { id: 'pa' }), 'f');
        return {
          type: 'letters', kind: k, item: itemOf('letters', k, 'dom'), show: 'none', genes: [K.main],
          ask: `This ${K.noun} ${T.is(T.D)}. Which letters could it have?`,
          parents: [c], pick: 'one', choices: shuffle(rng, [choice('both', `${DD} or ${Dr}`), choice('DD', `Only ${DD}`), choice('rr', `Only ${rr}`)]), right: ['both'],
          praise: `Yes! One big ${gn.D.l} is enough to show, so it could be ${DD} or ${Dr}.`, miss: `It could be ${DD} or ${Dr}: one big ${gn.D.l} is enough to show.`,
        };
      }
      const [pa, pb] = parents(k, 'DD', 'rr');
      return {
        type: 'letters', kind: k, item: itemOf('letters', k, 'kids'), show: 'letters', genes: [K.main],
        ask: `A ${DD} parent and a ${rr} parent have ${K.babies}. What letters will the ${K.babies} have?`,
        parents: [pa, pb], hatch: true, pick: 'one',
        choices: shuffle(rng, [choice('Dr', `All ${Dr}`), choice('DD', `All ${DD}`), choice('half', `Half ${DD}, half ${rr}`)]), right: ['Dr'],
        praise: `Yes! Every ${K.baby} gets ${gn.D.l} from one parent and ${gn.r.l} from the other: ${Dr}. ${cap(T.they(T.D))}.`,
        miss: `They are all ${Dr}: every ${K.baby} gets ${gn.D.l} from one parent and ${gn.r.l} from the other.`,
      };
    },
    /** A test cross: is this one DD or Dr? (bands 3 and 4) */
    testcross(B, rng) {
      const k = pick(rng, ['monster', 'monster', 'gpig', 'lab']), T = TALK[k], K = KINDS[k], gn = geneOf(k, K.main);
      const v = pick(rng, ['seen', 'seen', 'none']);
      const DD = lettersOf(gn, 'DD'), Dr = lettersOf(gn, 'Dr');
      const mystery = sexed(k, make(k, { [K.main]: v === 'seen' ? 'Dr' : 'DD' }, { id: 'pa' }), 'f');
      const other = sexed(k, make(k, { [K.main]: 'rr' }, { id: 'pb' }), 'm');
      const nr = v === 'seen' ? pick(rng, [1, 2, 2, 3]) : 0;
      const kids = shuffle(rng, [0, 1, 2, 3].map(i => sexed(k, make(k, { [K.main]: i < nr ? 'rr' : 'Dr' }, { id: 'k' + i }), i % 2 ? 'm' : 'f')));
      const told = nr ? `${4 - nr} ${T.D} and ${nr} ${T.r}` : `all four ${T.D}`;
      const ask = `Is this ${T.D} ${K.noun} ${DD} or ${Dr}? With ${art(T.r)} ${T.r} one it had four ${K.babies}: ${told}.`;
      if (v === 'seen') {
        return {
          type: 'testcross', kind: k, item: itemOf('testcross', k, 'seen'), show: 'none', genes: [K.main],
          ask, parents: [mystery, other], babies: kids, pick: 'one',
          choices: shuffle(rng, [choice('Dr', Dr), choice('DD', DD), choice('cant', "We can't tell")]), right: ['Dr'],
          praise: `Yes! A ${T.r} ${K.baby} needs ${gn.r.l} from both parents, so this one must hide ${gn.r.l}: it is ${Dr}. This is called a test cross.`,
          miss: `It is ${Dr}: a ${T.r} ${K.baby} needs ${gn.r.l} from both parents, so this one must hide one.`,
        };
      }
      const odds16 = B >= 4 ? ` Four ${T.D} in a row from a ${Dr} parent happens about 1 time in 16.` : '';
      return {
        type: 'testcross', kind: k, item: itemOf('testcross', k, 'none'), show: 'none', genes: [K.main],
        ask, parents: [mystery, other], babies: kids, pick: 'one',
        choices: shuffle(rng, [choice('prob', `Probably ${DD}`), choice('sure', `${DD} for sure`), choice('Dr', `${Dr} for sure`)]), right: ['prob'],
        praise: `Yes, probably ${DD}. A ${Dr} parent gives ${gn.r.l} to about half its ${K.babies}, so it is not certain.${odds16}`,
        miss: `Probably ${DD}, but not for sure: a ${Dr} parent could have four ${T.D} ${K.babies} by chance.${odds16}`,
      };
    },
    /** The ray's mutation (bands 3 and 4). */
    mutation(B, rng) {
      const v = pick(rng, ['why', 'odds', 'pass']);
      if (v === 'why') {
        const c = make('monster', { color: pick(rng, ['DD', 'rr']), glow: 'Dr' }, { id: 'pa', zapped: 1 });
        return {
          type: 'mutation', kind: 'monster', item: 'mutation:mo:why', show: 'letters', genes: ['glow'],
          ask: "The ray changed one copy of this monster's glow gene. Why doesn't it glow?",
          parents: [c], pick: 'one',
          choices: shuffle(rng, [choice('hidden', 'Glowing is recessive: its other, normal copy hides it'), choice('missed', 'The ray missed'), choice('never', 'Mutations never change anything')]),
          right: ['hidden'],
          praise: 'Yes! One normal copy is enough to stop the glow. The glow gene is still there, and it can be passed on to babies.',
          miss: 'Glowing is recessive, so one normal copy hides it. The changed gene is still there, and it can be passed on.',
        };
      }
      if (v === 'odds') {
        const pa = make('monster', { glow: 'Dr' }, { id: 'pa', zapped: 1 }), pb = make('monster', { glow: 'Dr' }, { id: 'pb', zapped: 1 });
        const n = chance(pa, pb, { glow: 'r' })[0];
        return {
          type: 'mutation', kind: 'monster', item: 'mutation:mo:odds', show: 'letters', genes: ['glow'],
          ask: 'Both of these monsters carry one glow gene from the ray. What are the chances that a baby of theirs glows?',
          parents: [pa, pb], hatch: true, pick: 'one', choices: FOURTHS.slice(0, 4).map((t, i) => choice(String(i), t, { num: i })), right: [String(n)],
          praise: 'Yes! A baby glows only if it gets the glow gene from both parents: 1 chance in 4.',
          miss: 'It is 1 in 4: a baby glows only if it gets the glow gene from both parents.',
        };
      }
      const k = pick(rng, ['gpig', 'fly', 'pea']), K = KINDS[k], gn = rayGene(k);
      const pa = sexed(k, make(k, { [gn.id]: 'Dr' }, { id: 'pa', zapped: 1 }), 'f'), pb = sexed(k, make(k, { [gn.id]: 'DD' }, { id: 'pb' }), 'm');
      const word = { gpig: 'albino', fly: 'brown-eye', pea: 'yellow-pod' }[k];
      const ask = {
        gpig: 'The ray gave this guinea pig one albino gene. It has pups with a guinea pig that has none. Could any pup be albino?',
        fly: 'The ray gave this fruit fly one brown-eye gene. It has babies with a fly that has none. Could any baby fly have brown eyes?',
        pea: 'The ray gave this pea plant one yellow-pod gene. It is crossed with a plant that has none. Could any baby plant have yellow pods?',
      }[k];
      return {
        type: 'mutation', kind: k, item: itemOf('mutation', k, 'pass'), show: 'letters', genes: [gn.id],
        ask, parents: [pa, pb], pick: 'one',
        choices: shuffle(rng, [choice('no', 'No, but some will carry it, hidden'), choice('half', 'Yes, half of them'), choice('all', 'Yes, all of them')]),
        right: ['no'],
        praise: `Yes! It takes two ${word} genes to show, and only one parent has one. About half the ${K.babies} will carry it, hidden.`,
        miss: `None will show it: it takes two ${word} genes, and only one parent has one. About half will carry it, hidden.`,
      };
    },
    /** A family tree of three generations: who must carry the hidden gene? (bands 3 and 4) */
    tree(B, rng) {
      const k = pick(rng, ['monster', 'monster', 'gpig', 'lab']), T = TALK[k], K = KINDS[k], id = K.main, gn = geneOf(k, id);
      for (let tries = 0; tries < 400; tries++) {
        const any = () => pick(rng, ['DD', 'Dr', 'Dr', 'rr']);
        const taken = new Set();
        const named = c => { c.name = nameFor(k, taken, taken.size + 1, rng); taken.add(c.name); return c; };
        const A = named(sexed(k, make(k, { [id]: any() }, { id: 't1', gen: 0, p: null }), 'f'));
        const Bp = named(sexed(k, make(k, { [id]: any() }, { id: 't2', gen: 0, p: null }), 'm'));
        const nKids = rng() < 0.5 ? 2 : 3, kids = [];
        for (let i = 0; i < nKids; i++) kids.push(named(baby(A, Bp, rng, { id: 't' + (3 + i), gen: 1, p: [A.id, Bp.id] })));
        const C = kids[0];
        const F = named(make(k, { [id]: any() }, { id: 't' + (3 + nKids), gen: 1, p: null }));
        if (K.sexes) F.sex = C.sex === 'f' ? 'm' : 'f';
        const mom = K.sexes && C.sex === 'm' ? F : C, dad = mom === C ? F : C;
        const nGrand = rng() < 0.5 ? 2 : 3, grand = [];
        for (let i = 0; i < nGrand; i++) grand.push(named(baby(mom, dad, rng, { id: 't' + (4 + nKids + i), gen: 2, p: [mom.id, dad.id] })));
        const people = [A, Bp].concat(kids, [F], grand);
        const recs = people.filter(x => lookOf(gn, x.genes[id]) === 'r');
        const doms = people.filter(x => lookOf(gn, x.genes[id]) === 'D');
        const must = mustCarry(people, id);
        if (!recs.length || !must.length || must.length === doms.length || doms.length < 3) continue;
        return {
          type: 'tree', kind: k, item: itemOf('tree', k), show: 'letters-after', genes: [id],
          ask: `Tap every ${T.D} one in this family that must have a hidden ${T.gene(T.r)}. Then tap Done.`,
          family: { people, couples: [[A.id, Bp.id], [mom.id, dad.id]] }, pick: 'many',
          choices: doms.map(x => choice(x.id, x.name, { pic: x })), right: must,
          praise: `Yes! A ${T.D} one must hide a ${T.gene(T.r)} if it has a ${T.r} parent or a ${T.r} ${K.baby}.`,
          miss: `The ${T.D} ones that must hide a ${T.gene(T.r)} are those with a ${T.r} parent or a ${T.r} ${K.baby}: they got it or gave it.`,
        };
      }
      return null;
    },
    /** Two genes at once, one question about one of them (band 3). */
    two(B, rng) {
      const k = pick(rng, ['monster', 'monster', 'pea']), K = KINDS[k], ids = k === 'monster' ? ['color', 'horns'] : ['shape', 'seed'];
      const keys = () => pick(rng, ['DD', 'Dr', 'Dr', 'rr']);
      let pa, pb, ask, n;
      for (let tries = 0; tries < 200; tries++) {
        pa = make(k, { [ids[0]]: keys(), [ids[1]]: keys() }, { id: 'pa' });
        pb = make(k, { [ids[0]]: keys(), [ids[1]]: keys() }, { id: 'pb' });
        ask = pick(rng, ids);
        n = chance(pa, pb, { [ask]: 'r' })[0];
        if (n > 0 && n < 4) break;
      }
      const gn = geneOf(k, ask), other = geneOf(k, ids.find(x => x !== ask));
      const what = { color: 'a pink baby', horns: 'a baby with no horns', shape: 'a baby plant with wrinkled seeds', seed: 'a baby plant with green seeds' }[ask];
      const a = letters(gn, pa.genes[ask]), b = letters(gn, pb.genes[ask]), rr = lettersOf(gn, 'rr');
      const why = `Look only at the ${gn.about} letters: ${a} and ${b} give ${rr} ${n} time${n === 1 ? '' : 's'} in 4. The ${other.about} genes don't change that.`;
      return {
        type: 'two', kind: k, item: itemOf('two', k, ask + ':' + a + b), show: 'letters', genes: ids,
        ask: `Each parent has two genes here, written as letters. What are the chances of ${what}?`,
        parents: [pa, pb], hatch: true, pick: 'one', choices: FOURTHS.map((t, i) => choice(String(i), t, { num: i })), right: [String(n)],
        praise: `Yes! ${why}`, miss: why,
      };
    },
    /** The square of two genes: 16 babies (band 4). */
    sq16(B, rng) {
      const k = pick(rng, ['monster', 'pea', 'pea']), ids = k === 'monster' ? ['color', 'horns'] : ['shape', 'seed'];
      const test = rng() < 0.25;
      const pa = make(k, { [ids[0]]: 'Dr', [ids[1]]: 'Dr' }, { id: 'pa' });
      const pb = make(k, test ? { [ids[0]]: 'rr', [ids[1]]: 'rr' } : { [ids[0]]: 'Dr', [ids[1]]: 'Dr' }, { id: 'pb' });
      const sq = square16(pa, pb, ids);
      const want = pick(rng, [['D', 'D'], ['D', 'r'], ['r', 'D'], ['r', 'r']]);
      const n = sq.cells.reduce((s, row) => s + row.filter(c => c.looks[0] === want[0] && c.looks[1] === want[1]).length, 0);
      const words = describe(make(k, { [ids[0]]: want[0] === 'D' ? 'DD' : 'rr', [ids[1]]: want[1] === 'D' ? 'DD' : 'rr' }, { id: 'cw' }), ids);
      const options = shuffle(rng, [9, 3, 1, 4].filter(x => x !== n).slice(0, 3).concat([n]));
      const mendel = k === 'pea' && !test ? " Mendel's own count was 315, 108, 101 and 32: close to 9, 3, 3 and 1." : '';
      return {
        type: 'sq16', kind: k, item: itemOf('sq16', k, want.join('') + (test ? 't' : '')), show: 'letters', genes: ids,
        ask: `Here are all 16 ways their genes can meet. How many of the 16 squares make ${words}?`,
        parents: [pa, pb], square16: sq, pick: 'one', choices: options.map(x => choice(String(x), String(x), { num: x })), right: [String(n)],
        praise: `Yes! ${n} of 16.${mendel}`, miss: `It is ${n} of the 16.${mendel}`,
      };
    },
    /** Chances as a percent (band 4). */
    percent(B, rng) {
      const k = pick(rng, ['monster', 'pea', 'gpig', 'lab', 'fly']), T = TALK[k], K = KINDS[k], gn = geneOf(k, K.main);
      const [a, b] = shuffle(rng, pick(rng, [['Dr', 'Dr'], ['Dr', 'rr'], ['Dr', 'Dr'], ['DD', 'Dr']]));
      const [pa, pb] = parents(k, a, b);
      const want = pick(rng, ['r', 'D']);
      const n = chance(pa, pb, { [K.main]: want })[0];
      return {
        type: 'percent', kind: k, item: itemOf('percent', k, crossName(gn, a, b) + want), show: 'letters', genes: [K.main],
        ask: `The parents are ${lettersOf(gn, a)} and ${lettersOf(gn, b)}. What are the chances of ${want === 'r' ? T.kid(T.r) : T.kid(T.D)}, as a percent?`,
        parents: [pa, pb], pick: 'one', choices: [0, 25, 50, 75, 100].map(x => choice(String(x), x + '%', { num: x })), right: [String(n * 25)],
        praise: `Yes! ${n} in 4 is ${n * 25}%.`, miss: `It is ${n} in 4, which is ${n * 25}%.`,
      };
    },
    /** The two exceptions: incomplete dominance and codominance (band 4). */
    exception(B, rng) {
      const v = pick(rng, ['snap', 'snap2', 'roan']);
      if (v === 'snap') {
        const pa = make('snap', { color: 'DD' }, { id: 'pa' }), pb = make('snap', { color: 'rr' }, { id: 'pb' });
        return {
          type: 'exception', kind: 'snap', item: 'exception:snap', show: 'letters', genes: ['color'],
          ask: 'Red and white snapdragons are crossed. What color will the flowers of their baby plants be?',
          parents: [pa, pb], pick: 'one',
          choices: [choice('D', 'Red', { pic: make('snap', { color: 'DD' }, { id: 'cD' }) }), choice('mid', 'Pink', { pic: make('snap', { color: 'Dr' }, { id: 'cm' }) }), choice('r', 'White', { pic: make('snap', { color: 'rr' }, { id: 'cr' }) })],
          right: ['mid'],
          praise: 'Yes! In snapdragons neither color hides the other: one red and one white gene make pink. This is called incomplete dominance.',
          miss: 'Pink! In snapdragons neither color hides the other, so one red and one white gene make pink: incomplete dominance.',
        };
      }
      if (v === 'snap2') {
        const pa = make('snap', { color: 'Dr' }, { id: 'pa' }), pb = make('snap', { color: 'Dr' }, { id: 'pb' });
        const n = chance(pa, pb, { color: 'r' })[0];
        return {
          type: 'exception', kind: 'snap', item: 'exception:snap2', show: 'letters', genes: ['color'],
          ask: 'Two pink snapdragons (RW and RW) are crossed. What are the chances of a baby plant with white flowers?',
          parents: [pa, pb], pick: 'one', choices: FOURTHS.slice(0, 4).map((t, i) => choice(String(i), t, { num: i })), right: [String(n)],
          praise: 'Yes! RW and RW make 1 RR (red), 2 RW (pink) and 1 WW (white) in every 4.',
          miss: 'It is 1 in 4: RW and RW make 1 RR (red), 2 RW (pink) and 1 WW (white) in every 4.',
        };
      }
      const pa = make('cattle', { coat: 'DD' }, { id: 'pa', sex: 'm' }), pb = make('cattle', { coat: 'rr' }, { id: 'pb', sex: 'f' });
      const calf = make('cattle', { coat: 'Dr' }, { id: 'kid', sex: 'f' });
      return {
        type: 'exception', kind: 'cattle', item: 'exception:roan', show: 'none', genes: ['coat'],
        ask: 'A red bull and a white cow had a calf with red hairs and white hairs mixed all over. What is this called?',
        parents: [pa, pb], babies: [calf], pick: 'one',
        choices: shuffle(rng, [choice('co', 'Codominance: both show at once'), choice('inc', 'Incomplete dominance: the colors blend'), choice('dom', 'White is dominant')]),
        right: ['co'],
        praise: 'Yes! In these cattle both genes show side by side: red hairs and white hairs. That is codominance, and the calf is called a roan.',
        miss: 'Codominance: both genes show side by side, red hairs and white hairs. The calf is called a roan.',
      };
    },
    /** Natural selection on a snowy hill (band 4). */
    selection(B, rng) {
      // a run that shows what usually happens: more white mice by the end, and some brown ones still about
      let years = null, fallback = null;
      for (let tries = 0; tries < 60 && !years; tries++) {
        const run = herd(rng), first = run[0], last = run[run.length - 1];
        if (last.white > first.white + 3) { if (last.brown >= 2) years = run; else if (!fallback) fallback = run; }
      }
      years = years || fallback || herd(rng);
      return {
        type: 'selection', kind: 'mouse', item: 'selection:snow', show: 'none', genes: ['fur'],
        before: 'Mice live on a snowy hill, and an owl hunts them. Tap Watch to see ten winters.',
        ask: 'Why did the white mice become more common?',
        herd: years, pick: 'one',
        choices: shuffle(rng, [choice('hide', 'White mice were harder for the owl to see, so more lived to have babies'),
          choice('chose', 'The mice chose to turn white'), choice('cold', 'The cold snow turned their fur white')]),
        right: ['hide'],
        praise: 'Yes! That is natural selection: genes that help animals live and have babies become more common, over many generations.',
        miss: 'White mice were hard to see, so more lived to have babies. That is natural selection.',
      };
    },
    /** One gene hiding another (band 4). */
    epistasis(B, rng) {
      if (rng() < 0.5) {
        const pa = make('lab', { coat: pick(rng, ['DD', 'Dr']), yellow: 'Dr' }, { id: 'pa', sex: 'f' });
        const pb = make('lab', { coat: pick(rng, ['DD', 'Dr']), yellow: 'Dr' }, { id: 'pb', sex: 'm' });
        const kid = make('lab', { coat: 'Dr', yellow: 'rr' }, { id: 'kid', sex: 'm' });
        return {
          type: 'epistasis', kind: 'lab', item: 'epistasis:la', show: 'none', genes: ['coat', 'yellow'],
          ask: 'Two black Labradors had a yellow puppy! A second gene, E, matters: a puppy with two small e genes is yellow. What were the parents?',
          parents: [pa, pb], babies: [kid], pick: 'one',
          choices: shuffle(rng, [choice('Ee', 'Both had a hidden e'), choice('dom', 'Yellow is dominant'), choice('mix', 'The colors mixed')]),
          right: ['Ee'],
          praise: 'Yes! Both were Ee, and the puppy got e from each. With ee the fur is yellow, whatever the black genes say. That is epistasis.',
          miss: 'Both were Ee, and the puppy got e from each. With ee the fur is yellow, whatever the black genes say: epistasis.',
        };
      }
      const c = make('gpig', { coat: 'DD', albino: 'rr' }, { id: 'pa', sex: 'f' });
      return {
        type: 'epistasis', kind: 'gpig', item: 'epistasis:gp', show: 'letters', genes: ['coat', 'albino'],
        ask: 'This albino guinea pig has BB, the genes for black fur. Why is its fur white?',
        parents: [c], pick: 'one',
        choices: shuffle(rng, [choice('cc', 'Its two albino genes stop it making any color'), choice('broke', 'Its B genes broke'), choice('white', 'White is dominant')]),
        right: ['cc'],
        praise: 'Yes! With two albino genes no color is made at all, so the black genes cannot show. One gene hiding another is called epistasis.',
        miss: 'Two albino genes stop any color being made, so the black genes cannot show. That is called epistasis.',
      };
    },
    /** Things worth knowing cold (bands 2 to 4). */
    fact(B, rng) {
      const facts = FACTS.filter(f => f[0] <= B && f[1] >= B);
      const [, , id, ask, right, w1, w2, why] = pick(rng, facts);
      return {
        type: 'fact', kind: 'monster', item: 'fact:' + id, show: 'none', genes: [], ask, pick: 'one',
        choices: shuffle(rng, [choice('a', right), choice('b', w1), choice('c', w2)]), right: ['a'],
        praise: `Yes! ${why}`, miss: `${right}. ${why}`,
      };
    },
  };
  // [from band, to band, id, the question, the answer, two that are not, why]
  const FACTS = [
    [2, 3, 'gene', 'What is a gene?', 'A tiny instruction for how a living thing grows', 'A kind of germ', 'A tiny bone',
      'Genes are passed from parents to babies. They say how a living thing grows: its color, its shape and much more.'],
    [2, 4, 'mendel', 'Long ago a monk grew thousands of pea plants and found these rules. Who was he?', 'Mendel', 'Newton', 'Darwin',
      'Mendel worked them out in his garden and wrote them down in 1866. Hardly anybody noticed until the year 1900.'],
    [2, 4, 'flies', 'Scientists have studied mutant fruit flies since about 1910. Why flies?', 'A new generation grows up in about ten days', 'They are the biggest insects', 'Flies never have mutations',
      'In about ten days an egg becomes a fly that can have babies of its own, so many generations fit into one year.'],
    [3, 4, 'dna', 'Where are genes kept?', 'In DNA, inside almost every cell', 'Only in the blood', 'Only in the hair',
      'Genes are parts of DNA, a very long twisted molecule, folded up inside almost every cell of a living thing.'],
    [3, 4, 'ratio', 'Mendel counted 5,474 round peas and 1,850 wrinkled ones. About how many round for each wrinkled one?', 'About 3', 'About 1', 'About 10',
      'Two parents that hide wrinkled give 3 round for every wrinkled one, just as the Punnett square says.'],
    [3, 4, 'common', 'Does dominant mean better, or more common?', 'No: one copy is enough to show, that is all', 'Yes, dominant genes are better', 'Yes, they are always more common',
      'A dominant gene can be rare, and a recessive one can be very common. Dominant only means that one copy shows.'],
    [4, 4, 'mutation', 'What is a mutation?', 'A change in a gene, which can be passed on', 'A kind of monster', 'A germ that makes you sick',
      'Most do nothing much, a few are harmful, and a few turn out useful. Every different gene began as one.'],
  ];

  // Which challenges each band deals, and how often: [type, weight]. The band below adds a few.
  const POOL = [
    [['predict', 3], ['makeit', 2], ['beads', 2], ['count', 2]],
    [['predict', 2], ['predict2', 2], ['makeit', 2], ['how', 2], ['carrier', 2], ['count', 1]],
    [['punnett', 3], ['letters', 2], ['makeit', 2], ['carrier', 1], ['how', 1], ['fact', 2]],
    [['testcross', 2], ['mutation', 2], ['tree', 2], ['two', 2], ['punnett', 2], ['fact', 2]],
    [['sq16', 2], ['percent', 1], ['exception', 2], ['selection', 1], ['epistasis', 1], ['testcross', 1], ['tree', 1], ['mutation', 1], ['fact', 1]],
  ];
  const ONCE = new Set(['selection', 'tree', 'epistasis']);    // long ones: one a game

  /** One challenge of a type, at a band. */
  function challenge(type, B, rng) { const c = MAKERS[type](B, rng); if (c) c.band = B; return c; }

  /** The eight challenges of a game at this level. `marks`: what this player got right and wrong
   *  before ({ item: { right, wrong } }): a type that was missed comes up more often. */
  function deal(level, rng, marks) {
    rng = rng || Math.random;
    const B = band(level), own = POOL[B], below = B > 0 ? POOL[B - 1] : [];
    const missed = new Set();
    Object.keys(marks || {}).forEach(item => { const m = marks[item]; if (m && m.wrong > m.right) missed.add(item.split(':')[0]); });
    const weigh = (pool, b, by) => pool.map(([t, w]) => [t, (missed.has(t) ? 2 : 1) * w * by, b]);
    const bag = weigh(own, B, 1).concat(weigh(below, B - 1, 0.35));
    const used = {}, items = new Set(), out = [];
    for (let guard = 0; out.length < ROUNDS && guard < 400; guard++) {
      const total = bag.reduce((s, x) => s + x[1], 0);
      let at = rng() * total, chosen = bag[0];
      for (const x of bag) { at -= x[1]; if (at <= 0) { chosen = x; break; } }
      const [type, , b] = chosen;
      if ((used[type] || 0) >= (ONCE.has(type) ? 1 : 2)) continue;
      const c = challenge(type, b, rng);
      if (!c || items.has(c.item)) continue;
      used[type] = (used[type] || 0) + 1;
      items.add(c.item);
      out.push(c);
    }
    // the easier ones (from the band below) first
    return out.filter(c => c.band < B).concat(out.filter(c => c.band >= B));
  }

  /** Is this choice (or pair, or set) the right answer? */
  function isRight(c, got) {
    if (c.pick === 'pair') {
      const [x, y] = got || [];
      return c.right.some(([a, b]) => (a === x && b === y) || (a === y && b === x));
    }
    if (c.pick === 'many') {
      const want = new Set(c.right), have = new Set(got || []);
      return want.size === have.size && [...want].every(x => have.has(x));
    }
    return c.right.indexOf(got) >= 0;
  }

  // ===========================================================================================
  // Cryptid Quest: the lab critter's puzzles (QuestMinis.genes in mutants.js plays them)
  // ===========================================================================================
  // What each trait is wanted for in the abandoned lab, and which look it is.
  const WANTS = {
    ears: { look: 'r', why: 'to hear the high hum that is the code of the pin pad' },
    claws: { look: 'D', why: 'to pick the lock' },
    feet: { look: 'r', why: 'to paddle through the flooded basement' },
    glow: { look: 'r', why: 'to light up the dark corridor' },
    neck: { look: 'D', why: 'to reach the high shelf' },
  };
  /** The look a chapter asks for, made plain: { gene, look ('D' or 'r'), word ("big ears"), why }.
   *  `want` is { ears: 'big' } (or claws, feet, glow, neck, with a word of either look), a gene's id, or nothing. */
  function wantOf(want, rng) {
    rng = rng || Math.random;
    let id = null, value = true;
    if (typeof want === 'string') id = want;
    else if (want && typeof want === 'object') { id = Object.keys(want).find(k => WANTS[k]) || null; if (id) value = want[id]; }
    if (!WANTS[id]) { id = pick(rng, Object.keys(WANTS)); value = true; }
    const gn = geneOf('critter', id);
    let look = WANTS[id].look;
    if (typeof value === 'string' && value.trim()) {
      const v = value.trim().toLowerCase().replace(/s$/, '');
      const inD = gn.D.w.toLowerCase().indexOf(v) >= 0, inR = gn.r.w.toLowerCase().indexOf(v) >= 0;
      if (v === 'no' || v === 'none' || v === 'off') look = 'D';
      else if (inR && !inD) look = 'r';
      else if (inD && !inR) look = 'D';
    } else if (value === false) look = WANTS[id].look === 'r' ? 'D' : 'r';
    return { gene: id, look, word: look === 'D' ? gn.D.w : gn.r.w, why: look === WANTS[id].look ? WANTS[id].why : '' };
  }
  /** A lab critter: the genes asked for, and every other gene at random (so that no two look alike). */
  function critter(set, rng, extra) {
    const all = {};
    KINDS.critter.genes.forEach(gn => { all[gn.id] = set && set[gn.id] ? set[gn.id] : pick(rng, ['DD', 'Dr', 'Dr', 'rr']); });
    return make('critter', all, extra);
  }
  const named = (list, rng) => { const taken = new Set(); list.forEach((c, i) => { c.name = nameFor('monster', taken, i + 1, rng); taken.add(c.name); }); return list; };

  /** Breed a critter with the wanted look: three or four to choose two parents from. `rule`: 'could' (any
   *  pair that can have such a baby), 'best' (the pair with the best chance), 'all' (a pair whose babies all have it). */
  function critterBreed(level, want, rng) {
    const L = Math.max(3, Math.min(14, Number(level) || 8)), g = want.gene, rec = want.look === 'r';
    let keys, rule;
    if (rec) {
      if (L <= 5) { keys = ['rr', 'Dr', 'DD']; rule = 'could'; }
      else if (L <= 7) { keys = ['Dr', 'Dr', 'DD', 'DD']; rule = 'could'; }
      else if (L <= 9) { keys = ['Dr', 'rr', 'DD', 'DD']; rule = 'could'; }
      else { keys = ['Dr', 'Dr', 'rr', 'DD']; rule = 'best'; }
    } else if (L <= 5) { keys = ['Dr', 'rr', 'rr']; rule = 'could'; }
    else if (L <= 7) { keys = ['Dr', 'rr', 'rr', 'rr']; rule = 'could'; }
    else { keys = ['DD', 'Dr', 'rr', 'rr']; rule = 'all'; }
    const candidates = named(shuffle(rng, keys).map((key, i) => critter({ [g]: key }, rng, { id: 'q' + (i + 1) })), rng);
    const ways = (a, b) => chance(a, b, { [g]: want.look })[0];
    const pairs = [];
    for (let i = 0; i < candidates.length; i++) for (let j = i + 1; j < candidates.length; j++) pairs.push([candidates[i], candidates[j], ways(candidates[i], candidates[j])]);
    const best = Math.max(...pairs.map(x => x[2]));
    const right = pairs.filter(([, , w]) => (rule === 'could' ? w > 0 : (rule === 'all' ? w === 4 : w === best))).map(([a, b]) => [a.id, b.id]);
    return { type: 'breed', want, rule, candidates, right, goggles: L >= 6, letters: L >= 8, level: L };
  }
  /** Which parent must carry the hidden copy? A family of three: two parents and a baby with the recessive look. */
  function critterCarrier(level, want, rng) {
    const L = Math.max(3, Math.min(14, Number(level) || 8)), g = want.gene;
    const both = rng() < 0.5;
    const keys = both ? ['Dr', 'Dr'] : shuffle(rng, ['Dr', 'rr']);
    const [a, b] = named([critter({ [g]: keys[0] }, rng, { id: 'pa' }), critter({ [g]: keys[1] }, rng, { id: 'pb' })], rng);
    const kid = baby(a, b, rng, { id: 'kid', name: 'Baby' });
    kid.genes[g] = [a.genes[g].find(x => x === geneOf('critter', g).r.l), b.genes[g].find(x => x === geneOf('critter', g).r.l)];
    const right = both ? 'both' : (keys[0] === 'Dr' ? 'pa' : 'pb');
    const made = [a, b, kid].find(c => lookOf(geneOf('critter', g), c.genes[g]) === want.look) || kid;
    return { type: 'carrier', want, parents: [a, b], baby: kid, right, made: made.id, letters: L >= 8, level: L };
  }
  /** What are the chances of a baby with the wanted look? `possible`: only crosses that can have one. */
  function critterChance(level, want, rng, possible) {
    const L = Math.max(3, Math.min(14, Number(level) || 8)), g = want.gene;
    const crosses = [['Dr', 'Dr'], ['Dr', 'rr'], ['DD', 'Dr'], ['DD', 'rr'], ['rr', 'rr'], ['Dr', 'Dr']];
    const ways = (x, y) => chance(make('critter', { [g]: x }), make('critter', { [g]: y }), { [g]: want.look })[0];
    const ok = crosses.filter(([x, y]) => !possible || ways(x, y) > 0);
    const [x, y] = shuffle(rng, pick(rng, ok));
    const [a, b] = named([critter({ [g]: x }, rng, { id: 'pa' }), critter({ [g]: y }, rng, { id: 'pb' })], rng);
    const n = ways(x, y);
    const ask = L <= 5 ? 'can' : (L <= 7 ? 'will' : (L <= 11 ? 'fourths' : 'percent'));
    const right = ask === 'can' ? (n > 0 ? 'yes' : 'no') : (ask === 'will' ? (n === 4 ? 'all' : (n === 0 ? 'none' : 'some')) : (ask === 'fourths' ? String(n) : String(n * 25)));
    return { type: 'chance', want, parents: [a, b], ways: n, ask, right, letters: L >= 8, level: L };
  }
  /** A partner for `p` with whom a baby with the wanted look can come (for a chance round that has to end with one). */
  function critterPartner(p, want, rng) {
    const g = want.gene, gn = geneOf('critter', g);
    const key = want.look === 'r' ? (lookOf(gn, p.genes[g]) === 'r' ? 'Dr' : 'rr') : 'DD';
    return named([critter({ [g]: key }, rng, { id: 'px' })], rng)[0];
  }
  /** The rounds a chapter's `data` asks for: one for 'breed', 'carrier' or 'chance', and for 'auto' one to three
   *  by level (breeding last, so the chapter always gets its critter). */
  function critterRounds(level, data, rng) {
    rng = rng || Math.random;
    data = data && typeof data === 'object' ? data : {};
    const L = Math.max(3, Math.min(14, Number(level) || 8));
    const want = wantOf(data.want, rng);
    const task = ['breed', 'carrier', 'chance'].indexOf(data.task) >= 0 ? data.task : 'auto';
    let rounds;
    if (task === 'breed') rounds = [critterBreed(L, want, rng)];
    else if (task === 'carrier') rounds = [critterCarrier(L, want, rng)];
    else if (task === 'chance') rounds = [Object.assign(critterChance(L, want, rng, L > 5), { last: true })];
    else if (L <= 5) rounds = [critterBreed(L, want, rng)];
    else if (L <= 9) rounds = [rng() < 0.5 ? critterCarrier(L, want, rng) : critterChance(L, want, rng, false), critterBreed(L, want, rng)];
    else rounds = [critterCarrier(L, want, rng), critterChance(L, want, rng, false), critterBreed(L, want, rng)];
    return { task, want, rounds };
  }

  return {
    STEPS, ROWS, PER_ROW, LITTER, ROUNDS, KINDS, LABS, TALK, MONSTER_NAMES, PET_NAMES, FACTS, POOL, FOURTHS, WANTS,
    wantOf, critter, critterBreed, critterCarrier, critterChance, critterPartner, critterRounds,
    band, seeded, kindOf, geneOf, letters, lettersOf, keyOf, lookOf, looks, carries, inPlay, shown, make, baby, describe, hiddenWords, nameFor,
    odds, chance, square, square16, mustCarry, rayGene, zap, founders, newTree, newcomer, breed, plainTree, rowOf, herd,
    challenge, deal, isRight, TYPES: Object.keys(MAKERS),
  };
})();
if (typeof window !== 'undefined') window.Genes = Genes;
if (typeof module !== 'undefined' && module.exports) module.exports = Genes;
