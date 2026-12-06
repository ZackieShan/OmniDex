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
// what controls.js gives gamelock.js: the house's switches, and a PIN (made up here)
run(`const _houseSays = {}; globalThis._houseSays = _houseSays; function getSetting(key, fallback) { return key in _houseSays ? _houseSays[key] : fallback; } const ADMIN_PIN = '1357';`);
run(js('gamelock.js'));
run(js('strokes.js'));
run(js('quizgames.js'));
run(js('duelgames.js'));
run(js('doodle.js'));
run(js('bridgephys.js'));
run(js('bridge.js'));
run(js('namethat.js'));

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
  // ---- the games wait for a grown-up: what the lock says with a made-up PIN and made-up days ----
  {
    const GL = globalThis.GameLock;
    const house = globalThis._houseSays;                                      // what getSetting() answers here
    const day = (y, m, d) => new Date(y, m - 1, d, 15, 30);
    const state = () => ({ on: GL.on(), locked: GL.locked(), left: GL.left() === Infinity ? 'ever' : Math.round(GL.left() / 60000) });
    const steps = {};
    Object.keys(house).forEach(k => delete house[k]);
    GL.lock();
    steps.off = state();                                                      // the house has not switched it on
    house.games_locked = true;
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
    house.pin_by_date = true;
    const today = new Date();
    steps.pinByDate = GL.pin() === String(today.getDate()).padStart(2, '0') + String(today.getMonth() + 1).padStart(2, '0');
    house.pin_by_date = false;
    steps.pinUsual = GL.pin() === '1357';
    delete house.games_locked;
    out.lock = {
      steps,
      pins: [GL.pinAt(day(2026, 12, 6), false, '1357'), GL.pinAt(day(2026, 12, 6), true, '1357'), GL.pinAt(day(2027, 1, 9), true, '1357'), GL.pinAt(day(2027, 10, 31), true, '1357'), GL.pinAt(day(2027, 3, 4), false, '')],
      left: [GL.leftAt(null, 1000), GL.leftAt({ until: 'ever' }, 1000) === Infinity, GL.leftAt({ until: 900 }, 1000), GL.leftAt({ until: 61000 }, 1000), GL.leftAt({ until: 'soon' }, 1000), GL.leftAt({}, 1000)],
      minutes: [GL.minutes(1), GL.minutes(60000), GL.minutes(60001), GL.minutes(14.2 * 60000)],
      times: GL.TIMES.map(t => t[0]), waits: GL.waits, says: Object.values(GL.SAYS).every(s => s.length <= 220 && /[.!]$/.test(s)),
    };
  }
  console.log(JSON.stringify(out));
})().catch(e => { console.log(JSON.stringify({ errors: ['the harness stopped: ' + (e && e.stack || e)] })); });
