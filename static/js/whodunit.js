/* OmniDex whodunit.js — Cryptid Quest: who did it?
 *
 * A case is made in code with exactly one answer. Its clues are found one at a time across a
 * chapter (the first at the scene, one from each friend as that friend is won over, one from
 * RoboDad when he turns up), and at the end the agent works out who did it on a clue board.
 *
 *   Whodunit.make({ suspects, level, rng, culprit, crime, sources })   a case: plain JSON, kept in a save.
 *                                  crime: 'muffins' (Chapter 1, the default) or 'battery' (Chapter 2: the Glow Battery
 *                                  taken from the Little Green Men's saucer). sources: who gives a clue, in order, the
 *                                  scene first; a friend who is not a suspect may give one too (each crime has its own)
 *   Whodunit.solve(aCase)          the one suspect every clue fits; null when there is not exactly one
 *   Whodunit.fits(aCase, id)       whether every clue fits this suspect
 *   Whodunit.ruledOut(aCase, id)   the first clue that rules this suspect out (null when none does)
 *   Whodunit.nameOf(id)            a suspect's name as a sentence begins with it ('Bigfoot', 'The Yeti')
 *   Whodunit.drawRobo(c, x, y, h, t)  RoboDad: the middle of his wheels at x, y, h pixels tall, alive at t
 *   Whodunit.drawRaccoon(c, x, feetY, h, t)  the cheeky raccoon: his feet at x, feetY, h pixels tall, alive at t
 *   Whodunit.portrait(canvas, id, t)  a suspect's card: a friend's own (CryptidFriends.portrait), RoboDad's or the raccoon's
 *   Whodunit.crimeOf(crime)        a crime's own words: its title, clues, traits, alibis, confessions, the board's lines
 *   QuestMinis.whodunit(host, o)   the clue board, for o.data.case
 *
 * Every suspect has traits: what it would leave behind (soft fur, wet drips, a glowing light). A
 * clue is evidence (the thief left X: it fits whoever has X), a "not" (the thief left no X: it fits
 * whoever has none), or an alibi (somebody was far away all night: it fits everybody else). Clues
 * are picked at random until every one fits the culprit, every other suspect is ruled out by at
 * least one, and the level's rules hold; the case is then solved again here, to be sure. Nobody
 * lies: a culprit's own clue is true (an alibi for somebody else, or evidence that fits others too).
 *
 * The levels. Up to 5 (a pre-reader): evidence and alibis only; every suspect's card shows the
 * pictures of what it would leave behind, so a clue's picture is matched to a card's. 6 to 8:
 * "not" clues as well, and no clue gives the answer away on its own. 9 and up: at least one "not"
 * clue, no pictures on the cards (a suspect's file says what it is like, in words).
 */
const Whodunit = (function () {
  'use strict';

  const CHAPTER_ONE = ['bigfoot', 'nessie', 'mothman', 'robodad'];
  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));
  const pickOf = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  const shuffled = (list, rng) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = text => String(text == null ? '' : text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const cap = text => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '');
  const tierOf = level => (level <= 5 ? 1 : (level <= 8 ? 2 : 3));

  // ---- who they are: what each would leave behind ----------------------------------------------
  // From cryptidfriends.js: how each looks (fur, wings, a shell), how it gets about (walk, swim, fly,
  // hop, roll), where it lives (a forest dweller brings pine needles), and how big it is (the tall
  // ones, the fliers and Nessie's long neck reach the top shelf).
  const TRAITS = {
    bigfoot: ['fur', 'bigfeet', 'stomp', 'reach', 'pine', 'hands'],
    yeti: ['fur', 'bigfeet', 'stomp', 'reach', 'snow', 'hands'],
    nessie: ['wet', 'splash', 'weed', 'reach'],
    champ: ['wet', 'splash', 'weed'],
    mothman: ['fur', 'wings', 'dust', 'glow', 'reach', 'pine'],
    melonheads: ['crowd', 'pine', 'hands'],
    greys: ['space', 'crowd', 'hands'],
    littlemen: ['space', 'crowd', 'small', 'hands'],
    flatwoods: ['space', 'glow', 'reach'],
    martians: ['space', 'crowd', 'hop', 'hands'],
    moonrabbit: ['fur', 'hop', 'small', 'space', 'hands'],
    jackalope: ['fur', 'hop', 'small', 'antlers'],
    skunkape: ['fur', 'bigfeet', 'stomp', 'smell', 'reach', 'hands'],
    lovelandfrog: ['wet', 'hop', 'weed', 'hands'],
    hodag: ['spikes', 'pine'],
    nightcrawlers: ['crowd', 'pine'],
    kappa: ['wet', 'shell', 'weed', 'hands'],
    tsuchinoko: ['hop', 'small'],
    bodmin: ['fur', 'glow', 'pine'],
    gouger: ['fur', 'pine'],
    hoopsnake: ['tracks', 'small'],
    furtrout: ['fur', 'wet', 'splash', 'small'],
    teakettler: ['steam', 'small', 'pine'],
    dropbear: ['fur', 'reach', 'pine'],
    batsquatch: ['fur', 'wings', 'reach', 'bigfeet'],
    nordics: ['space', 'crowd', 'reach', 'hands'],
    raccoon: ['fur', 'hands', 'small'],               // (no cryptid: the cheeky raccoon who runs the Lost and Found)
    robodad: ['metal', 'beep', 'glow', 'tracks', 'hands'],
  };
  // names, where cryptidfriends.js is not loaded (its own are used where it is)
  const NAMES = {
    bigfoot: 'Bigfoot', yeti: 'the Yeti', nessie: 'Nessie', champ: 'Champ', mothman: 'Mothman', melonheads: 'the Melon Heads',
    greys: 'the Greys', littlemen: 'the Little Green Men', flatwoods: 'the Flatwoods Monster', martians: 'the Martians',
    moonrabbit: 'the Moon Rabbit', jackalope: 'the jackalope', skunkape: 'the Skunk Ape', lovelandfrog: 'the Loveland Frog',
    hodag: 'the Hodag', nightcrawlers: 'the Fresno Nightcrawlers', kappa: 'the kappa', tsuchinoko: 'the tsuchinoko',
    bodmin: 'the Beast of Bodmin', gouger: 'the sidehill gouger', hoopsnake: 'the hoop snake', furtrout: 'the fur-bearing trout',
    teakettler: 'the teakettler', dropbear: 'the drop bear', batsquatch: 'Batsquatch', nordics: 'the Nordics',
    raccoon: 'the cheeky raccoon', robodad: 'RoboDad',
  };
  const PLURAL = new Set(['melonheads', 'greys', 'littlemen', 'martians', 'nightcrawlers', 'nordics']);
  // where each spends a night far away, for an alibi
  const HOME = {
    forest: 'deep in the forest', mountain: 'high up on a mountain', lake: 'at the bottom of the lake', backyard: 'in a backyard far away',
    moon: 'up on the moon', swamp: 'out in the swamp',
  };

  // ---- what a thief can leave behind -----------------------------------------------------------
  // icon and short: the clue's card. scene: found at the scene. seen: [how a witness came by it, what].
  // thief and lacks: why a suspect without it is ruled out. not: the same, the other way round.
  // {S} is the suspect; {has} {is} {does} and the like agree with it.
  const TAGS = {
    fur: {
      icon: '🧸', short: 'Soft fur', file: 'Furry',
      scene: 'A tuft of soft fur is stuck to the muffin tin.',
      seen: ['found', 'a tuft of soft fur on the treehouse ladder'],
      thief: 'The thief left a tuft of soft fur', lacks: '{S} {has} no fur at all',
      not: { short: 'No fur', scene: 'There is not one single hair anywhere near the muffin tin.', seen: 'there was not one single hair on the treehouse ladder',
        thief: 'The thief left no fur at all', has: '{S} {is} furry all over' },
    },
    bigfeet: {
      icon: '👣', short: 'Big footprints', file: 'Big feet',
      scene: 'There are big muddy footprints all the way up the treehouse ladder.',
      seen: ['found', 'big muddy footprints in the mud under the treehouse'],
      thief: 'The thief left big muddy footprints', lacks: '{S} {does} not have big feet',
      not: { short: 'No footprints', scene: 'There is not one footprint on the dusty floor. Not one!', seen: 'there were no footprints at all in the mud under the treehouse',
        thief: 'The thief left no footprints at all', has: '{S} {has} big feet that leave big footprints' },
    },
    stomp: {
      icon: '🥁', short: 'Big thumps', file: 'Very heavy',
      scene: 'A note on the door says: heard big heavy thumps on the ladder at midnight. Signed, the Owl.',
      seen: ['heard', 'big heavy thumps on the treehouse ladder'],
      thief: 'The thief was big and heavy, and went thump, thump, thump', lacks: '{S} could never thump like that',
    },
    wet: {
      icon: '💧', short: 'Wet drips', file: 'Swims, always wet',
      scene: 'There are little wet drips all the way from the window to the muffin tin.',
      seen: ['saw', 'something dripping wet climbing up into the treehouse'],
      thief: 'The thief was dripping wet', lacks: '{S} {is} not a swimmer',
      not: { short: 'Bone dry', scene: 'The floor is bone dry. There is not one drop of water anywhere.', seen: 'the treehouse ladder stayed bone dry all night',
        thief: 'The thief was bone dry', has: '{S} {is} always dripping wet from swimming' },
    },
    splash: {
      icon: '🌊', short: 'A big splash', file: 'A splashy swimmer',
      scene: 'A note on the door says: heard a great big splash and a slosh at midnight. Signed, the Frog.',
      seen: ['heard', 'a great big splash and a slosh beside the treehouse'],
      thief: 'The thief went splash and slosh', lacks: '{S} {is} not a swimmer',
    },
    weed: {
      icon: '🌿', short: 'Lake weed', file: 'Lives in the water',
      scene: 'A strand of slimy green lake weed is hanging from the window.',
      seen: ['found', 'a strand of slimy green lake weed on the treehouse ladder'],
      thief: 'The thief came straight out of the water, with lake weed on', lacks: '{S} {does} not swim in the lake',
    },
    wings: {
      icon: '🦋', short: 'Flapping wings', file: 'Big wings',
      scene: 'The napkins are blown all over the floor, as if great big wings flapped about.',
      seen: ['saw', 'great big wings flapping past the treehouse window'],
      thief: 'The thief had great big wings', lacks: '{S} {has} no wings',
      not: { short: 'No flapping', scene: 'Not one napkin has moved. Nothing flapped any wings in here.', seen: 'nothing with wings flew near the treehouse all night',
        thief: 'Nothing with wings came in', has: '{S} {has} great big wings' },
    },
    dust: {
      icon: '✨', short: 'Silver dust', file: 'Leaves silvery dust',
      scene: 'There is a sprinkle of silvery dust on the windowsill, the sort that falls off a moth.',
      seen: ['found', 'silvery dust, the sort that falls off a moth, on the treehouse window'],
      thief: 'The thief left silvery moth dust', lacks: '{S} {is} not a moth',
      not: { short: 'No dust', scene: 'The windowsill is spotless. Not one speck of dust.', seen: 'there was not one speck of dust on the treehouse window',
        thief: 'The thief left no dust at all', has: '{S} always {leaves} silvery dust behind' },
    },
    glow: {
      icon: '💡', short: 'A glowing light', file: 'Glows in the dark',
      scene: 'A note on the door says: saw a glowing light in the treehouse window at midnight. Signed, the Owl.',
      seen: ['saw', 'a glowing light in the treehouse window at midnight'],
      thief: 'The thief had a glowing light', lacks: '{S} {does} not glow in the dark',
      not: { short: 'No light', scene: 'A note on the door says: the treehouse stayed pitch dark all night. Signed, the Owl.',
        seen: 'the treehouse stayed pitch dark all night, without one single light', thief: 'The treehouse stayed dark all night, so the thief had no glowing light',
        has: '{S} {glows} in the dark' },
    },
    reach: {
      icon: '⬆️', short: 'The top shelf', file: 'Can reach up high',
      scene: 'The muffins were up on the very top shelf, and the ladder is broken. The thief reached them anyway!',
      seen: ['knows', 'the muffins were kept on the very top shelf, where only somebody tall, or somebody who flies, could reach them'],
      thief: 'The thief reached the very top shelf', lacks: '{S} could never reach the top shelf',
    },
    pine: {
      icon: '🌲', short: 'Pine needles', file: 'Lives in the forest',
      scene: 'There are pine needles stuck in the muffin tin. The thief came from the forest!',
      seen: ['found', 'pine needles from the forest all over the treehouse ladder'],
      thief: 'The thief came from the forest', lacks: '{S} {does} not live in the forest',
      not: { short: 'No pine needles', scene: 'There is not one pine needle anywhere. The thief did not come from the forest.',
        seen: 'there was not one pine needle on the treehouse ladder, so the thief did not come from the forest',
        thief: 'The thief did not come from the forest', has: '{S} {lives} in the forest' },
    },
    hands: {
      icon: '🖐️', short: 'The lid unscrewed', file: 'Has hands',
      scene: 'The muffin jar was unscrewed and the lid put back on. You need hands to do that!',
      seen: ['knows', 'the muffin jar has a lid that screws on, and only somebody with hands could open it'],
      thief: 'The thief unscrewed the lid, so the thief has hands', lacks: '{S} {has} no hands to unscrew a lid',
    },
    metal: {
      icon: '🔩', short: 'A little bolt', file: 'Made of steel',
      scene: 'A shiny little steel bolt is lying right next to the muffin tin.',
      seen: ['found', 'a shiny little steel bolt on the treehouse ladder'],
      thief: 'The thief dropped a shiny little steel bolt', lacks: '{S} {is} not made of steel',
      not: { short: 'The compass', scene: 'The compass on the door never wobbled all night, so nothing made of steel came past.',
        seen: 'the compass on the treehouse door never wobbled all night, so nothing made of steel came past',
        thief: 'Nothing made of steel came past the compass', has: '{S} {is} made of steel' },
    },
    beep: {
      icon: '🔊', short: 'A beep-boop', file: 'Beeps',
      scene: 'A note on the door says: heard a loud beep-boop at midnight. Signed, the Owl.',
      seen: ['heard', 'a loud beep-boop from the treehouse at midnight'],
      thief: 'The thief went beep-boop', lacks: '{S} {does} not beep',
      not: { short: 'No beeps', scene: 'A note on the door says: it was quiet all night, not one beep. Signed, the Owl.',
        seen: 'there was not one single beep from the treehouse all night', thief: 'Not one beep was heard all night', has: '{S} {beeps} all day long' },
    },
    tracks: {
      icon: '🛤️', short: 'Wheel tracks', file: 'Rolls on wheels',
      scene: 'There are two little wheel tracks across the floor, right up to the muffin tin.',
      seen: ['found', 'little wheel tracks in the mud under the treehouse'],
      thief: 'The thief left wheel tracks', lacks: '{S} {has} no wheels',
      not: { short: 'No tracks', scene: 'There are no wheel tracks anywhere on the floor.', seen: 'there were no wheel tracks anywhere in the mud under the treehouse',
        thief: 'The thief left no wheel tracks', has: '{S} {rolls} about on wheels' },
    },
    snow: {
      icon: '❄️', short: 'Snowflakes', file: 'Lives in the snow',
      scene: 'There are snowflakes melting on the floor, and it is not even winter!',
      seen: ['found', 'snowflakes melting on the treehouse ladder'],
      thief: 'The thief came from somewhere snowy', lacks: '{S} {does} not live in the snow',
    },
    smell: {
      icon: '🧀', short: 'A cheesy smell', file: 'Smells of cheese',
      scene: 'The whole treehouse smells of very old cheese. Pooh!',
      seen: ['found', 'a smell of very old cheese all round the treehouse'],
      thief: 'The thief smelled of very old cheese', lacks: '{S} {smells} perfectly nice',
    },
    steam: {
      icon: '♨️', short: 'Puffs of steam', file: 'Puffs steam',
      scene: 'The windows are all steamed up, as if a kettle had been boiling.',
      seen: ['heard', 'a whistle, just like a kettle, from the treehouse'],
      thief: 'The thief puffed steam like a kettle', lacks: '{S} {does} not puff steam',
    },
    shell: {
      icon: '🐢', short: 'A shell scratch', file: 'Has a shell',
      scene: 'There is a scratch on the door, the shape of a hard round shell.',
      seen: ['found', 'a scratch the shape of a hard round shell on the treehouse door'],
      thief: 'The thief had a hard shell', lacks: '{S} {has} no shell',
    },
    antlers: {
      icon: '🦌', short: 'Antler marks', file: 'Has antlers',
      scene: 'There are two little scratch marks on the door, like tiny antlers.',
      seen: ['found', 'two little antler scratches on the treehouse door'],
      thief: 'The thief had little antlers', lacks: '{S} {has} no antlers',
    },
    spikes: {
      icon: '🌵', short: 'Spike holes', file: 'Spiky',
      scene: 'The cushion has little holes poked in it, as if something spiky sat on it.',
      seen: ['found', 'a cushion full of little spike holes in the treehouse'],
      thief: 'The thief was spiky', lacks: '{S} {is} not spiky',
    },
    hop: {
      icon: '🦘', short: 'Hop marks', file: 'Hops',
      scene: 'There are little bouncy marks across the floor. Hop, hop, hop!',
      seen: ['saw', 'something hopping up and down outside the treehouse'],
      thief: 'The thief hopped', lacks: '{S} never {hops}',
    },
    small: {
      icon: '🐭', short: 'The tiny cat flap', file: 'Very small',
      scene: 'The door was locked, so the thief came in through the tiny cat flap. Only somebody very small could fit!',
      seen: ['knows', 'the door was locked all night, so the thief must have squeezed in through the tiny cat flap'],
      thief: 'The thief squeezed in through the tiny cat flap', lacks: '{S} {is} far too big for the cat flap',
    },
    crowd: {
      icon: '👥', short: 'Lots of footprints', file: 'Goes about in a crowd',
      scene: 'There are lots and lots of little footprints, as if a whole crowd came in.',
      seen: ['saw', 'a whole crowd of little figures tiptoeing up to the treehouse'],
      thief: 'A whole crowd came in', lacks: '{S} always {goes} about alone',
    },
    space: {
      icon: '🛸', short: 'A saucer circle', file: 'From outer space',
      scene: 'There is a perfect circle squashed into the grass outside, as if a flying saucer had landed.',
      seen: ['saw', 'a flying saucer humming over the treehouse'],
      thief: 'The thief came from outer space', lacks: '{S} {is} not from outer space',
    },
  };
  // A suspect's own way of saying why a piece of evidence cannot be theirs, where the plain one would not do.
  const LACKS = {
    bigfeet: { nessie: 'Nessie has flippers, not big feet.', mothman: 'Mothman flies about, so he leaves no footprints at all.', robodad: 'RoboDad rolls about on wheels, not feet.' },
    fur: { nessie: 'Nessie has smooth green skin, with no fur at all.', robodad: 'RoboDad is shiny steel all over, with no fur at all.' },
    wet: { bigfoot: 'Bigfoot is not a swimmer. He keeps himself nice and dry.', mothman: 'Mothman is not a swimmer. Wet wings would never do!', robodad: 'RoboDad never goes near water. He would go rusty!' },
    splash: { bigfoot: 'Bigfoot is not a swimmer. He keeps himself nice and dry.', mothman: 'Mothman is not a swimmer. Wet wings would never do!', robodad: 'RoboDad never goes near water. He would go rusty!' },
    weed: { robodad: 'RoboDad never goes near the lake. He would go rusty!' },
    wings: { bigfoot: 'Bigfoot has no wings. He walks everywhere.', nessie: 'Nessie has flippers, not wings.', robodad: 'RoboDad has no wings. He cannot even jump.' },
    dust: { robodad: 'RoboDad is a robot, not a moth.' },
    glow: { bigfoot: 'Bigfoot does not glow in the dark, not even a little.', nessie: 'Nessie does not glow in the dark. She likes the dark water.' },
    reach: { robodad: 'RoboDad is far too short to reach the top shelf.' },
    pine: { nessie: 'Nessie lives in the lake, not the forest.', robodad: 'RoboDad lives in the garden shed, not the forest.' },
    hands: { nessie: 'Nessie has flippers, not hands. She could never unscrew a lid.', mothman: 'Mothman has wings, but no hands to unscrew a lid.' },
    stomp: { nessie: 'Nessie slides along. She never thumps.', mothman: 'Mothman flies, so he never thumps.', robodad: 'RoboDad rolls along on wheels. He never thumps.' },
    metal: { bigfoot: 'Bigfoot is made of fur and muscle, not steel.' },
    beep: { mothman: 'Mothman only flutters. He cannot beep.' },
    tracks: { bigfoot: 'Bigfoot walks on his big feet. He has no wheels.' },
  };
  // ... and why a "not" clue cannot be about them
  const HAS = {
    fur: { bigfoot: 'Bigfoot is the furriest fellow in the forest.', mothman: 'Mothman is fuzzy all over, like every moth.' },
    bigfeet: { bigfoot: 'Bigfoot has the biggest feet of all.' },
    wet: { nessie: 'Nessie is always dripping wet from her swim.' },
    wings: { mothman: 'Mothman has great big wings.' },
    dust: { mothman: 'Mothman leaves silvery dust wherever he flies.' },
    glow: { mothman: "Mothman's eyes glow red in the dark.", robodad: "RoboDad's lights blink all night long." },
    pine: { bigfoot: 'Bigfoot lives in the forest.', mothman: 'Mothman lives in the forest too.' },
    metal: { robodad: 'RoboDad is shiny steel from top to bottom.' },
    beep: { robodad: 'RoboDad beeps all day long.' },
    tracks: { robodad: 'RoboDad rolls about on wheels.', hoopsnake: 'The hoop snake rolls along like a wheel.' },
  };
  // where each was all night, for an alibi: what everybody saw, so whoever tells it need not have been there
  const ALIBI = {
    bigfoot: { icon: '💤', short: 'Bigfoot: asleep', text: 'Bigfoot was fast asleep in his cave all night. The whole forest heard him snoring.' },
    nessie: { icon: '🦆', short: 'Nessie: in the lake', text: 'Nessie was in the lake all night. The ducks watched her swimming in circles until sunrise.' },
    mothman: { icon: '🎡', short: 'Mothman: at the fair', text: 'Mothman was at the fair all night. Everybody saw him dancing round the bright lights.' },
    robodad: { icon: '🔋', short: 'RoboDad: charging', text: 'RoboDad was plugged into his charger all night. His battery log shows he never moved.' },
  };
  // the culprit owns up, funny and kind
  const CONFESS = {
    bigfoot: "Bigfoot turns pink under all that fur. 'I only meant to have one,' he mumbles, 'but they smelled of blueberries!'",
    nessie: "Nessie blushes right down to her flippers. 'I am so sorry! I popped up for one, and then I ate the lot. They were scrumptious!'",
    mothman: "Mothman's red eyes go very wide. 'The treehouse light was so lovely, I flew straight in, and the muffins were just there!'",
    robodad: "RoboDad's lights flash pink. 'I WAS TESTING THEM FOR SCIENCE. ALL OF THEM. THE RESULTS ARE: DELICIOUS.'",
  };
  // the same, as it is said: what the culprit does (the professor says it), then their own words (in their
  // own voice, where the game gives them one: Cryptid Quest's cast)
  const CONFESS_SAID = {
    bigfoot: ['Bigfoot turns pink under all that fur, and mumbles.', 'I only meant to have one, but they smelled of blueberries!'],
    nessie: ['Nessie blushes right down to her flippers.', 'I am so sorry! I popped up for one, and then I ate the lot. They were scrumptious!'],
    mothman: ["Mothman's red eyes go very wide.", 'The treehouse light was so lovely, I flew straight in, and the muffins were just there!'],
    robodad: ["RoboDad's lights flash pink.", 'I was testing them for science. All of them. The results are: delicious.'],
  };
  // how a friend tells an alibi; RoboDad's own way of starting
  const OPEN_FRIEND = ['{F} {knows} something.', '{F} {has} news for you.', '{F} {whispers} a secret.', '{F} {thinks} hard for a moment.'];
  const OPEN_ROBO = ['RoboDad beeps importantly.', 'RoboDad whirrs and clicks.', 'RoboDad puffs out his chest.'];
  const WITNESS = {                                   // how a witness came by a piece of evidence: [a friend, RoboDad]
    found: ['{F} found something on the way here: {x}.', 'His sensors found something on the way here: {x}.'],
    saw: ['{F} saw something last night: {x}.', 'His camera saw something last night: {x}.'],
    heard: ['{F} heard something in the night: {x}.', 'His microphone heard something in the night: {x}.'],
    knows: ['{F} {knows} something important: {x}.', 'His memory chip says something important: {x}.'],
  };

  // ==== Chapter 2: who took the Glow Battery from the Little Green Men's saucer? ===================
  // The crash site in the desert, at night. Its own clues, and its own traits from who they are. What is said of the
  // visitors is what people say (UFO stories), never more: the Greys are small, smooth and hairless, with long thin
  // fingers; people say they float along, fly round saucers, and come from Zeta Reticuli, a pair of stars. The
  // Nordics look almost like people, but tall, with long golden hair and shiny silver suits; people say they fly
  // saucers too, and come from the Seven Sisters. The cheeky raccoon is small, furry, a nimble climber with long
  // clever fingers, who loves shiny things. RoboDad as ever: shiny silver steel, heavy, beeps, wheels, an antenna.
  const CHAPTER_TWO = ['greys', 'nordics', 'raccoon', 'robodad'];
  const BATTERY_TRAITS = {
    greys: ['small', 'fingers', 'space', 'starmap'],
    nordics: ['hairy', 'footprints', 'space', 'silver', 'heavy', 'golden'],
    raccoon: ['hairy', 'footprints', 'small', 'fingers', 'climb', 'shiny'],
    robodad: ['silver', 'heavy', 'metal', 'beep', 'tracks', 'antenna'],
  };
  const BATTERY_TAGS = {
    hairy: {
      icon: '🧶', short: 'A few hairs', file: 'Has hair or fur',
      scene: 'A few hairs are caught on the saucer door.',
      seen: ['found', 'a few hairs caught on the ladder'],
      thief: 'The thief left a few hairs behind', lacks: '{S} {has} no hair at all',
      not: { short: 'Not one hair', scene: 'There is not one single hair anywhere near the saucer.', seen: 'there was not one single hair on the saucer ladder',
        thief: 'The thief left no hair at all', has: '{S} {has} plenty of hair' },
    },
    footprints: {
      icon: '👣', short: 'Footprints', file: 'Leaves footprints',
      scene: 'There are footprints in the sand, all the way up to the saucer.',
      seen: ['found', 'footprints in the sand by the ladder'],
      thief: 'The thief left footprints', lacks: '{S} {leaves} no footprints',
      not: { short: 'No footprints', scene: 'There is not one footprint in the sand. Not one!', seen: 'there was not one footprint anywhere near the saucer',
        thief: 'The thief left no footprints at all', has: '{S} always {leaves} footprints' },
    },
    small: {
      icon: '🐭', short: 'The tiny hatch', file: 'Very small',
      scene: 'The saucer door was locked, so the thief squeezed in through the tiny round hatch. Only somebody small could fit!',
      seen: ['knows', 'the saucer door was locked all night, so the thief must have squeezed in through the tiny round hatch'],
      thief: 'The thief squeezed in through the tiny hatch', lacks: '{S} {is} far too big for the tiny hatch',
      not: { short: 'Too big for the hatch', scene: 'A note on the saucer door says: the thief was far too big to fit through the tiny hatch. Signed, the Tortoise.',
        seen: 'the thief was far too big to fit through the tiny round hatch', thief: 'The thief was far too big for the tiny hatch',
        has: '{S} could slip through the tiny hatch easily' },
    },
    fingers: {
      icon: '🖐️', short: 'Long thin fingers', file: 'Long, thin fingers',
      scene: 'The Glow Battery was tucked into a tiny gap. Only long, thin fingers could have pulled it out!',
      seen: ['knows', 'the Glow Battery sits in a tiny gap, where only long, thin fingers could reach it'],
      thief: 'The thief pulled it out with long, thin fingers', lacks: '{S} {does} not have long, thin fingers',
    },
    space: {
      icon: '🛸', short: 'Another saucer', file: 'Flies a saucer',
      scene: 'There is a second round mark in the sand, where another saucer landed in the night!',
      seen: ['saw', 'another little saucer landing right next to the crash'],
      thief: 'The thief flew in on a saucer', lacks: '{S} {has} no saucer',
      not: { short: 'No other saucer', scene: 'There is no other saucer mark anywhere in the sand. The thief did not fly in.', seen: 'no other saucer came anywhere near all night',
        thief: 'The thief did not come by saucer', has: '{S} always {flies} about in a saucer' },
    },
    silver: {
      icon: '✨', short: 'A silver flash', file: 'Shiny and silver',
      scene: 'A note on the saucer door says: saw a flash of shiny silver by the saucer at midnight. Signed, the Tortoise.',
      seen: ['saw', 'a flash of shiny silver by the saucer at midnight'],
      thief: 'The thief was shiny and silver', lacks: '{S} {is} not shiny and silver',
      not: { short: 'Nothing silver', scene: 'A note on the saucer door says: nothing shiny or silver came near all night. Signed, the Tortoise.',
        seen: 'nothing shiny or silver came near the saucer all night', thief: 'Nothing shiny and silver came near', has: '{S} {is} shiny and silver' },
    },
    heavy: {
      icon: '🕳️', short: 'Deep dents', file: 'Big and heavy',
      scene: 'There are deep dents in the sand by the saucer. The thief was big and heavy!',
      seen: ['found', 'deep dents in the sand, as if somebody big and heavy had stood there'],
      thief: 'The thief was big and heavy', lacks: '{S} {is} far too light to make dents like that',
      not: { short: 'Hardly a dent', scene: 'The sand by the saucer is hardly pressed at all. The thief was as light as a feather.',
        seen: 'the sand by the saucer was hardly pressed at all, so the thief was very light', thief: 'The thief was very light', has: '{S} {is} big and heavy' },
    },
    golden: {
      icon: '👱', short: 'A golden hair', file: 'Long golden hair',
      scene: 'One long golden hair is caught on the battery holder.',
      seen: ['found', 'one long golden hair caught on the battery holder'],
      thief: 'The thief left a long golden hair', lacks: '{S} {has} no long golden hair',
    },
    starmap: {
      icon: '⭐', short: 'A map of two stars', file: 'From a pair of stars, people say',
      scene: 'Somebody scratched a little star map in the sand, with two stars side by side.',
      seen: ['found', 'a little star map scratched in the sand, with two stars side by side'],
      thief: 'The thief drew a map of two stars side by side', lacks: '{S} {does} not come from a pair of stars',
    },
    climb: {
      icon: '🧗', short: 'Claw marks', file: 'A great climber',
      scene: 'There are little claw marks all the way up the saucer leg. The thief climbed up!',
      seen: ['saw', 'somebody climbing up the saucer leg, quick as a flash'],
      thief: 'The thief climbed up the saucer leg', lacks: '{S} cannot climb',
      not: { short: 'No claw marks', scene: 'There is not one scratch on the saucer legs. Nobody climbed up.', seen: 'nobody climbed up the saucer legs all night',
        thief: 'Nobody climbed up the saucer', has: '{S} {climbs} up everything' },
    },
    shiny: {
      icon: '🥄', short: 'Shiny things gone', file: 'Loves shiny things',
      scene: 'Every shiny little thing on the saucer has gone too: the spoons, the buttons, even the bottle caps!',
      seen: ['saw', 'somebody filling a sack with every shiny little thing on the saucer'],
      thief: 'The thief took every shiny thing in sight', lacks: '{S} {does} not collect shiny things',
      not: { short: 'Spoons still there', scene: 'Every shiny spoon and button is still on the saucer. The thief only took the battery.',
        seen: 'every shiny spoon and button was still on the saucer in the morning', thief: 'The thief left every shiny thing behind',
        has: '{S} could never leave a shiny thing behind' },
    },
    metal: {
      icon: '🔩', short: 'A little bolt', file: 'Made of steel',
      scene: 'A shiny little steel bolt is lying in the sand, right by the saucer.',
      seen: ['found', 'a shiny little steel bolt in the sand'],
      thief: 'The thief dropped a shiny little steel bolt', lacks: '{S} {is} not made of steel',
      not: { short: 'The compass', scene: 'The compass on the saucer never wobbled all night, so nothing made of steel came past.',
        seen: 'the compass on the saucer never wobbled all night, so nothing made of steel came past',
        thief: 'Nothing made of steel came past the compass', has: '{S} {is} made of steel' },
    },
    beep: {
      icon: '🔊', short: 'A beep-boop', file: 'Beeps',
      scene: 'A note on the saucer door says: heard a loud beep-boop at midnight. Signed, the Tortoise.',
      seen: ['heard', 'a loud beep-boop by the saucer at midnight'],
      thief: 'The thief went beep-boop', lacks: '{S} {does} not beep',
      not: { short: 'No beeps', scene: 'A note on the saucer door says: it was quiet all night, not one beep. Signed, the Tortoise.',
        seen: 'there was not one single beep near the saucer all night', thief: 'Not one beep was heard all night', has: '{S} {beeps} all day long' },
    },
    tracks: {
      icon: '🛤️', short: 'Wheel tracks', file: 'Rolls on wheels',
      scene: 'There are two little wheel tracks in the sand, right up to the saucer.',
      seen: ['found', 'little wheel tracks in the sand'],
      thief: 'The thief left wheel tracks', lacks: '{S} {has} no wheels',
      not: { short: 'No tracks', scene: 'There are no wheel tracks anywhere in the sand.', seen: 'there were no wheel tracks anywhere in the sand by the saucer',
        thief: 'The thief left no wheel tracks', has: '{S} {rolls} about on wheels' },
    },
    antenna: {
      icon: '📡', short: 'An antenna', file: 'Has an antenna',
      scene: 'A note on the saucer door says: saw somebody with an antenna on their head at midnight. Signed, the Tortoise.',
      seen: ['saw', 'somebody with an antenna on their head, by the saucer'],
      thief: 'The thief had an antenna on top', lacks: '{S} {has} no antenna',
      not: { short: 'No antenna', scene: 'A note on the saucer door says: the thief had no antenna at all. Signed, the Tortoise.',
        seen: 'the thief had no antenna on top at all', thief: 'The thief had no antenna', has: '{S} {has} an antenna on top' },
    },
  };
  // A suspect's own way of saying why a piece of evidence cannot be theirs ...
  const BATTERY_LACKS = {
    hairy: { greys: 'The Greys are as smooth as pebbles, with no hair at all.', robodad: 'RoboDad is shiny steel all over, with no hair at all.' },
    footprints: { greys: 'The Greys float along just above the ground, people say, so they leave no footprints.',
      robodad: 'RoboDad rolls on wheels, so he leaves tracks, not footprints.' },
    small: { nordics: 'The Nordics are tall, far too tall for the tiny hatch.', robodad: 'RoboDad is far too square to squeeze through the tiny hatch.' },
    fingers: { nordics: 'The Nordics have hands just like people, far too big for that tiny gap.', robodad: 'RoboDad has big clumsy claws, not fingers.' },
    space: { raccoon: 'The cheeky raccoon has no saucer. He has a wheelbarrow.', robodad: 'RoboDad has no saucer. He has never even been on a plane.' },
    silver: { greys: 'The Greys are grey, not shiny silver.', raccoon: 'The cheeky raccoon is grey and furry. He only wishes he were shiny.' },
    heavy: { greys: 'The Greys are small and light, and they hardly touch the ground, people say.', raccoon: 'The cheeky raccoon is far too small to make dents like that.' },
    golden: { greys: 'The Greys have no hair at all.', raccoon: 'The cheeky raccoon has grey fur, not long golden hair.', robodad: 'RoboDad has no hair at all, only an antenna.' },
    starmap: { nordics: 'The Nordics come from the Seven Sisters, people say, a whole cluster of stars, not a pair.',
      raccoon: 'The cheeky raccoon comes from the woods, not from the stars.', robodad: 'RoboDad was built in the garden shed, not among the stars.' },
    climb: { greys: 'The Greys float about, people say. They never climb.', nordics: 'The Nordics never climb. They are far too calm and stately.',
      robodad: 'RoboDad has wheels, and wheels cannot climb.' },
    shiny: { greys: 'The Greys only care about stars, not shiny spoons.', nordics: 'The Nordics already have shiny silver suits, so they never take shiny things.',
      robodad: 'RoboDad is shiny enough already, thank you.' },
    metal: { greys: 'The Greys are not made of steel.', nordics: 'The Nordics wear silver suits, but they are not made of steel.',
      raccoon: 'The cheeky raccoon is soft and furry, not steel.' },
    beep: { greys: 'The Greys never make a sound. People say they talk without moving their mouths.', nordics: 'The Nordics speak softly and calmly. They never beep.',
      raccoon: 'The cheeky raccoon chitters, but he never beeps.' },
    tracks: { greys: 'The Greys float along, people say. They have no wheels.', nordics: 'The Nordics walk on two feet. They have no wheels.',
      raccoon: 'The cheeky raccoon scurries on paws, not wheels.' },
    antenna: { greys: 'The Greys have big round heads, but no antennas.', nordics: 'The Nordics have long golden hair, not antennas.',
      raccoon: 'The cheeky raccoon has round fuzzy ears, not antennas.' },
  };
  // ... and why a "not" clue cannot be about them
  const BATTERY_HAS = {
    hairy: { nordics: 'The Nordics have long golden hair.', raccoon: 'The cheeky raccoon is furry all over, even his stripy tail.' },
    footprints: { nordics: 'The Nordics walk about just like people, and leave footprints everywhere.', raccoon: 'The cheeky raccoon leaves little paw prints wherever he goes.' },
    small: { greys: 'The Greys are small enough to slip through it easily.', raccoon: 'The cheeky raccoon is small enough to squeeze through anything.' },
    space: { greys: 'The Greys fly about in round saucers, people say.', nordics: 'The Nordics fly about in shiny saucers, people say.' },
    silver: { nordics: 'The Nordics wear shiny silver suits, people say.', robodad: 'RoboDad is shiny silver steel from top to bottom.' },
    heavy: { nordics: 'The Nordics are very tall, and much heavier than they look.', robodad: 'RoboDad is made of solid steel, and very heavy.' },
    climb: { raccoon: 'The cheeky raccoon climbs up everything he sees.' },
    shiny: { raccoon: 'The cheeky raccoon could never leave a shiny thing behind.' },
    metal: { robodad: 'RoboDad is shiny steel from top to bottom.' },
    beep: { robodad: 'RoboDad beeps all day long.' },
    tracks: { robodad: 'RoboDad rolls about on wheels.' },
    antenna: { robodad: 'RoboDad has an antenna on his head, with a light on the end.' },
  };
  // where each was all night: what everybody saw, so whoever tells it need not have been there
  const BATTERY_ALIBI = {
    greys: { icon: '🔭', short: 'Greys: star party', text: 'The Greys were at a star party all night, looking through a big telescope. Everybody saw them there.' },
    nordics: { icon: '🎵', short: 'Nordics: singing', text: 'The Nordics were at the campfire all night, singing calm songs about the stars. Everybody heard them.' },
    raccoon: { icon: '📦', short: 'Raccoon: Lost and Found', text: 'The cheeky raccoon was at the Lost and Found all night, sorting odd socks. The owls watched him do it.' },
    robodad: { icon: '🔌', short: 'RoboDad: charging', text: 'RoboDad was plugged into his charger all night. His battery log shows he never moved.' },
  };
  // the culprit owns up, funny and kind: what they do (the professor says it), then their own words (their own voice)
  const BATTERY_SAID = {
    greys: ['The Greys blink their great big eyes, and turn a little pink.', 'We only wanted to borrow it. Our star map is very hard to read in the dark, and we wanted to find our way home!'],
    nordics: ['The Nordics smile very calmly, but their cheeks go rosy pink.', 'We are terribly sorry. It glowed just like the stars of home, and we only meant to look at it for a moment.'],
    raccoon: ['The cheeky raccoon covers his mask with his little hands.', 'It was so shiny! I thought somebody had lost it, so I took it to the Lost and Found. I was going to give it back. Probably.'],
    robodad: ["RoboDad's lights flash pink, then green, then pink again.", 'My battery was low, and that one glowed so nicely. I only had a little sip of power. Beep.'],
  };
  const BATTERY_CONFESS = {};
  Object.keys(BATTERY_SAID).forEach(id => { BATTERY_CONFESS[id] = `${BATTERY_SAID[id][0]} '${BATTERY_SAID[id][1]}'`; });
  const BATTERY_WITNESS = {
    found: ['{F} found something near the saucer: {x}.', 'His sensors found something near the saucer: {x}.'],
    saw: ['{F} saw something last night: {x}.', 'His camera saw something last night: {x}.'],
    heard: ['{F} heard something in the night: {x}.', 'His microphone heard something in the night: {x}.'],
    knows: ['{F} {knows} something important: {x}.', 'His memory chip says something important: {x}.'],
  };
  // the board's own lines for it (the rest are the same for every crime)
  const BATTERY_SAYS = {
    hello: 'Here are all the clues you found, agent. Who took the Glow Battery? When you know, tap them.',
    helloRead: 'Here are all the clues you found, agent. Listen carefully. Who took the Glow Battery?',
    right: 'Case closed! Top notch detective work, agent.',
    share: 'The Glow Battery goes back to the Little Green Men, and their saucer can fly again!',
  };

  // ---- the crimes: each has its own clues, traits, alibis, confessions, and lines on the board ----------
  const CRIMES = {
    muffins: { id: 'muffins', title: 'Who ate the muffins?', stamp: '🧁', tags: TAGS, traits: TRAITS, alibi: ALIBI, lacks: LACKS, has: HAS, witness: WITNESS,
      confess: CONFESS, said: CONFESS_SAID, sorry: "{S} looks terribly sorry. 'They smelled so good, I simply could not stop at one!'",
      suspects: CHAPTER_ONE, sources: null, says: {} },
    battery: { id: 'battery', title: 'Who took the Glow Battery?', stamp: '🔋', tags: BATTERY_TAGS, traits: BATTERY_TRAITS, alibi: BATTERY_ALIBI, lacks: BATTERY_LACKS,
      has: BATTERY_HAS, witness: BATTERY_WITNESS, confess: BATTERY_CONFESS, said: BATTERY_SAID, sorry: "{S} looks terribly sorry. 'It glowed so beautifully, I simply had to borrow it!'",
      suspects: CHAPTER_TWO, sources: ['scene', 'littlemen', 'greys', 'nordics', 'robodad'], says: BATTERY_SAYS },
  };
  /** A crime's own words: Chapter 1's muffins for a name it does not know. */
  const crimeOf = name => (typeof name === 'string' && Object.prototype.hasOwnProperty.call(CRIMES, name) ? CRIMES[name] : CRIMES.muffins);
  /** A chapter adds a crime of its own (from its own file): id, title, stamp, its clues' words (tags, each with
   *  icon, short, file, scene, seen, thief, lacks and its not), each suspect's traits, alibis, confessions,
   *  sorry, suspects, sources and the board's lines (says). What it leaves out is the muffins' own, so a crime
   *  told at the same treehouse may borrow their clues; a crime somewhere else writes its own tags. */
  function addCrime(def) {
    if (!def || typeof def !== 'object' || typeof def.id !== 'string' || !/^[a-z][a-z0-9]{0,23}$/.test(def.id)) throw new Error('A crime needs an id.');
    const base = CRIMES.muffins;
    CRIMES[def.id] = Object.assign({ title: 'Who did it?', stamp: '🔎', tags: base.tags, traits: {}, alibi: base.alibi, lacks: base.lacks, has: base.has,
      witness: base.witness, confess: {}, said: {}, sorry: base.sorry, suspects: [], sources: null, says: {} }, def);
    return CRIMES[def.id];
  }
  const castOf = id => { try { const F = typeof window !== 'undefined' && window.CryptidFriends; return F && F.byId ? F.byId(id) : null; } catch (e) { return null; } };
  /** What a suspect would leave behind at this crime: the crime's own list for it; else, for one of the cast, its
   *  own clue traits, or what follows from what it can do, how big it is and where it lives (only the clues this
   *  crime has words for). null for one the crime cannot use. */
  function traitsFor(crime, id) {
    if (Array.isArray(crime.traits[id])) return crime.traits[id];
    const f = castOf(id);
    if (!f) return null;
    const has = t => !!crime.tags[t];
    if (Array.isArray(f.clues)) return f.clues.filter(has);
    const can = Array.isArray(f.traits) ? f.traits : [], hab = Array.isArray(f.habitats) ? f.habitats : [], size = Number(f.size) || 1, moves = f.moves || '';
    const out = new Set(), add = (...ts) => ts.forEach(t => { if (has(t)) out.add(t); });
    if (f.fur) add('fur', 'hairy');
    if (can.includes('fly') || moves === 'fly') add('wings');
    if (can.includes('swim') || moves === 'swim') add('wet', 'splash');
    if (hab.some(h => /lake|sea|river|swamp|pond/.test(h))) add('weed');
    if (size >= 1.2) add('reach', 'bigfeet', 'stomp', 'heavy', 'footprints');
    if (can.includes('tall')) add('reach', 'climb');
    if (can.includes('strong')) add('stomp', 'heavy');
    if (can.includes('glow')) add('glow', 'shiny');
    if (can.includes('smell')) add('smell');
    if (can.includes('tiny') || size <= 0.6) add('small');
    if (can.includes('paws')) add('hands', 'fingers');
    if (moves === 'hop') add('hop');
    if (hab.includes('forest')) add('pine');
    if (hab.includes('moon') || hab.includes('spaceship')) add('space');
    if ((hab.includes('mountain') || hab.includes('northpole')) && can.includes('cold')) add('snow');
    return out.size ? [...out] : null;
  }
  /** A group (the Greys have, the Nordics are): known here, or so the cast says. */
  const isMany = id => PLURAL.has(id) || (() => { const f = castOf(id); return !!(f && (f.plural === true || f.group === true)); })();

  // ---- names and words ---------------------------------------------------------------------------
  function friendShort(id) {
    try { const F = typeof window !== 'undefined' && window.CryptidFriends; const f = F && F.byId ? F.byId(id) : null; if (f && f.short) return f.short; } catch (e) { /* the list here */ }
    return NAMES[id] || id;
  }
  /** A suspect's name in the middle of a sentence ('the Yeti'), and as a sentence begins with it ('The Yeti'). */
  const plainName = id => (id === 'robodad' ? 'RoboDad' : friendShort(id));
  const nameOf = id => cap(plainName(id));
  /** A suspect's name on its card: every word of a title begun with a capital ('The Fur-Bearing Trout'). */
  const titleOf = id => nameOf(id).split(' ').map(w => (/^(of|the)$/i.test(w) && w !== nameOf(id).split(' ')[0] ? w.toLowerCase() : w.split('-').map(cap).join('-'))).join(' ');
  const VERBS = { has: 'have', is: 'are', does: 'do', was: 'were', leaves: 'leave', glows: 'glow', lives: 'live', beeps: 'beep', rolls: 'roll', smells: 'smell', goes: 'go',
    knows: 'know', whispers: 'whisper', thinks: 'think', hops: 'hop', flies: 'fly', climbs: 'climb' };
  function fill(line, id, who) {
    const many = isMany(id);
    return line.replace(/\{S\}/g, nameOf(id)).replace(/\{F\}/g, who || nameOf(id)).replace(/\{(\w+)\}/g, (all, verb) => (VERBS[verb] ? (many ? VERBS[verb] : verb) : all));
  }
  const homeOf = id => {
    try { const F = window.CryptidFriends; const f = F && F.byId ? F.byId(id) : null; if (f && f.habitats && HOME[f.habitats[0]]) return HOME[f.habitats[0]]; } catch (e) { /* far away */ }
    return 'far, far away';
  };
  const alibiOf = (id, crime) => (crime || CRIMES.muffins).alibi[id] || { icon: '🗺️', short: nameOf(id) + ': far away', text: fill(`{S} {was} ${homeOf(id)} all night. Plenty of friends can say so.`, id) };

  // ---- the clues, and whom each fits -------------------------------------------------------------
  /** Whether a clue fits a suspect, by the traits the case was made with. */
  function clueFits(clue, id, traits) {
    const has = (traits[id] || []).includes(clue.tag);
    if (clue.kind === 'evidence') return has;
    if (clue.kind === 'not') return !has;
    if (clue.kind === 'alibi') return clue.clears !== id;
    return false;
  }
  const fitsOf = (clue, suspects, traits) => suspects.filter(id => clueFits(clue, id, traits));

  /** Every clue that could be told about this case: each fits the culprit. */
  function options(suspects, traits, culprit, every, known) {
    known = known || TAGS;
    const out = [];
    const tags = [...new Set(suspects.flatMap(id => traits[id]))].filter(tag => known[tag]);
    tags.forEach(tag => {
      const ev = { kind: 'evidence', tag };
      if (clueFits(ev, culprit, traits)) out.push(Object.assign(ev, { fits: fitsOf(ev, suspects, traits) }));
      if (known[tag].not) {
        const no = { kind: 'not', tag };
        if (clueFits(no, culprit, traits)) out.push(Object.assign(no, { fits: fitsOf(no, suspects, traits) }));
      }
    });
    suspects.filter(id => id !== culprit).forEach(id => {
      const al = { kind: 'alibi', clears: id };
      out.push(Object.assign(al, { fits: fitsOf(al, suspects, traits) }));
    });
    return every ? out : out.filter(k => k.fits.length < suspects.length);     // (a clue that rules nobody out: only when nothing else will do)
  }
  const keyOf = k => (k.kind === 'alibi' ? 'a:' + k.clears : k.tag);   // evidence and a "not" of one thing are never both told

  // The rules of a level, strictest first. A case that cannot be made under one is made under the next.
  function rulesFor(tier, loose, count) {
    return {
      nots: tier === 1 ? [0, 0] : (tier === 2 ? [0, 2] : [1, 3]),       // how many "not" clues: [at least, at most]
      alibis: loose >= 2 ? count - 1 : 2,
      sceneMin: loose >= 2 ? 1 : 2,                                     // the scene's clue fits at least this many
      eachMin: tier === 1 || loose >= 1 ? 1 : 2,                        // every other clue fits at least this many
      suspense: tier >= 2 && loose === 0,                               // the first two clues together leave two or more
      weights: tier === 1 ? { evidence: 0.8, not: 0, alibi: 0.2 } : (tier === 2 ? { evidence: 0.6, not: 0.25, alibi: 0.15 } : { evidence: 0.45, not: 0.35, alibi: 0.2 }),
    };
  }

  function attempt(sources, pool, suspects, traits, culprit, rule, rng) {
    const chosen = [], used = new Set();
    let nots = 0, alibis = 0;
    for (const from of sources) {
      const mine = pool.filter(k => {
        if (used.has(keyOf(k))) return false;
        if (k.kind === 'not' && nots >= rule.nots[1]) return false;
        if (k.kind === 'alibi' && (alibis >= rule.alibis || from === 'scene' || k.clears === from)) return false;
        if (from === 'scene') return k.fits.length >= rule.sceneMin;
        if (from === culprit && k.kind !== 'alibi' && k.fits.length < 2) return false;   // the culprit's own clue never gives it away
        return k.fits.length >= rule.eachMin;
      });
      // a kind first (by the level's weights, among the kinds there are), then one of that kind
      const kinds = ['evidence', 'not', 'alibi'].filter(kind => (rule.weights[kind] || 0) > 0 && mine.some(k => k.kind === kind));
      const total = kinds.reduce((sum, kind) => sum + rule.weights[kind], 0);
      if (!kinds.length || total <= 0) return null;
      let roll = rng() * total, kind = kinds[kinds.length - 1];
      for (const one of kinds) { roll -= rule.weights[one]; if (roll < 0) { kind = one; break; } }
      const take = pickOf(mine.filter(k => k.kind === kind), rng);
      chosen.push(Object.assign({ from }, take));
      used.add(keyOf(take));
      if (take.kind === 'not') nots += 1;
      if (take.kind === 'alibi') alibis += 1;
    }
    if (nots < rule.nots[0]) return null;
    if (!suspects.every(id => id === culprit || chosen.some(k => !k.fits.includes(id)))) return null;
    if (rule.suspense && chosen.length >= 2 && chosen[0].fits.filter(id => chosen[1].fits.includes(id)).length < 2) return null;
    return chosen;
  }

  /** A case that can always be made: the scene's evidence, then an alibi for each of the others. */
  function fallback(sources, pool, suspects, culprit, tier) {
    const allowed = pool.filter(k => tier > 1 || k.kind !== 'not');
    const evidence = allowed.filter(k => k.kind === 'evidence').sort((a, b) => b.fits.length - a.fits.length);
    const first = evidence[0] || allowed.find(k => k.kind !== 'alibi');
    const left = suspects.filter(id => id !== culprit && !(first && !first.fits.includes(id)));
    const chosen = [Object.assign({ from: 'scene' }, first)];
    const taken = k => chosen.some(c => keyOf(c) === keyOf(k));
    // alibis for whoever is left, each told by somebody who is not them; the last source first takes the
    // one only it can tell (an innocent cannot give an alibi for itself)
    sources.slice(1).forEach((from, i, rest) => {
      const later = rest.slice(i + 1), can = left.filter(id => id !== from);
      const id = can.find(one => later.includes(one)) || can[0];       // (one who tells later cannot tell its own)
      if (id) { left.splice(left.indexOf(id), 1); chosen.push({ from, kind: 'alibi', clears: id, fits: suspects.filter(s => s !== id) }); return; }
      const spare = allowed.find(k => k.kind !== 'alibi' && !taken(k) && (from !== culprit || k.fits.length >= 2))
        || allowed.find(k => k.kind === 'alibi' && k.clears !== from && !taken(k))
        || allowed.find(k => k.kind === 'alibi' && k.clears !== from);
      chosen.push(Object.assign({ from }, spare));
    });
    return chosen;
  }

  // ---- the words of a clue -----------------------------------------------------------------------
  function words(k, culprit, rng, crime) {
    crime = crime || CRIMES.muffins;
    const tag = crime.tags[k.tag], robo = k.from === 'robodad', scene = k.from === 'scene';
    const robodad = robo ? pickOf(OPEN_ROBO, rng) + ' ' : '';
    if (k.kind === 'alibi') {
      const al = alibiOf(k.clears, crime);
      return { icon: al.icon, short: al.short, text: (robo ? robodad : fill(pickOf(OPEN_FRIEND, rng), k.from) + ' ') + al.text };
    }
    if (k.kind === 'not') {
      if (scene) return { icon: tag.icon, short: tag.not.short, text: tag.not.scene };
      return { icon: tag.icon, short: tag.not.short, text: robodad + (robo ? 'His sensors noticed something: ' : nameOf(k.from) + ' noticed something: ') + tag.not.seen + '.' };
    }
    if (scene) return { icon: tag.icon, short: tag.short, text: tag.scene };
    const [how, what] = tag.seen;
    return { icon: tag.icon, short: tag.short, text: robodad + cap(fill(crime.witness[how][robo ? 1 : 0], k.from).replace('{x}', what)) };
  }

  /** Why an innocent suspect is ruled out by a clue, said gently. */
  function whyOut(k, id, crime) {
    crime = crime || CRIMES.muffins;
    if (k.kind === 'alibi') return `It cannot be ${plainName(id)}. ${alibiOf(id, crime).text}`;
    const tag = crime.tags[k.tag];
    if (k.kind === 'not') return `It cannot be ${plainName(id)}. ${tag.not.thief}. ${(crime.has[k.tag] && crime.has[k.tag][id]) || fill(tag.not.has, id) + '.'}`;
    return `It cannot be ${plainName(id)}. ${tag.thief}. ${(crime.lacks[k.tag] && crime.lacks[k.tag][id]) || fill(tag.lacks, id) + '.'}`;
  }

  // ---- the case ------------------------------------------------------------------------------------
  /** Who gives a clue, in order: the scene first, then each as given (a suspect, or a friend who is not one, such as
   *  the Little Green Men, whose saucer it was). Without a list: every suspect, RoboDad last (Chapter 1's way). */
  function sourcesFor(list, suspects) {
    if (Array.isArray(list)) {
      const out = ['scene'];
      list.forEach(id => { if (typeof id === 'string' && id !== 'scene' && !out.includes(id) && (suspects.includes(id) || NAMES[id])) out.push(id); });
      if (out.length >= 2) return out;
    }
    return ['scene'].concat(suspects.filter(id => id !== 'robodad'), suspects.includes('robodad') ? ['robodad'] : []);
  }
  function make(opts) {
    opts = opts || {};
    const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
    const level = clamp(3, 14, Math.round(Number(opts.level) || 7));
    const tier = tierOf(level);
    const crime = crimeOf(opts.crime);
    let suspects = [...new Set((Array.isArray(opts.suspects) ? opts.suspects : crime.suspects).filter(id => traitsFor(crime, id)))].slice(0, 6);
    if (suspects.length < 2) suspects = crime.suspects.slice();
    const culprit = suspects.includes(opts.culprit) ? opts.culprit : pickOf(suspects, rng);
    const traits = {};
    suspects.forEach(id => { traits[id] = traitsFor(crime, id).slice(); });
    const sources = sourcesFor(opts.sources || crime.sources, suspects);
    const useful = options(suspects, traits, culprit, false, crime.tags), every = options(suspects, traits, culprit, true, crime.tags);
    let chosen = null;
    for (let loose = 0; loose <= 2 && !chosen; loose++) {
      const rule = rulesFor(tier, loose, suspects.length);
      for (let tries = 0; tries < 400 && !chosen; tries++) chosen = attempt(sources, loose >= 1 ? every : useful, suspects, traits, culprit, rule, rng);
    }
    if (!chosen) chosen = fallback(sources, every, suspects, culprit, tier);
    const clues = chosen.map((k, i) => {
      const said = words(k, culprit, rng, crime);
      const out = { id: 'k' + (i + 1), from: k.from, kind: k.kind, icon: said.icon, short: said.short, text: said.text };
      if (k.kind === 'alibi') out.clears = k.clears; else out.tag = k.tag;
      return out;
    });
    const why = {};
    suspects.filter(id => id !== culprit).forEach(id => {
      const out = clues.find(k => !clueFits(k, id, traits));
      if (out) why[id] = whyOut(out, id, crime);
    });
    const confess = crime.confess[culprit] || fill(crime.sorry, culprit);
    return { v: 1, crime: crime.id, level, culprit, suspects, traits, clues, confess, why };
  }

  // ---- working it out --------------------------------------------------------------------------------
  const shaped = c => !!c && Array.isArray(c.suspects) && c.suspects.length >= 2 && Array.isArray(c.clues) && c.clues.length >= 1 && c.traits && typeof c.traits === 'object';
  function fits(aCase, id) { return shaped(aCase) && aCase.clues.every(k => clueFits(k, id, aCase.traits)); }
  function solve(aCase) {
    if (!shaped(aCase)) return null;
    const left = aCase.suspects.filter(id => fits(aCase, id));
    return left.length === 1 ? left[0] : null;
  }
  function ruledOut(aCase, id) { return shaped(aCase) ? aCase.clues.find(k => !clueFits(k, id, aCase.traits)) || null : null; }
  /** A case as it was kept, if it is still a whole one with exactly one answer. */
  function valid(aCase) { return shaped(aCase) && aCase.suspects.includes(aCase.culprit) && solve(aCase) === aCase.culprit ? aCase : null; }

  // ---- RoboDad, drawn ---------------------------------------------------------------------------------
  // A friendly boxy robot in steel grey (the board games' colour for him), on two little tank tracks,
  // with screen eyes that blink, a smile, buttons that twinkle and an aerial light. 106 units tall.
  function rounded(c, x, y, w, h, r, fill, stroke) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2; c.stroke(); }
  }
  function dot(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); c.fillStyle = fill; c.fill(); }
  function drawRobo(c, x, y, h, t) {
    if (!c || !(h > 0)) return null;
    t = Number(t) || 0;
    const k = h / 106, steel = '#B8C4D0', edge = '#7d8a9a', deep = '#4a5563', glass = '#6fe3ff';
    const bob = Math.sin(t * 3) * 0.9, swing = Math.sin(t * 2.2);
    c.save();
    try {
      c.translate(x, y); c.scale(k, k);
      // the tracks, their links running round
      rounded(c, -31, -17, 62, 17, 8.5, deep);
      [-19, 0, 19].forEach(wx => { dot(c, wx, -8.5, 6, '#9aa6b4'); dot(c, wx, -8.5, 2.4, deep); });
      c.strokeStyle = '#2f3742'; c.lineWidth = 1.4;
      for (let i = 0; i < 8; i++) { const px = -26 + ((i * 7 + t * 14) % 52); c.beginPath(); c.moveTo(px, -17); c.lineTo(px, -14.5); c.stroke(); }
      c.translate(0, bob);
      // arms, swinging a little, each with a claw
      [-1, 1].forEach(side => {
        c.save();
        c.translate(side * 23, -54); c.rotate(side * (0.32 + swing * 0.08));
        c.strokeStyle = edge; c.lineWidth = 6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(0, 0); c.lineTo(side * 6, 16); c.lineTo(side * 4, 28); c.stroke();
        c.strokeStyle = deep; c.lineWidth = 3;
        c.beginPath(); c.moveTo(side * 4, 28); c.lineTo(side * 9, 35); c.moveTo(side * 4, 28); c.lineTo(side * -1, 35); c.stroke();
        c.restore();
      });
      // the body, and its panel of buttons and a dial
      rounded(c, -24, -61, 48, 45, 8, steel, edge);
      rounded(c, -15, -54, 30, 25, 4, '#e3e9f0', edge);
      ['#ff5d5d', '#FFCB05', '#4ade80'].forEach((col, i) => dot(c, -8 + i * 8, -47, 2.6, Math.floor(t * 2 + i) % 3 === 0 ? '#ffffff' : col));
      dot(c, 0, -36.5, 5, '#c9d3de');
      c.strokeStyle = deep; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, -36.5); c.lineTo(Math.cos(t * 1.7) * 4, -36.5 + Math.sin(t * 1.7) * 4); c.stroke();
      // neck and head
      rounded(c, -6, -67, 12, 8, 2, edge);
      rounded(c, -23, -94, 46, 29, 9, steel, edge);
      const open = (t % 3.7) < 0.14 ? 0.12 : 1;                 // a blink now and then
      [-9.5, 9.5].forEach(ex => {
        c.beginPath(); c.ellipse(ex, -81, 6.4, Math.max(0.6, 6.4 * open), 0, 0, Math.PI * 2); c.fillStyle = '#1f2a36'; c.fill();
        c.beginPath(); c.ellipse(ex, -81, 5, Math.max(0.4, 5 * open), 0, 0, Math.PI * 2); c.fillStyle = glass; c.fill();
        if (open > 0.5) dot(c, ex + 1.2, -80, 2, '#0b3b4a');
      });
      c.strokeStyle = deep; c.lineWidth = 2.2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-8, -72); c.quadraticCurveTo(0, -67.5, 8, -72); c.stroke();
      // the aerial, its light blinking
      c.strokeStyle = edge; c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, -94); c.lineTo(0, -101); c.stroke();
      dot(c, 0, -103, 3.6, Math.floor(t * 1.6) % 2 ? '#ff5d5d' : '#ffd0d0');
    } finally { c.restore(); }
    return { x: x - 38 * k, y: y - 106 * k, w: 76 * k, h: 106 * k };
  }
  // ---- the cheeky raccoon, drawn ------------------------------------------------------------------------
  // Chapter 2's raccoon, who runs the Lost and Found: grey and furry, standing up on his back feet, a black mask
  // round his eyes, white brows and muzzle, round ears with pale rims, a big bushy tail with dark rings that
  // swishes, one little black hand waving and the other holding a shiny coin, and a cheeky grin. 100 units tall.
  function sparkle(c, x, y, r, fill) {
    if (!(r > 0.2)) return;
    c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
    c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.closePath(); c.fillStyle = fill; c.fill();
  }
  function oval(c, x, y, rx, ry, fill, turn) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), turn || 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); }
  function drawRaccoon(c, x, y, h, t) {
    if (!c || !(h > 0)) return null;
    t = Number(t) || 0;
    const k = h / 100, fur = '#9b9ea8', deep = '#3a3d45', pale = '#eeede8', belly = '#cac9c3', mask = '#2f3239', paw = '#2b2d33';
    const bob = Math.sin(t * 3.1) * 0.8, swish = Math.sin(t * 2.3) * 0.13, wave = Math.sin(t * 6.5) * 0.3;
    const open = (t % 4.3) < 0.14 ? 0.12 : 1;                                   // a blink now and then
    const twitch = Math.pow(Math.max(0, Math.sin(t * 1.7)), 12) * 0.35;        // and an ear, now and then
    c.save();
    try {
      c.translate(x, y); c.scale(k, k);
      // the tail, behind him: bushy, with dark rings, swishing
      c.save();
      c.translate(13, -17); c.rotate(swish);
      const P1 = [34, -2], P2 = [22, -50];
      const at = u => [2 * (1 - u) * u * P1[0] + u * u * P2[0], 2 * (1 - u) * u * P1[1] + u * u * P2[1]];
      const along = u => { const dx = 2 * (1 - u) * P1[0] + 2 * u * (P2[0] - P1[0]), dy = 2 * (1 - u) * P1[1] + 2 * u * (P2[1] - P1[1]), n = Math.hypot(dx, dy) || 1; return [dx / n, dy / n]; };
      c.beginPath();
      for (let i = 0; i <= 10; i++) { const u = i / 10, [px, py] = at(u), r = 8 + Math.sin(u * Math.PI) * 3.5; c.moveTo(px + r, py); c.arc(px, py, r, 0, Math.PI * 2); }
      c.fillStyle = fur; c.fill();
      c.save();
      c.clip();
      c.strokeStyle = deep; c.lineWidth = 5.5; c.lineCap = 'butt';
      [0.3, 0.5, 0.69, 0.86].forEach(u => { const [px, py] = at(u), [dx, dy] = along(u); c.beginPath(); c.moveTo(px + dy * 16, py - dx * 16); c.lineTo(px - dy * 16, py + dx * 16); c.stroke(); });
      const [tx, ty] = at(1);
      dot(c, tx, ty, 8.5, deep);
      c.restore();
      c.restore();
      // his back feet, then the rest of him, bobbing
      [-1, 1].forEach(side => oval(c, side * 9, -3.5, 7.5, 3.6, paw));
      c.translate(0, bob);
      oval(c, 0, -30, 18.5, 25, fur);
      oval(c, 0, -26, 11.5, 16.5, belly);
      oval(c, 0, -57, 11, 6, fur);
      // the shiny coin, and the hand that holds it
      dot(c, 7, -25, 4.8, '#c99a1d'); dot(c, 7, -25, 3.7, '#f6d04d');
      sparkle(c, 11, -30, 3 * (0.45 + 0.55 * Math.abs(Math.sin(t * 2.4))), '#fffbe0');
      c.strokeStyle = fur; c.lineWidth = 6.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(12, -45); c.quadraticCurveTo(16, -35, 8.5, -30); c.stroke();
      oval(c, 7.5, -29.5, 4.2, 3.4, paw);
      // the other hand up, waving hello
      c.save();
      c.translate(-12, -45); c.rotate(-0.35 + wave);
      c.strokeStyle = fur; c.lineWidth = 6.5;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(-9, -13); c.stroke();
      oval(c, -10.5, -16.5, 4.2, 4.6, paw);
      [[-13.6, -20], [-11.7, -21.4], [-9.4, -21.2], [-7.5, -19.6]].forEach(([fx, fy]) => dot(c, fx, fy, 1.4, paw));
      c.restore();
      // round ears with pale rims (one twitches now and then)
      [-1, 1].forEach(side => {
        c.save();
        c.translate(side * 11.5, -87); c.rotate(side * 0.22 + (side < 0 ? -twitch : 0));
        oval(c, 0, 0, 6.6, 8.2, pale);
        oval(c, 0, 1.2, 5.2, 6.6, fur);
        oval(c, 0, 1.8, 2.8, 4.2, deep);
        c.restore();
      });
      // fluffy cheeks with tufts, and the round head
      [-1, 1].forEach(side => {
        c.beginPath(); c.moveTo(side * 14, -76); c.lineTo(side * 26, -69); c.lineTo(side * 19, -67); c.lineTo(side * 24, -63); c.lineTo(side * 13, -62); c.closePath();
        c.fillStyle = fur; c.fill();
      });
      oval(c, 0, -73, 18, 14.5, fur);
      // white brows, the black mask (with a stripe down between the eyes), and the eyes, which blink
      [-1, 1].forEach(side => oval(c, side * 7.5, -81, 6, 2.8, pale, side * -0.15));
      oval(c, 0, -81.5, 1.8, 5, deep);
      [-1, 1].forEach(side => oval(c, side * 8, -74.5, 8.6, 5.6, mask, side * 0.12));
      oval(c, 0, -74, 4, 2.8, mask);
      [-1, 1].forEach(side => {
        const ex = side * 8, ey = -74.5;
        oval(c, ex, ey, 3.5, 3.8 * open, '#fbfaf6');
        if (open > 0.5) { oval(c, ex - side * 0.4, ey + 0.3, 2.3, 2.7, '#16171a'); dot(c, ex - side * 0.4 - 0.8, ey - 0.8, 0.9, '#ffffff'); }
      });
      // a pale muzzle, a shiny black nose, whiskers and a cheeky grin
      oval(c, 0, -66.5, 9.5, 6.8, pale);
      c.strokeStyle = 'rgba(255, 255, 255, 0.75)'; c.lineWidth = 0.7;
      [-1, 1].forEach(side => [-1, 1].forEach(d => { c.beginPath(); c.moveTo(side * 7, -66 + d); c.lineTo(side * 16, -67 + d * 2.5); c.stroke(); }));
      oval(c, 0, -69.6, 3, 2.1, '#1b1c20');
      dot(c, -0.9, -70.3, 0.8, '#80838c');
      c.strokeStyle = '#3b2b2b'; c.lineWidth = 1.3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, -67.5); c.lineTo(0, -65.6); c.stroke();
      c.beginPath(); c.moveTo(-5, -65.2); c.quadraticCurveTo(0, -60.4, 5, -65.2); c.stroke();
      oval(c, 1.3, -63.4, 1.9, 1.2, '#e8909f');
    } finally { c.restore(); }
    return { x: x - 36 * k, y: y - 100 * k, w: 86 * k, h: 100 * k };
  }
  // The Nordics, for a card where the friends have no picture of them: tall and calm, long golden hair, blue eyes,
  // a shiny one-piece silver suit with a little gold star on it, waving hello. 100 units tall.
  function drawNordic(c, x, y, h, t) {
    if (!c || !(h > 0)) return null;
    t = Number(t) || 0;
    const k = h / 100, suit = '#d3dae3', shade = '#9aa6b4', skin = '#f2d3bb', hair = '#f2c94c', hairDeep = '#d8a634';
    const sway = Math.sin(t * 1.8) * 1.2, wave = Math.sin(t * 5) * 0.3, open = (t % 4.7) < 0.14 ? 0.12 : 1;
    c.save();
    try {
      c.translate(x, y); c.scale(k, k);
      // long golden hair, down behind the shoulders
      c.beginPath(); c.moveTo(-10, -88); c.quadraticCurveTo(-16 + sway, -68, -12.5 + sway, -56); c.lineTo(12.5 + sway, -56); c.quadraticCurveTo(16 + sway, -68, 10, -88); c.closePath();
      c.fillStyle = hairDeep; c.fill();
      // legs and boots, the suit, its belt and its little star
      rounded(c, -9, -42, 7.5, 38, 3.5, suit); rounded(c, 1.5, -42, 7.5, 38, 3.5, suit);
      rounded(c, -10.5, -6.5, 10, 6.5, 3, shade); rounded(c, 0.5, -6.5, 10, 6.5, 3, shade);
      rounded(c, -12, -71, 24, 33, 7, suit);
      c.fillStyle = shade; c.fillRect(-12, -46, 24, 3);
      sparkle(c, -5, -62, 3.4, '#e7b31c');
      // one arm down, the other waving hello
      c.strokeStyle = suit; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(11, -66); c.lineTo(15, -52); c.lineTo(15.5, -42); c.stroke();
      dot(c, 15.5, -40, 3, skin);
      c.save();
      c.translate(-11, -66); c.rotate(wave);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(-8, -9); c.lineTo(-10, -17); c.stroke();
      dot(c, -10.5, -19.5, 3.1, skin);
      c.restore();
      // neck, face, hair on top and down each side
      rounded(c, -3, -77, 6, 8, 2, skin);
      oval(c, 0, -83, 8.5, 9.8, skin);
      c.beginPath(); c.ellipse(0, -86, 9.6, 8.2, 0, Math.PI, Math.PI * 2); c.quadraticCurveTo(3, -84, -1, -86.5); c.quadraticCurveTo(-5, -84, -9.6, -86); c.closePath();
      c.fillStyle = hair; c.fill();
      [-1, 1].forEach(side => { c.beginPath(); c.moveTo(side * 9.6, -86); c.quadraticCurveTo(side * 11.5 + sway * 0.5, -74, side * 10 + sway, -64); c.lineTo(side * 7.4 + sway * 0.6, -66); c.quadraticCurveTo(side * 8.4, -76, side * 7.8, -85); c.closePath(); c.fillStyle = hair; c.fill(); });
      // blue eyes that blink, rosy cheeks, a calm kind smile
      [-1, 1].forEach(side => {
        oval(c, side * 3.4, -82.5, 1.6, 1.9 * open, '#2f6fd6');
        if (open > 0.5) dot(c, side * 3.4 - 0.5, -83.1, 0.55, '#ffffff');
        oval(c, side * 5.4, -78.8, 1.7, 1.1, 'rgba(240, 128, 128, 0.45)');
      });
      c.strokeStyle = '#a0522d'; c.lineWidth = 1; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-2.6, -77.4); c.quadraticCurveTo(0, -75.6, 2.6, -77.4); c.stroke();
    } finally { c.restore(); }
    return { x: x - 25 * k, y: y - 100 * k, w: 50 * k, h: 100 * k };
  }
  /** A suspect's card: its own background, and the suspect in colour in the middle. */
  function portrait(canvas, id, t) {
    if (!canvas || !canvas.getContext) return;
    if (id !== 'robodad' && id !== 'raccoon') {
      const F = typeof window !== 'undefined' ? window.CryptidFriends : null;
      if (F && F.portrait && F.byId && F.byId(id)) { F.portrait(canvas, id, t); return; }
    }
    const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    c.save();
    try {
      c.clearRect(0, 0, W, H);
      const g = c.createLinearGradient(0, 0, 0, H);
      const own = { robodad: ['#d7e0ea', '#5b6b80'], raccoon: ['#dcefd8', '#4f7a55'], nordics: ['#e7e2ff', '#5a4c96'] }[id] || ['#e8e0d0', '#7a6a55'];
      g.addColorStop(0, own[0]); g.addColorStop(1, own[1]);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.beginPath(); c.ellipse(W / 2, H * 0.93, W * 0.3, H * 0.03, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(0,0,0,0.18)'; c.fill();
      if (id === 'robodad') drawRobo(c, W / 2, H * 0.93, Math.min(H * 0.84, (W * 0.9) / 0.76), t);
      else if (id === 'raccoon') { const size = Math.min(H * 0.88, (W * 0.92) / 0.86); drawRaccoon(c, W / 2 - size * 0.06, H * 0.93, size, t); }
      else if (id === 'nordics') drawNordic(c, W / 2, H * 0.93, Math.min(H * 0.86, (W * 0.9) / 0.5), t);
      else { c.fillStyle = '#2b2116'; c.font = `bold ${Math.round(H * 0.5)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', W / 2, H * 0.5); }
    } finally { c.restore(); }
  }

  return { make, solve, fits, ruledOut, valid, nameOf, plainName, titleOf, drawRobo, drawRaccoon, portrait, tierOf, crimeOf, addCrime, traitsFor, isMany, TRAITS, TAGS, ALIBI, CONFESS, CHAPTER_ONE,
    CHAPTER_TWO, CONFESS_SAID, CRIMES, _clueFits: clueFits, _options: options, _whyOut: whyOut, _drawNordic: drawNordic };
})();
if (typeof window !== 'undefined') window.Whodunit = Whodunit;

// ==================================================================================================
// The clue board: every clue the agent found, the suspects, and an accusation.
// ==================================================================================================
(function () {
  'use strict';
  if (typeof window === 'undefined') return;
  window.QuestMinis = window.QuestMinis || {};
  const W = Whodunit;
  const esc = text => String(text == null ? '' : text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const SAYS = {
    hello: 'Here are all the clues you found, agent. Who ate the muffins? When you know, tap them.',
    helloRead: 'Here are all the clues you found, agent. Listen carefully. Who ate the muffins?',
    tapClue: 'Tap a clue to hear it again.',
    sure: 'Was it {N}? Are you quite sure?',
    wrong: 'Have another think, agent.',
    last: 'Only one suspect is left. Who could it be?',
    hint: 'Here is a hint. Listen to this clue again.',
    hintAsk: 'Who does that rule out?',
    right: 'Case closed! Splendid detective work, agent.',
    share: 'Well, muffins are for sharing, after all. I shall bake another batch at once.',
  };

  window.QuestMinis.whodunit = function (host, o) {
    o = o || {};
    const say = typeof o.say === 'function' ? o.say : () => Promise.resolve(true);
    const alive = typeof o.alive === 'function' ? o.alive : () => true;
    const sound = typeof o.sound === 'function' ? o.sound : () => {};
    const pop = typeof o.pop === 'function' ? o.pop : () => {};
    const rng = typeof o.rng === 'function' ? o.rng : Math.random;
    const level = Math.max(3, Math.min(14, Math.round(Number(o.level) || 7)));
    const data = o.data || {};
    const given = W.valid(data.case);
    const asked = data.crime || (data.case && data.case.crime);
    const aCase = given || W.make(asked ? { level, rng, crime: asked } : { level, rng });   // not whole: a fresh one of its crime, so the board never sticks
    const crime = W.crimeOf(aCase.crime);
    const says = Object.assign({}, SAYS, crime.says), owns = crime.said || {};
    const tagOf = tag => crime.tags[tag];
    const tier = W.tierOf(level);
    const title = data.title || crime.title;
    const suspects = aCase.suspects, clues = aCase.clues;
    const used = [...new Set(clues.filter(k => k.kind !== 'alibi').map(k => k.tag))];
    const chips = id => (tier >= 3 ? '' : used.filter(tag => tagOf(tag) && (aCase.traits[id] || []).includes(tag)).map(tag => `<i title="${esc(tagOf(tag).file)}">${tagOf(tag).icon}</i>`).join(''));
    const sentence = (line, id) => line.replace('{N}', W.plainName(id));

    return new Promise(resolve => {
      let over = false, wrong = 0, hints = 0, busy = false, readTurn = 0, frame = 0, act = 0;
      const cleared = new Set();
      host.innerHTML = `
        <div class="qm-who qm-who-t${tier}">
          <div class="qm-who-top"><b>🔎 ${esc(title)}</b><span class="qm-who-say" aria-live="polite"></span></div>
          <div class="qm-who-suspects" style="--n:${suspects.length}">${suspects.map(id => `
            <button type="button" class="qm-who-suspect" data-id="${esc(id)}" aria-label="${esc(W.titleOf(id))}">
              <canvas width="240" height="240" aria-hidden="true"></canvas>
              <b>${esc(W.titleOf(id))}</b><span class="qm-who-chips">${chips(id)}</span><em class="qm-who-stamp"></em>
            </button>`).join('')}</div>
          <div class="qm-who-board" style="--n:${clues.length}">${clues.map((k, i) => `
            <button type="button" class="qm-who-clue ${esc(k.kind)}" data-clue="${i}">
              <span class="qm-who-pin" aria-hidden="true"></span>
              <span class="qm-who-icon" aria-hidden="true">${k.kind === 'alibi' ? `<canvas width="96" height="96" data-face="${esc(k.clears)}"></canvas>` : ''}<i>${k.icon}</i></span>
              <span class="qm-who-short">${esc(k.short)}</span><span class="qm-who-text">${esc(k.text)}</span>
            </button>`).join('')}</div>
          <div class="qm-who-foot">
            <button type="button" class="qm-who-btn" data-do="read">🔊 Read the clues</button>
            <button type="button" class="qm-who-btn" data-do="hint" hidden>💡 A hint</button>
          </div>
          <div class="qm-who-pick" hidden></div>
          <svg class="qm-who-strings" aria-hidden="true"></svg>
        </div>`;
      const root = host.querySelector('.qm-who');
      const line = root.querySelector('.qm-who-say');
      const cards = [...root.querySelectorAll('.qm-who-suspect')];
      const clueCards = [...root.querySelectorAll('.qm-who-clue')];
      const panel = root.querySelector('.qm-who-pick');
      const began = Date.now();
      const gone = () => over || !alive() || !document.body.contains(root);
      const finish = result => { if (over) return; over = true; cancelAnimationFrame(frame); resolve(result); };
      const leave = () => finish({ done: false });
      // a secret told on the road (Cryptid Quest's fortune telling frog): that suspect is not it, from the start
      const tips = (o.data && Array.isArray(o.data.hints) ? o.data.hints : []).filter(id => id !== aCase.culprit && suspects.includes(id));
      tips.forEach(id => {
        cleared.add(id);
        const c = cards.find(x => x.dataset.id === id);
        if (c) { c.classList.add('out'); const stamp = c.querySelector('.qm-who-stamp'); if (stamp) stamp.textContent = '🐸 Not it'; }
      });
      /** He says it, and it stays written while he does: with the voice off, for long enough to read. */
      const reading = text => Math.min(6000, Math.max(1200, String(text).length * 45));
      const tell = async (text, least) => {
        if (gone()) return false;
        line.textContent = text;
        const began = Date.now(), said = await say(text), left = (least || 0) - (Date.now() - began);
        if (left > 0 && !gone()) await wait(left);
        return said;
      };

      // the suspects' cards, alive (a few times a second is plenty)
      let last = 0;
      const faces = () => root.querySelectorAll('canvas[data-face]').forEach(cv => { try { W.portrait(cv, cv.dataset.face, 0.6); } catch (e) { /* a card without its face */ } });
      faces();
      const loop = () => {
        if (gone()) { if (!over) leave(); return; }
        const now = Date.now();
        if (now - last > 90) {
          last = now;
          const t = (now - began) / 1000;
          cards.forEach(card => { const cv = card.querySelector('canvas'); try { W.portrait(cv, card.dataset.id, card.classList.contains('out') ? 0 : t); } catch (e) { /* drawn next time */ } });
          const big = panel.hidden ? null : panel.querySelector('canvas');
          if (big) { try { W.portrait(big, big.dataset.id, t); } catch (e) { /* drawn next time */ } }
        }
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);

      // every line the board can say, made ready
      try {
        o.ahead && o.ahead([says.hello, says.helloRead, says.tapClue, says.wrong, says.last, says.hint, says.hintAsk, says.right, says.share, (owns[aCase.culprit] && typeof o.voice === 'function' ? owns[aCase.culprit][0] : aCase.confess)]
          .concat(clues.map(k => k.text), Object.values(aCase.why || {}), suspects.map(id => sentence(says.sure, id))));
      } catch (e) { /* said when it is needed */ }

      // ---- reading the clues out ----
      const lit = i => clueCards.forEach((el, j) => el.classList.toggle('now', j === i));
      const readOne = async i => {
        const mine = ++readTurn;
        lit(i); pop();
        await tell(clues[i].text);
        if (mine === readTurn && !gone()) lit(-1);
      };
      const readAll = async () => {
        const mine = ++readTurn;
        for (let i = 0; i < clues.length; i++) {
          if (mine !== readTurn || gone()) return;
          lit(i);
          await tell(clues[i].text, reading(clues[i].text));
          if (mine !== readTurn || gone()) return;
          await wait(250);
        }
        if (mine === readTurn) lit(-1);
      };
      clueCards.forEach((el, i) => el.addEventListener('click', () => { if (!over && !busy) readOne(i); }));
      root.querySelector('[data-do="read"]').addEventListener('click', () => { if (!over && !busy) { pop(); readAll(); } });

      // ---- the hint: a clue that rules out somebody still standing ----
      const hintBtn = root.querySelector('[data-do="hint"]');
      hintBtn.addEventListener('click', async () => {
        if (over || busy) return;
        const standing = suspects.filter(id => id !== aCase.culprit && !cleared.has(id));
        const k = standing.length ? W.ruledOut(aCase, standing[0]) : null;
        if (!k) return;
        hints += 1;
        pop();
        const i = clues.indexOf(k);
        readTurn += 1;
        clueCards.forEach((el, j) => el.classList.toggle('hinted', j === i));
        await tell(says.hint, 900);
        if (gone()) return;
        lit(i);
        await tell(k.text, reading(k.text));
        if (gone()) return;
        await tell(says.hintAsk);
      });

      // ---- an accusation ----
      const close = () => { panel.hidden = true; panel.innerHTML = ''; };
      const file = id => (aCase.traits[id] || []).map(tagOf).filter(Boolean);
      const ask = id => {
        if (over || busy || cleared.has(id)) return;
        act += 1;                                     // (whatever was being explained gives way)
        pop();
        readTurn += 1; lit(-1);
        panel.innerHTML = `
          <div class="qm-who-pick-card">
            <canvas width="300" height="300" data-id="${esc(id)}" aria-hidden="true"></canvas>
            <div class="qm-who-pick-text">
              <b>${esc(W.titleOf(id))}</b>
              <ul class="qm-who-file">${file(id).map(tag => `<li>${tier >= 3 ? '' : `<i aria-hidden="true">${tag.icon}</i>`}${esc(tag.file)}</li>`).join('')}</ul>
              <div class="qm-who-pick-buttons">
                <button type="button" class="qm-who-btn accuse" data-do="accuse">🔍 It was ${esc(W.plainName(id))}!</button>
                <button type="button" class="qm-who-btn" data-do="back">↩ Not sure</button>
              </div>
            </div>
          </div>`;
        panel.hidden = false;
        panel.querySelector('[data-do="back"]').addEventListener('click', () => { pop(); close(); });
        panel.querySelector('[data-do="accuse"]').addEventListener('click', () => accuse(id));
        tell(sentence(says.sure, id));
      };
      cards.forEach(card => card.addEventListener('click', () => ask(card.dataset.id)));

      const strings = () => {                         // red string from every clue to the one who did it
        const svg = root.querySelector('.qm-who-strings'), box = root.getBoundingClientRect();
        const to = cards.find(c => c.dataset.id === aCase.culprit).getBoundingClientRect();
        const tx = to.left + to.width / 2 - box.left, ty = to.top + to.height * 0.55 - box.top;
        svg.setAttribute('viewBox', `0 0 ${Math.round(box.width)} ${Math.round(box.height)}`);
        svg.innerHTML = clueCards.map((el, i) => {
          const r = el.getBoundingClientRect(), x = r.left + r.width / 2 - box.left, y = r.top + 8 - box.top;
          return `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" style="--d:${(i * 0.18).toFixed(2)}s"></line>`;
        }).join('') + `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="9"></circle>`;
        svg.classList.add('on');
      };

      const accuse = async id => {
        if (over || busy) return;
        busy = true;
        const mine = ++act;
        close();
        const card = cards.find(c => c.dataset.id === id);
        if (id === aCase.culprit) {
          sound(true);
          cards.forEach(c => { if (c !== card) { c.classList.add('out'); c.querySelector('.qm-who-stamp').textContent = 'Not it'; } });
          card.classList.add('caught');
          card.querySelector('.qm-who-stamp').textContent = `${crime.stamp} Found!`;
          root.classList.add('solved');
          hintBtn.hidden = true;
          root.querySelector('[data-do="read"]').hidden = true;
          try { strings(); } catch (e) { /* the string is a picture only */ }
          await tell(says.right, 1200);
          if (gone()) return leave();
          const owned = owns[aCase.culprit];
          if (owned && typeof o.voice === 'function') {             // the culprit owns up in their own voice
            line.textContent = aCase.confess;
            const began = Date.now();
            await say(owned[0]);
            if (gone()) return leave();
            try { await o.voice(aCase.culprit, owned[1]); } catch (e) { /* it is written all the same */ }
            const left = reading(aCase.confess) - (Date.now() - began);
            if (left > 0 && !gone()) await wait(left);
          } else await tell(aCase.confess, reading(aCase.confess));
          if (gone()) return leave();
          await tell(says.share, reading(says.share));
          if (gone()) return leave();
          const foot = root.querySelector('.qm-who-foot');
          foot.insertAdjacentHTML('beforeend', '<button type="button" class="qm-who-btn go" data-do="done">📁 Case closed ›</button>');
          const score = Math.max(10, [100, 60, 35, 15][Math.min(3, wrong)] - hints * 10);
          foot.querySelector('[data-do="done"]').addEventListener('click', () => { pop(); finish({ done: true, first: wrong === 0 && hints === 0, tries: wrong + 1, score, culprit: aCase.culprit }); });
          busy = false;
          return;
        }
        wrong += 1;
        sound(false);
        cleared.add(id);
        card.classList.add('out', 'wrong');
        card.querySelector('.qm-who-stamp').textContent = 'Not it';
        const standing = suspects.filter(s => !cleared.has(s));
        if (standing.length === 1) {                  // only the one who did it is left: never stuck
          cards.find(c => c.dataset.id === standing[0]).classList.add('last');
        } else hintBtn.hidden = false;
        busy = false;                                 // the next tap may come while it is explained
        const out = W.ruledOut(aCase, id);
        if (out) lit(clues.indexOf(out));
        const because = (aCase.why && aCase.why[id]) || (out ? 'It cannot be ' + W.plainName(id) + '. ' + out.text : says.wrong);
        await tell(because, reading(because));
        if (gone()) return leave();
        card.classList.remove('wrong');
        if (mine !== act || !panel.hidden) return;    // the player has moved on
        lit(-1);
        await tell(standing.length === 1 ? says.last : says.wrong);
      };

      // ---- off we go ----
      (async () => {
        if (tier === 1) {
          await tell(says.helloRead);
          if (!gone() && !busy) await readAll();
          if (!gone() && !busy && panel.hidden) line.textContent = says.hello;
        } else {
          await tell(says.hello);
          if (!gone() && !busy && panel.hidden) await tell(says.tapClue);
        }
      })();
    });
  };
})();
