// Runs static/js/questcountdown.js outside a browser and prints, as JSON, what the tests look at: three
// questions made many times at every level, for math and for spelling, each checked here (one right answer
// among its choices, the sum it is worked out again, the word in its tiles, the level's own kind of question),
// every line Mission Control can say, the clock's seconds, which kind 'auto' picks, and the results.
// Used by tests/test_questcountdown.py.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', 'questcountdown.js'), 'utf8'), { filename: 'questcountdown.js' });
const C = globalThis.QuestCountdown;

function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const out = { errors: [], sets: 0, questions: 0, lines: [], pictures: [], forms: {}, examples: {}, seconds: [], kinds: {}, scores: {}, inTime: [], tiles: {}, numbers: {} };
const bad = (what, detail) => { if (out.errors.length < 60) out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail).slice(0, 500))); };
const lines = new Set(), pictures = new Set();
const say = text => { if (typeof text === 'string') lines.add(text); };
const worked = calc => Function(`"use strict"; return (${calc});`)();

/** What each level asks: [form at question 1, 2, 3] for math, and the spelling form. */
const MATH_FORMS = L => (L <= 4 ? ['count', 'count', 'count'] : L === 5 ? ['add', 'add', 'add'] : L <= 9 ? ['sum', 'sum', 'sum'] : L <= 11 ? ['sum', 'story', 'story'] : ['story', 'story', 'story']);
const SPELL_FORM = L => (L <= 5 ? 'first' : L <= 8 ? 'pick' : 'tiles');

function lookMath(q, L, i) {
  const want = MATH_FORMS(L)[i];
  if (q.form !== want) bad('a math question of the wrong kind for its level', { L, i, form: q.form, want });
  if (!Number.isInteger(q.answer) || q.answer < 0) bad('an answer that is not a whole number', q);
  const n = q.choices.length, wantN = L <= 7 ? 3 : 4;
  if (n !== wantN) bad('the wrong number of answers to tap', { L, n, wantN });
  if (new Set(q.choices).size !== n) bad('two answers the same', q.choices);
  if (q.choices.filter(v => v === q.answer).length !== 1) bad('the answer not among the choices exactly once', q);
  if (q.choices.some(v => !Number.isInteger(v) || v < 0)) bad('a choice below zero or not whole', q.choices);
  let calc = NaN;
  try { calc = worked(q.calc); } catch (e) { bad('a sum that cannot be worked out', q.calc); }
  if (calc !== q.answer) bad('an answer that is not what the sum makes', { calc: q.calc, answer: q.answer });
  if (q.form === 'count' && (q.n !== q.answer || q.n < 1 || q.n > (L === 3 ? 5 : 8))) bad('a count out of range', q);
  if (q.form === 'add' && q.a + q.b !== q.answer) bad('an add that does not add up', q);
  if ((q.form === 'count' || q.form === 'add') && q.choices.join() !== q.choices.slice().sort((a, b) => a - b).join()) bad('small numbers not in order', q.choices);
  if (q.form === 'story' && q.answer < 1) bad('a story whose answer is nothing', q);
  const k = q.form + (q.form === 'story' ? ':' + q.pic : '');
  out.numbers[L] = out.numbers[L] || { most: 0, forms: {} };
  out.numbers[L].most = Math.max(out.numbers[L].most, q.answer);
  out.numbers[L].forms[k] = (out.numbers[L].forms[k] || 0) + 1;
  if (q.form === 'sum') {
    const op = /×/.test(q.show) ? 'times' : (/÷/.test(q.show) ? 'divide' : (/−/.test(q.show) ? 'minus' : 'plus'));
    out.numbers[L].forms['sum:' + op] = (out.numbers[L].forms['sum:' + op] || 0) + 1;
  }
}
function lookSpelling(q, L) {
  if (q.form !== SPELL_FORM(L)) bad('a spelling question of the wrong kind for its level', { L, form: q.form });
  if (!q.word || !/^[a-z]+$/.test(q.word)) bad('a word that is not plain letters', q.word);
  if (q.form === 'first') {
    const first = L <= 4 ? q.word[0].toUpperCase() : q.word[0];
    if (q.answer !== first) bad('the first letter wrong', q);
    if (q.choices.length !== 3 || new Set(q.choices).size !== 3 || q.choices.filter(v => v === q.answer).length !== 1) bad('the letters to tap are not three, with one right', q.choices);
  }
  if (q.form === 'pick') {
    if (q.choices.length !== 3 || new Set(q.choices).size !== 3 || q.choices.filter(v => v === q.word).length !== 1) bad('the spellings are not three, with one right', q.choices);
  }
  if (q.form === 'tiles') {
    const extra = L <= 10 ? 0 : (L <= 12 ? 1 : 2);
    if (q.tiles.length !== q.word.length + extra) bad('the wrong number of tiles', { L, word: q.word, tiles: q.tiles });
    const left = q.tiles.slice();
    for (const k of q.word) { const at = left.indexOf(k); if (at < 0) { bad('a word that cannot be made from its tiles', q); break; } left.splice(at, 1); }
    if (left.some(k => q.word.includes(k))) bad('a spare tile that is one of the word\'s own letters', q);
    if (q.tiles.join('').startsWith(q.word)) bad('tiles already in order', q.tiles);
    if (!C.MEANS[q.word]) bad('a tile word without what it means', q.word);
    out.tiles[q.word] = q.tiles.length;
  }
}

out.spellCaptions = 0;
for (let L = 3; L <= 14; L++) {
  for (const kind of ['math', 'spelling']) {
    for (let s = 0; s < 300; s++) {
      const rng = seeded(L * 100003 + s * 7 + (kind === 'math' ? 1 : 2));
      const list = kind === 'math' ? C.math(L, rng) : C.spelling(L, rng);
      out.sets += 1;
      if (list.length !== 3) bad('not three questions', { L, kind, n: list.length });
      const key = q => (kind === 'spelling' ? q.word : q.ask);
      if (new Set(list.map(key)).size !== list.length) bad('the same question twice', list.map(key));
      if (kind === 'spelling' && new Set(list.map(q => q.word)).size !== list.length) bad('the same word twice', list.map(q => q.word));
      list.forEach((q, i) => {
        out.questions += 1;
        if (q.kind !== kind || q.level !== L) bad('a question not of its kind or level', q);
        if (!q.ask || !q.say || !q.help) bad('a question without its words', q);
        out.forms[`${kind}:${L}:${q.form}`] = (out.forms[`${kind}:${L}:${q.form}`] || 0) + 1;
        say(C.spoken(q.say)); say(q.help);
        if (kind === 'spelling') {                    // what the screen shows never gives the word away: it is heard
          const word = q.word.toLowerCase(), whole = new RegExp(`\\b${word}\\b`, 'i');      // (a whole word: "star" is not in "start")
          if (whole.test(q.ask) || whole.test(C.shown(q.say))) bad('a caption that shows the word', { ask: q.ask, shown: C.shown(q.say) });
          if (!C.spoken(q.say).toLowerCase().includes(word)) bad('the word is not said', q.say);
          out.spellCaptions += 1;
        }
        if (q.pic) pictures.add(q.pic);
        if (kind === 'math') lookMath(q, L, i); else lookSpelling(q, L);
      });
      if (s === 0) out.examples[`${kind}:${L}`] = list.map(q => ({ form: q.form, ask: q.ask, say: q.say, answer: q.answer, choices: q.choices || q.tiles, seconds: C.secondsFor(L, q) }));
    }
  }
}
Object.values(C.SAYS).forEach(v => (Array.isArray(v) ? v : [v]).forEach(say));
C.SAYS.praise.forEach(p => [0, 1, 2, 3, 9, 19].forEach(left => { const t = C.inTime(p, left); say(t); out.inTime.push(t); }));
out.lines = [...lines];
out.spellCaption = out.spellCaptions;
out.pictures = [...pictures];

// the clock
for (let L = 3; L <= 14; L++) out.seconds.push({ L, plain: C.secondsFor(L, { form: 'sum' }), story: C.secondsFor(L, { form: 'story' }), tiles: C.secondsFor(L, { form: 'tiles', word: 'astronaut' }), none: C.secondsFor(L) });

// which kind 'auto' picks
const tally = (data, n, l, last) => { const got = {}; for (let s = 0; s < 400; s++) { const k = C.kindFor(data, n, l, seeded(s + 1), last); got[k] = (got[k] || 0) + 1; } return got; };
out.kinds = {
  smallAuto: tally({ kind: 'auto' }, 9, 5, ''), smallAfterMath: tally({}, 9, 4, 'math'), readerAuto: tally({ kind: 'auto' }, 8, 8, ''),
  afterMath: tally({ kind: 'auto' }, 8, 8, 'math'), afterSpelling: tally({}, 8, 8, 'spelling'), askedMath: tally({ kind: 'math' }, 3, 3, 'math'), askedSpelling: tally({ kind: 'spelling' }, 3, 3, 'spelling'),
};

// the results
const r = (first, inTime, helped, misses) => ({ first, inTime, helped, misses: misses || 0 });
out.scores = {
  perfect: C.scoreOf([r(true, true), r(true, true), r(true, true)]),
  oneLate: C.scoreOf([r(true, true), r(true, false), r(true, true)]),
  oneMiss: C.scoreOf([r(true, true), r(false, true, false, 1), r(true, true)]),
  helped: C.scoreOf([r(false, false, true, 2), r(false, false, true, 3), r(false, false, true, 2)]),
  allLate: C.scoreOf([r(true, false), r(true, false), r(true, false)]),
  none: C.scoreOf([]),
};
process.stdout.write(JSON.stringify(out));
