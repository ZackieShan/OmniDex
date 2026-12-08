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
 * does, and the rules by level; its scene (where everything is, and how each idea plays out) is its row
 * of VIEWS. Chapter 1 has 'hat'. Chapter 2 has 'ledge': in the desert, one of the Little Green Men has
 * climbed a tall rock and cannot get down; a ladder, a slide, a trampoline, a helicopter, a parachute
 * bring him down (he says a line or two himself, in his own voice, where the expedition gives one).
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

  /** How a thing is spoken of: {a} 'a boat', {A} 'A boat', {the} 'the boat', {The} 'The boat', {thing} 'boat'.
   *  (`things`: the problem's own list of what may be drawn; the hat's when none is given.) */
  function words(name, things) {
    const one = (things || THINGS)[name];
    const the = name === MINE ? MINE : ((one && one[2]) || String(name).replace(/^an? /, 'the '));
    const label = cap(String(name).replace(/^(an?|the) /, ''));
    return { a: name, A: cap(name), the, The: cap(the), label, thing: label.toLowerCase() };
  }
  const fill = (line, name, things) => { const w = words(name || MINE, things); return String(line).replace(/\{(a|A|the|The|thing)\}/g, (all, k) => w[k]); };

  // ---- Chapter 2's problem: what may be drawn to help one of the Little Green Men down off a tall rock ----
  // (where the older emoji have no picture of a thing, it is drawn here: a ladder, a rope, a slide, a trampoline,
  //  a hot air balloon; and what bounces)
  const svg = body => `<svg class="qm-rescue-svg" viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
  const PICS = {
    ladder: svg('<g fill="none" stroke-linecap="round"><path d="M15 4L12 44M33 4L36 44" stroke="#c08552" stroke-width="4.6"/>' +
      '<path d="M14.4 12H33.6M13.8 20H34.2M13.2 28H34.8M12.6 36H35.4" stroke="#f1c27d" stroke-width="3.4"/></g>'),
    rope: svg('<g fill="none" stroke="#d9a066" stroke-width="3.2" stroke-linecap="round"><ellipse cx="21" cy="31" rx="15" ry="6.5"/><ellipse cx="21" cy="24" rx="15" ry="6.5"/>' +
      '<ellipse cx="21" cy="17" rx="15" ry="6.5"/><path d="M36 31C42 34 43 40 40 45"/></g>'),
    slide: svg('<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M34 9V44M43 9V44" stroke="#aab6c3" stroke-width="3"/>' +
      '<path d="M34 17H43M34 25H43M34 33H43" stroke="#aab6c3" stroke-width="2.6"/><path d="M31 9H45" stroke="#aab6c3" stroke-width="3.4"/>' +
      '<path d="M33 10C26 13 21 31 10 39L4 42" stroke="#ff5d5d" stroke-width="6"/></g>'),
    trampoline: svg('<g stroke-linecap="round"><path d="M9 26L6 42M39 26L42 42M18 29L17 43M30 29L31 43" stroke="#aab6c3" stroke-width="3"/>' +
      '<ellipse cx="24" cy="24" rx="19" ry="6.5" fill="#23345a" stroke="#4dabf7" stroke-width="3.4"/>' +
      '<path d="M24 3V13M19.5 7.5L24 3L28.5 7.5" fill="none" stroke="#FFCB05" stroke-width="3"/></g>'),
    balloon: svg('<path d="M24 3C12 3 7 12 9 21C11 28 18 31 20 35H28C30 31 37 28 39 21C41 12 36 3 24 3Z" fill="#ff5d5d"/>' +
      '<path d="M24 3C18 9 18 27 21 35M24 3C30 9 30 27 27 35" fill="none" stroke="#FFCB05" stroke-width="3"/>' +
      '<path d="M20.5 35L21.5 39.5M27.5 35L26.5 39.5" stroke="#e9edf3" stroke-width="1.6"/><rect x="19" y="39" width="10" height="7" rx="1.6" fill="#c08552"/>'),
    bounce: svg('<path d="M5 44Q13 12 21 44Q29 12 37 44" fill="none" stroke="#FFCB05" stroke-width="2.6" stroke-dasharray="3.5 3.5" stroke-linecap="round"/>' +
      '<circle cx="29" cy="21" r="7" fill="#ff7ac6"/><path d="M3 45.5H45" stroke="#aab6c3" stroke-width="2.4" stroke-linecap="round"/>'),
  };
  /** What may be drawn for the ledge, and how it brings him down: climb (down it), slide (down it), bounce, fly, float ('' = it does not). */
  const LEDGE_THINGS = {
    'a ladder': [PICS.ladder, 'climb'],
    'a rope': [PICS.rope, 'climb'],
    'a slide': [PICS.slide, 'slide'],
    'a giraffe': ['🦒', 'slide'],
    'a trampoline': [PICS.trampoline, 'bounce'],
    'a kangaroo': ['🦘', 'bounce'],
    'a helicopter': ['🚁', 'fly'],
    'a bird': ['🐦', 'fly'],
    'a hot air balloon': [PICS.balloon, 'fly'],
    'a dragon': ['🐉', 'fly'],
    'a parachute': ['🪂', 'float'],
    'a balloon': ['🎈', 'float'],
    'a cat': ['🐱', ''],
    'a car': ['🚗', ''],
    'a boat': ['⛵', ''],
    'a fish': ['🐟', ''],
    'a snowman': ['⛄', ''],
    'a rocket': ['🚀', ''],
  };
  /** "Something else": what it can do, for the ledge. */
  const LEDGE_HOWS = { fly: ['🕊️', 'It flies'], float: ['🪂', 'It floats down'], bounce: [PICS.bounce, 'It bounces'], climb: ['🧗', 'Climb down it'], slide: [PICS.slide, 'Slide down it'] };
  const LEDGE_SILLY = { 'a cat': 'stuck', 'a car': 'honk', 'a boat': 'beached', 'a fish': 'flop', 'a snowman': 'melt', 'a rocket': 'blast' };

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
      things: THINGS, hows: HOWS, sillyAct: SILLY_ACT, refused: { sail: 'woke', swim: 'cold' },
      bubble: { ask: 'My hat!', miss: '?' },
      label: 'The lake: Nessie, and her hat floating far out on the water', playing: 'The lake: your idea at work',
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
    // Chapter 2: in the desert, one of the Little Green Men climbed a tall rock to look for the missing Glow Battery
    ledge: {
      place: 'desert', friend: 'littlemen', when: 'afternoon',
      things: LEDGE_THINGS, hows: LEDGE_HOWS, sillyAct: LEDGE_SILLY, refused: { climb: 'tired', bounce: 'hiccup' },
      voice: 'littlemen',                               // he calls for help, and says thank you, in his own voice
      bubble: { ask: 'Help!', miss: '?', yay: 'Thank you!' },
      label: 'The desert: one of the Little Green Men, stuck on top of a tall rock', playing: 'The desert: your idea at work',
      offer: Object.keys(LEDGE_THINGS),
      young: ['a ladder', 'a slide', 'a trampoline', 'a helicopter', 'a bird', 'a balloon', 'a cat', 'a car', 'a boat', 'a fish', 'a snowman'],
      /** No climbing for an older agent (his arms are worn out from waving), and for the oldest no bouncing either (he has just had lunch). */
      banned: level => (level >= 12 ? ['climb', 'bounce'] : (level >= 9 ? ['climb'] : [])),
      hint: level => (level >= 9 ? 'a parachute' : 'a ladder'),
      says: {
        ask: ['Oh, my giddy aunt! One of the Little Green Men climbed a tall rock to look for the Glow Battery, and now he cannot get down. Draw something to help him!',
              'Goodness gracious! One of the Little Green Men is stuck on top of that tall rock, and it is far too high to jump. Can you draw something to help him down?'],
        goal: 'Help him down!',
        rule: {
          climb: 'One rule, my dear agent: no climbing today. He has waved for help for so long that his little arms are quite worn out.',
          'climb bounce': 'Two rules today: no climbing, because his arms are worn out from waving, and no bouncing, because he has just eaten an enormous lunch.',
        },
        go: {
          climb: ['{The} reaches up the rock, and down he climbs, one careful step at a time!', 'Up goes {the}, right against the rock. Down he comes, step by step!'],
          slide: ['Wheee! Down {the} he goes!', '{The} is just the thing. Down he whizzes, wheee!'],
          bounce: ['One, two, three, jump! {The} catches him with a boing!', 'Boing! He jumps, and {the} bounces him safely down!'],
          fly: ['{The} zooms up to the top of the rock. All aboard!', 'Up flies {the}, and he hops on for a ride!'],
          float: ['He holds on to {the} and jumps. Down he floats, as gentle as a feather!', 'Holding on to {the}, he drifts gently down, like a dandelion seed.'],
        },
        yay: ['Hooray! He is safe and sound on the sand, doing a happy little dance.', 'Bravo! Down he came, safe and sound. What a clever idea!',
              'Marvellous! He is back on the ground, and wiggling his great big ears with joy.'],
        silly: {
          'a cat': 'A cat! Up it scampers, right to the very top. Now they are both stuck! Cats are wonderful climbers, but hopeless at getting down.',
          'a car': 'A car! It zooms up to the rock and beeps its horn. Beep beep! A very friendly hello, but cars cannot climb rocks.',
          'a boat': 'A boat! A very fine one, but there is not one drop of water in the desert. It just sits on the sand.',
          'a fish': 'A fish! Flip, flop! The sand is far too hot and dry for a fish. It would much rather be back in the sea.',
          'a snowman': 'A snowman! Oh dear, it is far too hot in the desert for snowmen. Drip, drip, splosh! Still, the cactus has had a lovely drink.',
          'a rocket': 'A rocket! Whoosh! Straight past him and up into the clouds. Terrific speed, wrong direction!',
        },
        scribble: 'What a magnificent scribble! Even my magnifying glass is not sure what it is.',
        cheer: 'Then it shall stay down here and cheer him on. Most kind! But he is still stuck up there.',
        tired: 'Oh dear! His little arms are far too tired for climbing, so back up he goes, puffing like a steam train. No climbing today, remember?',
        hiccup: 'Boing! Hic! Bouncing after lunch has given him the hiccups, and he has landed right back on top of the rock. No bouncing, remember?',
        other: 'A mystery machine! Can it fly, float or bounce? Or could he climb or slide down it?',
        again: ['Have another go! Draw something else.', 'Never mind! Every great explorer has a few wobbly attempts. Try again!', 'So close! Let us try another idea.'],
        // his own, in his own voice
        cry: 'Help! Help! I am stuck up here, and it is much too high to jump!',
        thanks: ['Thank you, Earth agent! My feet are back on the ground.', 'Thank you, thank you! You are a true friend of the Little Green Men.',
                 'Hooray! Thank you, Earth agent. That was nearly as much fun as flying our saucer.'],
      },
    },
  };

  /** What happens when this is sent to put the problem right: { helps, act (the play-out), how, says (which line) }.
   *  `how` is what a child said "something else" can do (one of the problem's own ways: sail, swim, fly for
   *  the hat; '' = none of those). A way not allowed today plays its own funny miss (the hat's: woke, cold). */
  function outcome(problemKey, name, level, how) {
    const p = PROBLEMS[problemKey] || PROBLEMS.hat;
    const banned = p.banned(level);
    if (name !== MINE && !p.things[name]) return { helps: false, act: 'spin', how: '', says: 'scribble' };
    const way = name === MINE ? (p.hows[how] ? how : '') : p.things[name][1];
    if (!way) return name === MINE ? { helps: false, act: 'cheer', how: '', says: 'cheer' } : { helps: false, act: p.sillyAct[name] || 'stay', how: '', says: 'silly' };
    if (banned.includes(way)) return { helps: false, act: p.refused[way], how: way, says: p.refused[way] };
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
    const plan = { ask: one(s.ask), draw: one(SAYS.draw), pick: one(SAYS.pick), look: one(SAYS.look), yay: one(s.yay), go };
    if (s.thanks) plan.thanks = one(s.thanks);          // (his own thanks, where he says them: chosen last, the rest chosen as they always were)
    return plan;
  }
  /** The line that goes with an outcome. */
  function lineFor(problemKey, name, out, plan) {
    const p = PROBLEMS[problemKey] || PROBLEMS.hat, s = p.says;
    if (out.says === 'go') return fill((plan && plan.go && plan.go[out.how]) || s.go[out.how][0], name, p.things);
    if (out.says === 'silly') return s.silly[name] || s.scribble;
    return s[out.says] || s.scribble;
  }
  /** Every line this challenge can say at this level, as planned, for the recorded voice to make ready (the professor's:
   *  what a friend says in their own voice is the screen's, and ready at once). */
  function linesOf(problemKey, level, plan) {
    const p = PROBLEMS[problemKey] || PROBLEMS.hat, s = p.says, banned = p.banned(level), rule = s.rule[banned.join(' ')];
    const names = level <= 5 ? p.young : p.offer, way = n => p.things[n][1];
    const all = [].concat(plan.ask, rule ? [rule] : [], rule ? [(s.goal || 'Fetch the hat!') + ' ' + rule] : [], plan.draw, plan.pick, plan.look,
      [SAYS.empty, s.other || SAYS.other, SAYS.notIt], s.again || SAYS.again, plan.yay,
      names.filter(n => !way(n)).map(n => s.silly[n]), [s.scribble, s.cheer], banned.map(b => s[p.refused[b]]),
      [fill(SAYS.hint, p.hint(level), p.things), fill(SAYS.lend, p.hint(level), p.things)],
      names.filter(n => way(n) && !banned.includes(way(n))).map(n => fill(plan.go[way(n)], n, p.things)),
      Object.keys(p.hows).filter(h => !banned.includes(h)).map(h => fill(plan.go[h], MINE, p.things)));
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
    // (the ledge's)
    'a ladder': { start: [], eyes: [], parts: [], lines: [
      { color: '#c08552', width: 5.4, pts: [[35, 8], [32, 94]] },
      { color: '#c08552', width: 5.4, pts: [[65, 8], [68, 94]] },
    ].concat([20, 34, 48, 62, 76].map(y => ({ color: '#FFCB05', width: 4, pts: [[34.6 - 3 * (y - 8) / 86, y], [65.4 + 3 * (y - 8) / 86, y]] }))) },
    'a parachute': { start: [], eyes: [], parts: [], lines: [
      { color: '#ff5d5d', width: 5.4, pts: Array.from({ length: 13 }, (_, i) => [50 - 36 * Math.cos(i / 12 * Math.PI), 46 - 34 * Math.sin(i / 12 * Math.PI)]) },
      { color: '#ff5d5d', width: 4, pts: [[86, 46], [77, 41], [68, 46], [59, 41], [50, 46], [41, 41], [32, 46], [23, 41], [14, 46]] },
      { color: '#FFCB05', width: 4, pts: [[50, 13], [50, 43]] },
      { color: '#f4f6f8', width: 2, pts: [[14, 46], [45, 80]] },
      { color: '#f4f6f8', width: 2, pts: [[32, 46], [47, 80]] },
      { color: '#f4f6f8', width: 2, pts: [[68, 46], [53, 80]] },
      { color: '#f4f6f8', width: 2, pts: [[86, 46], [55, 80]] },
      { color: '#4dabf7', width: 5.4, pts: [[43, 80], [57, 80], [57, 92], [43, 92], [43, 80]] },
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
  /** The place, once: Cryptid Corner's lake (or desert) at that time of day (a plain one where that is missing),
   *  and what the problem adds to it there (`setting`: the ledge's tall rock). */
  function backdrop(place, when, setting) {
    const bg = made(W, H), c = bg.getContext('2d');
    const C = window.Cryptid;
    if (C && C.scene && typeof C.scene.back === 'function') C.scene.back(c, place, when);
    else if (setting) {                                // (a plain desert)
      const g = c.createLinearGradient(0, 0, 0, 430); g.addColorStop(0, '#5aa6ee'); g.addColorStop(1, '#ffe9b8');
      c.fillStyle = g; c.fillRect(0, 0, W, 430);
      c.fillStyle = '#f2d391'; c.fillRect(0, 430, W, H - 430);
    } else {
      const g = c.createLinearGradient(0, 0, 0, 330); g.addColorStop(0, '#7ec8f2'); g.addColorStop(1, '#cfeaf9');
      c.fillStyle = g; c.fillRect(0, 0, W, 330);
      c.fillStyle = '#5d8f5d'; c.fillRect(0, 290, W, 40);
      c.fillStyle = '#3d8fd8'; c.fillRect(0, 330, W, 162);
      c.fillStyle = '#5aa83c'; c.fillRect(0, 492, W, H - 492);
    }
    if (setting) { try { c.save(); setting(c, when); } catch (e) { /* the place without it */ } finally { c.restore(); } }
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

  // ---- Chapter 2's scene: the desert, a tall rock, and one of the Little Green Men stuck on top of it ---
  // (in the scene's own measure, W x H; Cryptid Corner's desert: its sand from about 430 down)
  const LEDGE = {
    rock: [[226, 252], [250, 247], [300, 249], [350, 246], [374, 251], [384, 300], [380, 350], [392, 410], [390, 470], [402, 522],
      [198, 522], [208, 470], [204, 410], [214, 350], [212, 300]],   // its outline, the flat top first
    top: [292, 250],                       // his feet, on top of the rock
    edge: [366, 250],                      // the edge of the top, where he steps off
    tall: 112,                             // how tall he is drawn
    ground: 530,                           // the sand, where his feet are once he is down
    rest: [612, 520], big: 190,            // the middle of the drawing, on the sand, and its size (its box: the drawing fills a little over half of it)
    lean: [412, 420, 340, -0.24],          // a ladder (or a rope) against the rock: its middle, size and lean; its top a hop below the edge
    steps: [[392, 330], [434, 508]],       // where his feet go on it, from its top to its foot
    chute: [466, 394, 360],                // a slide beside the rock: its middle and size
    run: [[372, 256], [560, 494]],         // where he slides: from the edge down to the end of it
    pad: [452, 500, 200],                  // a trampoline at the foot of the rock
    cactus: [712, 304],                    // the big cactus on the right (Cryptid Corner's desert has one there)
  };
  const shadeHex = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => clamp(0, 255, Math.round(v * k)); return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  /** The rock, once, into the desert: red sandstone, its layers, its shady side; as light as the time of day. */
  function rockOn(c, when) {
    const C = window.Cryptid, sky = C && C.SKIES && C.SKIES[when], k = sky && sky.light ? sky.light : 1;
    const ink = hex => shadeHex(hex, k), out = LEDGE.rock;
    const trace = () => { c.beginPath(); out.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
    oval(c, 'rgba(70,40,20,0.22)', 322, 524, 140, 14);                                  // its shadow on the sand
    trace(); c.fillStyle = ink('#c8693f'); c.fill();
    c.save();
    trace(); c.clip();
    c.fillStyle = ink('#a4512e'); c.beginPath(); c.moveTo(334, 240); c.lineTo(410, 240); c.lineTo(410, 530); c.lineTo(356, 530); c.closePath(); c.fill();   // the shady side
    c.strokeStyle = ink('#9a4a2a'); c.lineWidth = 5; c.lineCap = 'round';                                  // its layers
    [298, 352, 410, 468].forEach((y, i) => { c.beginPath(); c.moveTo(190, y + (i % 2 ? 4 : -3)); c.quadraticCurveTo(300, y + (i % 2 ? -6 : 7), 410, y + (i % 2 ? 3 : -2)); c.stroke(); });
    c.strokeStyle = ink('#7f3b22'); c.lineWidth = 3;                                                        // a crack or two
    c.beginPath(); c.moveTo(262, 300); c.lineTo(270, 326); c.lineTo(262, 344); c.moveTo(316, 420); c.lineTo(326, 446); c.lineTo(320, 470); c.stroke();
    c.fillStyle = ink('#e39a66'); c.fillRect(190, 240, 230, 16);                                            // the sunny top
    c.restore();
    [[188, 526, 16], [214, 534, 10], [398, 528, 13], [420, 536, 8]].forEach(([x, y, r]) => oval(c, ink('#a9603a'), x, y, r, r * 0.6));   // stones at its foot
  }
  /** One of the Little Green Men, his feet at x, y (Cryptid Corner's own drawing of him), turned by rot about his middle. */
  function littleMan(c, m, t) {
    const F = window.CryptidFriends;
    if (!F || typeof F.draw !== 'function' || !m) return;
    const mid = m.y - LEDGE.tall * 0.42;
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 6;                            // (a dark edge: silver against a pale sky)
    c.translate(m.x, mid); c.rotate(m.rot || 0); c.translate(-m.x, -mid);
    F.draw(c, 'littlemen', m.x, m.y, LEDGE.tall, t, 'portrait');
    c.restore();
  }
  /** The drawing, squashed (sq below 1) from its foot when something lands on it. */
  function squashed(c, look, th, t) {
    const sq = th.sq == null ? 1 : th.sq;
    if (Math.abs(sq - 1) < 1e-3) { thingAt(c, look, th, t); return; }
    const foot = th.y + 0.3 * th.size;
    c.save();
    c.translate(th.x, foot); c.scale(1 + 0.5 * (1 - sq), sq); c.translate(-th.x, -foot);
    thingAt(c, look, th, t);
    c.restore();
  }

  /** The ledge's play-outs, as the lake's: { T, at(t) -> { thing, man: { x, y, rot, where }, lines, fx, mood } };
   *  where he is: 'top' (stuck), on his way down ('climbing', 'sliding', 'air', 'riding', 'floating'), 'down' (safe). */
  function ledgeAct(kind) {
    const L = LEDGE, top = L.top, edge = L.edge, G = L.ground;
    const home = () => ({ x: L.rest[0], y: L.rest[1], size: L.big, rot: 0, sq: 1 });
    const onTop = x => ({ x: x == null ? top[0] : x, y: top[1], rot: 0, where: 'top' });
    const still = (t, extra) => Object.assign({ thing: home(), man: onTop(), lines: null, fx: [], mood: 'stuck' }, extra || {});
    /** Along the top of the rock, a little hop in each step. */
    const stroll = (a, b, u) => ({ x: mix(a[0], b[0], smooth(u)), y: a[1] - (u > 0 && u < 1 ? 5 * Math.abs(Math.sin(u * Math.PI * 4)) : 0), rot: 0, where: 'top' });
    const hop = (a, b, u, up, where) => { const p = toss(a, b, u, up); return { x: p[0], y: p[1], rot: 0, where }; };
    /** The drawing thrown from the sand to where it is wanted ([x, y, size, rot]), growing or shrinking on the way. */
    const goTo = (to, u, up) => { const a = home(), v = smooth(clamp(0, 1, u)), p = toss([a.x, a.y], [to[0], to[1]], v, up); return { x: p[0], y: p[1], size: mix(a.size, to[2], v), rot: mix(0, to[3] || 0, v), sq: 1 }; };
    const dust = (t, at, x, y) => (t >= at && t < at + 0.9 ? [{ k: 'dust', x, y, age: t - at }] : []);
    const safe = (x, t, at) => (t >= at ? { x, y: G, rot: 0, where: 'down' } : null);

    // a ladder (or a rope): against the rock, he hops on, and down it he climbs, a step at a time
    const lean = { x: L.lean[0], y: L.lean[1], size: L.lean[2], rot: L.lean[3], sq: 1 };
    const ladder = t => (t < 1.4 ? goTo(L.lean, t / 1.4, 60) : lean);
    const clonk = t => dust(t, 1.4, L.steps[0][0] - 8, L.steps[0][1] - 6).concat(dust(t, 1.4, L.steps[1][0], L.steps[1][1] + 14));
    const onLadder = (u, wobble) => {
      const n = 6, s = clamp(0, 1, u) * n, step = (Math.floor(s) + smooth(s - Math.floor(s))) / n, [a, b] = L.steps;
      return { x: mix(a[0], b[0], step) + (wobble ? 3 * Math.sin(s * Math.PI) : 0), y: mix(a[1], b[1], step), rot: wobble ? 0.05 * Math.sin(s * Math.PI) : 0, where: 'climbing' };
    };
    const toLadder = t => (t < 1.6 ? onTop() : (t < 2.2 ? stroll(top, edge, span(t, 1.6, 2.2)) : hop(edge, L.steps[0], span(t, 2.2, 2.6), 18, 'climbing')));
    // a slide beside the rock: off the edge and down it, faster and faster
    const chute = t => (t < 1.4 ? goTo(L.chute, t / 1.4, 50) : { x: L.chute[0], y: L.chute[1], size: L.chute[2], rot: 0, sq: 1 });
    // a trampoline at its foot: he jumps, lands on it (it squashes), and is bounced high
    const padTop = [L.pad[0], L.pad[1] - 0.2 * L.pad[2]], padFoot = L.pad[1] + 0.3 * L.pad[2];
    const pad = t => (t < 1.2 ? goTo(L.pad, t / 1.2, 40) : { x: L.pad[0], y: L.pad[1], size: L.pad[2], rot: 0, sq: t >= 2.5 && t < 2.9 ? 1 - 0.32 * Math.sin(span(t, 2.5, 2.9) * Math.PI) : 1 });
    const jumpOn = t => {
      if (t < 1.4) return onTop();
      if (t < 1.8) return stroll(top, edge, span(t, 1.4, 1.8));
      if (t < 2.5) return hop(edge, padTop, span(t, 1.8, 2.5), 26, 'air');
      return { x: padTop[0], y: padFoot - (padFoot - padTop[1]) * pad(t).sq, rot: 0, where: 'air' };
    };
    const boing = t => (t >= 2.5 && t < 3.3 ? [{ k: 'boing', x: padTop[0], y: padTop[1], age: t - 2.5 }] : []);
    // a flier: up beside the top, he hops on, a swoop round, and down to the sand
    const flyPath = [[0, L.rest[0], L.rest[1]], [0.9, 600, 330], [1.8, 446, 226], [2.6, 446, 226], [3.4, 560, 150], [4.4, 650, 320], [5.2, 548, 452], [6.8, 566, 462]];
    const flier = t => { const p = along(flyPath, t); return { x: p[0], y: p[1] + (t > 0.9 ? 5 * Math.sin(t * 3.4) : 0), size: mix(L.big, 170, smooth(Math.min(1, t / 1.8))), rot: 0.1 * Math.sin(t * 2), sq: 1 }; };
    const seat = th => ({ x: th.x, y: th.y - 0.2 * th.size, rot: th.rot, where: 'riding' });
    // a parachute (or a balloon) over his head: off the edge he steps, and down he floats
    const over = L.tall * 0.86 + 0.29 * 170 + 8;
    const floatMan = t => {
      if (t < 2.0) return onTop();
      if (t < 2.6) return stroll(top, edge, span(t, 2.0, 2.6));
      if (t < 6.0) { const u = span(t, 2.6, 6.0), sway = Math.sin(u * Math.PI * 3); return { x: mix(edge[0], 470, u) + 26 * sway * Math.sin(u * Math.PI), y: mix(edge[1], G, u), rot: 0.12 * sway * Math.sin(u * Math.PI), where: 'floating' }; }
      return { x: 470, y: G, rot: 0, where: 'down' };
    };
    const strings = (th, m) => [[th.x - 0.17 * th.size, th.y + 0.22 * th.size, m.x - 0.15 * L.tall, m.y - 0.3 * L.tall], [th.x + 0.17 * th.size, th.y + 0.22 * th.size, m.x + 0.15 * L.tall, m.y - 0.3 * L.tall]];

    const PLAYS = {
      climb: {
        T: 6.6,
        at(t) {
          const man = t < 2.6 ? toLadder(t) : (t < 4.8 ? onLadder(span(t, 2.6, 4.8), true) : (safe(470, t, 5.2) || hop(L.steps[1], [470, G], span(t, 4.8, 5.2), 16, 'air')));
          return { thing: ladder(t), man, lines: null, fx: clonk(t).concat(dust(t, 5.2, 470, G + 4), hearts(t, 5.3)), mood: t >= 5.3 ? 'happy' : 'stuck' };
        },
      },
      slide: {
        T: 5.6,
        at(t) {
          const [a, b] = L.run;
          let man, fx = dust(t, 1.4, L.chute[0], L.chute[1] + 0.3 * L.chute[2]);
          if (t < 1.6) man = onTop();
          else if (t < 2.1) man = stroll(top, a, span(t, 1.6, 2.1));
          else if (t < 3.3) {
            const u = span(t, 2.1, 3.3), e = u * u;
            man = { x: mix(a[0], b[0], e), y: mix(a[1], b[1], e), rot: -0.5 * Math.min(1, u * 4), where: 'sliding' };
            if (u > 0.15) fx = fx.concat([{ k: 'whee', x: man.x, y: man.y, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) }]);
          } else man = safe(600, t, 3.9) || Object.assign(hop(b, [600, G], span(t, 3.3, 3.9), 30, 'air'), { rot: mix(-0.5, 0, span(t, 3.3, 3.9)) });
          return { thing: chute(t), man, lines: null, fx: fx.concat(dust(t, 3.9, 600, G + 4), hearts(t, 4.0)), mood: t >= 4.0 ? 'happy' : 'stuck' };
        },
      },
      bounce: {
        T: 6.4,
        at(t) {
          let man;
          if (t < 2.9) man = jumpOn(t);
          else if (t < 4.5) { const u = span(t, 2.9, 4.5), p = toss(padTop, [600, G], u, 240); man = { x: p[0], y: p[1], rot: 2 * Math.PI * smooth(u), where: 'air' }; }
          else man = { x: 600, y: G, rot: 0, where: 'down' };
          return { thing: pad(t), man, lines: null, fx: dust(t, 1.2, L.pad[0], padFoot).concat(boing(t), dust(t, 4.5, 600, G + 4), hearts(t, 4.6)), mood: t >= 4.6 ? 'happy' : 'stuck' };
        },
      },
      fly: {
        T: 6.8,
        at(t) {
          const thing = flier(t);
          let man;
          if (t < 1.9) man = onTop();
          else if (t < 2.4) { const s = seat(thing); man = hop(top, [s.x, s.y], span(t, 1.9, 2.4), 30, 'air'); }
          else if (t < 5.3) man = seat(thing);
          else { const s = seat(flier(5.3)); man = safe(480, t, 5.7) || hop([s.x, s.y], [480, G], span(t, 5.3, 5.7), 16, 'air'); }
          return { thing, man, lines: null, fx: dust(t, 5.7, 480, G + 4).concat(hearts(t, 5.8)), mood: t >= 5.8 ? 'happy' : 'stuck' };
        },
      },
      float: {
        T: 6.8,
        at(t) {
          const man = floatMan(t);
          let thing;
          if (t < 1.6) { const p = along([[0, L.rest[0], L.rest[1]], [0.8, 540, 230], [1.6, top[0], top[1] - over]], t); thing = { x: p[0], y: p[1], size: mix(L.big, 170, smooth(t / 1.6)), rot: 0.1 * Math.sin(t * 3), sq: 1 }; }
          else thing = { x: man.x, y: man.y - over + 3 * Math.sin(t * 2.6), size: 170, rot: man.rot * 0.6, sq: 1 };
          return { thing, man, lines: t >= 1.7 ? strings(thing, man) : null, fx: dust(t, 6.0, 470, G + 4).concat(hearts(t, 6.1)), mood: t >= 6.1 ? 'happy' : 'stuck' };
        },
      },
      // ---- a way not allowed today: he does not get down ----
      tired: {                                    // a ladder when climbing is not allowed: a little way down, his arms give out, back up he goes
        T: 6.6,
        at(t) {
          let man, fx = clonk(t);
          if (t < 2.6) man = toLadder(t);
          else if (t < 3.4) man = onLadder(0.25 * span(t, 2.6, 3.4), false);
          else if (t < 4.4) { const m = onLadder(0.25, false); man = Object.assign(m, { x: m.x + 3 * Math.sin(t * 40), rot: 0.05 * Math.sin(t * 40) }); fx = fx.concat([{ k: 'sweat', x: m.x, y: m.y - L.tall * 0.9, age: t - 3.4 }]); }
          else if (t < 5.2) man = onLadder(0.25 * (1 - span(t, 4.4, 5.2)), false);
          else if (t < 5.6) man = hop(L.steps[0], edge, span(t, 5.2, 5.6), 30, 'climbing');
          else man = t < 6.2 ? stroll(edge, top, span(t, 5.6, 6.2)) : onTop();
          return { thing: ladder(t), man, lines: null, fx, mood: 'stuck' };
        },
      },
      hiccup: {                                   // a trampoline after lunch: so high a bounce that he lands back on top, hiccuping
        T: 6.6,
        at(t) {
          const back = [top[0] + 10, top[1]], hics = [4.7, 5.4, 6.0];
          let man;
          if (t < 2.9) man = jumpOn(t);
          else if (t < 4.4) { const u = span(t, 2.9, 4.4), p = toss(padTop, back, u, 150); man = { x: p[0], y: p[1], rot: -2 * Math.PI * smooth(u), where: 'air' }; }
          else { const hic = hics.find(a => t >= a && t < a + 0.25); man = { x: back[0], y: back[1] - (hic ? 12 * Math.sin(span(t, hic, hic + 0.25) * Math.PI) : 0), rot: 0, where: 'top' }; }
          const fx = boing(t).concat(dust(t, 4.4, back[0], back[1] + 4), hics.filter(a => t >= a && t < a + 1.1).map(a => ({ k: 'hic', x: back[0], y: back[1] - L.tall, age: t - a })));
          return { thing: pad(t), man, lines: null, fx, mood: 'stuck' };
        },
      },
      // ---- what does not help: he stays where he is ----
      stuck: {                                    // a cat: to the rock, up it scampers, and now there are two of them up there
        T: 4.4,
        at(t) {
          const s = 150, foot = [432, 500], up = [426, 330], perch = [352, top[1] - 0.26 * s];
          let p, rot = 0, size = s;
          if (t < 1.2) { const q = along([[0, L.rest[0], L.rest[1]], [1.2, foot[0], foot[1]]], t); p = [q[0], q[1] - 10 * Math.abs(Math.sin(t * 9))]; size = mix(L.big, s, smooth(t / 1.2)); }
          else if (t < 2.4) { p = along([[1.2, foot[0], foot[1]], [2.0, up[0], up[1]], [2.4, perch[0], perch[1]]], t); rot = t < 2.0 ? -0.5 * smooth(span(t, 1.2, 1.5)) : mix(-0.5, 0, span(t, 2.0, 2.4)); }
          else { p = perch; rot = 0.08 * Math.sin(t * 3); }
          const fx = t >= 2.5 ? [{ k: 'sweat', x: perch[0], y: perch[1] - 0.3 * s, age: t - 2.5 }] : [];
          return still(t, { thing: { x: p[0], y: p[1], size, rot, sq: 1 }, fx });
        },
      },
      honk: {                                     // a car: up to the foot of the rock, and beep beep
        T: 4,
        at(t) {
          const stop = [476, 512], beeps = [1.5, 2.1, 2.7];
          const p = along([[0, L.rest[0], L.rest[1]], [1.3, stop[0], stop[1]]], t), b = beeps.find(a => t >= a && t < a + 0.2);
          const thing = { x: p[0], y: p[1] - (t < 1.3 ? 2 * Math.abs(Math.sin(t * 20)) : 0) - (b ? 8 * Math.sin(span(t, b, b + 0.2) * Math.PI) : 0), size: L.big, rot: 0, sq: 1 };
          const fx = beeps.filter(a => t >= a && t < a + 0.9).map(a => ({ k: 'beep', x: stop[0] - 62, y: stop[1] - 40, age: t - a }));
          return still(t, { thing, fx: fx.concat(t < 1.3 ? [{ k: 'dust', x: p[0] + 56, y: p[1] + 48, age: (t * 1.7) % 0.9 }] : []) });
        },
      },
      beached: {                                  // a boat: a little way over the sand, rocking as if there were waves, and no water at all
        T: 3.6,
        at(t) {
          const x = mix(L.rest[0], 560, smooth(Math.min(1, t))), rot = t < 1 || t >= 3 ? 0 : 0.16 * Math.sin((t - 1) * 5) * (1 - 0.6 * span(t, 1, 3));
          const fx = (t < 1.2 ? [{ k: 'dust', x: x + 46, y: L.rest[1] + 50, age: t }] : []).concat(t >= 1 && t < 3 ? [{ k: 'dust', x: x - 52, y: L.rest[1] + 52, age: (t - 1) % 0.9 }] : []);
          return still(t, { thing: { x, y: L.rest[1], size: L.big, rot, sq: 1 }, fx });
        },
      },
      flop: {                                     // a fish: flip, flop, on the hot sand
        T: 3.6,
        at(t) {
          const u = Math.min(t, 3), up = t < 3 ? 36 * Math.abs(Math.sin(t * 4.2)) : 0, x = L.rest[0] + 30 * Math.sin(u * 1.6);
          return still(t, { thing: { x, y: L.rest[1] - up, size: L.big, rot: 0.7 * Math.sin(u * 8.4), sq: 1 }, fx: [{ k: 'sweat', x, y: L.rest[1] - 64 - up, age: t }] });
        },
      },
      melt: {                                     // a snowman: far too hot; drip, drip, and a puddle the cactus is glad of
        T: 4.6,
        at(t) {
          const sq = 1 - 0.82 * smooth(span(t, 0.8, 3.4)), foot = L.rest[1] + 0.3 * L.big;
          const fx = [{ k: 'heat', x: L.rest[0], y: foot - 0.6 * L.big * sq, age: t }].concat(
            t >= 0.8 && t < 3.6 ? [{ k: 'drips', x: L.rest[0], y: foot - 0.58 * L.big * sq, size: L.big * 0.8, age: t - 0.8 }] : [],
            t >= 0.8 ? [{ k: 'puddle', x: L.rest[0] + 22 * smooth(span(t, 0.8, 3.6)), y: foot - 4, r: 20 + 92 * smooth(span(t, 0.8, 3.6)) }] : [],
            t >= 3.6 ? [{ k: 'love', x: L.cactus[0], y: L.cactus[1], age: t - 3.6 }] : []);
          return still(t, { thing: { x: L.rest[0], y: L.rest[1], size: L.big, rot: t < 0.8 ? 0.06 * Math.sin(t * 14) : 0, sq }, fx });
        },
      },
      blast: {                                    // a rocket: a shake, then straight up past him and out of the top of the picture
        T: 3,
        at(t) {
          const path = [[0.9, L.rest[0], L.rest[1]], [1.6, 520, 280], [2.3, 420, -170]];
          const p = t < 0.9 ? [L.rest[0] + 2.5 * Math.sin(t * 60), L.rest[1]] : along(path, t);
          const puffs = [];
          for (let i = 0; i < 8; i++) { const at = 0.9 + i * 0.16; if (t >= at && t < at + 1.4) { const q = along(path, at); puffs.push({ k: 'smoke', x: q[0], y: q[1] + 60, age: t - at }); } }
          return still(t, { thing: { x: p[0], y: p[1], size: L.big, rot: t < 0.9 ? 0 : -0.3 * smooth((t - 0.9) / 0.5), sq: 1 }, fx: puffs.concat(t >= 1.5 ? [{ k: 'stars', x: top[0] - 90, y: top[1] - L.tall - 20, age: t - 1.5 }] : []) });
        },
      },
      stay: { T: 3, at: t => still(t, { thing: Object.assign(home(), { rot: t < 2.4 ? 0.07 * Math.sin(t * 7) : 0 }) }) },
      spin: { T: 2.6, at: t => still(t, { thing: Object.assign(home(), { rot: t < 2 ? t * 5 : 10 }) }) },
      cheer: { T: 2.8, at: t => still(t, { thing: Object.assign(home(), { y: L.rest[1] - 30 * Math.abs(Math.sin(t * 5)) }), fx: [{ k: 'stars', x: L.rest[0], y: L.rest[1] - 90, age: t }] }) },
    };
    return PLAYS[kind] || PLAYS.stay;
  }
  /** The ledge's play-outs there are, by name. */
  const LEDGE_ACTS = ['climb', 'slide', 'bounce', 'fly', 'float', 'tired', 'hiccup', 'stuck', 'honk', 'beached', 'flop', 'melt', 'blast', 'stay', 'spin', 'cheer'];
  /** The ledge at rest: him on top, (when there is one) the drawing on the sand. */
  const ledgeRest = () => ({ thing: { x: LEDGE.rest[0], y: LEDGE.rest[1], size: LEDGE.big, rot: 0, sq: 1 }, man: { x: LEDGE.top[0], y: LEDGE.top[1], rot: 0, where: 'top' }, lines: null, fx: [], mood: 'stuck' });

  function ledgeEffect(c, f, t, frame) {
    const m = frame.man;
    if (f.k === 'hearts') {
      if (!m) return;
      const hx = m.x, hy = m.y - LEDGE.tall * 0.9;
      for (let i = 0; i < 6; i++) { const age = f.age - i * 0.22; if (age < 0) continue; const u = (age % 1.8) / 1.8; heart(c, hx + 40 * Math.sin(i * 2.1 + age * 2), hy - 20 - u * 100, 16 + (i % 3) * 5, clamp(0, 1, 1 - u)); }
    } else if (f.k === 'love') {                       // hearts rising from somewhere (the cactus, glad of a drink)
      for (let i = 0; i < 4; i++) { const age = f.age - i * 0.3; if (age < 0) continue; const u = (age % 1.6) / 1.6; heart(c, f.x + 18 * Math.sin(i * 2 + age * 3), f.y - u * 80, 18 + (i % 2) * 6, clamp(0, 1, 1 - u)); }
    } else if (f.k === 'dust') {
      const a = clamp(0, 1, 1 - f.age / 0.9);
      for (let i = -1; i <= 1; i++) oval(c, `rgba(222,196,150,${(0.75 * a).toFixed(3)})`, f.x + i * (14 + f.age * 40), f.y - f.age * 14 - (i ? 0 : 6), 10 + f.age * 16, 7 + f.age * 10);
    } else if (f.k === 'whee') {                       // lines behind him as he whizzes down
      c.save(); c.translate(f.x, f.y - LEDGE.tall * 0.4); c.rotate(f.ang); c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 3; c.lineCap = 'round';
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-36 - i * 10, -18 + i * 18); c.lineTo(-86 - i * 18, -18 + i * 18); c.stroke(); }
      c.restore();
    } else if (f.k === 'boing') {
      const a = clamp(0, 1, 1 - f.age / 0.8);
      c.save(); c.strokeStyle = `rgba(255,203,5,${(0.9 * a).toFixed(3)})`; c.lineWidth = 3; c.lineCap = 'round';
      for (let i = 0; i < 5; i++) { const ang = Math.PI * (1.1 + i * 0.2), r = 30 + f.age * 40; c.beginPath(); c.moveTo(f.x + Math.cos(ang) * r, f.y + Math.sin(ang) * r * 0.6); c.lineTo(f.x + Math.cos(ang) * (r + 16), f.y + Math.sin(ang) * (r + 16) * 0.6); c.stroke(); }
      c.restore();
    } else if (f.k === 'hic') {
      const a = clamp(0, 1, 1 - f.age / 1.1), x = f.x - 58 - f.age * 20, y = f.y - f.age * 40;      // (on the left: what he says is on the right)
      c.save(); c.globalAlpha = a; c.font = 'bold 30px "Comic Sans MS", "Chalkboard SE", "Marker Felt", sans-serif'; c.textAlign = 'center';
      c.strokeStyle = 'rgba(40,30,20,0.85)'; c.lineWidth = 5; c.strokeText('hic!', x, y); c.fillStyle = '#ffffff'; c.fillText('hic!', x, y);
      c.restore();
    } else if (f.k === 'beep') {                       // a horn's sound, going out towards the rock
      const a = clamp(0, 1, 1 - f.age / 0.9);
      c.save(); c.strokeStyle = `rgba(255,255,255,${(0.9 * a).toFixed(3)})`; c.lineWidth = 4; c.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const r = 14 + i * 14 + f.age * 30; c.beginPath(); c.arc(f.x, f.y, r, Math.PI * 0.75, Math.PI * 1.25); c.stroke(); }
      c.restore();
    } else if (f.k === 'sweat') {
      for (let i = 0; i < 3; i++) { const age = (f.age * 1.4 + i * 0.33) % 1; oval(c, `rgba(150,205,255,${(0.9 * (1 - age)).toFixed(3)})`, f.x + (i - 1) * (30 + age * 20), f.y - 10 + age * 30, 3.5, 5.5); }
    } else if (f.k === 'heat') {                       // the air wobbling over hot sand
      c.save(); c.strokeStyle = 'rgba(255,240,200,0.6)'; c.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        const x0 = f.x - 30 + i * 30, rise = (f.age * 30 + i * 12) % 40;
        c.beginPath(); for (let j = 0; j <= 6; j++) { const x = x0 + 5 * Math.sin(j * 1.3 + f.age * 6), y = f.y - rise - j * 7; if (j) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke();
      }
      c.restore();
    } else if (f.k === 'puddle') {
      oval(c, 'rgba(120,180,235,0.85)', f.x, f.y, f.r, f.r * 0.22);
      oval(c, 'rgba(255,255,255,0.5)', f.x - f.r * 0.3, f.y - f.r * 0.05, f.r * 0.25, f.r * 0.05);
    } else effect(c, f, t);                            // smoke, drips, stars: as at the lake
  }
  /** What he says, in a bubble by his head. */
  function speech(c, m, text) {
    c.save();
    c.font = 'bold 26px "Comic Sans MS", "Chalkboard SE", "Marker Felt", sans-serif';
    const w = c.measureText(text).width + 30, hx = m.x, hy = m.y - LEDGE.tall * 0.8;
    const x = clamp(w / 2 + 8, W - w / 2 - 8, hx + 26 + w / 2), y = clamp(30, H - 30, hy - 46);
    c.fillStyle = 'rgba(255,255,255,0.95)';
    c.beginPath();
    if (c.roundRect) c.roundRect(x - w / 2, y - 22, w, 44, 18); else c.rect(x - w / 2, y - 22, w, 44);
    c.fill();
    c.beginPath(); c.moveTo(x - w / 2 + 14, y + 14); c.lineTo(hx + 12, hy - 4); c.lineTo(x - w / 2 + 36, y + 18); c.closePath(); c.fill();
    c.fillStyle = '#2b2116'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + 1);
    c.restore();
  }
  /** One frame of the ledge. `look`: { bg (the desert with its rock), drawing (fitted), emoji, hide, words (what he says while stuck), yay (once he is down) }. */
  function ledgePaint(c, look, f, t) {
    c.clearRect(0, 0, W, H);
    if (look.bg) c.drawImage(look.bg, 0, 0);
    (f.fx || []).filter(x => x.k === 'puddle').forEach(x => ledgeEffect(c, x, t, f));   // on the sand, under everything
    if (f.thing && !look.hide) squashed(c, look, f.thing, t);
    if (f.lines) {
      c.save(); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2;
      f.lines.forEach(([x1, y1, x2, y2]) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); });
      c.restore();
    }
    littleMan(c, f.man, t);
    (f.fx || []).filter(x => x.k !== 'puddle').forEach(x => ledgeEffect(c, x, t, f));
    const said = f.mood === 'happy' ? look.yay : look.words;
    if (said && f.man) speech(c, f.man, said);
  }

  /** Each problem's scene: its play-outs (and their names), the scene at rest, a frame painted, and what it adds to the place. */
  const VIEWS = {
    hat: { act, ACTS, rest, paint, setting: null },
    ledge: { act: ledgeAct, ACTS: LEDGE_ACTS, rest: ledgeRest, paint: ledgePaint, setting: rockOn },
  };

  /** A living scene on a canvas: at rest, or playing an idea out. stop() ends it (as does the canvas leaving the page).
   *  `view`: the problem's scene (the hat's when none is given). */
  function Scene(canvas, look, view) {
    view = view || VIEWS.hat;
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
      } else f = view.rest(now);
      try { view.paint(c, look, f, now); } catch (e) { /* a frame missed */ }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return {
      /** Play an idea out: resolves once it has finished (at once if the scene has gone). */
      play(kind) {
        if (gone) return Promise.resolve();
        script = view.act(kind); from = (Date.now() - began) / 1000;
        return new Promise(resolve => { done = resolve; });
      },
      stop() { gone = true; cancelAnimationFrame(frame); if (done) { const d = done; done = null; d(); } },
    };
  }

  // ---- the challenge --------------------------------------------------------------------------------
  function rescue(host, o) {
    o = o || {};
    const key = o.data && Object.prototype.hasOwnProperty.call(PROBLEMS, o.data.problem) ? o.data.problem : 'hat';
    const p = PROBLEMS[key], s = p.says, view = VIEWS[key] || VIEWS.hat, things = p.things, hows = p.hows;
    const level = clamp(3, 14, Math.round(Number(o.level) || 8));
    const rng = typeof o.rng === 'function' ? o.rng : Math.random;
    const banned = p.banned(level), rule = s.rule[banned.join(' ')] || '';
    const hintName = p.hint(level);
    const offer = choicesFor(key, level, rng);
    const plan = planFor(key, rng);
    const told = plan.ask + (rule ? ' ' + rule : '');
    const drawLine = rule ? (s.goal || 'Fetch the hat!') + ' ' + rule : plan.draw;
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
    /** The friend in trouble says it, in their own voice (where the expedition gives one; nothing otherwise). */
    const theirs = text => {
      if (!p.voice || !text || typeof o.voice !== 'function') return Promise.resolve(true);
      try { return Promise.resolve(o.voice(p.voice, text)).catch(() => true); } catch (e) { return Promise.resolve(true); }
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

    // ---- the problem, big: Nessie, and her hat out on the water (or one of the Little Green Men up on his rock) ----
    const intro = () => {
      clear();
      host.innerHTML = `
        <div class="qm-rescue qm-rescue-stage">
          <div class="qm-rescue-scenebox"><canvas class="qm-rescue-scene" width="${W}" height="${H}" aria-label="${esc(p.label)}"></canvas></div>
          <div class="qg-cc-talk qm-rescue-talk">${prof()}<div class="qg-cc-bubble qm-rescue-say"><span>${esc(told)}</span></div></div>
          <div class="qm-rescue-foot"><button type="button" class="qg-again" data-do="hear">🔊 Again</button><button type="button" class="quiz-big" data-do="go">✏️ Let's draw!</button></div>
        </div>`;
      const box = host.querySelector('.qm-rescue-scenebox'), canvas = host.querySelector('.qm-rescue-scene');
      refit = () => fitInto(box, canvas, W / H);
      refit();
      scenes.push(Scene(canvas, Object.assign({ drawing: null, hide: true, words: p.bubble.ask }, scenery), view));
      host.querySelector('[data-do="hear"]').addEventListener('click', () => { pop(); tell(told); });
      host.querySelector('[data-do="go"]').addEventListener('click', () => { pop(); draw(); });
      (async () => {
        if (s.cry) { await theirs(s.cry); if (!alive() || !host.contains(canvas)) return; }
        await tell(plan.ask);
        if (rule && alive() && host.contains(canvas)) { await tell(rule); if (host.contains(canvas)) show(told); }
      })();
    };

    // ---- the page to draw on, the problem small above it ----
    const draw = () => {
      clear();
      const hinting = misses >= hintAfter(level);
      const hint = things[hintName] || ['💡'];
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
      scenes.push(Scene(root.querySelector('.qm-rescue-thumb'), Object.assign({ drawing: null, hide: true, words: '' }, scenery), view));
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
        if (seen === SCRIBBLE || (typeof seen === 'string' && Object.prototype.hasOwnProperty.call(things, seen))) {
          if (seen !== SCRIBBLE) await tell(fill(pickOne(SAYS.saw, rng), seen, things));
          if (alive() && mine === tool) play(seen, '', true, drawing);
        } else picking(drawing, false);
      });
      if (hinting) tell(fill(SAYS.hint, hintName, things)).then(() => { if (mine === tool) show(drawLine); });
      else if (again) tell(pickOne(s.again || SAYS.again, rng)).then(() => { if (mine === tool) show(drawLine); });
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
      offer.map(n => [n, things[n][0], words(n, things).label]).concat([['?', '❓', 'Something else', 'other']]), offer.length + 1 > 12 ? 4 : 3, '',
      value => (value === '?' ? other(drawing) : play(value, '', false, drawing)));
    /** Something else: what can it do? (the hat's three ways in two columns; more, in three) */
    const other = drawing => asking(drawing, s.other || SAYS.other,
      Object.keys(hows).map(h => [h, hows[h][0], hows[h][1]]).concat([['', '✋', 'None of those', 'other']]), Object.keys(hows).length + 1 > 4 ? 3 : 2, 'hows',
      value => play(MINE, value, false, drawing));

    // ---- it plays out ----
    const play = async (name, how, judgedSo, drawing, lent) => {
      clear();
      const out = outcome(key, name, level, how);
      host.innerHTML = `
        <div class="qm-rescue qm-rescue-stage">
          <div class="qm-rescue-scenebox"><canvas class="qm-rescue-scene" width="${W}" height="${H}" aria-label="${esc(p.playing)}"></canvas></div>
          <div class="qg-cc-talk qm-rescue-talk">${prof()}<div class="qg-cc-bubble qm-rescue-say"><span></span></div></div>
          <div class="qm-rescue-foot"></div>
        </div>`;
      const box = host.querySelector('.qm-rescue-scenebox'), canvas = host.querySelector('.qm-rescue-scene');
      refit = () => fitInto(box, canvas, W / H);
      refit();
      const pic = (things[name] || ['❓'])[0];             // (on the canvas only where there is no drawing: a drawn picture is not a letter)
      const scene = Scene(canvas, Object.assign({ drawing: fitted(drawing), emoji: /^</.test(pic) ? '❓' : pic, words: out.helps ? '' : p.bubble.miss, yay: p.bubble.yay || '' }, scenery), view);
      scenes.push(scene);
      const said = tell(lineFor(key, name, out, plan));
      await Promise.all([scene.play(out.act), said]);
      if (!alive() || !host.contains(canvas)) return;
      if (out.helps) {
        sound(true);
        if (plan.thanks) { await theirs(plan.thanks); if (!alive() || !host.contains(canvas)) return; }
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
        ${judgedSo ? `<button type="button" class="qg-again" data-do="not">🤔 ${name === SCRIBBLE ? 'I can tell you' : `It isn't ${esc(words(name, things).a)}!`}</button>` : ''}
        ${hinting ? `<button type="button" class="qg-again${nudging ? ' nudge' : ''}" data-do="lend">🎩 Borrow his ${esc(words(hintName, things).thing)}</button>` : ''}
        <button type="button" class="quiz-big" data-do="redraw">✏️ Draw again</button>`;
      const next = {
        not: () => { misses = Math.max(0, misses - 1); again = Math.max(0, again - 1); picking(drawing, true); },    // the judge got it wrong: that miss was not theirs
        lend: borrow, redraw: draw,
      };
      foot.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => { if (gone) return; pop(); next[b.dataset.do](); }));
      if (nudging) tell(fill(SAYS.lend, hintName, things));
    };
    /** The professor lends his own. */
    const borrow = () => play(hintName, '', false, LENT[hintName] || null, true);

    return new Promise(resolve => {
      if (!host || !window.Doodle || typeof window.Doodle.sheet !== 'function') { resolve({ done: true, first: false, tries: 0, score: 0 }); return; }
      finish = resolve;
      scenery = backdrop(p.place, o.when || p.when, view.setting);
      if (sizer) sizer.observe(host);
      watch = setInterval(() => { if (!alive()) end({ done: false }); }, 400);
      // is there a judge? (no answer quickly, and the child says what it is)
      Promise.race([fetch('/api/doodle/judge').then(r => r.json()).then(d => !!(d && d.on)).catch(() => false), wait(2500).then(() => false)])
        .then(on => { judgeOn = on; });
      intro();
    }).then(result => { if (sizer) sizer.disconnect(); return result; });
  }

  return { PROBLEMS, THINGS, HOWS, MINE, SCRIBBLE, LENT, LAKE, SAYS, ACTS, outcome, choicesFor, hintAfter, scoreFor, planFor, lineFor, linesOf, words, fill, act, rest, headAt, paint,
    VIEWS, LEDGE, PICS, rescue };
})();
window.QuestRescue = QuestRescue;
window.QuestMinis.rescue = QuestRescue.rescue;
