/* OmniDex questlessons.js — Cryptid Quest: the short lessons on the way.
 *
 *   QuestMinis.read(host, o)      the path splits three times: read the signposts (o.data.sign: where to, such as
 *                                 'forest', 'lake', 'mountain', 'desert' or 'moon')
 *   QuestMinis.count(host, o)     a friend is hiding: count to find it (o.data.things: 'bubbles', 'fish'..., and
 *                                 Chapter 2's 'craters' and 'aliens')
 *   QuestMinis.science(host, o)   three questions about a topic (o.data.topic: 'light', or Chapter 2's 'stars',
 *                                 'planets', 'rockets', or 'space' for all three mixed)
 *
 * Each is three questions at the player's level, said out loud and shown, with big things to tap.
 * A wrong tap is told kindly and tried again; after two, the right one glows, so nobody is stuck.
 * The questions are made by plain functions (QuestLessons.signs, .counts, .sciences), so the tests
 * can look at every level without a page. They borrow from the learning games (quizgames.js):
 * Letter Hunt's letters, First Sounds' rule about sounds a small ear mixes up, Number Flight's sums,
 * Science Lab's way of asking (a question for the player's level or the two below, never above).
 *
 * How the level changes them
 *   read     3-4: find the letter heard (B for bridge); 5: which sign says it (the first letter
 *            tells); 6-7: which sign says it (the other signs start the same); 8-9: a clue to read;
 *            10 and up: a riddle to read, not read out.
 *   count    3: count to 5 (tap each one); 4: to 10; 5: which patch has so many; 6: two groups
 *            together; 7: some go away; 8: groups of the same; 9 and up: Number Flight's sums.
 *   science  the questions of the player's level and the two below it; pictures to tap up to 5.
 */
const QuestLessons = (function () {
  'use strict';

  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));
  const levelOf = level => clamp(3, 14, Math.round(Number(level) || 7));
  const pickOf = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  const shuffled = (list, rng) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const between = (a, b, rng) => a + Math.floor(rng() * (b - a + 1));
  const cap = text => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '');
  const games = () => (typeof window !== 'undefined' && window.QuizGames) || null;

  // ---- reading the signposts -----------------------------------------------------------------------
  // Where each path goes: two places on the way, then where the agent is going. Every word starts
  // with one clear sound, so the letter can be heard in it.
  const ROUTES = {
    forest: [['gate', '🚪'], ['hill', '⛰️'], ['forest', '🌲']],
    lake: [['field', '🌾'], ['dock', '⚓'], ['lake', '🏞️']],
    fair: [['road', '🛣️'], ['tent', '⛺'], ['fair', '🎡']],
    treehouse: [['lane', '🛣️'], ['pond', '🦆'], ['treehouse', '🏡']],
    mountain: [['river', '🏞️'], ['cave', '🕳️'], ['mountain', '🏔️']],
    castle: [['town', '🏘️'], ['moat', '🌊'], ['castle', '🏰']],
    beach: [['dunes', '🏜️'], ['pier', '⚓'], ['beach', '🏖️']],
    farm: [['barn', '🐄'], ['mill', '🌾'], ['farm', '🚜']],
    desert: [['trail', '🥾'], ['cactus', '🌵'], ['desert', '🏜️']],
    moon: [['rocket', '🚀'], ['comet', '☄️'], ['moon', '🌙']],
  };
  // other places a sign can point to
  const ELSEWHERE = ['zoo', 'shop', 'school', 'castle', 'beach', 'farm', 'lake', 'mill', 'moon', 'town', 'cave', 'barn', 'pond', 'pier', 'hill', 'road',
    'gate', 'river', 'tent', 'dock', 'field', 'forest', 'fair', 'jungle', 'desert', 'bakery', 'harbor', 'meadow', 'garden', 'museum'];
  // words that start the same and look alike, for a reader who must read past the first letter
  const SIMILAR = {
    gate: ['goat', 'game', 'gift'], hill: ['hall', 'hut', 'hole'], forest: ['fort', 'farm', 'feast'], field: ['fence', 'feast', 'film'],
    dock: ['duck', 'deck', 'desk'], lake: ['lane', 'lamp', 'lace'], road: ['rock', 'roof', 'rain'], tent: ['town', 'tank', 'tart'],
    fair: ['farm', 'fire', 'fall'], lane: ['lake', 'line', 'lamb'], pond: ['pony', 'pound', 'pod'], treehouse: ['treetop', 'treasure', 'trellis'],
    river: ['rover', 'ring', 'raft'], cave: ['cake', 'case', 'cane'], mountain: ['mouse', 'mitten', 'magnet'], town: ['tower', 'toad', 'tank'],
    moat: ['mat', 'moth', 'meat'], castle: ['cattle', 'candle', 'camp'], dunes: ['dance', 'dime', 'drum'], pier: ['pear', 'peer', 'pie'],
    beach: ['bench', 'bead', 'bean'], barn: ['bark', 'bun', 'band'], mill: ['milk', 'mile', 'mint'], farm: ['form', 'firm', 'foam'],
    trail: ['train', 'tail', 'tray'], cactus: ['candle', 'cabin', 'camel'], desert: ['dessert', 'deer', 'desk'],
    rocket: ['rock', 'robot', 'rope'], comet: ['comma', 'comb', 'cobweb'], moon: ['moose', 'mood', 'moth'],
  };
  // a clue to read (8 and 9): read out as well as shown
  const CLUE = {
    gate: 'Find the way in through the fence.', hill: 'Climb up high to see far away.', forest: 'Go where lots and lots of tall trees grow.',
    field: 'Cross the wide open grass.', dock: 'Go where the boats are tied up.', lake: 'Go to the big water where Nessie swims.',
    road: 'Follow the long hard path that cars drive on.', tent: 'Look for the cloth house held up with poles.', fair: 'Go where the rides spin and the lights twinkle.',
    lane: 'Take the narrow little road.', pond: 'Go to the small water where the ducks paddle.', treehouse: 'Climb up to the little house in the branches.',
    river: 'Follow the water that flows all the way to the sea.', cave: 'Find the dark hole in the side of the rock.', mountain: 'Climb to the very highest, rockiest place.',
    town: 'Go where lots of houses and shops are.', moat: 'Find the water all around the castle walls.', castle: 'Go to the stone home of kings and queens.',
    dunes: 'Walk over the big hills of sand.', pier: 'Walk out over the sea on the long wooden walkway.', beach: 'Go where the sand meets the sea.',
    barn: 'Find the big shed where the cows sleep.', mill: 'Look for the building with the big turning wheel.', farm: 'Go where the farmer grows food and keeps animals.',
    trail: 'Follow the narrow path that hikers walk along.', cactus: 'Go past the spiky green plant that hardly needs any water.',
    desert: 'Go where it hardly ever rains, and the sand stretches far away.', rocket: 'Go to the launch pad, where rockets blast off into space.',
    comet: 'Fly past the icy ball with a long glowing tail.', moon: 'Fly up to the big round light that shines in the night sky.',
  };
  // a riddle (10 and up): shown, and read out only to help
  const RIDDLE = {
    gate: 'I swing on hinges, and I let you through the fence. Which way?',
    hill: 'I am higher than a field but lower than a mountain, and sheep graze on my slopes. Which way?',
    forest: 'Thousands of trunks stand close together here, and the leaves above hide the sky. Which way?',
    field: 'I am a wide stretch of open land, with a hedge or a fence around me. Which way?',
    dock: 'Ships are tied to me while they load and unload. Which way?',
    lake: 'I am a great body of fresh water with land all around me. Which way?',
    road: 'Cars and buses travel along my hard, smooth surface. Which way?',
    tent: 'I am a shelter of canvas and poles that campers carry with them. Which way?',
    fair: 'Rides whirl, music plays, and candyfloss is sold here for a few days each year. Which way?',
    lane: 'I am a narrow country road, often with hedges on both sides. Which way?',
    pond: 'I am a small, still pool where frogs lay their spawn. Which way?',
    treehouse: 'I am a little hideout built up among the branches. Which way?',
    river: 'I begin as a trickle in the hills and flow all the way to the sea. Which way?',
    cave: 'I am a hollow in the rock, where bats hang upside down all day long. Which way?',
    mountain: 'I am the tallest of all the land, and snow often caps my peak. Which way?',
    town: 'I am bigger than a village, but smaller than a city. Which way?',
    moat: 'I am a deep ditch of water that guards a castle. Which way?',
    castle: 'Thick stone walls, towers and a drawbridge protected the people inside me. Which way?',
    dunes: 'The wind piles me into soft hills of sand beside the sea. Which way?',
    pier: 'I am a long platform on posts that stretches out over the sea. Which way?',
    beach: 'Waves wash over my sand and pebbles, and the tide comes in twice a day. Which way?',
    barn: 'Hay is stored in me, and animals shelter in me through the winter. Which way?',
    mill: 'A turning wheel, pushed by wind or water, grinds grain into flour inside me. Which way?',
    farm: 'Crops are planted and animals are raised on me. Which way?',
    trail: 'I am a narrow path, worn smooth by the boots of hikers. Which way?',
    cactus: 'I am a spiky plant that stores water inside me, so I can grow where it hardly ever rains. Which way?',
    desert: 'Less than ten inches of rain fall on me in a whole year, and much of me is sand and rock. Which way?',
    rocket: 'I push hot gas downwards, and that pushes me all the way up into space. Which way?',
    comet: 'I am a ball of ice and dust, and when I fly near the sun I grow a long glowing tail. Which way?',
    moon: 'I go round the Earth about once a month, and I shine with light from the sun. Which way?',
  };
  // letters a first-sounds game starts with (quizgames.js), and the ones a small ear mixes up
  const FIRST = 'bmstpdfhclrnwgkjv'.split('');
  const ALIKE = ['bp', 'bd', 'dt', 'gk', 'cg', 'fv', 'sz', 'mn', 'jg', 'wr', 'lr', 'wy', 'aeiou'];
  const sameSound = (a, b) => { const g = games(); return g && g.sameSound ? g.sameSound(a, b) : (a === b || ('ckq'.includes(a) && 'ckq'.includes(b))); };
  const alike = (a, b) => { const g = games(); return g && g.alike ? g.alike(a, b) : ALIKE.some(group => group.includes(a) && group.includes(b)); };
  const readTier = L => (L <= 4 ? 1 : (L === 5 ? 2 : (L <= 7 ? 3 : (L <= 9 ? 4 : 5))));

  /** Three signposts on the way to a place: [{ tier, word, pic, ask, say, signs: [{ text, right }], wrong: { text: line }, help }]. */
  // (as in quest.js) A line may hide the answer to the question it asks: ⟦word⟧ is said but shown as 🔊, and ⟦word|it⟧ is
  // said as "word" and shown as "it". So a child who reads the caption still has to listen, or to read the signs.
  const spoken = text => String(text == null ? '' : text).replace(/⟦([^|⟧]*)(?:\|[^⟧]*)?⟧/g, '$1');
  const shown = text => String(text == null ? '' : text).replace(/⟦[^|⟧]*\|([^⟧]*)⟧/g, '$1').replace(/⟦[^⟧]*⟧/g, '🔊');

  function signs(level, rng, place) {
    rng = typeof rng === 'function' ? rng : Math.random;
    const L = levelOf(level), tier = readTier(L);
    const route = ROUTES[place] || ROUTES.forest;
    const many = L <= 3 ? 2 : 3;
    return route.map(([word, pic], i) => {
      const where = i === route.length - 1 ? 'the ' + word : 'the ' + word;
      let signsOut, ask, say, help;
      const wrong = {};
      if (tier === 1) {                                // a letter, heard
        const letter = word.charAt(0), show = ch => (L <= 3 ? ch.toUpperCase() : ch);
        const others = shuffled((games() && games().FIRST_LETTERS) || FIRST, rng).filter(ch => !sameSound(ch, letter) && !alike(ch, letter)).slice(0, many - 1);
        signsOut = shuffled([letter].concat(others), rng).map(ch => ({ text: show(ch), right: ch === letter }));
        ask = 'Which sign has the letter you hear?';
        say = `Find the letter ⟦${letter.toUpperCase()}⟧. ⟦${letter.toUpperCase()}|It⟧ is for ⟦${word}⟧.`;
        others.forEach(ch => { wrong[show(ch)] = `That is the letter ${ch.toUpperCase()}. Find the letter ${letter.toUpperCase()}, for ${word}.`; });
        help = `Here it is. ${letter.toUpperCase()} is for ${word}.`;
      } else if (tier === 2) {                         // a word: its first letter tells
        const letter = word.charAt(0);
        const others = shuffled(ELSEWHERE.filter(w => w !== word && !sameSound(w.charAt(0), letter) && !alike(w.charAt(0), letter)), rng).slice(0, many - 1);
        signsOut = shuffled([word].concat(others), rng).map(w => ({ text: w, right: w === word }));
        ask = 'Which sign says…';
        say = `Which sign says ⟦${word}⟧? ⟦${cap(word)}|It⟧ starts with the letter ${letter.toUpperCase()}.`;
        others.forEach(w => { wrong[w] = `That sign says ${w}. Look for the word that starts with ${letter.toUpperCase()}.`; });
        help = `This sign says ${word}. This way!`;
      } else if (tier === 3) {                         // a word among words that start the same
        const others = shuffled(SIMILAR[word] || ELSEWHERE.filter(w => w !== word), rng).slice(0, many - 1);
        signsOut = shuffled([word].concat(others), rng).map(w => ({ text: w, right: w === word }));
        ask = 'Which sign says…';
        say = `Which sign says ⟦${word}⟧?`;
        others.forEach(w => { wrong[w] = `That sign says ${w}. Try again.`; });
        help = `This sign says ${word}. This way!`;
      } else {                                          // a clue or a riddle to read, and places to choose from
        const others = shuffled(ELSEWHERE.filter(w => w !== word && !route.some(r => r[0] === w)), rng).slice(0, many - 1);
        const to = w => (tier === 4 ? 'To the ' + w : 'The ' + w);
        signsOut = shuffled([word].concat(others), rng).map(w => ({ text: to(w), right: w === word }));
        ask = tier === 4 ? CLUE[word] : RIDDLE[word];
        say = tier === 4 ? CLUE[word] : 'Read the riddle on the signpost.';
        others.forEach(w => { wrong[to(w)] = `That sign says ${to(w).toLowerCase()}. Read the ${tier === 4 ? 'clue' : 'riddle'} again.`; });
        help = tier === 4 ? `It is ${where}. This way!` : `${RIDDLE[word]} It is ${where}. This way!`;
      }
      return { tier, word, pic, ask, say, signs: signsOut, wrong, help, showPic: tier <= 3 };
    });
  }

  // ---- counting ------------------------------------------------------------------------------------
  const THINGS = {
    bubbles: { one: 'bubble', many: 'bubbles', pic: '' },          // (drawn, not a picture)
    fish: { one: 'fish', many: 'fish', pic: '🐟' },
    ducks: { one: 'duck', many: 'ducks', pic: '🦆' },
    stars: { one: 'star', many: 'stars', pic: '⭐' },
    acorns: { one: 'acorn', many: 'acorns', pic: '🌰' },
    lanterns: { one: 'lantern', many: 'lanterns', pic: '🏮' },
    footprints: { one: 'footprint', many: 'footprints', pic: '👣' },
    // Chapter 2's: a crater is drawn (not a picture), aliens come in saucers; each has a friend to find, if none is given
    craters: { one: 'crater', many: 'craters', pic: '', look: 'crater', friend: 'the Little Green Men', found: '👀' },
    aliens: { one: 'alien', many: 'aliens', pic: '👽', row: '🛸', friend: 'the Little Green Men', found: '👽' },
  };
  const ACTS = { bubbles: ['blew', 'popped'], fish: ['swam up', 'swam away'], ducks: ['paddled up', 'flew away'], stars: ['came out', 'went behind a cloud'],
    acorns: ['fell down', 'rolled away'], lanterns: ['were lit', 'went out'], footprints: ['were left in the mud', 'were washed away'],
    craters: ['counted', 'were covered up by moon dust'], aliens: ['came out of the saucer', 'floated back into the saucer'] };
  // the newer things' own words, which say who is hiding properly (she, he or they); the first seven keep theirs
  const SAYING = {
    craters: {
      patch: (n, w, who, p) => `${cap(who)} ${p.is} hiding in the patch with ${n} ${w}. Which patch is it?`,
      found: (n, w, who, p) => `Yes! ${n} ${w}. There ${p.they} ${p.is}!`,
      add: (a, b, w, who) => `${cap(who)} counted ${a} ${w}, and then ${b} more. How many altogether?`,
      times: (a, b) => `There are ${a} rows, and each row has ${b} craters. How many craters in all?`,
      sum: who => [`${cap(who)} drew a sum in the moon dust:`, `${cap(who)} drew a sum in the moon dust. Work it out!`],
    },
    aliens: {
      patch: (n, w) => `Which patch has ${n} ${w} playing hide and seek in it?`,
      found: (n, w) => `Yes! ${n} ${w}. Found them!`,
      add: (a, b, w) => `Out of the saucer came ${a} ${w}, and then ${b} more. How many altogether?`,
      times: (a, b) => `There are ${a} saucers, and each saucer has ${b} aliens. How many aliens in all?`,
      sum: () => ['The saucer screen shows a sum:', 'The saucer screen shows a sum. Work it out!'],
    },
  };
  const THEY = /^(the )?(little green men|martians|greys|nordics|melon heads|fresno nightcrawlers)$/i;
  const SHE = /^(the )?(nessie|moon rabbit)$/i;
  const HE = /^(the )?(bigfoot|mothman|yeti|robodad|cheeky raccoon|skunk ape|hodag)$/i;
  const pronounOf = who => (THEY.test(who) ? { they: 'they', is: 'are' } : (SHE.test(who) ? { they: 'she', is: 'is' } : (HE.test(who) ? { they: 'he', is: 'is' } : { they: 'it', is: 'is' })));
  const numbers3 = (n, rng) => {
    const wrongs = [];
    for (const off of shuffled([-2, -1, 1, 2, 3], rng)) { if (wrongs.length < 2 && n + off > 0 && !wrongs.includes(n + off)) wrongs.push(n + off); }
    return shuffled([n].concat(wrongs), rng);
  };
  const countTier = L => (L <= 3 ? 'count5' : (L === 4 ? 'count10' : (L === 5 ? 'patch' : (L === 6 ? 'add' : (L === 7 ? 'sub' : (L === 8 ? 'times' : 'sum'))))));

  /** Three counting questions: [{ type, ask, say, answer, choices, ... }]. type: count, patch, add, sub, times or sum. */
  function counts(level, rng, things, friend) {
    rng = typeof rng === 'function' ? rng : Math.random;
    const L = levelOf(level), kind = THINGS[things] ? things : 'bubbles', t = THINGS[kind], [up, away] = ACTS[kind];
    const who = friend || t.friend || 'Nessie', own = SAYING[kind] || null, them = pronounOf(who);
    const word = n => (n === 1 ? t.one : t.many);
    const plan = { count5: ['count', 'count', 'count'], count10: ['count', 'count', 'count'], patch: ['count', 'patch', 'patch'], add: ['add', 'patch', 'add'],
      sub: ['add', 'sub', 'sub'], times: ['times', 'add', 'sub'], sum: ['sum', 'sum', 'sum'] }[countTier(L)];
    return plan.map(type => {
      if (type === 'count') {
        const n = L <= 3 ? between(1, 5, rng) : (L === 4 ? between(2, 10, rng) : between(6, 15, rng));
        const ask = `How many ${t.many}? Tap each one to count.`;
        return { type, n, answer: n, choices: numbers3(n, rng), ask, say: ask, praise: `Yes! ${n} ${word(n)}.` };
      }
      if (type === 'patch') {
        const top = L <= 5 ? 9 : 12, picked = [];
        while (picked.length < 3) { const n = between(2, top, rng); if (!picked.includes(n)) picked.push(n); }
        const at = Math.floor(rng() * 3), n = picked[at];
        const ask = own ? own.patch(n, word(n), who, them) : `${who} ${up} ${n} ${word(n)}. Which patch is ${who} under?`;
        return { type, patches: picked, at, answer: at, n, ask, say: ask, praise: own ? own.found(n, word(n), who, them) : `Yes! ${n} ${word(n)}. There ${who === 'Nessie' ? 'she' : 'it'} is!` };
      }
      if (type === 'add') {
        const a = L <= 6 ? between(2, 9, rng) : between(6, 15, rng), b = L <= 6 ? between(1, 9, rng) : between(4, 12, rng), n = a + b;
        const ask = own ? own.add(a, b, word(a), who) : `${who} ${up} ${a} ${word(a)}, and then ${b} more. How many altogether?`;
        return { type, a, b, answer: n, choices: numbers3(n, rng), ask, say: ask, praise: `Yes! ${a} and ${b} make ${n}.` };
      }
      if (type === 'sub') {
        const a = between(8, L <= 7 ? 18 : 30, rng), b = between(2, a - 2, rng), n = a - b;
        const ask = `There were ${a} ${t.many}. ${b} ${away}. How many are left?`;
        return { type, a, b, answer: n, choices: numbers3(n, rng), ask, say: ask, praise: `Yes! ${a} take away ${b} leaves ${n}.` };
      }
      if (type === 'times') {
        const a = between(2, 5, rng), b = between(2, 6, rng), n = a * b;
        const ask = own ? own.times(a, b) : (kind === 'bubbles' ? `There are ${a} little fish, and each one blew ${b} bubbles. How many bubbles in all?`
          : `There are ${a} rows, and each row has ${b} ${t.many}. How many ${t.many} in all?`);
        return { type, a, b, answer: n, choices: numbers3(n, rng), ask, say: ask, praise: `Yes! ${a} lots of ${b} make ${n}.` };
      }
      // a sum, as Number Flight makes them for this level
      const g = games();
      let q = g && g.sum ? g.sum(L) : null;
      for (let guard = 0; q && !Number.isInteger(q.answer) && guard < 20; guard++) q = g.sum(L);
      if (!q || !Number.isInteger(q.answer)) { const a = between(12, 60, rng), b = between(3, 9, rng); q = { text: `${a} × ${b}`, answer: a * b }; }
      const wrongs = g && g.decoys ? g.decoys(q) : [q.answer + 1, q.answer - 1, q.answer + 10];
      const text = q.text + (/[=?]/.test(q.text) ? '' : ' = ?');
      const [lead, saying] = own ? own.sum(who) : [`${who} bubbles up a sum:`, `${who} bubbles up a sum. Work it out!`];
      return { type: 'sum', text, answer: q.answer, signed: !!q.signed, choices: shuffled([q.answer].concat(wrongs.slice(0, 3)), rng),
        ask: `${lead} ${text}`, say: saying, praise: `Yes! It is ${String(q.answer).replace('-', 'minus ')}.` };
    });
  }

  // ---- science -----------------------------------------------------------------------------------------
  // [level, question, the right answer, a wrong one, another, why]. An answer that begins with a picture is
  // drawn as a picture card, for players who cannot read yet.
  const LIGHT = [
    [3, 'Which one gives us light?', '💡 a lamp', '🧦 a sock', '🍌 a banana', 'A lamp glows, so we can see in the dark.'],
    [3, 'Which one do we use in the dark?', '🔦 a flashlight', '🥄 a spoon', '🎈 a balloon', 'A flashlight makes a beam of light, so we can find our way.'],
    [3, 'Which one shines in the sky in the daytime?', '☀️ the sun', '🍎 an apple', '🐟 a fish', 'The sun gives us light and keeps us warm.'],
    [3, 'Which picture shows the night?', '🌃 the night sky', '🌈 a rainbow', '🏖️ a sunny beach', 'At night our side of the Earth faces away from the sun, so the sky goes dark.'],
    [4, 'Which animal is awake at night?', '🦉 an owl', '🐔 a chicken', '🐝 a bee', 'Owls sleep in the day and hunt at night.'],
    [4, 'Which one needs a battery?', '🔦 a flashlight', '🍎 an apple', '📚 a book', 'A flashlight has a battery inside to make it shine.'],
    [4, 'What do moths love to fly around?', '💡 bright lights', '🧊 ice cubes', '🌊 waves', 'Moths flutter round bright lights at night.'],
    [4, 'Which one twinkles in the night sky?', '⭐ a star', '🌳 a tree', '🚗 a car', 'Stars are giant balls of glowing gas, very far away.'],
    [5, 'Which animal sleeps in the day and flies at night?', '🦇 a bat', '🐝 a bee', '🦋 a butterfly', 'Bats sleep upside down all day, and fly about at night.'],
    [5, 'Which one makes its own light?', '☀️ the sun', '🌙 the moon', '🥄 a spoon', 'The moon has no light of its own. It shines because the sun lights it up.'],
    [5, 'What makes your shadow?', '🧍 you, blocking the light', '🌧️ the rain', '🎵 music', 'Light cannot go through you, so it leaves a dark shape behind you.'],
    [5, 'Which one plugs into the wall for electricity?', '🔌 a plug', '🍌 a banana', '🍪 a cookie', 'A plug brings electricity from the wall. Only grown-ups should plug things in.'],
    [6, 'What do you press to turn on a light?', 'A switch', 'A spoon', 'A shoe', 'A switch closes the circuit, so electricity can reach the bulb.'],
    [6, 'A shadow is made when something blocks…', 'the light', 'the sound', 'the wind', 'Light travels in straight lines, so it cannot bend around you.'],
    [6, 'What is a moth?', 'An insect', 'A bird', 'A fish', 'Moths are insects with six legs, just like butterflies.'],
    [6, 'Where does a flashlight get its power?', 'A battery', 'The moon', 'Water', 'A battery stores energy and gives it out as electricity.'],
    [6, 'Which is the brightest?', 'The sun', 'The moon', 'A candle', 'The sun is the brightest thing in our sky. Never look straight at it!'],
    [7, 'Animals that are awake at night are called…', 'nocturnal', 'frozen', 'giant', 'Owls, bats and moths are nocturnal.'],
    [7, 'For a bulb to light, electricity must go round a…', 'complete loop', 'straight line', 'puddle', 'Electricity needs a full loop, called a circuit, from the battery and back again.'],
    [7, 'Which of these lets electricity flow through it?', 'A metal wire', 'A rubber band', 'A wooden stick', 'Metals carry electricity. Rubber and wood do not.'],
    [7, 'Why can we see the moon at night?', 'Sunlight bounces off it', 'It is on fire', 'It has lamps inside', 'The moon makes no light of its own. It shines with sunlight bouncing off it.'],
    [7, 'Which travels faster?', 'Light', 'Sound', 'A racing car', 'Light is the fastest thing there is. That is why you see lightning before you hear the thunder.'],
    [8, 'What are moth wings covered in?', 'Tiny scales', 'Feathers', 'Fur', 'Moth and butterfly wings are covered in tiny scales, like dust. Their family name means scale wings.'],
    [8, 'What does a battery store?', 'Energy', 'Light', 'Water', 'A battery stores chemical energy and turns it into electricity.'],
    [8, 'What happens when you open the switch in a circuit?', 'The light goes out', 'The light gets brighter', 'The battery grows', 'An open switch breaks the loop, so the electricity stops flowing.'],
    [8, 'Which part of an old light bulb glows?', 'The filament', 'The glass', 'The screw', 'In an old-fashioned bulb, a thin wire called the filament gets so hot that it glows.'],
    [8, 'What is white light made of?', 'All the colors mixed', 'Only white', 'Only yellow', 'A prism, or raindrops, split white light into all the colors of the rainbow.'],
    [9, 'Why do moths circle around lamps?', 'The light muddles which way is up', 'They are cold', 'They eat the light', 'Moths keep their backs to the brightest light to tell which way is up. A lamp muddles them.'],
    [9, 'In which circuit does one broken bulb put all the others out?', 'A series circuit', 'A parallel circuit', 'A short circuit', 'In series there is only one path, so one break stops the flow everywhere.'],
    [9, 'How do fireflies make their light?', 'A chemical reaction', 'They swallow sparks', 'Tiny batteries', 'It is called bioluminescence: special chemicals in their bodies glow.'],
    [9, 'A material that does not let electricity through is an…', 'insulator', 'engine', 'antenna', 'Rubber and plastic are insulators. That is why wires are covered in plastic.'],
    [10, 'About how long does sunlight take to reach Earth?', 'About 8 minutes', 'About 8 seconds', 'About 8 days', 'Sunlight travels 93 million miles to reach us in about 8 minutes.'],
    [10, 'In a parallel circuit, if one bulb breaks…', 'the others stay lit', 'they all go out', 'the battery stops working', 'Each bulb has its own path, so the others keep glowing.'],
    [10, 'Animals that are busiest at dawn and dusk are called…', 'crepuscular', 'nocturnal', 'diurnal', 'Rabbits and deer are crepuscular: they come out in the twilight.'],
    [10, 'Which color of light bends the most in a prism?', 'Violet', 'Red', 'Yellow', 'Violet bends the most and red the least, and that spreads white light into a rainbow.'],
    [11, 'What is the unit of electric current?', 'The amp', 'The volt', 'The watt', 'Volts measure the push, and amps measure how much electricity flows.'],
    [11, 'Why is there no air inside an old light bulb?', 'So the hot filament cannot burn away', 'To make it lighter', 'To make it float', 'Without oxygen, the glowing filament cannot burn up.'],
    [11, 'Bioluminescence means…', 'light made by living things', 'light from the moon', 'light from lightning', 'Fireflies, glow-worms and some deep-sea fish make their own light.'],
    [12, 'What does LED stand for?', 'Light-emitting diode', 'Lamp electric device', 'Low energy dial', 'An LED gives out light when electricity flows through it the right way.'],
    [12, 'Why do LED bulbs use less energy than old bulbs?', 'They waste less energy as heat', 'They are smaller', 'They only work in the daytime', 'Old bulbs turn most of their energy into heat. LEDs turn more of it into light.'],
    [12, 'Which color of light has the longest wavelength?', 'Red', 'Blue', 'Violet', 'Red has the longest wavelength we can see, and violet the shortest.'],
    [13, "Ohm's law says that voltage equals…", 'current times resistance', 'current plus resistance', 'power divided by time', 'V equals I times R: the push equals the flow times how hard it is to flow.'],
    [13, 'What light can bees and many moths see that we cannot?', 'Ultraviolet', 'Infrared', 'Microwaves', 'Many insects see ultraviolet light, which shows them patterns on flowers that we cannot see.'],
    [14, 'Light behaves like a wave, and also like…', 'particles called photons', 'drops of liquid', 'sound', 'This is called wave-particle duality.'],
    [14, 'Why does the sky look blue?', 'Air scatters blue light more than red', 'The sea reflects onto it', 'Space is blue', 'Tiny air molecules scatter the short blue waves of sunlight all over the sky.'],
  ];

  // Chapter 2's three topics. What UFO stories say is said as stories ("people say"); the science is fact.
  const STARS = [
    [3, 'Which one is a star?', '☀️ the sun', '🌍 the Earth', '☁️ a cloud', 'The sun is a star! It is the closest star to us, so it looks big and bright.'],
    [3, 'When can we see the stars?', '🌃 at night', '🏖️ on a sunny beach', '🌈 in a rainbow', 'We see the stars at night, when the sky is dark.'],
    [3, 'What twinkles high up in the night sky?', '⭐ the stars', '🍎 apples', '🚗 cars', 'Stars twinkle because their light wobbles as it comes down through the air.'],
    [4, 'What helps us look at faraway stars?', '🔭 a telescope', '🥄 a spoon', '🧦 a sock', 'A telescope makes faraway stars look brighter and bigger.'],
    [4, 'Which one is the biggest of all?', '☀️ the sun', '🌍 the Earth', '⚽ a ball', 'The sun is so big that about a million Earths could fit inside it!'],
    [4, 'Where are the stars?', '🌌 far away in space', '🌊 under the sea', '🌳 up a tree', 'Stars are far away in space. At night we can see them shining.'],
    [5, 'What is the sun?', '⭐ a star', '🌍 a planet', '🌙 a moon', 'The sun is a star, a giant ball of hot glowing gas.'],
    [5, 'Which star do we see in the daytime?', '☀️ the sun', '⭐ the North Star', '🌙 the Moon', 'The sun is the only star we can see in the daytime. The others are still there, hidden by the bright blue sky.'],
    [5, 'Which color star is the hottest?', '🔵 blue', '🔴 red', '⚪ white', 'Blue stars are the hottest of all, and red stars are the coolest. Our sun is a yellow star, in the middle.'],
    [6, 'What are the stars, really?', 'Suns, very far away', 'Tiny lamps in the sky', 'Holes in the night', 'Every star is a sun, so far away that it looks like a tiny dot of light.'],
    [6, 'Why do stars twinkle?', 'Their light wobbles through the air', 'They blink their eyes', 'They switch on and off', 'Moving air bends starlight this way and that, so stars seem to twinkle. Out in space they do not twinkle at all.'],
    [6, 'A picture made by joining up stars is called a…', 'constellation', 'comet', 'crater', 'Long ago, people joined up the stars to make pictures, like the Great Bear and the Lion.'],
    [7, 'What is the Milky Way?', 'Our galaxy, full of stars', 'A river of milk', 'A planet', 'The Milky Way is our galaxy. It has billions of stars, and our sun is just one of them.'],
    [7, 'Which color are the coolest stars?', 'Red', 'Blue', 'White', 'Red stars are the coolest stars, and blue stars are the hottest.'],
    [7, 'What is the little cluster of stars called the Seven Sisters?', 'The Pleiades', 'The Great Bear', 'The Milky Way', 'The Pleiades are a little cluster of stars. People with sharp eyes can see about seven of them.'],
    [8, 'What is a light year?', 'How far light travels in a year', 'How long a year feels', 'A very light spaceship', 'A light year is a distance: about six trillion miles, which is how far light travels in one year.'],
    [8, 'Why can we not see the stars in the daytime?', 'The bright sky hides them', 'They go to sleep', 'They move behind the Earth', 'The stars are still there in the daytime, but the sunny blue sky is far brighter than they are.'],
    [8, 'What is Zeta Reticuli?', 'A pair of stars', 'A planet', 'A comet', 'Zeta Reticuli is a pair of stars, side by side. Some people say the Greys come from there.'],
    [9, 'Which is the closest star to us, after the sun?', 'Proxima Centauri', 'The North Star', 'Zeta Reticuli', 'Proxima Centauri is the next closest star. Its light takes over four years to reach us.'],
    [9, 'What makes the sun hot and bright?', 'Atoms squeezed together in its middle', 'A giant campfire', 'A huge light bulb', 'Deep inside the sun, hydrogen is squeezed into helium, and that gives out heat and light.'],
    [9, 'About how far away is Zeta Reticuli?', 'About 39 light years', 'About 39 miles', 'Just past the Moon', 'Zeta Reticuli is about 39 light years away, so the light we see left it about 39 years ago.'],
    [10, 'What kind of star is our sun?', 'A yellow dwarf', 'A red giant', 'A blue giant', 'Our sun is a yellow dwarf: a middle-sized star, about halfway through its life.'],
    [10, 'Why do the stars seem to move across the sky at night?', 'The Earth is spinning', 'The stars are racing', 'The wind blows them', 'The stars stay put. It is the Earth turning that makes them rise and set, just like the sun.'],
    [10, 'How many stars are really in the Pleiades?', 'Over a thousand', 'Exactly seven', 'Just one', 'Sharp eyes can see about seven stars in the Pleiades, but telescopes show more than a thousand.'],
    [11, "What does a star's color tell us?", 'How hot it is', 'How old the sky is', 'Which way it is going', 'Blue stars are the hottest, then white, yellow and orange, and red stars are the coolest of all.'],
    [11, 'Which star stays almost still above the North Pole?', 'Polaris', 'Sirius', 'The sun', 'Polaris, the North Star, sits almost straight above the North Pole, so it hardly moves while the sky turns.'],
    [11, 'What is the brightest star in the night sky?', 'Sirius', 'Polaris', 'Proxima Centauri', 'Sirius, the Dog Star, is the brightest star in our night sky.'],
    [12, 'What will happen to the sun in about five billion years?', 'It will swell into a red giant', 'It will turn into a planet', 'It will turn blue', 'In about five billion years the sun will run low on hydrogen and swell up into a red giant.'],
    [12, 'What are the two stars of Zeta Reticuli like?', 'A lot like our sun', 'Two blue giants', 'Two tiny planets', 'Both stars of Zeta Reticuli are yellow stars, a lot like our own sun.'],
    [13, 'What is a supernova?', 'A giant star bursting at the end of its life', 'A brand new planet', 'A very fast comet', 'When a giant star runs out of fuel, it can burst in a supernova, shining brighter than a whole galaxy for a while.'],
    [13, 'Why do the stars of the Pleiades look blue?', 'They are young and very hot', 'They are full of water', 'The sky paints them', 'The Pleiades are young, hot, blue stars, and they light up a thin cloud of dust drifting past them.'],
    [14, 'What does a light year measure?', 'Distance', 'Time', 'Weight', 'Even though it has year in its name, a light year measures how far, not how long.'],
    [14, 'Which force pulls a cloud of gas together to make a new star?', 'Gravity', 'Magnetism', 'Wind', 'Gravity squeezes a cloud of gas and dust until its middle gets hot enough to shine as a star.'],
  ];
  const PLANETS = [
    [3, 'Which one do we live on?', '🌍 the Earth', '🌙 the Moon', '☀️ the sun', 'We live on the Earth, a planet that goes round the sun.'],
    [3, 'Which one goes round and round the Earth?', '🌙 the Moon', '🚗 a car', '🐢 a turtle', 'The Moon goes round and round the Earth. One trip takes about a month.'],
    [3, 'Which planet looks red?', '🔴 Mars', '🌍 the Earth', '🌙 the Moon', 'Mars looks red because its dust is a little bit rusty.'],
    [4, 'What shape are the planets?', '⚽ round like a ball', '🔺 a triangle', '⬛ a square', 'Planets are round like balls. Their own gravity pulls them into that shape.'],
    [4, 'What does the Earth go round?', '☀️ the sun', '🌙 the Moon', '🚀 a rocket', 'The Earth goes round the sun once every year.'],
    [4, 'What is the Moon covered in?', '🕳️ craters', '🌳 trees', '🌊 seas of water', 'The Moon is covered in round holes called craters, made by space rocks long ago.'],
    [5, 'Which planet is the hottest?', '🔥 Venus', '🔴 Mars', '🌍 the Earth', 'Venus is the hottest planet, hotter than an oven! Its thick clouds hold the heat in, like a blanket.'],
    [5, 'What covers most of the Earth?', '🌊 water', '🍫 chocolate', '🧀 cheese', 'Most of the Earth is covered in water: the oceans and the seas.'],
    [5, 'Which one is a planet?', '🔴 Mars', '⭐ a star', '☁️ a cloud', 'Mars is a planet. Like the Earth, it goes round the sun.'],
    [6, 'Which planet is closest to the sun?', 'Mercury', 'Neptune', 'Mars', 'Mercury is the closest planet to the sun. A year there lasts only 88 days.'],
    [6, 'What is the giant storm on Jupiter called?', 'The Great Red Spot', 'The Big Blue Puddle', 'The Windy Corner', 'The Great Red Spot is a storm bigger than the whole Earth, and it has been swirling for hundreds of years.'],
    [6, "What are Saturn's rings made of?", 'Ice and rock', 'Gold', 'Rubber bands', "Saturn's rings are billions of bits of ice and rock, from tiny grains to chunks as big as houses."],
    [7, 'What keeps the planets going round the sun?', "The sun's gravity", 'Strong winds', 'Invisible strings', "The sun's gravity pulls on every planet and keeps it moving round in a path called an orbit."],
    [7, 'Could people live on Venus?', 'No, it is far too hot', 'Yes, it is just like Earth', 'Yes, but only at night', 'Venus is hotter than an oven, under thick clouds that hold the heat in, whatever the old stories said.'],
    [7, 'Which planet is farthest from the sun?', 'Neptune', 'Mercury', 'Mars', 'Neptune is the farthest planet. It is so far away that one trip round the sun takes 165 years.'],
    [8, 'Which planet has the strongest winds?', 'Neptune', 'Earth', 'Mercury', 'Neptune is the windiest planet. Its winds blow faster than a jet plane.'],
    [8, 'What is Pluto called now?', 'A dwarf planet', 'A star', 'A moon of Mars', 'Pluto was called a planet until 2006. Now it is called a dwarf planet.'],
    [8, 'Why is Mars red?', 'Its dust is rusty', 'It is very hot', 'It is covered in tomatoes', 'Mars is covered in dust with lots of iron in it, and the iron has gone rusty.'],
    [9, 'Which of these is the right order, out from the sun?', 'Mercury, Venus, Earth, Mars', 'Earth, Mars, Venus, Mercury', 'Venus, Mercury, Mars, Earth', 'The planets in order are Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus and Neptune.'],
    [9, 'How long does the Moon take to go round the Earth?', 'About a month', 'About a day', 'About a year', 'The Moon goes round the Earth about once a month. That is where the word month comes from.'],
    [9, 'What are the four planets closest to the sun made of?', 'Rock', 'Gas', 'Ice cream', 'Mercury, Venus, Earth and Mars are rocky planets. The four farther out are giants made of gas and ice.'],
    [10, 'Why do the outer planets take so long to go round the sun?', 'Their paths are longer, and they move more slowly', 'They are lazy', 'They go backwards', 'Far from the sun its pull is weaker, so the outer planets move more slowly, along much longer paths.'],
    [10, 'Which planet has the most moons we know of?', 'Saturn', 'Earth', 'Mercury', 'Saturn has more moons than any other planet we know of, well over a hundred!'],
    [10, 'Why do we have day and night?', 'The Earth spins round', 'The sun switches off', 'Clouds cover the sun', 'The Earth spins round once a day, so our side faces the sun, then turns away into the night.'],
    [11, 'Which planet spins on its side?', 'Uranus', 'Neptune', 'Saturn', 'Uranus is tipped so far over that it rolls round the sun on its side, maybe after a giant bump long ago.'],
    [11, 'What is a year on a planet?', 'One trip round the sun', 'One spin round', 'One week', 'A year is how long a planet takes to go once round the sun. On Mercury it is 88 days, on Neptune 165 years.'],
    [11, 'Which is the only planet known to have life?', 'The Earth', 'Mars', 'Venus', 'So far, the Earth is the only place in the universe where we know there is life.'],
    [12, 'What are the clouds of Venus made of?', 'Drops of acid', 'Fluffy water vapor', 'Candy floss', 'Venus has thick clouds of sulfuric acid, and its air presses down as hard as the deep sea.'],
    [12, 'Which planet could float in a giant bath?', 'Saturn', 'Earth', 'Mars', 'Saturn is mostly light gases, so it is less dense than water. In a big enough bath, it would float!'],
    [12, 'How long is a day on Jupiter?', 'About 10 hours', 'About 10 days', 'About a year', 'Jupiter spins faster than any other planet, so its day lasts only about 10 hours.'],
    [13, 'Venus takes 243 Earth days to spin round once. What is odd about that?', 'It is longer than its year', 'It is shorter than an hour', 'It is the same as Earth', 'Venus goes round the sun in only 225 Earth days, so one spin takes longer than its whole year.'],
    [13, 'Where is the giant volcano Olympus Mons?', 'On Mars', 'On the Moon', 'In Hawaii', 'Olympus Mons on Mars is about two and a half times as tall as Mount Everest.'],
    [14, 'What is the asteroid belt?', 'Rocks orbiting between Mars and Jupiter', 'A ring round Saturn', 'A belt that astronauts wear', 'Millions of rocky asteroids orbit the sun between Mars and Jupiter.'],
    [14, 'Why do we always see the same side of the Moon?', 'It spins once for each trip round the Earth', 'It does not spin at all', 'The other side is too dark', 'The Moon turns once each time it goes round the Earth, so the same side always faces us.'],
  ];
  const ROCKETS = [
    [3, 'Which one can fly up into space?', '🚀 a rocket', '🚲 a bicycle', '🐢 a turtle', 'A rocket is so powerful that it can zoom all the way up into space.'],
    [3, 'Where does a rocket go?', '🌌 up into space', '🌊 under the sea', '🏠 into a house', 'Rockets blast off and fly all the way up into space.'],
    [3, 'What comes out of the bottom of a rocket?', '🔥 fire and hot gas', '💧 water', '🎈 balloons', 'A rocket pushes hot gas out of the bottom, and that pushes the rocket up.'],
    [4, 'What does a rocket need to go?', '⛽ fuel', '🍦 ice cream', '🎵 music', 'Rockets burn lots and lots of fuel to blast off.'],
    [4, 'What is at the very top of a rocket?', '🔺 a pointy nose cone', '⚽ a ball', '🎩 a top hat', 'A pointy nose cone at the top helps the rocket slice through the air.'],
    [4, 'What do we count before a rocket blasts off?', '🔢 numbers', '🔤 letters', '🎨 colors', 'Ten, nine, eight, seven, six, five, four, three, two, one, blast off!'],
    [5, 'Why do rockets have fins?', '🐟 to fly straight', '🎀 to look pretty', '👋 to wave goodbye', 'Fins at the bottom keep a rocket pointing the right way, like the feathers on an arrow.'],
    [5, 'Where is there no air to breathe?', '🌌 in space', '🏡 at home', '🌳 in the park', 'Space has no air at all, so astronauts take their own air with them.'],
    [5, 'Where did astronauts walk in 1969?', '🌙 on the Moon', '☀️ on the sun', '⭐ on a star', 'In 1969, astronauts walked on the Moon for the very first time.'],
    [6, 'What pushes a rocket up?', 'Hot gas rushing out of the bottom', 'The wind', 'Springs on the launch pad', 'The engines push hot gas down, and the gas pushes the rocket up. Every push has an equal push back.'],
    [6, 'Why do rockets carry their own oxygen?', 'Space has no air', 'To make bubbles', 'To keep them cool', 'Fuel needs oxygen to burn, and space has no air, so rockets carry their own.'],
    [6, 'What do we call a person who travels into space?', 'An astronaut', 'A gardener', 'A lifeguard', 'Astronauts train for years before they fly into space.'],
    [7, 'For a rocket to lift off, its push must be bigger than…', 'its weight', 'its color', 'its name', 'The upward push, called thrust, must beat the pull of gravity on the rocket, which is its weight.'],
    [7, 'Which mission first landed people on the Moon?', 'Apollo 11', 'Moonship 1', 'Star Rider 5', 'Apollo 11 landed on the Moon in July 1969.'],
    [7, 'What is the pointy top of a rocket called?', 'The nose cone', 'The hat', 'The beak', 'The pointy nose cone helps the rocket push through the air smoothly.'],
    [8, 'Who were the first two people to walk on the Moon?', 'Neil Armstrong and Buzz Aldrin', 'Isaac Newton and Albert Einstein', 'Michael Collins and Neil Armstrong', 'Neil Armstrong and Buzz Aldrin walked on the Moon, while Michael Collins flew round it, waiting for them.'],
    [8, 'Why do rockets drop parts as they climb?', 'Empty fuel tanks are extra weight', 'To feed the fish', 'To make room for snacks', 'Each empty stage is dropped, so the rest of the rocket is lighter and can go faster.'],
    [9, 'Every action has an equal and opposite…', 'reaction', 'question', 'rocket', "That is Newton's third law. A rocket pushes gas down, so the gas pushes the rocket up."],
    [9, 'What did Michael Collins do on Apollo 11?', 'Flew round the Moon', 'Walked on the Moon', 'Stayed at home', 'Michael Collins flew the command ship round and round the Moon, while his friends walked on it.'],
    [9, 'Why do astronauts float inside a space station?', 'They and the station are falling together', 'There is no gravity in space', 'The air holds them up', 'Gravity is still there, but the station and the astronauts fall round the Earth together, so they float.'],
    [10, "About how fast must a rocket go to escape the Earth's gravity?", 'About 11 kilometers a second', 'About 11 kilometers an hour', 'About 11 meters a second', 'That is called escape speed: about 11 kilometers every second, more than thirty times as fast as sound.'],
    [10, 'Why is a rocket long and thin, with a pointy nose?', 'To slip through the air easily', 'To fit in a pocket', 'To write in the sky', 'A long, thin shape with a pointy nose cone pushes through the air with less drag.'],
    [11, 'Why do rockets often launch towards the east?', "To get a push from the Earth's spin", 'To follow the sunrise', 'To dodge the wind', 'The Earth spins towards the east, so launching that way gives a rocket a free head start.'],
    [11, 'Why does a spacecraft get red hot when it comes back to Earth?', 'It squashes the air in front of it', 'The sun is closer', 'Its engines are on', 'Coming back very fast, the craft squashes the air in front of it, and squashed air gets very hot.'],
    [12, 'What is an orbit, for a spacecraft?', 'Falling round a planet without hitting it', 'Parking in space', 'Flying with its engines always on', 'In orbit, a craft goes so fast sideways that as it falls, the Earth curves away beneath it.'],
    [12, 'Which force must a rocket beat to climb to space?', 'Gravity', 'Magnetism', 'Friction only', 'Gravity pulls the rocket down, so its engines must push harder than that pull to climb.'],
    [13, 'Why does a rocket go faster and faster as it burns its fuel?', 'It gets lighter', 'The air gets thicker', 'Its fins grow', 'As fuel burns away the rocket gets lighter, so the same push makes it go faster and faster.'],
    [13, 'What did Apollo 11 bring back from the Moon?', 'Moon rocks and dust', 'Moon cheese', 'A bag of moon sweets', 'The astronauts brought back about 21 kilograms of moon rock and dust for scientists to study.'],
    [14, 'Why is it easier to take off from the Moon than from the Earth?', 'Its gravity is much weaker', 'It has no wind', 'It spins faster', "The Moon's gravity is about one sixth of the Earth's, so a much smaller rocket can lift off from it."],
    [14, 'Why do rockets carry oxygen, when jet planes do not?', 'Jets take oxygen from the air', 'Jets burn water', 'Jets have no engines', 'Jet engines breathe in oxygen from the air around them, but in space there is none, so rockets carry their own.'],
  ];
  const TOPICS = { light: LIGHT, stars: STARS, planets: PLANETS, rockets: ROCKETS, space: STARS.concat(PLANETS, ROCKETS) };
  // Science Lab's questions that belong to a topic: by a word in the question or its answer ('the Sun' with its
  // capital is the star; 'in the sun' is only sunshine), each in one of Chapter 2's three where it can be
  const aboutStars = q => (/\b(?:stars?|constellations?)\b/i.test(q[1]) || /\bthe Sun\b/.test(q[1]) || /\b(?:sun|stars?)\b/i.test(q[2])) && !/\bplanets?\b|around the Sun|\bmoon\b/i.test(q[1]);
  const aboutPlanets = q => /\b(?:planets?|moon|moonlight|solar system)\b/i.test(q[1] + ' ' + q[2]) || /around the Sun/i.test(q[1]);
  const aboutRockets = q => /\b(?:rockets?|gravity|astronauts?|launch)\b/i.test(q[1] + ' ' + q[2]);
  const ON_TOPIC = {
    light: /\b(light|lightning|electric\w*|bulb|battery|circuit|conductor|photon|shadow|glow\w*|moonlight|laser)\b/i,
    stars: aboutStars, planets: aboutPlanets, rockets: aboutRockets, space: q => aboutStars(q) || aboutPlanets(q) || aboutRockets(q),
  };

  /** Science Lab's questions that are about a topic, by what they ask or answer (quizgames.js); none with a
   *  picture newer than the tablet is known to have. */
  const NEWER = /[\u{1FA70}-\u{1FAFF}]/u;
  function borrowed(topic) {
    const g = games(), test = ON_TOPIC[topic];
    if (!g || !Array.isArray(g.SCIENCE) || !test) return [];
    const about = typeof test === 'function' ? test : q => test.test(q[1]) || test.test(q[2]);
    return g.SCIENCE.filter(q => Array.isArray(q) && q.length >= 6 && about(q) && !q.some(x => NEWER.test(String(x))));
  }
  /** Three questions about a topic for this level: [{ level, ask, right, choices, why, pics }]. */
  function sciences(level, rng, topic) {
    rng = typeof rng === 'function' ? rng : Math.random;
    const L = levelOf(level);
    const bank = (TOPICS[topic] || LIGHT).concat(borrowed(TOPICS[topic] ? topic : 'light'));
    const seen = new Set();
    const all = bank.filter(q => { if (seen.has(q[1])) return false; seen.add(q[1]); return true; });
    let pool = all.filter(q => q[0] <= L && q[0] >= L - 2);
    if (pool.length < 3) pool = all.filter(q => q[0] <= L).sort((a, b) => b[0] - a[0]).slice(0, 6);
    return shuffled(pool, rng).slice(0, 3).map(([lv, ask, right, w1, w2, why]) => {
      const choices = shuffled([right, w1, w2], rng);
      return { level: lv, ask, right, choices, why, pics: choices.every(c => /^[^\w\s]/.test(c)) };
    });
  }

  return { spoken, shown, signs, counts, sciences, ROUTES, SIMILAR, CLUE, RIDDLE, THINGS, LIGHT, STARS, PLANETS, ROCKETS, TOPICS, readTier, countTier, _borrowed: borrowed };
})();
if (typeof window !== 'undefined') window.QuestLessons = QuestLessons;

// ==================================================================================================
// The lessons on the page.
// ==================================================================================================
(function () {
  'use strict';
  if (typeof window === 'undefined') return;
  window.QuestMinis = window.QuestMinis || {};
  const Q = QuestLessons;
  const esc = text => String(text == null ? '' : text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const noPicture = text => text.replace(/^[^\w\s]+\s/, '');
  const PRAISE = ['Splendid!', 'Jolly good!', 'Marvellous!', 'Top hole!', 'Spot on!', 'Bravo!', 'Well done, agent!', 'Quite right!', 'Capital!', 'Excellent work!'];
  const FRIENDS = { nessie: 'Nessie', bigfoot: 'Bigfoot', mothman: 'Mothman' };

  /** What every lesson shares: the place behind it, the question at the top, the friend, the voice, and three rounds. */
  function lesson(host, o, kind, title) {
    o = o || {};
    const say = typeof o.say === 'function' ? o.say : () => Promise.resolve(true);
    const alive = typeof o.alive === 'function' ? o.alive : () => true;
    const rng = typeof o.rng === 'function' ? o.rng : Math.random;
    host.innerHTML = `
      <div class="qm-lesson qm-lesson-${kind}">
        <canvas class="qm-lesson-scene" aria-hidden="true"></canvas>
        <div class="qm-lesson-top">
          <div class="qm-lesson-dots" aria-hidden="true"><i></i><i></i><i></i></div>
          <div class="qm-lesson-ask"><span class="qm-lesson-pic" aria-hidden="true"></span><b></b></div>
          <button type="button" class="qm-lesson-again" aria-label="Say it again">🔊</button>
        </div>
        <div class="qm-lesson-play"></div>
        <div class="qm-lesson-say" aria-live="polite"></div>
        <div class="qm-lesson-title">${esc(title)}</div>
      </div>`;
    const root = host.querySelector('.qm-lesson');
    const me = {
      root, rng, say, o,
      play: root.querySelector('.qm-lesson-play'),
      line: root.querySelector('.qm-lesson-say'),
      gone: () => !alive() || !document.body.contains(root),
      praise: (() => { let deck = []; return () => { if (!deck.length) deck = PRAISE.slice().sort(() => rng() - 0.5); return deck.pop(); }; })(),
      sound: right => { try { if (o.sound) o.sound(right); } catch (e) { /* quiet */ } },
      pop: () => { try { if (o.pop) o.pop(); } catch (e) { /* quiet */ } },
      ahead: lines => { try { if (o.ahead) o.ahead(lines.filter(l => typeof l === 'string' && l.length <= 220)); } catch (e) { /* said when needed */ } },
      friend: FRIENDS[o.friend] || (window.CryptidFriends && o.friend && CryptidFriends.byId(o.friend) ? CryptidFriends.byId(o.friend).short : '') || '',
    };
    /** Say it, and leave it written; with the voice off there is still time to read it. */
    me.tell = async (text, least) => {
      if (me.gone()) return false;
      me.line.textContent = Q.shown(text);
      const began = Date.now();
      const said = await say(text);
      const left = (least || 0) - (Date.now() - began);
      if (left > 0 && !me.gone()) await wait(left);
      return said;
    };
    me.asking = (text, pic) => {
      root.querySelector('.qm-lesson-ask b').textContent = text;
      const p = root.querySelector('.qm-lesson-pic');
      p.textContent = pic || ''; p.hidden = !pic;
    };
    me.dots = round => root.querySelectorAll('.qm-lesson-dots i').forEach((d, i) => { d.className = i < round ? 'done' : (i === round ? 'here' : ''); });
    // the place, painted once behind it all (Cryptid Corner's own places)
    me.paint = () => {
      const cv = root.querySelector('.qm-lesson-scene'), box = root.getBoundingClientRect();
      const w = Math.max(200, Math.round(box.width)), h = Math.max(200, Math.round(box.height));
      cv.width = w; cv.height = h;
      const c = cv.getContext('2d');
      try {
        const S = window.Cryptid && Cryptid.scene;
        if (!S) throw new Error('no places');
        const art = document.createElement('canvas'); art.width = S.W; art.height = S.H;
        S.back(art.getContext('2d'), o.place || 'forest', o.when || 'afternoon');
        S.front(art.getContext('2d'), o.place || 'forest', o.when || 'afternoon', 0);
        const k = Math.max(w / S.W, h / S.H);
        c.drawImage(art, (w - S.W * k) / 2, (h - S.H * k) / 2, S.W * k, S.H * k);
      } catch (e) {
        const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2c3e50'); g.addColorStop(1, '#1b2028'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      }
    };
    me.paint();
    /** One round: lay out the choices, ask, and wait for the right one. Resolves { first, helped }, or null when the player left. */
    me.round = (r, opts) => new Promise(done => {
      let misses = 0, finished = false, helped = false;
      const buttons = [...me.play.querySelectorAll('[data-choice]')];
      const again = root.querySelector('.qm-lesson-again');
      const sayAgain = () => { if (!finished && !me.gone()) { me.pop(); me.tell(r.say); } };
      again.onclick = sayAgain;
      const guard = setInterval(() => { if (me.gone()) { clearInterval(guard); if (!finished) { finished = true; done(null); } } }, 400);
      buttons.forEach(b => b.addEventListener('click', async () => {
        if (finished || b.disabled || me.gone()) return;
        if (opts.isRight(b)) {
          finished = true;
          clearInterval(guard);
          buttons.forEach(x => { x.disabled = true; if (x !== b) x.classList.add('dim'); });
          b.classList.add('right'); b.classList.remove('glow');
          me.sound(true);
          if (opts.onRight) opts.onRight(b);
          await me.tell(opts.praise, 1300);
          done(me.gone() ? null : { first: misses === 0, helped });
          return;
        }
        misses += 1;
        me.sound(false);
        b.classList.add('wrong');
        if (opts.keep !== true) b.disabled = true;
        await me.tell(opts.onWrong(b), 700);
        b.classList.remove('wrong');
        if (misses >= 2 && !helped && !finished) {         // after two: the right one glows, and help is said
          helped = true;
          const right = buttons.find(x => opts.isRight(x));
          if (right) right.classList.add('glow');
          if (opts.help) await me.tell(opts.help);
        }
      }));
      me.tell(r.say);
    });
    /** Three rounds, then the result. */
    me.run = async (list, show) => {
      const lines = [];
      list.forEach(r => { lines.push(r.say, r.help, r.praiseFull); Object.values(r.wrong || {}).forEach(l => lines.push(l)); });
      me.ahead(lines);
      let firsts = 0, helps = 0;
      for (let i = 0; i < list.length; i++) {
        if (me.gone()) return { done: false };
        me.dots(i);
        const got = await show(list[i], i);
        if (!got) return { done: false };
        if (got.first) firsts += 1;
        if (got.helped) helps += 1;
        await wait(250);
      }
      me.dots(list.length);
      const score = Math.round(100 * (firsts + 0.5 * (list.length - firsts - helps) + 0.25 * helps) / list.length);
      return { done: true, first: firsts === list.length, tries: list.length, score: Math.max(10, Math.min(100, score)) };
    };
    return me;
  }

  // ---- read: the signposts ----
  window.QuestMinis.read = function (host, o) {
    const me = lesson(host, o, 'read', '📍 Read the signs');
    const place = (o && o.data && o.data.sign) || 'forest';
    const list = Q.signs(o && o.level, me.rng, place);
    list.forEach((r, i) => { r.praiseFull = `${me.praise()} ${i === list.length - 1 ? `This way to the ${r.word}!` : 'On we go!'}`; });
    return me.run(list, (r, i) => {
      me.asking(r.ask === 'Which sign says…' ? 'Which sign says it?' : r.ask, r.showPic ? r.pic : '');
      me.play.innerHTML = `
        <div class="qm-lesson-post t${r.tier}">
          <div class="qm-lesson-pole" aria-hidden="true"></div>
          ${r.signs.map((s, j) => `<button type="button" class="qm-lesson-sign ${j % 2 ? 'to-left' : 'to-right'}" data-choice data-right="${s.right ? 1 : 0}" data-text="${esc(s.text)}"><span>${esc(s.text)}</span></button>`).join('')}
        </div>`;
      return me.round(r, {
        isRight: b => b.dataset.right === '1',
        onWrong: b => r.wrong[b.dataset.text] || 'Not that way. Try again.',
        help: r.help,
        praise: r.praiseFull,
        onRight: b => { b.classList.add('go'); },
      });
    });
  };

  // ---- count: find the friend by counting ----
  const thing = (pic, cls, look) => (look ? `<span class="qm-lesson-${look} ${cls || ''}" aria-hidden="true"></span>`
    : (pic ? `<span class="qm-lesson-thing ${cls || ''}" aria-hidden="true">${pic}</span>` : `<span class="qm-lesson-bubble ${cls || ''}" aria-hidden="true"></span>`));
  window.QuestMinis.count = function (host, o) {
    const me = lesson(host, o, 'count', '🔢 Count to find them');
    const kind = (o && o.data && o.data.things) || 'bubbles';
    const t = Q.THINGS[kind] || Q.THINGS.bubbles;
    const list = Q.counts(o && o.level, me.rng, kind, me.friend || '');
    if (t.friend) me.root.classList.add('on-' + kind);
    list.forEach(r => { r.wrong = {}; (r.choices || []).forEach(n => { if (n !== r.answer) r.wrong[n] = `Not ${String(n).replace('-', 'minus ')}. ${r.type === 'count' ? 'Tap each one and count.' : 'Try again.'}`; }); r.help = r.type === 'patch' ? 'Count each patch. Here it is!' : `It is ${String(r.answer).replace('-', 'minus ')}.`; r.praiseFull = `${me.praise()} ${r.praise}`; });
    return me.run(list, r => {
      me.asking(r.ask, '');
      const numbers = choices => `<div class="qm-lesson-numbers n${choices.length}">${choices.map(n => `<button type="button" class="qm-lesson-number" data-choice data-n="${n}">${String(n).replace('-', '−')}</button>`).join('')}</div>`;
      const field = (n, cls) => Array.from({ length: n }, () => thing(t.pic, cls, t.look)).join('');
      if (r.type === 'count') {
        me.play.innerHTML = `<div class="qm-lesson-pond"><div class="qm-lesson-field">${Array.from({ length: r.n }, () => `<button type="button" class="qm-lesson-tap" data-thing>${thing(t.pic, '', t.look)}<i></i></button>`).join('')}</div></div>${numbers(r.choices)}`;
        let counted = 0;
        me.play.querySelectorAll('[data-thing]').forEach(el => el.addEventListener('click', () => {
          if (el.classList.contains('counted') || me.gone()) return;
          counted += 1;
          el.classList.add('counted');
          el.querySelector('i').textContent = counted;
          me.pop();
          me.line.textContent = String(counted);
          me.say(String(counted));
        }));
      } else if (r.type === 'patch') {
        me.play.innerHTML = `<div class="qm-lesson-patches">${r.patches.map((n, j) => `<button type="button" class="qm-lesson-patch" data-choice data-n="${j}" aria-label="Patch ${j + 1}"><span class="qm-lesson-cluster">${field(n)}</span><b class="qm-lesson-found"></b></button>`).join('')}</div>`;
      } else if (r.type === 'add') {
        me.play.innerHTML = `<div class="qm-lesson-pond two"><div class="qm-lesson-field">${field(r.a)}</div><span class="qm-lesson-sign-op">+</span><div class="qm-lesson-field">${field(r.b)}</div></div>${numbers(r.choices)}`;
      } else if (r.type === 'sub') {
        me.play.innerHTML = `<div class="qm-lesson-pond"><div class="qm-lesson-field">${field(r.a - r.b)}${field(r.b, 'gone')}</div></div>${numbers(r.choices)}`;
      } else if (r.type === 'times') {
        me.play.innerHTML = `<div class="qm-lesson-pond rows">${Array.from({ length: r.a }, () => `<div class="qm-lesson-row">${kind === 'bubbles' ? '<span class="qm-lesson-thing" aria-hidden="true">🐟</span>' : (t.row ? `<span class="qm-lesson-thing" aria-hidden="true">${t.row}</span>` : '')}${field(r.b, 'small')}</div>`).join('')}</div>${numbers(r.choices)}`;
      } else {
        me.play.innerHTML = `<div class="qm-lesson-pond sum"><div class="qm-lesson-sum">${esc(r.text)}</div></div>${numbers(r.choices)}`;
      }
      return me.round(r, {
        isRight: b => (r.type === 'patch' ? Number(b.dataset.n) === r.at : Number(b.dataset.n) === r.answer),
        onWrong: b => (r.type === 'patch' ? `Not that patch. Count its ${t.many} again.` : r.wrong[b.dataset.n] || 'Try again.'),
        help: r.help,
        praise: r.praiseFull,
        onRight: b => { if (r.type === 'patch') { const f = b.querySelector('.qm-lesson-found'); if (f) f.textContent = t.found || (me.friend === 'Nessie' || !me.friend ? '🦕' : '👀'); } },
      });
    });
  };

  // ---- science: three questions ----
  window.QuestMinis.science = function (host, o) {
    const me = lesson(host, o, 'science', '🔬 A science question');
    const topic = (o && o.data && o.data.topic) || 'light';
    const list = Q.sciences(o && o.level, me.rng, topic);
    list.forEach(r => {
      r.say = !/…$/.test(r.ask) ? r.ask : (/breaks…$/.test(r.ask) ? r.ask.replace(/…$/, ', what happens?') : (/ (a|an)…$/.test(r.ask) ? r.ask.replace(/ (a|an)…$/, ' what?') : r.ask.replace(/…$/, ' what?')));
      r.wrong = {};
      r.choices.forEach(c => { if (c !== r.right) r.wrong[c] = `Not ${noPicture(c)}. Try another one.`; });
      r.help = `It is ${noPicture(r.right)}.`;
      r.praiseFull = `${me.praise()} ${r.why}`;
    });
    return me.run(list, r => {
      me.asking(r.ask, '');
      me.play.innerHTML = `<div class="qm-lesson-answers ${r.pics ? 'pics' : 'words'}">${r.choices.map(c => {
        const pic = r.pics ? c.split(' ')[0] : '';
        return `<button type="button" class="qm-lesson-answer" data-choice data-answer="${esc(c)}">${pic ? `<span aria-hidden="true">${pic}</span>` : ''}<b>${esc(r.pics ? noPicture(c) : c)}</b></button>`;
      }).join('')}</div>`;
      return me.round(r, {
        isRight: b => b.dataset.answer === r.right,
        onWrong: b => r.wrong[b.dataset.answer] || 'Try another one.',
        help: r.help,
        praise: r.praiseFull,
      });
    });
  };
})();
