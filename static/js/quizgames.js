/* OmniDex quizgames.js — eight games made for learning, each one harder with the player's level.
 *
 *   First Sounds     which picture starts (or ends) like this one?            letters  3-7
 *   Letter Hunt      find the letter you hear; big letters, small letters     letters  3-6
 *   Trace It         draw the letter or number with a finger                  letters  3-6
 *   Word Lab         what words mean, and the old roots they are built from   letters  6-14
 *   Count It         tap each one to count it, then pick the number           numbers  3-7
 *   What Comes Next  patterns: colours first, number rules later              numbers  3-14
 *   Number Flight    sums that grow from 2 + 3 to algebra                     numbers  5-14
 *   Science Lab      why things are the way they are, with the reason given   science  4-14
 *
 * Two kinds of learner are meant. Some games are hands-on (tap, count, draw) and speak
 * everything, for a player who cannot read yet. Others are drill and recall, for a player who
 * reads and likes to know things cold. Every letter, sum, word and question is marked right or
 * wrong, so the Progress page can show what is known, and so a game can bring back what was
 * missed more often than what is known.
 *
 * Small players never "lose" a round: a wrong tap says what was tapped and lets them try
 * again. Only a first-try answer earns the star.
 */
/* global QuizDex, _esc, _shuffle */
(function () {
  'use strict';

  const pick = list => list[Math.floor(Math.random() * list.length)];
  const mixed = list => _shuffle(list.slice());
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const between = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const cap = word => word.charAt(0).toUpperCase() + word.slice(1);
  const minus = n => String(n).replace('-', '−');

  // Say it, and stay on it at least this long: with the voice off there must still be time to read.
  async function tell(ctx, text, least) {
    const began = Date.now();
    const said = await ctx.say(text);
    const left = (least || 0) - (Date.now() - began);
    if (said && left > 0) await wait(left);
    return said;
  }

  // How much a thing needs practice, from its marks: missed more than got (0), never tried (1),
  // being learned (2), known (3). A little chance is added so no two games are the same.
  function need(mark) { return !mark ? 1 : (mark.streak >= 2 ? 3 : (mark.wrong > mark.right ? 0 : 2)); }
  function byNeed(list, marks, idOf, count) {
    const ranked = list.map(item => [need(marks[idOf(item)]) + Math.random() * 1.6, item]).sort((a, b) => a[0] - b[0]).map(pair => pair[1]);
    return mixed(count ? ranked.slice(0, count) : ranked);
  }

  // ==========================================================================
  // Words with pictures. "word picture" pairs under their first letter. A trailing ! marks a
  // word whose first sound is a blend, or is not the letter's plain sound: kept for the levels
  // where the letter is what is asked for, left out where the sound is.
  // ==========================================================================
  const PICTURES = {
    a: 'apple 🍎|ant 🐜|alligator 🐊|anchor ⚓',
    b: 'ball ⚽|bear 🐻|boat ⛵|banana 🍌|bus 🚌|bee 🐝|book 📖|bird 🐦|balloon 🎈|bike 🚲',
    c: 'cat 🐱|car 🚗|cow 🐄|cake 🎂|cup ☕|carrot 🥕|castle 🏰|corn 🌽|candy 🍬|cloud ☁️!|crab 🦀!',
    d: 'dog 🐶|duck 🦆|door 🚪|dinosaur 🦕|donut 🍩|dolphin 🐬|drum 🥁!',
    e: 'egg 🥚|elephant 🐘|envelope ✉️',
    f: 'fish 🐟|fox 🦊|fire 🔥|fork 🍴|frog 🐸!|flower 🌸!|flag 🏁!',
    g: 'goat 🐐|guitar 🎸|gift 🎁|ghost 👻|gorilla 🦍|grapes 🍇!',
    h: 'hat 🎩|horse 🐴|house 🏠|heart ❤️|hammer 🔨|helicopter 🚁|hamburger 🍔',
    i: 'ice cream 🍦|island 🏝️',
    j: 'juice 🧃|jeans 👖|jacket 🧥',
    k: 'kite 🪁|key 🔑|kangaroo 🦘|king 🤴|koala 🐨|kiwi 🥝',
    l: 'lion 🦁|leaf 🍃|lemon 🍋|ladybug 🐞|lock 🔒|lollipop 🍭',
    m: 'moon 🌙|monkey 🐒|mouse 🐭|milk 🥛|mushroom 🍄|mountain ⛰️|map 🗺️',
    n: 'nose 👃|nut 🥜|newspaper 📰|noodles 🍜',
    o: 'octopus 🐙|otter 🦦|ox 🐂|orange 🍊!|owl 🦉!|onion 🧅!',
    p: 'pig 🐷|pizza 🍕|penguin 🐧|pencil ✏️|pumpkin 🎃|panda 🐼|pear 🍐|popcorn 🍿|plane ✈️!',
    q: 'queen 👸!',
    r: 'rainbow 🌈|rocket 🚀|robot 🤖|rabbit 🐰|ring 💍|rain 🌧️|rose 🌹',
    s: 'sun ☀️|sock 🧦|sandwich 🥪|soap 🧼|salad 🥗|star ⭐!|snake 🐍!|spider 🕷️!|snail 🐌!',
    t: 'turtle 🐢|tiger 🐯|tent ⛺|tooth 🦷|taxi 🚕|tomato 🍅|train 🚂!|tree 🌳!|truck 🚚!',
    u: 'umbrella ☂️',
    v: 'van 🚐|violin 🎻|volcano 🌋',
    w: 'watch ⌚|watermelon 🍉|wolf 🐺|waffle 🧇|web 🕸️|whale 🐋!',
    y: 'yo-yo 🪀|yarn 🧶',
    z: 'zebra 🦓|zero 0️⃣',
  };
  const BANK = {};                                   // letter -> [{ word, pic, plain, letter }]
  Object.keys(PICTURES).forEach(letter => {
    BANK[letter] = PICTURES[letter].split('|').map(entry => {
      const plain = !entry.endsWith('!');
      const body = entry.replace(/!$/, ''), at = body.lastIndexOf(' ');
      return { word: body.slice(0, at), pic: body.slice(at + 1), plain, letter };
    });
  });
  const plain = letter => BANK[letter].filter(w => w.plain);
  // Letters that begin with the very same sound: one is never offered as the wrong answer to another.
  const SAME = ['ckq'];
  // Letters whose sounds a small ear mixes up: kept apart for beginners, put together on purpose later.
  const ALIKE = ['bp', 'bd', 'dt', 'gk', 'cg', 'fv', 'sz', 'mn', 'jg', 'wr', 'lr', 'wy', 'aeiou'];
  const sameSound = (a, b) => a === b || SAME.some(group => group.includes(a) && group.includes(b));
  const alike = (a, b) => ALIKE.some(group => group.includes(a) && group.includes(b));
  // The letters a first-sounds game starts with: one clear sound each, plenty of pictures.
  const FIRST_LETTERS = 'bmstpdfhclrnwgkjv'.split('');
  // Words by the sound they END with (as said, not as spelled), for the last level.
  const ENDS = {
    t: 'cat 🐱|hat 🎩|boat ⛵|goat 🐐|rocket 🚀|robot 🤖|nut 🥜|carrot 🥕|tent ⛺|heart ❤️',
    n: 'sun ☀️|moon 🌙|van 🚐|lion 🦁|train 🚂|pumpkin 🎃|penguin 🐧|lemon 🍋|queen 👸|corn 🌽',
    g: 'dog 🐶|pig 🐷|frog 🐸|egg 🥚',
    k: 'duck 🦆|sock 🧦|book 📖|fork 🍴|truck 🚚|milk 🥛|lock 🔒',
    r: 'bear 🐻|car 🚗|star ⭐|door 🚪|guitar 🎸|flower 🌸|tiger 🐯|spider 🕷️|hammer 🔨|pear 🍐',
    l: 'ball ⚽|owl 🦉|snail 🐌|turtle 🐢|apple 🍎|castle 🏰',
    p: 'cup ☕|map 🗺️|soap 🧼',
    m: 'drum 🥁|mushroom 🍄|ice cream 🍦',
  };
  const END_BANK = {};
  Object.keys(ENDS).forEach(sound => {
    END_BANK[sound] = ENDS[sound].split('|').map(entry => {
      const at = entry.lastIndexOf(' ');
      return { word: entry.slice(0, at), pic: entry.slice(at + 1), letter: sound };
    });
  });

  // A picture to tap. Its word stays hidden until the round is answered, so the ear does the
  // work; then it is shown with its first letter lit, which is where the sound meets the letter.
  function picture(item, attrs, cls, lit) {
    const word = lit === false ? _esc(item.word) : `<b>${_esc(item.word.charAt(0))}</b>${_esc(item.word.slice(1))}`;
    return `<button type="button" class="qg-pic ${cls || ''}" ${attrs || ''} data-name="${_esc(item.word)}">
        <span class="qg-pic-emoji" aria-hidden="true">${item.pic}</span><span class="qg-pic-word">${word}</span></button>`;
  }

  // ==========================================================================
  // What every pick-the-right-one game shares: lay the choices out, say the question, let a
  // small player try again, count only first-try answers, show why, move on.
  //
  // make(round) returns:
  //   html, ask          the round, and its question as it is said
  //   isRight(el)        whether a tapped choice ([data-choice]) is the answer
  //   praise             said and shown when it is found
  //   onWrong(el)        what to say about a wrong tap, when the player may try again
  //   once, miss         one try only; `miss` is shown with the right answer after a wrong one
  //   names              read each choice's name aloud after the question, lighting it up
  //   quiet              a question for a reader: nothing is read out unless asked
  //   skill, item        what to mark right or wrong
  //   after(right)       anything else to show once it is answered
  // ==========================================================================
  function chooser(ctx, opts) {
    const state = { round: 0, stars: 0 };
    const little = ctx.level <= 5;

    function next() {
      if (!ctx.alive()) return;
      if (state.round >= opts.rounds) return ctx.finish(100 * state.stars / Math.max(1, opts.rounds));
      const q = opts.make(state.round);
      let tries = 0, done = false;
      ctx.stage.innerHTML = ctx.head(state.round, opts.rounds, state.stars) +
        `<div class="qg-round">${q.html}<div class="qg-foot"><button type="button" class="qg-again">🔊 ${q.quiet ? 'Read it to me' : 'Again'}</button><div class="qg-say" aria-live="polite"></div></div></div>`;
      const round = ctx.stage.querySelector('.qg-round');
      const line = round.querySelector('.qg-say'), foot = round.querySelector('.qg-foot');
      const choices = Array.from(round.querySelectorAll('[data-choice]'));

      // the question; then, for a player who cannot read them, each choice by name, lit as it is named
      async function ask(always) {
        if (q.quiet && !always) return;
        if (!(await ctx.say(q.ask, { always })) || !q.names) return;
        for (const el of choices) {
          if (done || !ctx.alive()) return;
          el.classList.add('qg-saying');
          const said = await ctx.say(el.dataset.name, { always });
          el.classList.remove('qg-saying');
          if (!said) return;
        }
      }
      round.querySelector('.qg-again').addEventListener('click', () => ask(true));
      round.querySelectorAll('[data-hear]').forEach(el => el.addEventListener('click', () => ctx.say(el.dataset.name, { always: true })));

      async function settle(el, right) {
        done = true;
        const first = right && tries === 0;
        if (first) state.stars += 1;
        if (q.skill) ctx.mark(q.skill, q.item, first);
        choices.forEach(other => {
          other.disabled = true;
          if (q.isRight(other)) other.classList.add('right'); else if (other !== el) other.classList.add('dim');
        });
        if (!right) el.classList.add('wrong');
        round.classList.add('answered');
        ctx.sound(right);
        const words = right ? q.praise : (q.miss || 'Not quite.');
        line.textContent = words;
        if (q.after) q.after(right);
        state.round += 1;
        if (little && !q.once) {                                 // a small player is carried on to the next one
          await tell(ctx, words, 1400);
          if (ctx.alive()) next();
          return;
        }
        const more = document.createElement('button');
        more.type = 'button'; more.className = 'quiz-big'; more.textContent = 'Next ▶';
        more.addEventListener('click', next);
        foot.appendChild(more);
        if (!q.quiet) ctx.say(words);
      }

      choices.forEach(el => el.addEventListener('click', async () => {
        if (done || el.disabled) return;
        if (q.isRight(el)) return settle(el, true);
        if (q.once) return settle(el, false);
        tries += 1;
        el.classList.add('wrong');
        ctx.sound(false);
        const words = q.onWrong(el);
        line.textContent = words;
        if (!little) el.disabled = true;                         // a bigger player does not get the same guess twice
        await tell(ctx, words, 900);
        el.classList.remove('wrong');
      }));
      ask(false);
    }
    next();
  }

  // ==========================================================================
  // FIRST SOUNDS
  // ==========================================================================
  QuizDex.register({
    id: 'sounds', title: 'First Sounds', icon: '🐝', subject: 'letters', min: 3, max: 7,
    blurb: 'Which one starts like this one? Listen and tap.',
    async start(ctx) {
      const L = ctx.level;
      const seen = (await ctx.learned()).sounds || {};
      if (!ctx.alive()) return;
      const usable = Object.keys(BANK).filter(k => plain(k).length >= 2);
      const letters = byNeed(L <= 4 ? FIRST_LETTERS : (L === 6 ? Object.keys(BANK) : usable), seen, k => k);
      const ends = byNeed(Object.keys(END_BANK), seen, k => 'end-' + k);

      function startsLike(letter) {                              // pictures: one of them starts like the big one
        const [target, same] = mixed(plain(letter));
        const others = Object.keys(BANK).filter(k => !sameSound(k, letter) && plain(k).length);
        const far = others.filter(k => !alike(k, letter)), near = others.filter(k => alike(k, letter));
        const count = L <= 3 ? 1 : 2;
        const from = (L >= 5 && near.length) ? [pick(near)].concat(mixed(far).slice(0, count - 1)) : mixed(far).slice(0, count);
        const choices = mixed([same].concat(from.map(k => pick(plain(k)))));
        return {
          skill: 'sounds', item: letter, names: true,
          ask: `${cap(target.word)}. Which one starts like ${target.word}?`,
          html: `<div class="qg-target">${picture(target, 'data-hear', 'big')}</div>
                 <div class="qg-ask">Which one starts the same?</div>
                 <div class="qg-pics n${choices.length}">${choices.map(c => picture(c, 'data-choice')).join('')}</div>`,
          isRight: el => el.dataset.name === same.word,
          onWrong: el => `That is ${el.dataset.name}. Listen again: ${target.word}.`,
          praise: `Yes! ${cap(target.word)} and ${same.word} both start with ${letter.toUpperCase()}.`,
        };
      }

      function whichLetter(letter) {                             // letters: which one does the word start with?
        const target = pick(BANK[letter]);
        const others = Object.keys(BANK).filter(k => !sameSound(k, letter));
        const near = others.filter(k => alike(k, letter)), far = others.filter(k => !alike(k, letter));
        const wrong = (near.length ? [pick(near)] : []).concat(mixed(far)).slice(0, 3);
        const choices = mixed([letter].concat(wrong));
        return {
          skill: 'sounds', item: letter,
          ask: `${cap(target.word)}. Which letter does ${target.word} start with?`,
          html: `<div class="qg-target">${picture(target, 'data-hear', 'big')}</div>
                 <div class="qg-ask">Which letter does it start with?</div>
                 <div class="qg-letters n${choices.length}">${choices.map(k =>
                   `<button type="button" class="qg-letter" data-choice data-letter="${k}" data-name="${k.toUpperCase()}">${k.toUpperCase()}<small>${k}</small></button>`).join('')}</div>`,
          isRight: el => el.dataset.letter === letter,
          onWrong: el => `That is ${el.dataset.name}. Listen: ${target.word}.`,
          praise: `Yes! ${cap(target.word)} starts with ${letter.toUpperCase()}.`,
        };
      }

      function endsLike(sound) {                                 // pictures: one of them ends like the big one
        const [target, same] = mixed(END_BANK[sound]);
        const others = Object.keys(END_BANK).filter(k => k !== sound && !alike(k, sound));
        const choices = mixed([same].concat(mixed(others).slice(0, 2).map(k => pick(END_BANK[k]))));
        return {
          skill: 'sounds', item: 'end-' + sound, names: true,
          ask: `${cap(target.word)}. Which one ends like ${target.word}?`,
          html: `<div class="qg-target">${picture(target, 'data-hear', 'big', false)}</div>
                 <div class="qg-ask">Which one <b>ends</b> the same?</div>
                 <div class="qg-pics n3">${choices.map(c => picture(c, 'data-choice', '', false)).join('')}</div>`,
          isRight: el => el.dataset.name === same.word,
          onWrong: el => `That is ${el.dataset.name}. Listen to the end: ${target.word}.`,
          praise: `Yes! ${cap(target.word)} and ${same.word} end with the same sound.`,
        };
      }

      chooser(ctx, {
        rounds: L <= 4 ? 6 : 8,
        make(round) {
          if (L >= 7) return endsLike(ends[round % ends.length]);
          const letter = letters[round % letters.length];
          return L === 6 ? whichLetter(letter) : startsLike(letter);
        },
      });
    },
  });

  // ==========================================================================
  // LETTER HUNT
  // ==========================================================================
  const LOOKALIKE = { b: 'dpq', d: 'bpq', p: 'bdq', q: 'pbd', n: 'mhu', m: 'nw', u: 'nv', i: 'lj', l: 'it', j: 'il', t: 'fl',
                      f: 't', a: 'oe', o: 'ac', c: 'oe', e: 'co', h: 'nb', v: 'wy', w: 'vm', y: 'vg', g: 'qy' };
  QuizDex.register({
    id: 'letters', title: 'Letter Hunt', icon: '🔎', subject: 'letters', min: 3, max: 6,
    blurb: 'Find the letter you hear. Big letters first, then small ones.',
    async start(ctx) {
      const L = ctx.level;
      const seen = (await ctx.learned()).letters || {};
      if (!ctx.alive()) return;
      const all = 'abcdefghijklmnopqrstuvwxyz'.split('');
      const order = byNeed(L <= 3 ? FIRST_LETTERS : all, seen, k => k);
      chooser(ctx, {
        rounds: L <= 4 ? 6 : 8,
        make(round) {
          const letter = order[round % order.length], big = letter.toUpperCase();
          const word = BANK[letter] ? BANK[letter][0].word : '';
          const howMany = L <= 3 ? 3 : (L === 4 ? 4 : 6);
          const looks = (LOOKALIKE[letter] || '').split('');
          const others = all.filter(k => k !== letter);
          // small players choose among letters that look nothing alike; bigger ones get the lookalikes
          const wrong = L >= 5
            ? mixed(looks).slice(0, 2).concat(mixed(others.filter(k => !looks.includes(k)))).slice(0, howMany - 1)
            : mixed(others.filter(k => !looks.includes(k))).slice(0, howMany - 1);
          const choices = mixed([letter].concat(wrong));
          const shown = k => (L >= 5 ? k : k.toUpperCase());
          // level 3 shows the letter to be found (matching); after that it is found by ear
          const title = L === 6 ? `<span class="qg-show">${big}</span> Find the small one`
            : (L <= 3 ? `Find this letter <span class="qg-show">${big}</span>`
              : `Find the letter <span class="qg-show qg-secret"><i>?</i><b>${shown(letter)}</b></span>`);
          return {
            skill: 'letters', item: letter,
            ask: L === 6 ? `This is big ${big}. Find small ${big}.` : `Find the letter ${big}.`,
            html: `<div class="qg-ask big">${title}</div>
                   <div class="qg-letters n${choices.length}">${choices.map(k =>
                     `<button type="button" class="qg-letter" data-choice data-letter="${k}" data-name="${k.toUpperCase()}">${shown(k)}</button>`).join('')}</div>`,
            isRight: el => el.dataset.letter === letter,
            onWrong: el => `That is ${el.dataset.name}. Find ${big}.`,
            praise: word ? `Yes, that is ${big}! ${big} is for ${word}.` : `Yes, that is ${big}!`,
          };
        },
      });
    },
  });

  // ==========================================================================
  // TRACE IT
  // ==========================================================================
  const GRID = 64;            // the drawing is checked on a 64 x 64 board laid over the letter
  QuizDex.register({
    id: 'trace', title: 'Trace It', icon: '✏️', subject: 'letters', min: 3, max: 6,
    blurb: 'Draw the letter or number with your finger.',
    async start(ctx) {
      const L = ctx.level, rounds = 5;
      const seen = (await ctx.learned()).trace || {};
      if (!ctx.alive()) return;
      const digits = '0123456789'.split(''), upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), lower = 'abcdefghijklmnopqrstuvwxyz'.split('');
      const pool = L <= 3 ? '12345LTIOCVX'.split('') : (L === 4 ? digits.concat(upper) : (L === 5 ? lower.concat(digits) : lower.concat(upper)));
      const glyphs = byNeed(pool, seen, g => g, rounds);
      const enough = [0.6, 0.68, 0.75, 0.8][L - 3] || 0.8;        // how much of the letter must be covered
      const spill = L <= 4 ? 2.2 : 1.2;                          // how much scribbling outside it is let pass
      const state = { round: 0, stars: 0 };
      let cleanup = null;
      this.stop = () => { if (cleanup) { cleanup(); cleanup = null; } };

      const next = () => {
        if (cleanup) { cleanup(); cleanup = null; }
        if (!ctx.alive()) return;
        if (state.round >= rounds) return ctx.finish(100 * state.stars / rounds);
        const glyph = glyphs[state.round];
        const isNumber = /\d/.test(glyph);
        const word = isNumber || !BANK[glyph.toLowerCase()] ? '' : BANK[glyph.toLowerCase()][0].word;
        const name = isNumber ? `the number ${glyph}` : (glyph === glyph.toUpperCase() ? `big ${glyph}` : `small ${glyph.toUpperCase()}`);
        ctx.stage.innerHTML = ctx.head(state.round, rounds, state.stars) +
          `<div class="qg-round">
             <div class="qg-ask">Trace <b>${_esc(name)}</b> with your finger</div>
             <div class="qg-trace"><canvas class="qg-canvas" width="600" height="600" aria-label="A large ${_esc(glyph)} to draw over"></canvas></div>
             <div class="qg-bar"><i></i></div>
             <div class="qg-foot"><button type="button" class="qg-again">🔊 Again</button><button type="button" class="qg-clear">Start over</button><button type="button" class="qg-skip">Skip</button><div class="qg-say" aria-live="polite"></div></div>
           </div>`;
        const canvas = ctx.stage.querySelector('canvas');
        const bar = ctx.stage.querySelector('.qg-bar i');
        const line = ctx.stage.querySelector('.qg-say');
        const pen = canvas.getContext('2d');
        const S = canvas.width;
        const face = 'system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

        // where the letter is, on the small board
        const board = document.createElement('canvas');
        board.width = board.height = GRID;
        const small = board.getContext('2d', { willReadFrequently: true });
        small.font = `bold ${Math.round(GRID * 0.82)}px ${face}`;
        small.textAlign = 'center'; small.textBaseline = 'middle';
        small.fillText(glyph, GRID / 2, GRID * 0.54);
        const ink = small.getImageData(0, 0, GRID, GRID).data;
        const want = new Uint8Array(GRID * GRID), near = new Uint8Array(GRID * GRID);
        let needed = 0;
        for (let i = 0; i < GRID * GRID; i++) if (ink[i * 4 + 3] > 90) { want[i] = 1; needed += 1; }
        for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {       // the letter and a finger's width around it
          let close = 0;
          for (let dy = -4; dy <= 4 && !close; dy++) for (let dx = -4; dx <= 4; dx++) {
            const yy = y + dy, xx = x + dx;
            if (yy >= 0 && yy < GRID && xx >= 0 && xx < GRID && want[yy * GRID + xx]) { close = 1; break; }
          }
          near[y * GRID + x] = close;
        }
        const painted = new Uint8Array(GRID * GRID);
        let covered = 0, spilled = 0, done = false, last = null;

        const guide = color => {
          pen.clearRect(0, 0, S, S);
          pen.font = `bold ${Math.round(S * 0.82)}px ${face}`;
          pen.textAlign = 'center'; pen.textBaseline = 'middle';
          pen.fillStyle = color || 'rgba(255,255,255,0.10)';
          pen.fillText(glyph, S / 2, S * 0.54);
          if (!color) {
            pen.setLineDash([S * 0.02, S * 0.02]); pen.lineWidth = S * 0.008; pen.strokeStyle = 'rgba(255,203,5,0.8)';
            pen.strokeText(glyph, S / 2, S * 0.54); pen.setLineDash([]);
          }
        };
        const reset = () => { painted.fill(0); covered = 0; spilled = 0; last = null; bar.style.width = '0%'; guide(); };

        const touch = (x, y) => {                      // one point of the finger's path, in board squares
          const r = 3;
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy > r * r) continue;
            const xx = Math.round(x + dx), yy = Math.round(y + dy);
            if (xx < 0 || yy < 0 || xx >= GRID || yy >= GRID) continue;
            const i = yy * GRID + xx;
            if (painted[i]) continue;
            painted[i] = 1;
            if (want[i]) covered += 1; else if (!near[i]) spilled += 1;
          }
        };
        const finish = async traced => {
          if (done) return;
          done = true;
          ctx.mark('trace', glyph, traced);
          if (traced) {
            state.stars += 1;
            guide('#4ade80');
            ctx.sound(true);
            const praise = isNumber ? `That is ${glyph}!` : `That is ${glyph.toUpperCase()}!${word ? ` ${glyph.toUpperCase()} is for ${word}.` : ''}`;
            line.textContent = praise;
            await tell(ctx, praise, 1200);
          }
          if (!ctx.alive()) return;
          state.round += 1;
          next();
        };
        const draw = event => {
          if (done) return;
          const box = canvas.getBoundingClientRect();
          const u = (event.clientX - box.left) / box.width, v = (event.clientY - box.top) / box.height;
          const from = last || [u, v];
          pen.lineCap = 'round'; pen.lineJoin = 'round'; pen.lineWidth = S * 0.085;
          pen.strokeStyle = '#30A7D7'; pen.shadowColor = '#7fd4ff'; pen.shadowBlur = S * 0.02;
          pen.beginPath(); pen.moveTo(from[0] * S, from[1] * S); pen.lineTo(u * S, v * S); pen.stroke();
          pen.shadowBlur = 0;
          const steps = Math.max(1, Math.ceil(Math.hypot(u - from[0], v - from[1]) * GRID));
          for (let s = 0; s <= steps; s++) touch((from[0] + (u - from[0]) * s / steps) * GRID, (from[1] + (v - from[1]) * s / steps) * GRID);
          last = [u, v];
          const share = covered / Math.max(1, needed);
          bar.style.width = Math.min(100, Math.round(share / enough * 100)) + '%';
          if (spilled > needed * spill) {               // scribbling everywhere is not tracing
            line.textContent = 'Stay on the letter. Try again!';
            ctx.say('Stay on the letter. Try again!');
            reset();
          } else if (share >= enough) finish(true);
        };
        const down = event => { event.preventDefault(); last = null; if (canvas.setPointerCapture) { try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not held */ } } draw(event); };
        const move = event => { if (event.buttons || event.pointerType === 'touch') { event.preventDefault(); draw(event); } };
        const up = () => { last = null; };
        canvas.addEventListener('pointerdown', down);
        canvas.addEventListener('pointermove', move);
        canvas.addEventListener('pointerup', up);
        canvas.addEventListener('pointercancel', up);
        cleanup = () => {
          canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
          canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
        };
        const ask = `Trace ${name}.`;
        ctx.stage.querySelector('.qg-clear').addEventListener('click', reset);
        ctx.stage.querySelector('.qg-skip').addEventListener('click', () => finish(false));
        ctx.stage.querySelector('.qg-again').addEventListener('click', () => ctx.say(ask, { always: true }));
        reset();
        ctx.say(ask);
      };
      next();
    },
  });

  // ==========================================================================
  // WORD LAB — [level, the question (*word* is shown strong), the answer, the wrong ones, a note]
  // ==========================================================================
  const WORDS = [
    [6, 'Which word means the same as *big*?', 'large', 'small|quick', 'Big and large are synonyms: two words with the same meaning.'],
    [6, 'Which word is the opposite of *hot*?', 'cold', 'warm|wet', ''],
    [6, 'A baby dog is called a…', 'puppy', 'kitten|calf', 'A baby cat is a kitten, and a baby cow is a calf.'],
    [6, 'Which word means the same as *happy*?', 'glad', 'sad|sleepy', ''],
    [6, 'Which word is the opposite of *up*?', 'down', 'over|top', ''],
    [6, 'Which word rhymes with *cat*?', 'hat', 'cup|dog', 'Cat, hat, bat, mat: they all end with the same sound.'],
    [6, 'Where are lots of books kept for people to borrow?', 'library', 'bakery|garage', ''],
    [6, 'Which word means the same as *quick*?', 'fast', 'slow|loud', ''],
    [6, 'Which word is the opposite of *day*?', 'night', 'sun|noon', ''],
    [6, 'A person who flies a plane is a…', 'pilot', 'sailor|driver', ''],
    [7, 'Which word means the same as *begin*?', 'start', 'finish|wait', ''],
    [7, 'Which word is the opposite of *empty*?', 'full', 'open|light', ''],
    [7, 'Which word means *very big*?', 'enormous', 'tiny|narrow', ''],
    [7, 'Glass is… You can see right through it.', 'clear', 'heavy|rough', ''],
    [7, 'Which word means the same as *shut*?', 'close', 'open|push', ''],
    [7, 'Which word is the opposite of *always*?', 'never', 'often|soon', ''],
    [7, 'A doctor for animals is a…', 'vet', 'chef|pilot', 'Vet is short for veterinarian.'],
    [7, 'Which word means the same as *scared*?', 'afraid', 'brave|proud', ''],
    [7, 'Which word is the opposite of *noisy*?', 'quiet', 'loud|busy', ''],
    [7, 'Which word means the same as *gift*?', 'present', 'party|card', ''],
    [8, 'Which word means the same as *brave*?', 'courageous', 'timid|careless|gentle', ''],
    [8, 'Which word is the opposite of *ancient*?', 'modern', 'old|huge|broken', ''],
    [8, 'An animal that is awake at night is…', 'nocturnal', 'tropical|extinct|tame', 'Owls and bats are nocturnal.'],
    [8, 'Which word means *to look at very closely*?', 'examine', 'ignore|borrow|scatter', ''],
    [8, 'Which word is the opposite of *expand*?', 'shrink', 'grow|stretch|open', ''],
    [8, 'A careful guess about what will happen is a…', 'prediction', 'conclusion|mistake|memory', 'Scientists predict first, and then they test.'],
    [8, 'Which word means the same as *fragile*?', 'delicate', 'sturdy|heavy|smooth', ''],
    [8, 'An animal that eats only plants is a…', 'herbivore', 'carnivore|predator|reptile', 'A carnivore eats meat. An omnivore eats both.'],
    [8, 'Which word means *very old*?', 'ancient', 'recent|future|young', ''],
    [8, 'Which word is the opposite of *generous*?', 'stingy', 'kind|wealthy|friendly', ''],
    [9, 'Which word means the same as *enormous*?', 'colossal', 'minute|fragile|ordinary', ''],
    [9, 'Which word is the opposite of *scarce*?', 'plentiful', 'rare|empty|costly', ''],
    [9, 'An animal that no longer exists anywhere is…', 'extinct', 'endangered|migrating|hibernating', 'Endangered animals are still alive, but few are left.'],
    [9, 'The place where an animal naturally lives is its…', 'habitat', 'orbit|climate|diet', ''],
    [9, 'Which word means *to travel a long way as the seasons change*?', 'migrate', 'hibernate|evaporate|navigate', 'Many birds migrate south for the winter.'],
    [9, 'Which word is the opposite of *transparent*?', 'opaque', 'clear|shiny|thin', 'Light cannot pass through something opaque.'],
    [9, 'Which word means the same as *rapid*?', 'swift', 'sluggish|steady|gentle', ''],
    [9, 'Water turning into vapor is called…', 'evaporation', 'condensation|precipitation|erosion', ''],
    [9, 'Which word means *able to float*?', 'buoyant', 'dense|rigid|hollow', ''],
    [9, 'Which word is the opposite of *temporary*?', 'permanent', 'brief|sudden|early', ''],
    [10, '*tele* means far. Which tool is for seeing things that are far away?', 'telescope', 'microscope|periscope|stethoscope', 'A telephone carries sound far. Television carries pictures far.'],
    [10, '*aqua* means water. Which is a tank for water animals?', 'aquarium', 'terrarium|auditorium|planetarium', ''],
    [10, '*bio* means life. What is the study of living things?', 'biology', 'geology|astronomy|geometry', ''],
    [10, '*geo* means earth. What is the study of rocks and the Earth?', 'geology', 'biology|zoology|ecology', 'Geography and geometry begin with geo too.'],
    [10, 'Which word means *to work something out from clues*?', 'infer', 'recall|observe|repeat', ''],
    [10, 'Which word is the opposite of *increase*?', 'diminish', 'multiply|expand|extend', ''],
    [10, 'Which word means the same as *essential*?', 'necessary', 'optional|ordinary|unusual', ''],
    [10, 'A living thing that lives on another and harms it is a…', 'parasite', 'predator|producer|pollinator', ''],
    [10, 'The path a planet takes around the Sun is its…', 'orbit', 'axis|eclipse|horizon', ''],
    [10, 'Which word means *to wear away slowly, as water wears away rock*?', 'erode', 'deposit|dissolve|ignite', ''],
    [11, '*micro* means small. Which tool is for seeing very small things?', 'microscope', 'telescope|microphone|thermometer', ''],
    [11, '*therm* means heat. Which tool measures temperature?', 'thermometer', 'barometer|speedometer|odometer', 'A barometer measures the pressure of the air.'],
    [11, '*photo* means light. How do plants make food from light?', 'photosynthesis', 'photography|respiration|digestion', ''],
    [11, '*hydro* means water. Power made from falling water is…', 'hydroelectric', 'solar|nuclear|geothermal', ''],
    [11, 'An explanation that can be tested by an experiment is a…', 'hypothesis', 'conclusion|observation|variable', ''],
    [11, 'Which word is the opposite of *benevolent*?', 'malevolent', 'generous|patient|obedient', 'Bene means good and mal means bad.'],
    [11, 'Which word means the same as *meticulous*?', 'careful', 'careless|hurried|curious', ''],
    [11, 'Speed in one particular direction is called…', 'velocity', 'acceleration|momentum|friction', ''],
    [11, 'Which word means *to turn from a gas into a liquid*?', 'condense', 'evaporate|freeze|melt', ''],
    [11, 'An animal with a backbone is a…', 'vertebrate', 'invertebrate|mollusk|arthropod', ''],
    [12, '*chrono* means time. A list of events in the order they happened is a…', 'chronology', 'biography|geography|anthology', ''],
    [12, '*aero* means air. The study of how air flows around things is…', 'aerodynamics', 'astronomy|acoustics|anatomy', ''],
    [12, '*astro* means star. A person who travels in space is an…', 'astronaut', 'aviator|architect|archaeologist', 'Astronaut means star sailor.'],
    [12, '*poly* means many. A flat shape with many straight sides is a…', 'polygon', 'diagonal|radius|perimeter', ''],
    [12, 'Which word means *found everywhere*?', 'ubiquitous', 'unique|obsolete|ambiguous', ''],
    [12, 'Which word is the opposite of *fleeting*?', 'enduring', 'brief|fragile|sudden', ''],
    [12, 'Which word means the same as *precise*?', 'exact', 'vague|rough|average', ''],
    [12, 'A material that does not let heat or electricity pass easily is an…', 'insulator', 'conductor|magnet|alloy', ''],
    [12, 'Which word means *to speed up*?', 'accelerate', 'decelerate|rotate|vibrate', ''],
    [12, 'The amount of space something takes up is its…', 'volume', 'mass|density|weight', ''],
    [13, '*sub* means under. A ship that travels under the water is a…', 'submarine', 'freighter|schooner|ferry', ''],
    [13, '*trans* means across. To send a signal across a distance is to…', 'transmit', 'retain|absorb|compress', ''],
    [13, '*omni* means all. An animal that eats both plants and animals is an…', 'omnivore', 'herbivore|carnivore|insectivore', ''],
    [13, '*spect* means to look. Someone who watches an event is a…', 'spectator', 'narrator|creator|senator', ''],
    [13, 'Which word means *to make a problem less severe*?', 'mitigate', 'aggravate|imitate|navigate', ''],
    [13, 'Which word means *able to recover quickly after trouble*?', 'resilient', 'reluctant|redundant|relevant', ''],
    [13, 'The force that resists a plane moving through the air is…', 'drag', 'lift|thrust|torque', ''],
    [13, 'A substance made of only one kind of atom is an…', 'element', 'compound|mixture|solution', ''],
    [13, 'Which word means *happening once every year*?', 'annual', 'biennial|perennial|centennial', ''],
    [13, 'Which word is the opposite of *reluctant*?', 'eager', 'hesitant|doubtful|weary', ''],
    [14, '*bene* means good. Something that helps you is…', 'beneficial', 'detrimental|superficial|artificial', ''],
    [14, '*mal* means bad. When a machine stops working properly, it will…', 'malfunction', 'conjunction|reduction|production', ''],
    [14, '*circum* means around. To sail all the way around the world is to…', 'circumnavigate', 'illuminate|excavate|interrogate', ''],
    [14, '*equi* means equal. A state of perfect balance is…', 'equilibrium', 'momentum|spectrum|vacuum', ''],
    [14, 'Which word means *to prove that something is wrong*?', 'refute', 'confirm|assert|imply', ''],
    [14, 'Which word means *clear and easy to understand*?', 'lucid', 'obscure|cryptic|verbose', ''],
    [14, 'Which word is the opposite of *scarcity*?', 'abundance', 'shortage|poverty|absence', ''],
    [14, 'The bending of light as it passes from air into water is…', 'refraction', 'reflection|diffusion|absorption', ''],
    [14, 'Which word means *based on what is observed, not on theory alone*?', 'empirical', 'theoretical|hypothetical|rhetorical', ''],
    [14, 'A word that means the same as another word is a…', 'synonym', 'antonym|homonym|acronym', ''],
  ];

  QuizDex.register({
    id: 'words', title: 'Word Lab', icon: '📚', subject: 'letters', min: 6, max: 14,
    blurb: 'What words mean, and the old roots they are built from.',
    async start(ctx) {
      const L = ctx.level;
      const seen = (await ctx.learned()).words || {};
      if (!ctx.alive()) return;
      const pool = byNeed(WORDS.filter(w => w[0] <= L && w[0] >= L - 1), seen, w => w[2], 8);
      chooser(ctx, {
        rounds: pool.length,
        make(round) {
          const [, prompt, answer, wrongs, note] = pool[round];
          const choices = mixed([answer].concat(wrongs.split('|')));
          return {
            once: true, quiet: L > 7, skill: 'words', item: answer,
            ask: `${prompt.replace(/\*/g, '')} ${choices.join('. Or, ')}.`,
            html: `<div class="qg-ask big">${_esc(prompt).replace(/\*([^*]+)\*/g, '<b>$1</b>')}</div>
                   <div class="qg-answers">${choices.map(c => `<button type="button" class="qg-answer" data-choice data-name="${_esc(c)}">${_esc(c)}</button>`).join('')}</div>`,
            isRight: el => el.dataset.name === answer,
            praise: `Yes! ${cap(answer)}. ${note}`.trim(),
            miss: `It is ${answer}. ${note}`.trim(),
          };
        },
      });
    },
  });

  // ==========================================================================
  // COUNT IT
  // ==========================================================================
  const THINGS = [['plane', 'planes', '✈️'], ['boat', 'boats', '⛵'], ['train', 'trains', '🚂'], ['star', 'stars', '⭐'],
                  ['fish', 'fish', '🐟'], ['balloon', 'balloons', '🎈'], ['rocket', 'rockets', '🚀'], ['duck', 'ducks', '🦆']];
  QuizDex.register({
    id: 'count', title: 'Count It', icon: '🔢', subject: 'numbers', min: 3, max: 7,
    blurb: 'Tap each one to count it out loud. How many are there?',
    start(ctx) {
      const L = ctx.level, rounds = 6;
      const state = { round: 0, stars: 0 };
      const little = L <= 5;
      const field = (n, pic, cls) => Array.from({ length: n }, () => `<button type="button" class="qg-thing ${cls || ''}" data-thing>${pic}<i></i></button>`).join('');

      function next() {
        if (!ctx.alive()) return;
        if (state.round >= rounds) return ctx.finish(100 * state.stars / rounds);
        const [one, many, pic] = pick(THINGS);
        let total, html, ask, skill, item, praise;
        if (L <= 5) {
          total = L <= 3 ? between(1, 5) : (L === 4 ? between(1, 10) : between(6, 20));
          html = `<div class="qg-field">${field(total, pic)}</div>`;
          ask = `How many ${many}? Tap each one to count.`;
          skill = 'count'; item = String(total);
          praise = `Yes! ${total} ${total === 1 ? one : many}.`;
        } else if (L === 6) {
          const a = between(2, 9), b = between(1, 9), second = pick(THINGS.filter(t => t[2] !== pic));
          total = a + b;
          html = `<div class="qg-field two"><div>${field(a, pic)}</div><span class="qg-sign">+</span><div>${field(b, second[2])}</div></div>`;
          ask = `${a} ${a === 1 ? one : many} and ${b} ${b === 1 ? second[0] : second[1]}. How many altogether?`;
          skill = 'add'; item = `${a}+${b}`;
          praise = `Yes! ${a} and ${b} make ${total}.`;
        } else {
          const a = between(6, 15), b = between(1, a - 1);
          total = a - b;
          html = `<div class="qg-field">${field(a - b, pic)}${field(b, pic, 'gone')}</div>`;
          ask = `There were ${a} ${many}. ${b} went away. How many are left?`;
          skill = 'sub'; item = `${a}-${b}`;
          praise = `Yes! ${a} take away ${b} leaves ${total}.`;
        }
        const wrongs = new Set();
        for (const off of mixed([-2, -1, 1, 2, 3])) { if (wrongs.size < 2 && total + off > 0) wrongs.add(total + off); }
        const choices = mixed([total].concat(Array.from(wrongs)));
        let tries = 0, counted = 0, done = false;
        ctx.stage.innerHTML = ctx.head(state.round, rounds, state.stars) +
          `<div class="qg-round">
             <div class="qg-ask">${_esc(ask)}</div>${html}
             <div class="qg-numbers">${choices.map(n => `<button type="button" class="qg-number" data-number="${n}">${n}</button>`).join('')}</div>
             <div class="qg-foot"><button type="button" class="qg-again">🔊 Again</button><div class="qg-say" aria-live="polite"></div></div>
           </div>`;
        const line = ctx.stage.querySelector('.qg-say');
        const things = Array.from(ctx.stage.querySelectorAll('[data-thing]:not(.gone)'));
        const numbers = Array.from(ctx.stage.querySelectorAll('[data-number]'));
        ctx.stage.querySelector('.qg-again').addEventListener('click', () => ctx.say(ask, { always: true }));
        // counting out loud: each one tapped gets the next number
        things.forEach(el => el.addEventListener('click', () => {
          if (el.classList.contains('counted') || done) return;
          counted += 1;
          el.classList.add('counted');
          el.querySelector('i').textContent = counted;
          line.textContent = String(counted);
          ctx.pop();
          ctx.say(String(counted), { rate: 1 });
          if (counted === things.length) ctx.stage.querySelector('.qg-numbers').classList.add('ready');
        }));
        numbers.forEach(el => el.addEventListener('click', async () => {
          if (done || el.disabled) return;
          if (Number(el.dataset.number) === total) {
            done = true;
            if (tries === 0) state.stars += 1;
            ctx.mark(skill, item, tries === 0);
            numbers.forEach(other => { other.disabled = true; if (other !== el) other.classList.add('dim'); });
            el.classList.add('right');
            ctx.sound(true);
            line.textContent = praise;
            state.round += 1;
            await tell(ctx, praise, 1400);
            if (ctx.alive()) next();
          } else {
            tries += 1;
            el.classList.add('wrong');
            ctx.sound(false);
            const words = little ? `Not ${el.dataset.number}. Tap each one and count.` : `Not ${el.dataset.number}. Try again.`;
            line.textContent = words;
            if (!little) el.disabled = true;
            await tell(ctx, words, 900);
            el.classList.remove('wrong');
          }
        }));
        ctx.say(ask);
      }
      next();
    },
  });

  // ==========================================================================
  // WHAT COMES NEXT — patterns of things for small players, number rules for bigger ones
  // ==========================================================================
  const SETS = [
    [['red', '🔴'], ['blue', '🔵'], ['yellow', '🟡'], ['green', '🟢']],
    [['plane', '✈️'], ['boat', '⛵'], ['train', '🚂'], ['rocket', '🚀']],
    [['star', '⭐'], ['moon', '🌙'], ['sun', '☀️'], ['cloud', '☁️']],
    [['cat', '🐱'], ['dog', '🐶'], ['fish', '🐟'], ['duck', '🦆']],
  ];
  const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29];
  const six = fn => Array.from({ length: 6 }, (_, i) => fn(i));
  const arith = (start, d) => ({ all: six(i => start + i * d), rule: d > 0 ? `add ${d} each time` : `take ${-d} away each time` });
  const geo = (start, r) => ({ all: six(i => start * Math.pow(r, i)), rule: `times ${r} each time` });
  const poly = (fn, from, rule) => ({ all: six(i => fn(from + i)), rule });
  function recur(start, fn, rule) { const all = [start]; while (all.length < 6) all.push(fn(all[all.length - 1])); return { all, rule }; }
  function grow(start, first) {                                 // add 1, then 2, then 3…
    const all = [start];
    while (all.length < 6) all.push(all[all.length - 1] + first + all.length - 1);
    return { all, rule: `add ${first}, then ${first + 1}, then ${first + 2}: one more each time` };
  }
  function fib(a, b) { const all = [a, b]; while (all.length < 6) all.push(all[all.length - 1] + all[all.length - 2]); return { all, rule: 'add the two numbers before it' }; }
  function turns(start) {                                       // times 2, take 1, times 2, take 1…
    const all = [start];
    while (all.length < 6) all.push(all.length % 2 ? all[all.length - 1] * 2 : all[all.length - 1] - 1);
    return { all, rule: 'times 2, then take 1, turn and turn about' };
  }
  function weave() {                                            // two patterns taking turns
    const a = between(1, 5), d = pick([1, 2]), b = between(1, 5) * 10;
    return { all: [a, b, a + d, b + 10, a + 2 * d, b + 20], rule: `two patterns take turns: one adds ${d}, the other adds 10` };
  }
  function primes() { const from = between(0, 3); return { all: PRIMES.slice(from, from + 6), rule: 'prime numbers: only 1 and the number itself divide them' }; }
  function halves() { const start = pick([3, 5, 7]) * 32; return { all: six(i => start / Math.pow(2, i)), rule: 'halve it each time' }; }
  function doubling(start) {                                    // add 1, then 2, then 4, then 8…
    const all = [start];
    while (all.length < 6) all.push(all[all.length - 1] + Math.pow(2, all.length - 1));
    return { all, rule: 'the amount added doubles each time' };
  }
  const RULES = {
    6: [() => arith(between(1, 15), 1), () => arith(between(0, 6) * 2, 2), () => arith(between(0, 4) * 5, 5), () => arith(between(0, 3) * 10, 10), () => arith(between(9, 20), -1)],
    7: [() => arith(between(0, 4) * 3, 3), () => arith(between(0, 3) * 4, 4), () => arith(between(1, 9), pick([3, 4, 6])), () => arith(between(30, 60), -pick([2, 5])), () => arith(between(60, 99), -10)],
    8: [() => arith(between(1, 20), pick([7, 8, 9, 11, 12])), () => arith(between(0, 4) * 25, 25), () => geo(between(1, 5), 2), () => arith(between(60, 99), -pick([6, 7, 8]))],
    9: [() => grow(between(1, 6), 1), () => geo(between(1, 3), 3), () => arith(between(70, 99), -pick([7, 9, 11])), () => grow(between(2, 9), 2)],
    10: [() => poly(n => n * n, between(1, 4), 'square numbers: 1 × 1, 2 × 2, 3 × 3…'), () => poly(n => n * (n + 1) / 2, between(1, 3), 'triangle numbers: add 2, then 3, then 4…'),
         () => recur(between(1, 3), a => 2 * a + 1, 'double it and add 1'), () => geo(between(2, 4), pick([4, 5]))],
    11: [() => fib(between(1, 3), between(2, 5)), () => turns(between(2, 5)), () => poly(n => n * n + 1, between(1, 3), 'one more than each square number'),
         () => recur(between(1, 4), a => 3 * a - 1, 'times 3, then take 1')],
    12: [primes, () => poly(n => n * n * n, between(1, 2), 'cube numbers: 1 × 1 × 1, 2 × 2 × 2, 3 × 3 × 3…'), () => arith(between(5, 14), -pick([3, 4, 6])),
         () => poly(n => Math.pow(2, n) - 1, between(1, 3), 'one less than each power of 2')],
    13: [weave, halves, () => recur(pick([1, 2, 3]), a => -2 * a, 'times −2 each time'),
         () => poly(n => n * (n + 1), between(1, 3), 'each number times the next one: 1 × 2, 2 × 3, 3 × 4…')],
    14: [() => poly(n => n * n + n + 1, between(1, 3), 'n × n + n + 1: the steps grow by 2 each time'), () => ({ all: [1, 2, 6, 24, 120, 720], rule: 'times 2, then times 3, then times 4…' }),
         () => doubling(between(1, 5)),
         () => poly(n => 2 * n * n - 1, between(1, 3), 'twice each square number, take 1')],
  };

  /** One pattern for a level: { cells, said, answer, choices: [{ name, show }], rule, things }. */
  function pattern(L) {
    if (L <= 5) {
      const unit = L <= 3 ? 'AB' : (L === 4 ? pick(['AB', 'AAB', 'ABB']) : pick(['ABC', 'AABB', 'ABBC', 'ABCB']));
      const kinds = Array.from(new Set(unit.split('')));
      const things = mixed(pick(SETS)).slice(0, kinds.length + 1);   // one more than the pattern uses
      const of = ch => things[kinds.indexOf(ch)];
      const shown = unit.length * 2 + between(L <= 3 ? 1 : 0, unit.length - 1);     // two whole turns and a bit
      const seq = Array.from({ length: shown }, (_, i) => of(unit[i % unit.length]));
      const answer = of(unit[shown % unit.length]);
      const offered = L <= 3 ? kinds.map(of) : things;
      return {
        things: true, cells: seq.map(t => t[1]), said: seq.map(t => t[0]).join(', '), answer: answer[0],
        choices: mixed(offered).map(t => ({ name: t[0], show: t[1] })),
        rule: `${unit.split('').map(ch => of(ch)[0]).join(', ')}, again and again`,
      };
    }
    const made = pick(RULES[Math.min(14, L)])();
    const all = made.all, answer = all[5], d = all[5] - all[4];
    const negative = all.some(n => n < 0);
    const wrong = new Set();
    for (const guess of mixed([answer + 1, answer - 1, answer + 2, answer - 2, answer + d, answer - d, answer + 10, answer - 10, all[4] + (all[4] - all[3])])) {
      if (wrong.size < 3 && guess !== answer && Number.isInteger(guess) && (guess >= 0 || negative)) wrong.add(guess);
    }
    for (let pad = 3; wrong.size < 3; pad++) if (answer + pad !== answer) wrong.add(answer + pad);
    return {
      things: false, cells: all.slice(0, 5).map(minus), said: all.slice(0, 5).join(', '), answer: String(answer),
      choices: mixed([answer].concat(Array.from(wrong))).map(n => ({ name: String(n), show: minus(n) })),
      rule: made.rule,
    };
  }

  QuizDex.register({
    id: 'next', title: 'What Comes Next?', icon: '🧩', subject: 'numbers', min: 3, max: 14,
    blurb: 'Spot the pattern. Colours and trains first, number rules later.',
    start(ctx) {
      const L = ctx.level;
      chooser(ctx, {
        rounds: L <= 5 ? 6 : 8,
        make() {
          const p = pattern(L);
          return {
            once: L > 5, names: p.things, quiet: L > 7,
            ask: `${p.said}. What comes next?`,
            html: `<div class="qg-ask">What comes next?</div>
                   <div class="qg-row ${p.things ? 'things' : 'numbers'} ${p.cells.length > 7 ? 'many' : ''}">${p.cells.map(c => `<span class="qg-cell">${c}</span>`).join('')}<span class="qg-cell ask">?</span></div>
                   <div class="${p.things ? 'qg-pics n' + p.choices.length : 'qg-numbers four'}">${p.choices.map(c => p.things
                     ? `<button type="button" class="qg-pic" data-choice data-name="${_esc(c.name)}"><span class="qg-pic-emoji" aria-hidden="true">${c.show}</span></button>`
                     : `<button type="button" class="qg-number" data-choice data-name="${_esc(c.name)}">${c.show}</button>`).join('')}</div>`,
            isRight: el => el.dataset.name === p.answer,
            onWrong: el => `Not ${el.dataset.name}. Look again: ${p.said}.`,
            praise: p.things ? `Yes! ${cap(p.answer)} comes next.` : `Yes! The rule: ${p.rule}.`,
            miss: `It is ${minus(p.answer)}. The rule: ${p.rule}.`,
            after() {
              const cell = ctx.stage.querySelector('.qg-cell.ask');
              const right = p.choices.find(c => c.name === p.answer);
              if (cell && right) { cell.textContent = right.show; cell.classList.add('found'); }
            },
          };
        },
      });
    },
  });

  // ==========================================================================
  // NUMBER FLIGHT
  // ==========================================================================
  /** One sum for a level: { text, answer, skill?, item?, dots?, signed? }. */
  function sum(L) {
    const add = (lo, hi) => { const a = between(lo, hi), b = between(lo, hi); return { text: `${a} + ${b}`, answer: a + b, skill: 'add', item: `${a}+${b}` }; };
    const sub = hi => { const a = between(2, hi), b = between(1, a); return { text: `${a} − ${b}`, answer: a - b, skill: 'sub', item: `${a}-${b}` }; };
    const mul = (tables, hi) => { const a = pick(tables), b = between(1, hi); return { text: `${a} × ${b}`, answer: a * b, skill: 'mul', item: `${Math.min(a, b)}x${Math.max(a, b)}` }; };
    const div = (tables, hi) => { const a = pick(tables), b = between(1, hi); return { text: `${a * b} ÷ ${a}`, answer: b, skill: 'div', item: `${a * b}/${a}` }; };
    const all = [2, 3, 4, 5, 6, 7, 8, 9, 10];
    if (L <= 5) { const a = between(1, 5), b = between(1, 5); return { text: `${a} + ${b}`, answer: a + b, skill: 'add', item: `${a}+${b}`, dots: [a, b] }; }
    if (L === 6) return pick([() => add(1, 10), () => sub(20), () => add(2, 10)])();
    if (L === 7) return pick([
      () => { const a = between(11, 60), b = between(5, 39); return { text: `${a} + ${b}`, answer: a + b }; },
      () => { const a = between(30, 99), b = between(5, 29); return { text: `${a} − ${b}`, answer: a - b }; },
      () => mul([2, 5, 10], 10), () => mul([2, 5, 10], 10),
    ])();
    if (L === 8) return pick([() => mul(all, 10), () => mul(all, 10), () => div(all, 10)])();
    if (L === 9) return pick([
      () => { const a = between(120, 899), b = between(45, 399); return { text: `${a} + ${b}`, answer: a + b }; },
      () => { const a = between(300, 999), b = between(45, 299); return { text: `${a} − ${b}`, answer: a - b }; },
      () => { const a = between(12, 49), b = between(3, 9); return { text: `${a} × ${b}`, answer: a * b }; },
      () => div([3, 4, 6, 7, 8, 9, 11, 12], 12),
    ])();
    if (L === 10) return pick([
      () => { const a = between(11, 19), b = between(11, 19); return { text: `${a} × ${b}`, answer: a * b }; },
      () => { const d = pick([2, 3, 4, 5]), n = between(1, d - 1), whole = d * between(4, 15); return { text: `${n}/${d} of ${whole}`, answer: whole / d * n }; },
      () => { const a = between(6, 12), b = between(11, 25); return { text: `${a * b} ÷ ${a}`, answer: b }; },
      () => { const a = between(1000, 4999), b = between(250, 999); return { text: `${a} − ${b}`, answer: a - b }; },
    ])();
    if (L === 11) return pick([
      () => { const p = pick([10, 20, 25, 50, 75]), whole = pick([40, 60, 80, 120, 200, 360]); return { text: `${p}% of ${whole}`, answer: whole * p / 100 }; },
      () => { const a = between(2, 9), b = between(2, 9), c = between(2, 9); return { text: `${a} + ${b} × ${c}`, answer: a + b * c }; },
      () => { const a = between(2, 9), b = between(2, 9), c = between(2, 9); return { text: `(${a} + ${b}) × ${c}`, answer: (a + b) * c }; },
      () => { const a = between(12, 25), b = between(12, 25); return { text: `${a} × ${b}`, answer: a * b }; },
    ])();
    if (L === 12) return pick([
      () => { const a = between(2, 15), b = between(a + 1, 25); return { text: `${a} − ${b}`, answer: a - b, signed: true }; },
      () => { const a = between(4, 15); return { text: `${a}²`, answer: a * a }; },
      () => { const a = between(4, 15); return { text: `√${a * a}`, answer: a }; },
      () => { const x = between(2, 20), b = between(3, 30); return { text: `x + ${b} = ${x + b}.  x = ?`, answer: x }; },
      () => { const a = between(2, 9), b = between(2, 12); return { text: `−${a} × ${b}`, answer: -a * b, signed: true }; },
    ])();
    if (L === 13) return pick([
      () => { const x = between(2, 12), a = between(2, 9), b = between(1, 20); return { text: `${a}x + ${b} = ${a * x + b}.  x = ?`, answer: x }; },
      () => { const a = pick([2, 3, 5]), n = between(3, a === 2 ? 10 : 5); return { text: `${a}^${n}`, answer: Math.pow(a, n) }; },
      () => { const x = between(3, 15), a = between(2, 6); return { text: `x² = ${x * x}, x above 0.  ${a}x = ?`, answer: a * x }; },
      () => { const from = pick([40, 80, 120, 200]), p = pick([10, 20, 25, 50]); return { text: `${from} raised by ${p}%`, answer: from * (100 + p) / 100 }; },
      () => { const a = between(3, 12), b = between(3, 12), c = between(2, 9); return { text: `${a} × ${b} − ${c}²`, answer: a * b - c * c, signed: true }; },
    ])();
    return pick([
      () => { const x = between(2, 12), a = between(2, 9), b = between(1, 20); return { text: `${a}x − ${b} = ${a * x - b}.  x = ?`, answer: x, signed: true }; },
      () => { const x = between(1, 9), a = between(2, 6), b = between(1, 9); return { text: `${a}(x + ${b}) = ${a * (x + b)}.  x = ?`, answer: x }; },
      () => { const n = between(2, 6), m = between(2, 6); return { text: `2^${n} × 2^${m} = 2^?`, answer: n + m }; },
      () => { const p = pick([10, 20, 25, 50]), whole = pick([40, 60, 80, 120, 200]); return { text: `${p}% of what number is ${whole * p / 100}?`, answer: whole }; },
      () => { const [a, b, c] = pick([[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17], [9, 12, 15]]); return { text: `√(${a}² + ${b}²)`, answer: c }; },
    ])();
  }

  /** Three wrong answers a player could really arrive at: one off, ten off, double, half. */
  function decoys(q) {
    const out = new Set(), a = q.answer;
    for (const t of mixed([a + 1, a - 1, a + 2, a - 2, a + 10, a - 10, a * 2, Math.round(a / 2), a + 5, a - 5, -a])) {
      if (out.size >= 3) break;
      if (t !== a && Number.isInteger(t) && (t >= 0 || a < 0 || q.signed)) out.add(t);
    }
    for (let pad = 3; out.size < 3; pad++) if (!out.has(a + pad)) out.add(a + pad);
    return Array.from(out);
  }

  QuizDex.register({
    id: 'math', title: 'Number Flight', icon: '🛫', subject: 'numbers', min: 5, max: 14,
    blurb: 'Every right answer climbs higher. From 2 + 3 all the way to algebra.',
    start(ctx) {
      const L = ctx.level, rounds = 10;
      const state = { round: 0, stars: 0, streak: 0 };
      function next() {
        if (!ctx.alive()) return;
        if (state.round >= rounds) return ctx.finish(100 * state.stars / rounds);
        let q = sum(L);
        for (let guard = 0; !Number.isInteger(q.answer) && guard < 20; guard++) q = sum(L);
        const choices = mixed([q.answer].concat(decoys(q)));
        const dots = q.dots ? `<div class="qg-dots">${q.dots.map(n => `<span>${'●'.repeat(n)}</span>`).join('<b>+</b>')}</div>` : '';
        ctx.stage.innerHTML = ctx.head(state.round, rounds, state.stars) +
          `<div class="qg-round">
             <div class="qg-sky"><div class="qg-climb" style="--up:${state.stars / rounds}"><span>🛩️</span></div>
               <div class="qg-sum">${_esc(q.text)}${/[=?]/.test(q.text) ? '' : ' = ?'}</div>${dots}</div>
             <div class="qg-numbers four">${choices.map(n => `<button type="button" class="qg-number" data-number="${n}">${minus(n)}</button>`).join('')}</div>
             <div class="qg-foot"><div class="qg-say" aria-live="polite">${state.streak >= 3 ? state.streak + ' in a row!' : ''}</div></div>
           </div>`;
        if (L <= 6) ctx.say(q.text.replace('−', 'take away').replace('+', 'plus') + '. How many?');
        const numbers = Array.from(ctx.stage.querySelectorAll('[data-number]'));
        let done = false;
        numbers.forEach(el => el.addEventListener('click', async () => {
          if (done) return;
          done = true;
          const right = Number(el.dataset.number) === q.answer;
          if (q.skill) ctx.mark(q.skill, q.item, right);
          numbers.forEach(other => { other.disabled = true; if (Number(other.dataset.number) === q.answer) other.classList.add('right'); });
          const line = ctx.stage.querySelector('.qg-say');
          if (right) { state.stars += 1; state.streak += 1; line.textContent = pick(['Yes!', 'Right!', 'Climbing!', 'Spot on!']); }
          else { state.streak = 0; el.classList.add('wrong'); line.textContent = `It is ${minus(q.answer)}.`; }
          ctx.sound(right);
          const plane = ctx.stage.querySelector('.qg-climb');
          if (plane) plane.style.setProperty('--up', state.stars / rounds);
          state.round += 1;
          await wait(right ? 700 : 1700);
          next();
        }));
      }
      next();
    },
  });

  // ==========================================================================
  // SCIENCE LAB — [level, question, the right answer, a wrong one, another, why]. An answer
  // that begins with a picture is drawn as a picture card, for players who cannot read yet.
  // ==========================================================================
  const SCIENCE = [
    [4, 'Which one lives in the water?', '🐟 fish', '🐱 cat', '🐦 bird', 'Fish breathe under water with their gills.'],
    [4, 'Which one is hot?', '☀️ the sun', '🧊 ice', '🌙 the moon', 'The sun is a giant ball of glowing hot gas.'],
    [4, 'Which one can fly?', '🐦 bird', '🐶 dog', '🐟 fish', 'Birds push the air down with their wings.'],
    [4, 'What do plants need to grow?', '💧 water', '🧦 socks', '🍕 pizza', 'Plants need water, air and sunlight.'],
    [4, 'What falls from the clouds?', '🌧️ rain', '🍎 apples', '🧱 bricks', 'Clouds are full of tiny drops of water. When they get heavy, they fall as rain.'],
    [4, 'Which one is the biggest?', '🐘 elephant', '🐭 mouse', '🐱 cat', 'Elephants are the biggest animals that live on land.'],
    [4, 'Which one is a fruit?', '🍎 apple', '🥕 carrot', '🍞 bread', 'Fruits grow from flowers and have seeds inside.'],
    [4, 'Which one has feathers?', '🦆 duck', '🐸 frog', '🐟 fish', 'Every bird has feathers, and only birds do.'],
    [4, 'What do we use to see?', '👀 eyes', '👂 ears', '👃 nose', 'Eyes see, ears hear, and the nose smells.'],
    [4, 'Which one is alive?', '🌳 tree', '🪨 rock', '🚗 car', 'A tree grows, drinks water and makes seeds. It is alive.'],
    [5, 'Which one is cold?', '🧊 ice', '🔥 fire', '☕ hot cocoa', 'Ice is water that got so cold it turned hard.'],
    [5, 'Which one do we see best at night?', '🌙 the moon', '🌈 a rainbow', '☁️ a cloud', 'The night sky is dark, so the moon shines out.'],
    [5, 'What do we breathe?', '💨 air', '💧 water', '🪨 rocks', 'Air is all around us, even though we cannot see it.'],
    [5, 'Which one has wheels?', '🚗 car', '⛵ boat', '🐟 fish', 'Wheels roll, so a car can move along the road.'],
    [5, 'Which one grows from a seed?', '🌻 flower', '🪨 rock', '🚗 car', 'A seed has a tiny plant inside, waiting for water.'],
    [5, 'Which one melts in the sun?', '🍦 ice cream', '🪨 rock', '🔑 key', 'Heat turns frozen things soft and runny. That is melting.'],
    [5, 'Which one hatches from an egg?', '🐥 chick', '🐶 puppy', '🐱 kitten', 'Birds lay eggs. Puppies and kittens are born alive.'],
    [5, 'Which one makes honey?', '🐝 bee', '🦋 butterfly', '🐜 ant', 'Bees make honey from the sweet nectar of flowers.'],
    [5, 'What does a caterpillar turn into?', '🦋 butterfly', '🐝 bee', '🐞 ladybug', 'A caterpillar wraps itself up and comes out as a butterfly.'],
    [5, 'Which one sticks to a magnet?', '📎 paper clip', '🪵 wood', '🧦 sock', 'Magnets pull on iron and steel. A paper clip is made of steel.'],
    [6, 'What pulls things down to the ground?', 'Gravity', 'Wind', 'Magnets', 'Gravity is the pull of the Earth. It is why a ball you throw comes back down.'],
    [6, 'Which planet do we live on?', 'Earth', 'Mars', 'Jupiter', 'Earth is the third planet from the Sun, and the only one we know has life.'],
    [6, 'How many legs does an insect have?', 'Six', 'Eight', 'Four', 'All insects have six legs. Spiders have eight, so a spider is not an insect.'],
    [6, 'Water turns into ice when it gets very…', 'cold', 'hot', 'windy', 'Water freezes at 32 degrees Fahrenheit, which is 0 Celsius.'],
    [6, 'What is the closest star to Earth?', 'The Sun', 'The North Star', 'The Moon', 'The Sun is a star. The Moon is not a star at all: it is a ball of rock.'],
    [6, 'Which of these is a solid?', 'A rock', 'Milk', 'Steam', 'A solid keeps its own shape. Milk is a liquid and steam is a gas.'],
    [6, 'What do bees collect from flowers?', 'Nectar', 'Leaves', 'Seeds', 'Bees turn nectar into honey, and carry pollen from flower to flower.'],
    [6, 'Where does rain come from?', 'Clouds', 'The ground', 'The Moon', 'Water rises into the air, makes clouds, and falls again as rain.'],
    [6, 'Which part of a plant is under the ground?', 'The roots', 'The leaves', 'The flowers', 'Roots hold the plant in place and drink water from the soil.'],
    [6, 'Which of these animals is a reptile?', 'A turtle', 'A frog', 'A rabbit', 'Reptiles have scales, and most lay their eggs on land. A frog is an amphibian.'],
    [6, 'A scientist who studies stars and planets is…', 'an astronomer', 'a dentist', 'a farmer', 'Astronomers use telescopes to look deep into space.'],
    [6, 'What is frozen water called?', 'Ice', 'Steam', 'Fog', 'Ice is solid water. Steam is water as a gas.'],
    [7, 'What makes a rainbow?', 'Sunlight shining through raindrops', 'Paint in the clouds', 'The Moon', 'Raindrops bend sunlight and split it into its colors.'],
    [7, 'What do wings do for a plane?', 'Lift it up', 'Make it louder', 'Slow it down', 'Air rushing over the wings pushes the plane up. That push is called lift.'],
    [7, 'Which of these animals is a mammal?', 'A dolphin', 'A shark', 'A goldfish', 'Dolphins breathe air and feed milk to their babies, as all mammals do.'],
    [7, 'What does a thermometer measure?', 'Temperature', 'Wind', 'Rain', 'A thermometer tells how hot or cold something is.'],
    [7, 'Why do boats float?', 'They push away enough water to hold them up', 'They are lighter than air', 'Fish hold them up', 'A boat sinks in just until the water it pushes aside weighs as much as the boat.'],
    [7, 'Moonlight is really…', 'sunlight bouncing off the Moon', 'fire on the Moon', 'electricity', 'The Moon makes no light of its own. It shines because the Sun lights it up.'],
    [7, 'How many planets are in our solar system?', 'Eight', 'Nine', 'Seven', 'Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus and Neptune.'],
    [7, 'Which planet is called the red planet?', 'Mars', 'Venus', 'Saturn', 'Rusty iron in its dust makes Mars look red.'],
    [7, 'Which part of your body pumps blood?', 'The heart', 'The lungs', 'The stomach', 'Your heart beats about 100,000 times every day.'],
    [7, 'Which gas do we need to breathe in to stay alive?', 'Oxygen', 'Helium', 'Steam', 'Our lungs take oxygen from the air and pass it into our blood.'],
    [7, 'Animals that eat only plants are called…', 'herbivores', 'carnivores', 'omnivores', 'Cows, rabbits and elephants are herbivores.'],
    [7, 'What is the hardest natural material?', 'Diamond', 'Gold', 'Iron', 'A diamond can only be scratched by another diamond.'],
    [8, 'How long does Earth take to go once around the Sun?', 'One year', 'One day', 'One month', 'One trip around the Sun is one year: about 365 days.'],
    [8, 'What causes day and night?', 'The Earth spinning', 'The Earth going around the Sun', 'The Moon blocking the Sun', 'The Earth spins once every 24 hours. The side facing the Sun has day.'],
    [8, 'What are clouds made of?', 'Tiny drops of water or ice', 'Smoke', 'Cotton', 'A cloud is billions of tiny water drops or ice crystals, light enough to float.'],
    [8, 'Which planet is the biggest?', 'Jupiter', 'Saturn', 'Earth', 'Jupiter is so big that more than a thousand Earths would fit inside it.'],
    [8, 'Lightning is a giant spark of…', 'electricity', 'fire', 'sunlight', 'Lightning is electricity jumping between a cloud and the ground, or between clouds.'],
    [8, 'A ramp is which simple machine?', 'An inclined plane', 'A lever', 'A pulley', 'A ramp lets you lift something with less push by moving it farther.'],
    [8, 'Which part of a plant makes food from sunlight?', 'The leaves', 'The roots', 'The flowers', 'Leaves use sunlight, water and air to make sugar. It is called photosynthesis.'],
    [8, 'How many bones does a grown-up have?', '206', '106', '306', 'Babies are born with about 300. Some join together as they grow.'],
    [8, 'Which planet has the biggest rings?', 'Saturn', 'Mars', 'Mercury', "Saturn's rings are made of ice and rock."],
    [8, 'What is the middle of the Earth called?', 'The core', 'The crust', 'The mantle', 'We live on the crust. Under it is the mantle, and the hot core is in the middle.'],
    [8, 'A caterpillar changing into a butterfly is called…', 'metamorphosis', 'migration', 'hibernation', 'Frogs do it too: a tadpole becomes a frog.'],
    [8, 'Which of these makes its own light?', 'The Sun', 'The Moon', 'A mirror', 'The Moon and a mirror only bounce light that comes from somewhere else.'],
    [9, 'What gas do plants take in from the air?', 'Carbon dioxide', 'Oxygen', 'Helium', 'Plants take in carbon dioxide and give off the oxygen we breathe.'],
    [9, 'Sound travels fastest through…', 'steel', 'air', 'water', 'Sound moves faster through solids, where the particles are packed close together.'],
    [9, 'What force slows a sliding sled?', 'Friction', 'Gravity', 'Magnetism', 'Friction is the rubbing between two surfaces. It turns motion into heat.'],
    [9, "A plane's speed is measured in knots. One knot is…", 'one nautical mile per hour', 'one mile per minute', 'ten feet per second', 'A nautical mile is a little longer than a road mile, so 100 knots is about 115 miles per hour.'],
    [9, 'At sea level, water boils at…', '212 °F (100 °C)', '100 °F', '32 °F', 'High on a mountain the air presses less, and water boils at a lower temperature.'],
    [9, 'The Moon causes which of these on Earth?', 'Ocean tides', 'Earthquakes', 'The seasons', "The Moon's gravity pulls the oceans into a bulge, and the Earth turns underneath it."],
    [9, 'What is the largest organ of the human body?', 'The skin', 'The liver', 'The brain', 'Your skin keeps germs out and water in.'],
    [9, 'Melted rock that reaches the surface is called…', 'lava', 'magma', 'ash', 'While it is still under the ground it is called magma.'],
    [9, 'Which blood cells fight germs?', 'White blood cells', 'Red blood cells', 'Platelets', 'Red cells carry oxygen, and platelets help a cut stop bleeding.'],
    [9, 'Which planet is closest to the Sun?', 'Mercury', 'Venus', 'Mars', 'Mercury goes around the Sun in only 88 days.'],
    [9, 'In a computer program, what is a bug?', 'A mistake in the program', 'A very fast computer', 'A kind of battery', 'Finding and fixing the mistakes is called debugging.'],
    [10, 'Why do we have seasons?', "The Earth's axis is tilted", 'The Earth gets closer to the Sun in summer', 'The Sun gets hotter in summer', 'The tilt means each half of the Earth leans toward the Sun for part of the year.'],
    [10, 'What is the chemical formula of water?', 'H₂O', 'CO₂', 'O₂', 'A water molecule is two hydrogen atoms joined to one oxygen atom.'],
    [10, 'What four forces act on a plane in flight?', 'Lift, weight, thrust and drag', 'Push, pull, spin and slide', 'Heat, light, sound and gravity', 'Lift fights weight and thrust fights drag. In level flight at a steady speed they balance.'],
    [10, 'What is the most common gas in the air?', 'Nitrogen', 'Oxygen', 'Carbon dioxide', 'Air is about 78 percent nitrogen and 21 percent oxygen.'],
    [10, 'What kind of energy does a moving object have?', 'Kinetic energy', 'Potential energy', 'Chemical energy', 'Kinetic energy grows with mass, and with the square of speed.'],
    [10, 'Radar finds planes by bouncing what off them?', 'Radio waves', 'Sound waves', 'Laser light', 'Radar sends out radio waves and times how long the echo takes to come back.'],
    [10, 'Which simple machine is a seesaw?', 'A lever', 'A pulley', 'A wedge', 'A lever turns on a fixed point called the fulcrum.'],
    [10, 'What is the smallest piece of an element?', 'An atom', 'A cell', 'A grain', 'Everything you can touch is made of atoms.'],
    [10, 'How many bits are in a byte?', 'Eight', 'Two', 'Ten', 'A bit is a single 0 or 1. Eight of them make a byte.'],
    [10, 'What does GPS stand for?', 'Global Positioning System', 'General Pilot Signal', 'Ground Plane Sensor', 'A receiver works out where it is from the signals of satellites.'],
    [10, 'Which is the hottest planet?', 'Venus', 'Mercury', 'Mars', 'Its thick air traps heat, so Venus is hotter than Mercury, which is closer to the Sun.'],
    [11, 'Which law says every action has an equal and opposite reaction?', "Newton's third law", "Newton's first law", "Newton's second law", 'A jet engine pushes gas backward, and the gas pushes the plane forward.'],
    [11, 'About how fast does sound travel in air?', '767 miles per hour', '186,000 miles per second', '60 miles per hour', 'That is about 343 meters every second on a mild day. It is slower in cold air.'],
    [11, 'About how fast does light travel?', '186,000 miles per second', '767 miles per hour', '1 mile per second', 'Light could go around the Earth more than seven times in one second.'],
    [11, 'What is known as the powerhouse of the cell?', 'The mitochondria', 'The nucleus', 'The ribosome', 'Mitochondria turn food into the energy a cell can use.'],
    [11, 'Airliners cruise near the boundary between which two layers of air?', 'The troposphere and the stratosphere', 'The stratosphere and the mesosphere', 'The mesosphere and the thermosphere', 'That boundary is the tropopause. Most weather stays below it.'],
    [11, 'Density is mass divided by…', 'volume', 'weight', 'speed', 'Something denser than water sinks. Something less dense floats.'],
    [11, 'What is the chemical symbol for gold?', 'Au', 'Ag', 'Go', 'Au comes from aurum, the Latin word for gold. Ag is silver.'],
    [11, 'Which planet spins on its side?', 'Uranus', 'Neptune', 'Saturn', 'Uranus is tipped over so far that it rolls around the Sun like a ball.'],
    [11, 'What is at the center of an atom?', 'The nucleus', 'An electron', 'A shell', 'The nucleus holds protons and neutrons. Electrons move around it.'],
    [11, 'Which instrument tells a pilot the height of the plane?', 'The altimeter', 'The compass', 'The tachometer', 'An altimeter works out height from the pressure of the air.'],
    [12, "What is the acceleration of gravity near the Earth's surface?", 'About 9.8 m/s²', 'About 3 m/s²', 'About 98 m/s²', 'A falling object gains about 9.8 meters per second of speed every second.'],
    [12, 'Which particle has a negative charge?', 'The electron', 'The proton', 'The neutron', 'Protons are positive, neutrons have no charge, and electrons are negative.'],
    [12, 'Faster-moving air has…', 'lower pressure', 'higher pressure', 'more mass', "This is Bernoulli's principle, one part of how a wing makes lift."],
    [12, 'The shape of DNA is called a…', 'double helix', 'triple spiral', 'sphere', 'Two strands twist around each other like a spiral ladder.'],
    [12, 'In F = ma, what does a stand for?', 'Acceleration', 'Area', 'Altitude', "Force equals mass times acceleration: Newton's second law."],
    [12, 'Mach 1 means flying at…', 'the speed of sound', 'the speed of light', '1,000 miles per hour', 'Mach 2 is twice the speed of sound. The Concorde cruised at about Mach 2.'],
    [12, 'What is the chemical symbol for sodium?', 'Na', 'So', 'Sd', 'Na comes from natrium, its Latin name. Table salt is sodium chloride.'],
    [12, 'What does a transponder on a plane do?', 'It answers radar with who the plane is and how high', 'It steers the plane', 'It cools the engines', 'That signal is how a plane shows up by name on a tracker.'],
    [12, 'What is the unit of electrical resistance?', 'The ohm', 'The volt', 'The amp', 'Volts measure the push, amps the flow, and ohms how hard it is to flow.'],
    [12, 'How many chromosomes are in most human cells?', '46', '23', '64', 'They come in 23 pairs: one of each pair from each parent.'],
    [13, 'What is the main gas that makes up the Sun?', 'Hydrogen', 'Oxygen', 'Carbon dioxide', 'The Sun fuses hydrogen into helium, and that is where its energy comes from.'],
    [13, 'Which kind of rock forms from cooled lava?', 'Igneous', 'Sedimentary', 'Metamorphic', 'Granite and basalt are igneous rocks.'],
    [13, 'A light-year measures…', 'distance', 'time', 'brightness', 'It is how far light travels in one year: nearly six trillion miles.'],
    [13, 'What does the pH scale measure?', 'How acidic or basic something is', 'Temperature', 'Density', 'Pure water is 7. Lemon juice is about 2, and soap is about 10.'],
    [13, 'What is the unit of force?', 'The newton', 'The joule', 'The watt', 'One newton is about the weight of a small apple.'],
    [13, 'What does CPU stand for?', 'Central processing unit', 'Computer power unit', 'Core program utility', 'The CPU is the part of a computer that carries out the instructions.'],
    [13, 'What kind of wave is sound?', 'A longitudinal wave', 'A transverse wave', 'A light wave', 'The air is squeezed and stretched along the direction the sound travels.'],
    [13, 'Plate tectonics explains…', 'earthquakes and the slow drift of continents', 'the tides', 'the seasons', "The Earth's crust is broken into plates that move a few centimeters a year."],
    [13, 'What is absolute zero?', 'The coldest temperature there can be', 'The freezing point of water', 'The temperature of deep space', 'It is −273.15 °C. Nothing can be colder.'],
    [14, 'A passing siren drops in pitch because of…', 'the Doppler effect', 'refraction', 'resonance', 'Sound waves bunch up ahead of a moving source and stretch out behind it.'],
    [14, 'What is the binary number 101 in ordinary numbers?', '5', '3', '101', 'One four, no twos and one one: 4 + 0 + 1 = 5.'],
    [14, 'A material that lets electricity flow easily is a…', 'conductor', 'insulator', 'resistor', 'Copper is a good conductor. Rubber and glass are insulators.'],
    [14, 'Which particle carries light?', 'The photon', 'The proton', 'The neutron', 'A photon has no mass and always moves at the speed of light.'],
    [14, 'What is the unit of power?', 'The watt', 'The newton', 'The ohm', 'One watt is one joule of energy every second.'],
    [14, 'In E = mc², what does c stand for?', 'The speed of light', 'Electric charge', 'A constant of gravity', 'A little mass is worth an enormous amount of energy.'],
    [14, 'What is the hexadecimal digit F in ordinary numbers?', '15', '16', '10', 'Hexadecimal counts 0 to 9 and then A to F, so F is fifteen.'],
    [14, 'Which layer of the air holds the ozone layer?', 'The stratosphere', 'The troposphere', 'The mesosphere', 'Ozone there soaks up much of the ultraviolet light from the Sun.'],
    [14, 'What is terminal velocity?', 'The steady speed of a fall, when drag balances weight', 'The speed of sound', 'The fastest a plane can fly', 'A skydiver stops speeding up at about 120 miles per hour.'],
    [14, "Ohm's law says voltage equals current times…", 'resistance', 'power', 'charge', 'V = I × R.'],
  ];
  SCIENCE.forEach((q, i) => { q.id = 'q' + i; });
  const noPicture = text => text.replace(/^[^\w\s]+\s/, '');

  QuizDex.register({
    id: 'science', title: 'Science Lab', icon: '🔬', subject: 'science', min: 4, max: 14,
    blurb: 'Why is that? Pick the answer, then find out the reason.',
    async start(ctx) {
      const L = ctx.level;
      const seen = (await ctx.learned()).science || {};
      if (!ctx.alive()) return;
      // questions made for the player's level and the two below it; never above
      const pool = byNeed(SCIENCE.filter(q => q[0] <= L && q[0] >= L - 2), seen, q => q.id, 8);
      chooser(ctx, {
        rounds: pool.length,
        make(round) {
          const q = pool[round];
          const [, ask, right, w1, w2, why] = q;
          const choices = mixed([right, w1, w2]);
          const card = text => {
            const pic = /^[^\w\s]/.test(text) ? text.split(' ')[0] : '';
            return `<button type="button" class="qg-answer ${pic ? 'pic' : ''}" data-choice data-answer="${_esc(text)}" data-name="${_esc(noPicture(text))}">${pic ? `<span aria-hidden="true">${pic}</span>` : ''}${_esc(pic ? noPicture(text) : text)}</button>`;
          };
          return {
            once: L > 5, names: L <= 7, quiet: L > 7, skill: 'science', item: q.id,
            ask,
            html: `<div class="qg-ask big">${_esc(ask)}</div>
                   <div class="qg-answers ${choices.every(c => /^[^\w\s]/.test(c)) ? 'pics' : ''}">${choices.map(card).join('')}</div>`,
            isRight: el => el.dataset.answer === right,
            onWrong: el => `Not ${el.dataset.name}. Try another one.`,
            praise: `Yes! ${why}`,
            miss: `It is ${noPicture(right)}. ${why}`,
          };
        },
      });
    },
  });

  // for tests, and for the Progress page
  window.QuizGames = { sum, decoys, pattern, need, BANK, END_BANK, SCIENCE, WORDS, plain, sameSound, alike, FIRST_LETTERS };
})();
