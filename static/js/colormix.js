/* OmniDex colormix.js — Color Lab: how paints and lights mix, the words for a color, and the rounds each level deals.
 *
 * Paint is mixed in the RYB cube (Gossett and Chen, "Paint Inspired Color Mixing and Compositing for
 * Visualization", 2004): the red, yellow and blue in the bowl are scaled so that the strongest is 1, and the
 * cube's eight corners are blended. So red and yellow make orange, yellow and blue green, red and blue purple,
 * and all three brown. (The all-three corner is a little lighter here than in the paper, so that it looks
 * brown and not black on the tablet.) White and black are stirred in afterwards by their share of the drops:
 * white makes a tint, black a shade, both a tone. Light is added instead (red, green and blue lights make
 * white); printer inks take light away (cyan, magenta, yellow). How alike two colors look is measured in OKLab
 * (Ottosson, 2020) times 100: about 2 is the smallest difference an eye can see.
 *
 * Every round a game can deal is plain data, made here, so that the tests can deal thousands of them and read
 * every line the game could say. The screen (colorlab.js) only draws them. Runs in a browser and under Node.
 */
(function () {
  'use strict';

  // ---- chance, and small helpers ------------------------------------------------------------------------
  const clamp01 = v => Math.max(0, Math.min(1, v));
  function shuffle(list, rng) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const pickOne = (list, rng) => list[Math.floor(rng() * list.length) % list.length];
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  /** "red", "red and yellow", "red, yellow and blue". */
  const and = list => (list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]);
  const total = d => Object.keys(d || {}).reduce((s, k) => s + (+d[k] || 0), 0);
  const plus = (a, b) => { const o = Object.assign({}, a); Object.keys(b || {}).forEach(k => { o[k] = (o[k] || 0) + b[k]; }); return o; };
  const times = (d, n) => { const o = {}; Object.keys(d).forEach(k => { o[k] = d[k] * n; }); return o; };
  /** Things not tried come first, then things missed, then the rest; a little chance mixed in (as in quizgames.js). */
  function byNeed(list, marks, idOf, rng) {
    const need = m => (!m ? 1 : (m.streak >= 2 ? 3 : (m.wrong > m.right ? 0 : 2)));
    return list.map(x => [need((marks || {})[idOf(x)]) + rng() * 1.6, x]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  }

  // ---- colors as numbers --------------------------------------------------------------------------------
  function hex(rgb) { return '#' + rgb.map(v => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0')).join('').toUpperCase(); }
  function rgbOf(h) { const s = String(h).replace('#', ''); return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16) / 255); }
  const linear = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  function oklab(color) {
    const [r, g, b] = (typeof color === 'string' ? rgbOf(color) : color).map(linear);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  /** How different two colors look (OKLab distance times 100). */
  function dE(a, b) { const p = oklab(a), q = oklab(b); return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
  const lightness = c => oklab(c)[0];
  /** Hue, saturation and value (0..360, 0..1, 0..1) to a color. */
  function hsv(h, s, v) {
    const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return hex([f(5), f(3), f(1)]);
  }

  // ---- paint ----------------------------------------------------------------------------------------------
  const CORNER = {
    none: [1, 1, 1], r: [1, 0, 0], y: [1, 1, 0], b: [0.163, 0.373, 0.6],
    ry: [1, 0.5, 0], rb: [0.5, 0, 0.5], yb: [0, 0.66, 0.2], ryb: [0.36, 0.2, 0.06],
  };
  /** A point of the RYB cube (each 0..1) as red, green and blue light. */
  function ryb(r, y, b) {
    const out = [0, 0, 0];
    const add = (w, c) => { for (let i = 0; i < 3; i++) out[i] += w * c[i]; };
    add((1 - r) * (1 - y) * (1 - b), CORNER.none); add(r * (1 - y) * (1 - b), CORNER.r);
    add((1 - r) * y * (1 - b), CORNER.y); add((1 - r) * (1 - y) * b, CORNER.b);
    add(r * y * (1 - b), CORNER.ry); add(r * (1 - y) * b, CORNER.rb);
    add((1 - r) * y * b, CORNER.yb); add(r * y * b, CORNER.ryb);
    return out;
  }
  const PAINTS = ['red', 'yellow', 'blue', 'white', 'black'];
  /** The color of the paint these drops make ({ red, yellow, blue, white, black }); null for an empty bowl. */
  function paint(drops) {
    const d = drops || {};
    const R = +d.red || 0, Y = +d.yellow || 0, B = +d.blue || 0, W = +d.white || 0, K = +d.black || 0;
    const colored = R + Y + B, all = colored + W + K;
    if (all <= 0) return null;
    const top = Math.max(R, Y, B), bend = v => Math.pow(v, 0.6);     // (a little of a second paint shows more than its share)
    const base = colored > 0 ? ryb(bend(R / top), bend(Y / top), bend(B / top)) : [1, 1, 1];
    const c = colored / all, w = W / all;                   // (black's share adds nothing: it is the dark it leaves)
    return hex(base.map(v => v * c + w));
  }
  /** The same paint, the smallest drops that make it ("2 red and 1 yellow"). */
  function lowest(drops) {
    const keys = PAINTS.filter(k => (drops[k] || 0) > 0);
    const g = keys.reduce((n, k) => gcd(n, drops[k]), 0) || 1;
    const o = {};
    keys.forEach(k => { o[k] = drops[k] / g; });
    return o;
  }
  const recipeWords = drops => and(PAINTS.filter(k => (drops[k] || 0) > 0).map(k => `${drops[k]} ${k}`));
  const recipeKey = drops => PAINTS.filter(k => (drops[k] || 0) > 0).map(k => (k === 'black' ? 'k' : k.charAt(0)) + drops[k]).join('');

  // ---- light, and printer inks ----------------------------------------------------------------------------
  /** Lights shining on one white spot: { red, green, blue }, each 0..1. */
  function light(on) { const o = on || {}; return hex([+o.red || 0, +o.green || 0, +o.blue || 0]); }
  /** Inks on white paper: { cyan, magenta, yellow }, each 0..1. Each takes away one color of the light. */
  function ink(inks) { const o = inks || {}; return hex([1 - (+o.cyan || 0), 1 - (+o.magenta || 0), 1 - (+o.yellow || 0)]); }
  const LIGHTS = ['red', 'green', 'blue'];
  const LIGHT_HEX = { red: '#FF0000', green: '#00FF00', blue: '#0000FF' };
  // what lights make together, and what to call it
  const LIGHT_MIX = {
    '': ['darkness', 'no light at all'], red: ['red'], green: ['green'], blue: ['blue'],
    'red+green': ['yellow'], 'green+blue': ['cyan', 'cyan, a bright blue-green'], 'red+blue': ['magenta', 'magenta, a bright pink-purple'],
    'red+green+blue': ['white'],
  };
  const lightKey = on => LIGHTS.filter(k => (on[k] || 0) > 0).join('+');
  const lightWords = on => LIGHT_MIX[lightKey(on)][0];
  const INKS = { cyan: '#00FFFF', magenta: '#FF00FF', yellow: '#FFFF00' };

  // ---- the painters' color wheel ------------------------------------------------------------------------
  // twelve colors, each made of drops: a tertiary is two drops of its primary to one of the other
  const WHEEL = [
    ['red', { red: 1 }], ['red-orange', { red: 2, yellow: 1 }], ['orange', { red: 1, yellow: 1 }], ['yellow-orange', { red: 1, yellow: 2 }],
    ['yellow', { yellow: 1 }], ['yellow-green', { yellow: 2, blue: 1 }], ['green', { yellow: 1, blue: 1 }], ['blue-green', { yellow: 1, blue: 2 }],
    ['blue', { blue: 1 }], ['blue-purple', { red: 1, blue: 2 }], ['purple', { red: 1, blue: 1 }], ['red-purple', { red: 2, blue: 1 }],
  ].map(([id, drops], at) => ({ id, words: id, drops, hex: paint(drops), at }));
  const SIX = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
  const PRIMARY = ['red', 'yellow', 'blue'], SECONDARY = ['orange', 'green', 'purple'];
  const wheelOf = id => WHEEL.find(w => w.id === id);
  /** A wheel of six (the primaries and secondaries) or of all twelve, in order round it. */
  const ring = n => (n === 6 ? SIX.map(wheelOf) : WHEEL.slice());
  const opposite = (id, n) => { const r = ring(n), i = r.findIndex(w => w.id === id); return r[(i + r.length / 2) % r.length]; };

  // ---- words for any paint the lab can make -------------------------------------------------------------
  // every color of the wheel, with white in it (light, pale), black (dark, very dark) or both (grayish);
  // the browns, the grays; a color is called by the nearest of these
  const NAMES = [];
  const named = (words, drops) => { NAMES.push({ words, drops, hex: paint(drops) }); };
  WHEEL.forEach(w => {
    const t = total(w.drops), id = w.id;
    const earthy = ['red-orange', 'orange', 'yellow-orange'].includes(id);
    named(id, w.drops);
    named(id === 'red' ? 'pink' : 'light ' + id, plus(w.drops, { white: t }));
    named(id === 'red' ? 'pink' : 'light ' + id, plus(w.drops, { white: t / 2 }));
    named(id === 'red' ? 'light pink' : 'pale ' + id, plus(w.drops, { white: 3 * t }));
    named(earthy ? ({ 'red-orange': 'reddish brown', orange: 'brown', 'yellow-orange': 'golden brown' })[id] : 'dark ' + id, plus(w.drops, { black: t }));
    named(earthy ? 'dark brown' : 'very dark ' + id, plus(w.drops, { black: 3 * t }));
    named('deep ' + id, plus(w.drops, { black: t / 3 }));
    named('deep ' + id, plus(w.drops, { black: t / 2 }));
    named('grayish ' + id, plus(times(w.drops, 2), { white: t, black: t }));
  });
  named('brown', { red: 1, yellow: 1, blue: 1 });
  named('brick red', { red: 3, yellow: 1, blue: 1 });
  named('rusty orange', { red: 2, yellow: 2, blue: 1 });
  named('plum', { red: 2, yellow: 1, blue: 2 });
  named('forest green', { red: 1, yellow: 2, blue: 3 });
  named('light brown', { red: 1, yellow: 1, blue: 1, white: 1 });
  named('tan', { red: 1, yellow: 1, blue: 1, white: 3 });
  named('dark brown', { red: 1, yellow: 1, blue: 1, black: 1 });
  named('white', { white: 1 });
  named('light gray', { white: 3, black: 1 });
  named('gray', { white: 1, black: 1 });
  named('dark gray', { white: 1, black: 3 });
  named('black', { black: 1 });
  /** What to call a paint (its hex, or its drops). */
  function nameOf(color) {
    const h = typeof color === 'string' ? color : paint(color);
    if (!h) return 'nothing yet';
    let best = NAMES[0], gap = Infinity;
    NAMES.forEach(n => { const d = dE(h, n.hex); if (d < gap) { gap = d; best = n; } });
    return best.words;
  }

  // the colors a small player is asked for, as paints of the lab's own
  const BASIC = {
    red: { red: 1 }, orange: { red: 1, yellow: 1 }, yellow: { yellow: 1 }, green: { yellow: 1, blue: 1 }, blue: { blue: 1 },
    purple: { red: 1, blue: 1 }, pink: { red: 1, white: 1 }, brown: { red: 1, yellow: 1, blue: 1 }, black: { black: 1 },
    white: { white: 1 }, gray: { white: 1, black: 1 },
    'light blue': { blue: 1, white: 1 }, 'dark blue': { blue: 1, black: 1 }, 'dark red': { red: 1, black: 1 },
    'light green': { yellow: 1, blue: 1, white: 2 }, 'dark green': { yellow: 1, blue: 1, black: 2 }, 'light purple': { red: 1, blue: 1, white: 2 },
  };
  const swatch = words => ({ id: words.replace(/ /g, '-'), words, hex: paint(BASIC[words] || (wheelOf(words) || {}).drops) });
  const TINT_BASES = ['red', 'orange', 'green', 'blue', 'purple'];
  // the pots on a bench: one scoop of each is poured
  const POTS = {
    red: { red: 1 }, yellow: { yellow: 1 }, blue: { blue: 1 }, white: { white: 1 }, black: { black: 1 },
    orange: { red: 1, yellow: 1 }, green: { yellow: 1, blue: 1 }, purple: { red: 1, blue: 1 },
  };
  const pot = id => ({ id, words: id, hex: paint(POTS[id]), drops: POTS[id] });
  const pourOf = ids => ids.reduce((d, id) => plus(d, POTS[id]), {});

  // ---- what the lab says, wherever it is not one round's own ------------------------------------------------
  const SAY = {
    welcome: 'Welcome to the Color Lab! Tap Start to mix some colors, or tap the paint brush to mix anything you like.',
    again: 'Back in the Color Lab! Tap Start to mix, or the paint brush to play.',
    free: 'Free mixing! Tap a pot to add a drop. Watch what you make.',
    freeLight: 'The light box! Turn the lights up and down, and watch what they make together.',
    kept: 'Kept! It is in your colors now.',
    full: 'Your colors are full. The oldest one makes room.',
    emptied: 'The bowl is empty. Tap a pot!',
    tapPots: 'Tap two pots to mix them.',
    stare: 'Stare at the black dot. Keep still while it counts down!',
    ghost: 'Now keep looking at the dot on the white card.',
  };
  const lines = {
    notThis: (tapped, wanted) => `That is the ${tapped} pot. Tap the ${wanted} pot!`,
    made: (pots, words) => `${cap(and(pots))} made ${words}. Try two other pots!`,
    madeInk: (inks, words) => `${cap(and(inks))} ink made ${words}. Try two other inks!`,
    youMade: words => `You made ${words}!`,
    wrongPot: (potId, want) => (want === 'white'
      ? `${cap(potId)} makes it darker. That is a shade. We need it lighter: start again!`
      : `${cap(potId)} makes it lighter. That is a tint. We need it darker: start again!`),
    tooFar: want => (want === 'white' ? 'Too light! One drop too many. Let us start again.' : 'Too dark! One drop too many. Let us start again.'),
    hintAdd: p => `Close! Try one more drop of ${p}.`,
    hintFar: p => `Not yet. It needs more ${p}.`,
    hintNone: p => `This card has no ${p} in it. Empty the bowl and try again!`,
    hintStart: p => `Start with a drop of ${p}.`,
    recipe: drops => `The recipe was ${recipeWords(drops)}.`,
    counted: (n, p) => `${n} ${p}.`,
    soFar: n => (n === 1 ? 'One drop. Is it the same as the card?' : `${n} drops. Is it the same as the card?`),
    addFirst: 'Add some drops first!',
    tapFirst: 'Tap a pot first!',
    keptColor: (words, drops) => `${cap(words)}: ${recipeWords(drops)}.`,
    lightNamed: words => `${cap(words)} light!`,
    lightTry: words => `That makes ${words} light. Try again!`,
    lightMore: k => `Try more ${k} light.`,
    lightLess: k => `Try less ${k} light.`,
    lightRecipe: on => `It was ${and(LIGHTS.filter(k => on[k] > 0).map(k => `${k} at ${on[k] === 1 ? 'full' : Math.round(on[k] * 100) + '%'}`))}.`,
  };

  /** What to try next in the drops game, worked out from the card's own recipe: the smallest batch of the recipe
   *  that holds every drop already in the bowl, and the drop it lacks most. Followed, it always gets there. (A paint
   *  the card has none of cannot be taken out again: then the bowl is emptied.) */
  function hint(drops, target) {
    const need = PAINTS.filter(p => (target[p] || 0) > 0);
    const stray = PAINTS.find(p => (drops[p] || 0) > 0 && !need.includes(p));
    if (stray) return lines.hintNone(stray);
    if (!total(drops)) return lines.hintStart(need.slice().sort((a, b) => target[b] - target[a])[0]);
    const k = Math.max(1, ...need.map(p => Math.ceil((drops[p] || 0) / target[p])));
    let lack = null;
    need.forEach(p => { const miss = k * target[p] - (drops[p] || 0); if (miss > 0 && (!lack || miss > lack.miss)) lack = { p, miss }; });
    if (!lack) return lines.hintAdd(need[0]);
    return dE(paint(drops), paint(target)) < 10 ? lines.hintAdd(lack.p) : lines.hintFar(lack.p);
  }
  /** What to try next with the light box's dials: the light furthest from where it should be. */
  function lightHint(on, target) {
    let best = null;
    LIGHTS.forEach(k => { const d = (target[k] || 0) - (on[k] || 0); if (Math.abs(d) > 0.01 && (!best || Math.abs(d) > Math.abs(best.d))) best = { k, d }; });
    if (!best) return lines.lightMore('red');
    return best.d > 0 ? lines.lightMore(best.k) : lines.lightLess(best.k);
  }

  // =========================================================================================================
  // The rounds. Each is plain data: what it asks, what it shows, which answer is right, and what is said.
  // =========================================================================================================
  const DECKS = {
    3: ['name', 'name', 'name', 'mix', 'mix', 'mix', 'make', 'make'],
    4: ['name', 'name', 'mix', 'mix', 'mix', 'make', 'make', 'make'],
    5: ['mix', 'make', 'make', 'tint', 'tint', 'order', 'order', 'warm'],
    6: ['mix', 'make', 'make', 'tint', 'tint', 'order', 'order', 'warm'],
    7: ['wheel', 'wheel', 'opposite', 'tertiary', 'tertiary', 'match', 'match', 'order'],
    8: ['wheel', 'opposite', 'opposite', 'tertiary', 'match', 'match', 'tint', 'warm'],
    9: ['lightmake', 'lightwhat', 'why', 'rainbow', 'paintlight', 'match', 'opposite', 'wheel'],
    10: ['lightmake', 'lightmake', 'lightwhat', 'why', 'why', 'rainbow', 'paintlight', 'match'],
    11: ['hsv', 'tone', 'harmony', 'inks', 'eyes', 'afterimage', 'lightmake', 'match'],
    12: ['hsv', 'hsv', 'tone', 'harmony', 'inks', 'eyes', 'afterimage', 'match'],
    13: ['hsv', 'tone', 'harmony', 'harmony', 'inks', 'eyes', 'dimmer', 'match'],
    14: ['hsv', 'tone', 'harmony', 'inks', 'eyes', 'dimmer', 'afterimage', 'match'],
  };
  const deckOf = level => DECKS[Math.max(3, Math.min(14, Math.round(level) || 8))];
  /** Which kinds of round a level can deal. */
  const kindsAt = level => [...new Set(deckOf(level))];

  /** Answers that look clearly different from the right one and from each other. */
  function decoys(right, pool, n, rng, apart) {
    const out = [];
    shuffle(pool, rng).forEach(c => {
      if (out.length >= n || c.id === right.id) return;
      if (dE(c.hex, right.hex) < (apart || 22) || out.some(o => dE(o.hex, c.hex) < (apart || 22))) return;
      out.push(c);
    });
    return out;
  }
  const wrongMap = (answers, right, line) => { const o = {}; answers.forEach(a => { if (a.id !== right) o[a.id] = line(a); }); return o; };

  const MAKERS = {
    // hear a color, tap it
    name(L, rng, marks, used) {
      const pool = (L <= 3 ? ['red', 'yellow', 'blue', 'green', 'orange', 'purple'] : ['red', 'yellow', 'blue', 'green', 'orange', 'purple', 'pink', 'brown', 'black', 'white', 'gray']).map(swatch);
      const right = byNeed(pool.filter(c => !used.has('name:' + c.id)), marks, c => 'name:' + c.id, rng)[0];
      const answers = shuffle([right].concat(decoys(right, pool, L <= 3 ? 2 : 3, rng, 25)), rng);
      const fact = PRIMARY.includes(right.id) && L >= 4 ? ` ${cap(right.words)} is a primary color: no mix of other paints can make it.` : '';
      return {
        view: 'choose', item: 'name:' + right.id, ask: `Tap the ${right.words} paint!`, answers, right: right.id, names: false, splats: true,
        praise: `Yes! That is ${right.words}.${fact}`, miss: `That was ${right.words}.`,
        onWrong: wrongMap(answers, right.id, a => `That one is ${a.words}. Find ${right.words}!`),
      };
    },
    // pour two (or three) pots into the bowl, then say what was made
    mix(L, rng, marks, used) {
      const MIXES = [
        [['red', 'yellow'], 'orange', 3], [['yellow', 'blue'], 'green', 3], [['red', 'blue'], 'purple', 3],
        [['red', 'white'], 'pink', 4], [['white', 'black'], 'gray', 4], [['red', 'yellow', 'blue'], 'brown', 4],
        [['blue', 'white'], 'light blue', 5], [['blue', 'black'], 'dark blue', 5],
        [['orange', 'blue'], 'brown', 6], [['red', 'green'], 'brown', 6], [['purple', 'yellow'], 'brown', 6], [['red', 'black'], 'dark red', 6],
      ].filter(m => m[2] <= L);
      const m = byNeed(MIXES.filter(x => !used.has('mix:' + x[0].join('+'))), marks, x => 'mix:' + x[0].join('+'), rng)[0];
      const [pots, result] = m;
      const right = swatch(result);
      const pool = (L <= 4 ? ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'black', 'white', 'gray']
        : Object.keys(BASIC)).map(swatch);
      const answers = shuffle([right].concat(decoys(right, pool, 2, rng, 25)), rng);
      const prim = pots.find(p => PRIMARY.includes(p)), second = pots.find(p => SECONDARY.includes(p));
      const why = {
        orange: 'Orange is a secondary color: two primaries make it.', green: 'Green is a secondary color: two primaries make it.',
        purple: 'Purple is a secondary color: two primaries make it.', pink: 'White makes red lighter, and light red is pink.',
        gray: 'Black and white make gray.', 'light blue': 'White makes a color lighter.', 'dark blue': 'Black makes a color darker.',
        'dark red': 'Black makes a color darker.',
        brown: second ? `${cap(second)} is made of two primaries, so with ${prim} all three are in the bowl. That makes brown.`
          : 'All three primaries together make brown.',
      }[result];
      return {
        view: 'pour', item: 'mix:' + pots.join('+'), pots: pots.map(pot), steps: pots.slice(), scripted: true,
        ask: `Let's mix ${and(pots)}! Tap the ${pots[0]} pot.`,
        stepLines: pots.map((p, i) => (i === 0 ? `Tap the ${p} pot.` : (i === pots.length - 1 ? `Now tap the ${p} pot.` : `Next, the ${p} pot.`))),
        then: { ask: 'What color did we make?', answers, right: right.id },
        result: paint(pourOf(pots)), names: L >= 6,
        praise: `Yes! ${cap(and(pots))} make ${right.words}. ${why}`, miss: `${cap(and(pots))} make ${right.words}. ${why}`,
        onWrong: wrongMap(answers, right.id, a => `Not ${a.words}. Look at the bowl again!`),
      };
    },
    // tap two pots to make the color asked for
    make(L, rng, marks, used) {
      const MAKES = [['orange', ['red', 'yellow'], 3], ['green', ['yellow', 'blue'], 3], ['purple', ['red', 'blue'], 3],
        ['pink', ['red', 'white'], 5], ['gray', ['white', 'black'], 5], ['light blue', ['blue', 'white'], 5],
        ['dark blue', ['blue', 'black'], 6], ['dark red', ['red', 'black'], 6]].filter(m => m[2] <= L);
      const m = byNeed(MAKES.filter(x => !used.has('make:' + x[0].replace(/ /g, '-'))), marks, x => 'make:' + x[0].replace(/ /g, '-'), rng)[0];
      const [words, recipe] = m;
      const ids = L <= 4 ? ['red', 'yellow', 'blue'] : ['red', 'yellow', 'blue', 'white', 'black'];
      const tries = {};
      ids.forEach((a, i) => ids.slice(i + 1).forEach(b => {
        const key = [a, b].sort().join('+');
        if (key !== recipe.slice().sort().join('+')) tries[key] = lines.made([a, b], nameOf(pourOf([a, b])));
      }));
      const why = { orange: 'Red and yellow make orange.', green: 'Yellow and blue make green.', purple: 'Red and blue make purple.',
        pink: 'White makes red lighter: pink.', gray: 'Black and white make gray.', 'light blue': 'White makes blue lighter.',
        'dark blue': 'Black makes blue darker.', 'dark red': 'Black makes red darker.' }[words];
      return {
        view: 'pour', item: 'make:' + words.replace(/ /g, '-'), pots: ids.map(pot), scripted: false, target: swatch(words),
        recipe: recipe.slice().sort(), tries, names: L >= 6,
        ask: `Can you make ${words}? Tap two pots to mix them.`,
        praise: `Yes! ${why}`, miss: `${why} Look!`,
      };
    },
    // add white (a tint) or black (a shade), a drop at a time, to match the card
    tint(L, rng, marks, used) {
      const id = o => `tint:${o[0]}:${o[1] === 'white' ? 'w' : 'k'}${o[2]}`;
      const [b, p, n] = byNeed(tintOptions(L).filter(o => !used.has(id(o))), marks, id, rng)[0];
      return tintRound(b, p, n, L);
    },
    // the same color, lighter and darker: tap from the lightest to the darkest
    order(L, rng, marks, used) {
      const bases = ['red', 'orange', 'green', 'blue', 'purple'].filter(b => !used.has('order:' + b));
      const b = byNeed(bases, marks, x => 'order:' + x, rng)[0];
      const steps = L <= 5 ? [{ white: 3 }, {}, { black: 1 }] : (L === 6 ? [{ white: 3 }, { white: 1 }, {}, { black: 1 }] : [{ white: 3 }, { white: 1 }, {}, { black: 1 }, { black: 3 }]);
      const swatches = steps.map((s, i) => { const d = plus(BASIC[b], s); return { id: 's' + i, hex: paint(d), words: nameOf(d), drops: d }; });
      const answer = swatches.slice().sort((x, y) => lightness(y.hex) - lightness(x.hex)).map(s => s.id);
      return {
        view: 'order', item: 'order:' + b, swatches: shuffle(swatches, rng), answer, names: false, dir: 'light',
        ask: L <= 5 ? 'Tap the lightest color first, then the next, all the way to the darkest.' : 'Tap the colors in order, from the lightest to the darkest.',
        wrong: 'Look again: which one is the lightest of those left?',
        praise: 'Yes! Lightest to darkest. White made the tints, and black made the shades.',
        miss: 'Lightest to darkest: white makes the tints, and black makes the shades.',
      };
    },
    // warm like the sun, or cool like ice
    warm(L, rng) {
      const warm = L <= 5 ? ['red', 'orange', 'yellow'] : ['red', 'orange', 'yellow', 'red-orange', 'yellow-orange'];
      const cool = L <= 5 ? ['green', 'blue', 'purple'] : ['green', 'blue', 'purple', 'blue-green', 'blue-purple'];
      const n = L <= 5 ? 2 : 3;
      const items = shuffle(shuffle(warm, rng).slice(0, n).map(id => ({ id, side: 'warm' })).concat(shuffle(cool, rng).slice(0, n).map(id => ({ id, side: 'cool' }))), rng)
        .map(x => Object.assign(x, { words: x.id, hex: wheelOf(x.id).hex }));
      return {
        view: 'sort', item: 'warmcool', items, names: L >= 6,
        sides: [{ id: 'warm', words: 'Warm', icon: '☀️' }, { id: 'cool', words: 'Cool', icon: '❄️' }],
        ask: 'Is each color warm, like the sun? Or cool, like ice?',
        itemAsk: items.map(x => `${cap(x.words)}: warm or cool?`),
        itemRight: items.map(x => (x.side === 'warm' ? `Yes! ${cap(x.words)} is warm, like fire.` : `Yes! ${cap(x.words)} is cool, like water.`)),
        itemWrong: items.map(x => (x.side === 'warm' ? `${cap(x.words)} is warm, like fire and sunshine.` : `${cap(x.words)} is cool, like water and ice.`)),
        praise: 'Warm colors are the colors of fire and sunshine. Cool colors are the colors of water, ice and shady trees.',
        miss: 'Warm colors are the colors of fire and sunshine. Cool colors are the colors of water, ice and shady trees.',
      };
    },
    // a color wheel with a gap
    wheel(L, rng, marks, used) {
      const n = L <= 7 ? 6 : 12, r = ring(n);
      const gaps = r.filter(w => !used.has('wheel:' + w.id));
      const gap = byNeed(gaps, marks, w => 'wheel:' + w.id, rng)[0];
      const i = r.indexOf(gap), a = r[(i + n - 1) % n], b = r[(i + 1) % n];
      const answers = shuffle([gap].concat(decoys(gap, r.filter(w => w !== a && w !== b), 2, rng, 18)), rng);
      const why = PRIMARY.includes(gap.id)
        ? `${cap(gap.words)} is a primary color. It sits between ${a.words} and ${b.words}, two colors it helps make.`
        : (SECONDARY.includes(gap.id) ? `${cap(gap.words)} sits between ${a.words} and ${b.words}, because ${a.words} and ${b.words} make ${gap.words}.`
          : `${cap(gap.words)} sits between ${a.words} and ${b.words}: it is a mix of the two.`);
      return {
        view: 'choose', item: 'wheel:' + gap.id, ask: 'Which color is missing from the color wheel?', answers, right: gap.id, names: L >= 6,
        pic: { type: 'wheel', n, gap: gap.id },
        praise: `Yes! ${why}`, miss: why,
        onWrong: wrongMap(answers, gap.id, x => `Not ${x.words}. Look at the colors on each side of the gap.`),
      };
    },
    // the color opposite, on the wheel
    opposite(L, rng, marks, used) {
      const n = L <= 8 ? 6 : 12, r = ring(n);
      const from = byNeed(r.filter(w => !used.has('opp:' + w.id)), marks, w => 'opp:' + w.id, rng)[0];
      const right = opposite(from.id, n);
      const near = n === 12 ? [r[(r.indexOf(right) + 1) % n]] : [];
      const answers = shuffle([right].concat(near, decoys(right, r.filter(w => w !== from && !near.includes(w)), 2 - near.length, rng, 18)), rng);
      const why = `${cap(from.words)} and ${right.words} are opposites, called complementary colors. Side by side, each makes the other look brighter.`;
      return {
        view: 'choose', item: 'opp:' + from.id, ask: `Which color is opposite ${from.words} on the color wheel?`, answers, right: right.id, names: true,
        pic: { type: 'wheel', n, mark: from.id },
        praise: `Yes! ${why}`, miss: why,
        onWrong: wrongMap(answers, right.id, x => `Not ${x.words}. Follow a line straight across the middle.`),
      };
    },
    // a primary and the secondary beside it
    tertiary(L, rng, marks, used) {
      const T = [['red', 'orange', 'red-orange'], ['yellow', 'orange', 'yellow-orange'], ['yellow', 'green', 'yellow-green'],
        ['blue', 'green', 'blue-green'], ['blue', 'purple', 'blue-purple'], ['red', 'purple', 'red-purple']];
      const t = byNeed(T.filter(x => !used.has('ter:' + x[2])), marks, x => 'ter:' + x[2], rng)[0];
      const right = wheelOf(t[2]);
      const answers = shuffle([right].concat(decoys(right, WHEEL.filter(w => !t.slice(0, 2).includes(w.id)), 2, rng, 18)), rng);
      return {
        view: 'pour', item: 'ter:' + t[2], pots: [pot(t[0]), pot(t[1])], steps: [t[0], t[1]], scripted: true, names: true,
        ask: `Let's mix ${t[0]} and ${t[1]}! Tap the ${t[0]} pot.`, stepLines: [`Tap the ${t[0]} pot.`, `Now tap the ${t[1]} pot.`],
        then: { ask: 'What color did we make?', answers, right: right.id }, result: right.hex,
        praise: `Yes! ${cap(t[0])} and ${t[1]} make ${t[2]}. A primary and a secondary color make a tertiary color.`,
        miss: `${cap(t[0])} and ${t[1]} make ${t[2]}: a tertiary color, a primary mixed with a secondary.`,
        onWrong: wrongMap(answers, right.id, x => `Not ${x.words}. Which two colors went in?`),
      };
    },
    // drops of paint, counted, to match a card
    match(L, rng, marks, used) {
      const pots = L <= 7 ? ['red', 'yellow', 'blue'] : (L <= 8 ? ['red', 'yellow', 'blue', 'white'] : ['red', 'yellow', 'blue', 'white', 'black']);
      const most = L <= 8 ? 4 : (L <= 10 ? 5 : 6);
      const recipes = matchRecipes(pots, most, L);
      const key = r => 'match:' + recipeKey(r);
      const recipe = byNeed(recipes.filter(r => !used.has(key(r))), marks, key, rng)[0];
      const words = nameOf(recipe);
      return {
        view: 'drops', item: key(recipe), base: {}, pots, auto: false, tries: 3, names: true,
        target: { drops: recipe, hex: paint(recipe), words },
        ask: L <= 8 ? 'Match the card! Add drops of paint one at a time, and count them. Then tap Done.' : 'Match the card! Add drops one at a time, then tap Done.',
        praise: `Spot on! ${cap(recipeWords(recipe))} make this ${words}.`,
        miss: lines.recipe(recipe),
      };
    },
    // which lights make this light?
    lightmake(L, rng, marks, used) {
      const ids = ['yellow', 'cyan', 'magenta', 'white'];
      const id = byNeed(ids.filter(x => !used.has('light:' + x)), marks, x => 'light:' + x, rng)[0];
      return lightRound(id);
    },
    // two lights on one spot: what color is it?
    lightwhat(L, rng, marks, used) {
      const T = [['red', 'green', 'yellow', 'brown'], ['green', 'blue', 'cyan', 'blue-green'], ['red', 'blue', 'magenta', 'purple']];
      const t = byNeed(T.filter(x => !used.has(`lightq:${x[0]}+${x[1]}`)), marks, x => `lightq:${x[0]}+${x[1]}`, rng)[0];
      const [a, b, id, paintWords] = t;
      const right = { id, words: id, hex: light({ [a]: 1, [b]: 1 }) };
      const others = [['yellow', '#FFFF00'], ['cyan', '#00FFFF'], ['magenta', '#FF00FF'], ['white', '#FFFFFF']]
        .filter(x => x[0] !== id).map(([w, h]) => ({ id: w, words: w, hex: h }));
      const answers = shuffle([right].concat(shuffle(others, rng).slice(0, 2)), rng);
      return {
        view: 'choose', item: `lightq:${a}+${b}`, ask: `${cap(a)} light and ${b} light shine on the same spot. What color is the spot?`,
        answers, right: id, names: true, pic: { type: 'venn', on: [a, b], hide: true },
        praise: `Yes! ${cap(a)} and ${b} paint would make ${paintWords}, but light adds up: ${a} and ${b} light make ${id}.`,
        miss: `Light adds up: ${a} and ${b} light make ${id}. Paint would have made ${paintWords}.`,
        onWrong: wrongMap(answers, id, x => `Not ${x.words}.`),
      };
    },
    // why things look the color they do
    why(L, rng, marks, used) {
      const Q = WHY.filter(q => q.from <= L && !used.has('why:' + q.id));
      const q = byNeed(Q.length ? Q : WHY.filter(x => x.from <= L), marks, x => 'why:' + x.id, rng)[0];
      return quiz(q, 'why', rng);
    },
    paintlight(L, rng, marks, used) {
      const Q = PAINT_LIGHT.filter(q => q.from <= L && !used.has('pl:' + q.id));
      const q = byNeed(Q.length ? Q : PAINT_LIGHT.filter(x => x.from <= L), marks, x => 'pl:' + x.id, rng)[0];
      return quiz(q, 'pl', rng);
    },
    eyes(L, rng, marks, used) {
      const Q = EYES.filter(q => q.from <= L && !used.has('eye:' + q.id));
      const q = byNeed(Q.length ? Q : EYES.filter(x => x.from <= L), marks, x => 'eye:' + x.id, rng)[0];
      return quiz(q, 'eye', rng);
    },
    // the colors of the rainbow, in order
    rainbow(L, rng) {
      const order = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
      const swatches = order.map(id => ({ id, words: id, hex: wheelOf(id).hex }));
      return {
        view: 'order', item: 'rainbow', swatches: shuffle(swatches, rng), answer: order, names: true, dir: 'rainbow', pic: { type: 'rainbow' },
        ask: L <= 9 ? 'Tap the colors of the rainbow in order, starting with red on the outside.' : 'Tap the colors of the rainbow in order, from the outside in.',
        wrong: 'Not yet. Which color comes next in the rainbow?',
        praise: 'Yes! Red, orange, yellow, green, blue, purple. Some people count seven, splitting the blue and purple end into three.',
        miss: 'A rainbow goes red, orange, yellow, green, blue, purple, from the outside in.',
      };
    },
    // hue, saturation and value
    hsv(L, rng, marks, used) {
      const types = ['sat', 'val', 'diff'].filter(t => !used.has('hsv:' + t));
      const type = byNeed(types.length ? types : ['sat', 'val', 'diff'], marks, t => 'hsv:' + t, rng)[0];
      const h = pickOne([0, 30, 50, 120, 180, 210, 270, 320], rng);
      if (type === 'sat') {
        const hs = pickOne([0, 30, 120, 210, 270, 320], rng);
      const strong = { id: 'strong', words: 'the strong one', hex: hsv(hs, 1, 0.9) }, dull = { id: 'dull', words: 'the dull one', hex: hsv(hs, 0.2, 0.9) };
        return {
          view: 'choose', item: 'hsv:sat', ask: 'Which of these two is more saturated?', answers: shuffle([strong, dull], rng), right: 'strong', names: false,
          praise: 'Yes! Saturation is how strong and pure a color is. The duller one has gray in it.',
          miss: 'Saturation is how strong and pure a color is. The bright one is more saturated.',
          onWrong: { dull: 'That one is duller: less saturated.' },
        };
      }
      if (type === 'val') {
        const hi = { id: 'high', words: 'the light one', hex: hsv(h, 0.75, 0.98) }, lo = { id: 'low', words: 'the dark one', hex: hsv(h, 0.75, 0.42) };
        return {
          view: 'choose', item: 'hsv:val', ask: 'Which of these two has the higher value?', answers: shuffle([hi, lo], rng), right: 'high', names: false,
          praise: 'Yes! Value is how light or dark a color is. White has the highest value, black the lowest.',
          miss: 'Value is how light or dark a color is. The lighter one has the higher value.',
          onWrong: { low: 'That one is darker: a lower value.' },
        };
      }
      const what = pickOne(['hue', 'saturation', 'value'], rng);
      const pair = what === 'hue' ? [hsv(h, 0.85, 0.9), hsv((h + 120) % 360, 0.85, 0.9)]
        : (what === 'saturation' ? [hsv(h, 0.95, 0.9), hsv(h, 0.3, 0.9)] : [hsv(h, 0.8, 0.95), hsv(h, 0.8, 0.45)]);
      const answers = ['hue', 'saturation', 'value'].map(w => ({ id: w, words: cap(w), text: true }));
      const said = { hue: 'Hue is the color itself: where it sits on the wheel.', saturation: 'Saturation is how strong the color is.', value: 'Value is how light or dark it is.' }[what];
      return {
        view: 'choose', item: 'hsv:diff', ask: 'These two are different in one way only. Is it their hue, their saturation or their value?',
        answers, right: what, names: true, pic: { type: 'pair', hexes: pair },
        praise: `Yes! ${said}`, miss: `It was the ${what}. ${said}`,
        onWrong: wrongMap(answers, what, x => `Not the ${x.id}.`),
      };
    },
    // tints, shades and tones
    tone(L, rng, marks, used) {
      const bases = ['red', 'orange', 'green', 'blue', 'purple'].filter(x => !used.has('tone:' + x));
      const b = byNeed(bases.length ? bases : ['blue'], marks, x => 'tone:' + x, rng)[0];
      const which = pickOne(L <= 11 ? ['tone', 'tint', 'shade'] : ['tone', 'tone', 'tint', 'shade'], rng);
      const base = BASIC[b];
      const all = [
        { id: 'tint', words: 'the tint', hex: paint(plus(base, { white: 1 })) },
        { id: 'shade', words: 'the shade', hex: paint(plus(base, { black: 1 })) },
        { id: 'tone', words: 'the tone', hex: paint(plus(times(base, 2), { white: 1, black: 1 })) },
      ];
      const ask = { tone: `Here is ${b}. Which one has gray mixed in? That is a tone.`, tint: `Here is ${b}. Which one has white mixed in? That is a tint.`,
        shade: `Here is ${b}. Which one has black mixed in? That is a shade.` }[which];
      return {
        view: 'choose', item: 'tone:' + b, ask, answers: shuffle(all, rng), right: which, names: false, pic: { type: 'base', hex: paint(base), words: b },
        praise: 'Yes! White makes a tint, black makes a shade, and gray makes a tone: softer and duller.',
        miss: `That was the ${which}. White makes a tint, black a shade, and gray a tone.`,
        onWrong: wrongMap(all, which, x => `That is ${x.words}.`),
      };
    },
    // sets of colors that go together
    harmony(L, rng, marks, used) {
      const types = (L <= 11 ? ['triad', 'analogous', 'pair'] : ['triad', 'analogous', 'pair', 'split']).filter(t => !used.has('harm:' + t));
      const type = byNeed(types.length ? types : ['triad', 'analogous'], marks, t => 'harm:' + t, rng)[0];
      const shapeOf = { triad: [0, 4, 8], analogous: [0, 1, 2], pair: [0, 6], split: [0, 5, 7] };
      const make = (shape, at) => shape.map(s => (s + at) % 12);
      const sorted = set => set.slice().sort((x, y) => x - y).join();
      const isKind = (set, kind) => {
        for (let at = 0; at < 12; at++) if (sorted(make(shapeOf[kind], at)) === sorted(set)) return true;
        return false;
      };
      const size = shapeOf[type].length;
      const right = make(shapeOf[type], Math.floor(rng() * 12));
      const others = [];
      let guard = 0;
      while (others.length < 2 && guard++ < 2000) {
        const set = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], rng).slice(0, size);
        if (Object.keys(shapeOf).some(k => shapeOf[k].length === size && isKind(set, k))) continue;   // a wrong answer is no kind at all
        if (others.concat([right]).some(o => sorted(o) === sorted(set))) continue;
        others.push(set);
      }
      const asSet = (set, id) => ({ id, words: 'this set', set: set.slice(), hexes: set.map(i => WHEEL[i].hex), names: set.map(i => WHEEL[i].id) });
      const answers = shuffle([asSet(right, 'right')].concat(others.map((s, i) => asSet(s, 'other' + i))), rng);
      const ask = { triad: 'Which set is a triad: three colors spaced evenly around the wheel?', analogous: 'Which set is analogous: three neighbors on the wheel?',
        pair: 'Which pair is complementary: two colors straight across the wheel from each other?', split: 'Which set is split-complementary: one color, and the two beside its opposite?' }[type];
      const why = { triad: 'A triad is three colors spaced evenly round the wheel: bold, and balanced.', analogous: 'Analogous colors sit side by side on the wheel: calm, and easy on the eye.',
        pair: 'Complementary colors are opposites: side by side they make each other look brighter.', split: 'Split-complementary is a color with the two neighbors of its opposite: lively, but less of a clash.' }[type];
      return {
        view: 'choose', item: 'harm:' + type, ask, answers, right: 'right', names: false, sets: true,
        praise: `Yes! ${why}`, miss: why, onWrong: wrongMap(answers, 'right', () => 'Not that one. Look at where the dots sit on the wheel.'),
      };
    },
    // printer inks
    inks(L, rng, marks, used) {
      if (L >= 12 && !used.has('inks:black') && rng() < 0.35) return quiz(INK_BLACK, 'inks', rng);
      const T = [['blue', ['cyan', 'magenta']], ['green', ['cyan', 'yellow']], ['red', ['magenta', 'yellow']]];
      const t = byNeed(T.filter(x => !used.has('inks:' + x[0])), marks, x => 'inks:' + x[0], rng)[0];
      const [id, recipe] = t;
      const ids = ['cyan', 'magenta', 'yellow'];
      const tries = {};
      ids.forEach((a, i) => ids.slice(i + 1).forEach(b => {
        const key = [a, b].sort().join('+');
        if (key !== recipe.slice().sort().join('+')) tries[key] = lines.madeInk([a, b], inkWords(key));
      }));
      return {
        view: 'pour', item: 'inks:' + id, ink: true, pots: ids.map(k => ({ id: k, words: k, hex: INKS[k] })), scripted: false, names: true,
        target: { id, words: id, hex: ink({ [recipe[0]]: 1, [recipe[1]]: 1 }) }, recipe: recipe.slice().sort(), tries,
        ask: `A printer has cyan, magenta and yellow ink. Which two make ${id}? Tap two inks.`,
        praise: `Yes! ${cap(and(recipe))} make ${id}. Each ink soaks up one color of light, and what is left is ${id}.`,
        miss: `${cap(and(recipe))} ink make ${id}.`,
      };
    },
    // the eye gets tired of a color, and sees its opposite
    afterimage(L, rng, marks, used) {
      // the shape, its color, the ghost it leaves (its opposite, faint), and another faint color that it is not
      const T = [['heart', 'red', '#E8202A', 'blue-green', '#A8ECEC', 'pink-purple', '#F2B2EA'], ['star', 'yellow', '#F7D600', 'blue', '#B4C0F4', 'yellow', '#F4F0A6'],
        ['leaf', 'green', '#1FA640', 'pink-purple', '#F2B2EA', 'yellow', '#F4F0A6'], ['fish', 'blue', '#1F4FD6', 'yellow', '#F4F0A6', 'pink-purple', '#F2B2EA']];
      const t = byNeed(T.filter(x => !used.has('after:' + x[0])), marks, x => 'after:' + x[0], rng)[0];
      const [shape, color, h, ghost, ghostHex, other, otherHex] = t;
      const right = { id: 'ghost', words: ghost, hex: ghostHex };
      const same = { id: 'same', words: color, hex: h };
      const third = { id: 'other', words: other === color ? 'pale ' + other : other, hex: otherHex };
      return {
        view: 'stare', item: 'after:' + shape, shape, color, hex: h, ghostHex, seconds: 15, names: true,
        ask: `Stare at the black dot on the ${color} ${shape}. Keep still while it counts down!`,
        then: { ask: `What color was the ghost ${shape} on the white card?`, answers: shuffle([right, same, third], rng), right: 'ghost' },
        praise: `Yes! The cells in your eyes that see ${color} got tired, so for a moment the white card looked like ${color}'s opposite: ${ghost}.`,
        miss: `Most people see a ${ghost} ghost: the cells that see ${color} get tired, so white looks like ${color}'s opposite.`,
        onWrong: { same: `Most people see the opposite, not ${color}.`, other: `Most people see ${ghost}, the opposite of ${color}.` },
      };
    },
    // the light box with dials
    dimmer(L, rng, marks, used) {
      const words = byNeed(Object.keys(DIMS).filter(x => !used.has('dim:' + x.replace(/ /g, '-'))), marks, x => 'dim:' + x.replace(/ /g, '-'), rng)[0];
      return dimRound(words);
    },
  };
  /** What a tint or shade round can ask for at a level: [base, 'white' or 'black', drops], each drop one that shows. */
  function tintOptions(L) {
    const options = [];
    TINT_BASES.forEach(b => ['white', 'black'].forEach(p => [1, 2, 3].forEach(n => {
      if (L <= 5 && (p !== 'white' || n > 1)) return;
      if (L === 6 && n > 2) return;
      if (p === 'black' && n > 2) return;
      options.push([b, p, n]);
    })));
    return options.filter(([b, p, n]) => visibleSteps(b, p, n));
  }
  /** Each drop of white (or black) into this base shows, and so does one drop too many. */
  function visibleSteps(b, p, n) {
    const step = k => paint(plus(BASIC[b], { [p]: k }));
    for (let k = 1; k <= n + 1; k++) if (dE(step(k - 1), step(k)) < 6) return false;
    return true;
  }
  /** The base color in the bowl; n drops of white (a tint) or black (a shade) make the card. */
  function tintRound(b, p, n, L) {
    const target = plus(BASIC[b], { [p]: n });
    const words = nameOf(target);
    const tint = p === 'white';
    return {
      view: 'drops', item: `tint:${b}:${tint ? 'w' : 'k'}${n}`, base: Object.assign({}, BASIC[b]), pots: ['white', 'black'], auto: true, want: p,
      target: { drops: target, hex: paint(target), words }, names: L >= 6, baseWords: b,
      ask: L <= 5 ? `Make ${words}! Add drops of ${p} to make the ${b} ${tint ? 'lighter' : 'darker'}.` : `Make the ${b} match the card. Add white or black, one drop at a time.`,
      praise: tint ? `Yes! White makes a color lighter. A lighter ${b} is called a tint.` : `Yes! Black makes a color darker. A darker ${b} is called a shade.`,
      miss: tint ? `White makes a color lighter: that is a tint. It took ${n} white.` : `Black makes a color darker: that is a shade. It took ${n} black.`,
    };
  }

  // lights on or off: what each set of them makes; and lights turned part way, for the dials
  const LIGHT_SETS = { red: { red: 1 }, green: { green: 1 }, blue: { blue: 1 }, yellow: { red: 1, green: 1 }, cyan: { green: 1, blue: 1 },
    magenta: { red: 1, blue: 1 }, white: { red: 1, green: 1, blue: 1 } };
  const DIMS = { orange: { red: 1, green: 0.5, blue: 0 }, gold: { red: 1, green: 0.75, blue: 0 }, 'lime green': { red: 0.5, green: 1, blue: 0 },
    'sky blue': { red: 0.5, green: 0.75, blue: 1 }, pink: { red: 1, green: 0.5, blue: 0.75 }, purple: { red: 0.5, green: 0, blue: 1 } };
  /** Which lights, on or off, make this light? */
  function lightRound(id) {
    const need = LIGHT_SETS[id], on = LIGHTS.filter(k => need[k]);
    const tries = {};
    ['', 'red', 'green', 'blue', 'red+green', 'green+blue', 'red+blue', 'red+green+blue'].forEach(k => {
      if (k !== on.join('+')) tries[k] = lines.lightTry(LIGHT_MIX[k][0]);
    });
    const said = LIGHT_MIX[on.join('+')][1] || id;
    return {
      view: 'torch', item: 'light:' + id, target: { words: id, hex: light(need), need }, dims: false, tries,
      ask: `Which lights make ${said} light? Turn lights on and off, then tap This is it!`,
      praise: id === 'white' ? 'Yes! Red, green and blue light together make white. White light holds every color.'
        : (on.length === 1 ? `Yes! The ${id} light alone makes ${id}.` : `Yes! ${cap(and(on))} light make ${id}. Mixing light makes it lighter, not darker.`),
      miss: id === 'white' ? 'All three, red, green and blue, make white light.' : (on.length === 1 ? `The ${id} light alone makes ${id}.` : `${cap(and(on))} light make ${id}.`),
    };
  }
  /** Each light turned up or down to make this light. */
  function dimRound(words) {
    const need = DIMS[words];
    return {
      view: 'torch', item: 'dim:' + words.replace(/ /g, '-'), dims: true, tries: {}, target: { words, hex: light(need), need },
      ask: `Make ${words} light! Turn each light up or down, then tap This is it!`,
      praise: `Yes! ${lines.lightRecipe(need)} Screens make every color this way, from red, green and blue.`,
      miss: lines.lightRecipe(need),
    };
  }

  /** A question with words for answers, and the reason. */
  function quiz(q, prefix, rng) {
    const answers = shuffle([{ id: 'right', words: q.right, text: true }].concat(q.wrong.map((w, i) => ({ id: 'w' + i, words: w, text: true }))), rng);
    return {
      view: 'choose', item: `${prefix}:${q.id}`, ask: q.ask, answers, right: 'right', names: true, pic: q.pic || null, quiz: true,
      praise: `Yes! ${q.why}`, miss: q.why, onWrong: wrongMap(answers, 'right', () => 'Not that one.'),
    };
  }
  const WHY = [
    { id: 'leaf', from: 9, ask: 'Why does a leaf look green?', right: 'It sends green light back to your eyes and soaks up the rest', wrong: ['It is full of green paint', 'It glows green, like a lamp'],
      why: 'Sunlight holds every color. A leaf soaks up the red and the blue, and bounces the green back to you.', pic: { type: 'leaf' } },
    { id: 'prism', from: 9, ask: 'What is white sunlight made of?', right: 'Every color of the rainbow, mixed together', wrong: ['Only yellow light', 'No colors at all'],
      why: 'Isaac Newton split sunlight with a glass prism in the 1660s, and found every color of the rainbow inside.', pic: { type: 'prism' } },
    { id: 'outside', from: 9, ask: 'Which color is always on the outside of a rainbow?', right: 'Red', wrong: ['Purple', 'Green'],
      why: 'Raindrops bend each color of sunlight by a different amount. Red bends the least, so it ends up on the outside.', pic: { type: 'rainbow', hide: true } },
    { id: 'shirt', from: 10, ask: 'Why does a black shirt get warmer in the sun than a white one?', right: 'Black soaks up almost all the light, and the light turns into heat',
      wrong: ['Black dye is warm to start with', 'White makes its own cold'], why: 'White sends most of the light back. Black keeps it, and kept light warms things up.', pic: { type: 'shirts' } },
    { id: 'apple', from: 11, ask: 'A red apple is in a room lit only by blue light. What color does it look?', right: 'Almost black', wrong: ['Bright red', 'Blue, like the light'],
      why: 'A red apple can only send back red light. In blue light there is no red to send back, so it looks dark.', pic: { type: 'apple' } },
  ];
  const PAINT_LIGHT = [
    { id: 'paint', from: 9, ask: 'When you mix paints together, does the mix get lighter or darker?', right: 'Darker', wrong: ['Lighter', 'It stays the same'],
      why: 'Each paint soaks up some of the light, so more paints soak up more. Mixing paint heads toward dark.', pic: { type: 'bowl' } },
    { id: 'light', from: 9, ask: 'When you mix colored lights, does the mix get lighter or darker?', right: 'Lighter', wrong: ['Darker', 'It stays the same'],
      why: 'Each light adds more light. Red, green and blue light together make white.', pic: { type: 'venn', on: ['red', 'green', 'blue'] } },
    { id: 'pprim', from: 9, ask: 'What are the three primary colors of paint?', right: 'Red, yellow and blue', wrong: ['Red, green and blue', 'Black, white and gray'],
      why: 'Painters mix the other colors from red, yellow and blue. Printers use cyan, magenta and yellow.', pic: { type: 'pots' } },
    { id: 'lprim', from: 10, ask: 'What are the three primary colors of light?', right: 'Red, green and blue', wrong: ['Red, yellow and blue', 'Black, white and gray'],
      why: 'Screens make every color you see from tiny red, green and blue lights.', pic: { type: 'screen' } },
  ];
  const EYES = [
    { id: 'cones', from: 11, ask: 'The cells in your eyes that see color are called cones. How many kinds are there?', right: 'Three', wrong: ['One', 'Ten'],
      why: 'One kind catches reddish light, one greenish, one bluish. Your brain mixes their signals into every color.', pic: { type: 'eye' } },
    { id: 'screen', from: 11, ask: 'Look very closely at a screen. What tiny lights make all of its colors?', right: 'Red, green and blue ones', wrong: ['Red, yellow and blue ones', 'Black and white ones'],
      why: 'Each dot of a screen is three tiny lights. Mixed in different amounts, they make millions of colors.', pic: { type: 'screen' } },
    { id: 'rods', from: 12, ask: 'Why are colors hard to see when it is nearly dark?', right: 'In dim light only your rods work, and rods do not see color',
      wrong: ['Colors switch off at night', 'The dark is a color too'], why: 'Your eyes have rods for dim light and cones for color. Cones need brighter light to work.', pic: { type: 'night' } },
    { id: 'redgreen', from: 12, ask: 'About 1 boy in 12 has red-green color blindness. What does that mean?', right: 'Some reds and greens look alike to him',
      wrong: ['He sees no colors at all', 'He cannot see red things'], why: 'One kind of cone works differently. It is much rarer in girls: about 1 in 200.', pic: { type: 'apples' } },
    { id: 'chart', from: 13, ask: 'Why should a chart not use only red and green to tell its lines apart?', right: 'Some people see those two as alike',
      wrong: ['Red and green cannot be printed', 'They are both warm colors'], why: 'Add words, shapes, or light and dark too, so that everyone can read it.', pic: { type: 'chart' } },
  ];
  const INK_BLACK = { id: 'black', ask: 'Why does a printer have black ink as well as cyan, magenta and yellow?', right: 'The three colors together make a muddy dark brown, not a sharp black',
    wrong: ['Black is the only ink that dries', 'To make white'], why: 'So printers add black ink, the K in CMYK, for crisp black words.', pic: { type: 'printer' } };
  function inkWords(key) { return { 'cyan+magenta': 'blue', 'cyan+yellow': 'green', 'magenta+yellow': 'red' }[key]; }

  // A bowl as near the card as this (OKLab times 100) is a match; one drop off is always at least NEAR away, so it is not.
  const MATCH = 3.5, NEAR = 4.5;
  /** The drops a card can ask for at a level: each color clearly not one drop off another. */
  function matchRecipes(pots, most, L) {
    const out = [];
    const colored = pots.filter(p => PRIMARY.includes(p));
    const counts = [0, 1, 2, 3];
    const each = (i, d) => {
      if (i === pots.length) {
        const t = total(d), kinds = Object.keys(d).filter(k => d[k] > 0);
        if (t < 2 || t > most || kinds.length < 2) return;
        if (Object.values(d).filter(v => v > 0).reduce((g, v) => gcd(g, v), 0) !== 1) return;
        if (!kinds.some(k => colored.includes(k))) return;
        if (L <= 7 && kinds.length > 2) return;
        if (L <= 8 && (d.red || 0) && (d.yellow || 0) && (d.blue || 0)) return;
        out.push(Object.assign({}, d));
        return;
      }
      counts.forEach(n => { if (n) d[pots[i]] = n; else delete d[pots[i]]; each(i + 1, d); });
      delete d[pots[i]];
    };
    each(0, {});
    // a card must be told apart from every bowl one drop away
    return out.filter(r => {
      const h = paint(r);
      return pots.every(p => {
        const more = paint(plus(r, { [p]: 1 }));
        const lessD = (r[p] || 0) > 0 ? plus(r, { [p]: -1 }) : null;
        return dE(more, h) >= NEAR && (!lessD || !total(lessD) || dE(paint(lessD), h) >= NEAR);
      });
    });
  }

  /** The rounds of one game at a level: eight, no two the same. marks: what this player got right and wrong before. */
  function deal(level, rng, marks) {
    const L = Math.max(3, Math.min(14, Math.round(level) || 8));
    const R = typeof rng === 'function' ? rng : Math.random;
    const used = new Set();
    const deck = shuffle(deckOf(L), R);
    return deck.map((kind, i) => {
      const spec = Object.assign({ kind, n: i, level: L }, MAKERS[kind](L, R, marks || {}, used));
      used.add(spec.item);
      spec.quiet = L >= 8;
      spec.little = L <= 5;
      return spec;
    });
  }

  /** Every line a round may say (for the tests, and for the voice to have ready). */
  function linesOf(spec) {
    const out = [spec.ask, spec.praise, spec.miss];
    if (spec.then) out.push(spec.then.ask);
    (spec.stepLines || []).forEach(x => out.push(x));
    Object.values(spec.onWrong || {}).forEach(x => out.push(x));
    Object.values(spec.tries || {}).forEach(x => out.push(x));
    ['itemAsk', 'itemRight', 'itemWrong'].forEach(k => (spec[k] || []).forEach(x => out.push(x)));
    if (spec.wrong) out.push(spec.wrong);
    if (spec.view === 'pour' && spec.scripted) spec.pots.forEach(p => spec.steps.forEach(w => { if (p.id !== w) out.push(lines.notThis(p.id, w)); }));
    if (spec.view === 'drops' && spec.auto) { spec.pots.forEach(p => { if (p !== spec.want) out.push(lines.wrongPot(p, spec.want)); }); out.push(lines.tooFar(spec.want)); }
    return out.filter(x => typeof x === 'string');
  }

  // =========================================================================================================
  // The Cryptid Quest's challenge (QuestMinis.color, in colorlab.js): what a chapter asks for (data.task) as one to
  // three of the game's own rounds, and the Quest's lines, written with choices so that they are never said the same
  // way twice. The Quest hands a challenge its own way of choosing (o.vary); until it does, varyPick chooses.
  // =========================================================================================================
  const GROUP = /\{([^{}]*\|[^{}]*)\}/;
  const tidy = text => text.replace(/ {2,}/g, ' ').replace(/ ([,.!?:])/g, '$1').trim();
  /** One way of saying a line written with choices: {a|b|c} is one of them, {|x} an x or nothing (innermost first). */
  function varyPick(text, rng) {
    const R = typeof rng === 'function' ? rng : Math.random;
    let s = String(text == null ? '' : text), guard = 0;
    while (GROUP.test(s) && guard++ < 400) s = s.replace(GROUP, (m, body) => { const opts = body.split('|'); return opts[Math.floor(R() * opts.length) % opts.length]; });
    return tidy(s);
  }
  /** Every way a line can be said (up to `most` of them), for the tests. */
  function varyAll(text, most) {
    const out = [], limit = most || 5000;
    const walk = t => {
      if (out.length >= limit) return;
      const m = GROUP.exec(t);
      if (!m) { out.push(tidy(t)); return; }
      m[1].split('|').forEach(opt => walk(t.slice(0, m.index) + opt + t.slice(m.index + m[0].length)));
    };
    walk(String(text == null ? '' : text));
    return out;
  }
  const either = list => '{' + list.join('|') + '}';
  // what the professor says round the rounds; the story a chapter sets it in is data.theme
  const QUEST = {
    title: 'Color Lab',
    themes: ['sign', 'dream', 'lab', 'hike', 'none'],
    intro: {
      sign: '{Oh dear|Goodness me|Look at this}, the {old |}signpost has {lost its paint|faded away}. {Shall we|Let us} {mix|make} {some |}{fresh|new} paint for it?',
      dream: '{The colors here have drained away|This dream has lost its colors|Everything here has gone gray}. {Shall we|Let us} {mix|bring} {them|the colors} back{ together|}?',
      lab: '{A dusty|An old|A forgotten} lab bench, {with|and} {jars|pots} of paint{ on it|}. {Shall we|Let us} {try|do} {a little|some} color science?',
      hike: '{Hikers|Walkers} paint {marks|blazes} on trees to show the way. {This one|This blaze} has {faded|worn away}. {Shall we|Let us} paint a {new|fresh} one?',
      none: '{Over to|On to|Off to} the paint pots{, agent|}! {Shall we|Let us} {mix|make} {some colors|a color or two}?',
    },
    done: {
      sign: '{There|Look at that}! The {sign|signpost} {is bright again|has its color back|is as good as new}.',
      dream: '{There|Look}! {The color is coming back|Color is flowing back|The gray is fading away}{ into the dream|}.',
      lab: '{There|Look at that}! {The flask is full|A fresh color for the lab}{, agent|}. {Splendid science|Proper color science}!',
      hike: '{There|Look}! {The blaze is bright again|A fresh blaze on the tree}. {Now nobody will get lost|Now the trail is easy to follow}.',
      none: '{What a lovely color|Look at that color|A fine color}{, agent|}! {Well mixed|Splendid mixing|Bravo}!',
    },
    cheer: '{Thank you|Hooray|Wonderful|Ooh, lovely}!',
    help: '{Here|Look|There}, {it is glowing|this one glows}! {Tap|Try} {that one|the glowing one}{, agent|}.',
    helpPots: '{Look|Here}: {the glowing pots|the two pots that glow} {make it|are the ones}{, agent|}. {Tap them|Pour them in}!',
    helpLights: '{Look|Here}: {the glowing lights|the lights that glow} {make it|are the ones}. {Turn them on|Try those}!',
    helpSide: '{Look|Here}: {it goes on the glowing side|the glowing side is the one}{, agent|}.',
    helpPot: '{Look|Here}: {try the glowing pot|the glowing pot is the one}{, agent|}.',
    helpNext: '{Look|Here}: {the glowing one comes next|tap the glowing one next}{, agent|}.',
  };
  // a word or two in front of a line of the game, so that the Quest never says it quite the same way
  const LEAD = {
    ask: ['', 'Now, ', 'Right, ', 'So, '],
    praise: ['Splendid', 'Bravo', 'Jolly good', 'Marvellous', 'Wonderful', 'Capital', 'Excellent', 'Brilliant'],
    miss: ['Look! ', 'See! ', 'Here we are! '],
    good: ['Yes! ', 'Lovely! ', 'Good! ', 'Right! '],
    bad: ['', 'Hmm. ', 'Oops! ', 'Not quite. '],
    plain: ['', 'Good. ', 'Lovely. ', 'Right. '],
  };
  /** A line of the game written with choices, as the Quest says it. `tone`: ask, praise, miss, good, bad or plain. */
  function questLine(text, tone) {
    const t = String(text || '').replace(/[{}|]/g, '');
    if (!t) return '';
    if (tone === 'praise') return `{${LEAD.praise.join('|')}}{|, agent}! ` + t.replace(/^(Yes|Spot on)! /, '');
    if (tone === 'good') return either(LEAD.good.map(lead => lead + t.replace(/^Yes! /, '')));
    if (tone === 'ask') return either(LEAD.ask.map(lead => (lead && !/^(I|Isaac)\b/.test(t) ? lead + t.charAt(0).toLowerCase() + t.slice(1) : lead + t)));
    return either((LEAD[tone] || LEAD.plain).map(lead => lead + t));
  }

  /** The drops (the fewest) of a color the lab has a name for: one of the basic words, the wheel's, or any of NAMES. */
  function recipeOf(words) {
    const w = String(words || '').toLowerCase().trim();
    const drops = BASIC[w] || (wheelOf(w) || {}).drops || (NAMES.find(n => n.words === w) || {}).drops;
    if (!drops) return null;
    const k = Object.values(drops).some(v => Math.abs(v - Math.round(v)) > 1e-9) ? 3 : 1;
    const whole = {};
    Object.keys(drops).forEach(q => { if (drops[q] > 0) whole[q] = Math.round(drops[q] * k); });
    return lowest(whole);
  }
  const QUEST_TASKS = ['mix', 'shade', 'wheel', 'light', 'rainbow', 'auto'];
  /** Every recipe of two or more paints, `most` drops at the most, in its fewest drops. */
  function everyRecipe(most) {
    const out = [];
    const each = (i, d) => {
      if (i === PAINTS.length) {
        const vals = Object.values(d).filter(v => v > 0);
        if (vals.length >= 2 && total(d) <= most && vals.reduce((g, v) => gcd(g, v), 0) === 1 && (d.red || d.yellow || d.blue)) out.push(Object.assign({}, d));
        return;
      }
      for (let n = 0; n <= most; n++) { if (n) d[PAINTS[i]] = n; else delete d[PAINTS[i]]; if (total(d) <= most) each(i + 1, d); }
      delete d[PAINTS[i]];
    };
    each(0, {});
    return out;
  }
  /** Make a color: a small player pours two pots (a secondary's own pot where it needs one); a reader matches it drop by drop. */
  function questMix(asked, L, rng) {
    const want = recipeOf(asked) ? String(asked).toLowerCase().trim() : pickOne(L <= 5 ? ['orange', 'green', 'purple'] : ['orange', 'green', 'purple', 'pink', 'light blue', 'red-orange', 'yellow-green'], rng);
    const wantHex = paint(recipeOf(want));
    if (L <= 5) {
      const ids = ['red', 'yellow', 'blue', 'white', 'black', 'orange', 'green', 'purple'];
      let best = null;
      ids.forEach((a, i) => ids.slice(i + 1).forEach(b => { const d = dE(paint(pourOf([a, b])), wantHex); if (!best || d < best.d - 1e-9) best = { d, pair: [a, b] }; }));
      if (best && best.d < 6) {
        const pair = best.pair.slice().sort();
        const others = ['red', 'yellow', 'blue', 'white', 'black'].filter(q => !pair.includes(q));
        const bench = shuffle(pair.concat(shuffle(others, rng).slice(0, L <= 4 ? 1 : 2)), rng);
        const hex = paint(pourOf(pair)), words = nameOf(hex) === want ? want : nameOf(hex);
        const tries = {};
        bench.forEach((a, i) => bench.slice(i + 1).forEach(b => {
          const key = [a, b].sort().join('+');
          if (key !== pair.join('+')) tries[key] = lines.made([a, b], nameOf(pourOf([a, b])));
        }));
        return {
          kind: 'make', view: 'pour', item: 'make:' + words.replace(/ /g, '-'), pots: bench.map(pot), scripted: false, recipe: pair, tries, names: false,
          target: { id: words.replace(/ /g, '-'), words, hex },
          ask: `Can you make ${words}? Tap two pots to mix them.`,
          praise: `Yes! ${cap(and(pair))} make ${words}.`, miss: `${cap(and(pair))} make ${words}.`,
        };
      }
    }
    const pots = L <= 7 ? ['red', 'yellow', 'blue'] : (L <= 8 ? ['red', 'yellow', 'blue', 'white'] : PAINTS.slice());
    const most = L <= 8 ? 4 : (L <= 10 ? 5 : 6);              // (as many drops as the game's own cards have at this level)
    let recipe = recipeOf(want);
    if (!(total(recipe) <= most)) {             // too many drops for a quick challenge: the nearest card that has few enough
      let best = null;
      everyRecipe(most).forEach(r => { const d = dE(paint(r), wantHex); if (!best || d < best.d) best = { d, r }; });
      recipe = best.r;
    }
    const bench = pots.concat(Object.keys(recipe).filter(q => !pots.includes(q)));
    const words = dE(paint(recipe), wantHex) < MATCH ? want : nameOf(recipe);
    return {
      kind: 'match', view: 'drops', item: 'match:' + recipeKey(recipe), base: {}, pots: PAINTS.filter(q => bench.includes(q)), auto: false, tries: 3, names: true,
      target: { drops: recipe, hex: paint(recipe), words },
      ask: L <= 8 ? 'Match the card! Add drops of paint one at a time, and count them. Then tap Done.' : 'Match the card! Add drops one at a time, then tap Done.',
      praise: `Spot on! ${cap(recipeWords(recipe))} make this ${words}.`, miss: lines.recipe(recipe),
    };
  }
  /** Lighter or darker: one round (data.want, or data.target named as a tint or shade of a base), or both. */
  function questShade(d, L, rng) {
    const options = tintOptions(Math.max(6, L));
    const pickFor = (b, q) => {
      const fit = options.filter(o => (!b || o[0] === b) && o[1] === q && (L > 5 || o[2] === 1));
      return fit.length ? pickOne(fit, rng) : pickOne(options.filter(o => o[1] === q && (L > 5 || o[2] === 1)), rng);
    };
    const r = d.target ? recipeOf(d.target) : null;
    if (r && !!r.white !== !!r.black && total({ red: r.red, yellow: r.yellow, blue: r.blue }) > 0) {   // a tint or a shade of a base we have
      const q = r.white ? 'white' : 'black';
      const colored = lowest({ red: r.red || 0, yellow: r.yellow || 0, blue: r.blue || 0 });
      const base = TINT_BASES.concat(['yellow']).find(b => recipeKey(lowest(BASIC[b])) === recipeKey(colored));
      const k = base ? (r.red || r.yellow || r.blue) / (BASIC[base].red || BASIC[base].yellow || BASIC[base].blue) : 0;
      const n = base ? r[q] / k : 0;
      if (base && Number.isInteger(n) && n >= 1 && n <= 3 && visibleSteps(base, q, n)) return [tintRound(base, q, n, L)];
    }
    const base = TINT_BASES.includes(d.base) ? d.base : null;
    if (d.want === 'lighter' || d.want === 'darker') { const o = pickFor(base, d.want === 'lighter' ? 'white' : 'black'); return [tintRound(o[0], o[1], o[2], L)]; }
    const lighter = pickFor(base, 'white');
    if (L <= 5) return [tintRound(lighter[0], lighter[1], lighter[2], L)];
    const darker = pickFor(base || lighter[0], 'black');
    return [tintRound(lighter[0], lighter[1], lighter[2], L), tintRound(darker[0], darker[1], darker[2], L)];
  }
  /** The rounds of one Quest challenge, from what the chapter asks for: { task, target, base, want, ask, theme }. */
  function questRounds(data, level, rng) {
    const L = Math.max(3, Math.min(14, Math.round(level) || 7));
    const R = typeof rng === 'function' ? rng : Math.random;
    const d = data || {}, task = QUEST_TASKS.includes(d.task) ? d.task : 'auto';
    const used = new Set();
    const made = kind => { const spec = Object.assign({ kind }, MAKERS[kind](L, R, {}, used)); used.add(spec.item); return spec; };
    let rounds;
    if (task === 'mix') rounds = [questMix(d.target, L, R)];
    else if (task === 'shade') rounds = questShade(d, L, R);
    else if (task === 'wheel') rounds = d.ask === 'gap' ? [made('wheel')] : (d.ask === 'opposite' ? [made('opposite')] : (L <= 6 ? [made('wheel')] : [made('wheel'), made('opposite')]));
    else if (task === 'light') {
      const t = String(d.target || '').toLowerCase().trim();
      rounds = [LIGHT_SETS[t] ? lightRound(t) : (DIMS[t] ? dimRound(t) : (L >= 13 ? made('dimmer') : made('lightmake')))];
    } else if (task === 'rainbow') {
      const r = made('rainbow');
      r.ghost = L <= 5;                       // (a small player sees faint colors where each band goes)
      if (d.theme === 'dream') r.ask = 'Mend the rainbow bridge! Tap its colors in order, red on the outside first.';
      rounds = [r];
    } else {
      const band = L <= 4 ? ['name', 'make'] : (L <= 6 ? ['make', 'tint', 'order'] : (L <= 8 ? ['wheel', 'match', 'opposite']
        : (L <= 10 ? ['lightmake', 'rainbow', 'lightwhat'] : (L <= 12 ? ['tone', 'harmony', 'match'] : ['hsv', 'dimmer', 'harmony']))));
      rounds = shuffle(band, R).map(made);
    }
    return rounds.map((spec, n) => Object.assign(spec, { kind: spec.kind || (spec.view === 'torch' ? (spec.dims ? 'dimmer' : 'lightmake') : (spec.view === 'drops' ? 'tint' : spec.view)),
      n, level: L, little: L <= 5, quiet: false, quest: true, names: L <= 5 ? false : spec.names }));     // (a small player hears the words, and needs none)
  }

  const ColorMix = {
    hex, rgbOf, oklab, dE, lightness, hsv, ryb, paint, light, ink, lowest, recipeWords, recipeKey, nameOf, hint, lightHint,
    PAINTS, POTS, LIGHTS, LIGHT_HEX, LIGHT_MIX, lightKey, lightWords, INKS, WHEEL, SIX, PRIMARY, SECONDARY, BASIC, NAMES, CORNER,
    ring, wheelOf, opposite, pot, pourOf, swatch, plus, total, SAY, lines, DECKS, kindsAt, deal, linesOf, matchRecipes, WHY, PAINT_LIGHT, EYES, INK_BLACK,
    MATCH, NEAR, varyPick, varyAll, QUEST, LEAD, questLine, recipeOf, questRounds, QUEST_TASKS, LIGHT_SETS, DIMS, tintOptions, tintRound,
  };
  if (typeof window !== 'undefined') window.ColorMix = ColorMix;
  if (typeof module !== 'undefined' && module.exports) module.exports = ColorMix;
})();
