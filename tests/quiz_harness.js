// Runs static/js/quizdex.js and static/js/quizgames.js outside a browser, against made-up
// players, and prints what the games would offer as JSON. Used by tests/test_quizdex.py.
// Nothing here talks to a network: the page's fetch is stood in for.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const profiles = JSON.parse(process.argv[2] || '[]');
const kept = {};
const asked = [];

function define(name, value) { Object.defineProperty(globalThis, name, { value, configurable: true, writable: true }); }
define('window', globalThis);
define('localStorage', { getItem: k => (k in kept ? kept[k] : null), setItem: (k, v) => { kept[k] = String(v); }, removeItem: k => { delete kept[k]; } });
define('document', { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({}) });
define('fetch', (url, opts) => {
  asked.push([url, opts && opts.body ? JSON.parse(opts.body) : null]);
  return Promise.resolve({ json: () => Promise.resolve({ profiles, level_range: [3, 14], boost_range: [-11, 11], default_level: 8, ok: true }) });
});
define('showToast', () => {});
define('SkyDex', { currentView: 'games' });

const run = code => vm.runInThisContext(code);
// what games.js gives the two files under test
run(`let _player = 'Guest'; let _profiles = []; const GAME_LABELS = {}; const AVATARS = { star: '*' };
     function _esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
     function _shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }`);
const js = name => fs.readFileSync(path.join(__dirname, '..', 'static', 'js', name), 'utf8');
run(js('quizdex.js'));
run(js('strokes.js'));
run(js('quizgames.js'));
run(js('duelgames.js'));

(async () => {
  const QD = globalThis.QuizDex, QG = globalThis.QuizGames;
  const out = { errors: [] };
  const bad = (what, detail) => out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));

  out.games = QD._games.map(g => ({ id: g.id, subject: g.subject, min: g.min, max: g.max, steps: g.steps || null, classic: !!g.classic, two: !!g.two, solo: !!g.solo }));

  // ---- the games for two: what each level is handed ----
  const DG = globalThis.DuelGames;
  out.duel = { pictures: DG.PICTURES.map(p => ({ name: p[0], dots: p[2].length })), levels: {} };
  DG.PICTURES.forEach(p => {
    if (typeof p[0] !== 'string' || !p[1] || p[2].length < 4) bad('a dot picture is not whole', p[0]);
    p[2].forEach((d, i) => {
      if (!(d[0] >= 5 && d[0] <= 95 && d[1] >= 5 && d[1] <= 95)) bad('a dot is off the sheet', [p[0], i + 1, d]);
      const next = p[2][(i + 1) % p[2].length];
      if (Math.hypot(d[0] - next[0], d[1] - next[1]) < 11) bad('two dots that follow each other are too close to tell apart', [p[0], i + 1]);
      p[2].forEach((e, j) => { if (j > i && Math.hypot(d[0] - e[0], d[1] - e[1]) < 11) bad('two dots sit too close to each other for their numbers', [p[0], i + 1, j + 1]); });
    });
  });
  for (let L = 3; L <= 14; L++) {
    const how = DG.dotting(L), trace = QG.tracing(Math.min(L, 6));
    const fit = DG.PICTURES.filter(p => p[2].length >= how.dots[0] && p[2].length <= how.dots[1]);
    out.duel.levels[L] = { dots: how.dots, steps: how.steps, hint: how.hint, pictures: fit.length, brush: DG.brush(L), tol: trace.tol, stray: trace.stray, arrows: trace.arrows, watch: trace.watch, pool: trace.pool.length };
    if (fit.length < 3) bad('too few dot pictures for a level', [L, fit.length]);
    trace.pool.forEach(g => { if (!globalThis.Strokes.has(g)) bad('a letter to write has no strokes', [L, g]); });
    how.steps.forEach(step => { if (!/^Count/.test(DG.ruleOf(step))) bad('a way of counting has no words', [L, step]); });
  }
  ['0', 'A', 'a', '7', 'Q', 'q'].forEach(g => {
    if (!/^(the number \d|big [A-Z]|small [A-Z])$/.test(QG.glyphName(g))) bad('a letter has no name to say', [g, QG.glyphName(g)]);
    if (!/^That is /.test(QG.glyphPraise(g))) bad('a letter has no praise', g);
  });
  out.labels = Object.keys(run('GAME_LABELS'));

  // ---- levels, for each made-up player ----
  await QD.refresh();
  out.levels = {};
  for (const p of profiles) {
    run(`_player = ${JSON.stringify(p.name)}`);
    out.levels[p.name] = { subjects: {}, games: {} };
    for (const s of ['letters', 'numbers', 'science', 'world', 'sky']) out.levels[p.name].subjects[s] = QD.level(s);
    for (const g of QD._games) out.levels[p.name].games[g.id] = QD._gameLevel(g);
  }
  run(`_player = 'Nobody'`);
  out.levels.Nobody = QD.level('letters');

  // ---- the − and + of a game ----
  const tiered = { min: 5, max: 14, steps: [5, 7, 9] }, every = { min: 3, max: 7 };
  out.steps = {
    tiered: [[6, 1], [8, -1], [6, -1], [9, 1], [9, -1], [14, 1], [7, 1]].map(([from, by]) => QD._stepTo(tiered, from, by)),
    every: [[4, 1], [4, -1], [3, -1], [7, 1]].map(([from, by]) => QD._stepTo(every, from, by)),
  };

  // ---- sums: every level, many times over ----
  out.sums = {};
  const skills = new Set();
  for (let L = 5; L <= 14; L++) {
    const seen = new Set();
    for (let n = 0; n < 400; n++) {
      const q = QG.sum(L);
      if (!Number.isInteger(q.answer)) { bad('a sum without a whole answer', [L, q.text, q.answer]); continue; }
      const wrong = QG.decoys(q);
      const all = new Set([q.answer].concat(wrong));
      if (wrong.length !== 3 || all.size !== 4) bad('a sum without four different answers', [L, q.text, q.answer, wrong]);
      if (wrong.some(w => !Number.isInteger(w))) bad('a wrong answer that is not a whole number', [L, q.text, wrong]);
      if (L <= 11 && (q.answer < 0 || wrong.some(w => w < 0))) bad('a number below zero before level 12', [L, q.text, q.answer, wrong]);
      if (q.skill) { skills.add(q.skill); if (String(q.item).length > 24) bad('an item too long to keep', q.item); }
      seen.add(q.text.replace(/\d+/g, 'n'));
    }
    out.sums[L] = Array.from(seen).sort();
  }
  out.skills = Array.from(skills).sort();
  out.sample = { 5: QG.sum(5), 8: QG.sum(8) };

  // ---- patterns ----
  out.patterns = {};
  for (let L = 3; L <= 14; L++) {
    const rules = new Set();
    for (let n = 0; n < 300; n++) {
      const p = QG.pattern(L);
      const names = p.choices.map(c => c.name);
      if (!names.includes(p.answer)) bad('a pattern whose answer is not offered', [L, p.said, p.answer, names]);
      if (new Set(names).size !== names.length) bad('a pattern offering the same answer twice', [L, names]);
      if (names.length < 2 || names.length > 4) bad('a pattern with too few or too many choices', [L, names]);
      if (p.cells.length < 4 || p.cells.length > 11) bad('a pattern too short or too long to show', [L, p.cells.length]);
      if (!p.things && L <= 11 && names.some(x => Number(x) < 0)) bad('a number below zero before level 12', [L, p.said, names]);
      if (!p.things && names.some(x => !Number.isInteger(Number(x)))) bad('a pattern number that is not whole', [L, p.said, names]);
      rules.add(p.things ? 'things' : p.rule.replace(/\d+/g, 'n'));
    }
    out.patterns[L] = Array.from(rules).sort();
  }

  // ---- the pictures ----
  const words = {};
  out.bank = {};
  for (const letter of Object.keys(QG.BANK)) {
    out.bank[letter] = [QG.BANK[letter].length, QG.plain(letter).length];
    for (const w of QG.BANK[letter]) {
      if (w.word[0] !== letter) bad('a word under the wrong letter', [letter, w.word]);
      if (!w.pic || /[a-z]/i.test(w.pic)) bad('a word with no picture', [letter, w.word, w.pic]);
      if (words[w.word]) bad('a word listed twice', w.word);
      words[w.word] = letter;
    }
  }
  out.firstLetters = QG.FIRST_LETTERS.filter(l => QG.plain(l).length < 2);
  out.ends = Object.keys(QG.END_BANK).map(s => [s, QG.END_BANK[s].length]);
  out.sameSound = [QG.sameSound('c', 'k'), QG.sameSound('k', 'q'), QG.sameSound('b', 'p'), QG.alike('b', 'p'), QG.alike('m', 's')];

  // ---- the two banks of questions ----
  out.words = {};
  const answers = new Set();
  for (const [level, prompt, answer, wrongs] of QG.WORDS) {
    out.words[level] = (out.words[level] || 0) + 1;
    const wrong = wrongs.split('|');
    if (wrong.length !== (level <= 7 ? 2 : 3) || wrong.includes(answer) || new Set(wrong).size !== wrong.length) bad('a word question with the wrong choices', [prompt, answer, wrong]);
    if (answers.has(answer)) bad('a word that is the answer twice', answer);
    if (answer.length > 24) bad('a word too long to keep', answer);
    if ((prompt.match(/\*/g) || []).length % 2) bad('a word question with a lone star', prompt);
    answers.add(answer);
  }
  out.science = {};
  const ids = new Set();
  for (const q of QG.SCIENCE) {
    out.science[q[0]] = (out.science[q[0]] || 0) + 1;
    if (q.length !== 6 || new Set([q[2], q[3], q[4]]).size !== 3) bad('a science question without three different answers', q[1]);
    if (!q[5] || q[5].length > 150) bad('a science reason missing, or too long to be spoken in one go', q[1]);
    if (ids.has(q.id)) bad('a science question numbered twice', q.id);
    const pics = [q[2], q[3], q[4]].filter(a => /^[^\w\s]/.test(a)).length;
    if (pics !== 0 && pics !== 3) bad('a science question with pictures on only some answers', q[1]);
    if (q[0] <= 5 && pics !== 3) bad('a question for a non-reader without pictures', q[1]);
    ids.add(q.id);
  }
  out.need = [QG.need(undefined), QG.need({ right: 0, wrong: 2, streak: 0 }), QG.need({ right: 1, wrong: 1, streak: 1 }), QG.need({ right: 3, wrong: 0, streak: 3 })];
  out.asked = asked.map(a => a[0]);
  console.log(JSON.stringify(out));
})().catch(e => { console.log(JSON.stringify({ errors: ['the harness stopped: ' + (e && e.stack || e)] })); });
