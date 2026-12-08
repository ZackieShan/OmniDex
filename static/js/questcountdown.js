/* Cryptid Quest: Mission Control's launch countdown (QuestMinis.countdown).
 *
 * At the launch pad at night, Mission Control (the professor) asks three quick questions, each against a
 * countdown: sums for the numbers, or spelling for the letters, at the player's own level. The rocket on the
 * pad rumbles louder as the countdown runs down. At zero the countdown holds: nothing is lost, the question
 * stays, it only scores less. After the third answer: ignition, and the rocket lifts a little off the pad.
 *
 *   QuestMinis.countdown(host, o) -> Promise<{ done, first, tries, score }>
 *     o.data = { kind: 'auto' | 'math' | 'spelling', theme: 'launch', seconds }
 *       kind 'auto' (or none): a pre-reader (letters level 5 and under) always gets math, from pictures; a
 *       reader gets math or spelling, the other one from last time (remembered on this screen).
 *       seconds: one shorter clock for every question, for checks only (a chapter never sends it).
 *     o.levelOf(subject): the player's level for 'numbers' or 'letters' (o.level when it is not given).
 *
 * The questions are made by plain functions (QuestCountdown.math, .spelling, .kindFor, .secondsFor, .scoreOf),
 * so tests/questcountdown_harness.js makes them at every level outside a browser. */
'use strict';

const QuestCountdown = (function () {
  const level = v => Math.max(3, Math.min(14, Math.round(Number(v) || 6)));
  const between = rng => (lo, hi) => lo + Math.min(hi - lo, Math.floor(rng() * (hi - lo + 1)));
  const pickFrom = rng => list => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  const shuffled = (list, rng) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const commas = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const cap = w => w.charAt(0).toUpperCase() + w.slice(1);

  /** Math or spelling: as asked; with 'auto', math for a pre-reader, and for a reader the other one from last time. */
  function kindFor(data, numbers, letters, rng, last) {
    const want = data && data.kind;
    if (want === 'math' || want === 'spelling') return want;
    if (level(letters) <= 5) return 'math';
    if (last === 'math') return 'spelling';
    if (last === 'spelling') return 'math';
    return (typeof rng === 'function' ? rng : Math.random)() < 0.5 ? 'math' : 'spelling';
  }

  /** Seconds on the clock: about 20 for the youngest and 8 for the oldest, with time to read a story or build a word. */
  function secondsFor(lv, q) {
    const base = Math.round(20 - (level(lv) - 3) * 12 / 11);
    if (q && q.form === 'story') return base + 8;
    if (q && q.form === 'tiles') return base + Math.ceil(String(q.word || '').length * 1.5);
    return base;
  }

  /** The answer and wrong numbers near it (none below zero, all different). */
  function choicesFor(answer, count, rng, near) {
    const R = between(rng);
    const out = [answer];
    const add = n => { if (Number.isInteger(n) && n >= 0 && !out.includes(n) && out.length < count) out.push(n); };
    shuffled((near || []).filter(n => Number.isInteger(n)), rng).forEach(add);
    const spread = answer < 10 ? 2 : (answer < 30 ? 4 : Math.max(5, Math.round(answer * 0.12)));
    for (let guard = 0; out.length < count && guard < 200; guard++) add(answer + R(-spread, spread));
    for (let k = 1; out.length < count; k++) add(answer + k);
    return out;
  }

  // ---- math ----
  const THINGS = [
    { pic: '⭐', one: 'star', many: 'stars' },
    { pic: '🚀', one: 'rocket', many: 'rockets' },
    { pic: '🌙', one: 'moon', many: 'moons' },
    { pic: '🛸', one: 'flying saucer', many: 'flying saucers' },
    { pic: '👽', one: 'alien', many: 'aliens' },
    { pic: '☄️', one: 'comet', many: 'comets' },
  ];
  const GLOWS = 'The right answer is glowing now.';
  /** One-step stories (ten and eleven): each made with its own numbers; the sum it is, for the tests to work out again. */
  const ONE = [
    R => { const a = R(2, 3), b = R(2, 9); return { pic: '🚀', text: `Our rocket has ${a} stages, and each stage has ${b} engines. How many engines is that in all?`, answer: a * b, calc: `${a} * ${b}`, near: [a + b, a * b + b, a * b - a], hint: `That is ${a} lots of ${b}.` }; },
    R => { const a = R(3, 6), b = R(4, 9); return { pic: '🍱', text: `Mission Control packs ${a} boxes of space food, with ${b} meals in each box. How many meals is that?`, answer: a * b, calc: `${a} * ${b}`, near: [a + b, a * b + a, a * b - b], hint: `That is ${a} lots of ${b}.` }; },
    R => { const a = 10 * R(3, 6), b = R(a / 2, a - 5); return { pic: '⏱️', text: `The countdown started at ${a} seconds, and ${b} seconds have gone by. How many seconds are left?`, answer: a - b, calc: `${a} - ${b}`, near: [a + b, a - b + 10, a - b - 1], hint: `Start at ${a}, and take away ${b}.` }; },
    R => { const a = [5, 10, 20, 25][R(0, 3)], b = R(2, 6); return { pic: '🚙', text: `Our Moon rover drives ${a} metres every minute. How far does it drive in ${b} minutes?`, answer: a * b, calc: `${a} * ${b}`, near: [a + b, a * (b + 1), a * b - a], hint: `That is ${b} lots of ${a} metres.` }; },
    R => { const a = R(2, 4), k = R(3, 8); return { pic: '🍪', text: `${['Two', 'Three', 'Four'][a - 2]} astronauts share ${a * k} space biscuits equally. How many biscuits does each astronaut get?`, answer: k, calc: `${a * k} / ${a}`, near: [a * k - a, k + 1, k * 2], hint: `How many ${a}s make ${a * k}?` }; },
    () => ({ pic: '☀️', text: 'Light from the Sun takes about 8 minutes to reach the Earth. How many seconds are there in 8 minutes?', answer: 480, calc: '8 * 60', near: [800, 68, 420, 540], hint: 'There are 60 seconds in every minute.' }),
    R => { const b = R(2, 5); return { pic: '🛰️', text: `If the space station goes round the Earth 16 times a day, how many times does it go round in ${b} days?`, answer: 16 * b, calc: `16 * ${b}`, near: [16 + b, 16 * (b + 1), 16 * b - 6], hint: `That is ${b} lots of 16.` }; },
  ];
  /** Two-step stories (twelve and up). */
  const TWO = [
    R => { const a = R(2, 5), b = R(2, 5), c = R(2, 4); return { pic: '🔥', text: `If each engine burns ${a} tonnes of fuel a minute, how much fuel do ${b} engines burn in ${c} minutes?`, answer: a * b * c, calc: `${a} * ${b} * ${c}`, near: [a * b, a * c, a + b + c, a * b * c + a * b], hint: `First work out one minute for all ${b} engines, then times it by ${c}.` }; },
    R => { const a = R(2, 5), b = R(2, 4), m = R(2, 8); return { pic: '⛽', text: `Our rocket carries ${a * b * m} tonnes of fuel, and its ${b} engines each burn ${a} tonnes a minute. How many minutes until the tanks are empty?`, answer: m, calc: `${a * b * m} / (${a} * ${b})`, near: [a * m, b * m, m + 1, m * 2], hint: `All ${b} engines together burn ${a * b} tonnes a minute.` }; },
    R => { const a = R(2, 4), b = R(2, 3), c = R(3, 6); return { pic: '💧', text: `If each of ${a} astronauts drinks ${b} litres of water a day, how many litres does the crew need for a ${c} day trip?`, answer: a * b * c, calc: `${a} * ${b} * ${c}`, near: [a * b, b * c, a + b + c, a * b * c - a * b], hint: `First work out one day for the whole crew, then times it by ${c}.` }; },
    R => { const b = R(2, 4), c = R(2, 6); return { pic: '🍽️', text: `Each astronaut eats 3 meals a day. How many meals do ${b} astronauts eat on a ${c} day trip?`, answer: 3 * b * c, calc: `3 * ${b} * ${c}`, near: [3 * b, 3 * c, 3 + b + c, 3 * b * c + 3], hint: `First work out one day for all ${b} astronauts, then times it by ${c}.` }; },
    () => ({ pic: '🌙', text: 'The Moon is about 384,000 kilometres from the Earth. How far does a spaceship fly to get there and back?', answer: 768000, calc: '384000 * 2', near: [384000, 1152000, 668000, 784000], hint: 'There and back is the same trip twice.' }),
    R => { const a = R(3, 6), b = [10, 12][R(0, 1)], c = R(Math.ceil(a * b / 2), a * b - 5); return { pic: '🔩', text: `Mission Control has ${a} boxes of ${b} bolts, and the rocket needs ${c} bolts. How many bolts are left over?`, answer: a * b - c, calc: `${a} * ${b} - ${c}`, near: [a * b, a * b - c + 10, a * b - c - 2, c], hint: `First work out how many bolts there are: ${a} lots of ${b}.` }; },
  ];

  function sum(L, shown, said, answer, rng, near, help, calc) {
    return { kind: 'math', form: 'sum', level: L, show: shown, ask: `What is ${shown}?`, say: said, answer,
      choices: shuffled(choicesFor(answer, L <= 7 ? 3 : 4, rng, near), rng), help: `${help} ${GLOWS}`, calc: calc || shown };
  }
  function story(L, t, rng) {
    return { kind: 'math', form: 'story', level: L, pic: t.pic, ask: t.text, say: t.text, answer: t.answer, calc: t.calc,
      choices: shuffled(choicesFor(t.answer, 4, rng, t.near), rng), help: `${t.hint} ${GLOWS}` };
  }
  function mathOne(L, rng, i) {
    const R = between(rng), P = pickFrom(rng);
    if (L <= 4) {                                                      // count the pictures, and tap the number
      const t = P(THINGS), n = L === 3 ? R(1, 5) : R(3, 8);
      return { kind: 'math', form: 'count', level: L, pic: t.pic, n, ask: `How many ${t.many}?`, say: `How many ${t.many} can you count? Tap the number.`,
        answer: n, choices: choicesFor(n, 3, rng, [n - 1, n + 1, n + 2, n - 2].filter(x => x >= 1)).sort((a, b) => a - b),
        help: `Count them slowly, touching each one. ${GLOWS}`, calc: String(n) };
    }
    if (L === 5) {                                                     // two groups of pictures, added
      const t = P(THINGS), a = R(1, 4), b = R(1, 4), noun = k => (k === 1 ? t.one : t.many);
      return { kind: 'math', form: 'add', level: L, pic: t.pic, a, b, ask: `${a} ${noun(a)} and ${b} more. How many?`,
        say: `There ${a === 1 ? 'is' : 'are'} ${a} ${noun(a)}, and ${b} more ${b === 1 ? 'comes' : 'come'} along. How many ${t.many} now?`,
        answer: a + b, choices: choicesFor(a + b, 3, rng, [a + b - 1, a + b + 1, a + b + 2]).sort((x, y) => x - y),
        help: `Count them all together. ${GLOWS}`, calc: `${a} + ${b}` };
    }
    if (L <= 7) {                                                      // sums and take-aways within 10, then 20
      const top = L === 6 ? 10 : 20;
      if (i === 1) {
        const a = R(L === 6 ? 5 : 11, top), b = R(2, a - 2);
        return sum(L, `${a} − ${b}`, `What is ${a} take away ${b}?`, a - b, rng, [a + b, a - b + 1, a - b - 1, b], `Start at ${a}, and count back ${b}.`, `${a} - ${b}`);
      }
      const a = R(2, top - 2), b = R(2, top - a);
      return sum(L, `${a} + ${b}`, `What is ${a} plus ${b}?`, a + b, rng, [a + b - 1, a + b + 1, Math.abs(a - b)], `Start at ${a}, and count on ${b} more.`, `${a} + ${b}`);
    }
    if (L <= 9) {                                                      // times tables, and bigger sums
      if (i === 1) {
        if (L === 8) { const a = R(14, 40), b = R(3, 9); return sum(L, `${a} + ${b}`, `What is ${a} plus ${b}?`, a + b, rng, [a + b - 10, a + b + 10, a + b - 1], `Start at ${a}, and count on ${b} more.`); }
        const a = R(31, 99), b = R(11, a - 6);
        return sum(L, `${a} − ${b}`, `What is ${a} take away ${b}?`, a - b, rng, [a - b + 10, a - b - 10, a + b], `Take away the tens first, then the ones.`, `${a} - ${b}`);
      }
      const a = L === 8 ? P([2, 5, 10]) : R(3, 9), b = R(2, 10);
      return sum(L, `${a} × ${b}`, `What is ${a} times ${b}?`, a * b, rng, [a * b + a, a * b - b, a + b, a * (b - 1)], `That is ${a} lots of ${b}.`, `${a} * ${b}`);
    }
    if (L <= 11) {                                                     // a quick one, then one-step stories
      if (i === 0) {
        if (L === 11) { const a = R(3, 9), k = R(3, 9); return sum(L, `${a * k} ÷ ${a}`, `What is ${a * k} divided by ${a}?`, k, rng, [k + 1, k - 1, a * k - a], `How many ${a}s make ${a * k}?`, `${a * k} / ${a}`); }
        const a = R(6, 12), b = R(6, 12);
        return sum(L, `${a} × ${b}`, `What is ${a} times ${b}?`, a * b, rng, [a * b + a, a * b - b, a * b + 10], `That is ${a} lots of ${b}.`, `${a} * ${b}`);
      }
      return story(L, P(ONE)(R), rng);
    }
    return story(L, (i === 0 ? P(ONE) : P(TWO))(R), rng);         // twelve and up: a one-step story, then two-step ones
  }
  /** Three math questions at this numbers level, all different. */
  function math(lv, rng) {
    const L = level(lv), r = typeof rng === 'function' ? rng : Math.random, out = [];
    for (let guard = 0; out.length < 3 && guard < 80; guard++) {
      const q = mathOne(L, r, out.length);
      if (!out.some(x => x.ask === q.ask || (x.form === 'story' && q.form === 'story' && x.pic === q.pic))) out.push(q);      // (a story at most once)
    }
    return out;
  }

  // ---- spelling ----
  /** A pre-reader's: the first letter of a pictured word. */
  const FIRSTS = [['rocket', '🚀'], ['moon', '🌙'], ['star', '⭐'], ['sun', '☀️'], ['comet', '☄️'], ['alien', '👽'], ['earth', '🌍']];
  const LETTERS = 'abcdefghijklmnoprstuw'.split('');
  /** A young reader's: which one is spelt right (each with two of its own, hand-made, wrong spellings). */
  const PICKS = {
    6: [['moon', '🌙', ['mune', 'moone']], ['star', '⭐', ['starr', 'staar']], ['sun', '☀️', ['sunn', 'sonn']], ['space', '🌌', ['spase', 'spaice']]],
    7: [['rocket', '🚀', ['roket', 'rockit']], ['comet', '☄️', ['komet', 'commet']], ['alien', '👽', ['alian', 'ailien']]],
    8: [['orbit', '🛰️', ['orbet', 'orrbit']], ['planet', '🪐', ['planit', 'plannet']], ['crater', '🌑', ['crayter', 'creater']]],
  };
  /** An older reader's: a word built from letter tiles, with what it means. */
  const TILES = {
    9: [['rocket', '🚀'], ['comet', '☄️'], ['orbit', '🛰️'], ['planet', '🪐'], ['launch', '🚀']],
    11: [['gravity', '🍎'], ['galaxy', '🌌'], ['crater', '🌑'], ['meteor', '🌠'], ['engine', '🔥']],
    13: [['astronaut', '👩‍🚀'], ['telescope', '🔭'], ['satellite', '🛰️'], ['universe', '🌌']],
  };
  const MEANS = {
    rocket: 'A rocket pushes hot gas out of the bottom, and that pushes it up.',
    comet: 'A comet is a ball of ice and dust with a long glowing tail.',
    orbit: 'An orbit is the path one thing takes round another, like the Moon round the Earth.',
    planet: 'A planet is a big round world that goes round a star.',
    launch: 'A launch is when a rocket takes off.',
    gravity: 'Gravity is the pull that keeps your feet on the ground.',
    galaxy: 'A galaxy is a giant family of stars. Ours is called the Milky Way.',
    crater: 'A crater is a big round dent made when a space rock crashes into the ground.',
    meteor: 'A meteor is a streak of light made by a space rock burning up in the air.',
    engine: 'An engine burns fuel to push a rocket along.',
    astronaut: 'An astronaut is a person who travels into space.',
    telescope: 'A telescope makes faraway things look closer, like stars and planets.',
    satellite: 'A satellite goes round and round a planet. The Moon is the Earth\'s own satellite.',
    universe: 'The universe is everything there is, all the stars and all the galaxies.',
  };
  // (as in quest.js) A line may hide the answer to the question it asks: ⟦word⟧ is said but shown as 🔊, and ⟦word|it⟧ is
  // said as "word" and shown as "it". So a child who reads the caption still has to listen, or to read the signs.
  const spoken = text => String(text == null ? '' : text).replace(/⟦([^|⟧]*)(?:\|[^⟧]*)?⟧/g, '$1');
  const shown = text => String(text == null ? '' : text).replace(/⟦[^|⟧]*\|([^⟧]*)⟧/g, '$1').replace(/⟦[^⟧]*⟧/g, '🔊');
  /** The word as it is said, hidden wherever the caption would show it. */
  const hide = (text, word) => String(text).replace(new RegExp(`\\b(${word})\\b`, 'gi'), '⟦$1⟧');
  function spellOne(L, rng, word, pic) {
    if (L <= 5) {
      const first = word.charAt(0), shown = k => (L <= 4 ? k.toUpperCase() : k);
      const others = shuffled(LETTERS.filter(k => k !== first), rng).slice(0, 2);
      return { kind: 'spelling', form: 'first', level: L, word, pic, ask: 'Which letter does it start with?', say: `⟦${cap(word)}⟧. Which letter does ⟦${word}|it⟧ start with?`,
        answer: shown(first), choices: shuffled([first].concat(others), rng).map(shown), help: `${cap(word)} starts with ${first.toUpperCase()}. It is glowing now.` };
    }
    if (L <= 8) {
      const set = [].concat(...Object.values(PICKS)).find(p => p[0] === word);
      return { kind: 'spelling', form: 'pick', level: L, word, pic, ask: 'Which one spells it?', say: `Which one spells ⟦${word}⟧?`,
        answer: word, choices: shuffled([word].concat(set[2]), rng), help: `${cap(word)} is spelt ${word.split('').join(', ')}. It is glowing now.` };
    }
    const extra = L <= 10 ? 0 : (L <= 12 ? 1 : 2);
    const decoys = shuffled(LETTERS.filter(k => !word.includes(k)), rng).slice(0, extra);
    let tiles = shuffled(word.split('').concat(decoys), rng);
    for (let guard = 0; tiles.join('').startsWith(word) && guard < 10; guard++) tiles = shuffled(tiles, rng);
    return { kind: 'spelling', form: 'tiles', level: L, word, pic, ask: 'Spell it!', say: `Spell ⟦${word}⟧. ${hide(MEANS[word], word)}`,
      answer: word, tiles, help: 'The next letter is glowing. Tap it!' };
  }
  /** Three spelling questions at this letters level, three different words. */
  function spelling(lv, rng) {
    const L = level(lv), r = typeof rng === 'function' ? rng : Math.random;
    let pool;
    if (L <= 5) pool = FIRSTS;
    else if (L <= 8) pool = (L === 6 ? PICKS[6] : (L === 7 ? PICKS[6].concat(PICKS[7]) : PICKS[7].concat(PICKS[8]))).map(p => [p[0], p[1]]);
    else pool = TILES[L <= 10 ? 9 : (L <= 12 ? 11 : 13)];
    return shuffled(pool, r).slice(0, 3).map(([word, pic]) => spellOne(L, r, word, pic));
  }

  /** The result: 100 for three right in time at the first go; less for a late one, a miss, or help. */
  function scoreOf(rounds) {
    const list = Array.isArray(rounds) ? rounds : [];
    const credit = r => (r.helped ? 0.3 : (r.first ? (r.inTime ? 1 : 0.7) : (r.inTime ? 0.6 : 0.45)));
    const score = list.length ? Math.round(100 * list.reduce((s, r) => s + credit(r), 0) / list.length) : 10;
    return { done: true, first: list.length > 0 && list.every(r => r.first), tries: list.reduce((s, r) => s + 1 + (Number(r.misses) || 0), 0), score: Math.max(10, Math.min(100, score)) };
  }

  // ---- what Mission Control says ----
  const SAYS = {
    hello: 'Mission Control here! Before the launch, three quick questions. Answer each one before the countdown reaches zero.',
    helloSmall: 'Mission Control here! Three quick questions before the launch. Tap the answer before the countdown runs out!',
    hold: ['Hold the countdown! Take your time, agent.', 'Holding at zero. The rocket will wait for you.', 'Countdown on hold. No rush, have another look.'],
    wrong: ['Not that one. Keep going!', 'Oops! Try another.', 'Nearly! Have another go.'],
    late: ['There it is! Countdown resuming.', 'Got it! Back on the countdown.', 'Well done! The countdown carries on.'],
    praise: ['Splendid!', 'Jolly good!', 'Marvellous!', 'Top hole!', 'Spot on!', 'Bravo!', 'Well done, agent!', 'Quite right!', 'Capital!', 'Excellent work!'],
    ignition: 'Three, two, one. Ignition! Lift-off!',
    after: [
      'Well, a little hop. That was only the practice rocket, agent!',
      'Mission Control is cheering so loudly that the teacups are rattling.',
      'Good heavens, that was loud. My fur is standing on end!',
      'The practice rocket wobbles back onto the pad. All systems go!',
    ],
  };
  /** What is said when a right answer comes in time: how much time was left. */
  const inTime = (praise, left) => (left <= 2 ? `${praise} Just in time!` : `${praise} With ${left} seconds to spare!`);

  return { spoken, shown, hide, level, kindFor, secondsFor, choicesFor, math, spelling, scoreOf, inTime, commas, SAYS, THINGS, PICKS, TILES, MEANS, FIRSTS, ONE, TWO };
})();
if (typeof window !== 'undefined') window.QuestCountdown = QuestCountdown;

// ==================================================================================================
// The countdown on the page.
// ==================================================================================================
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  window.QuestMinis = window.QuestMinis || {};
  const C = QuestCountdown;
  const esc = text => String(text == null ? '' : text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const LAST = 'quest_countdown_last';
  const RING = 2 * Math.PI * 52;

  // ---- the rumble of the engines: a low, soft noise that grows as the countdown runs down ----
  function rumbler() {
    let src = null, gain = null, filter = null;
    const audio = () => (typeof SkyDexAudio !== 'undefined' && SkyDexAudio.init() ? SkyDexAudio.ctx : null);   // (silent when the page's sounds are off)
    return {
      start() {
        try {
          if (src) return;
          const ctx = audio();
          if (!ctx) return;
          const len = Math.floor(ctx.sampleRate * 2), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
          let last = 0;
          for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
          src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
          filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 120;
          gain = ctx.createGain(); gain.gain.value = 0.0001;
          src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
          src.start();
        } catch (e) { src = null; gain = null; }
      },
      level(v) {
        try {
          if (!gain) return;
          const ctx = SkyDexAudio.ctx, vol = typeof getVolume === 'function' ? getVolume() : 0.85;
          gain.gain.setTargetAtTime(Math.max(0.0001, (0.02 + 0.16 * Math.max(0, Math.min(1, v))) * vol), ctx.currentTime, 0.15);
          filter.frequency.setTargetAtTime(110 + 170 * Math.max(0, Math.min(1, v)), ctx.currentTime, 0.2);
        } catch (e) { /* quiet */ }
      },
      stop() {
        try { if (gain) gain.gain.setTargetAtTime(0.0001, SkyDexAudio.ctx.currentTime, 0.08); } catch (e) { /* quiet */ }
        const s = src;
        src = null; gain = null; filter = null;
        if (s) setTimeout(() => { try { s.stop(); } catch (e) { /* stopped */ } }, 450);
      },
    };
  }

  // ---- the rocket on its pad: an original drawing, alive ----
  function drawPad(c, w, h, s, t, hero) {
    c.clearRect(0, 0, w, h);
    const ground = h * 0.95, slab = Math.max(8, h * 0.045);
    const R = Math.min(h * 0.74, w * 1.25), bw = R * 0.22;            // the rocket's height and body width
    const shake = Math.sin(t * 55) * s.rumble * bw * 0.035 + (s.flame ? Math.sin(t * 71) * bw * 0.025 : 0);
    const cx = w * 0.6 + shake, lift = s.lift * h * 0.24;
    const yb = ground - slab - lift, nozzle = R * 0.07, top = yb - R;
    // the gantry, a red and white tower beside it
    const gx = w * 0.6 - bw * 1.55, gw = bw * 0.5, gt = ground - slab - R * 0.86;
    c.strokeStyle = '#c92a2a'; c.lineWidth = Math.max(1.5, bw * 0.045);
    c.strokeRect(gx - gw / 2, gt, gw, ground - slab - gt);
    c.beginPath();
    for (let y = gt, k = 0; y < ground - slab - 2; y += gw, k++) { c.moveTo(gx - gw / 2, y); c.lineTo(gx + gw / 2, y + gw); c.moveTo(gx + gw / 2, y); c.lineTo(gx - gw / 2, y + gw); }
    c.stroke();
    c.fillStyle = '#868e96'; c.fillRect(gx + gw / 2, gt + R * 0.12, bw * (s.lift > 0.02 ? 0.25 : 0.6), Math.max(3, bw * 0.08));      // the arm (swung back at lift-off)
    // the pad
    c.fillStyle = '#495057'; c.fillRect(w * 0.12, ground - slab, w * 0.82, slab);
    c.fillStyle = '#343a40'; c.fillRect(w * 0.12, ground - slab * 0.35, w * 0.82, slab * 0.35);
    if (s.flame > 0) {                                                 // the pad lit up by the flame
      const g = c.createRadialGradient(cx, ground - slab, 2, cx, ground - slab, bw * 2.6);
      g.addColorStop(0, `rgba(255, 200, 80, ${0.55 * s.flame})`); g.addColorStop(1, 'rgba(255, 140, 40, 0)');
      c.fillStyle = g; c.fillRect(cx - bw * 3, ground - slab - bw * 2.6, bw * 6, bw * 2.8);
    }
    // the flame
    if (s.flame > 0) {
      const fl = R * 0.34 * s.flame * (0.85 + 0.15 * Math.sin(t * 31));
      const g = c.createLinearGradient(0, yb, 0, yb + fl);
      g.addColorStop(0, '#fff3bf'); g.addColorStop(0.35, '#ffd43b'); g.addColorStop(0.75, '#ff922b'); g.addColorStop(1, 'rgba(240, 62, 62, 0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(cx - bw * 0.3, yb); c.quadraticCurveTo(cx - bw * 0.42, yb + fl * 0.55, cx, yb + fl); c.quadraticCurveTo(cx + bw * 0.42, yb + fl * 0.55, cx + bw * 0.3, yb); c.closePath(); c.fill();
    }
    // the smoke: more and bigger as the countdown runs down
    const puffs = Math.round(2 + 10 * Math.max(s.rumble, s.flame));
    for (let i = 0; i < puffs; i++) {
      const side = i % 2 ? 1 : -1, drift = ((t * (12 + i * 3)) % 60) / 60;
      const px = cx + side * (bw * 0.5 + drift * bw * (1.4 + (i % 3) * 0.5)), py = ground - slab - bw * 0.2 - drift * bw * 0.6 - (i % 4) * bw * 0.08;
      const pr = bw * (0.28 + 0.5 * Math.max(s.rumble, s.flame)) * (0.6 + 0.4 * Math.sin(i + t));
      c.fillStyle = `rgba(233, 236, 239, ${0.65 * (1 - drift) * Math.max(0.25, Math.max(s.rumble, s.flame))})`;
      c.beginPath(); c.arc(px, py, Math.max(2, pr), 0, Math.PI * 2); c.fill();
    }
    // the nozzle
    c.fillStyle = '#343a40';
    c.beginPath(); c.moveTo(cx - bw * 0.22, yb - nozzle); c.lineTo(cx + bw * 0.22, yb - nozzle); c.lineTo(cx + bw * 0.32, yb); c.lineTo(cx - bw * 0.32, yb); c.closePath(); c.fill();
    // the fins
    const fy = yb - nozzle;
    c.fillStyle = '#e8505b'; c.strokeStyle = '#8b2c2c'; c.lineWidth = Math.max(1, bw * 0.03);
    [-1, 1].forEach(side => {
      c.beginPath(); c.moveTo(cx + side * bw * 0.5, fy - R * 0.2); c.lineTo(cx + side * bw * 1.02, fy + R * 0.015); c.lineTo(cx + side * bw * 0.5, fy - R * 0.02); c.closePath(); c.fill(); c.stroke();
    });
    // the body, with a band and the porthole
    const bodyTop = top + R * 0.24;
    const g = c.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0);
    g.addColorStop(0, '#dee2e6'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(1, '#ced4da');
    c.fillStyle = g; c.strokeStyle = '#868e96'; c.lineWidth = Math.max(1, bw * 0.03);
    c.beginPath(); c.rect(cx - bw / 2, bodyTop, bw, fy - bodyTop); c.fill(); c.stroke();
    c.fillStyle = '#4263eb'; c.fillRect(cx - bw / 2, fy - R * 0.16, bw, R * 0.04);
    c.fillStyle = '#e8505b'; c.fillRect(cx - bw / 2, bodyTop + R * 0.02, bw, R * 0.03);
    // the nose cone
    c.fillStyle = '#e8505b'; c.strokeStyle = '#8b2c2c';
    c.beginPath(); c.moveTo(cx - bw / 2, bodyTop); c.bezierCurveTo(cx - bw / 2, bodyTop - R * 0.12, cx - bw * 0.12, top + R * 0.02, cx, top); c.bezierCurveTo(cx + bw * 0.12, top + R * 0.02, cx + bw / 2, bodyTop - R * 0.12, cx + bw / 2, bodyTop); c.closePath(); c.fill(); c.stroke();
    // the porthole, with the agent inside
    const px = cx, py = bodyTop + R * 0.14, pr = bw * 0.3;
    c.fillStyle = '#adb5bd'; c.beginPath(); c.arc(px, py, pr * 1.2, 0, Math.PI * 2); c.fill();
    const glass = c.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
    glass.addColorStop(0, '#d0ebff'); glass.addColorStop(1, '#1c7ed6');
    c.fillStyle = glass; c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2); c.fill();
    if (hero) {
      try {
        c.save(); c.beginPath(); c.arc(px, py, pr * 0.96, 0, Math.PI * 2); c.clip();
        window.Doodle.paint(c, hero, { at: [px - pr * 1.05, py - pr * 0.98, pr * 2.1], kind: 'float', t, free: true });
        c.restore();
      } catch (e) { try { c.restore(); } catch (x) { /* drawn without */ } }
    }
    c.strokeStyle = 'rgba(255, 255, 255, 0.75)'; c.lineWidth = Math.max(1, pr * 0.12);
    c.beginPath(); c.arc(px, py, pr * 0.7, Math.PI * 1.1, Math.PI * 1.45); c.stroke();
  }

  window.QuestMinis.countdown = function (host, o) {
    o = o || {};
    const data = o.data || {};
    const rng = typeof o.rng === 'function' ? o.rng : Math.random;
    const say = typeof o.say === 'function' ? o.say : () => Promise.resolve(true);
    const alive = typeof o.alive === 'function' ? o.alive : () => true;
    const levelOf = subject => {
      try { if (typeof o.levelOf === 'function') { const v = Number(o.levelOf(subject)); if (Number.isFinite(v) && v > 0) return C.level(v); } } catch (e) { /* the challenge's own level */ }
      return C.level(o.level);
    };
    let last = '';
    try { last = localStorage.getItem(LAST) || ''; } catch (e) { last = ''; }
    const kind = C.kindFor(data, levelOf('numbers'), levelOf('letters'), rng, last);
    try { localStorage.setItem(LAST, kind); } catch (e) { /* this time only */ }
    const L = levelOf(kind === 'math' ? 'numbers' : 'letters');
    const list = kind === 'math' ? C.math(L, rng) : C.spelling(L, rng);
    const quick = Number(data.seconds) > 0 ? Math.max(2, Math.round(Number(data.seconds))) : 0;
    const small = levelOf('letters') <= 5;
    const when = /^(starry|midnight|bedtime)$/.test(o.when || '') ? o.when : 'starry';

    host.innerHTML = `
      <div class="qm-cd qm-cd-${kind}">
        <canvas class="qm-cd-scene" aria-hidden="true"></canvas>
        <div class="qm-cd-top">
          <div class="qm-cd-dots" aria-hidden="true"><i></i><i></i><i></i></div>
          <div class="qm-cd-ask"><span class="qm-cd-pic" aria-hidden="true">📡</span><b></b></div>
          <button type="button" class="qm-cd-again" aria-label="Say it again">🔊</button>
        </div>
        <div class="qm-cd-mid">
          <div class="qm-cd-board">
            <div class="qm-cd-clock" role="timer">
              <svg viewBox="0 0 120 120" aria-hidden="true"><circle class="qm-cd-track" cx="60" cy="60" r="52"/><circle class="qm-cd-left" cx="60" cy="60" r="52"/></svg>
              <div class="qm-cd-num"><small>T minus</small><b></b></div>
            </div>
            <div class="qm-cd-show"></div>
          </div>
          <div class="qm-cd-pad"><canvas class="qm-cd-rocket" aria-hidden="true"></canvas></div>
        </div>
        <div class="qm-cd-play"></div>
        <div class="qm-cd-say" aria-live="polite"></div>
        <div class="qm-cd-title">🚀 Launch countdown</div>
      </div>`;
    const root = host.querySelector('.qm-cd');
    const $ = sel => root.querySelector(sel);
    const gone = () => !alive() || !document.body.contains(root);
    const rumble = rumbler();
    const sound = right => { try { if (o.sound) o.sound(right); } catch (e) { /* quiet */ } };
    const pop = () => { try { if (o.pop) o.pop(); } catch (e) { /* quiet */ } };
    const deck = list => { let d = []; return () => { if (!d.length) d = list.slice().sort(() => rng() - 0.5); return d.pop(); }; };
    const praise = deck(C.SAYS.praise), holdLine = deck(C.SAYS.hold), wrongLine = deck(C.SAYS.wrong), lateLine = deck(C.SAYS.late);
    const timers = new Set();
    const every = (fn, ms) => { const id = setInterval(fn, ms); timers.add(id); return id; };
    const stopEvery = id => { clearInterval(id); timers.delete(id); };

    // what is said is left written too; a voice that is slow or off never holds the countdown for long
    const tell = async (text, least) => {
      if (gone()) return false;
      $('.qm-cd-say').textContent = C.shown(text);
      const began = Date.now();
      const said = await Promise.race([Promise.resolve(say(text)).catch(() => false), wait(Math.min(14000, 1500 + text.length * 75)).then(() => false)]);
      const left = (least || 0) - (Date.now() - began);
      if (left > 0 && !gone()) await wait(left);
      return said;
    };
    try {
      const lines = [C.SAYS.hello, C.SAYS.helloSmall, C.SAYS.ignition].concat(C.SAYS.hold, C.SAYS.wrong, C.SAYS.late, C.SAYS.after);
      list.forEach(q => { lines.push(q.say, q.help); });
      if (o.ahead) o.ahead(lines.filter(t => typeof t === 'string' && t.length <= 220));
    } catch (e) { /* said when needed */ }

    // ---- the place behind it all, and the rocket on its pad ----
    const paintScene = () => {
      const cv = $('.qm-cd-scene'), box = root.getBoundingClientRect();
      const w = Math.max(200, Math.round(box.width)), h = Math.max(200, Math.round(box.height));
      cv.width = w; cv.height = h;
      const c = cv.getContext('2d');
      try {
        const S = window.Cryptid && Cryptid.scene;
        if (!S) throw new Error('no places');
        const art = document.createElement('canvas'); art.width = S.W; art.height = S.H;
        S.back(art.getContext('2d'), 'desert', when);
        S.front(art.getContext('2d'), 'desert', when, 0);
        const k = Math.max(w / S.W, h / S.H);
        c.drawImage(art, (w - S.W * k) / 2, (h - S.H * k) / 2, S.W * k, S.H * k);
      } catch (e) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#070b2b'); g.addColorStop(1, '#27306a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      }
    };
    paintScene();
    let hero = null;
    try { if (o.hero && o.hero.drawing && window.Doodle && window.Cryptid && Cryptid.fitDrawing) hero = Cryptid.fitDrawing(o.hero.drawing); } catch (e) { hero = null; }
    const pad = { rumble: 0, flame: 0, lift: 0 };
    const rocketCanvas = $('.qm-cd-rocket');
    const began = performance.now();
    let frame = 0, lastDraw = 0;
    const loop = now => {
      if (gone()) return;
      frame = requestAnimationFrame(loop);
      if (now - lastDraw < 33) return;
      lastDraw = now;
      const box = rocketCanvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(40, Math.round(box.width * dpr)), h = Math.max(40, Math.round(box.height * dpr));
      if (rocketCanvas.width !== w || rocketCanvas.height !== h) { rocketCanvas.width = w; rocketCanvas.height = h; }
      try { drawPad(rocketCanvas.getContext('2d'), w, h, pad, (now - began) / 1000, hero); } catch (e) { /* a still picture is fine */ }
    };
    frame = requestAnimationFrame(loop);
    const cleanup = () => { cancelAnimationFrame(frame); timers.forEach(id => clearInterval(id)); timers.clear(); rumble.stop(); };

    // ---- the countdown's clock ----
    const clockBox = $('.qm-cd-clock'), ringLeft = $('.qm-cd-left'), num = $('.qm-cd-num b');
    ringLeft.style.strokeDasharray = String(RING);
    const showClock = (left, total, held) => {
      clockBox.classList.toggle('held', !!held);
      clockBox.classList.toggle('soon', !held && left <= Math.min(5, total * 0.34));
      num.textContent = held ? 'HOLD' : String(Math.max(0, Math.ceil(left - 0.001)));
      ringLeft.style.strokeDashoffset = String(RING * (1 - Math.max(0, Math.min(1, left / total))));
      clockBox.setAttribute('aria-label', held ? 'Countdown on hold' : `T minus ${Math.ceil(left)}`);
    };

    // ---- a question on the page ----
    const dots = i => root.querySelectorAll('.qm-cd-dots i').forEach((d, k) => { d.className = k < i ? 'done' : (k === i ? 'here' : ''); });
    function lay(q) {
      const ask = $('.qm-cd-ask');
      ask.querySelector('b').textContent = q.ask;
      ask.classList.toggle('long', q.ask.length > 70);
      const show = $('.qm-cd-show'), play = $('.qm-cd-play');
      show.className = 'qm-cd-show qm-cd-show-' + q.form;
      root.dataset.form = q.form;
      if (q.form === 'count') {
        show.innerHTML = Array.from({ length: q.n }, (_, k) => `<button type="button" class="qm-cd-thing" data-thing="${k}" aria-label="One">${q.pic}<i></i></button>`).join('');
        let counted = 0;
        show.querySelectorAll('.qm-cd-thing').forEach(b => b.addEventListener('click', () => {     // a counting finger: each one tapped is numbered
          if (b.classList.contains('counted')) return;
          counted += 1; b.classList.add('counted'); b.querySelector('i').textContent = String(counted); pop();
        }));
      } else if (q.form === 'add') {
        const group = n => `<span class="qm-cd-group">${Array.from({ length: n }, () => `<span class="qm-cd-thing">${q.pic}</span>`).join('')}</span>`;
        show.innerHTML = `${group(q.a)}<b class="qm-cd-op">+</b>${group(q.b)}`;
      } else if (q.form === 'sum') {
        show.innerHTML = `<b class="qm-cd-sum">${esc(q.show)} = ?</b>`;
      } else {
        show.innerHTML = `<span class="qm-cd-big" aria-hidden="true">${q.pic || '🚀'}</span>`;
      }
      if (q.form === 'tiles') {
        root.dataset.word = q.word;
        play.innerHTML = `<div class="qm-cd-slots">${q.word.split('').map(() => '<i></i>').join('')}</div>
          <div class="qm-cd-tiles">${q.tiles.map((k, n) => `<button type="button" class="qm-cd-tile" data-tile="${n}" data-letter="${k}">${k}</button>`).join('')}</div>`;
      } else {
        delete root.dataset.word;
        const words = q.form === 'pick', many = q.choices.length;
        play.innerHTML = `<div class="qm-cd-choices n${many} ${words ? 'words' : 'big'}">${q.choices.map(v => {
          const shown = typeof v === 'number' ? C.commas(v) : v;
          return `<button type="button" class="qm-cd-choice${String(shown).length > 5 ? ' long' : ''}" data-choice="${esc(v)}" data-right="${String(v) === String(q.answer) ? 1 : 0}">${esc(shown)}</button>`;
        }).join('')}</div>`;
      }
    }

    /** One question: asked, then the clock runs; resolves { first, inTime, helped, misses }, or null when the player left. */
    function ask(q) {
      return new Promise(resolve => {
        const total = quick || C.secondsFor(L, q);
        let misses = 0, helped = false, held = false, finished = false, startedAt = 0, ticker = 0, left = total;
        showClock(total, total, false);
        pad.rumble = 0.08; rumble.level(0.08);
        const guard = every(() => { if (gone()) { stopEvery(guard); if (ticker) stopEvery(ticker); if (!finished) { finished = true; resolve(null); } } }, 300);
        const start = () => {
          if (finished || startedAt || gone()) return;
          startedAt = Date.now();
          rumble.start();
          ticker = every(() => {
            if (finished || gone()) return;
            left = total - (Date.now() - startedAt) / 1000;
            if (left <= 0 && !held) {
              held = true;
              showClock(0, total, true);
              pad.rumble = 0.15; rumble.level(0.05);
              stopEvery(ticker); ticker = 0;
              tell(holdLine());
              return;
            }
            showClock(left, total, false);
            const v = 1 - Math.max(0, left) / total;
            pad.rumble = 0.08 + 0.92 * v; rumble.level(v);
          }, 100);
        };
        const finish = async right => {
          finished = true;
          if (ticker) { stopEvery(ticker); ticker = 0; }
          stopEvery(guard);
          const spare = startedAt ? Math.max(0, Math.ceil(total - (Date.now() - startedAt) / 1000)) : total;
          if (!held) showClock(Math.max(0, total - (startedAt ? (Date.now() - startedAt) / 1000 : 0)), total, false);
          right.classList.add('right'); right.classList.remove('glow');
          root.querySelectorAll('.qm-cd-choice, .qm-cd-tile').forEach(b => { b.disabled = true; if (b !== right && !b.classList.contains('used')) b.classList.add('dim'); });
          sound(true);
          pad.rumble = 0.1; rumble.level(0.04);
          await tell(held ? lateLine() : C.inTime(praise(), spare), 1100);
          resolve(gone() ? null : { first: misses === 0, inTime: !held, helped, misses });
        };
        const miss = async b => {
          misses += 1;
          sound(false);
          if (b) { b.classList.add('wrong'); setTimeout(() => b.classList.remove('wrong'), 480); }
          if (misses >= 2 && !helped) {                                     // after two misses: the right one glows, and help is said
            helped = true;
            glowNext();
            await tell(q.help);
          } else await tell(wrongLine(), 300);
        };
        let at = 0;                                                         // (tiles: the next letter to place)
        const glowNext = () => {
          root.querySelectorAll('.qm-cd-choice.glow, .qm-cd-tile.glow').forEach(b => b.classList.remove('glow'));
          if (q.form === 'tiles') { const t = [...root.querySelectorAll('.qm-cd-tile:not(.used)')].find(b => b.dataset.letter === q.word[at]); if (t) t.classList.add('glow'); }
          else { const r = root.querySelector('.qm-cd-choice[data-right="1"]'); if (r) r.classList.add('glow'); }
        };
        if (q.form === 'tiles') {
          const slots = [...root.querySelectorAll('.qm-cd-slots i')];
          root.querySelectorAll('.qm-cd-tile').forEach(b => b.addEventListener('click', async () => {
            if (finished || b.disabled || gone()) return;
            if (b.dataset.letter === q.word[at]) {
              pop();
              b.classList.add('used'); b.classList.remove('glow'); b.disabled = true;
              slots[at].textContent = b.dataset.letter; slots[at].classList.add('in');
              at += 1;
              if (at >= q.word.length) { start(); root.querySelector('.qm-cd-slots').classList.add('done'); await finish(slots[slots.length - 1]); return; }
              if (helped) glowNext();
              return;
            }
            start();                                                        // (a tap before the question was said starts the clock)
            await miss(b);
          }));
        } else {
          root.querySelectorAll('.qm-cd-choice').forEach(b => b.addEventListener('click', async () => {
            if (finished || b.disabled || gone()) return;
            if (b.dataset.right === '1') { start(); await finish(b); return; }
            b.disabled = true; b.classList.add('dim');                     // a wrong one greys, and the countdown keeps going
            start();
            await miss(b);
          }));
        }
        $('.qm-cd-again').onclick = () => { if (!finished && !gone()) { pop(); tell(q.say); } };
        tell(q.say).then(() => start());
      });
    }

    async function run() {
      const rounds = [];
      $('.qm-cd-ask b').textContent = 'Mission Control';
      showClock(10, 10, false);
      dots(0);
      await tell(small ? C.SAYS.helloSmall : C.SAYS.hello, 600);
      for (let i = 0; i < list.length; i++) {
        if (gone()) { cleanup(); return { done: false }; }
        dots(i);
        lay(list[i]);
        const got = await ask(list[i]);
        if (!got) { cleanup(); return { done: false }; }
        rounds.push(got);
        await wait(300);
      }
      if (gone()) { cleanup(); return { done: false }; }
      // ignition: the rocket rumbles, and lifts a little off the pad
      dots(list.length);
      root.classList.add('qm-cd-off');
      $('.qm-cd-ask b').textContent = 'Ignition! Lift-off!';
      num.textContent = '0'; clockBox.classList.remove('held', 'soon');
      ringLeft.style.strokeDashoffset = String(RING);
      rumble.start(); rumble.level(1);
      pad.rumble = 1; pad.flame = 0.6;
      const rise = every(() => {
        pad.flame = Math.min(1, pad.flame + 0.05);
        pad.lift = Math.min(1, pad.lift + 0.035);
      }, 50);
      await tell(C.SAYS.ignition, 1800);
      stopEvery(rise);
      if (gone()) { cleanup(); return { done: false }; }
      const settle = every(() => {                                         // and down again: it was the practice rocket
        pad.lift = Math.max(0, pad.lift - 0.03);
        pad.flame = Math.max(0, pad.flame - 0.03);
        pad.rumble = Math.max(0.05, pad.rumble - 0.03);
        rumble.level(pad.rumble * 0.6);
      }, 50);
      await tell(C.SAYS.after[Math.floor(rng() * C.SAYS.after.length) % C.SAYS.after.length], 1600);
      stopEvery(settle);
      pad.lift = 0; pad.flame = 0; pad.rumble = 0.05;
      rumble.stop();
      if (gone()) { cleanup(); return { done: false }; }
      await wait(300);
      cleanup();
      return C.scoreOf(rounds);
    }
    return run().catch(e => { cleanup(); throw e; });
  };
})();
