/* OmniDex questrescue.js — Cryptid Quest: Draw to the Rescue.
 *
 * Something has gone wrong in a scene (Chapter 1: Nessie's best hat has blown off and floated out to
 * the middle of the lake), and the agent draws whatever might put it right. What the drawing IS comes
 * from the box's judge of drawings when there is one (doodle.py: it names it from a list), and from
 * the child when there is not (pictures to tap; "something else" says only what it can do).
 * Whether it HELPS is worked out here, in code: a boat sails, a dog swims, a bird flies, a fishing rod
 * casts; a cat will not get its paws wet, a car sinks, a rocket shoots straight past. Then the scene
 * plays out with the child's own drawing moving in it. Older agents get a rule as well (no boats: the
 * fish are asleep), so that the first idea is not always enough. A miss is funny and another go
 * follows; after a few, a hint; and the professor will lend his own.
 *
 *   QuestMinis.rescue(host, o) -> Promise<{ done: true, first, tries, score, thing, how, drawing } | { done: false }>
 *   (o as every challenge of the expedition is given it: level, say, ahead, sound, pop, alive, rng, when, data: { problem })
 *
 * A problem is a row of PROBLEMS: where it happens, who it happens to, what can be drawn, what each
 * does, and the rules by level. Chapter 1 has one, 'hat'; later chapters add their own.
 */
'use strict';
window.QuestMinis = window.QuestMinis || {};

const QuestRescue = (function () {
  const W = 800, H = 600;                 // the scene, as it is drawn
  const JUDGE_WAIT = 6000;                // no word from the judge by then, and the child is asked instead
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));
  const esc = text => String(text == null ? '' : text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const cap = text => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '');
  const pickOne = (list, rng) => list[Math.min(list.length - 1, Math.floor((rng || Math.random)() * list.length))];
  const shuffle = (list, rng) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor((rng || Math.random)() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---- what a drawing may be: its picture, how it gets about on the water ('' = it does not), and
  //      what it is called once it is in the story, where "the" is not enough ----
  const THINGS = {
    'a boat': ['⛵', 'sail'],
    'a fishing rod': ['🎣', 'cast'],
    'a net': ['🥅', 'cast'],
    'a bird': ['🐦', 'fly'],
    'a helicopter': ['🚁', 'fly'],
    'a plane': ['✈️', 'fly'],
    'a balloon': ['🎈', 'fly'],
    'a duck': ['🦆', 'swim'],
    'a dog': ['🐶', 'swim'],
    'a fish': ['🐟', 'swim'],
    'a person': ['🙋', 'swim', 'the brave swimmer'],
    'a monster': ['👾', 'swim', 'the friendly monster'],
    'a cat': ['🐱', ''],
    'a car': ['🚗', ''],
    'a house': ['🏠', ''],
    'the sun': ['☀️', ''],
    'a tree': ['🌳', ''],
    'a rocket': ['🚀', ''],
  };
  const MINE = 'your drawing';            // something else: named by the child only by what it can do
  const SCRIBBLE = 'a scribble';          // what the judge calls what it cannot name
  const HOWS = { sail: ['⛵', 'It sails'], swim: ['🏊', 'It swims'], fly: ['🕊️', 'It flies'] };
  // how each thing that does not help gets on, when it is sent all the same
  const SILLY_ACT = { 'a cat': 'shy', 'a car': 'sink', 'a house': 'stay', 'the sun': 'rise', 'a tree': 'sway', 'a rocket': 'blast' };

  /** How a thing is spoken of: {a} 'a boat', {A} 'A boat', {the} 'the boat', {The} 'The boat', {thing} 'boat'. */
  function words(name) {
    const one = THINGS[name];
    const the = name === MINE ? MINE : ((one && one[2]) || String(name).replace(/^an? /, 'the '));
    const label = cap(String(name).replace(/^(an?|the) /, ''));
    return { a: name, A: cap(name), the, The: cap(the), label, thing: label.toLowerCase() };
  }
  const fill = (line, name) => { const w = words(name || MINE); return String(line).replace(/\{(a|A|the|The|thing)\}/g, (all, k) => w[k]); };

  // ---- what the professor says (every line a sentence: the recorded voice is at its best with sentences) ----
  const SAYS = {
    draw: ['Draw your idea here, then tap Done.', 'Draw it on the page, then tap Done.', 'Draw it right here, then tap Done.'],
    empty: 'The page is quite empty, my dear agent! Draw something first.',
    look: ['Let me have a look through my magnifying glass.', 'Hmm. Let me have a proper look at that.'],
    pick: ['What have you drawn? Tap its picture.', 'Tell me, what is it? Tap its picture.'],
    other: 'A mystery machine! Can it sail, swim or fly?',
    saw: ['I do believe that is {a}!', 'Aha! That is {a}, unless my spectacles deceive me.', 'That, unless I am very much mistaken, is {a}.'],
    again: ['Have another go! Draw something else.', 'Never mind! Every great explorer has a few soggy attempts. Try again!', 'So close! Let us try another idea.'],
    hint: 'May I make a suggestion? {A} might do the trick.',
    lend: 'Allow me to lend you my own {thing}. I keep one in my pocket for emergencies.',
    notIt: 'My mistake! Tap the picture of what it really is.',
  };

  // ---- the problems ----------------------------------------------------------------------------------
  const PROBLEMS = {
    hat: {
      place: 'lake', friend: 'nessie', when: 'afternoon',
      offer: Object.keys(THINGS),                       // every picture an older agent can tap, and the judge's list
      young: ['a boat', 'a fish', 'a bird', 'a dog', 'a duck', 'a balloon', 'a cat', 'a car', 'a house', 'the sun', 'a tree'],
      /** The ways that are not allowed today, by level: the first idea is not always enough for an older agent. */
      banned: level => (level >= 12 ? ['sail', 'swim'] : (level >= 9 ? ['sail'] : [])),
      /** The professor's suggestion (and what he lends): something that is allowed. */
      hint: level => (level >= 9 ? 'a fishing rod' : 'a boat'),
      says: {
        ask: ["Good heavens! Nessie's best hat has blown off and floated out to the middle of the lake. Draw something that could fetch it back for her!",
              "Oh, crumbs! A gust of wind has carried Nessie's hat right out onto the lake. Can you draw something to fetch it?"],
        rule: {
          sail: 'One rule, my dear agent: no boats today. The fish are fast asleep, and a boat would wake them.',
          'sail swim': 'Two rules today: no boats, because the fish are fast asleep, and no swimming, because the water is icy cold.',
        },
        go: {
          sail: ['{The} sets sail across the lake!', 'Anchors aweigh! Off goes {the}!'],
          swim: ['Splash! In goes {the}, paddling for all it is worth!', '{The} swims out across the lake!'],
          fly: ['Up, up and away goes {the}!', '{The} takes to the sky!'],
          cast: ['{The} casts a line, right out to the hat!', 'What a mighty cast! The line flies out across the water.'],
        },
        yay: ['Hooray! Nessie has her hat back, and she looks terribly dashing.', 'Bravo! The hat is back where it belongs, on top of Nessie.',
              'Marvellous! Nessie is delighted. What a clever idea!'],
        silly: {
          'a cat': 'A cat! The cat dips one paw in the lake, and says no, thank you very much.',
          'a car': 'A car! Vroom, vroom, splosh! Cars, alas, are dreadful swimmers.',
          'a house': 'A house! A very cosy one, but houses stay put. Not a swimmer among them.',
          'the sun': 'The sun! It shines on the hat beautifully. The hat is still out there, but now it is lovely and warm.',
          'a tree': 'A tree! It waves its branches most encouragingly, but trees are rather stuck in the ground.',
          'a rocket': 'A rocket! Whoosh! Straight past the hat and up into the clouds. Splendid flying, wrong direction!',
        },
        scribble: 'What a magnificent scribble! Alas, even my magnifying glass cannot tell what it is.',
        cheer: 'Then it shall stay on the shore and cheer. Most supportive! But the hat is still out there.',
        woke: 'Oh dear! The splashing woke the fish, and they are frightfully grumpy. No boats today, remember?',
        cold: 'Brrr! The water is far too cold for a swim. Back it comes, shivering like a jelly.',
      },
    },
  };

  /** What happens when this is sent to put the problem right: { helps, act (the play-out), how, says (which line) }.
   *  `how` is what a child said "something else" can do (sail, swim, fly; '' = none of those). */
  function outcome(problemKey, name, level, how) {
    const p = PROBLEMS[problemKey] || PROBLEMS.hat;
    const banned = p.banned(level);
    if (name !== MINE && !THINGS[name]) return { helps: false, act: 'spin', how: '', says: 'scribble' };
    const way = name === MINE ? (HOWS[how] ? how : '') : THINGS[name][1];
    if (!way) return name === MINE ? { helps: false, act: 'cheer', how: '', says: 'cheer' } : { helps: false, act: SILLY_ACT[name] || 'stay', how: '', says: 'silly' };
    if (banned.includes(way)) return { helps: false, act: way === 'sail' ? 'woke' : 'cold', how: way, says: way === 'sail' ? 'woke' : 'cold' };
    return { helps: true, act: way, how: way, says: 'go' };
  }
  /** The pictures a child may tap, in an order of their own: fewer for the youngest. */
  function choicesFor(problemKey, level, rng) {
    const p = PROBLEMS[problemKey] || PROBLEMS.hat;
    return shuffle(level <= 5 ? p.young : p.offer, rng);
  }
  /** Misses before the professor makes a suggestion. */
  const hintAfter = level => (level <= 5 ? 2 : 3);
  /** The score: right the first time is 100, every miss costs a little, a borrowed one is worth something still. */
  const scoreFor = (misses, lent) => (lent ? 20 : Math.max(40, 100 - 20 * Math.max(0, misses)));
  /** Which wording of each line this time: chosen when the challenge begins, so that the recorded voice
   *  makes ready only what can be said. */
  function planFor(problemKey, rng) {
    const s = (PROBLEMS[problemKey] || PROBLEMS.hat).says, one = list => pickOne(list, rng);
    const go = {};
    Object.keys(s.go).forEach(how => { go[how] = one(s.go[how]); });
    return { ask: one(s.ask), draw: one(SAYS.draw), pick: one(SAYS.pick), look: one(SAYS.look), yay: one(s.yay), go };
  }
  /** The line that goes with an outcome. */
  function lineFor(problemKey, name, out, plan) {
    const s = (PROBLEMS[problemKey] || PROBLEMS.hat).says;
    if (out.says === 'go') return fill((plan && plan.go && plan.go[out.how]) || s.go[out.how][0], name);
    if (out.says === 'silly') return s.silly[name] || s.scribble;
    return s[out.says] || s.scribble;
  }
  /** Every line this challenge can say at this level, as planned, for the recorded voice to make ready. */
  function linesOf(problemKey, level, plan) {
    const p = PROBLEMS[problemKey] || PROBLEMS.hat, s = p.says, banned = p.banned(level), rule = s.rule[banned.join(' ')];
    const names = level <= 5 ? p.young : p.offer, way = n => THINGS[n][1];
    const all = [].concat(plan.ask, rule ? [rule] : [], plan.draw, plan.pick, plan.look, [SAYS.empty, SAYS.other, SAYS.notIt], SAYS.again, plan.yay,
      names.filter(n => !way(n)).map(n => s.silly[n]), [s.scribble, s.cheer], banned.includes('sail') ? [s.woke] : [], banned.includes('swim') ? [s.cold] : [],
      [fill(SAYS.hint, p.hint(level)), fill(SAYS.lend, p.hint(level))],
      names.filter(n => way(n) && !banned.includes(way(n))).map(n => fill(plan.go[way(n)], n)),
      Object.keys(HOWS).filter(h => !banned.includes(h)).map(h => fill(plan.go[h], MINE)));
    return [...new Set(all.filter(Boolean))];
  }

  // ---- what the professor lends: his own drawings, made the way a child's are made (Doodle) ----------
  const ring = (cx, cy, r) => Array.from({ length: 13 }, (_, i) => [cx + r * Math.cos(i / 12 * 2 * Math.PI), cy + r * Math.sin(i / 12 * 2 * Math.PI)]);
  const LENT = {
    'a boat': { start: [], eyes: [], parts: [], lines: [
      { color: '#c08552', width: 5.4, pts: [[20, 60], [80, 60], [70, 76], [30, 76], [20, 60]] },
      { color: '#f4f6f8', width: 2.6, pts: [[50, 60], [50, 22]] },
      { color: '#f4f6f8', width: 2.6, pts: [[52, 25], [74, 56], [52, 56], [52, 25]] },
      { color: '#ff5d5d', width: 2.6, pts: [[50, 22], [60, 26], [50, 30]] },
    ] },
    'a fishing rod': { start: [], eyes: [], parts: [], lines: [
      { color: '#c08552', width: 5.4, pts: [[26, 84], [76, 26]] },
      { color: '#f4f6f8', width: 2.6, pts: ring(36, 72, 6) },
      { color: '#f4f6f8', width: 2.6, pts: [[76, 26], [80, 40], [80, 54]] },
      { color: '#ff5d5d', width: 2.6, pts: [[77, 54], [83, 54], [83, 60], [77, 60], [77, 54]] },
    ] },
  };

  // ---- the scene: where everything is, and how each idea plays out -----------------------------------
  // (in the scene's own measure, W x H; the lake is Cryptid Corner's: water from 330 down to 492)
  const LAKE = {
    nessie: [652, 402, 176],               // her waterline's middle, and how tall she is drawn
    hat: [382, 440],                       // where her hat floats
    shore: [138, 534],                     // the middle of the drawing, standing on the near bank
    entry: [250, 446],                     // where it goes into the water
    edge: [248, 474],                      // the water's edge, in front of it
    give: [474, 446],                      // beside her, where a boat or a swimmer hands the hat up
    big: 190, afloat: 166, flying: 150,    // the drawing's size (its box: the drawing itself fills a little over half of it)
    shoreline: 492,
  };
  const smooth = u => (u <= 0 ? 0 : (u >= 1 ? 1 : u * u * (3 - 2 * u)));
  /** A path through points at times ([[t, x, y], ...]), eased from each to the next. */
  function along(keys, t) {
    if (t <= keys[0][0]) return [keys[0][1], keys[0][2]];
    for (let i = 1; i < keys.length; i++) {
      const [t1, x1, y1] = keys[i], [t0, x0, y0] = keys[i - 1];
      if (t <= t1) { const u = smooth((t - t0) / Math.max(1e-6, t1 - t0)); return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u]; }
    }
    const last = keys[keys.length - 1];
    return [last[1], last[2]];
  }
  /** A throw from a to b, `up` higher than the higher end at the top, u from 0 to 1. */
  function toss(a, b, u, up) {
    u = clamp(0, 1, u);
    const top = Math.min(a[1], b[1]) - up, mid = 2 * top - (a[1] + b[1]) / 2;
    return [a[0] + (b[0] - a[0]) * u, (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * mid + u * u * b[1]];
  }
  const span = (t, a, b) => clamp(0, 1, (t - a) / Math.max(1e-6, b - a));
  const mix = (a, b, u) => a + (b - a) * u;

  /** Where Nessie's head is at t: her hat sits there (her drawing bobs; this bobs with it). */
  function headAt(t) {
    const [x, y, h] = LAKE.nessie, k = h / 100;
    return [x - 59 * k, y + (-95 + Math.sin(t * 1.5) * 2.5) * k];
  }
  const HAT_S = 62, HAT_HEAD_S = 58;
  /** The hat afloat, at t. */
  function floating(t) { return { x: LAKE.hat[0] + 4 * Math.sin(t * 1.1), y: LAKE.hat[1] + 3 * Math.sin(t * 1.7), s: HAT_S, rot: 0.08 * Math.sin(t * 1.3), where: 'water' }; }
  function onHead(t) { const [x, y] = headAt(t); return { x, y, s: HAT_HEAD_S, rot: -0.18, where: 'head' }; }
  /** The top of a drawing (where a hat rides), and the bottom (where something hangs). */
  const topOf = th => [th.x, th.y - 0.31 * th.size];
  const bottomOf = th => [th.x, th.y + 0.3 * th.size];
  const ripple = (t, at, x, y) => (t >= at && t <= at + 1.2 ? [{ k: 'ripple', x, y, age: t - at }] : []);
  const hearts = (t, at) => (t >= at ? [{ k: 'hearts', age: t - at }] : []);

  /** The play-outs. Each: { T (seconds), at(t) -> what the scene shows at t (also after T: it holds, alive) }. */
  function act(kind) {
    const L = LAKE, shore = L.shore;
    const still = (t, extra) => Object.assign({ thing: { x: shore[0], y: shore[1], size: L.big, rot: 0, sub: 0 }, hat: floating(t), line: null, fx: [], nessie: 'sad' }, extra || {});
    // a boat or a swimmer: in at the edge, out to the hat, the hat aboard, over to Nessie, the hat up onto her head
    const afloat = swim => {
      const where = t => {
        const bob = (swim ? 5 : 4) * Math.sin(t * (swim ? 3 : 2.2)), rot = (swim ? 0.1 : 0.06) * Math.sin(t * (swim ? 3 : 1.8));
        if (t < 1) { const p = toss(shore, L.entry, smooth(t), 40); return { x: p[0], y: p[1], size: mix(L.big, L.afloat, smooth(t)), rot: -0.2 * Math.sin(Math.PI * smooth(t)), sub: 0 }; }
        const p = along([[1, L.entry[0], L.entry[1]], [3, L.hat[0], L.entry[1]], [3.4, L.hat[0], L.entry[1]], [5, L.give[0], L.give[1]]], t);
        return { x: p[0], y: p[1] + bob, size: L.afloat, rot, sub: swim ? 0.36 : 0 };
      };
      return {
        T: 7.4,
        at(t) {
          const thing = where(t);
          let hat = floating(t);
          if (t >= 3 && t < 3.4) { const q = toss([floating(3).x, floating(3).y], topOf(thing), span(t, 3, 3.4), 26); hat = { x: q[0], y: q[1], s: HAT_S, rot: 0, where: 'air' }; }
          else if (t >= 3.4 && t < 5.1) { const q = topOf(thing); hat = { x: q[0], y: q[1], s: HAT_S, rot: thing.rot, where: 'carried' }; }
          else if (t >= 5.1 && t < 6.1) { const u = span(t, 5.1, 6.1), q = toss(topOf(where(5.1)), headAt(t), u, 70); hat = { x: q[0], y: q[1], s: mix(HAT_S, HAT_HEAD_S, u), rot: -2 * Math.PI * u - 0.18 * u, where: 'air' }; }
          else if (t >= 6.1) hat = onHead(t);
          const fx = [].concat(ripple(t, 1, L.edge[0], L.edge[1]),
            swim ? ripple(t, 2.1, mix(L.entry[0], L.hat[0], 0.5), L.edge[1] - 10).concat(ripple(t, 4.2, mix(L.hat[0], L.give[0], 0.5), L.edge[1] - 14)) : [],
            ripple(t, 3.05, L.hat[0], L.hat[1] + 12), hearts(t, 6.1));
          return { thing, hat, line: null, fx, nessie: t >= 6.1 ? 'happy' : 'sad' };
        },
      };
    };
    // up and over, a swoop to the hat, up again, and the hat dropped onto her head from above
    const flyPath = [[0, shore[0], shore[1]], [1.2, 250, 236], [2, 340, 214], [2.6, L.hat[0], L.hat[1] - 46], [2.9, L.hat[0], L.hat[1] - 46],
      [4, 470, 170], [4.8, headAt(0)[0], 146], [5.3, headAt(0)[0], 146], [6.3, 690, 128]];
    const flier = t => { const p = along(flyPath, t); return { x: p[0], y: p[1] + (t > 1.2 ? 6 * Math.sin(t * 3.2) : 0), size: mix(L.big, L.flying, smooth(t / 1.2)), rot: 0.12 * Math.sin(t * 2), sub: 0 }; };
    const PLAYS = {
      sail: afloat(false),
      swim: afloat(true),
      fly: {
        T: 7.2,
        at(t) {
          const thing = flier(t);
          let hat = floating(t);
          if (t >= 2.75 && t < 4.95) { const q = bottomOf(thing); hat = { x: q[0], y: q[1] + 8, s: HAT_S, rot: 0.1 * Math.sin(t * 4), where: 'carried' }; }
          else if (t >= 4.95 && t < 5.45) {
            const u = span(t, 4.95, 5.45), b = bottomOf(flier(4.95)), from = [b[0], b[1] + 8], to = headAt(t);
            hat = { x: mix(from[0], to[0], u), y: mix(from[1], to[1], u * u), s: mix(HAT_S, HAT_HEAD_S, u), rot: -0.18 * u, where: 'air' };
          } else if (t >= 5.45) hat = onHead(t);
          return { thing, hat, line: null, fx: [].concat(ripple(t, 2.6, L.hat[0], L.hat[1] + 12), hearts(t, 5.45)), nessie: t >= 5.45 ? 'happy' : 'sad' };
        },
      },
      // it stays on the bank: a line out to the hat, the hat reeled in, then flicked up onto her head
      cast: {
        T: 6.3,
        at(t) {
          const rot = t < 0.3 ? -0.25 * smooth(t / 0.3) : (t < 0.55 ? mix(-0.25, 0.15, smooth((t - 0.3) / 0.25)) : (t < 3.6 ? 0.15 * (1 - smooth((t - 0.55) / 0.6)) : (t < 3.9 ? 0.2 * Math.sin((t - 3.6) / 0.3 * Math.PI) : 0.04 * Math.sin(t * 2))));
          const thing = { x: shore[0], y: shore[1], size: L.big, rot, sub: 0 };
          const tip = [thing.x + 0.26 * thing.size, thing.y - 0.28 * thing.size];
          let hat = floating(t), line = null;
          if (t >= 0.3 && t < 1.3) { const end = toss(tip, [floating(t).x, floating(t).y], span(t, 0.3, 1.3), 90); line = [tip[0], tip[1], end[0], end[1]]; }
          else if (t >= 1.3 && t < 3.6) {
            const from = floating(1.6), u = span(t, 1.6, 3.4);
            hat = t < 1.6 ? floating(t) : { x: mix(from.x, L.edge[0], smooth(u)), y: mix(from.y, L.edge[1] - 6, smooth(u)) + 2 * Math.sin(t * 6), s: HAT_S, rot: 0.1 * Math.sin(t * 5), where: 'water' };
            line = [tip[0], tip[1], hat.x, hat.y - 6];
          } else if (t >= 3.6 && t < 4.7) { const u = span(t, 3.6, 4.7), q = toss([L.edge[0], L.edge[1] - 6], headAt(t), u, 200); hat = { x: q[0], y: q[1], s: mix(HAT_S, HAT_HEAD_S, u), rot: -2 * Math.PI * u - 0.18 * u, where: 'air' }; }
          else if (t >= 4.7) hat = onHead(t);
          return { thing, hat, line, fx: [].concat(ripple(t, 1.3, L.hat[0], L.hat[1] + 12), hearts(t, 4.7)), nessie: t >= 4.7 ? 'happy' : 'sad' };
        },
      },
      // ---- what does not help: the hat stays where it is ----
      shy: {                                      // to the edge, one paw in, a shiver, and back
        T: 4,
        at(t) {
          const p = along([[0, shore[0], shore[1]], [1.2, 232, 500], [2.4, 232, 500], [3.6, shore[0], shore[1]]], t);
          const walking = (t < 1.2 || (t > 2.4 && t < 3.6)) ? -9 * Math.abs(Math.sin(t * 8)) : 0;
          const shiver = t >= 1.3 && t < 2.4 ? 3.5 * Math.sin(t * 55) : 0;
          return still(t, { thing: { x: p[0] + shiver, y: p[1] + walking, size: L.big, rot: 0, sub: 0 }, fx: ripple(t, 1.3, 262, 488) });
        },
      },
      sink: {                                     // to the edge, splosh, down it goes, and out it comes dripping
        T: 4,
        at(t) {
          const p = along([[0, shore[0], shore[1]], [1, L.edge[0], L.edge[1]], [2.4, L.edge[0], L.edge[1]], [3.6, shore[0], shore[1]]], t);
          const sub = t < 1 ? 0 : (t < 2.4 ? 0.65 * smooth((t - 1) / 1.2) : 0.65 * (1 - smooth((t - 2.4) / 0.6)));
          const fx = ripple(t, 1, L.edge[0], L.edge[1] + 6).concat(t >= 1.3 && t < 2.6 ? [{ k: 'bubbles', x: L.edge[0], y: L.edge[1] - 10, age: t - 1.3 }] : [],
            t >= 2.6 && t < 3.8 ? [{ k: 'drips', x: p[0], y: p[1], size: L.big, age: t - 2.6 }] : []);
          return still(t, { thing: { x: p[0], y: p[1], size: L.big, rot: 0.04 * Math.sin(t * 9), sub }, fx });
        },
      },
      stay: { T: 3, at: t => still(t, { thing: { x: shore[0], y: shore[1], size: L.big, rot: t < 2.4 ? 0.07 * Math.sin(t * 7) : 0, sub: 0 } }) },
      rise: {                                     // up into the sky, where it shines
        T: 4,
        at(t) {
          const p = along([[0, shore[0], shore[1]], [1.8, 126, 112]], t);
          return still(t, { thing: { x: p[0], y: p[1], size: mix(L.big, 170, smooth(t / 1.8)), rot: 0, sub: 0 },
            fx: (t >= 1.2 ? [{ k: 'rays', x: p[0], y: p[1], size: 170, t }] : []).concat(t >= 1.8 ? [{ k: 'spark', x: floating(t).x, y: floating(t).y - 10, age: t - 1.8 }] : []) });
        },
      },
      sway: { T: 3, at: t => still(t, { thing: { x: shore[0], y: shore[1], size: L.big, rot: 0.1 * Math.sin(t * 3), sub: 0 }, fx: [{ k: 'leaves', x: shore[0], y: shore[1] - 70, age: t }] }) },
      blast: {                                    // a shake, then straight up and out of the top of the picture
        T: 3,
        at(t) {
          const path = [[0.9, shore[0], shore[1]], [1.6, 290, 260], [2.3, 430, -170]];
          const p = t < 0.9 ? [shore[0] + 2.5 * Math.sin(t * 60), shore[1]] : along(path, t);
          const puffs = [];
          for (let i = 0; i < 8; i++) { const at = 0.9 + i * 0.16; if (t >= at && t < at + 1.4) { const q = along(path, at); puffs.push({ k: 'smoke', x: q[0], y: q[1] + 60, age: t - at }); } }
          return still(t, { thing: { x: p[0], y: p[1], size: L.big, rot: t < 0.9 ? 0 : 0.35 * smooth((t - 0.9) / 0.5), sub: 0 }, fx: puffs });
        },
      },
      spin: { T: 2.6, at: t => still(t, { thing: { x: shore[0], y: shore[1], size: L.big, rot: t < 2 ? t * 5 : 10, sub: 0 } }) },
      cheer: { T: 2.8, at: t => still(t, { thing: { x: shore[0], y: shore[1] - 30 * Math.abs(Math.sin(t * 5)), size: L.big, rot: 0, sub: 0 }, fx: [{ k: 'stars', x: shore[0], y: shore[1] - 90, age: t }] }) },
      woke: {                                     // a boat when boats are not allowed: the fish wake up, cross
        T: 6.4,
        at(t) {
          let p, size = L.afloat;
          if (t < 1) { p = toss(shore, L.entry, smooth(t), 40); size = mix(L.big, L.afloat, smooth(t)); }
          else if (t < 5.2) p = along([[1, L.entry[0], L.entry[1]], [2.6, 330, L.entry[1]], [3.8, 330, L.entry[1]], [5.2, L.entry[0], L.entry[1]]], t);
          else { p = toss(L.entry, shore, smooth(t - 5.2), 40); size = mix(L.afloat, L.big, smooth(t - 5.2)); }
          const fish = [];
          for (let i = 0; i < 3; i++) { const at = 2.6 + i * 0.3; if (t >= at && t < at + 0.8) fish.push({ k: 'fish', x: 300 + i * 46, y: 470, age: (t - at) / 0.8, turn: i % 2 ? -1 : 1 }); }
          return still(t, { thing: { x: p[0], y: p[1] + (t >= 1 && t < 5.2 ? 4 * Math.sin(t * 2.2) : 0), size, rot: 0, sub: 0 }, fx: fish.concat(ripple(t, 1, L.edge[0], L.edge[1])) });
        },
      },
      cold: {                                     // a swimmer when the water is icy: in, a shiver, and straight out again
        T: 4.2,
        at(t) {
          let p, size = L.afloat;
          if (t < 1) { p = toss(shore, L.entry, smooth(t), 40); size = mix(L.big, L.afloat, smooth(t)); }
          else if (t < 2.4) p = [L.entry[0] + 4 * Math.sin(t * 45), L.entry[1]];
          else { p = toss(L.entry, shore, smooth(t - 2.4), 50); size = mix(L.afloat, L.big, smooth(t - 2.4)); }
          const thing = { x: p[0], y: p[1], size, rot: 0, sub: t >= 1 && t < 2.4 ? 0.36 : 0 };
          return still(t, { thing, fx: ripple(t, 1, L.edge[0], L.edge[1]).concat(t >= 1 && t < 2.6 ? [{ k: 'shiver', x: thing.x, y: thing.y, size: thing.size }] : []) });
        },
      },
    };
    return PLAYS[kind] || PLAYS.stay;
  }
  /** The play-outs there are, by name. */
  const ACTS = ['sail', 'swim', 'fly', 'cast', 'shy', 'sink', 'stay', 'rise', 'sway', 'blast', 'spin', 'cheer', 'woke', 'cold'];
  /** The scene at rest: the hat afloat, Nessie waiting for it, and (when there is one) the drawing on the bank. */
  const rest = t => ({ thing: { x: LAKE.shore[0], y: LAKE.shore[1], size: LAKE.big, rot: 0, sub: 0 }, hat: floating(t), line: null, fx: [], nessie: 'sad' });

  // ---- painting it ----------------------------------------------------------------------------------
  function made(w, h) { const el = document.createElement('canvas'); el.width = w; el.height = h; return el; }
  /** The place, once: Cryptid Corner's lake at that time of day (a plain one where that is missing). */
  function backdrop(place, when) {
    const bg = made(W, H), c = bg.getContext('2d');
    const C = window.Cryptid;
    if (C && C.scene && typeof C.scene.back === 'function') C.scene.back(c, place, when);
    else {
      const g = c.createLinearGradient(0, 0, 0, 330); g.addColorStop(0, '#7ec8f2'); g.addColorStop(1, '#cfeaf9');
      c.fillStyle = g; c.fillRect(0, 0, W, 330);
      c.fillStyle = '#5d8f5d'; c.fillRect(0, 290, W, 40);
      c.fillStyle = '#3d8fd8'; c.fillRect(0, 330, W, 162);
      c.fillStyle = '#5aa83c'; c.fillRect(0, 492, W, H - 492);
    }
    let water = '#3d8fd8';
    try { const d = c.getImageData(520, 470, 1, 1).data; water = `rgb(${d[0]},${d[1]},${d[2]})`; } catch (e) { /* the colour it usually is */ }
    return { bg, water };
  }
  function oval(c, fill, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, Math.abs(rx)), Math.max(0.1, Math.abs(ry)), rot || 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); }
  /** Nessie's hat: a red tartan bonnet with a yellow bobble on top (she is from Scotland). Its middle at x, y; s wide. */
  function hatAt(c, h) {
    c.save();
    c.translate(h.x, h.y); c.rotate(h.rot || 0);
    const s = h.s;
    oval(c, 'rgba(0,0,0,0.18)', 0, s * 0.2, s * 0.46, s * 0.08);
    oval(c, '#1f3b2c', 0, s * 0.11, s * 0.4, s * 0.09);
    c.save();
    c.beginPath(); c.ellipse(0, 0, s * 0.5, s * 0.19, 0, 0, Math.PI * 2); c.clip();
    c.fillStyle = '#c0392b'; c.fillRect(-s * 0.5, -s * 0.2, s, s * 0.4);
    c.strokeStyle = 'rgba(20,60,35,0.75)'; c.lineWidth = Math.max(1, s * 0.05);
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * s * 0.18, -s * 0.2); c.lineTo(i * s * 0.18, s * 0.2); c.stroke(); }
    c.beginPath(); c.moveTo(-s * 0.5, -s * 0.04); c.lineTo(s * 0.5, -s * 0.04); c.stroke();
    c.strokeStyle = 'rgba(255,230,150,0.6)'; c.lineWidth = Math.max(0.6, s * 0.02);
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * s * 0.18 + s * 0.09, -s * 0.2); c.lineTo(i * s * 0.18 + s * 0.09, s * 0.2); c.stroke(); }
    c.restore();
    oval(c, '#f1c40f', s * 0.06, -s * 0.2, s * 0.11, s * 0.11);
    oval(c, 'rgba(255,255,255,0.45)', s * 0.03, -s * 0.23, s * 0.04, s * 0.035);
    c.restore();
  }
  /** The child's drawing where the play-out has it (its own picture as a stand-in where there is no drawing). */
  function thingAt(c, look, th, t) {
    const x = th.x, y = th.y, size = th.size;
    c.save();
    c.translate(x, y); c.rotate(th.rot || 0); c.translate(-x, -y);
    if (look.drawing && window.Doodle && typeof window.Doodle.paint === 'function') {
      c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 5;          // (a dark edge round every line: a white crayon shows against the sky too)
      window.Doodle.paint(c, look.drawing, { at: [x - size * 0.5, y - size * 0.56, size], kind: 'float', t, free: true });
    } else {
      c.font = `${Math.round(size * 0.5)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(look.emoji || '❓', x, y);
    }
    c.restore();
    if (th.sub > 0) {                                  // under the water: the lake closes over its lower part
      const bottom = y + 0.3 * size, level = bottom - th.sub * 0.6 * size, to = Math.min(bottom + 6, LAKE.shoreline);
      if (to > level) {
        c.save();
        c.globalAlpha = 0.84; c.fillStyle = look.water || '#3d8fd8'; c.fillRect(x - 0.4 * size, level, 0.8 * size, to - level);
        c.globalAlpha = 0.7; c.strokeStyle = '#ffffff'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(x - 0.36 * size, level); for (let i = 1; i <= 8; i++) c.lineTo(x - 0.36 * size + i * 0.09 * size, level + 3 * Math.sin(i * 1.9 + t * 7)); c.stroke();
        c.restore();
      }
    }
  }
  function heart(c, x, y, s, alpha) {
    c.save(); c.globalAlpha = alpha; c.fillStyle = '#ff5d7a'; c.translate(x, y); c.scale(s / 20, s / 20);
    c.beginPath(); c.moveTo(0, 6); c.bezierCurveTo(-12, -4, -6, -14, 0, -6); c.bezierCurveTo(6, -14, 12, -4, 0, 6); c.fill(); c.restore();
  }
  function fishAt(c, x, y, s, turn) {
    c.save(); c.translate(x, y); c.scale(turn, 1);
    oval(c, '#ff9f43', 0, 0, s, s * 0.5);
    c.beginPath(); c.moveTo(-s * 0.8, 0); c.lineTo(-s * 1.5, -s * 0.5); c.lineTo(-s * 1.5, s * 0.5); c.closePath(); c.fillStyle = '#e67e22'; c.fill();
    oval(c, '#fff', s * 0.5, -s * 0.12, s * 0.17, s * 0.17); oval(c, '#222', s * 0.55, -s * 0.1, s * 0.08, s * 0.08);
    c.strokeStyle = '#222'; c.lineWidth = Math.max(1, s * 0.08); c.beginPath(); c.moveTo(s * 0.32, -s * 0.4); c.lineTo(s * 0.68, -s * 0.28); c.stroke();   // a cross eyebrow: woken up
    c.restore();
  }
  function effect(c, f, t) {
    if (f.k === 'ripple') {
      const a = clamp(0, 1, 1 - f.age / 1.2);
      c.save(); c.strokeStyle = `rgba(255,255,255,${(0.8 * a).toFixed(3)})`; c.lineWidth = 3;
      for (let i = 0; i < 2; i++) { const r = 14 + f.age * 60 - i * 18; if (r > 2) { c.beginPath(); c.ellipse(f.x, f.y, r, r * 0.3, 0, 0, Math.PI * 2); c.stroke(); } }
      c.restore();
    } else if (f.k === 'hearts') {
      const [hx, hy] = headAt(t);
      for (let i = 0; i < 6; i++) { const age = f.age - i * 0.22; if (age < 0) continue; const u = (age % 1.8) / 1.8; heart(c, hx + 40 * Math.sin(i * 2.1 + age * 2), hy - 30 - u * 110, 16 + (i % 3) * 5, clamp(0, 1, 1 - u)); }
    } else if (f.k === 'fish') {
      const p = toss([f.x - 24 * f.turn, f.y], [f.x + 24 * f.turn, f.y], f.age, 70);
      fishAt(c, p[0], p[1], 15, f.turn);
    } else if (f.k === 'bubbles') {
      c.save(); c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2;
      for (let i = 0; i < 6; i++) { const age = (f.age * 1.4 + i * 0.37) % 1.2; c.beginPath(); c.arc(f.x - 30 + i * 12, f.y - age * 70, 3 + (i % 3) * 2, 0, Math.PI * 2); c.stroke(); }
      c.restore();
    } else if (f.k === 'drips') {
      for (let i = 0; i < 5; i++) { const age = (f.age * 1.6 + i * 0.3) % 0.9; oval(c, 'rgba(160,210,255,0.9)', f.x - 0.25 * f.size + i * 0.12 * f.size, f.y + 0.28 * f.size + age * 40, 3, 5); }
    } else if (f.k === 'smoke') {
      const a = clamp(0, 1, 1 - f.age / 1.4);
      oval(c, `rgba(235,235,235,${(0.75 * a).toFixed(3)})`, f.x + 10 * Math.sin(f.age * 3), f.y + f.age * 20, 12 + f.age * 22, 10 + f.age * 18);
    } else if (f.k === 'rays') {
      c.save(); c.translate(f.x, f.y); c.rotate(f.t * 0.6); c.strokeStyle = 'rgba(255,214,90,0.85)'; c.lineWidth = 5;
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.beginPath(); c.moveTo(Math.cos(a) * f.size * 0.36, Math.sin(a) * f.size * 0.36); c.lineTo(Math.cos(a) * f.size * 0.52, Math.sin(a) * f.size * 0.52); c.stroke(); }
      c.restore();
    } else if (f.k === 'spark') {
      const ink = `rgba(255,240,170,${(0.6 + 0.4 * Math.sin(f.age * 9)).toFixed(3)})`;
      for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + f.age * 2; oval(c, ink, f.x + Math.cos(a) * 34, f.y + Math.sin(a) * 16, 4, 4); }
    } else if (f.k === 'leaves') {
      for (let i = 0; i < 7; i++) { const age = (f.age * 0.7 + i * 0.29) % 1.6; oval(c, ['#6aa84f', '#a3c45a', '#c98b3a'][i % 3], f.x - 60 + i * 20 + 14 * Math.sin(age * 5 + i), f.y + age * 70, 7, 3.5, age * 4 + i); }
    } else if (f.k === 'stars') {
      c.save(); c.fillStyle = '#FFCB05'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center';
      for (let i = 0; i < 3; i++) c.fillText('!', f.x - 60 + i * 60, f.y - 10 * Math.abs(Math.sin(f.age * 5 + i)));
      c.restore();
    } else if (f.k === 'shiver') {
      c.save(); c.strokeStyle = 'rgba(200,235,255,0.95)'; c.lineWidth = 3;
      [-1, 1].forEach(side => { for (let i = 0; i < 3; i++) { const x = f.x + side * (0.36 * f.size + i * 9), y0 = f.y - 0.2 * f.size; c.beginPath(); c.moveTo(x, y0); for (let j = 1; j <= 4; j++) c.lineTo(x + side * (j % 2 ? 5 : -5), y0 + j * 9); c.stroke(); } });
      c.restore();
    }
  }
  /** Nessie's thought, in a bubble over her: what she is waiting for, or puzzled. */
  function thought(c, t, text) {
    const [hx, hy] = headAt(t);
    const x = hx - 70, y = hy - 70;
    c.save();
    c.font = 'bold 26px "Comic Sans MS", "Chalkboard SE", "Marker Felt", sans-serif';
    const w = c.measureText(text).width + 30;
    c.fillStyle = 'rgba(255,255,255,0.94)';
    c.beginPath();
    if (c.roundRect) c.roundRect(x - w / 2, y - 22, w, 44, 18); else c.rect(x - w / 2, y - 22, w, 44);
    c.fill();
    oval(c, 'rgba(255,255,255,0.94)', x + 26, y + 30, 7, 6); oval(c, 'rgba(255,255,255,0.94)', x + 40, y + 44, 4.5, 4);
    c.fillStyle = '#2b2116'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + 1);
    c.restore();
  }
  /** One frame of the scene. `look`: { bg, water, drawing (fitted), emoji, hide (no drawing on the bank), words (Nessie's thought, '' for none) }. */
  function paint(c, look, f, t) {
    c.clearRect(0, 0, W, H);
    if (look.bg) c.drawImage(look.bg, 0, 0);
    c.save(); c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 2;   // the water glinting
    for (let i = 0; i < 6; i++) { const y = 352 + i * 22, x = ((i * 157 + t * (18 + i * 4)) % (W + 160)) - 120; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 70, y); c.stroke(); }
    c.restore();
    (f.fx || []).filter(x => x.k === 'ripple').forEach(x => effect(c, x, t));
    const F = window.CryptidFriends;
    if (F && typeof F.draw === 'function') F.draw(c, 'nessie', LAKE.nessie[0], LAKE.nessie[1], LAKE.nessie[2], t, 'portrait');
    if (f.hat && f.hat.where === 'water') hatAt(c, f.hat);
    if (f.thing && !look.hide) thingAt(c, look, f.thing, t);
    if (f.line) {
      const [x1, y1, x2, y2] = f.line;
      c.save(); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + 24, x2, y2); c.stroke(); c.restore();
    }
    if (f.hat && f.hat.where !== 'water') hatAt(c, f.hat);
    (f.fx || []).filter(x => x.k !== 'ripple').forEach(x => effect(c, x, t));
    if (look.words && f.nessie !== 'happy') thought(c, t, look.words);
  }

  /** A living scene on a canvas: at rest, or playing an idea out. stop() ends it (as does the canvas leaving the page). */
  function Scene(canvas, look) {
    const c = canvas.getContext('2d');
    let script = null, from = 0, done = null, frame = 0, gone = false;
    const began = Date.now();
    const tick = () => {
      if (gone || !document.body.contains(canvas)) { gone = true; if (done) { const d = done; done = null; d(); } return; }
      const now = (Date.now() - began) / 1000;
      let f;
      if (script) {
        const local = now - from;
        f = script.at(local);
        if (local >= script.T && done) { const d = done; done = null; d(); }
      } else f = rest(now);
      try { paint(c, look, f, now); } catch (e) { /* a frame missed */ }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return {
      /** Play an idea out: resolves once it has finished (at once if the scene has gone). */
      play(kind) {
        if (gone) return Promise.resolve();
        script = act(kind); from = (Date.now() - began) / 1000;
        return new Promise(resolve => { done = resolve; });
      },
      stop() { gone = true; cancelAnimationFrame(frame); if (done) { const d = done; done = null; d(); } },
    };
  }

  // ---- the challenge --------------------------------------------------------------------------------
  function rescue(host, o) {
    o = o || {};
    const key = o.data && PROBLEMS[o.data.problem] ? o.data.problem : 'hat';
    const p = PROBLEMS[key], s = p.says;
    const level = clamp(3, 14, Math.round(Number(o.level) || 8));
    const rng = typeof o.rng === 'function' ? o.rng : Math.random;
    const banned = p.banned(level), rule = s.rule[banned.join(' ')] || '';
    const hintName = p.hint(level);
    const offer = choicesFor(key, level, rng);
    const plan = planFor(key, rng);
    const told = plan.ask + (rule ? ' ' + rule : '');
    const drawLine = rule ? 'Fetch the hat! ' + rule : plan.draw;
    let scenery = null, gone = false, finish = null, scenes = [], tool = null, watch = 0, talkN = 0;
    let misses = 0, judgeOn = false, again = 0;
    const alive = () => !gone && (typeof o.alive !== 'function' || o.alive()) && !!host && document.body.contains(host);
    try { if (typeof o.ahead === 'function') o.ahead(linesOf(key, level, plan)); } catch (e) { /* said as it comes */ }

    const clear = () => {
      scenes.forEach(sc => sc.stop()); scenes = [];
      if (tool) { tool.destroy(); tool = null; }
    };
    const end = result => {
      if (gone) return;
      gone = true;
      clearInterval(watch);
      clear();
      if (finish) finish(result);
    };
    /** He says it (and it is shown in his bubble), his mouth going while he does. */
    const tell = text => {
      const mine = ++talkN;
      const bubble = host.querySelector('.qm-rescue-say span');
      if (bubble) bubble.textContent = text;
      const prof = host.querySelector('.qg-cc-prof');
      if (prof) prof.classList.add('talking');
      let said;
      try { said = Promise.resolve(typeof o.say === 'function' ? o.say(text) : true); } catch (e) { said = Promise.resolve(true); }
      return said.catch(() => true).then(ok => { if (mine === talkN) { const pr = host.querySelector('.qg-cc-prof'); if (pr) pr.classList.remove('talking'); } return ok; });
    };
    /** Show this in his bubble again (once something else has been said there), without saying it. */
    const show = text => { const b = host.querySelector('.qm-rescue-say span'); if (b) b.textContent = text; };
    const sound = right => { try { if (typeof o.sound === 'function') o.sound(right); } catch (e) { /* quiet */ } };
    const pop = () => { try { if (typeof o.pop === 'function') o.pop(); } catch (e) { /* quiet */ } };
    const prof = () => (window.Cryptid && typeof window.Cryptid.professor === 'function' ? window.Cryptid.professor('tiny') : '<span class="qm-rescue-prof-stand" aria-hidden="true">🎩</span>');
    const fitted = drawing => {
      if (!drawing) return null;
      try { return window.Cryptid && typeof window.Cryptid.fitDrawing === 'function' ? window.Cryptid.fitDrawing(drawing) : drawing; } catch (e) { return drawing; }
    };
    /** A canvas made as big as its box allows, keeping its shape. (Measured in the page's own pixels: on the
     *  wall the whole page may be zoomed, and what the screen shows is not what a style sets.) */
    const fitInto = (box, el, aspect) => {
      if (!box || !el) return;
      const w = Math.max(60, Math.floor(Math.min(box.clientWidth, box.clientHeight * aspect))), h = Math.floor(w / aspect);
      el.style.width = w + 'px'; el.style.height = h + 'px';
    };
    let refit = () => {};
    const sizer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { if (!gone) refit(); }) : null;
    const hearBtn = () => '<button type="button" class="qm-rescue-hear" data-do="hear" aria-label="Hear it again">🔊</button>';

    // ---- the problem, big: Nessie, and her hat out on the water ----
    const intro = () => {
      clear();
      host.innerHTML = `
        <div class="qm-rescue qm-rescue-stage">
          <div class="qm-rescue-scenebox"><canvas class="qm-rescue-scene" width="${W}" height="${H}" aria-label="The lake: Nessie, and her hat floating far out on the water"></canvas></div>
          <div class="qg-cc-talk qm-rescue-talk">${prof()}<div class="qg-cc-bubble qm-rescue-say"><span>${esc(told)}</span></div></div>
          <div class="qm-rescue-foot"><button type="button" class="qg-again" data-do="hear">🔊 Again</button><button type="button" class="quiz-big" data-do="go">✏️ Let's draw!</button></div>
        </div>`;
      const box = host.querySelector('.qm-rescue-scenebox'), canvas = host.querySelector('.qm-rescue-scene');
      refit = () => fitInto(box, canvas, W / H);
      refit();
      scenes.push(Scene(canvas, Object.assign({ drawing: null, hide: true, words: 'My hat!' }, scenery)));
      host.querySelector('[data-do="hear"]').addEventListener('click', () => { pop(); tell(told); });
      host.querySelector('[data-do="go"]').addEventListener('click', () => { pop(); draw(); });
      (async () => {
        await tell(plan.ask);
        if (rule && alive() && host.contains(canvas)) { await tell(rule); if (host.contains(canvas)) show(told); }
      })();
    };

    // ---- the page to draw on, the problem small above it ----
    const draw = () => {
      clear();
      const hinting = misses >= hintAfter(level);
      const hint = THINGS[hintName] || ['💡'];
      host.innerHTML = `
        <div class="qm-rescue qm-rescue-draw">
          <div class="qm-rescue-top">
            <canvas class="qm-rescue-thumb" width="${W}" height="${H}" aria-hidden="true"></canvas>
            <div class="qg-cc-bubble qm-rescue-say"><span>${esc(drawLine)}</span></div>
            ${hearBtn()}
          </div>
          ${hinting ? `<div class="qm-rescue-hint"><i aria-hidden="true">💡</i><span class="qm-rescue-hint-pic" aria-hidden="true">${hint[0]}</span><b>Try ${esc(hintName)}!</b>
            <button type="button" class="qg-again" data-do="lend">🎩 Borrow his</button></div>` : ''}
          <div class="qm-rescue-sheetbox"><div class="qm-rescue-sheet"><canvas class="qg-canvas" width="720" height="720" aria-label="The page to draw on"></canvas></div></div>
          <div class="qm-rescue-tools">
            <div class="qg-crayons" role="group" aria-label="Crayons">${window.Doodle.CRAYONS.map((ink, i) => `<button type="button" class="${i ? '' : 'on'}" data-color="${ink}" style="--ink:${ink}" aria-label="Crayon ${i + 1}"></button>`).join('')}</div>
            <button type="button" class="qg-thick on" data-width="2.6" aria-label="A thin line"><i style="--w:6px"></i></button>
            <button type="button" class="qg-thick" data-width="5.4" aria-label="A thick line"><i style="--w:13px"></i></button>
            <div class="qg-stickers" role="group" aria-label="Stick on"><button type="button" data-part="eye" aria-label="Eyes">👀</button></div>
          </div>
          <div class="qm-rescue-foot"><button type="button" class="qg-again" data-do="undo">↶ Undo</button><button type="button" class="qg-clear" data-do="clear">Start over</button><button type="button" class="quiz-big" data-do="done">Done ✓</button></div>
        </div>`;
      const root = host.querySelector('.qm-rescue-draw');
      const box = root.querySelector('.qm-rescue-sheetbox'), sheet = root.querySelector('.qm-rescue-sheet');
      refit = () => { const side = Math.max(120, Math.floor(Math.min(box.clientWidth, box.clientHeight)) - 2); sheet.style.width = side + 'px'; sheet.style.height = side + 'px'; };
      refit();
      scenes.push(Scene(root.querySelector('.qm-rescue-thumb'), Object.assign({ drawing: null, hide: true, words: '' }, scenery)));
      const mine = tool = window.Doodle.sheet(root.querySelector('.qg-canvas'), { start: [] });
      const crayons = [...root.querySelectorAll('[data-color]')], eye = root.querySelector('[data-part="eye"]'), thick = [...root.querySelectorAll('[data-width]')];
      crayons.forEach(b => b.addEventListener('click', () => { crayons.forEach(x => x.classList.toggle('on', x === b)); eye.classList.remove('on'); mine.setColor(b.dataset.color); mine.stick(''); }));
      eye.addEventListener('click', () => { const on = !eye.classList.contains('on'); eye.classList.toggle('on', on); mine.stick(on ? 'eye' : ''); show(on ? 'Tap where an eye goes.' : drawLine); });
      thick.forEach(b => b.addEventListener('click', () => { thick.forEach(x => x.classList.toggle('on', x === b)); mine.setWidth(Number(b.dataset.width)); }));
      root.querySelector('[data-do="undo"]').addEventListener('click', () => mine.undo());
      root.querySelector('[data-do="clear"]').addEventListener('click', () => mine.clear());
      root.querySelector('[data-do="hear"]').addEventListener('click', () => { pop(); tell(told); });
      const lend = root.querySelector('[data-do="lend"]');
      if (lend) lend.addEventListener('click', () => { if (!gone && mine === tool) { pop(); borrow(); } });
      let done = false;
      root.querySelector('[data-do="done"]').addEventListener('click', async () => {
        if (done || gone || mine !== tool) return;
        const count = mine.count();
        if (!(count.lines + count.parts)) { tell(SAYS.empty); return; }
        done = true;
        pop();
        mine.lock();
        const drawing = window.Doodle.plain(mine.drawing());
        root.querySelector('.qm-rescue-tools').classList.add('gone');
        root.querySelector('.qm-rescue-foot').innerHTML = '<div class="qm-rescue-looking">🔍</div>';
        mine.alive('wiggle');
        if (!judgeOn) { await wait(600); if (alive() && mine === tool) picking(drawing, false); return; }
        tell(plan.look);
        const seen = await judged(drawing, count);
        if (!alive() || mine !== tool) return;
        if (seen === SCRIBBLE || THINGS[seen]) {
          if (seen !== SCRIBBLE) await tell(fill(pickOne(SAYS.saw, rng), seen));
          if (alive() && mine === tool) play(seen, '', true, drawing);
        } else picking(drawing, false);
      });
      if (hinting) tell(fill(SAYS.hint, hintName)).then(() => { if (mine === tool) show(drawLine); });
      else if (again) tell(pickOne(SAYS.again, rng)).then(() => { if (mine === tool) show(drawLine); });
      else tell(drawLine);
    };
    /** The judge's word on a drawing, or null (no answer in time, or a word that is not on the list). */
    const judged = async (drawing, count) => {
      try {
        const asked = fetch('/api/doodle/which', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: window.Doodle.picture(drawing), choices: p.offer, strokes: count.lines + count.parts }),
        }).then(r => r.json()).then(v => (v && typeof v.shows === 'string' ? v.shows : null)).catch(() => null);
        return await Promise.race([asked, wait(JUDGE_WAIT).then(() => null)]);
      } catch (e) { return null; }
    };

    /** The child's drawing, small and alive, beside a question about it. */
    const alivePicture = (canvas, drawing) => {
      if (!canvas || !drawing || !window.Doodle) return;
      const pen = canvas.getContext('2d'), began = Date.now();
      const loop = () => {
        if (gone || !document.body.contains(canvas)) return;
        pen.clearRect(0, 0, 300, 300);
        try { window.Doodle.paint(pen, drawing, { at: [0, 0, 300], kind: 'wiggle', t: (Date.now() - began) / 1000 }); } catch (e) { return; }
        requestAnimationFrame(loop);
      };
      loop();
    };
    /** A question about the drawing, with big pictures to tap. */
    const asking = (drawing, question, tiles, cols, cls, then) => {
      clear();
      host.innerHTML = `
        <div class="qm-rescue qm-rescue-pick">
          <div class="qm-rescue-top">
            <canvas class="qm-rescue-mine" width="300" height="300" aria-label="Your drawing"></canvas>
            <div class="qg-cc-bubble qm-rescue-say"><span>${esc(question)}</span></div>
            ${hearBtn()}
          </div>
          <div class="qm-rescue-grid ${cls}" style="--cols:${cols}">${tiles.map(([value, pic, name, extra]) =>
            `<button type="button" class="qm-rescue-thing ${extra || ''}" data-value="${esc(value)}"><i aria-hidden="true">${pic}</i><b>${esc(name)}</b></button>`).join('')}</div>
        </div>`;
      refit = () => {};
      alivePicture(host.querySelector('.qm-rescue-mine'), drawing);
      host.querySelector('[data-do="hear"]').addEventListener('click', () => { pop(); tell(question); });
      let taken = false;
      host.querySelectorAll('[data-value]').forEach(b => b.addEventListener('click', () => {
        if (taken || gone) return;
        taken = true;
        pop();
        b.classList.add('on');
        then(b.dataset.value);
      }));
      tell(question);
    };
    // ---- what is it? pictures to tap ----
    const picking = (drawing, correcting) => asking(drawing, correcting ? SAYS.notIt : plan.pick,
      offer.map(n => [n, THINGS[n][0], words(n).label]).concat([['?', '❓', 'Something else', 'other']]), offer.length + 1 > 12 ? 4 : 3, '',
      value => (value === '?' ? other(drawing) : play(value, '', false, drawing)));
    /** Something else: what can it do? */
    const other = drawing => asking(drawing, SAYS.other,
      Object.keys(HOWS).map(h => [h, HOWS[h][0], HOWS[h][1]]).concat([['', '✋', 'None of those', 'other']]), 2, 'hows',
      value => play(MINE, value, false, drawing));

    // ---- it plays out ----
    const play = async (name, how, judgedSo, drawing, lent) => {
      clear();
      const out = outcome(key, name, level, how);
      host.innerHTML = `
        <div class="qm-rescue qm-rescue-stage">
          <div class="qm-rescue-scenebox"><canvas class="qm-rescue-scene" width="${W}" height="${H}" aria-label="The lake: your idea at work"></canvas></div>
          <div class="qg-cc-talk qm-rescue-talk">${prof()}<div class="qg-cc-bubble qm-rescue-say"><span></span></div></div>
          <div class="qm-rescue-foot"></div>
        </div>`;
      const box = host.querySelector('.qm-rescue-scenebox'), canvas = host.querySelector('.qm-rescue-scene');
      refit = () => fitInto(box, canvas, W / H);
      refit();
      const scene = Scene(canvas, Object.assign({ drawing: fitted(drawing), emoji: (THINGS[name] || ['❓'])[0], words: out.helps ? '' : '?' }, scenery));
      scenes.push(scene);
      const said = tell(lineFor(key, name, out, plan));
      await Promise.all([scene.play(out.act), said]);
      if (!alive() || !host.contains(canvas)) return;
      if (out.helps) {
        sound(true);
        await tell(plan.yay);
        if (!alive() || !host.contains(canvas)) return;
        await wait(700);
        return end({ done: true, first: misses === 0 && !lent, tries: misses + 1, score: scoreFor(misses, !!lent), thing: name, how: out.how, drawing: drawing || null });
      }
      sound(false);
      misses += 1;
      again += 1;
      const hinting = misses >= hintAfter(level), nudging = misses >= hintAfter(level) + 2;
      const foot = host.querySelector('.qm-rescue-foot');
      foot.innerHTML = `
        ${judgedSo ? `<button type="button" class="qg-again" data-do="not">🤔 ${name === SCRIBBLE ? 'I can tell you' : `It isn't ${esc(words(name).a)}!`}</button>` : ''}
        ${hinting ? `<button type="button" class="qg-again${nudging ? ' nudge' : ''}" data-do="lend">🎩 Borrow his ${esc(words(hintName).thing)}</button>` : ''}
        <button type="button" class="quiz-big" data-do="redraw">✏️ Draw again</button>`;
      const next = {
        not: () => { misses = Math.max(0, misses - 1); again = Math.max(0, again - 1); picking(drawing, true); },    // the judge got it wrong: that miss was not theirs
        lend: borrow, redraw: draw,
      };
      foot.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => { if (gone) return; pop(); next[b.dataset.do](); }));
      if (nudging) tell(fill(SAYS.lend, hintName));
    };
    /** The professor lends his own. */
    const borrow = () => play(hintName, '', false, LENT[hintName] || null, true);

    return new Promise(resolve => {
      if (!host || !window.Doodle || typeof window.Doodle.sheet !== 'function') { resolve({ done: true, first: false, tries: 0, score: 0 }); return; }
      finish = resolve;
      scenery = backdrop(p.place, o.when || p.when);
      if (sizer) sizer.observe(host);
      watch = setInterval(() => { if (!alive()) end({ done: false }); }, 400);
      // is there a judge? (no answer quickly, and the child says what it is)
      Promise.race([fetch('/api/doodle/judge').then(r => r.json()).then(d => !!(d && d.on)).catch(() => false), wait(2500).then(() => false)])
        .then(on => { judgeOn = on; });
      intro();
    }).then(result => { if (sizer) sizer.disconnect(); return result; });
  }

  return { PROBLEMS, THINGS, HOWS, MINE, SCRIBBLE, LENT, LAKE, SAYS, ACTS, outcome, choicesFor, hintAfter, scoreFor, planFor, lineFor, linesOf, words, fill, act, rest, headAt, paint, rescue };
})();
window.QuestRescue = QuestRescue;
window.QuestMinis.rescue = QuestRescue.rescue;
