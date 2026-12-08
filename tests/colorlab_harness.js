// Runs static/js/colormix.js (and loads colorlab.js) outside a browser and prints what Color Lab would mix,
// name, deal and say, as JSON. Used by tests/test_colorlab.py. Nothing here talks to a network.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const js = name => fs.readFileSync(path.join(__dirname, '..', 'static', 'js', name), 'utf8');
const registered = [];
const sandbox = { window: {}, console, Math, JSON, Object, Array, Set, Map, String, Number, Promise, setTimeout, clearTimeout };
sandbox.window = sandbox;
sandbox.QuizDex = { register: g => registered.push(g) };
vm.createContext(sandbox);
vm.runInContext(js('colormix.js'), sandbox);
vm.runInContext(js('colorlab.js'), sandbox);
const M = sandbox.ColorMix;
const out = { errors: [] };
const bad = (what, detail) => out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail).slice(0, 300)));

// a made-up chance that is the same every run
const seeded = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

// ---- the game, as the hub is told of it ----
const g = registered.find(x => x.id === 'colorlab') || {};
out.game = { id: g.id, title: g.title, icon: g.icon, subject: g.subject, min: g.min, max: g.max, steps: g.steps, blurb: (g.blurb || '').length, starts: typeof g.start === 'function' };
out.screen = !!sandbox.ColorLab && typeof sandbox.ColorLab.art.potArt === 'function';
out.questMini = typeof (sandbox.QuestMinis || {}).color === 'function';            // the Quest's challenge is there to be asked for

// ---- paint, light, inks ----
const P = d => M.paint(d);
out.mixes = {
  red: P({ red: 1 }), yellow: P({ yellow: 1 }), blue: P({ blue: 1 }), white: P({ white: 1 }), black: P({ black: 1 }), empty: P({}),
  orange: P({ red: 1, yellow: 1 }), green: P({ yellow: 1, blue: 1 }), purple: P({ red: 1, blue: 1 }), brown: P({ red: 1, yellow: 1, blue: 1 }),
  pink: P({ red: 1, white: 1 }), gray: P({ white: 1, black: 1 }), twiceAsMuch: P({ red: 2, yellow: 2 }),
  orangeBlue: P(M.pourOf(['orange', 'blue'])), redGreen: P(M.pourOf(['red', 'green'])), purpleYellow: P(M.pourOf(['purple', 'yellow'])),
};
out.names = Object.fromEntries(Object.entries(out.mixes).filter(([, h]) => h).map(([k, h]) => [k, M.nameOf(h)]));
// white drop by drop makes a color lighter, black darker
out.tints = ['red', 'orange', 'green', 'blue', 'purple', 'yellow'].map(c => {
  const base = M.BASIC[c];
  return { c, white: [0, 1, 2, 3].map(n => M.lightness(P(M.plus(base, { white: n })))), black: [0, 1, 2, 3].map(n => M.lightness(P(M.plus(base, { black: n })))) };
});
out.light = { rg: M.light({ red: 1, green: 1 }), gb: M.light({ green: 1, blue: 1 }), rb: M.light({ red: 1, blue: 1 }), all: M.light({ red: 1, green: 1, blue: 1 }), none: M.light({}), orange: M.light({ red: 1, green: 0.5 }) };
out.inks = { cm: M.ink({ cyan: 1, magenta: 1 }), cy: M.ink({ cyan: 1, yellow: 1 }), my: M.ink({ magenta: 1, yellow: 1 }), none: M.ink({}) };
out.dE = { same: M.dE('#123456', '#123456'), bw: M.dE('#000000', '#FFFFFF'), ab: M.dE('#FF0000', '#00A833'), ba: M.dE('#00A833', '#FF0000') };

// ---- the wheel ----
out.wheel = M.WHEEL.map(w => ({ id: w.id, hex: w.hex, named: M.nameOf(w.hex), opp6: M.SIX.includes(w.id) ? M.opposite(w.id, 6).id : null, opp12: M.opposite(w.id, 12).id }));
// a tertiary is a primary and the secondary beside it, poured together
out.tertiaryPours = [['red', 'orange'], ['yellow', 'orange'], ['yellow', 'green'], ['blue', 'green'], ['blue', 'purple'], ['red', 'purple']]
  .map(([a, b]) => ({ a, b, hex: P(M.pourOf([a, b])) }));
out.basicNames = Object.keys(M.BASIC).map(w => [w, M.nameOf(M.BASIC[w])]);
out.allNames = M.NAMES.map(n => n.words);
let close = [];
M.NAMES.forEach((a, i) => M.NAMES.forEach((b, j) => { if (i < j && a.words !== b.words && M.dE(a.hex, b.hex) < 1.5) close.push([a.words, b.words]); }));
out.namesTooClose = close;

// ---- every line the lab says outside a round ----
const said = new Set(Object.values(M.SAY));
M.PAINTS.concat(['orange', 'green', 'purple']).forEach(a => M.PAINTS.forEach(b => {
  said.add(M.lines.notThis(a, b)); said.add(M.lines.made([a, b], M.nameOf(P(M.pourOf([a, b])))));
  said.add(M.lines.hintAdd(a)); said.add(M.lines.hintFar(a)); said.add(M.lines.hintNone(a)); said.add(M.lines.hintStart(a));
}));
['white', 'black'].forEach(w => { said.add(M.lines.tooFar(w)); M.PAINTS.forEach(p => said.add(M.lines.wrongPot(p, w))); });
M.NAMES.forEach(n => said.add(M.lines.youMade(n.words)));
M.LIGHTS.forEach(k => { said.add(M.lines.lightMore(k)); said.add(M.lines.lightLess(k)); });
M.PAINTS.forEach(p => [1, 2, 3, 12].forEach(n => said.add(M.lines.counted(n, p))));
[1, 2, 3].forEach(n => said.add(M.lines.soFar(n)));
said.add(M.lines.addFirst); said.add(M.lines.tapFirst);
M.NAMES.forEach(n => said.add(M.lines.keptColor(n.words, M.lowest(Object.fromEntries(Object.entries(n.drops).map(([k, v]) => [k, Math.round(v * 3)]))))));
Object.values(M.LIGHT_MIX).forEach(([w]) => said.add(M.lines.lightNamed(w)));
M.NAMES.forEach(n => said.add(M.lines.lightNamed(n.words)));

// ---- the rounds, dealt many times at every level ----
const kinds = {}, levels = {};
const bannedSeen = new Set();
let dealt = 0;
for (let L = 3; L <= 14; L++) {
  const seenKinds = new Set(), seenItems = new Set();
  for (let s = 1; s <= 300; s++) {
    let rounds;
    try { rounds = M.deal(L, seeded(s * 7919 + L)); } catch (e) { bad(`deal at level ${L}`, String(e.stack || e).slice(0, 300)); break; }
    dealt += rounds.length;
    if (rounds.length !== 8) bad('eight rounds', [L, rounds.length]);
    const items = rounds.map(r => r.item);
    if (new Set(items).size !== items.length) bad('no round twice in a game', [L, items]);
    rounds.forEach(r => {
      seenKinds.add(r.kind); seenItems.add(r.item);
      kinds[r.kind] = kinds[r.kind] || { levels: new Set(), views: new Set() };
      kinds[r.kind].levels.add(L); kinds[r.kind].views.add(r.view);
      if (!M.DECKS[L].includes(r.kind)) bad('a kind the level does not deal', [L, r.kind]);
      if (r.item.length > 24) bad('an item longer than 24', r.item);
      M.linesOf(r).forEach(t => said.add(t));
      checkRound(r, L);
    });
  }
  levels[L] = { kinds: [...seenKinds].sort(), items: seenItems.size };
}
out.dealt = dealt;
out.levels = levels;
out.kinds = Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, { levels: [...v.levels], views: [...v.views] }]));
out.lines = [...said];
out.longest = Math.max(...out.lines.map(t => t.length));

function checkRound(r, L) {
  const answers = r.view === 'choose' ? r.answers : (r.then ? r.then.answers : null);
  const right = r.view === 'choose' ? r.right : (r.then ? r.then.right : null);
  if (answers) {
    if (!answers.some(a => a.id === right)) bad('the right answer is offered', r.item);
    if (new Set(answers.map(a => a.id)).size !== answers.length) bad('answers are different', r.item);
    const swatches = answers.filter(a => a.hex);
    // colors to tell apart by eye must be clearly apart; where their names are shown too, a near neighbor may be a trap
    swatches.forEach((a, i) => swatches.forEach((b, j) => { if (i < j && M.dE(a.hex, b.hex) < (r.names ? 6 : 12)) bad('swatches that look alike', [r.item, a.words, b.words, M.dE(a.hex, b.hex)]); }));
    answers.filter(a => a.set).forEach(a => { if (a.set.length !== (answers.find(x => x.id === right).set || []).length) bad('sets of one size', r.item); });
  }
  if (L <= 5 && r.names) bad('a small player needs no reading', r.item);
  if (r.view === 'pour' && r.scripted) {
    if (!r.steps.every(s => r.pots.some(p => p.id === s))) bad('every pot to pour is on the bench', r.item);
    if (r.result !== P(M.pourOf(r.steps))) bad('the bowl is what the pots make', r.item);
    const named = (r.then.answers.find(a => a.id === r.then.right) || {}).words;
    if (M.nameOf(r.result) !== named) bad('what is asked for is what the bowl is called', [r.item, M.nameOf(r.result), named]);
  }
  if (r.view === 'pour' && !r.scripted) {
    const mix = ids => (r.ink ? M.ink(Object.fromEntries(ids.map(k => [k, 1]))) : P(M.pourOf(ids)));
    if (mix(r.recipe) !== r.target.hex) bad('the target is what its recipe makes', r.item);
    const ids = r.pots.map(p => p.id);
    ids.forEach((a, i) => ids.slice(i + 1).forEach(b => {
      const key = [a, b].sort().join('+');
      if (key === r.recipe.join('+')) return;
      if (!r.tries[key]) bad('a line for every other two pots', [r.item, key]);
      if (M.dE(mix([a, b]), r.target.hex) < 8 || (!r.ink && M.nameOf(mix([a, b])) === r.target.words)) bad('another two pots must not look right', [r.item, key]);
    }));
  }
  if (r.view === 'drops') {
    if (!r.pots.every(p => M.PAINTS.includes(p))) bad('drops come from the paints', r.item);
    if (r.auto) {
      const n = r.target.drops[r.want] - (r.base[r.want] || 0);
      if (!(n >= 1 && n <= 3)) bad('a tint or shade takes one to three drops', r.item);
      for (let k = 1; k <= n + 1; k++) if (M.dE(P(M.plus(r.base, { [r.want]: k - 1 })), P(M.plus(r.base, { [r.want]: k }))) < 6) bad('each drop shows', r.item);
    } else {
      if (!Object.keys(r.target.drops).every(p => r.pots.includes(p))) bad('the card can be made with the pots', r.item);
      if (M.total(r.target.drops) > (L <= 8 ? 4 : (L <= 10 ? 5 : 6))) bad('not too many drops for the level', r.item);
      if (r.target.hex !== P(r.target.drops)) bad('the card is its recipe', r.item);
    }
  }
  if (r.view === 'order') {
    const byId = id => r.swatches.find(s => s.id === id);
    if (r.dir === 'light') {
      const ls = r.answer.map(id => M.lightness(byId(id).hex));
      for (let i = 1; i < ls.length; i++) if (!(ls[i - 1] - ls[i] >= 0.04)) bad('lightest to darkest, each clearly darker', [r.item, ls]);
    } else if (r.answer.join() !== 'red,orange,yellow,green,blue,purple') bad('the rainbow in order', r.answer);
  }
  if (r.view === 'sort') {
    const warm = ['red', 'orange', 'yellow', 'red-orange', 'yellow-orange'], cool = ['green', 'blue', 'purple', 'blue-green', 'blue-purple'];
    r.items.forEach(x => { if ((x.side === 'warm') !== warm.includes(x.id) || (x.side === 'cool') !== cool.includes(x.id)) bad('warm and cool', x); });
    if (r.items.length !== r.itemAsk.length || r.items.length !== r.itemRight.length) bad('a line for each color', r.item);
  }
  if (r.view === 'torch') {
    if (M.light(r.target.need) !== r.target.hex) bad('the light asked for is what its lights make', r.item);
    if (r.dims && !Object.values(r.target.need).every(v => Math.abs(v * 4 - Math.round(v * 4)) < 1e-9)) bad('a dimmer target is in quarter steps', r.item);
    if (!r.dims && Object.keys(r.tries).length !== 7) bad('a line for every wrong set of lights', r.item);
  }
  if (r.view === 'stare' && !r.then.answers.some(a => a.id === 'ghost')) bad('the ghost color is offered', r.item);
  if (r.kind === 'harmony') {
    const sorted = s => s.slice().sort((a, b) => a - b).join();
    const shapes = { triad: [0, 4, 8], analogous: [0, 1, 2], pair: [0, 6], split: [0, 5, 7] };
    const kindsOf = set => Object.keys(shapes).filter(k => shapes[k].length === set.length && [...Array(12).keys()].some(at => sorted(shapes[k].map(x => (x + at) % 12)) === sorted(set)));
    const want = r.item.split(':')[1];
    r.answers.forEach(a => {
      const ks = kindsOf(a.set);
      if (a.id === 'right' && !ks.includes(want)) bad('the right set is of its kind', [r.item, a.set]);
      if (a.id !== 'right' && ks.length) bad('a wrong set is of no kind', [r.item, a.set, ks]);
    });
  }
}

// ---- the Cryptid Quest's challenge (QuestMinis.color): every task a chapter can ask for, at every level ----
const QUEST_FORMS = [
  { task: 'mix' }, { task: 'mix', target: 'green' }, { task: 'mix', target: 'brown' }, { task: 'mix', target: 'pink' }, { task: 'mix', target: 'light blue' },
  { task: 'mix', target: 'red-orange' }, { task: 'mix', target: 'pale blue-green' }, { task: 'mix', target: 'not a color' },
  { task: 'shade' }, { task: 'shade', base: 'blue', want: 'lighter' }, { task: 'shade', base: 'red', want: 'darker' }, { task: 'shade', target: 'light blue' },
  { task: 'shade', target: 'dark green' }, { task: 'wheel' }, { task: 'wheel', ask: 'gap' }, { task: 'wheel', ask: 'opposite' },
  { task: 'light' }, { task: 'light', target: 'yellow' }, { task: 'light', target: 'white' }, { task: 'light', target: 'red' }, { task: 'light', target: 'pink' },
  { task: 'rainbow' }, { task: 'rainbow', theme: 'dream' }, { task: 'auto' }, { task: 'auto', theme: 'lab' }, {}, { task: 'nonsense' },
];
out.quest = { plays: 0, forms: {}, views: [], ways: Infinity, longest: 0, lines: 0 };
const questViews = new Set(), questLines = new Set();
QUEST_FORMS.forEach((form, f) => {
  const key = JSON.stringify(form);
  out.quest.forms[key] = {};
  for (let L = 3; L <= 14; L++) {
    const kinds = new Set(), items = new Set();
    for (let sd = 1; sd <= 40; sd++) {
      let rounds;
      try { rounds = M.questRounds(form, L, seeded(sd * 104729 + L * 31 + f)); } catch (e) { bad('quest rounds', [key, L, String(e.stack || e).slice(0, 300)]); break; }
      out.quest.plays += 1;
      if (!(rounds.length >= 1 && rounds.length <= 3)) bad('one to three rounds', [key, L, rounds.length]);
      if (new Set(rounds.map(r => r.item)).size !== rounds.length) bad('no round twice in a challenge', [key, L, rounds.map(r => r.item)]);
      rounds.forEach((r, n) => {
        kinds.add(r.kind); items.add(r.item); questViews.add(r.view);
        if (!r.quest || r.quiet || r.n !== n || r.level !== L || r.little !== (L <= 5)) bad('a quest round says what it is', [key, L, r.kind]);
        if (!['choose', 'pour', 'drops', 'order', 'torch'].includes(r.view)) bad('a round too long for the Quest', [key, L, r.view]);
        if (r.item.length > 24) bad('an item longer than 24', r.item);
        checkRound(r, L);
        M.linesOf(r).forEach(t => ['ask', 'praise', 'miss', 'good', 'bad', 'plain'].forEach(tone => questLines.add(M.questLine(t, tone))));
        if (form.task === 'mix' && M.recipeOf(form.target)) {
          const wantHex = P(M.recipeOf(form.target));
          if (r.view === 'pour' && M.dE(r.target.hex, wantHex) >= 6) bad('the pots make what was asked for', [key, L, r.target]);
          if (r.view === 'drops' && M.total(r.target.drops) > 6) bad('a quick card has six drops at most', [key, L, r.target]);
          if (r.view === 'drops' && M.dE(r.target.hex, wantHex) < M.MATCH && r.target.words !== form.target) bad('the card is called what was asked for', [key, L, r.target.words]);
        }
        if (form.task === 'mix' && r.view === 'pour' && r.target.hex !== P(M.pourOf(r.recipe))) bad('the card is what its two pots make', [key, L, r.target]);
        if (form.task === 'shade' && r.view !== 'drops') bad('a shade task is tints and shades', [key, L, r.kind]);
        if (form.task === 'shade' && form.want && r.want !== (form.want === 'lighter' ? 'white' : 'black')) bad('lighter is white, darker is black', [key, L, r.want]);
        if (form.task === 'shade' && form.base && !form.target && r.baseWords !== form.base) bad('the base asked for', [key, L, r.baseWords]);
        if (form.task === 'light' && form.target && r.target.words !== form.target) bad('the light asked for', [key, L, r.target.words]);
        if (form.task === 'wheel' && !['wheel', 'opposite'].includes(r.kind)) bad('a wheel task is the wheel', [key, L, r.kind]);
        if (form.task === 'rainbow' && (r.kind !== 'rainbow' || r.ghost !== (L <= 5))) bad('the rainbow, with its faint colors for a small player', [key, L, r.kind, r.ghost]);
      });
    }
    out.quest.forms[key][L] = [...kinds].sort().join(',');
  }
});
out.quest.views = [...questViews].sort();
Object.values(M.QUEST.intro).concat(Object.values(M.QUEST.done), [M.QUEST.cheer, M.QUEST.help, M.QUEST.helpPots, M.QUEST.helpLights, M.QUEST.helpSide, M.QUEST.helpPot, M.QUEST.helpNext])
  .forEach(t => questLines.add(t));
questLines.forEach(t => {
  const ways = M.varyAll(t, 6000);
  out.quest.lines += 1;
  out.quest.ways = Math.min(out.quest.ways, ways.length);
  ways.forEach(w => {
    out.quest.longest = Math.max(out.quest.longest, w.length);
    if (/[{}|]/.test(w)) bad('a choice left unpicked', w);
    said.add(w);
  });
  const picked = M.varyPick(t, seeded(t.length + 7));
  if (!ways.includes(picked)) bad('a line picked is one of its ways', [t, picked]);
});
out.lines = [...said];
out.longest = Math.max(...out.lines.map(t => t.length));

// ---- following the lab's hints always gets there ----
const hinted = [];
for (const L of [7, 9, 11, 14]) {
  const pots = L <= 7 ? ['red', 'yellow', 'blue'] : ['red', 'yellow', 'blue', 'white', 'black'];
  M.matchRecipes(pots, L <= 8 ? 4 : (L <= 10 ? 5 : 6), L).forEach(recipe => {
    // a child who puts in a wrong drop or two first, then does what each hint says
    let drops = { [pots[pots.length - 1]]: 1, [pots[0]]: 2 }, steps = 0;
    while (M.dE(P(drops) || '#FFFFFF', P(recipe)) >= M.MATCH && steps < 25) {
      const line = M.hint(drops, recipe);
      said.add(line);
      if (/Empty the bowl/.test(line)) { drops = {}; steps += 1; continue; }
      const p = pots.find(x => line.endsWith(` ${x}.`));
      if (!p) { bad('a hint names a pot', line); break; }
      drops = M.plus(drops, { [p]: 1 });
      steps += 1;
    }
    hinted.push(steps);
    if (steps >= 25) bad('the hints lead to the card', [L, recipe]);
  });
}
out.hints = { cards: hinted.length, most: Math.max(...hinted) };
out.lines = [...said];
out.longest = Math.max(...out.lines.map(t => t.length));
out.matchCards = Object.fromEntries([7, 8, 9, 11].map(L => {
  const pots = L <= 7 ? ['red', 'yellow', 'blue'] : (L <= 8 ? ['red', 'yellow', 'blue', 'white'] : ['red', 'yellow', 'blue', 'white', 'black']);
  return [L, M.matchRecipes(pots, L <= 8 ? 4 : (L <= 10 ? 5 : 6), L).length];
}));
process.stdout.write(JSON.stringify(out));
