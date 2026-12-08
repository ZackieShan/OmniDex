// Runs static/js/questrocket.js outside a browser and prints as JSON what the rocket is at every level: what can be built,
// what flies and what does not (the rocket Show me builds, rockets without fins, too heavy, too little fuel, too few days of
// supplies), the landing with and without a burn, what each flight's report says, and the world's own facts.
// Used by tests/test_questrocket.py.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', 'questrocket.js'), 'utf8'), { filename: 'questrocket.js' });
const R = globalThis.QuestRocket;

const out = { minis: Object.keys(globalThis.QuestMinis || {}).sort(), lines: {}, levels: [], errors: [] };
const LEVELS = Array.from({ length: 12 }, (_, i) => i + 3);
const FULL = { air: 3, water: 3, food: 3 };

/** Every rocket that can be built at a level (supplies as given), its tanks as many of each size as fit. */
function designs(how, supplies, fins) {
  const engines = how.parts.filter(k => R.PARTS[k].slot === 'engine'), sizes = how.parts.filter(k => R.PARTS[k].slot === 'tank'), all = [];
  for (const nose of [true, false]) for (const engine of engines) for (let e = 1; e <= how.engines; e++) for (let n = 1; n <= how.tanks; n++) {
    const mixes = sizes.length === 1 ? [Array(n).fill(sizes[0])] : Array.from({ length: n + 1 }, (_, b) => Array(b).fill('big').concat(Array(n - b).fill('small')));
    for (const tanks of mixes) all.push({ nose, fins, engine, engines: e, tanks, supplies: Object.assign({}, supplies) });
  }
  return all;
}
/** A person landing it: the button held while the rocket comes down faster than is safe, near enough the ground to matter. */
const person = w => w.vy > R.SAFE - 0.6 && R.MOON_AT - w.y < 24;
const name = d => `${d.nose ? 'nose ' : ''}${d.fins ? 'fins ' : ''}${d.engines}x${d.engine} [${d.tanks.join(',')}]`;

LEVELS.forEach(L => {
  const how = R.rocketFor(L), shown = R.shownRocket(how), n = R.numbers(shown);
  const auto = R.fly(shown, { land: how.land, pilot: 'auto' }), none = R.fly(shown, { land: how.land, pilot: 'none' }), hands = R.fly(shown, { land: how.land, pilot: person });
  const affordable = d => !how.coins || R.numbers(d).cost <= how.coins;
  const built = designs(how, FULL, true);
  const outs = {}, working = [];
  built.forEach(d => { const f = R.fly(d, { land: how.land, pilot: 'auto' }); outs[f.out] = (outs[f.out] || 0) + 1; if (f.out === 'moon' && affordable(d)) working.push(name(d)); });
  // no fins: never to the Moon (it loops the loop, or is too heavy to leave the ground)
  const finless = {};
  designs(how, FULL, false).forEach(d => [1, -1].forEach(lean => { const f = R.fly(d, { land: how.land, pilot: 'auto', lean }); finless[f.out] = (finless[f.out] || 0) + 1; }));
  // too heavy: never leaves the pad
  const heavy = built.filter(d => R.numbers(d).push <= R.numbers(d).weight).map(d => R.fly(d, { land: how.land, pilot: 'auto' }).out);
  // the youngest: every rocket with an engine, fuel, fins and three lunch boxes gets there
  const sensible = how.band === 'tiny' ? built.map(d => R.fly(d, { land: how.land, pilot: 'auto' }).out) : null;
  // too few days of supplies: the crew turns for home, at the end of the last day it has
  const short = [1, 2].map(days => {
    const d = Object.assign({}, shown, { supplies: { air: 3, water: days, food: 3 } }), f = R.fly(d, { land: how.land, pilot: 'auto' });
    return { days, out: f.out, best: f.best, lack: f.lack, heat: f.heat };
  });
  // the coins: the biggest rocket there is costs more than there are
  const biggest = { nose: true, fins: true, engine: 'roarer', engines: how.engines, tanks: Array(how.tanks).fill(how.parts.includes('big') ? 'big' : how.parts.find(k => R.PARTS[k].slot === 'tank')), supplies: FULL };
  // what each kind of flight's report says
  const reports = {};
  [['moon', shown], ['loop', Object.assign({}, shown, { fins: false })]].forEach(([out, d]) => { reports[out] = R.reportFor(out, how, d, null, () => 0.3); });
  out.lines[L] = R.linesFor(L);
  out.levels.push({
    level: L, band: how.band, parts: how.parts, lunch: how.lunch, tanks: how.tanks, engines: how.engines, coins: how.coins, land: how.land, dashes: how.dashes,
    helpAfter: how.helpAfter, numbers: how.numbers, gauges: how.gauges,
    shown: { out: auto.out, cost: n.cost, spare: auto.downFuel, touch: auto.touch, time: auto.time, design: shown },
    noBurn: none.out, hands: { out: hands.out, touch: hands.touch, fuelLeft: hands.fuelLeft },
    outs, working: working.length, workingSome: working.slice(0, 6), finless, heavy, sensible, short,
    biggestCost: R.numbers(biggest).cost, reports,
    linesHaveReports: Object.values(reports).every(r => out.lines[L].includes(r[1])),
  });
});

// the advice after a rocket falls short: each kind is reached by some rocket, and it is right (the change does get it there)
const advice = {};
const tryAdvice = (L, d) => {
  const how = R.rocketFor(L), f = R.fly(d, { land: how.land, pilot: 'auto' });
  if (f.out !== 'short') return;
  const a = R.adviseShort(d, how);
  advice[a] = advice[a] || { level: L, design: name(d) };
};
[5, 8, 11].forEach(L => {
  const how = R.rocketFor(L);
  designs(how, FULL, true).forEach(d => tryAdvice(L, d));
});
out.advice = advice;
// the nose cone decides it, for some rocket: with it the rocket gets there, without it the air takes too much of its speed
out.noseDecides = [];
[8, 11].forEach(L => {
  const how = R.rocketFor(L);
  designs(how, FULL, true).filter(d => d.nose).forEach(d => {
    const blunt = Object.assign({}, d, { nose: false });
    if (R.fly(d, { land: how.land, pilot: 'auto' }).out === 'moon' && R.fly(blunt, { land: how.land, pilot: 'auto' }).out !== 'moon') out.noseDecides.push({ level: L, design: name(d) });
  });
});
// the same rocket flies the same way every time
{
  const d = R.shownRocket(R.rocketFor(11)), a = R.fly(d, { land: true, pilot: 'auto' }), b = R.fly(d, { land: true, pilot: 'auto' });
  out.same = JSON.stringify(a) === JSON.stringify(b);
}
// supplies weigh, and cost a coin each
{
  const a = R.numbers({ engine: 'roarer', tanks: ['big'], supplies: { air: 0, water: 0, food: 0 } }), b = R.numbers({ engine: 'roarer', tanks: ['big'], supplies: FULL });
  out.supplyWeight = Math.round((b.dry - a.dry) * 1000) / 1000; out.supplyCost = b.cost - a.cost; out.days = [a.days, b.days];
}
// before any flight: no engine, no fuel, no supplies
out.before = {
  noengine: R.fly({ tanks: ['big'], fins: true, supplies: FULL }, {}).out,
  nofuel: R.fly({ engine: 'roarer', fins: true, supplies: FULL }, {}).out,
  nosupplies: R.fly({ engine: 'roarer', tanks: ['big'], fins: true }, {}).out,
};
// the world's own facts
out.world = {
  moonSixth: Math.abs(R.GMOON * 6 - R.G0) < 1e-9, tip: R.TIP / R.MOON_AT, pullAtTip: Math.abs(R.pull(R.TIP)),
  weakens: R.pull(0) < R.pull(50) && R.pull(50) < R.pull(150) && R.pull(150) < 0, moonWins: R.pull(R.TIP + 5) > 0,
  thin: [R.thin(0), R.thin(40)], trip: R.TRIP,
};
out.scores = { first: R.rocketScore(1, false), second: R.rocketScore(2, false), third: R.rocketScore(3, false), many: R.rocketScore(8, false), shown: R.rocketScore(4, true) };
{
  const d = R.deck(['a', 'b', 'c'], (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })()), said = Array.from({ length: 30 }, () => d());
  out.deck = { all: ['a', 'b', 'c'].every(x => said.includes(x)), repeats: said.some((x, i) => i && said[i - 1] === x) };
}
out.ideas = Object.fromEntries(Object.entries(R.IDEAS).map(([k, v]) => [k, [v.small, v.more]]));
process.stdout.write(JSON.stringify(out));
