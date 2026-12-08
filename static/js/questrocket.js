/* OmniDex questrocket.js — Cryptid Quest's rocket (QuestMinis.rocket): build a rocket from parts at the
 * launch pad in the desert, at night, and fly it to the Moon.
 *
 * quest.js hands it a box to fill and what it needs to know (`o`: the player's level, the professor's
 * voice, the agent's own drawing and hat), and it answers once, when it is over:
 *   { done: true, first, tries, score }   or   { done: false } when the player has left.
 *
 * The rocket flies in a little world of its own, as Bridge Builder's bridges stand in theirs
 * (bridgephys.js): no drawing in that part, only the rocket and how it moves, so the tests can build
 * rockets and fly them without a page. What is true in it is true of real rockets:
 *
 *   - An engine pushes; the rocket weighs. It leaves the pad only when the push is more than the weight.
 *   - Fuel weighs too. A rocket gets lighter as it burns its fuel, and faster. A full tank is heavy, so
 *     more tanks are not always better: the engine has to lift them.
 *   - The air pushes back on a fast rocket, harder on a blunt one: a pointy nose cone slips through.
 *   - Fins at the bottom keep a rocket pointing where it is going, as the feathers keep an arrow
 *     straight. Without them, the air turns it round, and it loops the loop.
 *   - The Earth's pull gets weaker the further away the rocket is (with the square of the distance).
 *     The Moon pulls too, a sixth as hard as the Earth at its own ground. Near the Moon there is a
 *     place where the Moon's pull wins: a rocket that gets past it falls towards the Moon.
 *   - The engine is switched off as soon as the rocket is fast enough to coast there, so what fuel is
 *     left over can slow it down to land. A rocket that touches the Moon too fast bumps.
 *   - A rocket carries its own oxygen to burn its fuel: there is no air in space.
 *   - The crew needs air, water and food for every day of the trip, and the trip takes three days.
 *     Every supply weighs something too. A crew that runs short turns for home.
 *   - Coming home, the capsule comes back on its own, heat shield first: the air squashed in front of
 *     it gets hot enough to glow. Its parachute opens low down, where the air is thick.
 *
 * The level sets the challenge. The youngest fill in dashes with a few big parts, and anything sensible
 * flies. Older players pick between a little and a big engine and small and big tanks, and must leave the
 * ground and get far enough. From level 8 there are coins to spend and two engines may go side by side,
 * and from level 11 the player lands the rocket on the Moon themselves, keeping fuel to do it.
 *
 * However a child gets on, it always ends: after a few goes a sparkly Show me button (✨) offers to build
 * one that flies, and a child who was shown has still finished, with a lower score. It stops everything
 * it set going (frames, timers) the moment the player leaves the game.
 */
'use strict';
window.QuestMinis = window.QuestMinis || {};

const QuestRocket = (function () {
  'use strict';

  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));
  const levelOf = level => clamp(3, 14, Math.round(Number(level) || 8));

  // =============================================================================================
  // THE WORLD: the Earth, the Moon, the air between, and a rocket in it. No drawing in here.
  // =============================================================================================
  // Lengths and times are the world's own. Up is +y, from the launch pad (y = 0) to the Moon's ground.
  const G0 = 10;              // the Earth's pull at the pad: what a thing of mass 1 is pulled down with
  const EARTH = 50;           // how far below the pad the middle of the Earth is
  const MOON_AT = 400;        // from the pad to the Moon's ground
  const MOON = 14;            // from the Moon's ground to its middle
  const GMOON = G0 / 6;       // the Moon's pull at its ground: a sixth of the Earth's, as it really is
  const AIR = 8;              // the air thins as it rises: a third as thick for every 8 up
  const VE = 60;              // how fast an engine throws its burnt fuel out of the back
  const DRAG = 0.22;          // how hard the air pushes back on a rocket with a nose cone
  const BLUNT = 4;            // and how many times harder on a blunt one
  const STEADY = 0.2;         // how hard the air turns a finned rocket back to where it is going
  const TIPSY = 1.2;          // and how hard it turns a finless one away
  const SIDEWAYS = 6;         // how many times harder the air pushes on a rocket flying sideways, as on a door in the wind
  const LOOP = 4.4;           // how fast a rocket that has lost its way spins round (a turn every 1.4 seconds)
  const LOOP_BURN = 2.2;      // how long its engine goes on spinning it before the autopilot switches it off
  const LAND = 2.2;           // a landing burn pushes this many times the Moon's pull on the rocket
  const SAFE = 2.5;           // the fastest a rocket may touch the Moon's ground without a bump
  const ARRIVE = 3;           // how fast the autopilot means a rocket to be going at the tipping point, when it switches the engine off
  const FIZZLE = 2.6;         // how long a rocket too heavy for its engine rumbles on the pad before it gives up
  const TURN = 1.4;           // how long a rocket takes to turn round, engine first, past the tipping point
  const CHUTE = 1.6;          // how hard a parachute holds a capsule back, in thick air
  const SHIELD = 0.5;         // how hard the air pushes on a capsule coming home, heat shield first
  const CHUTE_AT = 18;        // how low a capsule coming home opens its parachute
  const SUPPLY = 0.2;         // what one day of air, of water or of food for the crew weighs
  const TRIP = 3;             // how many days the trip to the Moon takes
  const HOME = 1.2;           // how long a crew turning for home takes to turn round
  const DT = 1 / 120;         // one small step of the world

  const earthPull = y => G0 * (EARTH / (EARTH + Math.max(0, y))) ** 2;
  const moonPull = y => GMOON * (MOON / (MOON + Math.max(0, MOON_AT - y))) ** 2;
  /** The pull at a height, up being +: the Moon's less the Earth's. */
  const pull = y => moonPull(y) - earthPull(y);
  /** How high up the hill between the Earth and the Moon a height is (what is called the potential). */
  const hill = y => -G0 * EARTH * EARTH / (EARTH + y) - GMOON * MOON * MOON / (MOON + MOON_AT - y);
  /** Where the Moon's pull starts to win: the top of the hill. */
  const TIP = (function () {
    let lo = 0, hi = MOON_AT;
    for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (pull(mid) < 0) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  })();
  /** What is still to climb from a height to the tipping point, for each unit of mass. */
  const climb = y => Math.max(0, hill(TIP) - hill(y));
  /** How thick the air is: 1 at the pad. */
  const thin = y => Math.exp(-Math.max(0, y) / AIR);

  // ---- the parts: what each weighs, what it does, what it costs, how tall it is drawn -------------
  // slot: where on the rocket it goes. A rocket is, from the top: a nose cone, the capsule (always, with the
  // agent in it), fuel tanks, engines (one, or two side by side), and fins round the bottom.
  const PARTS = {
    nose: { slot: 'nose', name: 'Nose cone', mass: 0.6, cost: 6, tall: 46 },
    capsule: { slot: 'capsule', name: 'Capsule', mass: 3, cost: 0, tall: 60 },
    small: { slot: 'tank', name: 'Small tank', mass: 0.6, fuel: 5, cost: 8, tall: 40 },
    big: { slot: 'tank', name: 'Big tank', mass: 1.2, fuel: 11, cost: 14, tall: 66 },
    puffer: { slot: 'engine', name: 'Little engine', mass: 1.2, push: 260, cost: 10, tall: 28 },
    roarer: { slot: 'engine', name: 'Big engine', mass: 2.4, push: 560, cost: 18, tall: 36 },
    fins: { slot: 'fins', name: 'Fins', mass: 0.6, cost: 5, tall: 0 },
  };
  /** The crew's supplies: a day of each weighs SUPPLY and costs a coin. */
  const SUPPLIES = ['air', 'water', 'food'];

  /** A rocket's numbers. A design is { nose, tanks: [top to bottom], engine, engines, fins, supplies: { air, water, food } }. */
  function numbers(design) {
    const d = design || {};
    const tanks = (d.tanks || []).filter(k => PARTS[k] && PARTS[k].slot === 'tank');
    const engine = PARTS[d.engine] && PARTS[d.engine].slot === 'engine' ? d.engine : '';
    const engines = engine ? clamp(1, 3, Math.round(d.engines || 1)) : 0;
    let dry = PARTS.capsule.mass, fuel = 0, cost = 0;
    if (d.nose) { dry += PARTS.nose.mass; cost += PARTS.nose.cost; }
    if (d.fins) { dry += PARTS.fins.mass; cost += PARTS.fins.cost; }
    tanks.forEach(k => { dry += PARTS[k].mass; fuel += PARTS[k].fuel; cost += PARTS[k].cost; });
    if (engine) { dry += engines * PARTS[engine].mass; cost += engines * PARTS[engine].cost; }
    const packed = {};
    SUPPLIES.forEach(k => { packed[k] = clamp(0, 9, Math.round((d.supplies && d.supplies[k]) || 0)); dry += SUPPLY * packed[k]; cost += packed[k]; });
    const days = Math.min(...SUPPLIES.map(k => packed[k]));
    const push = engine ? engines * PARTS[engine].push : 0;
    return {
      dry, fuel, push, cost, engines, tanks: tanks.length, steady: !!d.fins, nose: !!d.nose, packed, days,
      lack: SUPPLIES.find(k => packed[k] === days),                 // what runs out first
      weight: (dry + fuel) * G0,                                   // what the engines must beat to leave the pad
      drag: DRAG * (d.nose ? 1 : BLUNT) * (1 + 0.3 * Math.max(0, engines - 1)),
    };
  }

  // ---- a flight ---------------------------------------------------------------------------------
  // phase: 'fizzle' (too heavy: it rumbles on the pad), 'up' (climbing), 'loop' (lost its way), 'fall'
  // (coming home under its parachute), 'turn' (past the tipping point, turning round), 'down' (falling
  // to the Moon, landing), 'end'. out, at the end: 'moon' (landed), 'bump' (touched the Moon too fast),
  // 'short' (not far enough: home by parachute), 'loop', 'fizzle', or before any flight 'noengine' or 'nofuel'.
  /** A rocket on the pad, about to fly. `land`: the player lands it (with the rocket's own fuel); else the
   *  capsule's landing puffers set it down by themselves. `lean`: which way a finless rocket loses its way. */
  function launch(design, opts) {
    const o = opts || {}, n = numbers(design);
    const w = {
      n, land: !!o.land, t: 0, phase: 'up', x: 0, y: 0, vx: 0, vy: 0, th: 0, om: 0, fuel: n.fuel, burning: true, cut: false,
      best: 0, out: '', spin: o.lean < 0 ? -1 : 1, looped: 0, turned: 0, burn: false, auto: !!o.auto, landing: 0, braking: false, touch: 0,
      chute: false, cutAt: null, overAt: null, empty: false, home: false, homeAt: null, heat: 0,
    };
    if (!n.steady) w.om = 0.15 * w.spin;                       // (a breath of wind at the start sets a finless rocket leaning)
    if (!n.engines) { w.phase = 'end'; w.out = 'noengine'; w.burning = false; return w; }
    if (!n.fuel) { w.phase = 'end'; w.out = 'nofuel'; w.burning = false; return w; }
    if (!n.days) { w.phase = 'end'; w.out = 'nosupplies'; w.burning = false; return w; }
    if (n.push <= n.weight) w.phase = 'fizzle';
    return w;
  }

  /** If the engine went off now, would the rocket coast past the tipping point, and how fast would it be going there?
   *  (The autopilot's quick look ahead, in bigger steps: -1 if it would not get there.) */
  function coast(w) {
    const n = w.n, m = n.dry + w.fuel, h = DT * 4;
    let y = w.y, v = w.vy;
    for (let i = 0; i < 60 / h; i++) {
      if (y >= TIP) return v;
      if (v <= 0) return -1;
      v += pull(y) * h;
      v /= 1 + n.drag * thin(y) / m * Math.abs(v) * h;
      y += v * h;
    }
    return -1;
  }

  /** How hard the autopilot burns on the way down (0 to 1): nothing until the Moon's ground is about as near as it takes to
   *  slow down, then as hard as it takes to touch it at a gentle walking pace. */
  function autopilot(w) {
    const alt = Math.max(0.3, MOON_AT - w.y), most = LAND * GMOON;
    const need = (w.vy * w.vy - 0.8 * 0.8) / (2 * alt) + pull(w.y);
    if (!w.braking && need < 0.7 * most) return 0;
    w.braking = true;
    return clamp(0, 1, need / most);
  }

  /** One small step of the world. */
  function step(w) {
    if (w.phase === 'end') return;
    const n = w.n, m = n.dry + w.fuel, wet = thin(w.y);
    w.t += DT;
    if (w.phase === 'fizzle') {                               // it shakes and roars, and does not budge
      w.fuel = Math.max(0, w.fuel - n.push / VE * DT);
      if (w.t >= FIZZLE || w.fuel <= 0) { w.phase = 'end'; w.out = 'fizzle'; w.burning = false; }
      return;
    }
    let push = 0, brake = 0;
    if (w.phase === 'up' || w.phase === 'loop') {
      if (w.phase === 'loop' && w.burning && w.t - w.looped > LOOP_BURN) w.burning = false;    // (the autopilot switches it off)
      if (w.burning && w.fuel > 0) {
        push = n.push;
        w.fuel = Math.max(0, w.fuel - push / VE * DT);
        if (w.fuel <= 0) w.burning = false;
      }
    }
    w.landing = 0;
    if (w.phase === 'down' && w.turned >= 1) {
      const wants = (w.auto || !w.land) ? autopilot(w) : (w.burn ? 1 : 0);
      if (wants > 0 && w.land && w.fuel <= 0) w.empty = true;
      if (wants > 0 && w.vy > -1.5 && (!w.land || w.fuel > 0)) {
        w.landing = wants;
        brake = wants * m * LAND * GMOON;
        if (w.land) w.fuel = Math.max(0, w.fuel - brake / VE * DT);
      }
    }
    const ax = push * Math.sin(w.th) / m;
    const ay = pull(w.y) + push * Math.cos(w.th) / m - brake / m;      // (on the way down the engine points at the Moon)
    // the rocket turns: the air turns it (in the air), or it is spinning round, or it hangs under its parachute
    const v = Math.hypot(w.vx, w.vy);
    if (w.phase === 'up') {
      const q = wet * v * v;
      if (v > 0.5 && q > 0.01) {
        const away = Math.atan2(w.vx, w.vy), off = Math.atan2(Math.sin(w.th - away), Math.cos(w.th - away));
        const gust = n.steady ? 0.002 * Math.sin(2.7 * w.t) : 0.004 * w.spin;
        const turn = (n.steady ? -STEADY : TIPSY) * q * Math.sin(off) - (n.steady ? 1.6 : 0.3) * Math.sqrt(q) * w.om + gust * q;
        w.om += turn * DT;
        if (!n.steady && Math.abs(off) > 0.9) { w.phase = 'loop'; w.looped = w.t; w.spin = Math.sign(off) || w.spin; }
      }
    }
    if (w.phase === 'loop') w.om = LOOP * w.spin;
    if (w.phase === 'fall') w.om = -w.th * 4;                         // (the capsule hangs heat shield first)
    w.th += w.om * DT;
    // moving; the air pushes back, and a parachute much harder
    w.vx += ax * DT; w.vy += ay * DT;
    const air = w.phase === 'fall' ? (SHIELD + (w.chute ? CHUTE : 0)) * wet : n.drag * (w.phase === 'loop' ? SIDEWAYS : 1) * wet / m;
    if (air > 0) { const k = 1 / (1 + air * Math.hypot(w.vx, w.vy) * DT); w.vx *= k; w.vy *= k; }
    w.x += w.vx * DT; w.y += w.vy * DT;
    if ((w.phase === 'up' || w.phase === 'loop') && w.y > w.best) w.best = w.y;
    if (w.phase !== 'down' && w.phase !== 'turn' && w.y < 0) { w.y = 0; if (w.vy < 0) w.vy = 0; }
    // what happens next
    if (w.phase === 'up') {
      // the engine goes off once the rocket can coast past the tipping point (the air still ahead taken into account), going
      // a little faster than it need: what fuel is left over is for landing (the look ahead only once it might be so)
      // (only for a rocket going straight: one wobbling off its way is no rocket to coast to the Moon in)
      if (w.burning && !w.cut && n.steady && 0.5 * w.vy * w.vy >= climb(w.y) + 0.5 * ARRIVE * ARRIVE && coast(w) >= ARRIVE) {
        w.burning = false; w.cut = true; w.cutAt = w.t;
      }
      if (n.days < TRIP && w.y >= MOON_AT * n.days / TRIP) { w.phase = 'home'; w.homeAt = w.t; w.burning = false; w.home = true; }
      else if (w.y >= TIP) { w.phase = 'turn'; w.overAt = w.t; w.burning = false; w.best = TIP; }
      else if (w.vy <= 0 && w.t > 0.5) { w.phase = 'fall'; w.burning = false; }
    }
    if (w.phase === 'home' && w.t - w.homeAt >= HOME) {               // turned round: a burn sets it on its way home
      w.vy = -(Math.abs(w.vy) + 6); w.vx = 0; w.phase = 'fall';
    }
    if (w.phase === 'loop' && !w.burning && w.vy <= 0) w.phase = 'fall';
    if (w.phase === 'fall') {
      w.heat = wet * (w.vx * w.vx + w.vy * w.vy);                          // the air squashed in front of the heat shield
      if (!w.chute && w.vy < 0 && w.y < CHUTE_AT) w.chute = true;          // (low down, where the air is thick)
      if (w.y <= 0 && w.t > 0.6) { w.y = 0; w.vy = 0; w.vx = 0; w.phase = 'end'; w.out = w.looped ? 'loop' : (w.home ? 'supplies' : 'short'); w.heat = 0; }
    }
    if (w.phase === 'turn') {
      w.turned = Math.min(1, (w.t - w.overAt) / TURN);
      if (w.turned >= 1) w.phase = 'down';
    }
    if (w.phase === 'down' && w.y >= MOON_AT) {
      w.touch = Math.max(0, w.vy);
      w.y = MOON_AT; w.vy = 0; w.vx = 0; w.landing = 0;
      w.phase = 'end'; w.out = w.touch <= SAFE ? 'moon' : 'bump';
    }
    if (w.t > 240 && w.phase !== 'end') { w.phase = 'end'; w.out = w.out || 'short'; }     // (never for ever)
  }

  /** A whole flight, run to its end without watching (the tests; and what a hint is worked out from).
   *  `pilot`: on the way down, 'auto' lands as the autopilot does, 'none' never burns, or a function (w) -> burn. */
  function fly(design, opts) {
    const o = Object.assign({}, opts || {});
    const w = launch(design, { land: o.land, lean: o.lean, auto: o.pilot === 'auto' });
    let downFuel = null, steps = 0, burnt = 0, hottest = 0;
    while (w.phase !== 'end' && steps < 240 / DT + 10) {
      if (w.phase === 'down' && downFuel === null) downFuel = w.fuel;
      if (w.phase === 'down' && typeof o.pilot === 'function') w.burn = !!o.pilot(w);
      if (w.phase === 'down' && o.pilot === 'none') w.burn = false;
      step(w);
      burnt += w.landing;
      hottest = Math.max(hottest, w.heat || 0);
      steps += 1;
    }
    const r = (v, k) => Math.round(v * (k || 100)) / (k || 100);
    return {
      out: w.out, best: r(w.best, 10), far: r(Math.min(1, w.best / TIP)), time: r(w.t, 10), fuelLeft: r(w.fuel), downFuel: downFuel === null ? null : r(downFuel),
      touch: r(w.touch), cutAt: w.cutAt === null ? null : r(w.cutAt, 10), x: r(w.x, 10), burnt: r(burnt * DT, 10), empty: w.empty,
      days: w.n.days, lack: w.n.lack, heat: r(hottest, 10),
    };
  }

  // =============================================================================================
  // THE CHALLENGE: the launch pad, the parts and supplies, the flight, what it teaches, the help
  // =============================================================================================
  let speed = 1;              // how fast a flight is shown, as a share of its own pace (a check makes it quicker)
  const setSpeed = k => { speed = clamp(0.25, 40, Number(k) || 1); return speed; };

  /** The rocket at a level: the parts there are (the youngest pack a lunch box a day; the others pack air, water and food
   *  apiece), how many tanks and engines fit, the most of a supply, the coins (0: none to count), whether the player lands
   *  it, whether the idea is drawn from the start, the gauges and their numbers, and after how many goes Show me is offered. */
  function rocketFor(level) {
    const L = levelOf(level), all = ['nose', 'small', 'big', 'puffer', 'roarer', 'fins'];
    if (L <= 4) return { level: L, band: 'tiny', pad: 1.4, parts: ['nose', 'big', 'roarer', 'fins'], lunch: true, tanks: 2, engines: 1, most: 4, coins: 0, land: false, dashes: true, gauges: false, numbers: false, helpAfter: 2 };
    if (L <= 7) return { level: L, band: 'pick', pad: 1.15, parts: all, lunch: false, tanks: 3, engines: 1, most: 4, coins: 0, land: false, dashes: false, gauges: true, numbers: false, helpAfter: 3 };
    if (L <= 10) return { level: L, band: 'coins', pad: 1, parts: all, lunch: false, tanks: 4, engines: 2, most: 4, coins: 56, land: false, dashes: false, gauges: true, numbers: false, helpAfter: 3 };
    return { level: L, band: 'land', pad: 1, parts: all, lunch: false, tanks: 4, engines: 2, most: 4, coins: 66, land: true, dashes: false, gauges: true, numbers: true, helpAfter: 3 };
  }
  const packOf = s => { const out = {}; SUPPLIES.forEach(k => { out[k] = Math.max(0, Math.round((s && s[k]) || 0)); }); return out; };
  const copyOf = d => ({ nose: !!d.nose, tanks: (d.tanks || []).slice(), engine: d.engine || '', engines: d.engine ? Math.max(1, d.engines || 1) : 0, fins: !!d.fins, supplies: packOf(d.supplies) });
  const blankRocket = () => ({ nose: false, tanks: [], engine: '', engines: 0, fins: false, supplies: packOf() });
  const FULL = () => ({ air: TRIP, water: TRIP, food: TRIP });
  /** The rocket Show me builds (and the idea in dashes): it flies to the Moon at its level, and lands there (the tests fly it).
   *  Where the player lands it, it has a second tank: fuel to spare for a landing a person flies. */
  const shownRocket = how => ({ nose: true, tanks: how && how.land ? ['big', 'small'] : ['big'], engine: 'roarer', engines: 1, fins: true, supplies: FULL() });
  const rocketScore = (tries, showed) => (showed ? 30 : ([100, 80, 65][Math.max(1, tries) - 1] || 50));
  const TINY_NAMES = { big: 'Fuel tank', roarer: 'Engine' };
  const nameOf = (how, part) => (how.band === 'tiny' && TINY_NAMES[part]) || PARTS[part].name;
  const SUPPLY_NAMES = { air: 'Air', water: 'Water', food: 'Food', lunch: 'Lunch box' };

  // ---- what it teaches: an idea, a picture of it, and a sentence for the youngest and one for the rest ----
  const IDEAS = {
    push: { title: 'Action and reaction', small: 'Hot gas rushes down out of the engine, and pushes the rocket up!',
      more: 'The fuel burns very hot, and the hot gas expands and rushes out of the nozzle. Pushing the gas down pushes the rocket up!' },
    oxygen: { title: 'Fuel and oxygen', small: 'A fuel tank. It holds fuel, and oxygen to burn it, because there is no air in space.',
      more: 'A fuel tank holds fuel, and oxygen to burn it, because there is no air in space.' },
    weight: { title: 'Push and weight', small: 'Every part makes the rocket heavier. The engine must push harder than the rocket weighs.',
      more: 'Gravity pulls on every part, every drop of fuel and every snack. The push bar must be longer than the weight bar to lift off.' },
    coast: { title: 'Keep on going', small: 'Engine off, and we keep on going! A moving thing keeps on moving.',
      more: 'Engine off, and we coast on! A moving thing keeps moving until something slows it, and up here there is no air, only the Earth\'s pull.' },
    energy: { title: 'Height into speed', small: 'Now the Moon pulls us in, faster and faster. We must slow down to land.',
      more: 'Past the tipping point the Moon pulls harder than the Earth. Our height turns back into speed, so landing needs a burn to slow down.' },
    heat: { title: 'Heat shield', small: 'Coming home, the air in front of the capsule gets so hot it glows! The heat shield keeps the crew cool.',
      more: 'Coming home, the air squashed in front of the capsule gets hot enough to glow. The heat shield keeps the crew nice and cool.' },
    air: { title: 'Drag', small: 'A pointy nose helps the rocket slip through the air.', more: 'Air pushes back on a moving rocket. That is drag! A pointed nose cone slips through it.' },
    fins: { title: 'Fins', small: 'Fins keep the rocket flying straight, like the feathers on an arrow.', more: 'Fins keep the rocket flying straight, like the feathers on an arrow.' },
    supplies: { title: 'Supplies', small: 'A lunch box with a day of air to breathe, water to drink and food to eat. The trip takes three days!',
      more: 'The crew needs air to breathe, water to drink and food to eat, for every day. The trip to the Moon takes three days, and every supply adds weight.' },
  };
  const LINES = {
    tiny: 'Let us build a rocket and fly to the Moon! Tap the parts at the bottom to fill in the dashes, and pack a lunch box for every day. Then press Launch!',
    pick: 'Let us build a rocket to fly to the Moon! It needs an engine to push it, fuel for the engine, fins to fly straight, and supplies for the crew. Then press Launch!',
    coins: 'Build a rocket to fly to the Moon, with the coins we have. Its push must beat its weight, and it needs fuel and supplies for the trip. Then press Launch!',
    land: 'Build a rocket that can fly to the Moon and land there gently. Keep some fuel for the landing, pack the supplies, and mind the coins. Then press Launch!',
    part: {
      small: 'A small tank: light, but it holds only a little fuel.',
      big: 'A big tank: lots of fuel, but heavy.',
      puffer: 'A little engine: light, but it does not push very hard.',
      roarer: 'A big engine: it pushes hard, but it is heavy.',
    },
    you: 'That is you, in the capsule. All ready for the Moon!',
    has: 'It has one of those already.',
    tanksFull: 'There is no room for another tank.',
    enginesFull: 'There is no room for another engine.',
    packed: 'That is plenty of that already.',
    poor: 'Not enough coins for that. Take something off, or pick something cheaper.',
    noengine: 'A rocket needs an engine to push it up. Pick an engine.',
    nofuel: 'The engine needs fuel to burn. Add a fuel tank.',
    nolunch: 'Wait! The crew needs air, water and food for the trip. Pack a lunch box for every day.',
    noair: 'Wait! The crew needs air to breathe. Pack some air.',
    nowater: 'Wait! The crew needs water to drink. Pack some water.',
    nofood: 'Wait! The crew needs food to eat. Pack some food.',
    count: 'Three, two, one, lift off!',
    tipTiny: 'Look, here comes the Moon!',
    landNow: 'Now land us gently! Hold the Slow down button to fire the engine, and let go when the light turns green.',
    autoland: 'I shall land this one myself. Watch the light: green means slow enough.',
    landed: ['Touchdown! We are on the Moon!', 'Bravo! What a rocket, and what a landing!', 'Good heavens, we made it all the way to the Moon! Do mind the craters.'],
    fizzle: ['The rocket rumbled and shook and puffed out lots of smoke, but it did not go anywhere.', 'Phut! The engine huffed and puffed, but the rocket stayed exactly where it was.'],
    loop: ['Wheee! Without fins, the rocket wobbled, then looped the loop, round and round.', 'Up it went, then it wiggled, and wobbled, and turned a somersault in the sky!'],
    short: ['Up and up it went, then the fuel ran out, and down it came again.', 'So close! It ran out of puff, and the capsule came gently back home.'],
    home: ['The crew opened the cupboard, and it was nearly empty! Mission control called them home.', 'Uh oh, the cupboard was nearly bare! The crew turned the rocket round for home.'],
    bump: ['Bump! We landed a little too fast, and bounced.', 'Boing! The rocket touched the Moon too fast, and bounced right over a crater.'],
    spot: {
      cactus: 'Out popped the parachute, and the capsule floated down, right into a cactus. Ouch!',
      dune: 'Out popped the parachute, and the capsule floated down onto a soft sand dune. Plop!',
      saucer: 'Out popped the parachute, and the capsule landed on the Little Green Men\'s saucer. Bonk!',
      pad: 'Out popped the parachute, and the capsule landed right back on the launch pad. How tidy!',
    },
    offer: 'Shall I show you a rocket that flies? Tap the sparkly button.',
    showing: 'Like this: a nose cone, the capsule, a big fuel tank, a big engine, fins, and three days of supplies.',
    showingLand: 'Like this: a nose cone, the capsule, a big tank and a small one, a big engine, fins, and three days of supplies.',
    idea: 'Here is one idea, in dashes. Fill them in.',
  };
  // after every flight, a flight report: the idea that made it work, or that it was missing, said kindly
  const RAN_OUT = { air: 'air', water: 'water', food: 'food', lunch: 'lunch boxes' };
  const FOR = { air: 'a breath of fresh air', water: 'a drink', food: 'a sandwich', lunch: 'a picnic' };
  const DAY = { 1: 'one', 2: 'two' };
  const REPORT = {
    moon: {
      small: [['push', 'Flight report: hot gas pushed down, so the rocket went up, all the way to the Moon!'],
        ['fins', 'Flight report: the fins kept it straight, and the crew had lunch every day. A perfect trip!']],
      more: [['weight', 'Flight report: push beat weight, the fins kept it straight, and the fuel gave it speed and height enough to reach the Moon.'],
        ['coast', 'Flight report: the engine was off for most of the way, and we coasted on. A moving rocket keeps on moving!'],
        ['push', 'Flight report: the engines threw hot gas down, so the rocket went up. Action and reaction, all the way to the Moon!']],
      land: [['energy', 'Flight report: falling to the Moon, our height turned into speed, and a burn at just the right moment slowed us down. A perfect landing!']],
    },
    fizzle: ['weight', 'Flight report: the rocket weighed more than its engines could push. Weight beat thrust! Try a bigger engine, or less to carry.'],
    loop: ['fins', 'Flight report: without fins, the air spun the rocket round. Fins keep it straight, like the feathers on an arrow.'],
    nose: ['air', 'Flight report: the air pushed back hard on its flat top. That is drag! A pointed nose cone slips through.'],
    fuel: ['energy', 'Flight report: the fuel ran out too soon. The fuel\'s energy becomes speed and height, so more fuel goes further.'],
    engine: ['weight', 'Flight report: it climbed too slowly, and the Earth\'s pull tugged on it all the while. A stronger engine climbs faster and wastes less fuel.'],
    more: ['energy', 'Flight report: not enough fuel to get there. It needs more fuel, and an engine strong enough to lift it.'],
    fast: ['energy', 'Flight report: falling to the Moon, our height turned into speed, and we did not slow down enough. Burn a little sooner!'],
    dry: ['energy', 'Flight report: there was no fuel left to slow us down, so we bumped. Keep some fuel for the landing.'],
  };
  /** The report for a crew that ran short: what ran out, and on which day. */
  const ranShort = (kind, day) => ['supplies', `Flight report: the crew ran out of ${RAN_OUT[kind]} on day ${DAY[day]}, so they came home for ${FOR[kind]}! ` +
    (kind === 'lunch' ? 'The trip takes three days, so pack three lunch boxes.' : 'The trip takes three days, so pack three of each.')];
  const SPOTS = ['cactus', 'dune', 'saucer', 'pad'];

  /** What would have got a rocket that fell short to the Moon: the first of a nose cone, another tank, a bigger engine that
   *  does it (within the coins there are, with the supplies for the whole trip); 'more' if one change is not enough. */
  function adviseShort(design, how) {
    const full = d => { const e = copyOf(d); SUPPLIES.forEach(k => { e.supplies[k] = Math.max(e.supplies[k], TRIP); }); return e; };
    const works = d => { const e = full(d); return (!how.coins || numbers(e).cost <= how.coins) && fly(e, { land: how.land, pilot: 'auto' }).out === 'moon'; };
    if (!design.nose && how.parts.includes('nose')) { const d = copyOf(design); d.nose = true; if (works(d)) return 'nose'; }
    if (design.tanks.length < how.tanks) {
      for (const k of ['big', 'small']) {
        if (!how.parts.includes(k)) continue;
        const d = copyOf(design); d.tanks.push(k);
        if (works(d)) return 'fuel';
      }
    }
    if (design.engine === 'puffer' && how.parts.includes('roarer')) { const d = copyOf(design); d.engine = 'roarer'; if (works(d)) return 'engine'; }
    return 'more';
  }
  /** The report for how a flight ended: [the idea, the line]. */
  function reportFor(out, how, design, world, rng) {
    const tiny = how.band === 'tiny';
    if (out === 'moon') {
      const pile = how.land && world && !world.auto ? REPORT.moon.land : (tiny ? REPORT.moon.small : REPORT.moon.more);
      return pile[Math.floor((rng || Math.random)() * pile.length) % pile.length];
    }
    if (out === 'fizzle') return REPORT.fizzle;
    if (out === 'loop') return REPORT.loop;
    if (out === 'supplies') return ranShort(how.lunch ? 'lunch' : numbers(design).lack, clamp(1, 2, numbers(design).days));
    if (out === 'bump') return world && world.empty ? REPORT.dry : REPORT.fast;
    return REPORT[adviseShort(design, how)];
  }

  /** Every line the challenge can say at a level (for the voice to make ahead, and for the tests). */
  function linesFor(level) {
    const how = rocketFor(level), tiny = how.band === 'tiny', say = id => IDEAS[id][tiny ? 'small' : 'more'];
    const kinds = how.lunch ? ['lunch'] : SUPPLIES;
    const short = tiny ? [] : ['nose', 'fuel', 'engine', 'more'].map(k => REPORT[k][1]);
    return [LINES[how.band]].concat(
      ['air', 'oxygen', 'push', 'fins', 'supplies', 'coast', 'heat'].map(say), tiny ? [] : [say('weight'), say('energy')],
      tiny ? [] : Object.values(LINES.part),
      [LINES.you, LINES.has, LINES.tanksFull, LINES.packed], how.engines > 1 ? [LINES.enginesFull] : [], how.coins ? [LINES.poor] : [],
      [LINES.noengine, LINES.nofuel], how.lunch ? [LINES.nolunch] : [LINES.noair, LINES.nowater, LINES.nofood], [LINES.count],
      tiny ? [LINES.tipTiny] : [], how.land ? [LINES.landNow, LINES.autoland] : [],
      LINES.landed, LINES.loop, LINES.home, Object.values(LINES.spot), tiny ? [] : LINES.fizzle.concat(LINES.short), how.land ? LINES.bump : [],
      (tiny ? REPORT.moon.small : REPORT.moon.more).map(r => r[1]), how.land ? REPORT.moon.land.map(r => r[1]) : [],
      [REPORT.loop[1]], tiny ? [] : [REPORT.fizzle[1]], short, how.land ? [REPORT.fast[1], REPORT.dry[1]] : [],
      kinds.flatMap(k => [1, 2].map(day => ranShort(k, day)[1])),
      [LINES.offer, how.land ? LINES.showingLand : LINES.showing, LINES.idea]);
  }

  /** Lines said in turn from a shuffled pile, never the same one twice running. */
  function deck(lines, rng) {
    let pile = [], last = null;
    return () => {
      if (!pile.length) {
        pile = lines.slice();
        for (let i = pile.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pile[i], pile[j]] = [pile[j], pile[i]]; }
        if (pile.length > 1 && pile[0] === last) pile.push(pile.shift());
      }
      last = pile.shift();
      return last;
    };
  }

  // ---- the picture: 600 x 720 of its own units, drawn to fit ----------------------------------------
  const VW = 600, VH = 720, PAD_Y = 652, CRUISE = 470, BODY = 60;
  const INK = {
    body: '#f2ede3', band: '#2bb3a3', nose: '#ef4b3f', stripe: '#ff9f43', rim: '#d0894a', fin: '#e8473c',
    glass: '#14223f', fuel: '#5ee07a', mount: '#3a414c', pad: '#4a525e', shield: '#7a4a22',
  };
  const shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16), f = v => clamp(0, 255, Math.round(v * k));
    return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
  };
  /** A rounded box. */
  function box(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  /** Paint as a round thing is lit from the left: dark at the edges, bright a third of the way across. */
  function round(c, x, w, ink) {
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, shade(ink, 0.66)); g.addColorStop(0.32, shade(ink, 1.12)); g.addColorStop(0.62, ink); g.addColorStop(1, shade(ink, 0.58));
    return g;
  }

  /** Where everything goes on a rocket, from its bottom (0) upwards (less than 0): its stack of parts, the engines'
   *  height, and its top. */
  function layout(design) {
    const d = design || {}, segs = [];
    const engine = PARTS[d.engine] && PARTS[d.engine].slot === 'engine' ? d.engine : '';
    const tall = engine ? PARTS[engine].tall + 6 : 0;
    let y = -tall;
    const tanks = (d.tanks || []).filter(k => PARTS[k]);
    for (let i = tanks.length - 1; i >= 0; i--) { const h = PARTS[tanks[i]].tall; segs.push({ kind: 'tank', part: tanks[i], i, y0: y - h, y1: y }); y -= h; }
    segs.push({ kind: 'capsule', part: 'capsule', y0: y - PARTS.capsule.tall, y1: y }); y -= PARTS.capsule.tall;
    if (d.nose) { segs.push({ kind: 'nose', part: 'nose', y0: y - PARTS.nose.tall, y1: y }); y -= PARTS.nose.tall; }
    return { segs, engine, engines: engine ? Math.max(1, d.engines || 1) : 0, tall, top: y, low: segs[0] };
  }
  /** Where each engine's bell sits across the bottom, and how wide its mouth is. */
  function bells(lay) {
    if (!lay.engine) return [];
    const big = lay.engine === 'roarer', mouth = big ? 46 : 34, n = lay.engines;
    return Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * (mouth + 4), mouth, neck: big ? 28 : 22, tall: PARTS[lay.engine].tall }));
  }

  /** The agent in the capsule's round window: the player's own drawing, with its hat (as the expedition draws it). */
  function agentIn(c, look, r, t) {
    if (!look || !look.art || !window.Doodle) {
      c.font = `${Math.round(r * 1.2)}px system-ui, "Segoe UI Emoji", "Noto Color Emoji", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('🙂', 0, r * 0.1);
      return;
    }
    try {
      const art = look.art, size = r * 3.1, k = size / 100;
      const at = [-size / 2, -r * 0.45 - art.hat[1] * k + (look.hat ? 10 * k : 0), size];
      window.Doodle.paint(c, art.drawing, { at, kind: 'float', t, free: true });
      if (look.hat && window.QuestBook && typeof window.QuestBook.drawHat === 'function') {
        const m = window.Doodle.MOVES && window.Doodle.MOVES.float ? window.Doodle.MOVES.float(t) : { dx: 0, dy: 0, rot: 0 };
        c.save();
        c.translate(at[0], at[1]);
        c.translate((50 + m.dx) * k, (56 + m.dy) * k); c.rotate(m.rot || 0); c.translate(-50 * k, -56 * k);
        c.translate(art.hat[0] * k, art.hat[1] * k); c.scale(k * art.size, k * art.size);
        window.QuestBook.drawHat(c, look.hat, t);
        c.restore();
      }
    } catch (e) { /* the window without them */ }
  }

  /** One part, drawn: the middle of the rocket at x = 0, from y0 down to y1. `fill`: how full a tank is. */
  function partAt(c, seg, o) {
    const { y0, y1 } = seg, h = y1 - y0, half = BODY / 2;
    if (seg.kind === 'nose') {
      c.fillStyle = round(c, -half, BODY, INK.nose);
      c.beginPath(); c.moveTo(-half, y1); c.bezierCurveTo(-half, y0 + h * 0.35, -half * 0.35, y0 + 2, 0, y0); c.bezierCurveTo(half * 0.35, y0 + 2, half, y0 + h * 0.35, half, y1); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(-half * 0.38, y0 + h * 0.6, 4, h * 0.22, 0.25, 0, 7); c.fill();
      c.fillStyle = '#ffd166'; c.beginPath(); c.arc(0, y0 + 1, 4.5, 0, 7); c.fill();
      return;
    }
    c.fillStyle = round(c, -half, BODY, INK.body);
    box(c, -half, y0, BODY, h, 5); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = 1.2; c.stroke();
    if (seg.kind === 'capsule') {
      c.fillStyle = round(c, -half, BODY, INK.band);
      c.fillRect(-half, y0 + 3, BODY, 6); c.fillRect(-half, y1 - 9, BODY, 6);
      const cy = (y0 + y1) / 2, r = 17;
      c.fillStyle = '#8d97a6'; c.beginPath(); c.arc(0, cy, r + 4, 0, 7); c.fill();
      c.save();
      c.beginPath(); c.arc(0, cy, r, 0, 7); c.clip();
      const g = c.createRadialGradient(-5, cy - 6, 2, 0, cy, r);
      g.addColorStop(0, '#2d4a7a'); g.addColorStop(1, INK.glass);
      c.fillStyle = g; c.fillRect(-r, cy - r, r * 2, r * 2);
      c.translate(0, cy);
      agentIn(c, o.look, r, o.t || 0);
      c.restore();
      c.fillStyle = 'rgba(255,255,255,0.4)'; c.beginPath(); c.ellipse(-7, cy - 8, 6, 3, -0.6, 0, 7); c.fill();
      return;
    }
    // a tank: its bands, and a window to see how much fuel is in it
    const big = seg.part === 'big';
    c.fillStyle = round(c, -half, BODY, INK.stripe);
    (big ? [0.22, 0.7] : [0.42]).forEach(f => c.fillRect(-half, y0 + h * f, BODY, 8));
    const wx = half - 14, wy = y0 + 7, wh = h - 14, full = clamp(0, 1, o.fill === undefined ? 1 : o.fill);
    c.fillStyle = '#20252d'; box(c, wx, wy, 8, wh, 3); c.fill();
    if (full > 0) { c.fillStyle = full > 0.25 ? INK.fuel : '#ffcf4d'; box(c, wx + 1.5, wy + 1.5 + (wh - 3) * (1 - full), 5, (wh - 3) * full, 2); c.fill(); }
    if (big) {                                              // the Society's moon, painted on
      c.fillStyle = '#fff6d6'; c.beginPath(); c.arc(-8, y0 + h * 0.47, 9, 0, 7); c.fill();
      c.fillStyle = INK.body; c.beginPath(); c.arc(-4, y0 + h * 0.44, 8, 0, 7); c.fill();
    }
  }

  function finsAt(c, lay, front) {
    const low = lay.low, h = low.y1 - low.y0, half = BODY / 2, foot = 0;
    if (!front) {
      [-1, 1].forEach(side => {
        c.fillStyle = round(c, side < 0 ? -half - 32 : half, 32, INK.fin);
        c.beginPath();
        c.moveTo(side * half, low.y1 - Math.min(h * 0.75, 50));
        c.quadraticCurveTo(side * (half + 30), low.y1 - 12, side * (half + 32), foot);
        c.lineTo(side * (half + 20), foot);
        c.lineTo(side * half, low.y1 + 2);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1.2; c.stroke();
      });
      return;
    }
    c.fillStyle = shade(INK.fin, 0.82);                     // the fin that faces us, edge on
    box(c, -3.5, low.y1 - Math.min(h * 0.6, 40), 7, Math.min(h * 0.6, 40) + 6, 3); c.fill();
  }

  function enginesAt(c, lay, flame, t) {
    if (!lay.engine) return;
    const top = -lay.tall;
    c.fillStyle = INK.mount; box(c, -BODY * 0.44, top, BODY * 0.88, 7, 2); c.fill();
    bells(lay).forEach(b => {
      if (flame > 0.02) flameAt(c, b.x, 0, b.mouth, flame, t + b.x);
      c.fillStyle = round(c, b.x - b.mouth / 2, b.mouth, lay.engine === 'roarer' ? '#4a5260' : '#6b7482');
      c.beginPath(); c.moveTo(b.x - b.neck / 2, top + 6); c.lineTo(b.x + b.neck / 2, top + 6);
      c.quadraticCurveTo(b.x + b.neck / 2, -b.tall * 0.35, b.x + b.mouth / 2, 0); c.lineTo(b.x - b.mouth / 2, 0);
      c.quadraticCurveTo(b.x - b.neck / 2, -b.tall * 0.35, b.x - b.neck / 2, top + 6); c.fill();
      c.fillStyle = INK.rim; c.beginPath(); c.ellipse(b.x, 0, b.mouth / 2, 3.2, 0, 0, 7); c.fill();
      if (lay.engine === 'roarer') { c.fillStyle = '#d64545'; c.fillRect(b.x - b.neck / 2 - 1, top + 9, b.neck + 2, 4); }
    });
  }

  /** The hot gas out of an engine: `power` 0 to 1 (more than 1: roaring). */
  function flameAt(c, x, y, mouth, power, t) {
    const long = (30 + 90 * Math.min(1.6, power)) * (0.9 + 0.1 * Math.sin(t * 47)), wide = mouth * (0.7 + 0.15 * Math.sin(t * 31));
    [['rgba(255,80,40,0.85)', 1], ['rgba(255,170,40,0.95)', 0.72], ['rgba(255,245,200,1)', 0.38]].forEach(([ink, f]) => {
      c.fillStyle = ink;
      c.beginPath(); c.moveTo(x - wide / 2 * f, y - 2);
      c.quadraticCurveTo(x - wide * 0.62 * f, y + long * 0.45 * f, x, y + long * f);
      c.quadraticCurveTo(x + wide * 0.62 * f, y + long * 0.45 * f, x + wide / 2 * f, y - 2); c.fill();
    });
  }

  /** A parachute over the top. */
  function chuteAt(c, top, open) {
    const w = 120 * open, h = 66 * open, y = top - 70 - 30 * open;
    c.strokeStyle = 'rgba(240,240,240,0.8)'; c.lineWidth = 1.4;
    [-1, -0.33, 0.33, 1].forEach(f => { c.beginPath(); c.moveTo(0, top + 4); c.lineTo(f * w / 2, y); c.stroke(); });
    ['#ff5a5f', '#ffffff', '#ff5a5f', '#ffffff', '#ff5a5f'].forEach((ink, i) => {
      const a0 = Math.PI + i * Math.PI / 5, a1 = a0 + Math.PI / 5;
      c.fillStyle = ink; c.beginPath(); c.moveTo(0, y); c.ellipse(0, y, w / 2, h, 0, a0, a1); c.closePath(); c.fill();
    });
  }
  /** The heat shield under a capsule coming home, and the air squashed in front of it, glowing as hot as it is (0 to 1). */
  function shieldAt(c, glow, t) {
    if (glow > 0.02) {
      const g = c.createRadialGradient(0, 10, 4, 0, 14, 30 + 50 * glow);
      g.addColorStop(0, `rgba(255,240,180,${(0.95 * glow).toFixed(3)})`); g.addColorStop(0.35, `rgba(255,140,40,${(0.8 * glow).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,60,20,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(0, 16, 34 + 40 * glow, 26 + 40 * glow, 0, 0, 7); c.fill();
      c.strokeStyle = `rgba(255,220,170,${(0.6 * glow).toFixed(3)})`; c.lineWidth = 2;
      [-1, 1].forEach(side => { for (let i = 0; i < 2; i++) { const s = 0.5 + 0.5 * Math.sin(t * 9 + i * 2); c.beginPath(); c.moveTo(side * (14 + i * 10), 26 + i * 6); c.quadraticCurveTo(side * (40 + 8 * s), 6, side * (44 + i * 8), -30 - 10 * s); c.stroke(); } });
    }
    c.fillStyle = round(c, -BODY / 2 - 3, BODY + 6, INK.shield);
    c.beginPath(); c.moveTo(-BODY / 2 - 3, 0); c.quadraticCurveTo(0, 18, BODY / 2 + 3, 0); c.closePath(); c.fill();
  }

  /** A whole rocket, standing with the middle of its bottom at (x, base), k as big. `o`: { t, look, fill: [for each tank,
   *  top to bottom], flame (0..), ghost (a design: the parts it has and this one has not, in dashes), chute (0..1), tilt,
   *  shield + glow (a capsule coming home) }. Returns where its parts are, for a finger: [{ kind, i, x0, y0, x1, y1 }]. */
  function rocketAt(c, design, x, base, k, o) {
    const ghost = o.ghost ? merged(design, o.ghost) : null, lay = layout(ghost || design);
    const solid = seg => !ghost || has(design, seg);
    const hit = [];
    c.save();
    c.translate(x, base);
    c.scale(k, k);
    if (o.tilt) { const mid = lay.top / 2; c.translate(0, mid); c.rotate(o.tilt); c.translate(0, -mid); }
    if (o.chute) chuteAt(c, lay.top, o.chute);
    if (o.shield) shieldAt(c, o.glow || 0, o.t || 0);
    const dashed = fn => { c.save(); c.globalAlpha = 0.9; c.setLineDash([7, 6]); c.lineWidth = 2.4; c.strokeStyle = '#ffe9a8'; c.fillStyle = 'rgba(255,233,168,0.08)'; fn(); c.restore(); };
    // fins behind, the engines, the stack, the fin in front
    if (design.fins) finsAt(c, lay, false);
    else if (ghost && ghost.fins) dashed(() => { [-1, 1].forEach(side => { c.beginPath(); c.moveTo(side * BODY / 2, lay.low.y1 - 44); c.quadraticCurveTo(side * (BODY / 2 + 30), lay.low.y1 - 12, side * (BODY / 2 + 32), 0); c.lineTo(side * (BODY / 2 + 20), 0); c.lineTo(side * BODY / 2, lay.low.y1 + 2); c.closePath(); c.fill(); c.stroke(); }); });
    if (design.engine) enginesAt(c, lay, o.flame || 0, o.t || 0);
    else if (ghost && ghost.engine) dashed(() => bells(lay).forEach(b => { c.beginPath(); c.moveTo(b.x - b.neck / 2, -lay.tall + 4); c.lineTo(b.x + b.neck / 2, -lay.tall + 4); c.lineTo(b.x + b.mouth / 2, 0); c.lineTo(b.x - b.mouth / 2, 0); c.closePath(); c.fill(); c.stroke(); }));
    const fills = o.fill || [];
    lay.segs.forEach(seg => {
      if (solid(seg)) partAt(c, seg, { look: o.look, t: o.t, fill: seg.kind === 'tank' ? fills[seg.i] : undefined });
      else dashed(() => { if (seg.kind === 'nose') { c.beginPath(); c.moveTo(-BODY / 2, seg.y1); c.quadraticCurveTo(-BODY / 2, seg.y0, 0, seg.y0); c.quadraticCurveTo(BODY / 2, seg.y0, BODY / 2, seg.y1); c.closePath(); } else box(c, -BODY / 2, seg.y0, BODY, seg.y1 - seg.y0, 5); c.fill(); c.stroke(); });
    });
    if (design.fins) finsAt(c, lay, true);
    c.restore();
    // where the parts are, on the picture (for a finger: the rocket is not tilted while it is being built)
    const X = v => x + v * k, Y = v => base + v * k;
    lay.segs.forEach(seg => { if (solid(seg)) hit.push({ kind: seg.kind, i: seg.i, x0: X(-BODY / 2), y0: Y(seg.y0), x1: X(BODY / 2), y1: Y(seg.y1) }); });
    if (design.engine) hit.push({ kind: 'engine', x0: X(-BODY * 0.8), y0: Y(-lay.tall), x1: X(BODY * 0.8), y1: Y(0) });
    if (design.fins) [-1, 1].forEach(side => hit.push({ kind: 'fins', x0: X(side < 0 ? -BODY / 2 - 34 : BODY / 2), y0: Y(lay.low.y1 - 44), x1: X(side < 0 ? -BODY / 2 : BODY / 2 + 34), y1: Y(0) }));
    return { hit, top: base + lay.top * k, tall: -lay.top * k };
  }
  /** A design with what an idea has and it has not (the idea's tanks, if it has none). */
  function merged(design, idea) {
    const d = copyOf(design);
    if (idea.nose) d.nose = true;
    if (idea.fins) d.fins = true;
    if (!d.engine && idea.engine) { d.engine = idea.engine; d.engines = idea.engines || 1; }
    if (!d.tanks.length) d.tanks = idea.tanks.slice();
    return d;
  }
  function has(design, seg) {
    if (seg.kind === 'nose') return !!design.nose;
    if (seg.kind === 'tank') return design.tanks.length > 0;
    return true;
  }
  /** A day of one of the crew's supplies, about s tall, its middle at (x, y): a bottle of air, water, an apple; or a lunch box. */
  function supplyAt(c, kind, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s / 40, s / 40);
    if (kind === 'air') {
      c.fillStyle = round(c, -9, 18, '#7cc7ff'); box(c, -9, -13, 18, 30, 7); c.fill();
      c.fillStyle = '#39424e'; c.fillRect(-4, -19, 8, 7); c.fillRect(-8, -20, 16, 3);
      c.fillStyle = '#fff'; c.font = 'bold 11px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('O2', 0, 3);
    } else if (kind === 'water') {
      c.fillStyle = '#4fa3ff'; c.beginPath(); c.moveTo(0, -18); c.bezierCurveTo(6, -8, 14, -1, 14, 7); c.arc(0, 7, 14, 0, Math.PI); c.bezierCurveTo(-14, -1, -6, -8, 0, -18); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.ellipse(-5, 6, 3, 6, 0.3, 0, 7); c.fill();
    } else if (kind === 'food') {
      c.fillStyle = round(c, -15, 30, '#e8473c'); c.beginPath(); c.arc(-6, 4, 11, 0, 7); c.arc(6, 4, 11, 0, 7); c.fill();
      c.strokeStyle = '#6b4423'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -6); c.lineTo(2, -15); c.stroke();
      c.fillStyle = '#4caf50'; c.beginPath(); c.ellipse(8, -13, 7, 3.5, -0.4, 0, 7); c.fill();
    } else {
      c.fillStyle = round(c, -18, 36, '#ffb347'); box(c, -18, -8, 36, 24, 6); c.fill();
      c.strokeStyle = '#c47a1e'; c.lineWidth = 3; c.beginPath(); c.arc(0, -8, 9, Math.PI, 0); c.stroke();
      supplyAt(c, 'air', -10, 4, 14); supplyAt(c, 'water', 0, 5, 13); supplyAt(c, 'food', 10, 5, 13);
    }
    c.restore();
  }
  function arrow(c, x0, y0, x1, y1, ink, wide) {
    const a = Math.atan2(y1 - y0, x1 - x0), head = wide * 2.8;
    c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = wide; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - Math.cos(a) * head * 0.7, y1 - Math.sin(a) * head * 0.7); c.stroke();
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - Math.cos(a - 0.5) * head, y1 - Math.sin(a - 0.5) * head); c.lineTo(x1 - Math.cos(a + 0.5) * head, y1 - Math.sin(a + 0.5) * head); c.closePath(); c.fill();
  }
  function word(c, text, x, y, ink) { c.fillStyle = ink || '#fff'; c.font = 'bold 12px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y); }
  const MINI = { nose: true, tanks: ['big'], engine: 'roarer', engines: 1, fins: true };
  /** The picture of an idea, 160 x 100. */
  function ideaAt(c, id, t) {
    c.fillStyle = '#0f1726'; c.fillRect(0, 0, 160, 100);
    if (id === 'push') {
      rocketAt(c, MINI, 80, 62, 0.24, { t, flame: 0.7 });
      arrow(c, 122, 62, 122, 12, '#7cc7ff', 4); word(c, 'up', 140, 30, '#7cc7ff');
      arrow(c, 42, 66, 42, 96, '#ff9f43', 4); word(c, 'gas', 22, 80, '#ff9f43');
    } else if (id === 'weight') {
      rocketAt(c, MINI, 80, 70, 0.24, { t, flame: 0.7 });
      arrow(c, 36, 88, 36, 10, '#ff9f43', 5); word(c, 'push', 36, 96, '#ff9f43');
      arrow(c, 124, 30, 124, 82, '#aab4c0', 5); word(c, 'weight', 124, 94, '#aab4c0');
    } else if (id === 'coast') {
      c.save(); c.translate(84, 52); c.rotate(0.5); rocketAt(c, MINI, 0, 26, 0.24, { t }); c.restore();
      c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2; c.setLineDash([3, 6]);
      [-10, 0, 10].forEach(d => { c.beginPath(); c.moveTo(60 + d - 30, 96); c.lineTo(78 + d - 10, 70); c.stroke(); });
      c.setLineDash([]); arrow(c, 112, 22, 134, 2, '#7cc7ff', 3);
    } else if (id === 'energy') {
      c.fillStyle = '#b9b9b9'; c.fillRect(0, 88, 160, 12);
      [0, 1, 2, 3, 4].forEach(i => { const f = i / 4; c.fillStyle = `rgba(255,255,255,${0.3 + 0.15 * i})`; c.beginPath(); c.arc(30 + 60 * f, 12 + 64 * f * f, 3 + i, 0, 7); c.fill(); });
      arrow(c, 18, 70, 18, 16, '#7cc7ff', 3); word(c, 'height', 36, 92, '#3a414c');
      rocketAt(c, MINI, 122, 84, 0.2, { t, flame: 0.45 }); word(c, 'speed', 122, 8, '#ff9f43');
    } else if (id === 'heat') {
      rocketAt(c, { tanks: [], engine: '', fins: false }, 80, 58, 0.62, { t, look: null, shield: true, glow: 0.9 });
    } else if (id === 'air') {
      c.save(); c.translate(46, 82); c.scale(0.75, 0.75); partAt(c, { kind: 'nose', y0: -70, y1: -6 }, {}); c.restore();
      c.strokeStyle = 'rgba(160,210,255,0.8)'; c.lineWidth = 2;
      [-1, 1].forEach(s => { c.beginPath(); c.moveTo(46 + s * 4, 4); c.quadraticCurveTo(46 + s * 30, 40, 46 + s * 28, 96); c.stroke(); });
      c.fillStyle = INK.body; c.fillRect(102, 40, 44, 50);
      c.strokeStyle = 'rgba(255,140,120,0.85)';
      [0, 1, 2].forEach(i => { c.beginPath(); c.arc(112 + i * 12, 28, 7, 0.3, Math.PI * 1.8); c.stroke(); });
      word(c, '✓', 46, 92, '#3ddc84'); word(c, '✗', 124, 96, '#ff5a5f');
    } else if (id === 'fins') {
      c.strokeStyle = '#c8a27a'; c.lineWidth = 3; c.beginPath(); c.moveTo(18, 40); c.lineTo(142, 18); c.stroke();
      c.fillStyle = '#c8ccd2'; c.beginPath(); c.moveTo(150, 16); c.lineTo(138, 12); c.lineTo(140, 24); c.fill();
      c.fillStyle = '#ef4b3f'; [[18, 40], [28, 38]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 12, y - 2); c.lineTo(x + 2, y - 12); c.fill(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 12, y - 2); c.lineTo(x + 4, y + 9); c.fill(); });
      c.save(); c.translate(80, 98); c.scale(0.5, 0.5); finsAt(c, { low: { y0: -96, y1: -36 } }, false); c.fillStyle = round(c, -BODY / 2, BODY, INK.body); c.fillRect(-BODY / 2, -96, BODY, 60); finsAt(c, { low: { y0: -96, y1: -36 } }, true); c.restore();
    } else if (id === 'supplies') {
      [['air', 32], ['water', 80], ['food', 128]].forEach(([k, x]) => { supplyAt(c, k, x, 40, 40); [0, 1, 2].forEach(d => { c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(x - 12 + d * 12, 82, 4, 0, 7); c.fill(); }); });
    } else if (id === 'oxygen') {
      c.save(); c.translate(52, 50); partAt(c, { kind: 'tank', part: 'big', y0: -40, y1: 40 }, { fill: 1 }); c.restore();
      c.fillStyle = '#ff9f43'; c.beginPath(); c.arc(42, 34, 8, 0, 7); c.fill(); word(c, 'fuel', 42, 34, '#3a2a10');
      c.fillStyle = '#7cc7ff'; c.beginPath(); c.arc(54, 62, 9, 0, 7); c.fill(); word(c, 'O2', 54, 62, '#10243a');
      arrow(c, 92, 50, 116, 50, '#ffd23f', 3);
      c.save(); c.translate(136, 74); c.rotate(Math.PI); flameAt(c, 0, 0, 22, 0.3, t); c.restore();
    }
  }

  // ---- the places around it --------------------------------------------------------------------------
  const seededRng = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const STARS = (function () { const R = seededRng(4242); return Array.from({ length: 150 }, () => ({ x: R() * VW, y: R() * VH * 2, r: 0.5 + R() * 1.4, a: 0.35 + R() * 0.65, tw: R() * 6 })); })();
  const borrowed = new Map();
  /** A Cryptid Corner place, painted once (800 x 600), or null where there is none to borrow. */
  function backdrop(place, when) {
    const key = place + '|' + when;
    if (borrowed.has(key)) return borrowed.get(key);
    let sheet = null;
    try {
      const S = window.Cryptid && window.Cryptid.scene;
      if (S && typeof document !== 'undefined') { sheet = document.createElement('canvas'); sheet.width = S.W; sheet.height = S.H; S.back(sheet.getContext('2d'), place, when); }
    } catch (e) { sheet = null; }
    borrowed.set(key, sheet);
    return sheet;
  }
  /** One of the professor's friends, if CryptidFriends knows them (nothing, where it does not yet). */
  function friend(c, id, x, feet, h, t) {
    try { if (window.CryptidFriends) return window.CryptidFriends.draw(c, id, x, feet, h, t, 'portrait'); } catch (e) { /* the picture without them */ }
    return null;
  }
  function earthAt(c, x, y, r) {
    if (r < 1) return;
    c.save();
    const glow = c.createRadialGradient(x, y, r * 0.9, x, y, r * 1.18);
    glow.addColorStop(0, 'rgba(120,190,255,0.45)'); glow.addColorStop(1, 'rgba(120,190,255,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(x, y, r * 1.18, 0, 7); c.fill();
    c.beginPath(); c.arc(x, y, r, 0, 7); c.clip();
    const sea = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    sea.addColorStop(0, '#4fa3ff'); sea.addColorStop(1, '#1b4f9c');
    c.fillStyle = sea; c.fillRect(x - r, y - r, r * 2, r * 2);
    c.fillStyle = '#5fbf6a';
    [[-0.35, -0.2, 0.32, 0.22, 0.4], [0.3, 0.15, 0.26, 0.34, -0.3], [-0.05, 0.55, 0.4, 0.14, 0.1]].forEach(([dx, dy, rx, ry, a]) => { c.beginPath(); c.ellipse(x + dx * r, y + dy * r, rx * r, ry * r, a, 0, 7); c.fill(); });
    c.fillStyle = '#e6c07a'; c.beginPath(); c.ellipse(x + 0.22 * r, y + 0.05 * r, 0.12 * r, 0.1 * r, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.7)';
    [[-0.5, -0.55, 0.3, 0.06], [0.1, -0.3, 0.36, 0.05], [0.4, 0.6, 0.3, 0.05]].forEach(([dx, dy, rx, ry]) => { c.beginPath(); c.ellipse(x + dx * r, y + dy * r, rx * r, ry * r, 0.2, 0, 7); c.fill(); });
    c.restore();
  }
  const CRATERS = [[-0.4, -0.3, 0.18], [0.25, -0.45, 0.12], [0.35, 0.2, 0.22], [-0.2, 0.35, 0.14], [0.05, -0.05, 0.08], [-0.6, 0.15, 0.1], [0.62, -0.1, 0.09]];
  function moonAt(c, x, y, r) {
    if (r < 1) return;
    c.save();
    const glow = c.createRadialGradient(x, y, r * 0.95, x, y, r * 1.35);
    glow.addColorStop(0, 'rgba(255,250,225,0.35)'); glow.addColorStop(1, 'rgba(255,250,225,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(x, y, r * 1.35, 0, 7); c.fill();
    c.beginPath(); c.arc(x, y, r, 0, 7); c.clip();
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, '#f4f1e6'); g.addColorStop(1, '#a9a69c');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    CRATERS.forEach(([dx, dy, s]) => { c.fillStyle = 'rgba(120,116,105,0.45)'; c.beginPath(); c.arc(x + dx * r, y + dy * r, s * r, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc(x + dx * r - s * r * 0.2, y + dy * r - s * r * 0.2, s * r * 0.7, 0, 7); c.fill(); });
    c.restore();
  }
  /** The Little Green Men's saucer, come down in the sand with a bump (its Glow Battery is missing). */
  function saucerAt(c, x, y, size, t) {
    c.save(); c.translate(x, y); c.rotate(-0.22); c.scale(size / 100, size / 100);
    c.fillStyle = 'rgba(160,220,255,0.55)'; c.beginPath(); c.ellipse(0, -16, 28, 22, 0, Math.PI, 0); c.fill();
    c.fillStyle = round(c, -60, 120, '#b8c2cc'); c.beginPath(); c.ellipse(0, -10, 60, 15, 0, 0, 7); c.fill();
    c.fillStyle = '#7d8793'; c.beginPath(); c.ellipse(0, -5, 44, 8, 0, 0, Math.PI); c.fill();
    [-40, -20, 0, 20, 40].forEach((dx, i) => { c.fillStyle = i === 2 ? (Math.sin(t * 3) > 0 ? '#ffd23f' : '#6b5a1e') : '#4a4f56'; c.beginPath(); c.arc(dx, -9, 3.4, 0, 7); c.fill(); });
    c.fillStyle = '#e6be78'; c.beginPath(); c.ellipse(16, 6, 70, 13, 0.2, 0, 7); c.fill();       // the sand it is half buried in
    c.restore();
  }
  function cactusAt(c, x, base, h) {
    c.save(); c.strokeStyle = '#3f8f4a'; c.lineCap = 'round'; c.lineWidth = h * 0.18;
    c.beginPath(); c.moveTo(x, base); c.lineTo(x, base - h);
    c.moveTo(x, base - h * 0.45); c.lineTo(x - h * 0.26, base - h * 0.45); c.lineTo(x - h * 0.26, base - h * 0.75);
    c.moveTo(x, base - h * 0.6); c.lineTo(x + h * 0.24, base - h * 0.6); c.lineTo(x + h * 0.24, base - h * 0.88); c.stroke();
    c.strokeStyle = '#2f6f38'; c.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) { const yy = base - h * (0.1 + i * 0.09); c.beginPath(); c.moveTo(x - h * 0.09, yy); c.lineTo(x - h * 0.13, yy - 3); c.moveTo(x + h * 0.09, yy); c.lineTo(x + h * 0.13, yy - 3); c.stroke(); }
    c.restore();
  }
  function towerAt(c, x, base, tall, t) {
    c.save(); c.strokeStyle = '#9aa3ad'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x - 14, base); c.lineTo(x - 14, base - tall); c.moveTo(x + 14, base); c.lineTo(x + 14, base - tall); c.stroke();
    c.lineWidth = 1.6;
    for (let y = base; y > base - tall + 20; y -= 26) { c.beginPath(); c.moveTo(x - 14, y); c.lineTo(x + 14, y - 26); c.moveTo(x + 14, y); c.lineTo(x - 14, y - 26); c.stroke(); }
    c.fillStyle = '#9aa3ad'; c.fillRect(x - 18, base - tall - 4, 36, 6);
    c.fillStyle = Math.sin(t * 4) > 0 ? '#ff4d4d' : '#6b1f1f'; c.beginPath(); c.arc(x, base - tall - 9, 5, 0, 7); c.fill();
    c.restore();
  }
  function padAt(c, x, y) {
    c.save();
    c.fillStyle = '#2f353d'; c.fillRect(x - 70, y + 4, 10, 30); c.fillRect(x + 60, y + 4, 10, 30);
    c.fillStyle = INK.pad; box(c, x - 92, y, 184, 14, 4); c.fill();
    c.fillStyle = '#ffd23f';
    for (let i = 0; i < 9; i++) { c.beginPath(); const sx = x - 88 + i * 20; c.moveTo(sx, y + 14); c.lineTo(sx + 9, y + 14); c.lineTo(sx + 17, y + 9); c.lineTo(sx + 8, y + 9); c.fill(); }
    c.restore();
  }
  function smokeAt(c, puffs) {
    puffs.forEach(p => { c.fillStyle = `rgba(230,225,215,${(0.55 * (1 - p.age)).toFixed(3)})`; c.beginPath(); c.arc(p.x, p.y, p.r * (0.6 + p.age), 0, 7); c.fill(); });
  }
  /** The way to the Moon, up the left side: the Earth at the foot, the Moon at the top, a sun for each of the trip's three
   *  days, the tipping point marked, where the rocket is, and a flag at the furthest it has been. */
  function tripAt(c, now, best, t) {
    const x = 24, top = 64, foot = VH - 64, at = f => foot - (foot - top) * clamp(0, 1, f);
    c.save();
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 4; c.lineCap = 'round';
    c.setLineDash([2, 8]); c.beginPath(); c.moveTo(x, foot); c.lineTo(x, top); c.stroke(); c.setLineDash([]);
    earthAt(c, x, foot + 6, 12); moonAt(c, x, top - 6, 11);
    [1, 2].forEach(d => { const y = at(d / TRIP); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.stroke(); });
    [0.5, 1.5, 2.5].forEach(d => {                                        // a sun for each day
      const y = at(d / TRIP);
      c.fillStyle = 'rgba(255,210,63,0.85)'; c.beginPath(); c.arc(x + 14, y, 3.5, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,210,63,0.6)'; c.lineWidth = 1;
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.beginPath(); c.moveTo(x + 14 + Math.cos(a) * 5, y + Math.sin(a) * 5); c.lineTo(x + 14 + Math.cos(a) * 7.5, y + Math.sin(a) * 7.5); c.stroke(); }
    });
    const tip = at(TIP / MOON_AT);
    c.strokeStyle = 'rgba(255,220,120,0.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 9, tip); c.lineTo(x + 9, tip); c.stroke();
    if (best > 0) {
      const by = at(best / MOON_AT);
      c.strokeStyle = '#ddd'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 2, by); c.lineTo(x + 2, by - 18); c.stroke();
      c.fillStyle = '#ff5a5f'; c.beginPath(); c.moveTo(x + 3, by - 18); c.lineTo(x + 17, by - 13); c.lineTo(x + 3, by - 8); c.fill();
    }
    if (now !== null) {
      const ny = at(now / MOON_AT);
      c.fillStyle = '#ffb347'; c.beginPath(); c.moveTo(x, ny - 9); c.lineTo(x + 7, ny + 6); c.lineTo(x - 7, ny + 6); c.fill();
    }
    c.restore();
  }
  /** How fast the rocket is coming down, and whether that is slow enough to land (the oldest players fly the landing). */
  function speedAt(c, v, alt, t) {
    const ok = v <= SAFE, x = 48, y = 14, w = 150;
    c.save();
    c.fillStyle = 'rgba(10,14,24,0.78)'; box(c, x, y, w, 178, 16); c.fill();
    c.fillStyle = ok ? '#3ddc84' : '#ff5a5f';
    c.beginPath(); c.arc(x + w / 2, y + 52, 38 + (ok ? 0 : 3 * Math.sin(t * 12)), 0, 7); c.fill();
    c.font = '44px system-ui, "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(ok ? '🙂' : '😮', x + w / 2, y + 54);
    c.fillStyle = '#fff'; c.font = 'bold 22px system-ui, sans-serif';
    c.fillText(`Speed ${v.toFixed(1)}`, x + w / 2, y + 116);
    c.fillStyle = '#c8d0da'; c.font = 'bold 18px system-ui, sans-serif';
    c.fillText(`Height ${Math.max(0, alt).toFixed(0)}`, x + w / 2, y + 150);
    c.restore();
  }

  /** The picture at a moment. `v`: what is to be drawn (see the challenge's frame). */
  function paint(c, S, v) {
    const t = v.t || 0;
    c.setTransform(S, 0, 0, S, 0, 0);
    const w = v.world, alt = w ? clamp(0, MOON_AT, w.y) : 0, phase = w ? w.phase : 'pad';
    const over = !!w && (phase === 'turn' || phase === 'down' || (phase === 'end' && (w.out === 'moon' || w.out === 'bump')));
    const home = !!w && (phase === 'fall' || (phase === 'end' && (w.out === 'short' || w.out === 'loop' || w.out === 'supplies')));
    const turn = w && phase === 'turn' ? 0.5 - 0.5 * Math.cos(Math.PI * w.turned) : (over ? 1 : 0);
    // the rocket's place on the picture: on the pad, rising to where the picture follows it, and on the way down to the Moon
    const lift = 300 * Math.log(1 + alt / 1.5);
    const pad = v.pad || 1, flying = 0.66;
    let rx = VW / 2, ry = Math.max(CRUISE, PAD_Y - lift), scale = pad + (flying - pad) * clamp(0, 1, alt / 6);
    const scroll = Math.max(0, lift - (PAD_Y - ry));
    const toMoon = MOON_AT - alt, near = clamp(0, 1, 1 - toMoon / 14);
    if (over) { ry = CRUISE + 150 * near; scale = flying; }
    if (home) scale = 0.9;                                                       // the capsule on its own: nearer
    if (v.spot && home) {                                                        // coming home, to where it lands
      const f = clamp(0, 1, 1 - alt / 30);
      rx = VW / 2 + v.spot.dx * f;
      ry += (v.spot.base - PAD_Y) * f;
    }
    const homing = home ? clamp(0, 1, alt / 30) : 1;
    const shift = clamp(-150, 150, -(w ? w.x : 0) * 5) * homing;
    // the sky: night over the desert, going black as the air thins
    const space = clamp(0, 1, (alt - 2) / 22);
    const sky = c.createLinearGradient(0, 0, 0, VH);
    sky.addColorStop(0, '#050a24'); sky.addColorStop(1, `rgb(${Math.round(23 - 18 * space)},${Math.round(37 - 31 * space)},${Math.round(92 - 77 * space)})`);
    c.fillStyle = over ? '#05060f' : sky; c.fillRect(0, 0, VW, VH);
    c.save();
    if (turn > 0) { c.translate(rx, ry - 20); c.rotate(Math.PI * turn); c.translate(-rx, -(ry - 20)); }
    const drift = (scroll * 0.1) % (VH * 2);
    STARS.forEach(s => {
      const y = ((s.y + drift) % (VH * 2)) - VH * 0.5;
      if (y < -10 || y > VH + 10) return;
      c.globalAlpha = s.a * (0.55 + 0.45 * Math.sin(t * 1.3 + s.tw)) * (0.6 + 0.4 * space + (over ? 0.4 : 0));
      c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x, y, s.r, 0, 7); c.fill();
    });
    c.globalAlpha = 1;
    if (!over || turn < 1) {
      // the Moon ahead, getting bigger; the Earth behind, getting smaller
      const mr = clamp(16, 130, 5200 / (MOON + toMoon)), p = clamp(0, 1, alt / TIP);
      moonAt(c, VW * (0.24 + 0.26 * p), 96 + 60 * p, mr);
      if (alt > 6) {
        const er = clamp(40, 900, 26000 / (EARTH + alt) - 60), show = clamp(0, 1, (alt - 6) / 10);
        c.globalAlpha = show;
        earthAt(c, VW * (0.5 + 0.14 * p), VH + er * 0.82 - 80 * p, er);
        c.globalAlpha = 1;
      }
    }
    c.restore();
    if (over && turn >= 1) {
      // past the tipping point: the Moon below, coming up to meet us, and the Earth far away above
      const gone = clamp(0, 1, 1 - toMoon / (MOON_AT - TIP));
      earthAt(c, VW * 0.36, 228 - 110 * gone, 40 - 12 * gone);
      const far = clamp(0, 1, (toMoon - 8) / 6);
      if (far > 0) {
        const mr = 5200 / (MOON + toMoon), top = 560 + (toMoon - 14) * 75 / (MOON_AT - TIP - 14);
        c.globalAlpha = far; moonAt(c, VW / 2, top + mr, mr); c.globalAlpha = 1;
      }
      if (far < 1) {
        const sheet = v.moon, top = ry + toMoon * 15.7 - 605;
        c.globalAlpha = 1 - far;
        if (sheet) c.drawImage(sheet, 150, 0, 500, 600, 0, top, VW, VH);
        else { c.fillStyle = '#b9b9b9'; c.fillRect(0, top + 470, VW, VH); }
        friend(c, 'nordics', 470, top + 612, 150, t);                         // (the Moon's friends, once the cast has them)
        c.globalAlpha = 1;
      }
    }
    // streaks going past, as fast as the rocket goes: down the picture on the way out, up it coming home or landing
    if (w && (phase === 'up' || phase === 'fall' || phase === 'down' || phase === 'turn' || phase === 'home') && alt > 3) {
      const fast = clamp(0, 1, Math.hypot(w.vx, w.vy) / 22), way = (phase === 'up' || phase === 'home') ? 1 : -1;
      if (fast > 0.08) {
        c.save(); c.strokeStyle = `rgba(200,220,255,${(0.28 * fast).toFixed(3)})`; c.lineWidth = 2; c.lineCap = 'round';
        STARS.slice(0, 16).forEach((s, i) => {
          const y = ((s.y * 0.5 + way * t * (260 + 40 * (i % 4))) % VH + VH) % VH, long = 30 + 70 * fast;
          c.beginPath(); c.moveTo(s.x, y); c.lineTo(s.x, y - way * long); c.stroke();
        });
        c.restore();
      }
    }
    // the desert, its saucer, the tower and the pad, going away below as the rocket climbs
    if (!over && scroll < VH + 40) {
      c.save(); c.translate(0, scroll);
      if (v.desert) c.drawImage(v.desert, 112 - shift / 1.1, 330, 545, 270, 0, 423, VW, 297);
      else { c.fillStyle = '#e6be78'; c.fillRect(0, 470, VW, VH); }
      saucerAt(c, 112 + shift * 0.6, 548, 92, t);
      if (v.spot && v.spot.id === 'dune') { c.fillStyle = '#f2d391'; c.beginPath(); c.ellipse(VW / 2 + v.spot.dx + shift, 716, 118, 30, 0, Math.PI, 0); c.fill(); }
      towerAt(c, VW / 2 + 132 + shift, PAD_Y, 250, t);
      padAt(c, VW / 2 + shift, PAD_Y);
      friend(c, 'littlemen', VW * 0.89 + shift, PAD_Y + 52, 92, t);
      smokeAt(c, v.puffs || []);
      c.restore();
    }
    if (v.spot && v.spot.id === 'cactus' && home && scroll < VH) cactusAt(c, VW / 2 + v.spot.dx - 52 + shift, 716 + scroll, 130);
    tripAt(c, w && phase !== 'end' ? alt : (w && w.out === 'moon' ? MOON_AT : null), v.best || 0, t);
    // the rocket (or, coming home, its capsule on its own, heat shield first)
    const shake = w && (phase === 'fizzle' || (phase === 'up' && w.burning && alt < 2)) ? Math.sin(t * 61) * 1.6 : 0;
    const flame = w ? (w.burning && w.fuel > 0 ? w.n.push / Math.max(1, w.n.weight) * 0.55 : 0) + (w.landing ? 0.5 * w.landing : 0) : 0;
    const turning = w && phase === 'home' ? Math.PI * clamp(0, 1, (w.t - w.homeAt) / HOME) : 0;
    const spin = w && !over && !home ? w.th : 0;
    const tip = v.spot && phase === 'end' && v.spot.id === 'cactus' ? -0.38 : (v.bumped ? -0.5 : 0);
    const chute = w && w.chute ? clamp(0, 1, (v.chuteAge || 0) * 2.5) : 0;
    const drawn = home
      ? rocketAt(c, { nose: v.design.nose, tanks: [], engine: '', fins: false }, rx, ry, scale, { t, look: v.look, chute, tilt: tip, shield: true, glow: phase === 'fall' && w.best > 60 ? clamp(0, 1, (w.heat || 0) / 25) : 0 })
      : rocketAt(c, v.design, rx + shake, ry, scale, {
        t, look: v.look, fill: v.fill, flame: phase === 'fizzle' ? 0.25 + 0.2 * Math.sin(t * 23) : flame, ghost: v.ghost, tilt: spin + tip + turning,
      });
    // what is said on the picture: the countdown, and the speed on the way down
    if (v.count) {
      c.save(); c.font = 'bold 120px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 10; c.strokeStyle = 'rgba(0,0,0,0.55)'; c.strokeText(v.count, VW / 2, VH * 0.3);
      c.fillStyle = '#ffd23f'; c.fillText(v.count, VW / 2, VH * 0.3); c.restore();
    }
    if (v.speedo && w && phase === 'down') speedAt(c, Math.max(0, w.vy), toMoon, t);
    return drawn;
  }

  // ---- what every challenge has: its box, its timers and frames, the line it shows and says, its one end ------
  function session(host, o) {
    const rng = typeof o.rng === 'function' ? o.rng : Math.random;
    const timers = new Set(), stops = [];
    let over = false, settle = null, said = '', watch = null;
    const done = new Promise(resolve => { settle = resolve; });
    const live = () => !over && host.isConnected && (typeof o.alive !== 'function' || !!o.alive());
    function end(result) {
      if (over) return;
      over = true;
      clearInterval(watch);
      timers.forEach(id => clearTimeout(id));
      timers.clear();
      stops.splice(0).forEach(fn => { try { fn(); } catch (e) { /* it had stopped already */ } });
      settle(result);
    }
    watch = setInterval(() => { if (!over && !live()) end({ done: false }); }, 250);
    const later = (ms, fn) => { const id = setTimeout(() => { timers.delete(id); if (live()) fn(); }, ms); timers.add(id); return id; };
    const nap = ms => new Promise(resolve => later(ms, resolve));
    host.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'qm-rocket';
    host.appendChild(root);
    const show = text => { said = text || ''; const el = root.querySelector('.qm-rocket-say span'); if (el) el.textContent = said; };
    const speak = (fn, text, most) => {
      if (!live()) return Promise.resolve(false);
      show(text);
      if (!text || typeof fn !== 'function') return Promise.resolve(true);
      let saying;
      try { saying = Promise.resolve(fn(text)); } catch (e) { saying = Promise.resolve(false); }
      return Promise.race([saying.catch(() => false), new Promise(resolve => setTimeout(() => resolve(false), most || 9000))]);
    };
    /** The professor says it. */
    const tell = (text, most) => speak(o.say, text, most);
    /** The storyteller says what happens (the professor, where there is no storyteller). */
    const narrate = (text, most) => speak(typeof o.narrate === 'function' ? o.narrate : o.say, text, most);
    /** One of the cast says it in their own voice (the professor, where they have none). */
    const voice = (id, text, most) => speak(typeof o.voice === 'function' ? (x => o.voice(id, x)) : o.say, text, most);
    const sound = right => { try { if (typeof o.sound === 'function') o.sound(right); } catch (e) { /* silent */ } };
    const pop = () => { try { if (typeof o.pop === 'function') o.pop(); } catch (e) { /* silent */ } };
    const ahead = lines => { try { if (typeof o.ahead === 'function') o.ahead(lines.filter(Boolean)); } catch (e) { /* they are made when said */ } };
    return { o, rng, root, live, later, nap, end, done, tell, narrate, voice, show, sound, pop, ahead, again: () => { if (said) tell(said); }, onStop: fn => stops.push(fn), over: () => over };
  }

  function rocket(host, o) {
    o = o || {};
    const s = session(host, o), how = rocketFor(o.level), tiny = how.band === 'tiny', lvl = tiny ? 'small' : 'more';
    const praise = deck(LINES.landed, s.rng), fizzles = deck(LINES.fizzle, s.rng), loops = deck(LINES.loop, s.rng), shorts = deck(LINES.short, s.rng);
    const homes = deck(LINES.home, s.rng), bumps = deck(LINES.bump, s.rng);
    const desert = backdrop('desert', 'midnight'), moonSheet = backdrop('moon', 'midnight');
    const look = (function () {
      const hero = o.hero || {};
      if (!hero.drawing) return null;
      try {
        const art = window.Quest && typeof window.Quest.heroArt === 'function' ? window.Quest.heroArt(hero.drawing)
          : { drawing: window.Cryptid && window.Cryptid.fitDrawing ? window.Cryptid.fitDrawing(hero.drawing) : hero.drawing, hat: [50, 22], size: 1, bottom: 88 };
        return { art, hat: hero.hat || '' };
      } catch (e) { return null; }
    })();
    let design = blankRocket(), undo = [], mode = 'build', tries = 0, showed = false, offered = false, ghost = how.dashes ? shownRocket(how) : null;
    let world = null, acc = 0, best = 0, spot = null, chuteAt = 0, bumped = false, count = '', holding = false, puffs = [], hits = [];
    let flying = null, lastFrame = 0, flights = 0, stated = 0, ideaNow = '', reportNow = null, talking = Promise.resolve(), moment = 0;
    const taught = new Set();
    s.ahead(linesFor(how.level));

    const tray = how.parts.map(k => `<button type="button" class="qm-rocket-part" data-part="${k}" aria-label="${nameOf(how, k)}">
        <canvas width="112" height="84" aria-hidden="true"></canvas>${tiny ? '' : `<b>${nameOf(how, k)}</b>`}${how.coins ? `<small>🪙 ${PARTS[k].cost}</small>` : ''}</button>`).join('');
    const dots = '<i class="qm-rocket-dots" aria-hidden="true">' + Array.from({ length: how.most }, (_, i) => `<u class="${i < TRIP ? 'need' : 'spare'}"></u>`).join('') + '</i>';
    const lunch = how.lunch ? `<button type="button" class="qm-rocket-part qm-rocket-supply lunch" data-supply="lunch" aria-label="${SUPPLY_NAMES.lunch}"><canvas width="112" height="84" aria-hidden="true"></canvas>${dots}</button>` : '';
    const supplies = how.lunch ? '' : `<div class="qm-rocket-supplies">${SUPPLIES.map(k => `<button type="button" class="qm-rocket-supply" data-supply="${k}" aria-label="${SUPPLY_NAMES[k]}">
        <canvas width="88" height="88" aria-hidden="true"></canvas><span><b>${SUPPLY_NAMES[k]}${how.coins ? ' <small>🪙 1</small>' : ''}</b>${dots}</span></button>`).join('')}</div>`;
    s.root.innerHTML = `
      <div class="qm-rocket-say"><span aria-live="polite"></span><button type="button" class="qm-rocket-again" aria-label="Say it again">🔊</button></div>
      <div class="qm-rocket-sheet"><div class="qm-rocket-frame">
        <canvas class="qm-rocket-picture" width="1200" height="1440" aria-label="The launch pad: build the rocket here"></canvas>
        <div class="qm-rocket-idea" hidden><canvas width="320" height="200" aria-hidden="true"></canvas><b></b></div>
        <div class="qm-rocket-report" hidden><h3>📋 Flight report</h3><div><canvas width="320" height="200" aria-hidden="true"></canvas><p></p></div></div>
      </div></div>
      ${how.gauges ? `<div class="qm-rocket-gauges">
        <div class="qm-rocket-bars">
          <div class="qm-rocket-bar push" title="Push"><b aria-hidden="true">🔥</b><i><s></s></i><em></em></div>
          <div class="qm-rocket-bar weight" title="Weight"><b aria-hidden="true">⚖️</b><i><s></s></i><em></em></div>
        </div>
        <div class="qm-rocket-lift" aria-live="polite"></div>
        <div class="qm-rocket-bars">
          <div class="qm-rocket-bar fuel" title="Fuel"><b aria-hidden="true">⛽</b><i><s></s></i><em></em></div>
          ${how.numbers ? '<div class="qm-rocket-bar drag" title="Drag"><b aria-hidden="true">💨</b><i><s></s></i><em></em></div>' : ''}
        </div>
        ${how.coins ? '<div class="qm-rocket-purse"><i></i><b></b></div>' : ''}
      </div>` : ''}
      ${supplies}
      <div class="qm-rocket-deck">
        <div class="qm-rocket-tray ${tiny ? 'big' : ''}">${tray}${lunch}</div>
        <div class="qm-rocket-tools">
          <button type="button" class="qg-again" data-do="undo">↶ Undo</button>
          <button type="button" class="qg-watch" data-do="idea">💡 Idea</button>
          <button type="button" class="quiz-big qm-rocket-wand" data-do="show" hidden>✨ Show me</button>
          <button type="button" class="quiz-big qm-rocket-go" data-do="go">🚀 Launch!</button>
        </div>
        ${how.land ? '<div class="qm-rocket-pilot"><button type="button" class="quiz-big qm-rocket-burn" data-do="burn">🔥 Slow down</button></div>' : ''}
      </div>`;
    const $ = sel => s.root.querySelector(sel);
    $('.qm-rocket-again').addEventListener('click', () => s.again());
    const canvas = $('.qm-rocket-picture'), pen = canvas.getContext('2d'), sheetBox = $('.qm-rocket-sheet'), frameBox = $('.qm-rocket-frame'), deckBox = $('.qm-rocket-deck');
    const ideaBox = $('.qm-rocket-idea'), reportBox = $('.qm-rocket-report');

    // ---- the canvas: as big as the column has room for, at its own shape, its dots as many as the screen's ----
    const fit = () => {
      const root = s.root, look = getComputedStyle(root), W = root.clientWidth;
      const H = root.clientHeight - (parseFloat(look.paddingTop) || 0) - (parseFloat(look.paddingBottom) || 0);
      if (!(W > 0 && H > 0)) return;
      const gap = parseFloat(look.rowGap) || 0;
      const used = [...root.children].filter(el => el !== sheetBox && el.offsetParent !== null).reduce((sum, el) => sum + gap + el.offsetHeight, 0);
      const room = Math.max(120, H - used);
      let cw = W, ch = W * VH / VW;
      if (ch > room) { ch = room; cw = room * VW / VH; }
      const k = Math.min(2, window.devicePixelRatio || 1);
      cw = Math.floor(cw); ch = Math.floor(ch);
      canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
      frameBox.style.width = cw + 'px'; frameBox.style.height = ch + 'px';
      sheetBox.style.height = ch + 'px';
      const pw = Math.round(cw * k), ph = Math.round(ch * k);
      if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    };
    if (typeof ResizeObserver !== 'undefined') { const watcher = new ResizeObserver(() => fit()); watcher.observe(s.root); s.onStop(() => watcher.disconnect()); }
    else { window.addEventListener('resize', fit); s.onStop(() => window.removeEventListener('resize', fit)); }

    // ---- the parts and supplies, each drawn on its button ----
    s.root.querySelectorAll('.qm-rocket-part canvas, .qm-rocket-supply canvas').forEach(cv => {
      const btn = cv.closest('button'), part = btn.dataset.part, kind = btn.dataset.supply, c = cv.getContext('2d');
      c.clearRect(0, 0, cv.width, cv.height);
      c.save(); c.translate(cv.width / 2, cv.height / 2);
      if (kind) supplyAt(c, kind, 0, 0, cv.height * 0.78);
      else if (part === 'nose') { c.scale(1.2, 1.2); partAt(c, { kind: 'nose', y0: -23, y1: 23 }, {}); }
      else if (part === 'small' || part === 'big') { const h = PARTS[part].tall, k = Math.min(1, 70 / h); c.scale(k, k); partAt(c, { kind: 'tank', part, y0: -h / 2, y1: h / 2 }, { fill: 1 }); }
      else if (part === 'puffer' || part === 'roarer') { c.translate(0, 18); c.scale(1.3, 1.3); enginesAt(c, { engine: part, engines: 1, tall: PARTS[part].tall + 6 }, 0, 0); }
      else if (part === 'fins') { c.translate(0, 34); c.scale(0.9, 0.9); finsAt(c, { low: { y0: -70, y1: -12 } }, false); c.fillStyle = round(c, -BODY / 2, BODY, INK.body); c.fillRect(-BODY / 2, -70, BODY, 58); finsAt(c, { low: { y0: -70, y1: -12 } }, true); }
      c.restore();
    });
    const ideaPen = ideaBox.querySelector('canvas').getContext('2d'), reportPen = reportBox.querySelector('canvas').getContext('2d');

    // ---- what the player has built, and what it says ----
    const n = () => numbers(design);
    const state = () => {
      const w = world, N = n();
      return { mode, tries, offered, showed, level: how.level, band: how.band, design, cost: N.cost, coins: how.coins, days: N.days, best: Math.round(best * 10) / 10,
        phase: w ? w.phase : '', out: w ? w.out : '', alt: w ? Math.round(w.y * 10) / 10 : 0, toMoon: w ? Math.round((MOON_AT - w.y) * 10) / 10 : MOON_AT,
        speed: w ? Math.round(w.vy * 100) / 100 : 0, fuel: w ? Math.round(w.fuel * 100) / 100 : 0, holding, piloting: deckBox.classList.contains('piloting'), flights,
        idea: ideaNow, report: reportNow ? reportNow[0] : '', taught: [...taught] };
    };
    const refresh = () => {
      const building = mode === 'build';
      s.root.querySelectorAll('[data-part], [data-supply]').forEach(b => { b.disabled = !building; });
      ['undo', 'idea', 'go', 'show'].forEach(k => { const b = $(`[data-do="${k}"]`); if (b) b.disabled = !building; });
      $('[data-do="show"]').hidden = !offered;
      $('[data-do="idea"]').hidden = offered;
      const N = n();
      s.root.querySelectorAll('[data-supply]').forEach(b => {
        const have = b.dataset.supply === 'lunch' ? N.days : N.packed[b.dataset.supply];
        b.querySelectorAll('u').forEach((u, i) => u.classList.toggle('on', i < have));
      });
      if (how.gauges) {
        const most = Math.max(N.push, N.weight, 300);
        const bar = (cls, v, full, label) => { const el = $(`.qm-rocket-bar.${cls}`); if (!el) return; el.querySelector('s').style.width = Math.round(100 * clamp(0, 1, v / full)) + '%'; el.querySelector('em').textContent = how.numbers ? label : ''; };
        bar('push', N.push, most, String(N.push)); bar('weight', N.weight, most, String(Math.round(N.weight)));
        const fuel = world ? world.fuel : N.fuel;
        bar('fuel', fuel, 44, String(Math.round(fuel)));
        bar('drag', N.drag, DRAG * BLUNT * 1.6, String(Math.round(N.drag * 100)));
        const lift = $('.qm-rocket-lift');
        lift.textContent = !N.push ? '' : (N.push > N.weight ? '✅' : '❌');
        lift.title = N.push > N.weight ? 'It can lift off' : 'Too heavy to lift off';
        const purse = $('.qm-rocket-purse');
        if (purse) {
          const left = Math.max(0, how.coins - N.cost);
          purse.querySelector('i').style.width = Math.round(100 * left / how.coins) + '%';
          purse.querySelector('b').textContent = `🪙 ${left} left of ${how.coins}`;
        }
      }
      s.root.dataset.state = JSON.stringify(state());
      fit();
    };

    // ---- what it teaches: an idea's picture in the corner, while its sentence is said ----
    const picture = (pen2, id) => { pen2.setTransform(2, 0, 0, 2, 0, 0); pen2.clearRect(0, 0, 160, 100); ideaAt(pen2, id, performance.now() / 1000); };
    let ideaUntil = 0;
    const showIdea = id => {
      ideaNow = id; picture(ideaPen, id);
      ideaBox.querySelector('b').textContent = IDEAS[id].title;
      ideaBox.hidden = false; ideaBox.classList.remove('pop'); void ideaBox.offsetWidth; ideaBox.classList.add('pop');
      ideaUntil = performance.now() + 4500;
    };
    /** An idea taught once: its picture shown and its sentence said by the professor (in turn with what else is being said). */
    const teach = (id, starts) => {
      if (taught.has(id)) return false;
      taught.add(id);
      const mine = moment;
      talking = talking.then(() => {
        if (!s.live()) return null;
        if (mine !== moment) { taught.delete(id); return null; }          // (its moment has passed: it can be taught another time)
        if (starts) starts();
        showIdea(id);
        return s.tell(IDEAS[id][lvl], 9000);
      });
      return true;
    };
    /** A line said in turn with the others (for what happens during a flight), unless its moment has passed. */
    const inTurn = fn => { const mine = moment; talking = talking.then(() => (s.live() && mine === moment ? fn() : null)); return talking; };

    // ---- building: a part from the tray goes where it belongs; a part on the rocket comes off when tapped ----
    const remember = () => { undo.push(copyOf(design)); if (undo.length > 30) undo.shift(); };
    /** The last flight's report, put away at the next tap. */
    const putAway = () => { if (!reportBox.hidden && mode === 'build') { reportBox.hidden = true; reportNow = null; } };
    const refuse = (b, line) => { s.show(line); if (b) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); } };
    const affordable = d => {
      if (!how.coins || numbers(d).cost <= how.coins) return true;
      s.tell(LINES.poor, 5000);
      const purse = $('.qm-rocket-purse'); if (purse) { purse.classList.remove('out'); void purse.offsetWidth; purse.classList.add('out'); }
      return false;
    };
    const twinkle = () => puffs.push({ x: VW / 2 + (s.rng() - 0.5) * 60, y: PAD_Y - 60 - s.rng() * 160, r: 10, age: 0.5, sparkle: true });
    const seen = new Set();
    const add = (part, b) => {
      if (mode !== 'build') return;
      putAway();
      const d = copyOf(design), slot = PARTS[part].slot;
      if (slot === 'nose') { if (d.nose) { refuse(b, LINES.has); return; } d.nose = true; }
      if (slot === 'fins') { if (d.fins) { refuse(b, LINES.has); return; } d.fins = true; }
      if (slot === 'tank') { if (d.tanks.length >= how.tanks) { refuse(b, LINES.tanksFull); return; } d.tanks.push(part); }
      if (slot === 'engine') {
        if (d.engine === part) { if (d.engines >= how.engines) { refuse(b, how.engines > 1 ? LINES.enginesFull : LINES.has); return; } d.engines += 1; }
        else { d.engine = part; d.engines = Math.max(1, d.engines || 1); }
      }
      if (!affordable(d)) return;
      const first = !seen.has(part);
      seen.add(part);
      remember(); design = d; s.pop(); twinkle(); refresh();
      // one idea at a time, tied to the part
      if (slot === 'nose') teach('air');
      else if (slot === 'fins') teach('fins');
      else if (slot === 'tank') { if (!teach('oxygen') && first && !tiny) inTurn(() => s.tell(LINES.part[part], 6000)); }
      else if (slot === 'engine') {
        if (tiny) teach('push');
        else { if (first) inTurn(() => s.tell(LINES.part[part], 6000)); teach('weight'); }
      }
    };
    const pack = (kind, b) => {
      if (mode !== 'build') return;
      putAway();
      const d = copyOf(design), kinds = kind === 'lunch' ? SUPPLIES : [kind];
      if (kinds.some(k => d.supplies[k] >= how.most)) { refuse(b, LINES.packed); return; }
      kinds.forEach(k => { d.supplies[k] += 1; });
      if (!affordable(d)) return;
      remember(); design = d; s.pop(); refresh();
      teach('supplies');
    };
    const takeOff = hit => {
      if (mode !== 'build' || !hit) return;
      putAway();
      if (hit.kind === 'capsule') { s.pop(); s.tell(LINES.you, 5000); return; }
      remember();
      const d = copyOf(design);
      if (hit.kind === 'nose') d.nose = false;
      if (hit.kind === 'fins') d.fins = false;
      if (hit.kind === 'tank') d.tanks.splice(hit.i, 1);
      if (hit.kind === 'engine') { d.engines -= 1; if (d.engines <= 0) { d.engine = ''; d.engines = 0; } }
      design = d; s.pop(); refresh();
    };
    s.root.querySelectorAll('[data-part]').forEach(b => b.addEventListener('click', () => add(b.dataset.part, b)));
    s.root.querySelectorAll('[data-supply]').forEach(b => b.addEventListener('click', () => pack(b.dataset.supply, b)));
    canvas.addEventListener('pointerdown', e => {
      if (mode !== 'build') return;
      const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * VW, y = (e.clientY - r.top) / r.height * VH;
      const hit = hits.filter(h => x >= h.x0 - 6 && x <= h.x1 + 6 && y >= h.y0 - 6 && y <= h.y1 + 6).sort((a, b) => (a.kind === 'capsule') - (b.kind === 'capsule'))[0];
      if (hit) { e.preventDefault(); takeOff(hit); }
    });

    // ---- the flight ----
    const finish = () => s.end({ done: true, first: tries === 1 && !showed, tries: Math.max(1, tries), score: rocketScore(tries, showed) });
    const fills = () => {
      // the tanks empty from the bottom up (the one nearest the engine first)
      const caps = design.tanks.map(k => PARTS[k].fuel), out = caps.map(() => 1);
      let gone = world ? n().fuel - world.fuel : 0;
      for (let i = caps.length - 1; i >= 0 && gone > 0; i--) { const take = Math.min(caps[i], gone); out[i] = 1 - take / caps[i]; gone -= take; }
      return out;
    };
    /** How many of the world's seconds pass for each of ours, by what is happening (the slow launch, the long coast sped up). */
    const warp = w => {
      if (w.phase === 'fizzle') return 1;
      if (w.phase === 'loop') return 0.8;
      if (w.phase === 'up') return w.burning ? 0.5 : clamp(1.2, 14, w.y / 5);
      if (w.phase === 'home') return 1;
      if (w.phase === 'fall') {
        if (!w.chute && w.best > 60 && w.heat > 12) return flying && flying.heatWaits ? 0.1 : 0.45;     // (glowing: slowly, so it is seen)
        return w.y > 50 ? clamp(3, 14, w.y / 6) : (w.chute ? 2.4 : 1.2);
      }
      if (w.phase === 'turn') return 1.1;
      if (w.phase === 'down') { const toMoon = MOON_AT - w.y; return toMoon > 16 ? 3 : (how.land && !w.auto ? 0.85 : 1.2); }
      return 1;
    };
    const events = w => {
      if (w.cut && !flying.cut) { flying.cut = true; teach('coast'); }
      if ((w.phase === 'turn' || w.phase === 'down') && !flying.tip) {
        flying.tip = true;
        if (how.land) { showIdea('energy'); taught.add('energy'); s.tell(w.auto ? LINES.autoland : LINES.landNow, 9000); }
        else if (tiny) inTurn(() => s.tell(LINES.tipTiny, 5000));
        else teach('energy');
      }
      if (w.phase === 'down' && how.land && !w.auto && !deckBox.classList.contains('piloting')) { deckBox.classList.add('piloting'); refresh(); }
      if ((w.phase === 'fall' || w.phase === 'home') && !flying.falling) {
        flying.falling = true;
        spot = { id: SPOTS[(flights + (w.looped ? 1 : 0)) % SPOTS.length] };
        spot.dx = { cactus: -150, dune: 150, saucer: 112 - VW / 2, pad: 0 }[spot.id];
        spot.base = { cactus: 706, dune: 696, saucer: 536, pad: PAD_Y }[spot.id];
        inTurn(() => s.narrate(w.home ? homes() : (w.looped ? loops() : shorts()), 9000));
      }
      if (w.phase === 'fall' && !flying.popped) { flying.popped = true; puffs.push({ x: VW / 2, y: CRUISE - 140, r: 12, age: 0.2, sparkle: true }); }
      if (w.phase === 'fall' && w.best > 60 && w.heat > 12 && !flying.hot) { flying.hot = true; if (teach('heat', () => { flying.heatWaits = false; })) flying.heatWaits = true; }
      if (w.chute && !chuteAt) chuteAt = performance.now();
    };
    const report = async (out, w) => {
      reportNow = reportFor(out, how, design, w, s.rng);
      picture(reportPen, reportNow[0]);
      reportBox.querySelector('p').textContent = reportNow[1].replace(/^Flight report: /, '').replace(/^./, ch => ch.toUpperCase());
      reportBox.hidden = false; reportBox.classList.remove('pop'); void reportBox.offsetWidth; reportBox.classList.add('pop');
      ideaBox.hidden = true; ideaNow = '';
      refresh();
      await s.tell(reportNow[1], 11000);
    };
    const liftOff = async auto => {
      if (mode !== 'build' || !s.live()) return;
      const N = n();
      if (!N.engines) { s.tell(LINES.noengine); return; }
      if (!N.fuel) { s.tell(LINES.nofuel); return; }
      if (!N.days) { s.tell(how.lunch ? LINES.nolunch : LINES['no' + N.lack]); return; }
      mode = 'count'; ghost = null; spot = null; chuteAt = 0; bumped = false; world = null; holding = false; reportNow = null; reportBox.hidden = true;
      flights += 1;
      if (!auto) tries += 1;
      refresh();
      moment += 1;                                       // (what was still waiting to be said about the building is dropped)
      if (!tiny && N.push > N.weight) teach('push');
      await Promise.race([talking, s.nap(9500)]);
      if (!s.live()) return;
      const counting = s.voice('littlemen', LINES.count, 4000);
      for (const k of ['3', '2', '1']) { count = k; s.pop(); await s.nap(700 / Math.sqrt(speed)); }
      count = '';
      if (!s.live()) return;
      world = launch(design, { land: how.land, lean: s.rng() < 0.5 ? -1 : 1, auto: !how.land || auto });
      acc = 0; mode = 'fly'; flying = { cut: false, tip: false, falling: false, hot: false, popped: false, heatWaits: false };
      for (let i = 0; i < 8; i++) puffs.push({ x: VW / 2 + (s.rng() - 0.5) * 120, y: PAD_Y + 4, r: 18 + s.rng() * 16, age: s.rng() * 0.3, vx: (s.rng() - 0.5) * 60 });
      refresh();
      talking = counting.then(() => null);
      const out = await new Promise(resolve => { flying.done = resolve; });
      await counting;
      if (!s.live()) return;
      deckBox.classList.remove('piloting');
      holding = false;
      if (world.best > best) best = Math.min(world.best, MOON_AT);
      if (out === 'moon') {
        mode = 'won'; refresh();
        s.sound(true);
        await talking;
        if (!s.live()) return;
        await s.tell(praise(), 8000);
        if (!s.live()) return;
        await report(out, world);
        if (!s.live()) return;
        await s.nap(600);
        finish();
        return;
      }
      s.sound(false);
      mode = 'after'; refresh();
      if (out === 'fizzle') await inTurn(() => s.narrate(fizzles(), 8000));
      else if (out === 'bump') { bumped = true; await inTurn(() => s.narrate(bumps(), 8000)); }
      else await inTurn(() => s.narrate(LINES.spot[spot ? spot.id : 'pad'], 7000));
      if (!s.live()) return;
      await report(out, world);
      if (!s.live()) return;
      if (showed) { finish(); return; }                   // (Show me's rocket always flies; should it ever not, it still ends)
      world = null; spot = null; chuteAt = 0; bumped = false; mode = 'build';
      if (!offered && tries >= how.helpAfter) { offered = true; refresh(); s.tell(LINES.offer); }
      else refresh();
    };
    const showMe = async () => {
      if (mode !== 'build') return;
      showed = true; offered = false;
      remember();
      design = shownRocket(how); ghost = null; mode = 'show';
      refresh();
      await s.tell(how.land ? LINES.showingLand : LINES.showing, 9000);
      if (!s.live()) return;
      mode = 'build';
      liftOff(true);
    };
    const act = {
      undo: () => { putAway(); if (mode === 'build' && undo.length) { design = undo.pop(); s.pop(); refresh(); } },
      idea: () => { if (mode !== 'build') return; putAway(); ghost = ghost ? null : shownRocket(how); s.pop(); if (ghost) s.tell(LINES.idea, 4000); refresh(); },
      show: () => showMe(),
      go: () => liftOff(false),
    };
    s.root.querySelectorAll('[data-do]').forEach(b => { if (b.dataset.do !== 'burn') b.addEventListener('click', () => act[b.dataset.do]()); });
    reportBox.addEventListener('click', () => { putAway(); refresh(); });
    // the landing: the engine fires while the button is held (or the space bar)
    const burnBtn = $('[data-do="burn"]');
    if (burnBtn) {
      const on = e => { if (e) e.preventDefault(); holding = true; burnBtn.classList.add('on'); };
      const off = () => { holding = false; burnBtn.classList.remove('on'); };
      burnBtn.addEventListener('pointerdown', on);
      ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'].forEach(k => burnBtn.addEventListener(k, off));
      const key = e => { if (e.code === 'Space' && deckBox.classList.contains('piloting')) { e.preventDefault(); if (e.type === 'keydown') on(); else off(); } };
      window.addEventListener('keydown', key); window.addEventListener('keyup', key);
      s.onStop(() => { window.removeEventListener('keydown', key); window.removeEventListener('keyup', key); });
    }

    // ---- every frame: the world moves on (as many small steps as the moment wants), and the picture is drawn ----
    let frame = 0;
    const began = performance.now();
    const loop = now => {
      if (!s.live()) return;
      frame = requestAnimationFrame(loop);
      try {
        const dt = clamp(0, 0.05, lastFrame ? (now - lastFrame) / 1000 : 0.016);
        lastFrame = now;
        const t = (now - began) / 1000;
        if (world && mode === 'fly' && world.phase !== 'end') {
          acc += dt * warp(world) * speed;
          let steps = 0;
          while (acc >= DT && world.phase !== 'end' && steps < 2400) {
            world.burn = holding;
            step(world);
            acc -= DT; steps += 1;
            events(world);
          }
          if (world.burning && world.y < 30 && s.rng() < 0.5) puffs.push({ x: VW / 2 + (s.rng() - 0.5) * 40, y: PAD_Y + 6, r: 14 + s.rng() * 12, age: 0, vx: (s.rng() - 0.5) * 80 });
          if (world.phase === 'fizzle' && s.rng() < 0.6) puffs.push({ x: VW / 2 + (s.rng() - 0.5) * 70, y: PAD_Y + 2, r: 16 + s.rng() * 14, age: 0, vx: (s.rng() - 0.5) * 120 });
          if (world.phase === 'end' && flying && flying.done) { const r = flying.done; flying.done = null; r(world.out); }
        }
        if (now - stated > 100) { stated = now; s.root.dataset.state = JSON.stringify(state()); }
        if (!ideaBox.hidden && now > ideaUntil) { ideaBox.hidden = true; ideaNow = ''; }
        puffs = puffs.map(p => Object.assign(p, { age: p.age + dt * (p.sparkle ? 2.2 : 0.55), x: p.x + (p.vx || 0) * dt, y: p.y - (p.sparkle ? 0 : 14 * dt) })).filter(p => p.age < 1).slice(-60);
        const view = {
          t, world, design, look, ghost: mode === 'build' ? ghost : null, fill: fills(), best, desert, moon: moonSheet, pad: how.pad,
          spot, chuteAge: chuteAt ? (now - chuteAt) / 1000 : 0, bumped, count, puffs: puffs.filter(p => !p.sparkle), speedo: how.land,
        };
        const drawn = paint(pen, canvas.width / VW, view);
        if (mode === 'build') hits = drawn.hit;
        pen.setTransform(canvas.width / VW, 0, 0, canvas.width / VW, 0, 0);
        puffs.filter(p => p.sparkle).forEach(p => {                  // a twinkle where a part was put on (or the capsule popped free)
          pen.fillStyle = `rgba(255,236,140,${(1 - p.age).toFixed(3)})`;
          for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + p.age * 2, r = 8 + 26 * p.age; pen.beginPath(); pen.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 3, 0, 7); pen.fill(); }
        });
      } catch (e) { /* one bad frame is not the end of the challenge */ }
    };
    frame = requestAnimationFrame(loop);
    s.onStop(() => cancelAnimationFrame(frame));
    refresh();
    s.tell(LINES[how.band]);
    return s.done;
  }

  return {
    rocket, rocketFor, shownRocket, rocketScore, adviseShort, reportFor, linesFor, deck, setSpeed, layout, copyOf, blankRocket, LINES, IDEAS, REPORT, ranShort,
    PARTS, SUPPLIES, numbers, launch, step, fly, autopilot, coast, pull, climb, thin, TIP, TRIP, SUPPLY, G0, EARTH, MOON_AT, MOON, GMOON, SAFE, LAND, DT, DRAG, BLUNT,
    levelOf, clamp,
  };
})();

window.QuestRocket = QuestRocket;
window.QuestMinis.rocket = QuestRocket.rocket;
if (typeof module !== 'undefined') module.exports = QuestRocket;
