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
// what controls.js gives gamelock.js: the house's switches. Whether a PIN is saved is one of them
// (true or false: the PIN itself is the server's to know, and no page holds one)
run(`const _houseSays = {}; globalThis._houseSays = _houseSays; function getSetting(key, fallback) { return key in _houseSays ? _houseSays[key] : fallback; }`);
run(js('gamelock.js'));
run(js('strokes.js'));
run(js('quizgames.js'));
run(js('duelgames.js'));
run(js('doodle.js'));
run(js('vary.js'));                                     // (Cryptid Corner's lines have their choices in them)
run(js('cryptid.js'));
run(js('cryptidfriends.js'));
run(js('bridgephys.js'));
run(js('bridge.js'));
run(js('namethat.js'));
run(js('circuitsim.js'));
run(js('circuit.js'));
run(js('tunes.js'));
run(js('tunebuilder.js'));
run(js('colormix.js'));
run(js('colorlab.js'));
run(js('genes.js'));
run(js('mutants.js'));
run(js('fieldbook.js'));
run(js('fieldguide.js'));
run(js('calmbook.js'));
run(js('calm.js'));
run(js('boardrules.js'));
run(js('checkers.js'));
run(js('reversi.js'));
run(js('boardgames.js'));

(async () => {
  const QD = globalThis.QuizDex, QG = globalThis.QuizGames;
  const out = { errors: [] };
  const bad = (what, detail) => out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));

  out.games = QD._games.map(g => ({ id: g.id, subject: g.subject, min: g.min, max: g.max, steps: g.steps || null, classic: !!g.classic, two: !!g.two, solo: !!g.solo }));
  out.allShelf = QD._shelf('all');                       // the All games shelf, in its order
  // badges: what the end of a game says about them, and what the ticker under the games says
  out.badges = {
    one: QD._badgeWords([{ name: 'Kid 1', badges: [{ title: 'Three Stars!' }] }]),
    two: QD._badgeWords([{ name: 'Kid 1', badges: [{ title: 'First Game' }, { title: 'First Star' }, { title: 'Perfect!' }] }]),
    named: QD._badgeWords([{ name: 'Kid 1', badges: [{ title: 'Explorer' }] }, { name: 'Kid 2', badges: [] }, null, { name: 'Kid 3', badges: [{ title: 'First Game' }, { title: 'Perfect!' }] }], true),
    none: QD._badgeWords([{ name: 'Kid 1', badges: [] }]) + '|' + QD._badgesWon([{ name: 'Kid 1', badges: [] }]),
    shown: QD._badgesWon([{ name: 'Kid <1>', badges: [{ title: 'Explorer', emoji: '🧭', what: 'Play five different games.' }] }], true),
    ticker: QD._tickerLines({ best: [{ game: 'words', name: 'Kid 2', score: 61 }, { game: 'sounds', name: 'Kid 1', score: 95 }, { game: 'math', name: 'Kid 1', score: 12 }],
      bests: [{ name: 'Kid 2', game: 'words', score: 61.4 }], badges: [{ name: 'Kid 1', emoji: '🌟', title: 'Three Stars!' }] }),
  };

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
  // two players take turns: how a round is settled, who goes first, and what each is dealt
  const turn = (done, ms, at, of) => ({ done, ms, at: at || 0, of: of || 1 });
  out.duel.faster = [
    DG.faster([turn(true, 6400), turn(true, 8200)]),                    // the first was faster
    DG.faster([turn(true, 8200), turn(true, 6400)]),                    // the second was
    DG.faster([turn(true, 6440), turn(true, 6360)]),                    // both are shown as 6.4 s: a tie
    DG.faster([turn(false, 40000, 2, 3), turn(true, 39000)]),           // only the second finished
    DG.faster([turn(false, 40000, 2, 3), turn(false, 40000, 1, 3)]),    // neither finished: the first got further
    DG.faster([turn(false, 40000, 1, 2), turn(false, 40000, 2, 4)]),    // neither finished, and as far as each other
  ];
  out.duel.order = [DG.order(0, 0), DG.order(1, 0), DG.order(2, 0), DG.order(0, 1), DG.order(1, 1)];
  out.duel.timings = { arm: DG.turnsFor.arm, race: DG.turnsFor.race, dots: DG.turnsFor.dots, paint: DG.paintFor.seconds };
  out.duel.brushes = [3, 5, 8, 12].map(L => [0, 1, 2, 3].map(round => DG.brush(L, round)));      // the brush, round by round
  out.duel.deals = { rounds: 0, same: 0, twice: 0 };
  for (let a = 3; a <= 14; a++) {
    for (let b = a; b <= 14; b++) {
      const hows = [DG.dotting(a), DG.dotting(b)];
      const most = Math.min(hows[0].dots[1], hows[1].dots[1]), least = Math.min(hows[0].dots[0], hows[1].dots[0]);
      const fit = DG.PICTURES.filter(p => p[2].length >= least && p[2].length <= most);
      for (let n = 0; n < 12; n++) {
        const dealt = DG.deal(fit, 3), seen = new Set();
        if (dealt.length !== 3) bad('a game of dots for two was not dealt three rounds', [a, b, dealt.length]);
        dealt.forEach(pair => {
          out.duel.deals.rounds += 1;
          if (pair[0][2].length !== pair[1][2].length) bad('two players were dealt pictures with different numbers of dots', [a, b, pair[0][0], pair[1][0]]);
          if (pair[0] === pair[1]) out.duel.deals.same += 1;
          new Set(pair).forEach(p => { if (seen.has(p[0])) out.duel.deals.twice += 1; seen.add(p[0]); });
        });
      }
    }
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

  // ---- Doodle Bug: the shapes, what is made of them, how they move ----
  const DD = globalThis.Doodle;
  out.doodle = { shapes: Object.keys(DD.SHAPES).length, things: [], menus: {}, meter: {} };
  Object.entries(DD.IDEAS).forEach(([shape, ideas]) => {
    if (!DD.SHAPES[shape]) bad('ideas for a shape that is not there', shape);
    if (ideas.length < 4) bad('a shape with fewer than four things to make of it', shape);
    if (new Set(ideas.map(i => i[0])).size !== ideas.length) bad('a thing asked for twice of one shape', shape);
    ideas.forEach(i => {
      out.doodle.things.push(i[0]);
      if (!DD.MOVES[i[2]]) bad('a thing that moves in a way nobody wrote', i);
      if (!i[1] || typeof i[3] !== 'string') bad('a thing without its picture or its line', i);
    });
  });
  Object.entries(DD.SHAPES).forEach(([key, [name, lines]]) => {
    if (!DD.IDEAS[key]) bad('a shape nothing is made of', key);
    out.doodle.things.push(name);
    lines.forEach(line => line.forEach(q => { if (!(q[0] >= 6 && q[0] <= 94 && q[1] >= 14 && q[1] <= 92)) bad('a starting shape leaves the sheet', [key, q]); }));
  });
  for (let L = 3; L <= 14; L++) {
    const menu = DD.menu(L);
    out.doodle.menus[L] = { shapes: menu.length, things: new Set(menu.flatMap(m => m.ideas.map(i => i[0]))).size };
  }
  // every way of moving stays near the sheet, for a whole minute
  Object.entries(DD.MOVES).forEach(([kind, move]) => {
    for (let s = 0; s < 600; s++) {
      const m = move(s / 10);
      const fine = [m.dx, m.dy, m.rot, m.sx, m.sy].every(Number.isFinite) && Math.abs(m.dx) <= 20 && m.sx > 0.7 && m.sx < 1.3 && m.sy > 0.7 && m.sy < 1.3 && (kind === 'spin' || Math.abs(m.rot) < 0.3);   // (spinning is the one way of moving that turns right over)
      if (!fine || (kind !== 'blast' && Math.abs(m.dy) > 20)) { bad('a way of moving goes wild', [kind, s / 10, m]); break; }
    }
  });
  out.doodle.moves = Object.keys(DD.MOVES).length;
  out.doodle.youngest = DD.menu(4).map(m => m.shape);
  // what can be stuck on: an arm reaches out to its own side, a leg down; a drawing is made plain for keeping
  {
    const made = { start: [{ color: '#c9d1d9', width: 2.6, pts: [[10.04, 20.06], [30, 40]] }], lines: [{ color: '#ff5d5d', width: 2.6, pts: [[1.23456, 2], [3, 4]] }], eyes: [[40.123, 41]],
      parts: [{ kind: 'mouth', at: [50, 60], color: '#ff5d5d' }, { kind: 'arm', at: [30, 50], to: [12.34, 56.78], color: '#4ade80' }] };
    const plain = DD.plain(made);
    out.doodle.parts = { kinds: Object.keys(DD.PARTS), reach: [DD.reach('arm', [30, 50]), DD.reach('arm', [70, 50]), DD.reach('leg', [40, 70])],
      plain: [plain.lines[0].pts[0], plain.eyes[0], plain.parts[1].to, Object.keys(plain).sort().join()], sound: [DD.sound(plain), DD.sound({ start: [], lines: [{ color: 'red', width: 2, pts: [[1, 'x']] }] }), DD.sound(null), DD.sound({ start: [], lines: [], parts: [{ kind: 'wing', at: [1, 2] }] })],
      meter: [DD.meter({ lines: 0, parts: 2, colours: 0, ink: 0 }, 0, 'a pig'), DD.meter({ lines: 0, parts: 0, colours: 0, ink: 0 }, 0, 'a pig')] };
  }
  out.doodle.meter = {
    nothing: DD.meter({ lines: 0, colours: 0, ink: 0 }, 0, 'a pig'),
    little: DD.meter({ lines: 2, colours: 1, ink: 40 }, 0, 'a pig'),
    lots: DD.meter({ lines: 12, colours: 4, ink: 400 }, 2, 'the sun'),
    stars: [1, 3, 5, 6, 8, 10].map(DD.stars),
  };

  // ---- Bridge Builder: bridges built here, and everything that crosses run over them ----
  const BP = globalThis.BridgePhys, BR = globalThis.Bridge;
  const solutions = require('./bridge_solutions.js')(BP);
  const straight = (a, b) => Array.from({ length: 15 }, (_, i) => [a[0] + (b[0] - a[0]) * i / 14, a[1] + (b[1] - a[1]) * i / 14 + (i % 2 ? 1.2 : -1.2)]);   // a line as a finger draws it, a little unsteady
  out.bridge = { sites: {}, asked: {}, order: BP.ORDER, places: BP.SITES.map(s => s.id), kinds: Object.keys(BP.KINDS), scores: [[20, 5], [20, 8], [20, 12], [60, 12], [12, 4]].map(([stars, L]) => BR.score(stars, L)) };
  for (let L = 4; L <= 14; L++) out.bridge.asked[L] = BR.asked(L);
  BP.SITES.forEach(site => {
    const built = lines => { const d = BP.blank(site); const why = []; lines.forEach(([kind, pts]) => { const got = BP.tryLine(site, d, straight(pts[0], pts[1]), kind); if (!got.added) why.push(got.why); }); d.refused = why; return d; };
    const run = d => BP.loadsOf(site).map(load => BP.cross(site, d, load).state);
    const [l, r] = site.gap, high = BP.rightOf(site), across = [[l, site.deck], [r, high]];
    const plank = built([['road', across]]);
    const idea = built(BP.idea(site));
    const solved = built(solutions[site.id](site).map(([kind, a, b]) => [kind, [a, b]]));
    const half = built([['road', [[l, site.deck], [(l + r) / 2, (site.deck + high) / 2]]]]);
    const loose = built([['road', [[l + 30, site.deck - 40], [r - 30, high - 40]]]]);      // a road that is fixed to nothing
    // a line that costs more than the coins there are is not laid
    const poor = Object.assign({}, site, { coins: Math.round(BP.cost(plank)) + 3 });
    const spent = built([['road', across]]);
    const tooMuch = BP.tryLine(poor, spent, straight([l, site.deck - 70], [r, high - 70]), 'road');     // (well clear of the bolts: nearer, and it would be the same road again)
    const rubbed = built(BP.idea(site));
    const before = rubbed.pieces.length;
    const took = BP.rubOut(rubbed, (l + r) / 2, (site.deck + high) / 2, 12);
    const none = Object.keys(BP.KINDS).find(kind => !site.kinds.includes(kind));
    const found = {
      nothing: run(BP.blank(site)), plank: run(plank), idea: run(idea), half: run(half), loose: run(loose), solution: run(solved),
      loads: BP.loadsOf(site), known: BP.loadsOf(site).every(name => !!BP.LOADS[name]), kinds: site.kinds,
      fixed: plank.joints.filter(j => j.fixed).length, anchors: site.anchors.length,
      plankEnds: [plank.pieces[0].a, plank.pieces[plank.pieces.length - 1].b].map(i => plank.joints[i].fixed),
      road: Math.round(BP.length(plank, 'road')), across: Math.round(Math.hypot(r - l, high - site.deck)),
      coins: site.coins, par: site.par, ideaCost: BP.cost(idea), solutionCost: BP.cost(solved), plankCost: BP.cost(plank),
      refused: { idea: idea.refused, solution: solved.refused }, tooMuch: [tooMuch.added, tooMuch.why],
      ideaKinds: BP.idea(site).every(([kind]) => site.kinds.includes(kind)), solutionKinds: solved.pieces.every(p => site.kinds.includes(p.kind)),
      wrongKind: none ? BP.tryLine(site, BP.blank(site), straight(across[0], across[1]), none).why : 'kind',
      rubbed: [before, took, rubbed.pieces.length], tip: typeof site.tip === 'string' && site.tip.length > 10,
      joined: idea.pieces.every(p => idea.joints[p.a] && idea.joints[p.b]) && idea.joints.length < plank.joints.length + 20,
      kept: BR.fits(site, JSON.parse(JSON.stringify({ joints: solved.joints, pieces: solved.pieces }))),
    };
    if (site.keep) {                                   // the ship's room: a line through it is not laid, the road over it is
      const [x0, x1, y0] = site.keep;
      const through = BP.tryLine(site, BP.blank(site), straight([x0 - 40, y0 + 50], [x1 + 40, y0 + 50]), 'wood');
      const into = BP.tryLine(site, built([['road', across]]), straight([l, site.anchors[2][1]], [(x0 + x1) / 2, (site.deck + high) / 2]), 'wood');
      found.room = [through.why, into.why, plank.refused.length];
    }
    out.bridge.sites[site.id] = found;
  });
  // the same bridge and the same load always end the same way
  const again = BP.SITES[1], twice = [0, 1].map(() => { const d = BP.blank(again); BP.addLine(again, d, straight([again.gap[0], again.deck], [again.gap[1], again.deck]), 'road'); return JSON.stringify(BP.cross(again, d, 'car')); });
  out.bridge.same = twice[0] === twice[1];
  // rope only pulls: as a prop from below it holds nothing up, hung from above it does
  {
    const site = BP.SITES.find(s => s.id === 'gorge'), [l, r] = site.gap, w = r - l, y = site.deck;
    const with_ = (from, to) => { const d = BP.blank(site); BP.addLine(site, d, straight([l, y], [r, y]), 'road'); [0.2, 0.4].forEach(f => BP.addLine(site, d, straight(from[0], [l + w * f, y]), 'rope')); [0.6, 0.8].forEach(f => BP.addLine(site, d, straight(from[1], [l + w * f, y]), 'rope')); return BP.loadsOf(site).map(load => BP.cross(site, d, load).state === 'crossed'); };
    out.bridge.rope = { below: with_([site.anchors[2], site.anchors[3]]), above: with_([site.anchors[4], site.anchors[5]]) };
  }
  // steel holds what wood does not: the circus' bridge, and the same bridge with its steel swapped for wood
  {
    const site = BP.SITES.find(s => s.id === 'circus');
    const of = swap => { const d = BP.blank(site); solutions.circus(site).forEach(([kind, a, b]) => BP.addLine(Object.assign({}, site, { coins: 9999 }), d, straight(a, b), swap && kind === 'steel' ? 'wood' : kind)); return [BP.loadsOf(site).map(load => BP.cross(site, d, load).state === 'crossed'), BP.cost(d)]; };
    out.bridge.steel = { steel: of(false), wood: of(true) };
  }
  // several at a time: each is a body of its own, one behind the other, and all of them weigh on the bridge
  {
    const site = BP.SITES.find(s => s.id === 'rush'), w = BP.world(site, BP.blank(site), 'trucks'), one = BP.world(site, BP.blank(site), 'truck');
    const weight = world => Math.round(world.wheels.reduce((sum, b) => sum + 1 / b.w, 0));
    out.bridge.convoy = { bodies: w.bodies.length, wheels: w.wheels.length, weight: [weight(w), weight(one)], apart: Math.round(w.wheels[0].x - w.wheels[w.bodies[1].first + w.bodies[1].count - 1].x), onTheBank: w.wheels.every(b => b.x < site.gap[0]) };
  }
  out.bridge.prices = Object.fromEntries(Object.entries(BP.KINDS).map(([kind, k]) => [kind, [k.price, k.strength, k.weight, !!k.pull]]));
  out.bridge.names = Object.fromEntries(Object.entries(BP.KINDS).map(([kind, k]) => [kind, k.name]));
  // fingers are not rulers: a wobbly line is laid straight, an end near a bolt is that bolt, and
  // what a line would come to can be asked without laying it
  {
    const site = BP.SITES[0], [l, r] = site.gap, y = site.deck;
    const wobbly = (a, b, off) => Array.from({ length: 25 }, (_, i) => [a[0] + (b[0] - a[0]) * i / 24, a[1] + (b[1] - a[1]) * i / 24 + off * Math.sin(i * 1.7)]);
    const d = BP.blank(site);
    BP.addLine(site, d, wobbly([l + 20, y - 18], [r - 22, y + 16], 12), 'road');            // ends 27 and 27 from the bolts, 12 off straight on the way
    const flat = d.pieces.every(p => Math.abs(d.joints[p.a].y - y) < 0.01 && Math.abs(d.joints[p.b].y - y) < 0.01);
    const far_ = BP.blank(site);
    BP.addLine(site, far_, wobbly([l + 20, y - 40], [r - 22, y - 40], 0), 'road');          // 45 from the bolts: not theirs
    const bent = BP.blank(site);
    BP.addLine(site, bent, [[l, y], [l + 45, y - 60], [l + 90, y]], 'wood');                 // a corner drawn on purpose is kept
    const before = JSON.stringify(d);
    const planned = BP.plan(site, d, wobbly([l, site.anchors[2][1]], [l + 62, y + 9], 6), 'wood');
    const untouched = JSON.stringify(d) === before;
    const laid = BP.tryLine(site, d, wobbly([l, site.anchors[2][1]], [l + 62, y + 9], 6), 'wood');
    out.bridge.forgiving = {
      straight: flat, pieces: d.pieces.filter(p => p.kind === 'road').length, road: Math.round(BP.length(d, 'road')),
      held: [d.joints[d.pieces[0].a].fixed, far_.joints.filter(j => j.fixed).length === site.anchors.length && far_.pieces.every(p => !far_.joints[p.a].fixed && !far_.joints[p.b].fixed)],
      corner: bent.joints.some(j => Math.abs(j.x - (l + 45)) < 1 && Math.abs(j.y - (y - 60)) < 1),
      plan: { untouched, runs: planned.runs.length, price: Math.round(planned.price * 10) / 10, why: planned.why, onto: planned.runs[planned.runs.length - 1].slice(2).map(Math.round), added: Math.round(planned.added) === Math.round(laid.added) },
    };
  }
  // pillars: a column from the bottom of the water (or a tower on a bank), whose top is a bolt
  {
    const site = BP.SITES[0], [l, r] = site.gap, y = site.deck, mid = (l + r) / 2;
    const d = BP.blank(site);
    BP.addLine(site, d, straight([l, y], [r, y]), 'road');
    const bare = BP.cost(d);
    const stood = BP.tryPillar(site, d, mid + 6, y + 5);                                     // near the middle of the road: it holds the road there
    const top = d.joints.find(j => j.pillar);
    const carried = BP.loadsOf(site).map(load => BP.cross(site, d, load).state === 'crossed');
    const again = BP.tryPillar(site, d, mid, y).why;
    const tower = BP.blank(site);
    const onBank = BP.tryPillar(site, tower, l - 40, y - 90);
    const low = BP.tryPillar(site, BP.blank(site), l - 40, y + 30).why;
    const poor = BP.tryPillar(Object.assign({}, site, { coins: bare + 20 }), JSON.parse(JSON.stringify(d, (k, v) => (k === 'pillar' ? undefined : v))) && (() => { const c = BP.blank(site); BP.addLine(site, c, straight([l, y], [r, y]), 'road'); return c; })(), mid, y).why;
    const gorge = BP.SITES.find(s => s.id === 'gorge'), harbor = BP.SITES.find(s => s.id === 'harbor');
    const rubbed = BP.rubOut(d, top.x + 3, top.y + 80, 16);
    out.bridge.pillar = {
      tall: stood.added, cost: Math.round((BP.cost(d) + (rubbed ? BP.PILLAR.price * stood.added / 10 : 0) - bare) * 10) / 10, price: BP.PILLAR.price,
      top: [Math.round(top.x), Math.round(top.y)], carried, again, tower: onBank.added, low, poor,
      deep: BP.tryPillar(gorge, BP.blank(gorge), 320, 200).why, room: BP.tryPillar(harbor, BP.blank(harbor), 320, 170).why, beside: BP.tryPillar(harbor, BP.blank(harbor), 240, 170).added > 0,
      rubbed: [rubbed, d.joints.some(j => j.pillar), d.pieces.filter(p => p.kind === 'road').length],
      places: BP.SITES.filter(s => s.kinds.includes('pillar')).map(s => s.id),
    };
  }
  // what a bridge is worth, for the hall of fame
  {
    const site = BP.SITES[1];
    out.bridge.worth = [BP.worth(site, 5, site.par, 0.5), BP.worth(site, 5, site.par / 2, 0.5), BP.worth(site, 5, site.par * 2, 0.9), BP.worth(site, 2, 52, 0.94), BP.worth(site, 0, 52, 0.2), BP.worth(site, 5, site.par, 1.4)];
  }
  // ---- Name That!: boards dealt from the real bank, for every mix of players at the table ----
  {
    const NT = globalThis.NameThat;
    const raw = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'static', 'data', 'namethat.json'), 'utf8'));
    // as namethat.py serves it: [name, how hard, clue, a stamp when it has a picture]
    const served = bare => ({ categories: raw.categories.map(c => Object.assign({}, c, { entries: c.entries.map(e => [e[0], e[2], e[3], bare || !e[4] ? '' : 'p']) })) });
    const bank = NT.ready(served(false));
    const seeded = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const tables = [['little'], ['reader'], ['big'], ['little', 'reader'], ['little', 'big'], ['reader', 'big'], ['little', 'reader', 'big']];
    let boards = 0, questions = 0;
    const offered = {};
    tables.forEach((bands, t) => {
      for (let seed = 1; seed <= 40; seed++) {
        const board = NT.deal(bank, bands, {}, seeded(seed * 97 + t));
        boards += 1;
        if (board.length !== 6) bad('a board is not six columns wide', bands);
        board.forEach(column => {
          const never = NT.apart(column.category), asked = [];
          if (column.tiles.length !== NT.VALUES.length) bad('a column is not three tiles high', column.category.id);
          column.tiles.forEach((tile, row) => bands.forEach(b => {
            const q = tile[b], how = NT.BANDS[b][row];
            if (!q) return bad('a tile has nothing to ask', [column.category.id, row, b]);
            questions += 1;
            asked.push(q.entry.slug);
            if (q.entry.rank !== how.rank) bad('a tile asks something of the wrong rank', [column.category.id, row, b, q.entry.name]);
            if (q.show !== how.show) bad('a tile is not shown the way its row is', [column.category.id, row, b, q.show]);
            if (q.choices.length !== how.choices) bad('a tile has the wrong number of answers', [column.category.id, row, b, q.choices.length]);
            if (q.choices.filter(e => e.slug === q.entry.slug).length !== 1) bad('the answer is not among the answers once', [column.category.id, q.entry.name]);
            if (new Set(q.choices.map(e => e.slug)).size !== q.choices.length) bad('an answer is offered twice', [column.category.id, q.entry.name]);
            q.choices.forEach(e => {
              if (e !== q.entry && never(q.entry, e)) bad('two things that must be kept apart are offered together', [q.entry.name, e.name]);
              if (q.show === 'pictures' && !e.picture) bad('an answer to be tapped as a picture has none', e.name);
              offered[e.slug] = 1;
            });
          }));
          if (new Set(asked).size !== asked.length) bad('one board asks the same thing twice', [column.category.id, asked]);
        });
      }
    });
    // what was asked before waits its turn: after one board, the next asks other things while there are any
    const first = NT.deal(bank, ['reader'], {}, seeded(5));
    const seen = {};
    first.forEach(column => { seen[column.category.id] = column.tiles.map(tile => tile.reader.entry.slug); });
    let repeats = 0;
    for (let seed = 1; seed <= 30; seed++) {
      NT.deal(bank, ['reader'], seen, seeded(seed)).forEach(column => column.tiles.forEach(tile => { if (seen[column.category.id].includes(tile.reader.entry.slug)) repeats += 1; }));
    }
    // a bank without pictures can still be played: everything is asked by name
    const bare = NT.deal(NT.ready(served(true)), ['little', 'reader'], {}, seeded(3));
    const shows = new Set();
    bare.forEach(column => column.tiles.forEach(tile => Object.values(tile).forEach(q => shows.add(q.show))));
    // the pairs the game keeps apart, by name, for a few that matter
    const category = id => bank.find(c => c.id === id);
    const pair = (id, a, b) => { const c = category(id), find = n => c.entries.find(e => e.name === n); return NT.apart(c)(find(a), find(b)); };
    out.namethat = {
      boards, questions, repeats, bare: [...shows],
      things: bank.reduce((n, c) => n + c.entries.length, 0), offered: Object.keys(offered).length,
      bands: Array.from({ length: 12 }, (_, i) => NT.band(i + 3)),
      // [the level the game is played at, the Letters level]: a small child who reads, a big one who does not, a grown-up
      readers: [[5, 8], [5, 5], [8, 5], [8, 8], [12, 12], [12, 5], [6, 7], [10, 7]].map(([level, reads]) => NT.band(level, reads)),
      turns: NT.TURNS, values: NT.VALUES,
      names: [NT.plain('a Tasmanian devil'), NT.plain('an Arctic tern'), NT.plain('Tyrannosaurus rex'), NT.slug('a Tasmanian devil'), NT.slug('Tyrannosaurus rex'), NT.slug("a Saint Bernard")],
      apart: [pair('birds', 'an owl', 'a snowy owl'), pair('animals', 'an okapi', 'a giraffe'), pair('cats', 'a Siamese', 'a Ragdoll'), pair('dinosaurs', 'Tyrannosaurus rex', 'Carnotaurus'),
        pair('animals', 'a lion', 'a tiger'), pair('dogs', 'a Poodle', 'a Beagle')],
    };
  }
  // ---- Tune Builder: the sheets, the songbook, the clock, and Copy Cat at every level ----
  {
    const TU = globalThis.Tunes;
    let seed = 20261206;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const levels = {}, copy = {};
    for (let L = 3; L <= 14; L++) {
      const sh = TU.shape(L);
      levels[L] = { per: sh.per, pages: sh.pages, rows: sh.rows.length, low: sh.rows[0], high: sh.rows[sh.rows.length - 1], drums: sh.drums, voices: sh.voices, sharps: sh.sharps, small: sh.small,
        songs: TU.songsFor(L).map(s => s.id) };
      if (sh.rows.some(m => !TU.isNatural(m)) || sh.rows.some((m, i) => i && m <= sh.rows[i - 1])) bad('a sheet has rows that are not white keys in order', L);
      // every tune of the level's songbook lies wholly on the level's own sheet
      TU.songsFor(L).forEach(s => {
        const tune = TU.fitted(TU.song(s.id), sh);
        if (!tune || !TU.shows(sh, tune)) bad('a tune of the songbook does not fit the sheet of a level it is offered at', [L, s.id]);
        else if (!tune.notes.every(n => sh.voices.includes(n[2]))) bad('a tune of the songbook is played on an instrument its level does not have', [L, s.id]);
      });
      // Copy Cat: many phrases, each one on its sheet, and marked as it should be
      const how = TU.copying(L), counts = new Set();
      let leaps = 0, rests = 0;
      for (let i = 0; i < 200; i++) {
        const ph = TU.phrase(L, rnd);
        counts.add(ph.notes.length);
        const steps = ph.notes.map(n => n[0]);
        if (ph.notes.some(n => !ph.rows.includes(n[1]) || n[0] < 0 || n[0] >= ph.length) || steps.some((s, k) => k && s <= steps[k - 1])) bad('a phrase has a note off its sheet, or two at one step', [L, ph.notes]);
        if (ph.rows.some(m => !sh.rows.includes(m))) bad('a phrase is built on rows its level does not have', L);
        if (!!ph.given !== how.given || (ph.given && (ph.given[0] !== ph.notes[0][0] || ph.given[1] !== ph.notes[0][1]))) bad('the note that is given is not the first of the phrase', [L, ph.given]);
        if (!TU.check(ph, ph.notes).right) bad('a phrase built as it was played is not marked right', L);
        const short = TU.check(ph, ph.notes.slice(1)), spare = ph.rows.find(m => m !== ph.notes[0][1]);
        const extra = TU.check(ph, ph.notes.concat([[ph.notes[0][0], spare]]));
        if (short.right || short.missing.length !== 1 || short.wrong.length || extra.right || extra.wrong.length !== 1 || extra.missing.length) bad('a phrase with a note missing or a note too many is marked wrongly', L);
        const rows = ph.notes.map(n => ph.rows.indexOf(n[1]));
        if (rows.some((r, k) => k && Math.abs(r - rows[k - 1]) >= 4)) leaps += 1;
        if (steps.some((s, k) => k && s - steps[k - 1] >= 4)) rests += 1;
        if (!how.leap && rows.some((r, k) => k && Math.abs(r - rows[k - 1]) > how.reach)) bad('a phrase reaches further than its level allows', [L, rows]);
      }
      copy[L] = { count: [...counts].sort(), length: how.length, show: how.show, given: how.given, small: how.small, leaps, rests, tempo: how.tempo };
    }
    // the songbook, as written
    const songs = TU.SONGS.map(s => {
      const got = TU.read(s.tune), tune = TU.song(s.id);
      if (!got || !tune) { bad('a tune of the songbook cannot be read', s.id); return { id: s.id }; }
      const bar = s.bar || TU.BAR;
      if (!got.bars.every((b, i) => (i === 0 && s.lead ? b === s.lead : b === bar))) bad('a bar of a tune is not full', [s.id, got.bars]);
      if (typeof s.title !== 'string' || !s.title || typeof s.picture !== 'string' || !s.picture || !TU.VOICES[s.voice]) bad('a tune of the songbook has no name, picture or instrument', s.id);
      return { id: s.id, from: s.from, steps: tune.length, notes: tune.notes.length, low: Math.min(...tune.notes.map(n => n[1])), high: Math.max(...tune.notes.map(n => n[1])),
        sharps: tune.notes.filter(n => !TU.isNatural(n[1])).length, opens: tune.notes.slice(0, 7).map(n => TU.nameOf(n[1])).join(' ') };
    });
    // a tune is made plain: what is not one is turned away, what is one comes back in order
    const good = { tempo: 100, length: 16, notes: [[8, 67, 'box'], [0, 60, 'piano'], [0, 64, 'piano'], [0, 61, 'robot']], drums: [[4, 'boom'], [0, 'tick'], [0, 'clap']] };
    const spoil = change => { const t = JSON.parse(JSON.stringify(good)); change(t); return TU.plain(t) === null; };
    const plain = {
      kept: TU.plain(good),
      refused: [TU.plain(null) === null, TU.plain([]) === null, TU.plain('a tune') === null, spoil(t => { t.length = 12; }), spoil(t => { t.length = 136; }), spoil(t => { t.length = 0; }),
        spoil(t => { t.notes.push([16, 60, 'piano']); }), spoil(t => { t.notes.push([0, 59, 'piano']); }), spoil(t => { t.notes.push([0, 80, 'piano']); }), spoil(t => { t.notes.push([0, 60, 'kazoo']); }),
        spoil(t => { t.notes.push([0.5, 60, 'piano']); }), spoil(t => { t.notes.push([0, 60]); }), spoil(t => { t.notes.push('C'); }), spoil(t => { t.drums.push([0, 'gong']); }), spoil(t => { t.drums.push([-1, 'boom']); }),
        spoil(t => { t.notes = 'none'; }), spoil(t => { t.notes = Array.from({ length: TU.NOTES_MOST + 1 }, () => [0, 60, 'piano']); }), spoil(t => { t.notes.push([0, 60, 'constructor']); })],
      tempo: [TU.plain(Object.assign({}, good, { tempo: 999 })).tempo, TU.plain(Object.assign({}, good, { tempo: 1 })).tempo, TU.plain(Object.assign({}, good, { tempo: 'fast' })).tempo],
    };
    // putting and taking: one note a square, a sharp in its plain note's square
    const sheet = TU.blank();
    const edits = [TU.put(sheet, 0, 60, 'piano'), TU.put(sheet, 0, 61, 'box'), sheet.notes.length, JSON.stringify(TU.at(sheet, 0, 60)), TU.put(sheet, 8, 60, 'piano'), TU.put(sheet, 0, 59, 'piano'), TU.put(sheet, 0, 60, 'kazoo'),
      TU.put(sheet, 0, 60, 'constructor'), TU.putHit(sheet, 3, 'boom'), TU.putHit(sheet, 3, 'boom'), TU.hit(sheet, 3, 'boom'), TU.takeHit(sheet, 3, 'boom'), TU.hit(sheet, 3, 'boom'), JSON.stringify(TU.take(sheet, 0, 60)), TU.take(sheet, 0, 60), TU.empty(sheet)];
    // pages: a small sheet may have two, and a page that is not empty stays
    const small = TU.shape(4), paged = TU.blank();
    const pages = [TU.grow(paged, small), paged.length, TU.grow(paged, small), TU.put(paged, 12, 60, 'piano'), TU.shrink(paged, small), TU.take(paged, 12, 60) !== null, TU.shrink(paged, small), paged.length, TU.shrink(paged, small)];
    // a tune with high notes, a sharp and a clap, on a small sheet: the sheet is made bigger, nothing is hidden
    const wide = TU.widen(small, TU.plain({ tempo: 100, length: 32, notes: [[0, 76, 'flute'], [1, 66, 'piano']], drums: [[0, 'clap']] }));
    const fitted = [TU.fitted(TU.plain({ tempo: 100, length: 24, notes: [[20, 60, 'piano']], drums: [] }), TU.shape(8)).length, TU.fitted(TU.song('rain'), TU.shape(4)).length, TU.fitted({ length: 5 }, small)];
    // the clock: every step once and in order, however often it is asked; a new pace from the next step
    const tick = TU.ticker(10, 120), asked = [tick.due(10.6), tick.due(10.6), tick.due(11.01)];
    tick.pace(60);
    asked.push(tick.due(12.6), tick.next());
    const many = TU.ticker(0, 100).due(600);                                   // ten minutes of steps
    out.tunes = {
      levels, copy, songs, plain, edits, pages, fitted, asked,
      book: TU.SONGS.map(s => TU.song(s.id)),
      limits: { low: TU.LOW, high: TU.HIGH, bar: TU.BAR, steps: TU.STEPS_MOST, notes: TU.NOTES_MOST, hits: TU.HITS_MOST, tempo: TU.TEMPO, tempos: TU.TEMPOS, rounds: TU.ROUNDS, tries: TU.TRIES },
      wide: { rows: wide.rows.length, high: wide.rows[wide.rows.length - 1], drums: wide.drums, pages: wide.pages, per: wide.per },
      seconds: [TU.stepSeconds(60), TU.stepSeconds(100), TU.stepSeconds(120), TU.stepSeconds(5), TU.stepSeconds(9999)],
      drift: [many.length, Math.abs(many[many.length - 1][1] - (many.length - 1) * 0.3) < 1e-6],
      columns: TU.columns(TU.plain(good)).map(c => [c.notes.length, c.drums.join('+')]).slice(0, 9),
      meter: [TU.meter(TU.blank(), true), TU.meter(TU.plain({ tempo: 100, length: 8, notes: [[0, 60, 'piano']], drums: [] }), false), TU.meter(TU.song('buns'), true),
        TU.meter(TU.plain({ tempo: 100, length: 16, notes: Array.from({ length: 12 }, (_, i) => [i, [60, 62, 64, 65, 67][i % 5], i % 2 ? 'piano' : 'box']), drums: [[0, 'boom']] }), true)],
      points: { small: [1, 2, 3, 9].map(t => TU.points(t, true)), big: [1, 2, 3].map(t => TU.points(t, false)), gaveUp: [TU.points(0, false, 0, 6), TU.points(0, false, 3, 6), TU.points(0, false, 6, 6), TU.points(4, false, 5, 5)],
        score: [TU.score([100, 70, 40, 100, 13]), TU.score([])] },
      names: [TU.nameOf(60), TU.nameOf(61), TU.nameOf(79), TU.letter(61), TU.rowOf(61), TU.rowOf(64), TU.canSharp(60), TU.canSharp(64), TU.canSharp(71), TU.canSharp(79), Math.round(TU.freq(69)), Math.round(TU.freq(60) * 100) / 100],
      covers: [TU.COVERS.length, new Set(TU.COVERS).size], voices: TU.VOICE_ORDER, marks: TU.VOICE_ORDER.map(v => TU.VOICES[v].mark), drums: TU.DRUM_ORDER,
      game: (() => { const g = QD._games.find(x => x.id === 'tunes'); return g ? { subject: g.subject, min: g.min, max: g.max, steps: g.steps, two: !!g.two, party: !!g.party, blurb: g.blurb.length } : null; })(),
      builder: typeof globalThis.TuneBuilder === 'object' && typeof globalThis.TuneBuilder.paint === 'function',
    };
  }
  // ---- the games wait for a grown-up: what the lock says where a PIN is saved, and where none is ----
  {
    const GL = globalThis.GameLock;
    const house = globalThis._houseSays;                                      // what getSetting() answers here
    const state = () => ({ on: GL.on(), locked: GL.locked(), left: GL.left() === Infinity ? 'ever' : Math.round(GL.left() / 60000) });
    const steps = {};
    Object.keys(house).forEach(k => delete house[k]);
    GL.lock();
    steps.off = state();                                                      // the house has not switched it on
    house.games_locked = true;
    steps.noPin = state();                                                    // switched on, but no PIN is saved: no lock
    house.grownups_pin = true;                                                // a page is told that one is saved, never what it is
    steps.switchedOn = state();
    steps.line0 = GL.line();
    GL.open(15);
    steps.opened = state();
    steps.line15 = GL.line();
    steps.kept = JSON.parse(localStorage.getItem('omnidex_games_open')).until > Date.now();
    GL.lock();
    steps.lockedAgain = state();
    GL.open(0);
    steps.ever = state();
    steps.lineEver = GL.line();
    // the time runs out by itself: an opening that ended a second ago is no opening
    localStorage.setItem('omnidex_games_open', JSON.stringify({ until: Date.now() - 1000 }));
    steps.ranOut = state();
    localStorage.setItem('omnidex_games_open', 'not json at all');
    steps.spoiled = state();
    GL.lock();
    house.grownups_pin = false;
    house.pin_by_date = true;
    steps.byDate = state();                                                   // the day's date is the PIN: there always is one
    house.pin_by_date = false;
    house.grownups_pin = 'yes';                                               // only a plain true counts as "saved"
    steps.notTrue = state();
    delete house.games_locked; delete house.grownups_pin; delete house.pin_by_date;
    out.lock = {
      steps,
      holds: ['pin', 'pinAt'].filter(name => name in GL),                      // the page's lock knows no PIN and no rule for one any more
      left: [GL.leftAt(null, 1000), GL.leftAt({ until: 'ever' }, 1000) === Infinity, GL.leftAt({ until: 900 }, 1000), GL.leftAt({ until: 61000 }, 1000), GL.leftAt({ until: 'soon' }, 1000), GL.leftAt({}, 1000)],
      minutes: [GL.minutes(1), GL.minutes(60000), GL.minutes(60001), GL.minutes(14.2 * 60000)],
      times: GL.TIMES.map(t => t[0]), waits: GL.waits, says: Object.values(GL.SAYS).every(s => s.length <= 220 && /[.!]$/.test(s)),
    };
  }
  // ---- learning games first: which games wait, what stars are worth, whose game time is used and when ----
  {
    const GL = globalThis.GameLock, QD = globalThis.QuizDex;
    const house = globalThis._houseSays;
    Object.keys(house).forEach(k => delete house[k]);
    GL.lock();
    localStorage.removeItem(GL.TIME);
    const min = name => Math.round(GL.timeOf(name) / 6000) / 10;              // minutes, to a tenth
    const game = id => QD._games.find(g => g.id === id);
    const steps = {};
    steps.off = { mode: GL.mode(), may: GL.may([]), earned: GL.earn(['Kid 1'], 3), waits: QD._waits(game('checkers'), []) };
    house.learning_first = true;
    steps.noPin = { mode: GL.mode(), on: GL.on(), may: GL.may([]), earned: GL.earn(['Kid 1'], 3), has: min('Kid 1') };       // no PIN: no lock, and nothing to earn
    house.grownups_pin = true;
    steps.on = { mode: GL.mode(), on: GL.on(), locked: GL.locked(), shut: GL.shut(), may: GL.may(['Kid 1']), mayNobody: GL.may([]), lacking: GL.lacking(['Kid 1', 'Kid 2']) };
    steps.waits = ['checkers', 'bridge', 'tunes', 'math', 'circuit', 'race', 'gallery', 'wx'].map(id => QD._waits(game(id), ['Kid 1']));
    steps.line0 = GL.line('Kid 1');
    steps.lineNobody = GL.line('');
    steps.lineOdd = GL.line('<b>Kid</b>');
    steps.three = GL.earn(['Kid 1'], 3);
    steps.two = GL.earn(['Kid 1'], 2);
    steps.none = GL.earn(['Kid 1'], 0);
    steps.after = { kid1: min('Kid 1'), kid2: min('Kid 2'), may1: GL.may(['Kid 1']), may12: GL.may(['Kid 1', 'Kid 2']), lacking: GL.lacking(['Kid 1', 'Kid 2']), waits: QD._waits(game('checkers'), ['Kid 1']), waits12: QD._waits(game('checkers'), ['Kid 1', 'Kid 2']) };
    steps.line25 = GL.line('Kid 1');
    steps.kept = JSON.parse(localStorage.getItem('omnidex_game_time'));
    for (let n = 0; n < 6; n++) GL.earn(['Kid 1'], 3);                        // the most a player can have saved up
    steps.full = { has: min('Kid 1'), more: GL.earn(['Kid 1'], 3) };
    steps.worth = [undefined, 3, 0, 99, 'x', 7.6].map(v => { if (v === undefined) delete house.star_minutes; else house.star_minutes = v; return GL.starMinutes(); });
    house.star_minutes = 3;
    steps.threeAStar = GL.earn(['Kid 3'], 3);
    delete house.star_minutes;
    steps.odd = [GL.earn(['', null, 'Kid 2', 'Kid 2'], 9).map(g => [g.name, g.minutes]), GL.earn(null, 2), GL.earn(['Kid 4'], -1), GL.earn(['Kid 4'], 'two'), GL.timeOf(''), GL.timeOf('__proto__'), GL.timeOf('toString')];
    // a grown-up opens this screen: everybody may, whatever they have
    GL.open(15);
    steps.opened = { mode: GL.mode(), shut: GL.shut(), locked: GL.locked(), mayNobody: GL.may([]), may4: GL.may(['Kid 4']), line: GL.line('Kid 4'), waits: QD._waits(game('checkers'), []) };
    GL.lock();
    // what cannot be read is no game time
    localStorage.setItem('omnidex_game_time', 'not json at all');
    steps.spoiled = [GL.timeOf('Kid 1'), GL.may(['Kid 1'])];
    localStorage.setItem('omnidex_game_time', JSON.stringify(['Kid 1']));
    steps.spoiled.push(GL.timeOf('Kid 1'));
    localStorage.setItem('omnidex_game_time', JSON.stringify({ 'Kid 1': 'lots', 'Kid 2': -5 }));
    steps.spoiled.push(GL.timeOf('Kid 1'), GL.timeOf('Kid 2'));

    // ---- the clock: game time is used while a game that is play is on the screen, by everyone playing it ----
    const realNow = Date.now, realPlaying = QD.playing, realHub = QD.showHub, realToast = globalThis.showToast;
    let clock = realNow(), fake = null, hubs = 0;
    const toasts = [];
    Date.now = () => clock;
    QD.playing = () => fake;
    QD.showHub = () => { hubs += 1; fake = null; };
    globalThis.showToast = text => { toasts.push(text); };
    const pass = seconds => { for (let s = 0; s < seconds; s += 5) { clock += 5000; GL._tick(); } };
    const both = () => [min('Kid 1'), min('Kid 2')];
    localStorage.setItem('omnidex_game_time', JSON.stringify({ 'Kid 1': 10 * 60000, 'Kid 2': 3.5 * 60000 }));
    const clockSteps = {};
    fake = null; pass(60);
    clockSteps.onTheGamesPage = both();
    fake = { n: 1, kind: 'learn', names: ['Kid 1'] }; pass(60);
    clockSteps.learning = both();
    fake = { n: 2, kind: 'free', names: ['Kid 1'] }; pass(60);
    clockSteps.looking = both();
    fake = { n: 3, kind: 'play', names: ['Kid 1'] }; pass(65);                // (the first look starts the clock: a minute after it)
    clockSteps.playing = both();
    fake = null; GL._tick();                                                  // (back on the games' page between two games)
    fake = { n: 4, kind: 'play', names: ['Kid 1', 'Kid 2'] }; pass(65);
    clockSteps.two = both();
    clock += 3600000; GL._tick();                                             // the screen slept for an hour
    clockSteps.slept = both();
    // a grown-up has the games open: nobody's is used; and when that time is up, players with their own play on
    GL.open(1);
    pass(30);
    clockSteps.opened = both();
    const toastsBefore = toasts.length;
    pass(40);
    clockSteps.openingOver = { shut: GL.shut(), hubs, said: toasts.slice(toastsBefore), playing: !!fake };
    // the warning, once for a game, and the end: the game is closed
    pass(15);
    clockSteps.warned = { at: both(), toasts: toasts.slice() };
    pass(130);
    clockSteps.over = { at: both(), hubs, playing: !!fake, toasts: toasts.slice(), kept: JSON.parse(localStorage.getItem('omnidex_game_time')) };
    // a grown-up's opening ends while a player without game time plays a game that is play: closed. A learning game: left alone
    GL.open(1);
    fake = { n: 5, kind: 'play', names: ['Kid 2'] };
    const hubsBefore = hubs;
    pass(70);
    clockSteps.sentBack = { hubs: hubs - hubsBefore, playing: !!fake };
    GL.open(1);
    fake = { n: 6, kind: 'learn', names: ['Kid 2'] };
    const hubsThen = hubs;
    pass(70);
    clockSteps.leftAlone = { hubs: hubs - hubsThen, playing: !!fake };
    // Lock now (the menu): a game that may go on is not closed
    fake = { n: 7, kind: 'play', names: ['Kid 1'] };
    GL.open(15); GL.lock(); GL.redraw();
    clockSteps.lockNow = { playing: !!fake };
    fake = { n: 8, kind: 'play', names: ['Kid 2'] };
    GL.open(15); GL.lock(); GL.redraw();
    clockSteps.lockNowWithout = { playing: !!fake };
    // with every game locked (the other switch alone) the clock is the old one: no game time is touched
    delete house.learning_first; house.games_locked = true;
    localStorage.setItem('omnidex_game_time', JSON.stringify({ 'Kid 1': 5 * 60000 }));
    fake = { n: 9, kind: 'play', names: ['Kid 1'] };
    GL.open(15); pass(60);
    clockSteps.allLocked = { mode: GL.mode(), has: min('Kid 1'), earned: GL.earn(['Kid 1'], 3) };
    GL.lock();
    Date.now = realNow; QD.playing = realPlaying; QD.showHub = realHub; globalThis.showToast = realToast;
    localStorage.removeItem('omnidex_game_time');
    Object.keys(house).forEach(k => delete house[k]);

    const kinds = { play: [], free: [], learn: [] };
    QD._games.forEach(g => kinds[QD._kindOf(g)].push(g.id));
    out.learn = {
      steps, clock: clockSteps, kinds,
      listed: QD.PLAY.concat(QD.FREE).filter(id => !QD._games.some(g => g.id === id)),          // a name on a list that is no game
      tasks: QD._games.filter(g => g.tasks).map(g => g.id),
      stars: [100, 90, 89, 60, 59, 30, 29, 0].map(QD._starsOf),
      gained: [QD._gained(1), QD._gained(15)],
      lines: [QD._timeLine([]), QD._timeLine(null), QD._timeLine([{ name: 'Kid 1', minutes: 15, has: 15 }]), QD._timeLine([{ name: 'Kid 1', minutes: 1, has: 1 }]), QD._timeLine([{ name: 'Kid 1', minutes: 0, has: 60 }]),
        QD._timeLine([{ name: 'Kid <1>', minutes: 15, has: 15 }, { name: 'Kid 2', minutes: 0, has: 60 }])],
      playing: QD.playing(), most: GL.MOST, says: GL.SAYS.first,
    };
  }
  // ---- Cryptid Corner: the word cards at every level, what the professor says, the photographs ----
  {
    const CR = globalThis.Cryptid, D = globalThis.Doodle;
    let menu = null;
    try { menu = JSON.parse(fs.readFileSync(process.env.CRYPTID_MENU || '', 'utf8')); } catch (e) { menu = null; }
    let seed = 20261207;
    const rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const bad = [];
    let decks = 0;
    const sneakyDecks = { total: 0, with: 0 };
    if (menu) {
      const kindOf = {};
      Object.keys(menu.words).forEach(k => menu.words[k].forEach(w => { kindOf[w.word] = [k, w.tier]; }));
      for (const level of [3, 4, 5, 6, 7, 8, 9, 10, 12, 14]) for (const kind of ['adjective', 'verb', 'noun']) for (let n = 0; n < 60; n++) {
        const used = new Set(n % 3 ? [] : menu.words[kind].slice(0, 2).map(w => w.word));
        const deck = CR.cardsFor(kind, level, menu.words, used, rng);
        decks += 1;
        const right = deck.filter(c => c.right), wrong = deck.filter(c => !c.right), top = CR.tierFor(level);
        const why = [];
        if (deck.length !== (level >= 7 ? 7 : 5)) why.push('size ' + deck.length);
        sneakyDecks.total += 1;
        if (deck.some(c => c.sneaky)) sneakyDecks.with += 1;
        if (deck.some(c => c.sneaky && (c.right || !CR.sneaky(c.word, c.kind, kind, menu.words)))) why.push('a sneaky card that is not');
        if (right.length !== (level >= 7 ? 4 : 3)) why.push('right ' + right.length);
        if (new Set(deck.map(c => c.word)).size !== deck.length) why.push('a word twice');
        deck.forEach(c => {
          const known = kindOf[c.word];
          if (!known) why.push('unknown ' + c.word);
          else if (known[0] !== c.kind) why.push('kind of ' + c.word);
          else if (c.right !== (known[0] === kind)) why.push('right of ' + c.word);
          else if (known[1] > top) why.push('too hard ' + c.word);
          else if (!c.right && known[1] !== 1) why.push('a hard wrong one ' + c.word);
          if (used.has(c.word)) why.push('used ' + c.word);
        });
        if (top > 1 && right.filter(c => kindOf[c.word][1] === top).length < 2) why.push('too few of the hardest');
        if (why.length && bad.length < 10) bad.push([level, kind, why.join('; ')]);
      }
    }
    // every line he can say, his ways of praising a word and of beginning about a wrong one said whole
    const said = [].concat(Object.entries(CR.SAYS).filter(([k]) => k !== 'oops' && k !== 'praise').map(([, v]) => v).flat(), Object.values(CR.EVIDENCE),
      ['adjective', 'verb', 'noun'].flatMap(k => [CR.askFor(k, false), CR.askFor(k, true), CR.notThat('wiggle', 'verb', k === 'verb' ? 'adjective' : k)]
        .concat(CR.SAYS.praise.map(how => CR.rightWord('fluffy', k, how)), CR.SAYS.oops.map(oops => CR.notThat('banana', 'noun', k === 'noun' ? 'verb' : k, oops)))))
      .flatMap(line => globalThis.Vary.expand(line));      // every way of saying each
    const drawing = { start: [], lines: [{ color: '#fff', width: 2.6, pts: [[5, 10], [30, 90], [95, 60]] }], eyes: [[20, 30]], parts: [{ kind: 'arm', at: [10, 50], to: [2, 70] }] };
    const fitted = CR.fit(drawing), pts = fitted.lines[0].pts.concat(fitted.eyes, [fitted.parts[0].at, fitted.parts[0].to]);
    const game = QD._games.find(g => g.id === 'cryptid');
    out.cryptid = {
      decks, bad, menu: !!menu, sneakyDecks,
      an: ['apple', 'banana', 'umbrella', 'unicorn', 'hour', 'one', 'enormous', 'useful', 'rubber duck', 'Ice cream'].map(w => CR.an(w)),
      asks: [CR.asksFor(4), CR.asksFor(6), CR.asksFor(7), CR.asksFor(14)].map(a => a.join(',')),
      names: [CR.nameIdeas('fluffy', 'rubber duck', () => 0.1), CR.nameIdeas('enormous', 'banana', () => 0.99), CR.nameIdeas('magnificent', 'accordion', () => 0.5)],
      manyNames: (() => { const all = []; for (let n = 0; n < 150; n++) all.push(...CR.nameIdeas(['fluffy', 'magnificent', 'tiny', 'bewildered'][n % 4], ['sock', 'rubber duck', 'accordion', 'umbrella'][n % 4], rng)); return all; })(),
      nameParts: Object.values(CR.NAMES).flat(),
      heard: ['the fluffy monster', 'Sparkle pants!', 'bob 2', '', 'a', 'sir    wobbles of the swamp and the hill', 'the', null].map(CR.heardName),
      deck: (() => { const line = CR.deckOf(rng), got = []; for (let i = 0; i < CR.SAYS.praise.length * 3; i++) got.push(line('praise')); return { got, single: line('where'), size: CR.SAYS.praise.length, whereWays: globalThis.Vary.expand(CR.SAYS.where), where: CR.SAYS.where }; })(),
      plain: CR.plainCase({ name: 'the A', n: 3, ready: {}, filed: {}, sentences: ['One.'], at: 5, friend: undefined, size: null, child: '' }),
      visits: (() => {                                  // his friends: about one discovery in five, never more than six without
        const F = globalThis.CryptidFriends;
        let came = 0;
        for (let i = 0; i < 2000; i++) if (CR.visitFor('forest', [], rng, 0)) came += 1;
        const always = Array.from({ length: 50 }, () => CR.visitFor('lake', [], rng, CR.VISIT_MOST)).filter(Boolean).length;
        const lakers = [...new Set(Array.from({ length: 300 }, () => CR.visitFor('lake', [], rng, 99)))].sort();
        const unmet = Array.from({ length: 100 }, () => CR.visitFor('forest', ['bigfoot', 'mothman'], rng, 99)).filter(x => x === 'bigfoot' || x === 'mothman').length;
        return { came, always, lakers, unmet, atLake: F.active().filter(f => f.habitats.includes('lake')).map(f => f.id).sort(), odds: CR.VISIT_ODDS, most: CR.VISIT_MOST };
      })(),
      scores: [CR.scoreOf([]), CR.scoreOf([{ first: true }, { first: false }]), CR.scoreOf([{ first: false, counted: false }, { first: true }]), CR.scoreOf([{ first: true }, { first: true }, { first: false }])],
      styles: [CR.stylesFor(9, rng).map(x => x.id), CR.stylesFor(12, rng).map(x => x.id), CR.stylesFor(2, rng).map(x => x.id), CR.stylesFor(1, rng).map(x => x.id)],
      lines: { count: said.length, long: said.filter(x => x.length > 160), unended: said.filter(x => !/[.!?]$/.test(x)), short: said.filter(x => x.split(' ').length < 3),
        braces: said.filter(x => /[{}|]/.test(x.replace(/\{[xwk]\}/g, ''))) },
      ways: Object.fromEntries(Object.entries(CR.SAYS).map(([k, v]) => [k, [].concat(v).reduce((n, t) => n + globalThis.Vary.count(t), 0)])),
      fitted: [Math.min(...pts.map(p => p[0])), Math.max(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[1]))].map(x => Math.round(x)),
      empty: CR.fit({ start: [], lines: [] }),
      voice: CR.voiceOf(), voiceBritish: (() => { localStorage.setItem('quiz_professor', 'british'); const v = CR.voiceOf({ patient: true }); localStorage.removeItem('quiz_professor'); return v; })(),
      places: menu ? menu.places.map(x => x.key).filter(k => !CR.PLACES.includes(k)) : null,
      skies: menu ? menu.times.map(x => x.key).filter(k => !(k in CR.SKIES) || !(k in CR.CLOCK)) : null,
      moves: menu ? menu.doings.filter(x => !(x.move in D.MOVES)).map(x => x.key) : null,
      extras: menu ? menu.doings.map(x => x.key).filter(k => !CR.EXTRAS.includes(k)) : null,
      evidence: Object.keys(CR.EVIDENCE).sort().join() === CR.STYLES.map(x => x.id).sort().join(),
      game: game ? { subject: game.subject, min: game.min, max: game.max, steps: game.steps, two: !!game.two, party: !!game.party } : null,
      kept: (() => { localStorage.removeItem(CR.KEEP); const a = CR.keepCase({ name: 'the A', sentences: ['One.'] }); const b = CR.keepCase({ name: 'the B', sentences: ['Two.'] });
        for (let i = 0; i < 30; i++) CR.keepCase({ name: 'x' + i, sentences: ['Three.'] });
        const all = CR.cases(); localStorage.setItem(CR.KEEP, 'not json'); const spoiled = CR.cases(); localStorage.removeItem(CR.KEEP);
        return { first: [a, b], count: all.length, newest: all[0].name, numbers: all[0].n, spoiled: spoiled.length }; })(),
    };
  }
  // ---- Circuit Builder: every task as it starts and as its own answer leaves it, and what the electricity does ----
  {
    const C = globalThis.CircuitSim, UI = globalThis.Circuit;
    const round = (x, places) => Number((x || 0).toFixed(places === undefined ? 3 : places));
    const tasks = {};
    C.MISSIONS.forEach(m => {
      const start = C.startOf(m);
      C.settle(start, 1);
      const before = m.goal(start);
      const done = C.solved(m);
      C.settle(done, 0.5);
      C.perform(done, m);
      const adds = (m.answer || []).filter(op => op[0] === 'add').map(op => op[1]).concat((m.answer || []).some(op => op[0] === 'run') ? ['wire'] : []);
      tasks[m.id] = {
        part: m.part, kind: m.kind, have: m.have, tool: m.tool || '',
        before: before === true ? 'done' : (typeof before === 'string' ? before : ''), after: m.goal(done) === true, why: C.why(start),
        adds: adds.every(kind => m.have.includes(kind)), idea: C.idea(m).length, parts: start.parts.length, loose: start.parts.filter(p => !p.fixed).length,
        longest: Math.max(m.tip.length, m.why.length + 13), ends: [m.tip, m.why].every(w => /[.!?]$/.test(w)), name: m.name,
      };
      if (!C.plain(C.copyOf(done))) bad('a task ends on a board that is no board', m.id);
    });
    // what the electricity does, on boards built here
    const run = (list, seconds) => { const b = C.build(list); const pops = C.settle(b, seconds === undefined ? 1 : seconds).length; b.pops = pops; return b; };
    const loop = (...things) => {                       // a battery (or two), and things in a row round one loop
      const list = [['run', [[0, 3], [7, 3]]], ['run', [[7, 3], [7, 1]]], ['wire', 0, 2, 0, 1]];
      let col = 0;
      things.forEach(thing => { list.push([thing[0], col, 1, col + 1, 1, thing[1]]); col += 1; });
      list.push(['run', [[col, 1], [7, 1]]]);
      return list;
    };
    const one = run([['cell', 0, 3, 0, 2]].concat(loop(['bulb'])));
    const two = run([['cell', 0, 3, 0, 2]].concat(loop(['bulb'], ['bulb'])));
    const side = run([['cell', 0, 3, 0, 2], ['run', [[0, 2], [0, 1], [4, 1]]], ['run', [[0, 3], [4, 3]]], ['bulb', 2, 1, 2, 2], ['wire', 2, 2, 2, 3], ['bulb', 4, 1, 4, 2], ['wire', 4, 2, 4, 3]]);
    const stack = (a, b, c) => [['cell', 0, 4, 0, 3, a], ['cell', 0, 3, 0, 2, b]].concat(c ? [['cell', 0, 2, 0, 1, c]] : [['wire', 0, 2, 0, 1]]).concat([['run', [[0, 1], [3, 1]]], ['bulb', 3, 1, 4, 1], ['run', [[4, 1], [6, 1], [6, 4], [0, 4]]]]);
    const aiding = run([['cell', 0, 4, 0, 3], ['cell', 0, 3, 0, 2], ['wire', 0, 2, 0, 1], ['run', [[0, 1], [2, 1]]], ['bulb', 2, 1, 3, 1], ['bulb', 3, 1, 4, 1], ['run', [[4, 1], [6, 1], [6, 4], [0, 4]]]]);
    const against = run([['cell', 0, 4, 0, 3], ['cell', 0, 2, 0, 3], ['wire', 0, 2, 0, 1], ['run', [[0, 1], [2, 1]]], ['bulb', 2, 1, 3, 1], ['bulb', 3, 1, 4, 1], ['run', [[4, 1], [6, 1], [6, 4], [0, 4]]]]);
    const three = run(stack(undefined, undefined, {}));
    const shorted = run([['cell', 0, 3, 0, 2], ['run', [[0, 2], [0, 1], [1, 1], [1, 3], [0, 3]]]]);
    const ohm = run([['cell', 0, 3, 0, 2, { value: 3 }]].concat(loop(['res', { value: 100 }])));
    const shared = run([['cell', 0, 3, 0, 2, { value: 3 }]].concat(loop(['res', { value: 200 }], ['res', { value: 100 }])));
    const led = (way, volts, ohms) => run([['cell', 0, 3, 0, 2, { value: volts }], ['run', [[0, 3], [7, 3]]], ['run', [[7, 3], [7, 1]]], ['wire', 0, 2, 0, 1], way ? ['led', 0, 1, 1, 1] : ['led', 1, 1, 0, 1]]
      .concat(ohms ? [['res', 1, 1, 2, 1, { value: ohms }]] : [['wire', 1, 1, 2, 1]]).concat([['run', [[2, 1], [7, 1]]]]));
    const ledOf = b => C.of(b, 'led')[0];
    const forward = led(true, 3, 100), backward = led(false, 3, 100), weak = led(true, 1.5, 100), bare = led(true, 3, 0);
    const diode = way => run([['cell', 0, 3, 0, 2, { value: 3 }], ['run', [[0, 3], [7, 3]]], ['run', [[7, 3], [7, 1]]], ['wire', 0, 2, 0, 1], way ? ['diode', 0, 1, 1, 1] : ['diode', 1, 1, 0, 1], ['bulb', 1, 1, 2, 1], ['run', [[2, 1], [7, 1]]]]);
    // a capacitor filled from the battery, then left to empty through a resistor: after one "ohms times farads" it holds about 37 in 100
    const tank = C.build([['cell', 0, 3, 0, 2, { value: 3 }], ['run', [[0, 2], [0, 1], [1, 1]]], ['switch', 1, 1, 2, 1, { on: true }], ['run', [[2, 1], [5, 1]]], ['run', [[0, 3], [5, 3]]],
      ['cap', 3, 1, 3, 2, { value: 0.1 }], ['wire', 3, 2, 3, 3], ['res', 5, 1, 5, 2, { value: 10 }], ['wire', 5, 2, 5, 3]]);
    C.settle(tank, 1, C.DT);
    const filled = Math.abs(C.of(tank, 'cap')[0].vc);
    C.of(tank, 'switch')[0].on = false;
    C.settle(tank, 1, C.DT);
    const emptied = Math.abs(C.of(tank, 'cap')[0].vc);
    // what flows into a peg flows out of it: the battery gives what the two bulbs side by side take
    const taken = C.of(side, 'bulb').reduce((sum, b) => sum + Math.abs(b.i), 0);
    const says = list => C.why(run(list, 0.3));
    const made = C.blank();
    const rules = {
      wire: C.put(made, 'wire', C.peg(0, 0), C.peg(1, 0)).ok,
      far: C.put(made, 'wire', C.peg(0, 0), C.peg(2, 0)).why,
      over: C.put(made, 'wire', C.peg(0, 0), C.peg(1, 0)).why,                        // wire over wire: nothing
      bulb: C.put(made, 'bulb', C.peg(0, 0), C.peg(1, 0)).ok && made.parts.length === 1 && made.parts[0].kind === 'bulb',       // a part takes a wire's place
      wireOverBulb: C.put(made, 'wire', C.peg(1, 0), C.peg(0, 0)).why,                // a wire never pushes a part out
      fixed: (() => { made.parts[0].fixed = true; return [C.put(made, 'cell', C.peg(0, 0), C.peg(1, 0)).why, C.rub(made, C.peg(0, 0), C.peg(1, 0))]; })(),
      rubbed: (() => { made.parts[0].fixed = false; return !!C.rub(made, C.peg(1, 0), C.peg(0, 0)) && made.parts.length === 0; })(),
      turned: (() => { const p = { a: 3, b: 4, kind: 'cell', v: 1.5, i: 0.2 }; C.turn(p); return [p.a, p.b, p.v, p.i]; })(),
      values: [C.stepValue({ kind: 'res', value: 100 }, 1), C.stepValue({ kind: 'res', value: 100 }, -1), C.stepValue({ kind: 'res', value: 10 }, -1), C.stepValue({ kind: 'cap' }, 1), C.stepValue({ kind: 'bulb' }, 1), C.stepValue({ kind: 'led' }, 1)],
    };
    const bench = C.copyOf(C.solved(C.MISSIONS[25]));
    // ---- boards of any size: a peg keeps its number, and a board says how big it is ----
    const sand = C.blank(C.SAND.cols, C.SAND.rows), small = C.blank();
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const again = thing => JSON.parse(JSON.stringify(thing));
    const old = { parts: [{ a: 0, b: 8, kind: 'cell', value: 3 }, { a: 0, b: 1, kind: 'wire' }, { a: 38, b: 39, kind: 'switch', on: true }, { a: 31, b: 39, kind: 'bulb' }] };     // kept when a peg's number was row * 8 + column
    const turned = C.fromOld(again(old));
    const far = C.blank(C.SAND.cols, C.SAND.rows);
    [['cell', 31, 19, 31, 18, { value: 9 }], ['count', 30, 19, 31, 19, { n: 12 }], ['clock', 8, 0, 9, 0, { value: 2, on: true }], ['coil', 0, 19, 0, 18, { value: 'C' }], ['contact', 20, 10, 21, 10, { value: 'C', on: true }], ['switch', 9, 0, 10, 0, { on: true }]]
      .forEach(([kind, c1, r1, c2, r2, more]) => { if (!C.put(far, kind, C.peg(c1, r1), C.peg(c2, r2), more).ok) bad('cannot be put on the big board', kind); });
    const farKept = C.plain(again(C.copyOf(far)));
    const wiresOn = (cols, rows, count) => {            // so many pieces of wire, each in a gap of its own
      const parts = [];
      for (let r = 0; r < rows && parts.length < count; r++) for (let c = 0; c + 1 < cols && parts.length < count; c++) parts.push({ a: C.peg(c, r), b: C.peg(c + 1, r), kind: 'wire' });
      for (let c = 0; c < cols && parts.length < count; c++) for (let r = 0; r + 1 < rows && parts.length < count; r++) parts.push({ a: C.peg(c, r), b: C.peg(c, r + 1), kind: 'wire' });
      return { cols, rows, parts };
    };
    const sizes = {
      stride: C.STRIDE, sand: [C.SAND.cols, C.SAND.rows],
      pegs: [C.peg(0, 0), C.peg(7, 0), C.peg(0, 1), C.peg(7, 4), C.peg(31, 19), C.colOf(C.peg(31, 19)), C.rowOf(C.peg(31, 19))],
      inside: [C.inside(small, C.peg(7, 4)), C.inside(small, C.peg(8, 0)), C.inside(small, C.peg(0, 5)), C.inside(sand, C.peg(31, 19)), C.inside(sand, C.peg(32, 0)), C.inside(sand, C.peg(0, 20)), C.inside(sand, -1), C.inside(sand, 1.5)],
      near: [C.near(C.peg(3, 2), C.peg(3, 3)), C.near(C.peg(3, 2), C.peg(4, 2)), C.near(C.peg(3, 2), C.peg(4, 3)), C.near(C.peg(63, 0), C.peg(0, 1)), C.near(C.peg(3, 2), C.peg(3, 2))],
      blank: [small.cols === undefined && small.rows === undefined, [sand.cols, sand.rows], [C.blank(2, 2).cols, C.blank(64, 40).rows]],
      // a part goes only where the board is: the small board ends at the eighth column and the fifth row, the big one does not
      put: [C.put(small, 'wire', C.peg(7, 0), C.peg(8, 0)).why, C.put(small, 'wire', C.peg(0, 4), C.peg(0, 5)).why, C.put(sand, 'wire', C.peg(7, 0), C.peg(8, 0)).ok, C.put(sand, 'bulb', C.peg(31, 18), C.peg(31, 19)).ok,
        C.put(sand, 'wire', C.peg(31, 19), C.peg(32, 19)).why, C.put(sand, 'wire', C.peg(31, 19), C.peg(31, 20)).why, C.put(sand, 'wire', C.peg(31, 0), C.peg(0, 1)).why],
      copy: (() => { const c = C.copyOf(sand); return [c.cols, c.rows, c.v, c.parts.length, C.copyOf(small).cols === undefined, C.copyOf(small).v, C.sign(sand) === C.sign(c), C.sign(C.blank()) === C.sign(C.blank(9, 5))]; })(),
      old: {
        pegs: turned.parts.map(p => [p.a, p.b]), v: turned.v, kept: turned.parts.map(p => [p.kind, p.value === undefined ? null : p.value, !!p.on]),      // every part where it was, and as it was
        once: same(C.fromOld(turned), turned) && same(C.fromOld(again(turned)), turned),                                                              // and not turned a second time
        plain: [(C.plain(turned) || { parts: [] }).parts.length, C.plain(old) === null],                                                                // a board again; left as it was kept, it is none
        now: (() => { const today = C.copyOf(C.solved(C.MISSIONS[0])); return today.v === 2 && same(C.fromOld(again(today)), today); })(),              // a board made now is left alone
        not: [C.fromOld(null), C.fromOld({ parts: 'x' }).parts],
      },
      plain: {
        far: farKept && [farKept.cols, farKept.rows, farKept.parts.length, farKept.parts.filter(p => p.n !== undefined).map(p => [p.kind, p.n]), same(C.copyOf(farKept), C.copyOf(far))],
        // which way a clock or a relay stood is not kept; how a switch stood is
        on: C.copyOf(far).parts.filter(p => p.on !== undefined).map(p => p.kind),
        most: [C.plain(wiresOn(32, 20, 9999)).parts.length, C.plain(wiresOn(64, 40, 1500)).parts.length, C.plain(wiresOn(64, 40, 1501)), C.plain({ cols: 32, rows: 20, parts: Array.from({ length: 1281 }, () => ({ a: 0, b: 1, kind: 'wire' })) })],
        sizes: [{ cols: 2, rows: 2 }, { cols: 64, rows: 40 }, { cols: 1, rows: 5 }, { cols: 65, rows: 5 }, { cols: 8, rows: 1 }, { cols: 8, rows: 41 }, { cols: 8.5, rows: 5 }, { cols: '8', rows: 5 }, { cols: 12 }, { rows: 9 }]
          .map(size => { const got = C.plain(Object.assign({ parts: [] }, size)); return got && [got.cols, got.rows]; }),
        outside: [{ cols: 10, rows: 5, parts: [{ a: C.peg(9, 0), b: C.peg(10, 0), kind: 'wire' }] }, { parts: [{ a: C.peg(7, 0), b: C.peg(8, 0), kind: 'wire' }] }, { cols: 9, rows: 5, parts: [{ a: C.peg(7, 0), b: C.peg(8, 0), kind: 'wire' }] }]
          .map(sent => C.plain(sent) === null),
        counts: [0, 9999, -1, 1.5, 10000, '3'].map(n => C.plain({ parts: [{ a: 0, b: 1, kind: 'count', n }] }) === null),
        runs: Object.keys(C.plain({ parts: [{ a: 0, b: 1, kind: 'clock', value: 1, on: true }] }).parts[0]).sort().join(),
      },
    };

    // ---- places: pegs joined by wire are one place for the sums, and the amps in each piece of wire are worked out afterwards ----
    const outBy = b => {                                 // the most any peg is out by: what flows into it, less what flows out of it
      const net = new Map();
      b.parts.forEach(p => { net.set(p.a, (net.get(p.a) || 0) - p.i); net.set(p.b, (net.get(p.b) || 0) + p.i); });
      return Math.max(0, ...[...net.values()].map(Math.abs));
    };
    const big = list => { const b = C.build(list, false, C.SAND.cols, C.SAND.rows); C.settle(b, 0.2); return b; };
    const through = (b, c1, r1, c2, r2) => Math.abs(C.at(b, C.peg(c1, r1), C.peg(c2, r2)).i);
    const spread = b => { const amps = C.of(b, 'wire').map(w => Math.abs(w.i)); return [Math.min(...amps), Math.max(...amps)]; };      // the least and the most any piece of wire carries
    // one bulb at the far end of the big board, nearly a hundred pieces of wire away
    const longRun = big([['cell', 0, 19, 0, 18], ['run', [[0, 18], [0, 0], [31, 0], [31, 9]]], ['bulb', 31, 9, 31, 10], ['run', [[31, 10], [31, 19], [0, 19]]]]);
    const turnedWire = (() => { const wire = C.at(longRun, C.peg(5, 0), C.peg(6, 0)); C.turn(wire); C.step(longRun); const got = wire.i; C.turn(wire); C.step(longRun); return got; })();
    // two rails, and three bulbs hanging between them, each on wires of its own
    const tree = big([['cell', 0, 4, 0, 3], ['run', [[0, 3], [0, 1], [12, 1]]], ['run', [[0, 4], [12, 4]]]].concat(...[3, 6, 9].map(c => [['wire', c, 1, c, 2], ['bulb', c, 2, c, 3], ['wire', c, 3, c, 4]])));
    // the way to the bulb goes through a ring of four pieces of wire
    const ring = big([['cell', 0, 3, 0, 2], ['run', [[0, 2], [0, 1], [2, 1]]], ['run', [[2, 1], [3, 1], [3, 2], [2, 2], [2, 1]]], ['run', [[3, 2], [5, 2]]], ['bulb', 5, 2, 5, 3], ['run', [[5, 3], [0, 3]]]]);
    // a ring of wire that only hangs from the loop by one peg
    const lasso = big([['cell', 0, 3, 0, 2], ['run', [[0, 2], [0, 1], [2, 1]]], ['bulb', 2, 1, 3, 1], ['run', [[3, 1], [5, 1], [5, 3], [0, 3]]], ['run', [[5, 3], [5, 4], [6, 4], [6, 3], [5, 3]]]]);
    // two bulbs in a row, and a way of wire round the second
    const bridged = big([['cell', 0, 3, 0, 2], ['run', [[0, 2], [0, 1], [1, 1]]], ['bulb', 1, 1, 2, 1, { tag: 'first' }], ['bulb', 2, 1, 3, 1, { tag: 'second' }], ['run', [[2, 1], [2, 0], [3, 0], [3, 1]]], ['run', [[3, 1], [4, 1], [4, 3], [0, 3]]]]);
    const ringAmps = [[2, 1, 3, 1], [3, 1, 3, 2], [3, 2, 2, 2], [2, 2, 2, 1]].map(g => through(ring, ...g)).sort((x, y) => x - y);
    const places = {
      // every piece was laid the way the amps go, so every one of them counts them forwards; one laid the other way round counts them backwards
      long: [C.of(longRun, 'wire').length, C.out(longRun), spread(longRun), Math.abs(C.of(longRun, 'bulb')[0].i), Math.min(...C.of(longRun, 'wire').map(w => w.i)), turnedWire],
      tree: { out: C.out(tree), bulbs: C.of(tree, 'bulb').map(b => Math.abs(b.i)), down: [3, 6, 9].map(c => through(tree, c, 1, c, 2)), back: [3, 6, 9].map(c => through(tree, c, 3, c, 4)),
        rail: [[1, 2], [4, 5], [7, 8], [10, 11]].map(([c1, c2]) => through(tree, c1, 1, c2, 1)) },
      ring: [C.out(ring), ringAmps],
      lasso: [C.out(lasso), [[5, 3, 5, 4], [5, 4, 6, 4], [6, 4, 6, 3], [6, 3, 5, 3]].map(g => through(lasso, ...g))],
      bridged: [Math.abs(C.tagged(bridged, 'first').i), C.tagged(bridged, 'second').v, C.tagged(bridged, 'second').i, C.bright(C.tagged(bridged, 'first')), C.lit(C.tagged(bridged, 'second')), through(bridged, 2, 0, 3, 0)],
      short: [C.of(shorted, 'cell')[0].i, spread(shorted), C.of(shorted, 'wire').length],
      row: [C.out(two)].concat(C.of(two, 'bulb').map(b => Math.abs(b.i)), spread(two)),
      side: [C.out(side), taken],
      outBy: [one, two, side, aiding, shorted, longRun, tree, ring, lasso, bridged].map(outBy),
      volts: [longRun, tree, ring].map(b => Math.max(...C.of(b, 'wire').map(w => Math.abs(w.v)))),
    };

    // ---- a clock: closed for so many seconds, open for as many, and so on ----
    const blink = (value, more) => C.build([['cell', 0, 3, 0, 2], ['wire', 0, 2, 0, 1], ['clock', 0, 1, 1, 1, value ? { value } : undefined], ['bulb', 1, 1, 2, 1], ['run', [[2, 1], [3, 1], [3, 3], [1, 3]]]].concat(more || [['wire', 1, 3, 0, 3]]));
    const clock = { values: C.KINDS.clock.values, usual: C.valueOf({ kind: 'clock' }), seen: {}, changes: {} };
    C.KINDS.clock.values.forEach(value => {
      const b = blink(value), ticker = C.of(b, 'clock')[0], bulb = C.of(b, 'bulb')[0];
      // looked at half way through its first half, just before and just after each change, and half way through its fourth half
      clock.seen[value] = [0.5, 0.9, 1.1, 1.9, 2.1, 3.5].map(at => { while ((b.t || 0) < at * value - 1e-9) C.step(b, C.DT); return (ticker.on ? 'closed' : 'open') + (C.lit(bulb) ? ' lit' : ' dark'); });
      const c = blink(value), other = C.of(c, 'clock')[0];
      let changes = 0, was = null;
      for (let n = 0; n < 8 * 240; n++) { C.step(c, C.DT); if (was !== null && other.on !== was) changes += 1; was = other.on; }
      clock.changes[value] = changes;                   // in eight seconds
    });
    // why nothing flows where a part runs by itself: at 0.2 s a clock of half a second is closed, at 0.7 s it is open
    const halves = b => { const said = []; C.settle(b, 0.2, C.DT); said.push(C.why(b)); C.settle(b, 0.5, C.DT); said.push(C.why(b)); return said; };
    clock.why = {
      alone: halves(blink()),
      gap: halves(blink(0.5, [])),                                                               // a clock, and a gap in the loop besides
      switch: halves(blink(0.5, [['switch', 1, 3, 0, 3]])),                                      // a clock, and an open switch besides
      says: [C.SAYS.waits, C.SAYS.unsure],
    };

    // ---- relays: a coil, and the contacts and openers that go by its letter ----
    const relays = C.build([
      ['cell', 0, 3, 0, 2], ['wire', 0, 2, 0, 1], ['button', 0, 1, 1, 1, { tag: 'P' }], ['coil', 1, 1, 1, 2], ['wire', 1, 2, 1, 3], ['wire', 1, 3, 0, 3],                              // a push button and the coil of relay A
      ['cell', 2, 3, 2, 2], ['wire', 2, 2, 2, 1], ['contact', 2, 1, 3, 1], ['bulb', 3, 1, 3, 2, { tag: 'made' }], ['wire', 3, 2, 3, 3], ['wire', 3, 3, 2, 3],                            // a bulb behind a contact of A
      ['cell', 4, 3, 4, 2], ['wire', 4, 2, 4, 1], ['opener', 4, 1, 5, 1], ['bulb', 5, 1, 5, 2, { tag: 'broken' }], ['wire', 5, 2, 5, 3], ['wire', 5, 3, 4, 3],                           // a bulb behind an opener of A
      ['cell', 6, 3, 6, 2], ['wire', 6, 2, 6, 1], ['contact', 6, 1, 7, 1, { value: 'B' }], ['bulb', 7, 1, 7, 2, { tag: 'other' }], ['wire', 7, 2, 7, 3], ['wire', 7, 3, 6, 3]]);       // and one behind a contact of B
    const litOf = (b, tag) => C.lit(C.tagged(b, tag));
    let otherEver = false;
    const watch = steps => { const seen = []; for (let n = 0; n < steps; n++) { C.step(relays, C.DT); otherEver = otherEver || litOf(relays, 'other'); seen.push((litOf(relays, 'made') ? 'M' : '-') + (litOf(relays, 'broken') ? 'B' : '-')); } return seen; };
    const relay = { letters: C.RELAYS, pulls: C.PULLS, time: C.PULL_TIME, step: C.DT };
    relay.before = relays.pulled === undefined;
    relay.rest = watch(48).slice(-1)[0];
    relay.restWhy = C.why(relays);
    C.tagged(relays, 'P').on = true;
    relay.pressed = watch(24);                          // step by step: which of the two bulbs is lit
    relay.coil = round(Math.abs(C.of(relays, 'coil')[0].i), 4);
    relay.pulled = Object.assign({}, relays.pulled);
    const afresh = C.copyOf(relays);                    // built again while the button is held: nothing is pulled yet
    relay.afresh = [afresh.pulled === undefined, afresh.held === undefined];
    C.step(afresh, C.DT);
    relay.afresh.push(afresh.pulled.A, litOf(afresh, 'made'), litOf(afresh, 'broken'));
    C.tagged(relays, 'P').on = false;
    relay.letGo = watch(24);
    relay.other = otherEver;
    // a contact that is open: nothing is wrong with the board, it waits
    relay.waits = (() => { const b = C.build([['cell', 0, 3, 0, 2], ['wire', 0, 2, 0, 1], ['button', 0, 1, 1, 1], ['coil', 1, 1, 1, 2], ['wire', 1, 2, 1, 3], ['wire', 1, 3, 0, 3],
      ['cell', 2, 3, 2, 2], ['wire', 2, 2, 2, 1], ['contact', 2, 1, 3, 1], ['bulb', 3, 1, 3, 2], ['wire', 3, 2, 3, 3], ['wire', 3, 3, 2, 3]]); C.settle(b, 0.2, C.DT); return C.why(b); })();
    // how much it takes: 1.5 volts through a coil and 100 ohms are not 20 mA, 3 volts are; and the coil may be either way round
    const pullsWith = (volts, ohms, way) => {
      const b = C.build([['cell', 0, 3, 0, 2, { value: volts }], ['wire', 0, 2, 0, 1], ohms ? ['res', 0, 1, 1, 1, { value: ohms }] : ['wire', 0, 1, 1, 1], way ? ['coil', 1, 1, 1, 2] : ['coil', 1, 2, 1, 1], ['wire', 1, 2, 1, 3], ['wire', 1, 3, 0, 3]]);
      C.settle(b, 0.3, C.DT);
      return [round(C.of(b, 'coil')[0].i, 4), b.pulled.A];
    };
    relay.enough = [pullsWith(1.5, 100, true), pullsWith(3, 100, true), pullsWith(1.5, 0, false)];
    // a relay that holds itself in: its own contact goes round the push button; an opener of relay B breaks the loop
    const latch = C.build([
      ['cell', 0, 3, 0, 2], ['wire', 0, 2, 0, 1], ['wire', 0, 1, 1, 1], ['button', 1, 1, 2, 1, { tag: 'P1' }], ['wire', 1, 1, 1, 0], ['contact', 1, 0, 2, 0], ['wire', 2, 0, 2, 1],
      ['coil', 2, 1, 3, 1], ['opener', 3, 1, 4, 1, { value: 'B' }], ['run', [[4, 1], [4, 3], [0, 3]]],
      ['cell', 6, 3, 6, 2], ['wire', 6, 2, 6, 1], ['button', 6, 1, 7, 1, { tag: 'P2' }], ['coil', 7, 1, 7, 2, { value: 'B' }], ['wire', 7, 2, 7, 3], ['wire', 7, 3, 6, 3]]);
    const held = () => (latch.pulled.A ? 'A' : '-') + (latch.pulled.B ? 'B' : '-');
    relay.latch = [];
    [[null, null, 0.2], ['P1', true, 0.1], ['P1', false, 1], ['P2', true, 0.15], ['P2', false, 0.5]].forEach(([tag, on, seconds]) => { if (tag) C.tagged(latch, tag).on = on; C.settle(latch, seconds, C.DT); relay.latch.push(held()); });
    // a relay fed through its own opener switches itself off, and on again, and off: it buzzes. A capacitor across the coil slows it.
    const buzz = (more, dt) => {
      const b = C.build([['cell', 0, 3, 0, 2], ['wire', 0, 2, 0, 1], ['opener', 0, 1, 1, 1], ['coil', 1, 1, 2, 1], ['run', [[2, 1], [3, 1], [3, 3], [0, 3]]]].concat(more || []));
      let pulls = 0, was = false;
      for (let n = Math.round(2 / dt); n > 0; n--) { C.step(b, dt); if (b.pulled.A && !was) pulls += 1; was = b.pulled.A; }
      return pulls;                                     // the times it pulls in, in two seconds
    };
    relay.buzz = [buzz(null, C.DT), buzz(null, 1 / 120), buzz(null, 1 / 60), buzz([['wire', 1, 1, 1, 2], ['cap', 1, 2, 2, 2], ['wire', 2, 2, 2, 1]], C.DT)];
    // two coils of one letter: either of them pulls the relay
    relay.either = (() => {
      const b = C.build([['cell', 0, 3, 0, 2], ['wire', 0, 2, 0, 1], ['button', 0, 1, 1, 1, { tag: 'P1' }], ['coil', 1, 1, 1, 2], ['wire', 1, 2, 1, 3], ['wire', 1, 3, 0, 3],
        ['cell', 2, 3, 2, 2], ['wire', 2, 2, 2, 1], ['button', 2, 1, 3, 1, { tag: 'P2' }], ['coil', 3, 1, 3, 2], ['wire', 3, 2, 3, 3], ['wire', 3, 3, 2, 3]]);
      return [[false, false], [true, false], [false, false], [false, true], [true, true]].map(([p1, p2]) => { C.tagged(b, 'P1').on = p1; C.tagged(b, 'P2').on = p2; C.settle(b, 0.2, C.DT); return b.pulled.A; });
    })();

    // ---- a counter: one more each time current begins to flow through it ----
    const counting = C.build([['cell', 0, 3, 0, 2], ['wire', 0, 2, 0, 1], ['button', 0, 1, 1, 1, { tag: 'P' }], ['count', 1, 1, 2, 1], ['run', [[2, 1], [3, 1], [3, 3], [0, 3]]]]);
    const meter = C.of(counting, 'count')[0];
    const press = seconds => { C.tagged(counting, 'P').on = true; C.settle(counting, seconds, C.DT); C.tagged(counting, 'P').on = false; C.settle(counting, 0.1, C.DT); return meter.n || 0; };
    C.settle(counting, 0.2, C.DT);
    const counter = { untouched: meter.n || 0 };
    counter.presses = [press(0.1), press(0.1), press(0.1)];
    counter.held = press(1.5);                          // held down for a second and a half: still one
    counter.amps = (() => { C.tagged(counting, 'P').on = true; C.settle(counting, 0.05, C.DT); const got = round(Math.abs(meter.i), 4); C.tagged(counting, 'P').on = false; C.settle(counting, 0.1, C.DT); return got; })();
    counter.turned = (() => { C.turn(meter); const got = press(0.1); C.turn(meter); return got; })();       // the other way round it counts as well
    counter.words = C.valueWords(meter);
    counter.kept = [C.of(C.copyOf(counting), 'count')[0].n, C.of(C.plain(again(C.copyOf(counting))), 'count')[0].n];
    counter.zero = [C.zero(meter).n, press(0.1)];
    // too little to count: 1.5 volts through a counter and 1000 ohms more are not 5 mA
    counter.little = (() => { const b = C.build([['cell', 0, 3, 0, 2], ['wire', 0, 2, 0, 1], ['res', 0, 1, 1, 1, { value: 1000 }], ['count', 1, 1, 2, 1], ['run', [[2, 1], [3, 1], [3, 3], [0, 3]]]]); C.settle(b, 0.3, C.DT); return [round(C.of(b, 'count')[0].i, 5), C.of(b, 'count')[0].n || 0]; })();
    // behind a clock of a quarter of a second it counts the clock: four times in two seconds
    counter.clock = (() => { const b = C.build([['cell', 0, 3, 0, 2], ['wire', 0, 2, 0, 1], ['clock', 0, 1, 1, 1, { value: 0.25 }], ['count', 1, 1, 2, 1], ['run', [[2, 1], [3, 1], [3, 3], [0, 3]]]]); C.settle(b, 2, C.DT); return C.of(b, 'count')[0].n; })();
    counter.most = (() => { const b = C.build([['cell', 0, 3, 0, 2], ['wire', 0, 2, 0, 1], ['clock', 0, 1, 1, 1, { value: 0.25 }], ['count', 1, 1, 2, 1, { n: 9999 }], ['run', [[2, 1], [3, 1], [3, 3], [0, 3]]]]); C.settle(b, 1, C.DT); return C.of(b, 'count')[0].n; })();

    // ---- what the new parts can be set to, and how that reads ----
    const kinds2 = {
      values: Object.fromEntries(['bulb', 'buzzer', 'clock', 'coil', 'contact', 'opener'].map(kind => [kind, [C.KINDS[kind].values, C.valueOf({ kind })]])),
      names: ['clock', 'coil', 'contact', 'opener', 'count'].map(kind => C.KINDS[kind].name),
      steps: [C.stepValue({ kind: 'bulb' }, 1), C.stepValue({ kind: 'bulb' }, -1), C.stepValue({ kind: 'buzzer' }, 1), C.stepValue({ kind: 'buzzer', value: 523 }, 1), C.stepValue({ kind: 'clock' }, -1), C.stepValue({ kind: 'coil' }, 1),
        C.stepValue({ kind: 'opener', value: 'D' }, 1), C.stepValue({ kind: 'count' }, 1)],
      words: [C.valueWords({ kind: 'clock' }), C.valueWords({ kind: 'clock', value: 0.25 }), C.valueWords({ kind: 'clock', value: 2 }), C.valueWords({ kind: 'coil' }), C.valueWords({ kind: 'contact', value: 'C' }), C.valueWords({ kind: 'opener', value: 'D' }),
        C.valueWords({ kind: 'buzzer' }), C.valueWords({ kind: 'buzzer', value: 262 }), C.valueWords({ kind: 'bulb' }), C.valueWords({ kind: 'bulb', value: 'green' }), C.valueWords({ kind: 'count' }), C.valueWords({ kind: 'count', n: 41 })],
      ohms: ['coil', 'count', 'buzzer'].map(kind => C.ohmsOf({ kind })),
      // a bulb's colour is only how it looks, a buzzer's note only how it sounds: the amps are the same
      looks: [C.out(run([['cell', 0, 3, 0, 2]].concat(loop(['bulb', { value: 'green' }])))) === C.out(one), C.out(run([['cell', 0, 3, 0, 2]].concat(loop(['buzzer', { value: 262 }])))) === C.out(run([['cell', 0, 3, 0, 2]].concat(loop(['buzzer']))))],
    };

    // ---- how long one step takes: a sandbox full of loops, a board of nothing but wire, a sandbox with a resistor in every gap ----
    const loops = () => {                               // twenty loops: a battery, two rails (the lower one double, so there are rings of wire) and seven rungs: bulbs, switches, LEDs behind resistors, a capacitor
      const b = C.blank(C.SAND.cols, C.SAND.rows), lay = (kind, c1, r1, c2, r2, more) => { if (!C.put(b, kind, C.peg(c1, r1), C.peg(c2, r2), more).ok) bad('the board for the stopwatch cannot be built', [kind, c1, r1]); };
      const rungs = [['switch', 'bulb'], ['res', 'led'], ['cap', 'res'], ['bulb', 'wire'], ['switch', 'bulb'], ['res', 'led'], ['bulb', 'wire']];
      for (let c = 0; c < 32; c += 8) for (let r = 0; r < 20; r += 4) {
        lay('wire', c, r, c, r + 1); lay('cell', c, r + 2, c, r + 1, { value: 3 }); lay('wire', c, r + 2, c, r + 3);
        for (let k = 0; k < 7; k++) [0, 2, 3].forEach(row => lay('wire', c + k, r + row, c + k + 1, r + row));
        rungs.forEach((rung, k) => {
          lay(rung[0], c + k + 1, r, c + k + 1, r + 1, rung[0] === 'switch' ? { on: true } : (rung[0] === 'cap' ? { value: 0.1 } : undefined));
          lay(rung[1], c + k + 1, r + 1, c + k + 1, r + 2); lay('wire', c + k + 1, r + 2, c + k + 1, r + 3);
        });
        if (c + 8 < 32) [0, 3].forEach(row => lay('wire', c + 7, r + row, c + 8, r + row));       // the loops of one row share their rails
        if (r + 4 < 20) lay('wire', c, r + 3, c, r + 4);                                          // and each row hangs from the one above
      }
      return b;
    };
    const brim = () => {                                // every gap of the sandbox a resistor, and one battery: the most there is to work out
      const b = C.blank(C.SAND.cols, C.SAND.rows);
      for (let r = 0; r < 20; r++) for (let c = 0; c < 32; c++) {
        if (c + 1 < 32) b.parts.push({ a: C.peg(c, r), b: C.peg(c + 1, r), kind: 'res' });
        if (r + 1 < 20) b.parts.push(c === 0 && r === 0 ? { a: C.peg(0, 1), b: C.peg(0, 0), kind: 'cell', value: 9 } : { a: C.peg(c, r), b: C.peg(c, r + 1), kind: 'res' });
      }
      return b;
    };
    const stopwatch = (b, warm, rounds, steps) => {     // the best of some rounds, in thousandths of a second for one step
      for (let n = 0; n < warm; n++) C.step(b, C.DT);
      let best = Infinity;
      for (let r = 0; r < rounds; r++) {
        const began = process.hrtime.bigint();
        for (let n = 0; n < steps; n++) C.step(b, C.DT);
        best = Math.min(best, Number(process.hrtime.bigint() - began) / 1e6 / steps);
      }
      return { parts: b.parts.length, notWire: b.parts.filter(p => p.kind !== 'wire').length, ms: round(best, 4) };
    };
    const speed = { loops: stopwatch(loops(), 100, 5, 100), wires: stopwatch(Object.assign(C.blank(64, 40), { parts: wiresOn(64, 40, 3000).parts }), 100, 5, 100), brim: stopwatch(brim(), 10, 3, 20) };
    speed.works = (() => { const b = loops(); C.settle(b, 0.5); return [b.parts.filter(C.lit).length, b.parts.filter(p => p.blown).length, C.short(b), outBy(b) < 1e-5, C.why(b)]; })();
    // nothing flows on a board too big to be tried out with every battery and LED turned round: nothing is said, rather than a guess
    speed.unsure = (() => {                             // (the wire from each battery up to its rail taken out)
      const b = loops();
      b.parts = b.parts.filter(p => !(p.kind === 'wire' && p.a % 8 === 0 && p.b === p.a + C.STRIDE && C.rowOf(p.a) % 4 === 0));
      C.settle(b, 0.2);
      return [C.why(b), b.parts.length, C.flowing(b)];
    })();
    out.circuit = {
      order: C.MISSIONS.map(m => m.id), parts: C.PARTS, tasks, size: [C.COLS, C.ROWS], kinds: Object.keys(C.KINDS),
      asked: Object.fromEntries([3, 4, 5, 6, 7, 8, 9, 10, 14].map(L => [L, C.asked(L)])),
      scores: [C.score({}, 5), C.score({ glow: 1, loop: 1, gap: 1, switch: 1 }, 5), C.score({ glow: 1, loop: 1, gap: 1, switch: 1 }, 10), C.score(Object.fromEntries(C.MISSIONS.map(m => [m.id, 1])), 14), C.score({ flash: 1 }, 5)],
      facts: {
        one: [round(C.out(one)), round(C.glow(C.of(one, 'bulb')[0]), 2), C.bright(C.of(one, 'bulb')[0])],
        two: [round(C.out(two)), C.of(two, 'bulb').map(b => round(C.glow(b), 2)), C.of(two, 'bulb').some(C.bright), C.of(two, 'bulb').every(C.lit)],
        side: [round(C.out(side)), C.of(side, 'bulb').every(C.bright), round(taken)],
        aiding: [round(C.out(aiding)), C.of(aiding, 'bulb').every(C.bright)],
        against: [round(C.out(against), 6), C.of(against, 'bulb').some(C.lit)],
        three: [three.pops, C.of(three, 'bulb')[0].blown === true, round(C.out(three), 6)],
        short: [C.short(shorted), C.out(shorted) > 20, C.short(one)],
        ohm: round(C.out(ohm), 5),
        shared: C.of(shared, 'res').map(r => round(Math.abs(r.v), 2)),
        led: { forward: [round(ledOf(forward).i, 4), round(ledOf(forward).v, 2), C.lit(ledOf(forward)), forward.pops], backward: [round(ledOf(backward).i, 6), C.lit(ledOf(backward))],
          weak: [round(ledOf(weak).i, 6), C.why(weak)], bare: [bare.pops, ledOf(bare).blown === true, C.why(bare)] },
        diode: [round(C.out(diode(true)), 2), C.of(diode(true), 'bulb').some(C.lit), round(C.out(diode(false)), 6), C.of(diode(false), 'bulb').some(C.lit)],
        tank: [round(filled, 2), round(emptied / filled, 3)],
      },
      why: {
        gap: says([['cell', 0, 3, 0, 2], ['bulb', 2, 1, 3, 1]]),
        nocell: says([['bulb', 2, 1, 3, 1], ['run', [[3, 1], [4, 1]]]]),
        noload: says([['cell', 0, 3, 0, 2]]),
        switch: says([['cell', 0, 3, 0, 2]].concat(loop(['bulb'], ['switch']))),
        button: says([['cell', 0, 3, 0, 2]].concat(loop(['buzzer'], ['button']))),
        flows: says([['cell', 0, 3, 0, 2]].concat(loop(['bulb'], ['switch', { on: true }]))),
        against: C.why(against), short: C.why(shorted), popped: C.why(three), ledback: C.why(backward), morepush: C.why(weak), ledpopped: C.why(bare),
        diodeback: C.why(diode(false)),
      },
      says: Object.entries(C.SAYS).map(([code, words]) => [code, words.length, !words || /[.!?]$/.test(words)]),
      words: [C.volts(1.5), C.volts(0.7499), C.volts(0.001), C.amps(0.2967), C.amps(0.0257), C.amps(0.0054), C.amps(0.00001), C.amps(26.3), C.ohms(5), C.ohms(200), C.ohms(2000), C.ohms(10000), C.farads(0.0047), C.farads(0.47), C.farads(1),
        C.valueWords({ kind: 'cell', value: 3 }), C.valueWords({ kind: 'res' }), C.valueWords({ kind: 'cap' }), C.valueWords({ kind: 'led' })],
      rules,
      plain: {
        kept: (C.plain(bench) || { parts: [] }).parts.length === bench.parts.length,
        again: JSON.stringify(C.plain(JSON.parse(JSON.stringify(bench)))) === JSON.stringify(C.plain(bench)),
        notOne: [null, {}, { parts: 'x' }, { parts: [{ a: 0, b: 2, kind: 'wire' }] }, { parts: [{ a: 0, b: 1, kind: 'magnet' }] }, { parts: [{ a: 0, b: 1, kind: 'wire' }, { a: 1, b: 0, kind: 'bulb' }] },
          { parts: [{ a: 0, b: 1, kind: 'res', value: 123 }] }, { parts: [{ a: 0, b: 1, kind: 'bulb', value: 5 }] }, { parts: [{ a: -1, b: 0, kind: 'wire' }] }, { parts: [{ a: 39, b: 40, kind: 'wire' }] },
          { parts: Array.from({ length: 81 }, () => ({ a: 0, b: 1, kind: 'wire' })) }].map(sent => C.plain(sent) === null),
        strips: (() => { const got = C.plain({ parts: [{ a: 0, b: 1, kind: 'switch', on: 1, fixed: true, tag: 'S', extra: 'x', i: 4 }] }); return got && Object.keys(got.parts[0]).sort().join(); })(),
      },
      page: {
        pegs: [UI.pegAt(40, 36, 26), UI.pegAt(124, 36, 26), UI.pegAt(80, 36, 26), UI.pegAt(600, 356, 26), UI.pegAt(700, 36, 26)],
        gaps: [UI.gapAt(80, 40), UI.gapAt(42, 76), UI.gapAt(320, 150)].map(g => g && [g.a, g.b, Math.round(g.far)]),
        tapped: [UI.tapped('cell', { a: 0, b: C.peg(0, 1) }), UI.tapped('cell', { a: 0, b: 1 }), UI.tapped('led', { a: 0, b: C.peg(0, 1) }), UI.tapped('bulb', { a: 0, b: 1 })],
        // the sandbox's big board: a peg and a gap far out on it, which a task's board does not have
        big: [UI.pegAt(1320, 836, 26, C.SAND.cols, C.SAND.rows), UI.pegAt(1320, 836, 26), UI.pegAt(40 + 31 * 80, 36 + 19 * 80, 26, 32, 20), UI.pegAt(40 + 32 * 80, 36, 26, 32, 20),
          (g => g && [g.a, g.b, Math.round(g.far)])(UI.gapAt(1360, 836, 32, 20)), UI.gapAt(1360, 836)],
        numbers: [UI.numbersOf({ kind: 'cell', i: 0.2967 }), UI.numbersOf({ kind: 'res', value: 200, v: 2, i: 0.01 }), UI.numbersOf({ kind: 'bulb', blown: true }), UI.numbersOf({ kind: 'wire', i: 1 }), UI.numbersOf({ kind: 'cap', vc: -2.5 })],
        describe: [UI.describe({ kind: 'bulb', i: 0.2967, v: 1.48 }, true), UI.describe({ kind: 'bulb', i: 0.2967, v: 1.48 }, false), UI.describe({ kind: 'switch', on: true }, true), UI.describe({ kind: 'led', blown: true }, true), UI.describe({ kind: 'cell', value: 3, i: 0.03 }, true)],
      },
    };
    // ... and what came with boards of any size, the sums done place by place, and the parts that run by themselves
    Object.assign(out.circuit, { sizes, places, clock, relay, counter, kinds2, speed });
  }
  // ---- the board games: tic-tac-toe, four in a row, dots and boxes played against themselves ----
  {
    const R = globalThis.BoardRules, BG = globalThis.BoardGames, T = R.TicTacToe, F = R.FourInARow, D = R.DotsAndBoxes;
    const dice = seed => { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
    let slowest = 0;
    const game = (G, levels, random, options) => {            // a whole game: who won (null a draw), and every move was one of the moves there were
      let p = G.start(options);
      for (let n = 0; n < 400; n++) {
        const done = G.over(p);
        if (done) return done.winner;
        const began = Date.now(), move = G.think(p, levels[p.turn], random);
        slowest = Math.max(slowest, Date.now() - began);
        if (!G.moves(p).some(m => R.same(m, move))) { bad('the tablet made a move there is not', [levels, move]); return null; }
        const kept = JSON.stringify(p);
        p = G.play(p, JSON.parse(JSON.stringify(move)));
        if (JSON.stringify(G.play(JSON.parse(kept), move)) !== JSON.stringify(p)) bad('the same move from the same position gives another position');
      }
      bad('a game that does not end', levels);
      return null;
    };
    const match = (G, a, b, games, options, seed) => {         // level a against level b: [a's wins, b's wins, draws]; a moves first in every other game
      const tally = [0, 0, 0];
      for (let k = 0; k < games; k++) {
        const first = k % 2 === 0, winner = game(G, first ? [a, b] : [b, a], dice((seed || 7) * 1000 + k * 13 + a * 31 + b), options);
        tally[winner === null ? 2 : (first ? winner : 1 - winner)] += 1;
      }
      return tally;
    };
    const board = (G, rows) => ({ board: rows.join('').split('').map(ch => (ch === 'x' ? 1 : (ch === 'o' ? -1 : 0))), turn: 0 });
    const threw = work => { try { work(); return false; } catch (e) { return true; } };
    // tic-tac-toe
    const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]].map(line => { const p = T.start(); line.forEach(at => { p.board[at] = -1; }); const done = T.over(p); return !!done && done.winner === 1 && done.line.join() === line.join(); });
    const start3 = T.start(), after3 = T.play(start3, { at: 4 });
    // four in a row
    const four = rows => board(F, rows);
    const wins4 = [
      F.over(four(['.......', '.......', '.......', '.......', '.......', 'xxxx...'])),             // across
      F.over(four(['.......', '.......', 'o......', 'o......', 'o......', 'o......'])),             // up
      F.over(four(['.......', '.......', '...x...', '..xo...', '.xoo...', 'xooo...'])),             // slanting up
      F.over(four(['.......', '.......', 'o......', 'xo.....', 'xxo....', 'xxxo...'])),             // slanting down
      F.over(four(['.......', '.......', '.......', '.......', '.......', 'xxx.xxx'])),             // three and three: not four
    ].map(done => (done ? done.winner : 'on'));
    const full = four(['xxoxxox', 'ooxooxo', 'xxoxxox', 'ooxooxo', 'xxoxxox', 'ooxooxo']);
    const threat = four(['.......', '.......', '.......', '.......', 'o......', 'xxx....']);           // x to move can win at once in the fourth column
    const danger = Object.assign(four(['.......', '.......', '.......', '.......', 'x......', 'ooo....']), { turn: 0 });   // x to move must stop o there
    // dots and boxes
    const three = D.start({ n: 3 });
    const edges = three.lines.map((v, k) => D.beside(3, k).length);
    let box = D.start({ n: 2 });
    [D.flat(2, 0, 0), D.flat(2, 1, 0), D.upright(2, 0, 0)].forEach(at => { box = D.put(box, at); });          // three sides of the first box: turns 0, 1, 0
    const fourth = D.play(box, { at: D.upright(2, 0, 1) });                                                 // player 1 draws its fourth side
    let pair = D.start({ n: 2 });                                                                           // two boxes side by side, each wanting only the line between them
    [D.flat(2, 0, 0), D.flat(2, 1, 0), D.upright(2, 0, 0), D.flat(2, 0, 1), D.flat(2, 1, 1), D.upright(2, 0, 2)].forEach(at => { pair = D.put(pair, at); });
    const both = D.play(pair, { at: D.upright(2, 0, 1) });
    // the last two boxes of a row: box (0,0) has three sides, box (0,1) two, and beyond it is the edge
    let row = D.start({ n: 3 });
    [D.flat(3, 0, 0), D.flat(3, 1, 0), D.upright(3, 0, 0), D.flat(3, 0, 1), D.flat(3, 1, 1)].forEach(at => { row = D.put(row, at); });
    const far = D.lastTwo(row);
    const longer = D.put(D.put(row, D.flat(3, 0, 2)), D.flat(3, 1, 2));                                      // the row goes on into a third box: not its last two
    const v = (W, p) => ({ W, H: W, p });
    out.board = {
      games: QD._games.filter(g => g.alone).map(g => ({ id: g.id, alone: g.alone, two: !!g.two, solo: !!g.solo, min: g.min, steps: g.steps, subject: g.subject, blurb: g.blurb.length })),
      ttt: {
        lines, start: [start3.board.join(''), start3.turn, T.moves(start3).length], after: [after3.board.join(''), after3.turn, start3.board.join('')],
        full: T.over(board(T, ['xox', 'xox', 'oxo'])), bad: [threw(() => T.play(after3, { at: 4 })), threw(() => T.play(start3, { at: 9 })), threw(() => T.play(start3, { col: 1 }))],
        never: [match(T, 9, 3, 200), match(T, 9, 7, 200), match(T, 9, 9, 100)],                     // looked through to the end: it is never beaten
        steps: [match(T, 5, 3, 200), match(T, 7, 5, 200), match(T, 9, 7, 200)],
        small: match(T, 3, 3, 200),
      },
      four: {
        wins: wins4, full: F.over(full), lands: [F.lands(F.start().board, 3), F.lands(threat.board, 0), F.lands(full.board, 0)], moves: [F.moves(F.start()).length, F.moves(full).length],
        takes: [6, 8, 10, 12].map(L => F.think(threat, L, dice(L)).col), stops: [6, 8, 10, 12].map(L => F.think(danger, L, dice(L)).col),
        steps: [match(F, 6, 4, 20), match(F, 8, 6, 20), match(F, 10, 8, 20), match(F, 12, 10, 20)], ends: match(F, 12, 4, 20),
      },
      boxes: {
        sizes: [3, 5, 6, 9, 10, 14].map(L => D.size(L)), lines: [three.lines.length, edges.filter(n => n === 1).length, edges.filter(n => n === 2).length],
        fourth: [fourth.boxes.join(''), fourth.turn, D.count(fourth)], both: [both.boxes.join(''), both.turn, D.count(both)], turnAfterPlain: D.play(D.start({ n: 2 }), { at: 0 }).turn,
        over: [D.over(three), (() => { let p = D.start({ n: 2 }); while (!D.over(p)) p = D.put(p, D.moves(p)[0].at); return [D.over(p).why, D.count(p)[0] + D.count(p)[1]]; })()],
        far: far && far.at === D.upright(3, 0, 2), longer: D.lastTwo(longer), bad: threw(() => D.play(box, { at: D.flat(2, 0, 0) })),
        steps: [match(D, 6, 4, 20, { n: 4 }), match(D, 8, 6, 20, { n: 4 }), match(D, 10, 8, 20, { n: 4 }), match(D, 12, 10, 20, { n: 5 })], ends: match(D, 12, 4, 20, { n: 3 }),
      },
      slowest,
      points: [BG.points(5, 0, 0), BG.points(0, 5, 0), BG.points(0, 0, 5), BG.points(2, 1, 2), BG.points(0, 0, 0)],
      taps: {
        ttt: [BG.GAMES.ttt.tap(v(300, T.start()), 150, 150), BG.GAMES.ttt.tap(v(300, T.start()), 299, 299), BG.GAMES.ttt.tap(v(300, after3), 150, 150)],
        four: [BG.GAMES.four.tap(v(700, F.start()), 350), BG.GAMES.four.tap(v(700, F.start()), 699), BG.GAMES.four.tap(v(700, full), 50)],
        boxes: (() => { const e = BG.GAMES.boxes.ends(3, D.upright(3, 1, 2), 600); return [BG.GAMES.boxes.tap(v(600, three), (e[0] + e[2]) / 2 + 9, (e[1] + e[3]) / 2 - 7), BG.GAMES.boxes.tap(v(600, three), 2, 2), BG.GAMES.boxes.tap(v(600, D.put(three, D.upright(3, 1, 2))), (e[0] + e[2]) / 2, (e[1] + e[3]) / 2)]; })(),
      },
    };
    // each player in a colour of their own (ten to pick from), and how well RoboDad plays (a slider from 1 to 10)
    const seated = QD._cards(), tictac = QD._games.find(g => g.id === 'ttt'), draughts = QD._games.find(g => g.id === 'checkers');
    const usual = seated.map(c => QD._colourKey(c));
    seated[1].color = usual[0];                                                 // the second player picks what the first one has
    const clash = QD._sidesFor(tictac, [seated[0].name, seated[1].name]).map(s => [s.colorKey, s.color]);
    seated[1].color = 'lime';
    const picked = QD._sidesFor(tictac, [seated[0].name, seated[1].name]).map(s => s.colorKey);
    delete seated[1].color;
    localStorage.removeItem('quiz_skill');
    const skills = { ttt: seated.map(c => QD._skillOf(tictac, c.name)), checkers: seated.map(c => QD._skillOf(draughts, c.name)) };
    const set = [QD._setSkill(tictac, seated[0].name, 99), QD._skillOf(tictac, seated[0].name), QD._setSkill(tictac, seated[0].name, -3), QD._skillOf(draughts, seated[0].name)];
    localStorage.removeItem('quiz_skill');
    const always = value => () => value;
    const rolled = dice(5), drawn = { 6: 0, 8: 0 };
    for (let k = 0; k < 900; k++) drawn[BG.levelFor(5, [4, 6, 8, 10, 12], rolled)] += 1;                       // 5 of 10 lies between the second step and the third, nearer the third
    out.sides = {
      colours: QD.COLOURS.map(k => k[0]), inks: QD.COLOURS.every(k => /^#[0-9A-F]{6}$/i.test(k[2])) && new Set(QD.COLOURS.map(k => k[2])).size === 10,
      usual, clash, picked, skills, set, most: QD.SKILL_MOST,
      robot: [BG.BOT.name, BG.BOT.color, QD.COLOURS.some(k => k[2].toLowerCase() === BG.BOT.color.toLowerCase())],
      levels: [BG.levelFor(1, [3, 5, 7, 9], always(0.99)), BG.levelFor(10, [3, 5, 7, 9], always(0)), BG.levelFor(4, [3, 5, 7, 9], always(0.5)),
        BG.levelFor(6, [5, 6, 8, 10, 12], always(0.1)), BG.levelFor(6, [5, 6, 8, 10, 12], always(0.5)), BG.levelFor(5, [9], always(0.5))],
      between: [drawn[6], drawn[8]], shade: BG.shade('#30A7D7'),
    };
  }
  console.log(JSON.stringify(out));
})().catch(e => { console.log(JSON.stringify({ errors: ['the harness stopped: ' + (e && e.stack || e)] })); });
