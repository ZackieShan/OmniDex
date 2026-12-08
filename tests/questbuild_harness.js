// Runs static/js/questbuild.js outside a browser, with the engines it borrows (bridgephys.js,
// circuitsim.js, tunes.js), and prints as JSON what its three challenges are at every level: the
// creek and whether the wand's bridge holds Bigfoot there (and a bare road does not), the fair's
// task and whether its own answer lights it, the whistle and how playing it back is marked.
// Used by tests/test_questbuild.py.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
const js = name => vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', name), 'utf8'), { filename: name });
['vary.js', 'bridgephys.js', 'circuitsim.js', 'tunes.js', 'questbuild.js'].forEach(js);
const V = globalThis.Vary;
const P = globalThis.BridgePhys, C = globalThis.CircuitSim, T = globalThis.Tunes, Q = globalThis.QuestBuild;

/** The same random numbers every run, so that a failure can be had again. */
function seeded(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

const out = { minis: Object.keys(globalThis.QuestMinis || {}).sort(), lines: {}, bridge: [], circuit: [], tune: [], errors: [] };
const LEVELS = Array.from({ length: 12 }, (_, i) => i + 3);

// ---- every line, at every level ----
['bridge', 'circuit', 'tune'].forEach(kind => { out.lines[kind] = {}; LEVELS.forEach(L => { out.lines[kind][L] = Q.linesFor(kind, L); }); });

// ---- the bridge: the wand's bridge holds Bigfoot; a road alone, or a road that stops short, does not ----
LEVELS.forEach(L => {
  const how = Q.bridgeFor(L), site = how.site;
  const shown = Q.shownBridge(site), crossed = P.cross(site, shown, 'bigfoot');
  const road = P.blank(site);
  P.tryLine(site, road, [[site.gap[0], site.deck], [site.gap[1], site.deck]], 'road');
  const half = P.blank(site);
  P.tryLine(site, half, [[site.gap[0], site.deck], [(site.gap[0] + site.gap[1]) / 2, site.deck]], 'road');
  out.bridge.push({
    level: L, gap: site.gap, width: site.gap[1] - site.gap[0], coins: site.coins, dashes: how.dashes, purse: how.purse, helpAfter: how.helpAfter, tip: how.tip,
    shown: crossed.state, shownWorst: crossed.worst, shownCost: Math.round(P.cost(shown) * 10) / 10, shownPieces: shown.pieces.length, idea: P.idea(site).length,
    road: P.cross(site, road, 'bigfoot').state, roadPieces: road.pieces.length, half: P.cross(site, half, 'bigfoot').state,
    time: crossed.time,
  });
});
out.bigfoot = P.LOADS.bigfoot || null;
out.bridgeInOrder = P.ORDER.includes('bigfoot') || P.SITES.some(s => (s.loads || []).includes('bigfoot'));
out.bridgeScores = { first: Q.bridgeScore(1, false), second: Q.bridgeScore(2, false), third: Q.bridgeScore(3, false), many: Q.bridgeScore(7, false), shown: Q.bridgeScore(4, true) };

// ---- the circuit: the task is not done as it starts, and its own answer (the wand's) does it ----
LEVELS.forEach(L => {
  const how = Q.circuitFor(L), m = C.MISSIONS.find(x => x.id === how.id);
  if (!m) { out.errors.push('no task ' + how.id); return; }
  const start = C.startOf(m);
  C.settle(start, 1);
  const before = m.goal(start);
  const done = C.solved(m);
  C.settle(done, 0.5);
  C.perform(done, m);
  out.circuit.push({ level: L, id: how.id, dashes: how.dashes, before: before === true, after: m.goal(done) === true, have: m.have, tool: m.tool || '',
    clueAfter: how.clueAfter, wandAfter: how.wandAfter, clueMoves: how.clueMoves, wandMoves: how.wandMoves, tell: Q.FAIR[how.id].tell });
});
out.circuitScores = [0, 1, 2].map(Q.circuitScore);

// ---- the whistle: every phrase lies on its pipes, and playing it back is marked fairly ----
LEVELS.forEach(L => {
  for (let seed = 1; seed <= 25; seed++) {
    const ph = T.phrase(L, seeded(seed * 97 + L));
    const want = ph.notes.map(n => n[1]);
    // played back without a slip
    const clean = Q.copier(ph);
    let last = null;
    for (let i = clean.state.at; i < want.length; i++) last = clean.press(want[i]);
    // a wrong pipe twice before each note: the pipe it wants is lit
    const slips = Q.copier(ph);
    const wrongFor = note => ph.rows.find(r => r !== note);
    let lit = 0, ok = true;
    for (let i = slips.state.at; i < want.length; i++) {
      const a = slips.press(wrongFor(want[i])), b = slips.press(wrongFor(want[i]));
      if (a.right || a.hint || b.right || !b.hint) ok = false;
      if (b.hint && slips.expect() === want[i]) lit += 1;
      const c = slips.press(want[i]);
      if (!c.right) ok = false;
    }
    // one slip in all
    const once = Q.copier(ph);
    for (let i = once.state.at; i < want.length; i++) { if (i === want.length - 1) once.press(wrongFor(want[i])); once.press(want[i]); }
    out.tune.push({
      level: L, seed, count: want.length, onPipes: want.every(n => ph.rows.includes(n)), pipes: ph.rows.length, show: ph.show, given: !!ph.given,
      startAt: Q.copier(ph).state.at, clean: { done: !!(last && last.done), misses: clean.state.misses, score: Q.tuneScore(clean.state) },
      slips: { ok, lit, needed: want.length - (ph.given ? 1 : 0), misses: slips.state.misses, hints: slips.state.hints, score: Q.tuneScore(slips.state), done: slips.state.at === want.length },
      once: { misses: once.state.misses, hints: once.state.hints, score: Q.tuneScore(once.state) },
      heights: Q.pipeHeights(ph.rows),
    });
  }
});
// ---- Chapter 2: the Greys' beacon, and the mothership's song ----
out.lines.beacon = {}; out.lines.ship = {}; out.ship = [];
LEVELS.forEach(L => {
  out.lines.beacon[L] = Q.linesFor('circuit', L, { lights: 'beacon' });
  out.lines.ship[L] = Q.linesFor('tune', L, { tune: 'mothership' });
  const ph = Q.alienPhrase(L), how = T.copying(L), want = ph.notes.map(n => n[1]);
  const at = want.map(n => ph.rows.indexOf(n));
  const clean = Q.copier(ph);
  let last = null;
  for (let i = clean.state.at; i < want.length; i++) last = clean.press(want[i]);
  out.ship.push({
    level: L, count: want.length, wantCount: how.count, show: ph.show, wantShow: how.show, given: !!ph.given, wantGiven: !!how.given, length: ph.length,
    onPipes: want.every(n => ph.rows.includes(n)), pipes: ph.rows.length, steps: ph.notes.map(n => n[0]), jumps: at.slice(1).map((r, i) => Math.abs(r - at[i])),
    reach: how.reach, leap: !!how.leap, semis: want.slice(1).map((n, i) => n - want[i]), voice: ph.voice, same: JSON.stringify(Q.alienPhrase(L)) === JSON.stringify(ph),
    clean: { done: !!(last && last.done), misses: clean.state.misses, score: Q.tuneScore(clean.state) },
  });
});
// ---- Chapter 2's new boards: the saucer's radio, the rocket's ignition, the Death Worm's lamp ----
// Every way of every line (a line can be written with its choices in it, vary.js); every task at every level starts
// undone and its own answer does it; the radio's battery the wrong way round is put right by turning it.
out.boards = {};
['saucer', 'ignition', 'worm'].forEach(board => {
  out.lines[board] = {};
  out.boards[board] = [];
  LEVELS.forEach(L => {
    out.lines[board][L] = [].concat(...Q.linesFor('circuit', L, { lights: board }).map(t => V.expand(t, 500)));
    const how = Q.circuitFor(L, board), m = C.MISSIONS.find(x => x.id === how.id);
    if (!m) { out.errors.push(board + ': no task ' + how.id); return; }
    const start = C.startOf(m);
    C.settle(start, 1);
    const before = m.goal(start);
    const done = C.solved(m);
    C.settle(done, 0.5);
    C.perform(done, m);
    let turned = null;
    if ((m.answer || []).some(a => a[0] === 'turn')) {            // a child turns the battery that is the wrong way round
      const b = C.startOf(m);
      const [, a1, b1, a2, b2] = m.answer.find(a => a[0] === 'turn');
      const part = C.at(b, C.peg(a1, b1), C.peg(a2, b2));
      if (part) C.turn(part);
      C.settle(b, 0.5);
      turned = m.goal(b) === true;
    }
    out.boards[board].push({ level: L, id: how.id, dashes: how.dashes, before: before === true, after: m.goal(done) === true, turned,
      tellWays: V.count(Q.BOARDS[board].TELL[how.id].tell), have: m.have });
  });
});
out.boardsKnown = Object.keys(Q.BOARDS).sort();
// with 'fair' and 'whistle' (or no data at all), Chapter 1's lines exactly
out.chapterOneSame = LEVELS.every(L => JSON.stringify(Q.linesFor('circuit', L)) === JSON.stringify(Q.linesFor('circuit', L, { lights: 'fair' }))
  && JSON.stringify(Q.linesFor('tune', L)) === JSON.stringify(Q.linesFor('tune', L, { tune: 'whistle' }))
  && JSON.stringify(Q.linesFor('circuit', L)) !== JSON.stringify(Q.linesFor('circuit', L, { lights: 'beacon' }))
  && JSON.stringify(Q.linesFor('tune', L)) !== JSON.stringify(Q.linesFor('tune', L, { tune: 'mothership' })));
// a deck of lines: each is said, and never one twice running
{
  const d = Q.deck(['a', 'b', 'c'], seeded(5)), said = Array.from({ length: 30 }, () => d());
  out.deck = { all: ['a', 'b', 'c'].every(x => said.includes(x)), repeats: said.some((x, i) => i && said[i - 1] === x) };
}
// ---- the tunes it knows by name, and one a chapter adds from its own file ----
{
  const refuse = fn => { try { fn(); return 'taken'; } catch (e) { return 'refused'; } };
  out.tunes = { known: Object.keys(Q.TUNES).sort(), refused: [refuse(() => Q.addTune('Bad Id', { intro: 'x', done: ['y'] })), refuse(() => Q.addTune('nodone', { intro: 'x' }))] };
  Q.addTune('testlullaby', { intro: 'Listen to the dream songbird.', done: ['The gate opens.', 'What a song!', 'Sweet dreams.'], voice: 'flute', when: 'starry',
    ladder: { 3: { rows: [4, 2, 0], steps: [0, 2, 4] }, 4: { rows: [4, 3, 2, 0], steps: [0, 2, 3, 4] }, 5: { rows: [5, 4, 2, 3, 0], steps: [0, 2, 3, 4, 6] } } });
  out.tunes.added = [];
  for (let L = 3; L <= 14; L++) {
    const ph = Q.tunePhrase(Q.TUNES.testlullaby, L, Math.random), how = T.copying(L);
    out.tunes.added.push({ L, count: ph.notes.length, inRows: ph.notes.every(n => ph.rows.includes(n[1])), steps: ph.notes.map(n => n[0]), voice: ph.voice, fits: ph.notes.length <= Math.max(3, how.count) });
  }
  out.tunes.lines = Q.linesFor ? Q.linesFor('tune', 7, { tune: 'testlullaby' }) : null;
  out.tunes.whistle = Q.linesFor ? Q.linesFor('tune', 7, {}).slice(0, 1) : null;
}
process.stdout.write(JSON.stringify(out));
