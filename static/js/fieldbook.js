/* OmniDex fieldbook.js: Field Guide, everything it knows and the rounds each level deals. Runs in a
 * browser and under Node (tests).
 *
 *   Living things   who eats plants, who eats meat and who eats both; food chains from the sun up;
 *                   producers, consumers and decomposers; what happens when one link is gone; the energy
 *                   pyramid; teeth and eyes as clues to what an animal eats
 *   Rocks & metals  panning for gold; cracking a geode; the rock that floats; the three kinds of rock and
 *                   how each is made; the rock cycle; the Mohs scale of hardness; gold, silver, platinum,
 *                   copper and iron; fool's gold and the streak test
 *
 * A round is plain data: what is asked, its choices and its one right answer, with the reason said after
 * it. The screen (fieldguide.js) draws it. The tests deal thousands of games at every level and check
 * each round against facts of their own.
 *
 * Levels come in five bands (3, 5, 7, 9, 11): pictures and spoken words for the youngest, then the real
 * words (herbivore, igneous, Mohs) and the reasons behind them.
 */
(function () {
  'use strict';

  const BANDS = [3, 5, 7, 9, 11];
  const band = level => BANDS.filter(b => b <= level).pop() || 3;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const plainOne = s => s.replace(/^(a|an) /, 'the ');

  // ==========================================================================================
  // Living things
  // ==========================================================================================
  // id, with its article, plural, what it eats ('plant' | 'meat' | 'both'), its picture, the lowest level
  // it is sorted at, where its eyes are ('side': a plant-eater watching all round; 'front': a hunter
  // judging how far to pounce; '': not asked), the foods it is shown with, and what it eats, said.
  const ANIMALS = [
    ['rabbit', 'a rabbit', 'rabbits', 'plant', '🐇', 3, 'side', ['grass', 'carrot'], 'Rabbits nibble grass, clover and leafy plants.'],
    ['deer', 'a deer', 'deer', 'plant', '🦌', 3, 'side', ['leaves', 'acorn', 'grass'], 'Deer eat leaves, twigs, grass and acorns.'],
    ['cow', 'a cow', 'cows', 'plant', '🐄', 3, 'side', ['grass'], 'Cows eat grass all day, then chew it all over again later.'],
    ['horse', 'a horse', 'horses', 'plant', '🐎', 3, 'side', ['grass', 'apple', 'carrot'], 'Horses graze on grass and hay, and love an apple.'],
    ['giraffe', 'a giraffe', 'giraffes', 'plant', '🦒', 3, 'side', ['leaves'], 'Giraffes stretch up to eat the leaves at the tops of trees.'],
    ['elephant', 'an elephant', 'elephants', 'plant', '🐘', 3, '', ['grass', 'leaves', 'apple'], 'Elephants eat grass, leaves, bark and fruit, nearly all day long.'],
    ['koala', 'a koala', 'koalas', 'plant', '🐨', 3, '', ['leaves'], 'Koalas eat the leaves of eucalyptus trees, and almost nothing else.'],
    ['caterpillar', 'a caterpillar', 'caterpillars', 'plant', '🐛', 3, '', ['leaves'], 'Caterpillars munch leaves, and grow fast doing it.'],
    ['sheep', 'a sheep', 'sheep', 'plant', '🐑', 3, 'side', ['grass'], 'Sheep graze on grass and clover.'],
    ['zebra', 'a zebra', 'zebras', 'plant', '🦓', 3, 'side', ['grass'], 'Zebras graze on the grass of the African plains.'],
    ['kangaroo', 'a kangaroo', 'kangaroos', 'plant', '🦘', 5, 'side', ['grass'], 'Kangaroos graze on grass and leaves.'],
    ['goat', 'a goat', 'goats', 'plant', '🐐', 5, 'side', ['grass', 'leaves'], 'Goats eat grass, leaves and twigs.'],
    ['bee', 'a bee', 'bees', 'plant', '🐝', 5, '', ['flowers'], 'Bees drink nectar from flowers and eat their pollen.'],
    ['butterfly', 'a butterfly', 'butterflies', 'plant', '🦋', 5, '', ['flowers'], 'Butterflies sip sweet nectar from flowers.'],
    ['lion', 'a lion', 'lions', 'meat', '🦁', 3, 'front', ['zebra'], 'Lions hunt zebras, antelopes and buffalo.'],
    ['tiger', 'a tiger', 'tigers', 'meat', '🐅', 3, 'front', ['deer'], 'Tigers hunt deer and wild pigs.'],
    ['wolf', 'a wolf', 'wolves', 'meat', '🐺', 3, 'front', ['deer'], 'Wolves hunt deer and elk together, in packs.'],
    ['shark', 'a shark', 'sharks', 'meat', '🦈', 3, '', ['fish', 'seal'], 'Sharks eat fish, squid and seals.'],
    ['owl', 'an owl', 'owls', 'meat', '🦉', 3, 'front', ['mouse'], 'Owls hunt mice and other small animals at night.'],
    ['crocodile', 'a crocodile', 'crocodiles', 'meat', '🐊', 3, '', ['fish', 'zebra'], "Crocodiles catch fish, birds and big animals at the water's edge."],
    ['polarbear', 'a polar bear', 'polar bears', 'meat', 'draw:polarbear', 3, '', ['seal'], 'Polar bears hunt seals on the sea ice.'],
    ['cat', 'a cat', 'cats', 'meat', '🐈', 5, 'front', ['mouse', 'fish'], "Cats need meat. Even a pet cat's food is made from meat or fish."],
    ['eagle', 'an eagle', 'eagles', 'meat', '🦅', 5, '', ['fish'], 'Eagles swoop down to catch fish, rabbits and snakes.'],
    ['snake', 'a snake', 'snakes', 'meat', '🐍', 5, '', ['mouse', 'egg', 'frog'], 'Snakes swallow mice, frogs and eggs whole.'],
    ['frog', 'a frog', 'frogs', 'meat', '🐸', 5, '', ['bugs'], 'Frogs catch flies and bugs with their long, sticky tongues.'],
    ['spider', 'a spider', 'spiders', 'meat', '🕷️', 5, '', ['bugs'], 'Spiders catch insects in their webs.'],
    ['dolphin', 'a dolphin', 'dolphins', 'meat', '🐬', 5, '', ['fish', 'squid'], 'Dolphins catch fish and squid.'],
    ['penguin', 'a penguin', 'penguins', 'meat', '🐧', 5, '', ['fish', 'krill', 'squid'], 'Penguins dive for fish, squid and krill.'],
    ['octopus', 'an octopus', 'octopuses', 'meat', '🐙', 7, '', ['crab', 'fish'], 'Octopuses eat crabs, clams and fish.'],
    ['otter', 'an otter', 'otters', 'meat', '🦦', 7, '', ['fish', 'crab', 'frog'], 'Otters eat fish, crabs and frogs.'],
    ['bear', 'a brown bear', 'brown bears', 'both', '🐻', 5, '', [], 'Brown bears eat berries, roots and nuts, and insects and fish too.'],
    ['raccoon', 'a raccoon', 'raccoons', 'both', '🦝', 5, '', [], 'Raccoons eat fruit, nuts, insects, frogs and eggs: almost anything!'],
    ['pig', 'a pig', 'pigs', 'both', '🐖', 5, '', [], 'Pigs eat roots, fruit and grain, and worms and bugs too.'],
    ['chicken', 'a chicken', 'chickens', 'both', '🐔', 5, '', [], 'Chickens peck at seeds and grain, and gobble up worms and bugs.'],
    ['skunk', 'a skunk', 'skunks', 'both', '🦨', 7, '', [], 'Skunks eat insects, grubs, berries and eggs.'],
    ['turkey', 'a turkey', 'turkeys', 'both', '🦃', 7, '', [], 'Wild turkeys eat seeds, nuts and berries, and insects too.'],
  ].map(([id, one, many, diet, pic, from, eyes, foods, says]) => ({ id, one, many, diet, pic, from, eyes, foods, says, name: one.replace(/^(a|an) /, '') }));
  const ANIMAL = {};
  ANIMALS.forEach(a => { ANIMAL[a.id] = a; });

  // What each kind of eater is called, in a child's words and in a scientist's
  const DIETS = {
    plant: { id: 'plant', word: 'plants', short: 'Plants', real: 'Herbivore', reals: 'herbivores', one: 'a herbivore', pic: '🌿', eater: 'plant-eater' },
    meat: { id: 'meat', word: 'meat', short: 'Meat', real: 'Carnivore', reals: 'carnivores', one: 'a carnivore', pic: '🍖', eater: 'meat-eater' },
    both: { id: 'both', word: 'plants and meat', short: 'Both', real: 'Omnivore', reals: 'omnivores', one: 'an omnivore', pic: '🌿🍖', eater: 'eats both' },
  };

  // Foods to choose from: [with its article, plural, picture, from a plant or an animal]
  const FOODS = {
    grass: ['grass', 'grass', 'draw:grass', 'plant'],
    leaves: ['leaves', 'leaves', '🍃', 'plant'],
    carrot: ['a carrot', 'carrots', '🥕', 'plant'],
    apple: ['an apple', 'apples', '🍎', 'plant'],
    acorn: ['an acorn', 'acorns', 'draw:acorn', 'plant'],
    flowers: ['flowers', 'flowers', '🌻', 'plant'],
    grain: ['grain', 'grain', '🌾', 'plant'],
    bamboo: ['bamboo', 'bamboo', '🎋', 'plant'],
    zebra: ['a zebra', 'zebras', '🦓', 'animal'],
    deer: ['a deer', 'deer', '🦌', 'animal'],
    fish: ['a fish', 'fish', '🐟', 'animal'],
    mouse: ['a mouse', 'mice', '🐁', 'animal'],
    bugs: ['bugs', 'bugs', '🦗', 'animal'],
    seal: ['a seal', 'seals', 'draw:seal', 'animal'],
    egg: ['an egg', 'eggs', '🥚', 'animal'],
    frog: ['a frog', 'frogs', '🐸', 'animal'],
    squid: ['a squid', 'squid', '🦑', 'animal'],
    krill: ['krill', 'krill', '🦐', 'animal'],
    crab: ['a crab', 'crabs', '🦀', 'animal'],
  };
  // The wrong answers beside a food question: nothing a plant-eater eats is meat, and nothing here is
  // eaten by any meat-eater in the book (no berries or fruit: a wolf can take some)
  const NOT_FOR_PLANT_EATERS = ['fish', 'mouse', 'bugs', 'squid', 'crab', 'seal'];
  const NOT_FOR_MEAT_EATERS = ['carrot', 'flowers', 'bamboo', 'grain', 'leaves'];

  // The things in a food chain: [with its article, plural, label, picture, what it is]
  const THINGS = {
    sun: ['the sun', 'the sun', 'Sun', '☀️', 'sun'],
    grass: ['grass', 'grass', 'Grass', 'draw:grass', 'plant'],
    acorn: ['an acorn', 'acorns', 'Acorn', 'draw:acorn', 'plant'],
    algae: ['algae', 'algae', 'Algae', 'draw:algae', 'plant'],
    rabbit: ['a rabbit', 'rabbits', 'Rabbit', '🐇', 'animal'],
    fox: ['a fox', 'foxes', 'Fox', '🦊', 'animal'],
    zebra: ['a zebra', 'zebras', 'Zebra', '🦓', 'animal'],
    lion: ['a lion', 'lions', 'Lion', '🦁', 'animal'],
    mouse: ['a mouse', 'mice', 'Mouse', '🐁', 'animal'],
    snake: ['a snake', 'snakes', 'Snake', '🐍', 'animal'],
    hawk: ['a hawk', 'hawks', 'Hawk', 'draw:hawk', 'animal'],
    tadpole: ['a tadpole', 'tadpoles', 'Tadpole', 'draw:tadpole', 'animal'],
    fish: ['a fish', 'fish', 'Fish', '🐟', 'animal'],
    heron: ['a heron', 'herons', 'Heron', 'draw:heron', 'animal'],
    krill: ['krill', 'krill', 'Krill', '🦐', 'animal'],
    whale: ['a whale', 'whales', 'Whale', '🐋', 'animal'],
    smallfish: ['small fish', 'small fish', 'Small fish', 'draw:smallfish', 'animal'],
    bigfish: ['a big fish', 'big fish', 'Big fish', 'draw:bigfish', 'animal'],
    shark: ['a shark', 'sharks', 'Shark', '🦈', 'animal'],
    seal: ['a seal', 'seals', 'Seal', 'draw:seal', 'animal'],
    polarbear: ['a polar bear', 'polar bears', 'Polar bear', 'draw:polarbear', 'animal'],
    cricket: ['a cricket', 'crickets', 'Cricket', '🦗', 'animal'],
    frog: ['a frog', 'frogs', 'Frog', '🐸', 'animal'],
    cow: ['a cow', 'cows', 'Cow', '🐄', 'animal'],
    owl: ['an owl', 'owls', 'Owl', '🦉', 'animal'],
    cactus: ['a cactus', 'cactuses', 'Cactus', '🌵', 'plant'],
    packrat: ['a packrat', 'packrats', 'Packrat', '🐀', 'animal'],
    rattlesnake: ['a rattlesnake', 'rattlesnakes', 'Rattlesnake', '🐍', 'animal'],
    mushroom: ['mushrooms', 'mushrooms', 'Mushrooms', '🍄', 'decomposer'],
    bacteria: ['bacteria', 'bacteria', 'Bacteria', '🦠', 'decomposer'],
    worm: ['earthworms', 'earthworms', 'Earthworms', 'draw:worm', 'decomposer'],
  };
  const thing = id => { const t = THINGS[id]; return { id, one: t[0], many: t[1], label: t[2], pic: t[3], is: t[4] }; };
  const card = t => ({ id: t.id, label: t.label, name: t.one, pic: t.pic });

  // Food chains, the sun first: each thing is eaten by the next. A card that does not belong comes from
  // the other side of the shore.
  const CHAINS = [
    { id: 'meadow', place: 'a meadow', land: true, from: 5, links: ['sun', 'grass', 'rabbit', 'fox'] },
    { id: 'savanna', place: 'the savanna', land: true, from: 5, links: ['sun', 'grass', 'zebra', 'lion'] },
    { id: 'ocean', place: 'the ocean', land: false, from: 5, links: ['sun', 'algae', 'krill', 'whale'] },
    { id: 'woods', place: 'the woods', land: true, from: 7, links: ['sun', 'acorn', 'mouse', 'snake', 'hawk'] },
    { id: 'pond', place: 'a pond', land: false, from: 7, links: ['sun', 'algae', 'tadpole', 'fish', 'heron'] },
    { id: 'sea', place: 'the sea', land: false, from: 7, links: ['sun', 'algae', 'smallfish', 'bigfish', 'shark'] },
    { id: 'arctic', place: 'the Arctic', land: false, from: 7, links: ['sun', 'algae', 'fish', 'seal', 'polarbear'] },
    { id: 'field', place: 'a field', land: true, from: 7, links: ['sun', 'grass', 'cricket', 'frog', 'snake'] },
    { id: 'desert', place: 'the desert', land: true, from: 7, links: ['sun', 'cactus', 'packrat', 'rattlesnake', 'hawk'] },
  ];
  const CHAIN = {};
  CHAINS.forEach(c => { CHAIN[c.id] = c; });
  const STRAYS = { land: ['whale', 'shark', 'krill'], water: ['cow', 'lion', 'owl'] };
  const DECOMPOSERS = ['mushroom', 'bacteria', 'worm'];
  const DECOMPOSE = {
    mushroom: 'Mushrooms and other fungi break down dead leaves and logs.',
    bacteria: 'Bacteria are too small to see, and they break dead things down into soil.',
    worm: 'Earthworms eat dead leaves, and leave rich soil behind.',
  };

  /** The chain, said: "The sun gives grass its energy. The rabbit eats grass. The fox eats the rabbit." */
  function chainSaid(c) {
    const t = c.links.map(thing);
    const out = [`The sun gives ${plainOne(t[1].one)} its energy.`];
    for (let i = 2; i < t.length; i++) out.push(`${cap(plainOne(t[i].one))} ${t[i].many === t[i].one ? 'eat' : 'eats'} ${plainOne(t[i - 1].one)}.`);
    return out.join(' ');
  }

  // ==========================================================================================
  // Rocks, minerals and metals
  // ==========================================================================================
  const KINDS = {
    igneous: { id: 'igneous', name: 'igneous', label: 'Igneous', friendly: 'Fire rock', pic: '🌋', how: 'Igneous rock is made when melted rock cools and turns hard.' },
    sedimentary: { id: 'sedimentary', name: 'sedimentary', label: 'Sedimentary', friendly: 'Layer rock', pic: 'draw:layers', how: 'Sedimentary rock is sand, mud and shells, pressed together in layers over a very long time.' },
    metamorphic: { id: 'metamorphic', name: 'metamorphic', label: 'Metamorphic', friendly: 'Changed rock', pic: 'draw:squeeze', how: 'Metamorphic rock was changed by great heat and squeezing, deep underground.' },
  };
  const KIND_ORDER = ['igneous', 'sedimentary', 'metamorphic'];
  // id: [kind, lowest level, what it is made from ('' unless changed), how it is made, how it looks (said, for those who cannot read)]
  const ROCKS = {
    pumice: ['igneous', 3, '', 'Pumice is lava full of gas bubbles. It is so light that it floats on water.', 'the bubbly gray one'],
    obsidian: ['igneous', 5, '', 'Obsidian is lava that cooled so fast it turned into natural glass.', 'the shiny black one'],
    granite: ['igneous', 5, '', 'Granite is melted rock that cooled slowly, deep underground. You can see its speckles.', 'the speckled one'],
    basalt: ['igneous', 7, '', 'Basalt is lava that cooled quickly. Most of the ocean floor is made of it.', 'the dark gray one'],
    sandstone: ['sedimentary', 5, '', 'Sandstone is grains of sand, pressed and stuck together in layers.', 'the stripy one'],
    limestone: ['sedimentary', 7, '', 'Limestone is made from the shells and skeletons of sea creatures. It often has fossils in it.', 'the pale one with a shell'],
    chalk: ['sedimentary', 7, '', 'Chalk is a soft limestone, made of the tiny shells of sea plankton.', 'the white one'],
    shale: ['sedimentary', 7, '', 'Shale is mud that was pressed into thin layers.', 'the dark layered one'],
    coal: ['sedimentary', 7, '', 'Coal is made from plants that grew in swamps millions of years ago.', 'the black one'],
    marble: ['metamorphic', 5, 'limestone', 'Marble is limestone changed by heat and squeezing. Statues are carved from it.', 'the white one with gray lines'],
    slate: ['metamorphic', 5, 'shale', 'Slate is shale changed by heat and squeezing. It splits into flat sheets, for roofs.', 'the flat gray one'],
    quartzite: ['metamorphic', 9, 'sandstone', 'Quartzite is sandstone changed by heat and squeezing. It is very hard.', 'the sugary pale one'],
    gneiss: ['metamorphic', 9, 'granite', 'Gneiss, said like nice, is granite changed by heat and squeezing into stripes.', 'the striped one'],
  };
  const rock = id => { const r = ROCKS[id]; return { id, kind: r[0], from: r[1], parent: r[2], how: r[3], look: r[4], name: id, label: cap(id), pic: 'rock:' + id }; };
  const ROCK_IDS = Object.keys(ROCKS);

  // The Mohs scale of hardness: a mineral scratches any that is softer than it
  const MOHS = [['talc', 1], ['gypsum', 2], ['calcite', 3], ['fluorite', 4], ['apatite', 5], ['feldspar', 6], ['quartz', 7], ['topaz', 8], ['corundum', 9], ['diamond', 10]];
  const HARD = {};
  MOHS.forEach(([id, n]) => { HARD[id] = n; });
  // what is to hand on a field trip, and how hard each is
  const TOOLS = { fingernail: ['a fingernail', 2.5], coin: ['a copper coin', 3.5], nail: ['a steel nail', 5.5] };

  const METALS = {
    gold: ['gold', true, 'Gold never rusts. It is soft enough to hammer thinner than paper, and very heavy.'],
    silver: ['silver', true, 'Silver carries electricity and heat better than any other metal. It goes black when it tarnishes.'],
    platinum: ['platinum', true, 'Platinum is rarer than gold, and it never rusts.'],
    copper: ['copper', false, 'Copper is in most electric wires. Outdoors it turns green, like the Statue of Liberty.'],
    iron: ['iron', false, 'Iron is strong, and a magnet picks it up. It rusts when it gets wet.'],
  };
  const metal = id => ({ id, name: METALS[id][0], label: cap(METALS[id][0]), pic: 'metal:' + id, precious: METALS[id][1], how: METALS[id][2] });
  // [id, lowest level, the question, the right metal ('precious': any of the three), the metals that are surely wrong for it]
  const METAL_QS = [
    ['magnet', 5, 'Which metal does a magnet pick up?', 'iron', ['gold', 'silver', 'copper', 'platinum']],
    ['shiny', 5, 'Which metal never rusts, and stays shiny for thousands of years?', 'gold', ['iron', 'silver', 'copper']],
    ['rust', 7, 'Which metal rusts when it gets wet?', 'iron', ['gold', 'silver', 'platinum']],
    ['wires', 7, 'Which metal is in most electric wires?', 'copper', ['gold', 'iron', 'platinum']],
    ['green', 7, 'Which metal turns green outdoors, like the Statue of Liberty?', 'copper', ['gold', 'silver', 'platinum', 'iron']],
    ['best', 9, 'Which metal carries electricity best of all?', 'silver', ['iron', 'platinum', 'gold', 'copper']],
    ['black', 9, 'Which metal goes black when it tarnishes?', 'silver', ['gold', 'platinum']],
    ['rare', 9, 'Which metal is rarer than gold?', 'platinum', ['iron', 'copper', 'silver']],
    ['precious', 9, 'Precious metals are rare, and do not rust. Which one of these is a precious metal?', 'precious', ['iron', 'copper']],
  ];

  // The rock cycle, round and round: each stage becomes the next
  const CYCLE = [
    ['magma', 'Magma', 'draw:magma', 'melted rock'],
    ['igneous', 'Igneous rock', 'rock:granite', 'igneous rock'],
    ['sediment', 'Sediment', 'draw:sediment', 'sediment'],
    ['sedimentary', 'Sedimentary rock', 'rock:sandstone', 'sedimentary rock'],
    ['metamorphic', 'Metamorphic rock', 'rock:gneiss', 'metamorphic rock'],
  ].map(([id, label, pic, said]) => ({ id, label, pic, said }));
  const TURNS = ['Cooling and hardening', 'Weathering and erosion', 'Pressing and cementing', 'Heat and squeezing', 'Melting'];

  // the things a magnet is tried on
  const MAGNETIC = [['clip', 'a paper clip', '📎'], ['bolt', 'a bolt', '🔩'], ['nail', 'an iron nail', 'draw:nail']];
  const NOT_MAGNETIC = [['nugget', 'a gold nugget', 'metal:gold'], ['shell', 'a shell', '🐚'], ['apple', 'an apple', '🍎'], ['pencil', 'a pencil', '✏️'], ['pumice', 'a rock', 'rock:pumice']];

  // ==========================================================================================
  // Dealing
  // ==========================================================================================
  const rng = R => (typeof R === 'function' ? R : Math.random);
  const pick = (list, R) => list[Math.floor(R() * list.length)];
  function mix(list, R) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // How much a thing needs practice, from its marks (as in quizgames.js): missed more than got (0),
  // never tried (1), being learned (2), known (3). A little chance keeps every game different.
  function need(mark) { return !mark ? 1 : (mark.streak >= 2 ? 3 : (mark.wrong > mark.right ? 0 : 2)); }
  function byNeed(list, marks, idOf, R) {
    return list.map(x => [need(marks && marks[idOf(x)]) + R() * 1.6, x]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  }

  // What each band deals, for each half. The hands-on rounds (pan, geode, float, magnet, streak) come
  // once a game where there are enough other kinds to fill it.
  const LIVING = {
    3: ['sort', 'food', 'pick'],
    5: ['sort', 'food', 'chain', 'pick'],
    7: ['sort', 'chain', 'producer', 'teeth', 'eyes', 'food'],
    9: ['sort', 'chain', 'role', 'web', 'teeth', 'eyes'],
    11: ['chain', 'role', 'web', 'energy', 'tricky', 'teeth', 'sort'],
  };
  const STONES = {
    3: ['pan', 'geode', 'float', 'magnet', 'goldfind'],
    5: ['pan', 'geode', 'float', 'magnet', 'kinds', 'metal'],
    7: ['kinds', 'rockq', 'hard', 'metal', 'streak', 'pan', 'geode'],
    9: ['kinds', 'rockq', 'cycle', 'hard', 'metal', 'streak', 'geode', 'pan'],
    11: ['cycle', 'grains', 'hard', 'metal', 'rockq', 'pan', 'streak'],
  };
  const HANDS_ON = ['pan', 'geode', 'float', 'magnet', 'streak'];

  /** A whole game: `count` rounds of one half ('living', 'rocks') or of both, in turn.
   *  opts: { rng, marks: { nature: { item: mark }, rocks: {...} }, count } */
  function deal(level, half, opts) {
    opts = opts || {};
    const R = rng(opts.rng), count = opts.count || 8, b = band(level), marks = opts.marks || {};
    const halves = half === 'both' ? ['living', 'rocks'] : [half === 'rocks' ? 'rocks' : 'living'];
    const bags = { living: [], rocks: [] }, cycles = { living: 0, rocks: 0 }, last = { living: '', rocks: '' };
    const used = new Set(), rounds = [];
    const kinds = h => (h === 'living' ? LIVING : STONES)[b];
    const refill = h => {
      const all = kinds(h), calm = all.filter(k => !HANDS_ON.includes(k));
      cycles[h] += 1;
      return mix(cycles[h] > 1 && calm.length >= 2 ? calm : all, R);
    };
    const nextKind = (h, tried) => {
      for (let n = 0; n < 40; n++) {
        if (!bags[h].length) bags[h] = refill(h);
        const k = bags[h].shift();
        if (tried.has(k)) continue;
        if (k === last[h] && bags[h].some(x => !tried.has(x) && x !== k)) { bags[h].push(k); continue; }
        return k;
      }
      const left = kinds(h).filter(k => !tried.has(k));
      return left.length ? pick(left, R) : null;
    };
    for (let i = 0; i < count; i++) {
      const h = halves[i % halves.length], skill = h === 'living' ? 'nature' : 'rocks', mine = marks[skill] || {};
      const tried = new Set();
      let made = null, kind;
      while (!made && (kind = nextKind(h, tried))) {
        tried.add(kind);
        made = MAKE[kind]({ level, band: b, R, used, marks: mine });
      }
      if (!made) {                                        // nothing new is left to ask: an old one again
        for (const k of mix(kinds(h), R)) { made = MAKE[k]({ level, band: b, R, used: new Set(), marks: mine }); if (made) break; }
      }
      if (!made) throw new Error(`nothing to deal at level ${level} for ${h}`);
      last[h] = made.kind;
      made.half = h;
      made.skill = skill;
      rounds.push(made);
    }
    return rounds;
  }

  // a choice: what is shown, and what is said
  const choice = (id, label, pic, said) => ({ id: String(id), label, pic: pic || '', name: said || label });
  /** A question with choices, exactly one of them right. */
  function asked(kind, item, ask, choices, answer, praise, miss, R, extra) {
    const fixed = !!(extra && extra.fixed);
    const out = Object.assign({ kind, item, ask, choices: fixed ? choices : mix(choices, R), answer: String(answer), praise, miss }, extra || {});
    delete out.fixed;
    return out;
  }
  const upward = list => list.slice().sort((a, b) => a - b);
  const fresh = (used, key) => (used.has(key) ? false : (used.add(key), true));
  const praiseOf = (R, fact) => `${pick(['Yes!', 'Right!', 'Well spotted!', 'Good thinking!', 'That is it!'], R)} ${fact}`;
  const chainCards = c => c.links.map(x => card(thing(x)));

  /** One question of the Mohs scale: 'softest', 'hardest', 'fingernail', 'scratch', 'tool' or 'number'. */
  function hardAsk(form, b, R, used) {
    const numbered = b >= 9;
    const one = id => choice(id, cap(id) + (numbered ? ` (${HARD[id]})` : ''), 'mineral:' + id, id);
    const ids = MOHS.map(m => m[0]);
    switch (form) {
      case 'softest':
        if (!fresh(used, 'mohs:soft')) return null;
        return asked('hard', 'mohs:soft', 'Which is the softest mineral of all? You can scratch it with a fingernail.', ['talc'].concat(mix(['quartz', 'diamond', 'topaz', 'feldspar'], R).slice(0, 2)).map(one), 'talc',
          praiseOf(R, 'Talc is number 1 on the Mohs scale, the softest of all.'), 'Talc is the softest: number 1 on the Mohs scale.', R);
      case 'hardest':
        if (!fresh(used, 'mohs:hard')) return null;
        return asked('hard', 'mohs:hard', 'Which is the hardest mineral of all?', ['diamond'].concat(mix(['talc', 'calcite', 'gypsum', 'fluorite'], R).slice(0, 2)).map(one), 'diamond',
          praiseOf(R, 'Diamond is number 10 on the Mohs scale. It is made of carbon, like the lead of a pencil.'), 'Diamond is the hardest: number 10 on the Mohs scale.', R);
      case 'fingernail': {
        const id = pick(['talc', 'gypsum', 'calcite', 'fluorite', 'quartz'], R);
        if (!fresh(used, 'nail:' + id)) return null;
        const yes = HARD[id] < TOOLS.fingernail[1];
        return asked('hard', 'nail:' + id, `Can a fingernail scratch ${id}?`, [choice('yes', 'Yes'), choice('no', 'No')], yes ? 'yes' : 'no',
          praiseOf(R, `A fingernail is about 2.5 on the Mohs scale, and ${id} is ${HARD[id]}, so ${yes ? 'it can.' : 'it cannot.'}`),
          `${yes ? 'Yes' : 'No'}: a fingernail is about 2.5, and ${id} is ${HARD[id]}.`, R, { show: { id, pic: 'mineral:' + id, label: cap(id), name: id }, fixed: true });
      }
      case 'scratch': {
        const target = pick(ids.slice(2, 8), R);
        if (!fresh(used, 'mohs:' + target)) return null;
        const right = pick(ids.filter(id => HARD[id] > HARD[target]), R), wrong = mix(ids.filter(id => HARD[id] < HARD[target]), R).slice(0, 2);
        return asked('hard', 'mohs:' + target, `Which of these can scratch ${target}?`, [right].concat(wrong).map(one), right,
          praiseOf(R, `${cap(right)} is ${HARD[right]} on the Mohs scale and ${target} is ${HARD[target]}. The harder one scratches the softer one.`),
          `${cap(right)}: it is ${HARD[right]}, harder than ${target} at ${HARD[target]}.`, R, { show: { id: target, pic: 'mineral:' + target, label: cap(target) + (numbered ? ` (${HARD[target]})` : ''), name: target } });
      }
      case 'tool': {
        const tool = pick(['coin', 'nail'], R), h = TOOLS[tool][1];
        if (!fresh(used, 'tool:' + tool)) return null;
        const right = pick(ids.filter(id => HARD[id] < h), R), wrong = mix(ids.filter(id => HARD[id] > h), R).slice(0, 2);
        return asked('hard', 'tool:' + tool, `${cap(TOOLS[tool][0])} is about ${h} on the Mohs scale. Which mineral can it scratch?`, [right].concat(wrong).map(one), right,
          praiseOf(R, `${cap(right)} is only ${HARD[right]}, softer than ${h}, so ${TOOLS[tool][0]} scratches it.`), `${cap(right)}: it is ${HARD[right]}, softer than ${h}.`, R);
      }
      default: {
        const id = pick(ids, R);
        if (!fresh(used, 'mohsn:' + id)) return null;
        const n = HARD[id], near = mix([n - 2, n - 1, n + 1, n + 2].filter(k => k >= 1 && k <= 10), R).slice(0, 2);
        return asked('hard', 'mohsn:' + id, `Where is ${id} on the Mohs scale of hardness, from 1 to 10?`, upward([n].concat(near)).map(k => choice(k, String(k), '', String(k))), n,
          praiseOf(R, `${cap(id)} is ${n}. ${n >= 7 ? 'It scratches glass and steel.' : 'A steel nail scratches it.'}`), `${cap(id)} is ${n} on the Mohs scale.`, R,
          { show: { id, pic: 'mineral:' + id, label: cap(id), name: id }, fixed: true });
      }
    }
  }

  const MAKE = {
    // ---- living things ----
    /** Animals into baskets: plants or meat (and both, from level 5). */
    sort({ level, band: b, R, used, marks }) {
      const diets = b <= 3 ? ['plant', 'meat'] : ['plant', 'meat', 'both'];
      const pool = byNeed(ANIMALS.filter(a => a.from <= level && diets.includes(a.diet) && !used.has('eat:' + a.id)), marks, a => 'eat:' + a.id, R);
      const n = b <= 5 ? 3 : 4;
      const chosen = [];
      // every basket on offer gets an animal where it can, so that the baskets mean something
      diets.forEach(d => { const a = pool.find(x => x.diet === d); if (a && chosen.length < n) chosen.push(a); });
      pool.forEach(a => { if (chosen.length < n && !chosen.includes(a)) chosen.push(a); });
      if (chosen.length < n || new Set(chosen.map(a => a.diet)).size < 2) return null;
      chosen.forEach(a => used.add('eat:' + a.id));
      const words = b >= 7;
      return {
        kind: 'sort', item: 'sort', words,
        ask: b <= 3 ? 'Who eats plants, and who eats meat? Put each animal in its basket.'
          : (words ? 'Herbivore, carnivore or omnivore? Put each animal in its basket.' : 'Who eats plants, who eats meat, and who eats both? Put each animal in its basket.'),
        items: mix(chosen, R).map(a => ({ id: a.id, item: 'eat:' + a.id, label: cap(a.name), name: a.one, pic: a.pic, answer: a.diet, why: a.says })),
        baskets: diets.map(d => ({ id: d, label: words ? DIETS[d].real : DIETS[d].short, small: words ? DIETS[d].eater : '', name: words ? DIETS[d].reals : 'the ' + DIETS[d].word + ' basket', pic: DIETS[d].pic })),
        praise: pick(['Every animal is in its basket!', 'All sorted!', 'Every one in the right basket!'], R),
      };
    },
    /** What does it eat? One of its foods, beside two that it surely does not eat. */
    food({ level, R, used, marks }) {
      const a = byNeed(ANIMALS.filter(x => x.from <= level && x.diet !== 'both' && x.foods.length && !used.has('food:' + x.id)), marks, x => 'food:' + x.id, R)[0];
      if (!a) return null;
      used.add('food:' + a.id);
      const right = pick(a.foods, R);
      const others = mix((a.diet === 'plant' ? NOT_FOR_PLANT_EATERS : NOT_FOR_MEAT_EATERS).filter(f => f !== a.id && !a.foods.includes(f)), R).slice(0, 2);
      const food = id => choice(id, cap(FOODS[id][1]), FOODS[id][2], FOODS[id][1]);
      return asked('food', 'food:' + a.id, `What does ${a.one} eat?`, [food(right)].concat(others.map(food)), right,
        praiseOf(R, a.says), `${cap(a.many)} eat ${FOODS[right][1]}. ${a.says}`, R, { show: { id: a.id, pic: a.pic, label: cap(a.name), name: a.one } });
    },
    /** Which one eats only plants? Which one hunts? (from level 5: which eats both?) */
    pick({ level, band: b, R, used, marks }) {
      const want = pick(b <= 3 ? ['plant', 'meat'] : ['plant', 'meat', 'both'], R);
      const of = d => byNeed(ANIMALS.filter(a => a.from <= level && a.diet === d), marks, a => 'eat:' + a.id, R);
      const right = of(want).find(a => !used.has('eat:' + a.id));
      if (!right) return null;
      used.add('eat:' + right.id);
      const other = want === 'plant' ? 'meat' : 'plant';
      const wrong = want === 'both' ? [of('plant')[0], of('meat')[0]] : of(other).slice(0, 2);
      const ask = { plant: 'Which one eats only plants?', meat: 'Which one is a hunter that eats meat?', both: 'Which one eats plants and meat?' }[want];
      const one = a => choice(a.id, cap(a.name), a.pic, a.one);
      return asked('pick', 'eat:' + right.id, ask, [right].concat(wrong).map(one), right.id, praiseOf(R, right.says), `It is ${right.one}. ${right.says}`, R);
    },
    /** A food chain, the sun first: tap what comes next. From level 9 one card does not belong. */
    chain({ level, band: b, R, used, marks }) {
      const c = byNeed(CHAINS.filter(x => x.from <= level && (b <= 5 ? x.links.length === 4 : x.links.length === 5) && !used.has('chain:' + x.id)), marks, x => 'chain:' + x.id, R)[0];
      if (!c) return null;
      used.add('chain:' + c.id);
      const stray = b >= 9 ? thing(pick(STRAYS[c.land ? 'land' : 'water'], R)) : null;
      const links = c.links.map(thing);
      return {
        kind: 'chain', item: 'chain:' + c.id, place: c.place, words: b >= 7,
        ask: `Build the food chain of ${c.place}. The sun comes first. What comes next?` + (stray ? ' One card does not belong.' : ''),
        links: links.map(card), tray: mix(links.slice(1).concat(stray ? [stray] : []), R).map(card), stray: stray ? stray.id : '',
        praise: chainSaid(c) + (stray ? ` No ${stray.many} in ${c.place}!` : ''),
      };
    },
    /** Which one in this chain is the producer? */
    producer({ level, R, used, marks, only }) {
      const c = only || byNeed(CHAINS.filter(x => x.from <= level && !used.has('prod:' + x.id)), marks, x => 'prod:' + x.id, R)[0];
      if (!c) return null;
      used.add('prod:' + c.id);
      const t = c.links.map(thing), wrong = mix(t.slice(2), R).slice(0, 2);
      const one = x => choice(x.id, x.label, x.pic, x.one);
      return asked('producer', 'prod:' + c.id, 'Which one in this food chain is the producer, the one that makes its own food from sunlight?',
        [t[1]].concat(wrong).map(one), t[1].id, praiseOf(R, `Plants are producers. ${cap(plainOne(t[1].one))} is made with the energy of sunlight, and the animals eat it.`),
        `It is ${t[1].one}. Plants are producers: they make food from sunlight.`, R, { chain: chainCards(c) });
    },
    /** The part each thing plays: producer, first consumer, decomposer; at the top, second consumer and top predator. */
    role({ level, band: b, R, used, marks, only, want }) {
      const role = want || pick(b >= 11 ? ['eater', 'decomposer', 'second', 'top'] : ['producer', 'eater', 'decomposer'], R);
      const c = only || byNeed(CHAINS.filter(x => x.from <= level && x.links.length === 5 && !used.has('role:' + role + ':' + x.id)), marks, () => 'role:' + role, R)[0];
      if (!c) return null;
      used.add('role:' + role + ':' + c.id);
      const t = c.links.map(thing), one = x => choice(x.id, x.label, x.pic, x.one), chain = chainCards(c);
      if (role === 'decomposer') {
        const d = thing(pick(DECOMPOSERS, R));
        return asked('role', 'role:decomposer', 'Which one is a decomposer, turning dead things back into soil?', [d].concat(mix(t.slice(1), R).slice(0, 2)).map(one), d.id,
          praiseOf(R, DECOMPOSE[d.id]), `It is ${d.one}. ${DECOMPOSE[d.id]}`, R, { chain });
      }
      if (role === 'producer') {
        return asked('role', 'role:producer', 'Which one in this food chain is the producer?', [t[1]].concat(mix(t.slice(2), R).slice(0, 2)).map(one), t[1].id,
          praiseOf(R, `${cap(plainOne(t[1].one))} is made with the energy of sunlight, so it is the producer.`), `It is ${t[1].one}. Plants are the producers.`, R, { chain });
      }
      const at = { eater: 2, second: 3, top: 4 }[role];
      const ask = {
        eater: 'Which one in this food chain eats the plant? It is the first consumer.',
        second: 'Which one is the second consumer, the animal that eats the plant-eater?',
        top: 'Which one is the top predator, the one that nothing in this chain eats?',
      }[role];
      const why = {
        eater: `${cap(plainOne(t[2].one))} ${t[2].one === t[2].many ? 'eat' : 'eats'} ${plainOne(t[1].one)}, so it is the first consumer.`,
        second: `${cap(plainOne(t[3].one))} ${t[3].one === t[3].many ? 'eat' : 'eats'} ${plainOne(t[2].one)}, so it is the second consumer.`,
        top: `Nothing in this chain eats ${plainOne(t[4].one)}, so it is the top predator.`,
      }[role];
      const wrong = mix(t.slice(1).filter((x, i) => i + 1 !== at), R).slice(0, 2);
      return asked('role', 'role:' + role, ask, [t[at]].concat(wrong).map(one), t[at].id, praiseOf(R, why), `It is ${t[at].one}. ${why}`, R, { chain });
    },
    /** What if one link were gone? */
    web({ band: b, R, used, marks, only, want }) {
      const form = want || pick(b >= 11 ? ['prey', 'plant', 'hunter'] : ['prey', 'plant'], R);
      const c = only || byNeed(CHAINS.filter(x => !used.has('web:' + form + ':' + x.id) && (form !== 'plant' || ['grass', 'algae'].includes(x.links[1]))), marks, x => 'web:' + form + ':' + x.id, R)[0];
      if (!c) return null;
      used.add('web:' + form + ':' + c.id);
      const t = c.links.map(thing), chain = chainCards(c), item = 'web:' + form + ':' + c.id;
      if (form === 'prey') {
        return asked('web', item, `If all the ${t[2].many} were gone, what would happen to the ${t[3].many}?`,
          [choice('less', 'They would have less food'), choice('more', 'They would have more food'), choice('same', 'Nothing would change')], 'less',
          praiseOf(R, `The ${t[3].many} eat ${t[2].many}, so they would go hungry, or have to find other food.`), `They would have less food: the ${t[3].many} eat ${t[2].many}.`, R, { chain });
      }
      if (form === 'plant') {
        return asked('web', item, `If all the ${t[2].many} were gone, what would happen to the ${t[1].many}?`,
          [choice('grow', 'More of it would grow, with nothing eating it'), choice('gone', 'It would disappear too'), choice('same', 'Nothing would change')], 'grow',
          praiseOf(R, `Nothing would be eating the ${t[1].many}, so more of it would grow.`), `More would grow: the ${t[2].many} were the ones eating it.`, R, { chain });
      }
      return asked('web', item, `If all the ${t[3].many} were gone, what would happen to the ${t[2].many} at first?`,
        [choice('more', 'There would be more of them'), choice('fewer', 'There would be fewer of them'), choice('same', 'Nothing would change')], 'more',
        praiseOf(R, `Nothing would be hunting the ${t[2].many}, so there would be more of them, at least at first.`), `There would be more of them: the ${t[3].many} were hunting them.`, R, { chain });
    },
    /** The energy pyramid: about a tenth passes up each step. */
    energy({ R, used, only, want }) {
      const form = want || pick(['how', 'why'], R);
      if (!fresh(used, 'energy:' + form)) return null;
      const c = only || pick(CHAINS.filter(x => x.links.length === 5), R), t = c.links.map(thing), chain = chainCards(c);
      if (form === 'why') {
        return asked('energy', 'energy:why', `Why are there far fewer ${t[4].many} than ${t[2].many}?`,
          [choice('tenth', 'Only about a tenth of the energy passes up each step'), choice('need', 'Big animals need less food'), choice('hunt', `The ${t[2].many} hunt them`)], 'tenth',
          praiseOf(R, 'Most of the energy is used up in living and moving, so each step up the chain can feed fewer animals.'), 'Only about a tenth of the energy passes up each step, so there is less and less to go round.', R, { chain });
      }
      const to = 2 + Math.floor(R() * 3);                   // the first consumer, the second, or the top
      const got = Math.round(10000 / Math.pow(10, to - 1));
      const say = n => n.toLocaleString('en-US');
      return asked('energy', 'energy:how', `In this chain, the plants hold 10,000 units of energy. About how much reaches the ${t[to].many}?`,
        [got / 10, got, got * 10].map(n => choice(n, say(n), '', say(n))), got,
        praiseOf(R, `About a tenth passes up each step, so ${say(got)} units reach the ${t[to].many}.`), `About ${say(got)}: a tenth passes up each step.`, R, { chain, fixed: true });
    },
    /** A body as a clue: the teeth. */
    teeth({ R, used }) {
      const kind = pick(['sharp', 'flat', 'mixed'], R);
      if (!fresh(used, 'teeth:' + kind)) return null;
      const desc = { sharp: 'long, pointed teeth for tearing', flat: 'wide, flat teeth for grinding', mixed: 'pointed teeth at the front and flat teeth at the back' }[kind];
      const right = { sharp: 'meat', flat: 'plant', mixed: 'both' }[kind];
      const why = {
        sharp: "Pointed teeth grab and tear meat, like a lion's.",
        flat: "Flat teeth grind up leaves and grass, like a horse's.",
        mixed: 'Both kinds of teeth mean it eats both kinds of food, like a bear. Your own teeth are like this too!',
      }[kind];
      return asked('teeth', 'teeth:' + kind, `This animal has ${desc}. What does it most likely eat?`,
        ['meat', 'plant', 'both'].map(d => choice(d, cap(DIETS[d].word), DIETS[d].pic, DIETS[d].word)), right, praiseOf(R, why), `${cap(DIETS[right].word)}. ${why}`, R,
        { show: { pic: 'jaw:' + kind, label: '', name: '' } });
    },
    /** A body as a clue: the eyes. */
    eyes({ level, R, used }) {
      const form = pick(['side', 'front'], R);
      if (!fresh(used, 'eyes:' + form)) return null;
      const side = mix(ANIMALS.filter(a => a.eyes === 'side' && a.from <= level), R), front = mix(ANIMALS.filter(a => a.eyes === 'front' && a.from <= level), R);
      const right = (form === 'side' ? side : front)[0], wrong = (form === 'side' ? front : side).slice(0, 2);
      const one = a => choice(a.id, cap(a.name), a.pic, a.one);
      const ask = form === 'side' ? 'Which animal has eyes at the sides of its head, to watch all round for danger?' : 'Which animal has eyes at the front of its head, to judge how far away its dinner is?';
      const why = form === 'side' ? `${cap(right.many)} eat plants, and must spot hunters coming from any side.` : `${cap(right.many)} are hunters. Two eyes at the front judge distance, to pounce in the right place.`;
      return asked('eyes', 'eyes:' + form, ask, [right].concat(wrong).map(one), right.id, praiseOf(R, why), `It is ${right.one}. ${why}`, R);
    },
    /** The tricky ones, explained. */
    tricky({ R, used }) {
      const which = pick(['panda', 'fox'], R);
      if (!fresh(used, 'tricky:' + which)) return null;
      if (which === 'panda') {
        return asked('tricky', 'tricky:panda', 'Giant pandas belong to the bear family. What do they eat almost all the time?',
          [choice('bamboo', 'Bamboo', '🎋', 'bamboo'), choice('fish', 'Fish', '🐟', 'fish'), choice('mouse', 'Mice', '🐁', 'mice')], 'bamboo',
          praiseOf(R, 'A panda eats bamboo for about half of every day, though most of its family eat meat.'), 'Bamboo: a panda eats it for about half of every day.', R,
          { show: { id: 'panda', pic: '🐼', label: 'Giant panda', name: 'a giant panda' } });
      }
      return asked('tricky', 'tricky:fox', 'Red foxes hunt mice and rabbits, and they eat berries and fruit too. By what it eats, a fox is...',
        ['both', 'plant', 'meat'].map(d => choice(d, DIETS[d].real, DIETS[d].pic, DIETS[d].one)), 'both',
        praiseOf(R, 'A fox eats plants and meat, so it is an omnivore.'), 'An omnivore: a fox eats plants and meat.', R, { show: { id: 'fox', pic: '🦊', label: 'Red fox', name: 'a red fox' } });
    },

    // ---- rocks and metals ----
    /** Pan for gold, then count the flecks (from level 9: why does the gold stay?). */
    pan({ band: b, R }) {
      const span = { 3: [2, 4], 5: [3, 6] }[b] || [4, 8];
      const n = span[0] + Math.floor(R() * (span[1] - span[0] + 1));
      const why = 'Gold is about 19 times as heavy as the same amount of water, so it sinks and stays while the sand washes away.';
      if (b >= 9) {
        return asked('pan', 'pan:why', 'Why did the gold stay in the pan, while the sand washed away?',
          [choice('heavy', 'Gold is much heavier for its size'), choice('sticky', 'Gold is sticky'), choice('magnet', 'Gold is magnetic')], 'heavy',
          praiseOf(R, why), `Gold is much heavier for its size. ${why}`, R, { flecks: n });
      }
      return asked('pan', 'pan:count', 'How many gold flecks did you find?', [n - 1, n, n + 1].map(k => choice(k, String(k), 'dots:' + k, String(k))), n,
        praiseOf(R, `${n} gold flecks! Gold is heavy, so it stays in the pan while the sand washes out.`), `There are ${n}. Gold is heavy, so it stays in the pan.`, R, { flecks: n, fixed: true });
    },
    /** Crack a geode, then: what was inside (from level 7: how did it get there?). */
    geode({ band: b, R }) {
      const how = 'Water full of minerals seeped into a hollow in the rock, and left them behind a little at a time, over thousands of years.';
      if (b >= 7) {
        return asked('geode', 'geode:how', 'How did the sparkling quartz get inside the geode?',
          [choice('water', 'Water full of minerals seeped in and left them'), choice('lava', 'Lava froze into points inside it'), choice('animal', 'An animal built it')], 'water',
          praiseOf(R, how), `Water did it. ${how}`, R);
      }
      return asked('geode', 'geode:what', 'What did we find inside the geode?',
        [choice('quartz', 'Sparkling quartz', 'draw:quartz', 'sparkling quartz'), choice('chick', 'A baby chick', '🐣', 'a baby chick'), choice('cookie', 'A cookie', '🍪', 'a cookie')], 'quartz',
        praiseOf(R, 'Geodes are round rocks, hollow inside, with sparkling quartz points that grew there very slowly.'), 'Sparkling quartz! It grew inside the rock, very slowly.', R);
    },
    /** Which rock floats? Then they all go in the water. */
    float({ level, R }) {
      const sinkers = mix(['granite', 'obsidian', 'sandstone', 'marble', 'slate', 'basalt'].filter(r => ROCKS[r][1] <= Math.max(level, 5)), R).slice(0, 2);
      const one = id => { const r = rock(id); return choice(id, r.label, r.pic, level <= 5 ? r.look : r.name); };
      return asked('float', 'float', 'Which rock will float on the water? Tap it, and we will see.', ['pumice'].concat(sinkers).map(one), 'pumice',
        praiseOf(R, 'Pumice floats! It is lava full of tiny gas bubbles, so it is lighter than water.'), 'The bubbly one, pumice, floats. It is full of tiny gas bubbles.', R);
    },
    /** Which one will the magnet pick up? */
    magnet({ R }) {
      const yes = pick(MAGNETIC, R), no = mix(NOT_MAGNETIC, R).slice(0, 2);
      const one = ([id, said, pic]) => choice(id, cap(said.replace(/^(a|an) /, '')), pic, said);
      return asked('magnet', 'magnet', 'Which one will the magnet pick up? Tap it, and we will see.', [yes].concat(no).map(one), yes[0],
        praiseOf(R, 'Click! A magnet pulls on things made of iron, or of steel, which is mostly iron.'), `It is ${yes[1]}. Magnets pull on iron and steel.`, R);
    },
    /** Which one is gold? */
    goldfind({ R }) {
      const others = mix(['pumice', 'granite', 'coal', 'slate'], R).slice(0, 2).map(id => { const r = rock(id); return choice(id, 'A rock', r.pic, 'a rock, ' + r.look); });
      return asked('goldfind', 'gold', 'Which one is gold? Tap it.', [choice('gold', 'Gold', 'metal:gold', 'gold, the shiny yellow one')].concat(others), 'gold',
        praiseOf(R, 'Gold is shiny and yellow, and it never goes rusty.'), 'This one is gold: shiny and yellow.', R);
    },
    /** Rocks into their kinds. */
    kinds({ level, band: b, R, used, marks }) {
      const pool = byNeed(ROCK_IDS.filter(id => ROCKS[id][1] <= level && !used.has('kind:' + id)), marks, id => 'kind:' + id, R);
      let chosen = [];
      if (b <= 7) KIND_ORDER.forEach(k => { const id = pool.find(x => ROCKS[x][0] === k); if (id) chosen.push(id); });
      pool.forEach(id => { if (chosen.length < 3 && !chosen.includes(id)) chosen.push(id); });
      if (chosen.length < 3 || new Set(chosen.map(id => ROCKS[id][0])).size < 2) return null;
      chosen.forEach(id => used.add('kind:' + id));
      const words = b >= 7;
      return {
        kind: 'kinds', item: 'kinds', words,
        ask: words ? 'Igneous, sedimentary or metamorphic? Put each rock in its group.' : 'Fire rock, layer rock or changed rock? Put each rock in its group.',
        items: mix(chosen, R).map(id => { const r = rock(id); return { id, item: 'kind:' + id, label: r.label, name: b <= 5 ? `${r.name}, ${r.look}` : r.name, pic: r.pic, answer: r.kind, why: r.how }; }),
        baskets: KIND_ORDER.map(k => ({ id: k, label: words ? KINDS[k].label : KINDS[k].friendly, small: words ? '' : KINDS[k].name, name: words ? KINDS[k].name + ' rock' : KINDS[k].friendly + ', ' + KINDS[k].name, pic: KINDS[k].pic })),
        praise: pick(['Every rock is in its group!', 'All sorted, like a real geologist!', 'Every rock in the right group!'], R),
      };
    },
    /** What a rock is, and how it was made. */
    rockq({ level, band: b, R, used, want }) {
      const form = want || pick(['glass', 'floats', 'fossils', 'coal', 'chalk', 'statue', 'roof', 'kindof'].concat(b >= 9 ? ['parent', 'parent'] : []), R);
      const avail = ROCK_IDS.filter(id => ROCKS[id][1] <= level);
      const one = id => { const r = rock(id); return choice(id, r.label, r.pic, r.name); };
      const others = not => mix(avail.filter(id => !not.includes(id)), R).slice(0, 2);
      const kindCards = KIND_ORDER.map(k => choice(k, KINDS[k].label, KINDS[k].pic, KINDS[k].name));
      switch (form) {
        case 'glass':
          if (!fresh(used, 'rock:glass')) return null;
          return asked('rockq', 'rock:glass', 'Which rock is natural glass, made when lava cools very fast?', ['obsidian'].concat(others(['obsidian', 'pumice'])).map(one), 'obsidian',
            praiseOf(R, ROCKS.obsidian[3]), `Obsidian. ${ROCKS.obsidian[3]}`, R);
        case 'floats':
          if (!fresh(used, 'rock:floats')) return null;
          return asked('rockq', 'rock:floats', 'Which rock is so full of bubbles that it floats on water?', ['pumice'].concat(others(['pumice'])).map(one), 'pumice',
            praiseOf(R, ROCKS.pumice[3]), `Pumice. ${ROCKS.pumice[3]}`, R);
        case 'fossils':
          if (!fresh(used, 'rock:fossils')) return null;
          return asked('rockq', 'rock:fossils', 'In which kind of rock are fossils mostly found?', kindCards, 'sedimentary',
            praiseOf(R, 'Shells and bones were buried in its layers of mud and sand, and turned to stone with them.'), 'In sedimentary rock: shells and bones were buried in its layers.', R);
        case 'coal':
          if (!fresh(used, 'rock:coal')) return null;
          return asked('rockq', 'rock:coal', 'What is coal made from?', [choice('plants', 'Plants that grew in swamps long ago'), choice('lava', 'Lava from volcanoes'), choice('shells', 'Old seashells')], 'plants',
            praiseOf(R, ROCKS.coal[3]), `From plants. ${ROCKS.coal[3]}`, R, { show: { id: 'coal', pic: 'rock:coal', label: 'Coal', name: 'coal' } });
        case 'chalk':
          if (!fresh(used, 'rock:chalk')) return null;
          return asked('rockq', 'rock:chalk', 'What is chalk made from?', [choice('shells', 'The tiny shells of sea plankton'), choice('ash', 'Ash from volcanoes'), choice('mud', 'Squeezed mud')], 'shells',
            praiseOf(R, ROCKS.chalk[3]), `Tiny shells. ${ROCKS.chalk[3]}`, R, { show: { id: 'chalk', pic: 'rock:chalk', label: 'Chalk', name: 'chalk' } });
        case 'statue':
          if (!fresh(used, 'rock:marble')) return null;
          return asked('rockq', 'rock:marble', 'Which rock is limestone that was changed by heat and squeezing?', ['marble'].concat(others(['marble', 'limestone'])).map(one), 'marble',
            praiseOf(R, ROCKS.marble[3]), `Marble. ${ROCKS.marble[3]}`, R);
        case 'roof':
          if (!fresh(used, 'rock:slate')) return null;
          return asked('rockq', 'rock:slate', 'Which rock splits into flat sheets that are used for roofs?', ['slate'].concat(others(['slate', 'shale'])).map(one), 'slate',
            praiseOf(R, ROCKS.slate[3]), `Slate. ${ROCKS.slate[3]}`, R);
        case 'kindof': {
          const id = pick(avail, R);
          if (!fresh(used, 'kind:' + id)) return null;
          const r = rock(id);
          return asked('rockq', 'kind:' + id, `What kind of rock is ${r.name}?`, kindCards, r.kind,
            praiseOf(R, r.how), `It is ${KINDS[r.kind].name}. ${r.how}`, R, { show: { id, pic: r.pic, label: r.label, name: r.name } });
        }
        default: {
          const id = pick(avail.filter(x => ROCKS[x][2]), R);
          if (!id || !fresh(used, 'from:' + id)) return null;
          const r = rock(id);
          return asked('rockq', 'from:' + id, `${r.label} is made from which rock, changed by heat and squeezing?`,
            [r.parent].concat(others([r.parent, id, 'marble', 'slate', 'quartzite', 'gneiss'])).map(one), r.parent,
            praiseOf(R, r.how), `From ${r.parent}. ${r.how}`, R, { show: { id, pic: r.pic, label: r.label, name: r.name } });
        }
      }
    },
    /** The rock cycle: a stage missing, or (from level 11) what turns one stage into the next. */
    cycle({ band: b, R, used }) {
      const at = Math.floor(R() * CYCLE.length);
      const form = b >= 11 && R() < 0.6 ? 'turn' : 'gap';
      if (!fresh(used, 'cycle:' + form + ':' + at)) return null;
      const ring = CYCLE.map(s => ({ id: s.id, label: s.label, pic: s.pic }));
      if (form === 'turn') {
        const from = CYCLE[at], to = CYCLE[(at + 1) % CYCLE.length];
        const wrong = mix(TURNS.filter((x, i) => i !== at), R).slice(0, 2);
        return asked('cycle', 'cycle:turn:' + at, `In the rock cycle, what turns ${from.said} into ${to.said}?`, [TURNS[at]].concat(wrong).map(x => choice(x, x)), TURNS[at],
          praiseOf(R, `${TURNS[at]} turns ${from.said} into ${to.said}.`), `${TURNS[at]}. Round and round it goes, over millions of years.`, R, { ring, arrow: at });
      }
      const s = CYCLE[at], wrong = mix(CYCLE.filter((x, i) => i !== at), R).slice(0, 2);
      return asked('cycle', 'cycle:gap:' + at, 'Something is missing from the rock cycle. What goes in the gap?', [s].concat(wrong).map(x => choice(x.id, x.label, x.pic, x.label.toLowerCase())), s.id,
        praiseOf(R, `${cap(s.said)} goes there. Rocks go round this cycle over millions of years.`), `It is ${s.said}.`, R, { ring, gap: at });
    },
    /** Big grains and tiny grains: how fast the rock cooled. */
    grains({ R, used }) {
      const form = pick(['granite', 'obsidian'], R);
      if (!fresh(used, 'grains:' + form)) return null;
      if (form === 'granite') {
        return asked('grains', 'grains:granite', 'Granite has big grains you can see, but basalt has tiny ones. Why?',
          [choice('slow', 'Granite cooled slowly, deep underground'), choice('young', 'Granite is younger'), choice('flat', 'Basalt was squeezed flat')], 'slow',
          praiseOf(R, 'Slow cooling underground gives the grains time to grow. Lava on the surface cools fast, so they stay tiny.'), 'Granite cooled slowly, so its grains had time to grow.', R,
          { show: { id: 'granite', pic: 'rock:granite', label: 'Granite', name: 'granite' }, also: { id: 'basalt', pic: 'rock:basalt', label: 'Basalt', name: 'basalt' } });
      }
      return asked('grains', 'grains:obsidian', 'Obsidian has no grains at all. Why?',
        [choice('fast', 'It cooled so fast it became glass'), choice('old', 'Its grains wore away'), choice('wet', 'It was made under the sea')], 'fast',
        praiseOf(R, ROCKS.obsidian[3]), `It cooled too fast. ${ROCKS.obsidian[3]}`, R, { show: { id: 'obsidian', pic: 'rock:obsidian', label: 'Obsidian', name: 'obsidian' } });
    },
    /** The Mohs scale: which scratches which. */
    hard({ band: b, R, used }) {
      return hardAsk(pick(b <= 7 ? ['softest', 'hardest', 'fingernail'] : (b <= 9 ? ['scratch', 'tool', 'fingernail', 'hardest'] : ['number', 'scratch', 'tool']), R), b, R, used);
    },
    /** Gold, silver, platinum, copper and iron. */
    metal({ level, R, used, marks }) {
      const q = byNeed(METAL_QS.filter(x => x[1] <= level && !used.has('metal:' + x[0])), marks, x => 'metal:' + x[0], R)[0];
      if (!q) return null;
      used.add('metal:' + q[0]);
      const [id, , ask, right, wrongs] = q;
      const answer = right === 'precious' ? pick(['gold', 'silver', 'platinum'], R) : right;
      const one = m => { const x = metal(m); return choice(m, x.label, x.pic, x.name); };
      return asked('metal', 'metal:' + id, ask, [answer].concat(mix(wrongs, R).slice(0, 2)).map(one), answer,
        praiseOf(R, metal(answer).how), `It is ${answer}. ${metal(answer).how}`, R);
    },
    /** The streak test: fool's gold, or real gold? */
    streak({ R }) {
      const two = mix([['gold', 'metal:gold'], ['pyrite', 'metal:pyrite']], R).map(([id, pic], i) => choice(id, 'Nugget ' + 'AB'[i], pic, 'nugget ' + 'AB'[i]));
      return {
        kind: 'streak', item: 'streak', ask: 'Rub each nugget on the white tile. Then tap the one that is real gold.', choices: two, answer: 'gold',
        praise: praiseOf(R, "Real gold leaves a gold streak, and it is soft. Pyrite, fool's gold, is hard and leaves a greenish-black streak."),
        miss: "That one was fool's gold. Pyrite leaves a greenish-black streak, and real gold leaves a gold one.",
        streaks: { gold: '#d9a51c', pyrite: '#3a4034' },
      };
    },
  };

  // ==========================================================================================
  // The field journal: everything there is to find, each with a line said when it is tapped
  // ==========================================================================================
  const MORE = {
    fox: 'Red foxes eat mice and rabbits, and berries and fruit too.',
    mouse: 'Mice eat seeds, grain and acorns. Owls, snakes and hawks eat mice.',
    hawk: 'Hawks have very sharp eyes, and catch mice, snakes and rabbits.',
    heron: 'Herons stand still in the water, then catch a fish with their long beak.',
    tadpole: 'A tadpole is a baby frog. It eats algae, and grows legs as it grows up.',
    fish: 'Many fish eat tiny plants and animals, and bigger fish eat them.',
    krill: 'Krill are tiny shrimp-like animals. Whales eat tons of them.',
    whale: 'A blue whale is the biggest animal that has ever lived, and it eats tiny krill.',
    smallfish: 'Small fish swim together in schools, and eat algae and tiny animals.',
    bigfish: 'Big fish such as tuna hunt the small fish.',
    seal: 'Seals catch fish, and polar bears hunt seals.',
    cricket: 'Crickets eat plants, and chirp by rubbing their wings together.',
    panda: 'Giant pandas eat bamboo for about half of every day.',
    grass: 'Grass makes its own food from sunlight, so it is a producer.',
    acorn: 'An acorn is the seed of an oak tree. Mice and deer eat acorns.',
    algae: 'Algae are tiny plant-like living things in water. They make food from sunlight.',
    mushroom: DECOMPOSE.mushroom, bacteria: DECOMPOSE.bacteria, worm: DECOMPOSE.worm,
    pyrite: "Pyrite is fool's gold: hard and brassy, and it leaves a greenish-black streak.",
    cactus: 'A cactus keeps water in its thick stem, and makes its food from sunlight.',
    packrat: 'Packrats eat cactus, and carry shiny things home to their nests.',
    rattlesnake: 'A rattlesnake shakes the rattle on its tail to say: keep away!',
  };
  const LIVING_EXTRA = ['fox', 'mouse', 'hawk', 'heron', 'tadpole', 'fish', 'krill', 'whale', 'smallfish', 'bigfish', 'seal', 'cricket', 'panda', 'grass', 'acorn', 'algae',
    'cactus', 'packrat', 'rattlesnake', 'mushroom', 'bacteria', 'worm'];
  /** The journal's three pages: { animals: [{ key, id, label, pic, fact }], chains: [...], rocks: [...] }. */
  function journal() {
    const animals = ANIMALS.map(a => ({ key: 'a:' + a.id, id: a.id, label: cap(a.name), pic: a.pic, fact: a.says }));
    const chains = LIVING_EXTRA.map(id => (id === 'panda' ? { key: 'a:panda', id, label: 'Giant panda', pic: '🐼', fact: MORE.panda }
      : { key: 'a:' + id, id, label: thing(id).label, pic: thing(id).pic, fact: MORE[id] }));
    const rocks = ROCK_IDS.map(id => ({ key: 'r:' + id, id, label: cap(id), pic: 'rock:' + id, fact: ROCKS[id][3] }))
      .concat(MOHS.map(([id, n]) => ({ key: 'r:' + id, id, label: cap(id), pic: 'mineral:' + id, fact: `${cap(id)} is number ${n} on the Mohs scale of hardness.` })))
      .concat(Object.keys(METALS).map(id => ({ key: 'r:' + id, id, label: cap(id), pic: 'metal:' + id, fact: METALS[id][2] })))
      .concat([{ key: 'r:pyrite', id: 'pyrite', label: 'Pyrite', pic: 'metal:pyrite', fact: MORE.pyrite }]);
    return { animals, chains, rocks };
  }
  /** The things a round showed, as journal keys. */
  function sees(r) {
    const ids = [];
    ['items', 'choices', 'links', 'tray', 'chain'].forEach(k => (r[k] || []).forEach(x => ids.push(x.id)));
    [r.show, r.also].forEach(x => { if (x && x.id) ids.push(x.id); });
    if (r.kind === 'pan' || r.kind === 'goldfind' || r.kind === 'streak') ids.push('gold');
    if (r.kind === 'streak') ids.push('pyrite');
    if (r.kind === 'geode') ids.push('quartz');
    const J = journal(), out = new Set();
    const keyOf = {};
    (r.half === 'rocks' ? J.rocks : J.animals.concat(J.chains)).forEach(e => { keyOf[e.id] = e.key; });
    ids.forEach(id => { if (keyOf[id]) out.add(keyOf[id]); });
    return [...out];
  }

  // ==========================================================================================
  // Field Guide as a Cryptid Quest challenge (QuestMinis.field): one to three short rounds, planned here
  // and played on a stage (fieldguide.js draws it; the tests play it with a stand-in). The Quest's
  // contract: it resolves { done, first, tries, score, ...extra }, or { done: false } once the player left.
  // ==========================================================================================

  // Whose tracks? [with its article, label, picture, walks and runs (so it has a gait to read), how its
  // prints look (the smallest are shown ones that look different), what its prints show, how they show the way]
  const TRACKS = {
    deer: ['a deer', 'Deer', '🦌', true, 'hoof', 'Deer walk on hooves split in two, so each print looks like a heart cut down the middle.', 'The pointed tips of each hoof point the way the deer went.'],
    bear: ['a bear', 'Bear', '🐻', true, 'paw', "Bear prints are big, with five toes and claw marks, and the back foot looks a little like a person's.", 'The toes and the claws point the way the bear went.'],
    raccoon: ['a raccoon', 'Raccoon', '🦝', true, 'hand', 'Raccoon prints look like tiny hands, with five long fingers.', 'The fingers point the way the raccoon went.'],
    rabbit: ['a rabbit', 'Rabbit', '🐇', false, 'hop', 'When a rabbit hops, its long back feet land in front of its small front feet.', 'A hopping rabbit lands its long back feet in front, so it went that way.'],
    fox: ['a fox', 'Fox', '🦊', true, 'paw', 'A fox print is a neat oval with four toes, and a walking fox leaves an almost straight line.', 'The toes point the way the fox went.'],
    bird: ['a songbird', 'Songbird', '🐦', false, 'bird', 'Little songbirds hop with both feet together, so their prints come in pairs.', 'Three toes point forward, the way the bird hopped.'],
    duck: ['a duck', 'Duck', '🦆', false, 'web', 'Duck feet are webbed: skin joins the toes, for paddling.', 'The webbed toes point the way the duck waddled.'],
    frog: ['a frog', 'Frog', '🐸', false, 'hop', 'Frogs hop, and their long back toes make the biggest marks.', 'The long back toes point the way the frog hopped.'],
    skunk: ['a skunk', 'Skunk', '🦨', true, 'paw', 'A skunk has five toes, with long claws on its front feet for digging.', 'The toes and the claws point the way the skunk went.'],
  };
  const TRACK_IDS = Object.keys(TRACKS);
  // A cryptid's own footprints: the tall walkers of the stories, whose big prints people tell of
  const GIANTS = {
    bigfoot: ['Bigfoot', 'People named Bigfoot after huge footprints found in the forests of California in 1958.'],
    yeti: ['the Yeti', 'In 1951, climbers near Mount Everest photographed a giant footprint in the snow.'],
    yowie: ['the Yowie', 'People in the Australian bush tell of the Yowie, and of the big footprints it leaves.'],
    skunkape: ['the Skunk Ape', 'People in the swamps of Florida tell of the Skunk Ape, and of big footprints in the mud.'],
    yeren: ['the Yeren', 'In the mountains of China, people tell of the Yeren, and have made plaster casts of big footprints.'],
    mawas: ['the Mawas', 'In the forests of Malaysia, people tell of the Mawas, and of big footprints found in the jungle.'],
  };
  /** One maker of tracks, as the rounds use it: an animal's id, or 'giant' (whose name `giant` gives). */
  function trackOf(id, giant) {
    if (id === 'giant') {
      const g = GIANTS[giant] || GIANTS.bigfoot;
      return { id: 'giant', one: g[0], label: cap(g[0].replace(/^the /, '')), pic: 'friend:' + (GIANTS[giant] ? giant : 'bigfoot'), gaits: true, look: 'giant', fact: g[1], way: 'The big toes point the way it went, just as yours do.' };
    }
    const t = TRACKS[id];
    return { id, one: t[0], label: t[1], pic: t[2], gaits: t[3], look: t[4], fact: t[5], way: t[6] };
  }

  const COUNT_WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

  // Fossils in the layers of a cliff, in the order they lived: the oldest first
  const FOSSILS = [
    ['trilobite', 'a trilobite', 'Trilobite', 'Trilobites were sea animals with a shell in three parts. They lived more than 250 million years ago.'],
    ['ammonite', 'an ammonite', 'Ammonite', 'Ammonites were sea animals with coiled shells, cousins of the octopus and the squid.'],
    ['dinosaur', 'a dinosaur footprint', 'Dinosaur footprint', 'A dinosaur stepped in soft mud, and the mud turned to stone with the footprint in it.'],
    ['mammoth', 'a mammoth tusk', 'Mammoth tusk', 'Woolly mammoths lived in the Ice Age. The last of them lived about 4,000 years ago.'],
  ];
  const FOSSIL = {};
  FOSSILS.forEach(([id, one, label, fact], age) => { FOSSIL[id] = { id, one, label, fact, age }; });

  // The scratch test, hands on: [the harder, the softer]. Rubbed together, the harder one scratches the softer.
  const SCRATCHERS = { nail: ['a steel nail', 'Steel nail', 'draw:nail', 5.5], fingernail: ['a fingernail', 'Fingernail', '☝️', 2.5], quartz: ['quartz', 'Quartz', 'mineral:quartz', 7],
    talc: ['talc', 'Talc', 'mineral:talc', 1], gypsum: ['gypsum', 'Gypsum', 'mineral:gypsum', 2], calcite: ['calcite', 'Calcite', 'mineral:calcite', 3] };
  const SCRATCH_PAIRS = [['nail', 'talc'], ['nail', 'gypsum'], ['nail', 'calcite'], ['fingernail', 'talc'], ['fingernail', 'gypsum'], ['quartz', 'nail']];

  // Where a place's chain is, and what its ground is like for tracks
  const PLACE_CHAIN = { woods: 'woods', forest: 'woods', pines: 'woods', farm: 'field', pond: 'pond', lake: 'pond', swamp: 'pond', river: 'pond',
    sea: 'sea', ocean: 'sea', beach: 'sea', arctic: 'arctic', snow: 'arctic', ice: 'arctic', desert: 'desert', dunes: 'desert' };
  const GROUND = { lake: 'mud', swamp: 'mud', river: 'mud', pond: 'mud', mountain: 'snow', snow: 'snow', arctic: 'snow', ice: 'snow', beach: 'sand', desert: 'sand', dunes: 'sand' };
  const GROUND_WORD = { soil: 'soft ground', mud: 'mud', snow: 'snow', sand: 'sand' };

  const QUEST_TASKS = ['tracks', 'eats', 'chain', 'rock', 'layers', 'scratch', 'pan', 'geode', 'auto'];
  const QUEST_TITLES = { tracks: '🐾 Whose tracks?', eats: '🌿 Who eats what?', chain: '☀️ A food chain', rock: '⛰️ What kind of rock?', layers: '🦴 Layers of rock',
    scratch: '🔨 The scratch test', pan: '✨ Pan for gold', geode: '🔨 Crack the geode', auto: '🐾 Field Guide' };
  // Every line of a challenge in the Vary grammar: {a|b|c} is a choice, {name} a blank filled in
  const QUEST_SAYS = {
    intro: {
      tracks: '{Look|Look here|Well I never|Goodness me}! {Footprints|Tracks|Prints} in the {ground}. {Let us find out|Shall we find out|We must find out} who made them.',
      eats: '{All sorts of|So many|Lots of} animals live round here. {Let us|Shall we} sort them by what they eat?',
      chain: '{Every|Each} living thing {here|round here} is food for another. {Let us|Shall we} build {the|this} food chain.',
      rock: '{What a|Look at this|Goodness, what a} {fine|curious} {pile|collection} of rocks! What kind is each one?',
      layers: '{Look at|See|Have a look at} this {cliff|steep bank}: layer upon layer, with fossils {in it|inside it}.',
      scratch: 'A {geologist|rock scientist} finds out how hard a rock is by {scratching|rubbing} it. {Let us|Shall we} {try|have a go}.',
      pan: '{Gold|A sparkle of gold} in {the|this} stream? {Let us|Shall we} pan for it!',
      geode: '{That|This} {round|plain} rock {might be|could be} a geode. {Let us|Shall we} crack it open!',
      auto: '{Field guides|Notebooks} at the ready! {A few|Some} things to {spot|work out} {here|round here}.',
    },
    outro: {
      tracks: '{Splendid|Capital|Marvellous|Top hole} tracking, {agent|my dear agent}!',
      other: '{Splendid|Jolly good|Marvellous|Capital} field work, {agent|my dear agent}!',
    },
    theme: {
      sign: '{By the faded signpost|Next to the old signpost}, the agent {stops|kneels down} to look {closely|carefully}.',
      dream: '{In the Dream World|In this strange dream}, even the ground has something to {teach|show}.',
      lab: '{Outside the old lab|By the old lab}, the ground {tells|keeps} a story.',
      hike: '{Deeper in the woods|Further along the trail}, the agent {stops|kneels down} to look {closely|carefully}.',
    },
    cheer: '{Well done|Hooray|Brilliant|Marvellous}{, agent|, my friend|}!',
    key: '{And look|Goodness, look|Well I never}: an old key! Metal is heavy, so it stayed in the pan with the gold.',
    wrong: 'Not {name}. {Try another one|Have another look|Look again}.',
  };

  /** Our own way of picking from the Vary grammar ({a|b} choices, nested; {|x} for "x, or nothing"): the Quest
   *  hands a challenge its own (o.vary) with a memory of what was said; this one is for when it does not. */
  function vary(text, R) {
    let s = String(text == null ? '' : text), guard = 0;
    const group = /\{([^{}]*\|[^{}]*)\}/;
    while (group.test(s) && guard++ < 400) s = s.replace(group, (m, body) => { const options = body.split('|'); return options[Math.floor(rng(R)() * options.length)]; });
    return s.replace(/ {2,}/g, ' ').replace(/ ([,.!?:])/g, '$1').trim();
  }
  /** Every way a line can be said (for the tests: each must be short, and plain words). */
  function expand(text) {
    const group = /\{([^{}]*\|[^{}]*)\}/, out = [];
    const walk = s => {
      const m = group.exec(s);
      if (!m) { out.push(s.replace(/ {2,}/g, ' ').replace(/ ([,.!?:])/g, '$1').trim()); return; }
      m[1].split('|').forEach(option => { if (out.length < 5000) walk(s.slice(0, m.index) + option + s.slice(m.index + m[0].length)); });
    };
    walk(String(text));
    return out;
  }
  /** {name} blanks filled from values (a choice, which has a |, is left for the picker). */
  const fill = (text, values) => String(text).replace(/\{([a-z]+)\}/g, (m, k) => (values && values[k] != null ? values[k] : m));

  const onlyChain = c => (c && CHAIN[c] ? CHAIN[c] : null);
  /** This place's food chain, laid card by card (the first four cards for the smallest). */
  function placeChain(c, b, R) {
    const links = (b <= 5 ? c.links.slice(0, 4) : c.links).map(thing);
    const stray = b >= 9 ? thing(pick(STRAYS[c.land ? 'land' : 'water'], R)) : null;
    return {
      kind: 'chain', item: 'chain:' + c.id, place: c.place, words: b >= 7,
      ask: `Build the food chain of ${c.place}. The sun comes first. What comes next?` + (stray ? ' One card does not belong.' : ''),
      links: links.map(card), tray: mix(links.slice(1).concat(stray ? [stray] : []), R).map(card), stray: stray ? stray.id : '',
      praise: chainSaid({ links: links.map(t => t.id) }) + (stray ? ` No ${stray.many} in ${c.place}!` : ''),
    };
  }
  /** A question about the chain just built, from level 7. */
  function chainFollow(c, b, R, level) {
    const ctx = { level, band: b, R, used: new Set(), marks: {}, only: c };
    if (b <= 7) return MAKE.producer(ctx);
    const forms = b <= 9 ? ['eater', 'decomposer', 'prey'] : ['prey', 'hunter', 'energy'];
    const form = pick(forms, R);
    if (form === 'eater' || form === 'decomposer') return MAKE.role(Object.assign(ctx, { want: form }));
    if (form === 'energy') return MAKE.energy(Object.assign(ctx, { want: 'how' }));
    return MAKE.web(Object.assign(ctx, { want: form }));
  }
  /** Rocks into their kinds: two kinds and two rocks for the smallest, three of each after. */
  function rockSort(level, b, R) {
    if (b > 3) {                                           // (three rocks of one kind are dealt again)
      for (let tries = 0; tries < 30; tries++) { const made = MAKE.kinds({ level: Math.max(level, 5), band: b, R, used: new Set(), marks: {} }); if (made) return made; }
      return MAKE.kinds({ level: 7, band: 7, R, used: new Set(), marks: {} });
    }
    const two = [pick(['pumice', 'obsidian'], R), 'sandstone'];
    return {
      kind: 'kinds', item: 'kinds', words: false, ask: 'Fire rock or layer rock? Put each rock in its group.',
      items: mix(two, R).map(id => { const r = rock(id); return { id, item: 'kind:' + id, label: r.label, name: `${r.name}, ${r.look}`, pic: r.pic, answer: r.kind, why: r.how }; }),
      baskets: ['igneous', 'sedimentary'].map(k => ({ id: k, label: KINDS[k].friendly, small: KINDS[k].name, name: KINDS[k].friendly + ', ' + KINDS[k].name, pic: KINDS[k].pic })),
      praise: pick(['Every rock is in its group!', 'All sorted, like a real geologist!'], R),
    };
  }
  /** Layers of rock with a fossil in each, the oldest at the bottom: which is the oldest (or the youngest), or
   *  from level 9 all of them in order, oldest first. Layers are given bottom first. */
  function layerRound(b, R) {
    const kept = b <= 5 ? (R() < 0.5 ? ['trilobite', 'ammonite', 'mammoth'] : ['trilobite', 'dinosaur', 'mammoth']) : FOSSILS.map(f => f[0]);
    const one = id => choice(id, FOSSIL[id].label, 'fossil:' + id, FOSSIL[id].one);
    const form = b >= 9 ? 'order' : (b <= 5 ? 'oldest' : pick(['oldest', 'youngest'], R));
    const rule = 'Each layer settles on top of the one before, so the lowest layer is the oldest.';
    if (form === 'order') {
      return {
        kind: 'layers', form, item: 'layers:order', ask: 'Tap the fossils in order, from the oldest to the youngest.', layers: kept, choices: kept.map(one), answer: kept.join(','),
        praise: praiseOf(R, `Oldest to youngest: ${kept.map(id => FOSSIL[id].label.toLowerCase()).join(', ')}.`), miss: rule, rule,
      };
    }
    const answer = form === 'oldest' ? kept[0] : kept[kept.length - 1];
    const where = form === 'oldest' ? 'at the bottom' : 'at the top';
    return {
      kind: 'layers', form, item: 'layers:' + form, layers: kept, choices: kept.map(one), answer, rule,
      ask: b <= 5 ? 'Which fossil is the oldest? The oldest layer is at the bottom.' : `Which fossil is the ${form}?`,
      praise: praiseOf(R, `The layer ${where} settled ${form === 'oldest' ? 'first' : 'last'}, so ${FOSSIL[answer].one} is the ${form}.`),
      miss: `It is ${FOSSIL[answer].one}. ${rule}`,
    };
  }
  /** The scratch test with the hands: rub two things together, see which one is scratched, then say which is harder. */
  function scratchDemo(R) {
    const [hard, soft] = pick(SCRATCH_PAIRS, R);
    const one = id => choice(id, SCRATCHERS[id][1], SCRATCHERS[id][2], SCRATCHERS[id][0]);
    const H = SCRATCHERS[hard], S = SCRATCHERS[soft];
    return {
      kind: 'scratch', item: 'scratch:' + hard + ':' + soft, ask: 'Rub them together. Which one is harder?', pair: [hard, soft], soft,
      choices: mix([hard, soft], R).map(one), answer: hard,
      praise: praiseOf(R, `${cap(H[0])} scratched ${S[0]}, so ${H[0]} is harder.` + (hard === 'quartz' ? ' Quartz is even harder than steel!' : '')),
      miss: `${cap(H[0])} is harder: it scratched ${S[0]}.`,
    };
  }
  /** Whose tracks: the animal; from level 6 which way it went; from level 9 whether it walked or ran. */
  function trackRounds(data, level, R, ground) {
    const b = band(level);
    const giant = GIANTS[data.cryptid] ? data.cryptid : (GIANTS[data.animal] ? data.animal : 'bigfoot');
    let animal = GIANTS[data.animal] || data.animal === 'giant' ? 'giant' : (TRACKS[data.animal] ? data.animal : '');
    const all = TRACK_IDS.concat(['giant']), walkers = all.filter(id => trackOf(id, giant).gaits);
    if (!animal) animal = pick(level >= 9 ? walkers : all, R);
    const T = trackOf(animal, giant);
    const dir = data.dir === 'left' || data.dir === 'right' ? data.dir : pick(['left', 'right'], R);
    const gait = T.gaits ? (data.gait === 'walk' || data.gait === 'run' ? data.gait : pick(['walk', 'run'], R)) : 'walk';
    const trail = { animal, giant, dir, gait, ground };
    const others = mix(all.filter(id => id !== animal).map(id => trackOf(id, giant)), R);
    const n = level >= 9 ? 4 : 3, wrong = [];
    if (b <= 3) {                                          // the smallest: prints that look nothing alike
      const looks = new Set([T.look]);
      others.forEach(x => { if (wrong.length < n - 1 && !looks.has(x.look)) { looks.add(x.look); wrong.push(x); } });
    } else if (level >= 9) {                               // the oldest: look-alikes first
      const paws = ['paw', 'hand', 'giant'];
      others.forEach(x => { if (wrong.length < n - 1 && (x.look === T.look || (paws.includes(x.look) && paws.includes(T.look)))) wrong.push(x); });
    }
    others.forEach(x => { if (wrong.length < n - 1 && !wrong.includes(x)) wrong.push(x); });
    const one = x => choice(x.id, x.label, x.pic, x.one);
    const item = 'track:' + animal;
    const rounds = [{
      kind: 'whose', item, trail, ask: "{Whose|Which animal's} {footprints|tracks} are these?", choices: mix([T].concat(wrong), R).map(one), answer: animal,
      praise: `{Yes|Right|Well spotted|Good tracking}! {It was|These are the tracks of} ${T.one}. ${T.fact}`, help: `It was ${T.one}. Tap the one that shines.`,
    }];
    if (level >= 6) {
      rounds.push({
        kind: 'way', item: 'track:way', trail, ask: 'Which way did {it|the animal} go?', answer: dir,
        choices: [choice('left', 'Left', '⬅️', 'left'), choice('right', 'Right', '➡️', 'right')],
        praise: `{Yes|Right|Spot on}! ${T.way}`, help: `It went ${dir}. ${T.way}`,
      });
    }
    if (level >= 9 && T.gaits) {
      rounds.push({
        kind: 'gait', item: 'track:gait', trail, ask: 'Did it walk, or did it run?', answer: gait,
        choices: [choice('walk', 'Walked', 'gait:walk', 'walked'), choice('run', 'Ran', animal === 'giant' ? 'gait:stride' : 'gait:run', 'ran')],
        praise: gait === 'walk' ? '{Yes|Right|Spot on}! The prints are close together and even, so it was walking.' : '{Yes|Right|Spot on}! The prints are far apart, so it was running.',
        help: gait === 'walk' ? 'It walked: the prints are close together.' : 'It ran: the prints are far apart.',
      });
    }
    return { rounds, extra: { animal: animal === 'giant' ? giant : animal, dir, gait } };
  }

  /** The plan of one challenge: { task, title, intro, outro, theme, ground, rounds, extra }. */
  function questPlan(data, level, R, opts) {
    data = data && typeof data === 'object' ? data : {};
    opts = opts || {};
    R = rng(R);
    level = Math.max(3, Math.min(14, Math.round(Number(level) || 8)));
    const b = band(level), task = QUEST_TASKS.includes(data.task) ? data.task : 'auto';
    const ground = GROUND_WORD[data.ground] ? data.ground : (GROUND[opts.place] || GROUND[data.place] || 'soil');
    const ctx = () => ({ level, band: b, R, used: new Set(), marks: {} });
    const placeOf = () => onlyChain(PLACE_CHAIN[data.place]) || onlyChain(PLACE_CHAIN[opts.place]) || pick(CHAINS.filter(c => c.links.length === 5), R);
    const parts = {
      tracks: () => trackRounds(data, level, R, ground),
      eats: () => { const sort = MAKE.sort(ctx()); return { rounds: [sort].concat(b >= 7 ? [MAKE[pick(['teeth', 'eyes'], R)](ctx())] : []), extra: { animals: sort.items.map(i => i.id) } }; },
      chain: () => { const c = placeOf(), built = placeChain(c, b, R); return { rounds: [built].concat(b >= 7 ? [chainFollow(c, b, R, level)] : []), extra: { chain: built.links.map(l => l.id) } }; },
      rock: () => { const sorted = rockSort(level, b, R); return { rounds: [sorted].concat(b >= 9 ? [MAKE.rockq(Object.assign(ctx(), { want: 'parent' }))] : []), extra: { rocks: sorted.items.map(i => i.id) } }; },
      layers: () => { const l = layerRound(b, R); return { rounds: [l], extra: { oldest: l.layers[0] } }; },
      scratch: () => ({ rounds: b <= 5 ? [scratchDemo(R)] : (b <= 7 ? [hardAsk('fingernail', b, R, new Set()), hardAsk(pick(['softest', 'hardest'], R), b, R, new Set())]
        : [hardAsk('scratch', b, R, new Set()), hardAsk(b >= 11 ? 'number' : 'tool', b, R, new Set())]), extra: {} }),
      pan: () => {
        const p = MAKE.pan(ctx());
        if (data.find === 'key') p.key = true;
        return { rounds: [p], extra: Object.assign({ gold: p.flecks }, p.key ? { key: true } : {}) };
      },
      geode: () => ({ rounds: [MAKE.geode(ctx())], extra: { quartz: true } }),
    };
    let made;
    if (task === 'auto') {
      const half = data.half === 'rocks' ? 'rocks' : (data.half === 'living' ? 'living' : pick(['living', 'rocks'], R));
      const many = b <= 5 ? 2 : 3;
      // one round from each, so that it stays short: a hands-on round (pan, geode) at most once
      const singles = half === 'living' ? ['tracks', 'eats', 'chain'] : mix(['rock', 'layers', 'scratch'], R).slice(0, many - 1).concat([pick(['pan', 'geode'], R)]);
      const chosen = (half === 'living' ? mix(singles, R) : mix(singles, R)).slice(0, many);
      const rounds = [], extra = { tasks: chosen, half };
      chosen.forEach(t => { const got = parts[t](); rounds.push(Object.assign(got.rounds[0], { task: t })); Object.assign(extra, got.extra); });
      made = { rounds, extra };
    } else made = parts[task]();
    const rounds = made.rounds.filter(Boolean).slice(0, 3);
    if (!rounds.length) throw new Error('a field challenge with nothing in it: ' + task);
    rounds.forEach(r => { if (!r.task) r.task = task; });
    return {
      task, title: QUEST_TITLES[task], ground, level,
      intro: QUEST_SAYS.intro[task], outro: QUEST_SAYS.outro[task === 'tracks' ? 'tracks' : 'other'], theme: QUEST_SAYS.theme[data.theme] || '',
      rounds, extra: made.extra,
    };
  }

  /** What helps after two misses: the right one shines, and this is said. */
  function helpOf(r) {
    if (r.help) return r.help;
    const right = (r.choices || []).find(c => c.id === r.answer);
    return right ? `It is ${right.name}.` : 'Here is one that is right.';
  }

  /** Play one challenge on a stage and resolve the Quest's contract.
   *  The stage: open(plan), tell(text), narrate(text), round(r, i) -> { misses, helped } or null (left), finish(text, cheer). */
  async function runQuest(o, stage) {
    o = o || {};
    const R = rng(o.rng);
    const alive = () => typeof o.alive !== 'function' || !!o.alive();
    const plan = questPlan(o.data, o.level, R, { place: o.place });
    const values = { ground: GROUND_WORD[plan.ground] };
    const said = text => {
      const filled = fill(text, values);
      try { if (typeof o.vary === 'function') { const v = o.vary(filled); if (typeof v === 'string' && v) return v; } } catch (e) { /* our own picker, then */ }
      return vary(filled, R);
    };
    // every line is settled before anything is said, so that what is made ready is what will be said
    plan.introLine = said(plan.intro);
    plan.outroLine = said(plan.outro);
    plan.themeLine = plan.theme ? said(plan.theme) : '';
    plan.cheerLine = o.friend ? said(QUEST_SAYS.cheer) : '';
    plan.rounds.forEach(r => {
      r.sayLine = said(r.ask);
      r.praiseLine = said(r.praise);
      r.helpLine = said(helpOf(r));
      r.missLine = r.miss ? said(r.miss) : '';
      r.wrongLines = {};
      (r.choices || []).forEach(c => { if (c.id !== r.answer) r.wrongLines[c.id] = said(fill(QUEST_SAYS.wrong, { name: c.name })); });
      // and what is said along the way, so that it too is made ready
      const along = r.along = {}, put = (key, text) => { along[key] = said(text); };
      (r.items || []).forEach(it => { put('why:' + it.id, it.why); put('not:' + it.id, 'Not that one. ' + it.why); });
      if (r.kind === 'chain') {
        r.links.forEach((c, i) => { if (i) put('next:' + i, i === 1 ? SAYS.notYetPlant : `Not yet. What eats ${r.links[i - 1].name.replace(/^(a|an) /, 'the ')}?`); });
        if (r.stray) put('stray', SAYS.stray);
      }
      if (r.kind === 'layers' && r.form === 'order') { put('first', 'Not yet. ' + r.rule); put('next', 'Not yet. Which one is the next oldest, just above?'); }
      if (r.kind === 'scratch') put('rub', 'Rub them together, and see which one gets scratched.');
      if (r.kind === 'pan') {
        ['panStart', 'panDone', 'panHelp'].concat(plan.level <= 5 && r.item === 'pan:count' ? ['panCount'] : []).forEach(k => put(k, SAYS[k]));
        for (let k = 1; k <= r.flecks; k++) put('count:' + k, COUNT_WORDS[k] + '!');
        if (r.key) put('key', QUEST_SAYS.key);
      }
      if (r.kind === 'geode') ['geodeStart', 'geodeTap', 'geodeOpen'].forEach(k => put(k, SAYS[k]));
      if (plan.level <= 5) (r.choices || []).concat(r.items || [], r.baskets || [], r.tray || []).forEach(c => { if (c.name) put('name:' + c.id, c.name); });
    });
    const lines = [plan.themeLine, plan.introLine].concat(...plan.rounds.map(r => [r.sayLine, r.praiseLine, r.helpLine, r.missLine].concat(Object.values(r.wrongLines), Object.values(r.along))), [plan.outroLine]);
    try { if (typeof o.ahead === 'function') o.ahead(lines.filter(Boolean)); } catch (e) { /* they are made when said */ }
    if (!alive()) return { done: false };
    stage.open(plan);
    if (plan.themeLine) await stage.narrate(plan.themeLine);
    if (!alive()) return { done: false };
    await stage.tell(plan.introLine);
    let firsts = 0, helps = 0, tries = 0;
    for (let i = 0; i < plan.rounds.length; i++) {
      if (!alive()) return { done: false };
      const got = await stage.round(plan.rounds[i], i);
      if (!got || !alive()) return { done: false };
      const misses = Math.max(0, Math.round(Number(got.misses) || 0));
      tries += 1 + misses;
      if (!misses) firsts += 1; else if (got.helped) helps += 1;
    }
    if (!alive()) return { done: false };
    await stage.finish(plan.outroLine, plan.cheerLine);
    if (!alive()) return { done: false };
    const n = plan.rounds.length;
    const score = Math.round(100 * (firsts + 0.5 * (n - firsts - helps) + 0.25 * helps) / n);
    return Object.assign({ done: true, first: firsts === n, tries, score: Math.max(10, Math.min(100, score)) }, plan.extra);
  }

  /** Every line the game can say that is not part of a round. */
  const SAYS = {
    hello: 'Welcome to your field guide! Tap the animals, the rocks, or a bit of both.',
    helloAgain: 'Back in the field! Animals, rocks, or a bit of both?',
    living: 'Living things! Let us find out who eats what.',
    rocks: 'Grab your hammer! Rocks and metals.',
    both: 'A bit of everything: animals, then rocks, then animals again.',
    journal: 'Your field journal. Everything you have found is taped in here. Tap one to hear about it.',
    panStart: 'Swirl the pan! Draw circles on it with your finger, like stirring soup.',
    panHelp: 'Round and round, like stirring soup. Or tap the button, and we will swirl it together.',
    panDone: 'All the sand washed away. Look what stayed in the pan!',
    panCount: 'Tap each gold fleck to count it.',
    geodeStart: 'This plain round rock might be a geode. Tap it with the hammer!',
    geodeTap: 'Crack! Tap it again!',
    geodeOpen: 'It cracked open! Look inside!',
    floatGo: 'Splash! In they go.',
    magnetGo: 'Here comes the magnet.',
    streakRub: 'Tap each nugget to rub it on the white tile.',
    streakPick: 'Now tap the one that is real gold.',
    sortHint: 'Drag an animal to its basket, or tap the animal, then the basket.',
    kindsHint: 'Drag a rock to its group, or tap the rock, then the group.',
    chainHint: 'Tap the card that comes next.',
    notYetPlant: 'Not yet. Which one makes its own food from sunlight?',
    stray: 'That one does not belong in this chain.',
  };

  const FieldBook = {
    BANDS, band, deal, need, chainSaid, MAKE, journal, sees, MORE,
    ANIMALS, ANIMAL, DIETS, FOODS, NOT_FOR_PLANT_EATERS, NOT_FOR_MEAT_EATERS, THINGS, thing, CHAINS, CHAIN, STRAYS, DECOMPOSERS, DECOMPOSE,
    KINDS, KIND_ORDER, ROCKS, rock, ROCK_IDS, MOHS, HARD, TOOLS, METALS, metal, METAL_QS, CYCLE, TURNS, MAGNETIC, NOT_MAGNETIC,
    LIVING, STONES, HANDS_ON, SAYS,
    TRACKS, TRACK_IDS, GIANTS, trackOf, FOSSILS, FOSSIL, SCRATCHERS, SCRATCH_PAIRS, PLACE_CHAIN, GROUND, GROUND_WORD,
    QUEST_TASKS, QUEST_TITLES, QUEST_SAYS, vary, expand, fill, questPlan, runQuest, placeChain, chainFollow, rockSort, layerRound, scratchDemo, trackRounds,
  };
  if (typeof window !== 'undefined') window.FieldBook = FieldBook;
  if (typeof module !== 'undefined' && module.exports) module.exports = FieldBook;
})();
