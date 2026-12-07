/* OmniDex questlessons.js — Cryptid Quest: the short lessons on the way.
 *
 *   QuestMinis.read(host, o)      the path splits three times: read the signposts (o.data.sign: where to)
 *   QuestMinis.count(host, o)     a friend is hiding: count to find it (o.data.things: 'bubbles', 'fish'...)
 *   QuestMinis.science(host, o)   three questions about a topic (o.data.topic: 'light')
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
  };
  // letters a first-sounds game starts with (quizgames.js), and the ones a small ear mixes up
  const FIRST = 'bmstpdfhclrnwgkjv'.split('');
  const ALIKE = ['bp', 'bd', 'dt', 'gk', 'cg', 'fv', 'sz', 'mn', 'jg', 'wr', 'lr', 'wy', 'aeiou'];
  const sameSound = (a, b) => { const g = games(); return g && g.sameSound ? g.sameSound(a, b) : (a === b || ('ckq'.includes(a) && 'ckq'.includes(b))); };
  const alike = (a, b) => { const g = games(); return g && g.alike ? g.alike(a, b) : ALIKE.some(group => group.includes(a) && group.includes(b)); };
  const readTier = L => (L <= 4 ? 1 : (L === 5 ? 2 : (L <= 7 ? 3 : (L <= 9 ? 4 : 5))));

  /** Three signposts on the way to a place: [{ tier, word, pic, ask, say, signs: [{ text, right }], wrong: { text: line }, help }]. */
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
        say = `Find the letter ${letter.toUpperCase()}. ${letter.toUpperCase()} is for ${word}.`;
        others.forEach(ch => { wrong[show(ch)] = `That is the letter ${ch.toUpperCase()}. Find the letter ${letter.toUpperCase()}, for ${word}.`; });
        help = `Here it is. ${letter.toUpperCase()} is for ${word}.`;
      } else if (tier === 2) {                         // a word: its first letter tells
        const letter = word.charAt(0);
        const others = shuffled(ELSEWHERE.filter(w => w !== word && !sameSound(w.charAt(0), letter) && !alike(w.charAt(0), letter)), rng).slice(0, many - 1);
        signsOut = shuffled([word].concat(others), rng).map(w => ({ text: w, right: w === word }));
        ask = 'Which sign says…';
        say = `Which sign says ${word}? ${cap(word)} starts with the letter ${letter.toUpperCase()}.`;
        others.forEach(w => { wrong[w] = `That sign says ${w}. Look for the word that starts with ${letter.toUpperCase()}.`; });
        help = `This sign says ${word}. This way!`;
      } else if (tier === 3) {                         // a word among words that start the same
        const others = shuffled(SIMILAR[word] || ELSEWHERE.filter(w => w !== word), rng).slice(0, many - 1);
        signsOut = shuffled([word].concat(others), rng).map(w => ({ text: w, right: w === word }));
        ask = 'Which sign says…';
        say = `Which sign says ${word}?`;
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
  };
  const ACTS = { bubbles: ['blew', 'popped'], fish: ['swam up', 'swam away'], ducks: ['paddled up', 'flew away'], stars: ['came out', 'went behind a cloud'],
    acorns: ['fell down', 'rolled away'], lanterns: ['were lit', 'went out'], footprints: ['were left in the mud', 'were washed away'] };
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
    const who = friend || 'Nessie';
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
        const ask = `${who} ${up} ${n} ${word(n)}. Which patch is ${who} under?`;
        return { type, patches: picked, at, answer: at, n, ask, say: ask, praise: `Yes! ${n} ${word(n)}. There ${who === 'Nessie' ? 'she' : 'it'} is!` };
      }
      if (type === 'add') {
        const a = L <= 6 ? between(2, 9, rng) : between(6, 15, rng), b = L <= 6 ? between(1, 9, rng) : between(4, 12, rng), n = a + b;
        const ask = `${who} ${up} ${a} ${word(a)}, and then ${b} more. How many altogether?`;
        return { type, a, b, answer: n, choices: numbers3(n, rng), ask, say: ask, praise: `Yes! ${a} and ${b} make ${n}.` };
      }
      if (type === 'sub') {
        const a = between(8, L <= 7 ? 18 : 30, rng), b = between(2, a - 2, rng), n = a - b;
        const ask = `There were ${a} ${t.many}. ${b} ${away}. How many are left?`;
        return { type, a, b, answer: n, choices: numbers3(n, rng), ask, say: ask, praise: `Yes! ${a} take away ${b} leaves ${n}.` };
      }
      if (type === 'times') {
        const a = between(2, 5, rng), b = between(2, 6, rng), n = a * b;
        const ask = kind === 'bubbles' ? `There are ${a} little fish, and each one blew ${b} bubbles. How many bubbles in all?`
          : `There are ${a} rows, and each row has ${b} ${t.many}. How many ${t.many} in all?`;
        return { type, a, b, answer: n, choices: numbers3(n, rng), ask, say: ask, praise: `Yes! ${a} lots of ${b} make ${n}.` };
      }
      // a sum, as Number Flight makes them for this level
      const g = games();
      let q = g && g.sum ? g.sum(L) : null;
      for (let guard = 0; q && !Number.isInteger(q.answer) && guard < 20; guard++) q = g.sum(L);
      if (!q || !Number.isInteger(q.answer)) { const a = between(12, 60, rng), b = between(3, 9, rng); q = { text: `${a} × ${b}`, answer: a * b }; }
      const wrongs = g && g.decoys ? g.decoys(q) : [q.answer + 1, q.answer - 1, q.answer + 10];
      const text = q.text + (/[=?]/.test(q.text) ? '' : ' = ?');
      return { type: 'sum', text, answer: q.answer, signed: !!q.signed, choices: shuffled([q.answer].concat(wrongs.slice(0, 3)), rng),
        ask: `${who} bubbles up a sum: ${text}`, say: `${who} bubbles up a sum. Work it out!`, praise: `Yes! It is ${String(q.answer).replace('-', 'minus ')}.` };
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
  const TOPICS = { light: LIGHT };
  const ON_TOPIC = { light: /\b(light|lightning|electric\w*|bulb|battery|circuit|conductor|photon|shadow|glow\w*|moonlight|laser)\b/i };

  /** Science Lab's questions that are about a topic, by what they ask or answer (quizgames.js); none with a
   *  picture newer than the tablet is known to have. */
  const NEWER = /[\u{1FA70}-\u{1FAFF}]/u;
  function borrowed(topic) {
    const g = games(), test = ON_TOPIC[topic];
    if (!g || !Array.isArray(g.SCIENCE) || !test) return [];
    return g.SCIENCE.filter(q => Array.isArray(q) && q.length >= 6 && (test.test(q[1]) || test.test(q[2])) && !q.some(x => NEWER.test(String(x))));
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

  return { signs, counts, sciences, ROUTES, SIMILAR, CLUE, RIDDLE, THINGS, LIGHT, readTier, countTier, _borrowed: borrowed };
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
      me.line.textContent = text;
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
  const thing = (pic, cls) => (pic ? `<span class="qm-lesson-thing ${cls || ''}" aria-hidden="true">${pic}</span>` : `<span class="qm-lesson-bubble ${cls || ''}" aria-hidden="true"></span>`);
  window.QuestMinis.count = function (host, o) {
    const me = lesson(host, o, 'count', '🔢 Count to find them');
    const kind = (o && o.data && o.data.things) || 'bubbles';
    const t = Q.THINGS[kind] || Q.THINGS.bubbles;
    const list = Q.counts(o && o.level, me.rng, kind, me.friend || 'Nessie');
    list.forEach(r => { r.wrong = {}; (r.choices || []).forEach(n => { if (n !== r.answer) r.wrong[n] = `Not ${String(n).replace('-', 'minus ')}. ${r.type === 'count' ? 'Tap each one and count.' : 'Try again.'}`; }); r.help = r.type === 'patch' ? 'Count each patch. Here it is!' : `It is ${String(r.answer).replace('-', 'minus ')}.`; r.praiseFull = `${me.praise()} ${r.praise}`; });
    return me.run(list, r => {
      me.asking(r.ask, '');
      const numbers = choices => `<div class="qm-lesson-numbers n${choices.length}">${choices.map(n => `<button type="button" class="qm-lesson-number" data-choice data-n="${n}">${String(n).replace('-', '−')}</button>`).join('')}</div>`;
      const field = (n, cls) => Array.from({ length: n }, () => thing(t.pic, cls)).join('');
      if (r.type === 'count') {
        me.play.innerHTML = `<div class="qm-lesson-pond"><div class="qm-lesson-field">${Array.from({ length: r.n }, () => `<button type="button" class="qm-lesson-tap" data-thing>${thing(t.pic)}<i></i></button>`).join('')}</div></div>${numbers(r.choices)}`;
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
        me.play.innerHTML = `<div class="qm-lesson-pond rows">${Array.from({ length: r.a }, () => `<div class="qm-lesson-row">${kind === 'bubbles' ? '<span class="qm-lesson-thing" aria-hidden="true">🐟</span>' : ''}${field(r.b, 'small')}</div>`).join('')}</div>${numbers(r.choices)}`;
      } else {
        me.play.innerHTML = `<div class="qm-lesson-pond sum"><div class="qm-lesson-sum">${esc(r.text)}</div></div>${numbers(r.choices)}`;
      }
      return me.round(r, {
        isRight: b => (r.type === 'patch' ? Number(b.dataset.n) === r.at : Number(b.dataset.n) === r.answer),
        onWrong: b => (r.type === 'patch' ? `Not that patch. Count its ${t.many} again.` : r.wrong[b.dataset.n] || 'Try again.'),
        help: r.help,
        praise: r.praiseFull,
        onRight: b => { if (r.type === 'patch') { const f = b.querySelector('.qm-lesson-found'); if (f) f.textContent = me.friend === 'Nessie' || !me.friend ? '🦕' : '👀'; } },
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
