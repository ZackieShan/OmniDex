/* OmniDex whodunit.js — Cryptid Quest: who did it?
 *
 * A case is made in code with exactly one answer. Its clues are found one at a time across a
 * chapter (the first at the scene, one from each friend as that friend is won over, one from
 * RoboDad when he turns up), and at the end the agent works out who did it on a clue board.
 *
 *   Whodunit.make({ suspects, level, rng, culprit })   a case: plain JSON, kept in a save
 *   Whodunit.solve(aCase)          the one suspect every clue fits; null when there is not exactly one
 *   Whodunit.fits(aCase, id)       whether every clue fits this suspect
 *   Whodunit.ruledOut(aCase, id)   the first clue that rules this suspect out (null when none does)
 *   Whodunit.nameOf(id)            a suspect's name as a sentence begins with it ('Bigfoot', 'The Yeti')
 *   Whodunit.drawRobo(c, x, y, h, t)  RoboDad: the middle of his wheels at x, y, h pixels tall, alive at t
 *   Whodunit.portrait(canvas, id, t)  a suspect's card: a friend's own (CryptidFriends.portrait), or RoboDad's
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
    robodad: ['metal', 'beep', 'glow', 'tracks', 'hands'],
  };
  // names, where cryptidfriends.js is not loaded (its own are used where it is)
  const NAMES = {
    bigfoot: 'Bigfoot', yeti: 'the Yeti', nessie: 'Nessie', champ: 'Champ', mothman: 'Mothman', melonheads: 'the Melon Heads',
    greys: 'the Greys', littlemen: 'the Little Green Men', flatwoods: 'the Flatwoods Monster', martians: 'the Martians',
    moonrabbit: 'the Moon Rabbit', jackalope: 'the jackalope', skunkape: 'the Skunk Ape', lovelandfrog: 'the Loveland Frog',
    hodag: 'the Hodag', nightcrawlers: 'the Fresno Nightcrawlers', kappa: 'the kappa', tsuchinoko: 'the tsuchinoko',
    bodmin: 'the Beast of Bodmin', gouger: 'the sidehill gouger', hoopsnake: 'the hoop snake', furtrout: 'the fur-bearing trout',
    teakettler: 'the teakettler', dropbear: 'the drop bear', batsquatch: 'Batsquatch', robodad: 'RoboDad',
  };
  const PLURAL = new Set(['melonheads', 'greys', 'littlemen', 'martians', 'nightcrawlers']);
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
    knows: 'know', whispers: 'whisper', thinks: 'think', hops: 'hop' };
  function fill(line, id, who) {
    const many = PLURAL.has(id);
    return line.replace(/\{S\}/g, nameOf(id)).replace(/\{F\}/g, who || nameOf(id)).replace(/\{(\w+)\}/g, (all, verb) => (VERBS[verb] ? (many ? VERBS[verb] : verb) : all));
  }
  const homeOf = id => {
    try { const F = window.CryptidFriends; const f = F && F.byId ? F.byId(id) : null; if (f && f.habitats && HOME[f.habitats[0]]) return HOME[f.habitats[0]]; } catch (e) { /* far away */ }
    return 'far, far away';
  };
  const alibiOf = id => ALIBI[id] || { icon: '🗺️', short: nameOf(id) + ': far away', text: fill(`{S} {was} ${homeOf(id)} all night. Plenty of friends can say so.`, id) };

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
  function options(suspects, traits, culprit, every) {
    const out = [];
    const tags = [...new Set(suspects.flatMap(id => traits[id]))].filter(tag => TAGS[tag]);
    tags.forEach(tag => {
      const ev = { kind: 'evidence', tag };
      if (clueFits(ev, culprit, traits)) out.push(Object.assign(ev, { fits: fitsOf(ev, suspects, traits) }));
      if (TAGS[tag].not) {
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
  function words(k, culprit, rng) {
    const tag = TAGS[k.tag], robo = k.from === 'robodad', scene = k.from === 'scene';
    const robodad = robo ? pickOf(OPEN_ROBO, rng) + ' ' : '';
    if (k.kind === 'alibi') {
      const al = alibiOf(k.clears);
      return { icon: al.icon, short: al.short, text: (robo ? robodad : fill(pickOf(OPEN_FRIEND, rng), k.from) + ' ') + al.text };
    }
    if (k.kind === 'not') {
      if (scene) return { icon: tag.icon, short: tag.not.short, text: tag.not.scene };
      return { icon: tag.icon, short: tag.not.short, text: robodad + (robo ? 'His sensors noticed something: ' : nameOf(k.from) + ' noticed something: ') + tag.not.seen + '.' };
    }
    if (scene) return { icon: tag.icon, short: tag.short, text: tag.scene };
    const [how, what] = tag.seen;
    return { icon: tag.icon, short: tag.short, text: robodad + cap(fill(WITNESS[how][robo ? 1 : 0], k.from).replace('{x}', what)) };
  }

  /** Why an innocent suspect is ruled out by a clue, said gently. */
  function whyOut(k, id) {
    if (k.kind === 'alibi') return `It cannot be ${plainName(id)}. ${alibiOf(id).text}`;
    const tag = TAGS[k.tag];
    if (k.kind === 'not') return `It cannot be ${plainName(id)}. ${tag.not.thief}. ${(HAS[k.tag] && HAS[k.tag][id]) || fill(tag.not.has, id) + '.'}`;
    return `It cannot be ${plainName(id)}. ${tag.thief}. ${(LACKS[k.tag] && LACKS[k.tag][id]) || fill(tag.lacks, id) + '.'}`;
  }

  // ---- the case ------------------------------------------------------------------------------------
  function make(opts) {
    opts = opts || {};
    const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
    const level = clamp(3, 14, Math.round(Number(opts.level) || 7));
    const tier = tierOf(level);
    let suspects = [...new Set((Array.isArray(opts.suspects) ? opts.suspects : CHAPTER_ONE).filter(id => TRAITS[id]))].slice(0, 6);
    if (suspects.length < 2) suspects = CHAPTER_ONE.slice();
    const culprit = suspects.includes(opts.culprit) ? opts.culprit : pickOf(suspects, rng);
    const traits = {};
    suspects.forEach(id => { traits[id] = TRAITS[id].slice(); });
    const sources = ['scene'].concat(suspects.filter(id => id !== 'robodad'), suspects.includes('robodad') ? ['robodad'] : []);
    const useful = options(suspects, traits, culprit, false), every = options(suspects, traits, culprit, true);
    let chosen = null;
    for (let loose = 0; loose <= 2 && !chosen; loose++) {
      const rule = rulesFor(tier, loose, suspects.length);
      for (let tries = 0; tries < 400 && !chosen; tries++) chosen = attempt(sources, loose >= 1 ? every : useful, suspects, traits, culprit, rule, rng);
    }
    if (!chosen) chosen = fallback(sources, every, suspects, culprit, tier);
    const clues = chosen.map((k, i) => {
      const said = words(k, culprit, rng);
      const out = { id: 'k' + (i + 1), from: k.from, kind: k.kind, icon: said.icon, short: said.short, text: said.text };
      if (k.kind === 'alibi') out.clears = k.clears; else out.tag = k.tag;
      return out;
    });
    const why = {};
    suspects.filter(id => id !== culprit).forEach(id => {
      const out = clues.find(k => !clueFits(k, id, traits));
      if (out) why[id] = whyOut(out, id);
    });
    const confess = CONFESS[culprit] || fill("{S} looks terribly sorry. 'They smelled so good, I simply could not stop at one!'", culprit);
    return { v: 1, crime: 'muffins', level, culprit, suspects, traits, clues, confess, why };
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
  /** A suspect's card: its own background, and the suspect in colour in the middle. */
  function portrait(canvas, id, t) {
    if (!canvas || !canvas.getContext) return;
    if (id !== 'robodad') {
      const F = typeof window !== 'undefined' ? window.CryptidFriends : null;
      if (F && F.portrait && F.byId && F.byId(id)) { F.portrait(canvas, id, t); return; }
    }
    const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    c.save();
    try {
      c.clearRect(0, 0, W, H);
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, id === 'robodad' ? '#d7e0ea' : '#e8e0d0'); g.addColorStop(1, id === 'robodad' ? '#5b6b80' : '#7a6a55');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.beginPath(); c.ellipse(W / 2, H * 0.93, W * 0.3, H * 0.03, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(0,0,0,0.18)'; c.fill();
      if (id === 'robodad') drawRobo(c, W / 2, H * 0.93, Math.min(H * 0.84, (W * 0.9) / 0.76), t);
      else { c.fillStyle = '#2b2116'; c.font = `bold ${Math.round(H * 0.5)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', W / 2, H * 0.5); }
    } finally { c.restore(); }
  }

  return { make, solve, fits, ruledOut, valid, nameOf, plainName, titleOf, drawRobo, portrait, tierOf, TRAITS, TAGS, ALIBI, CONFESS, CHAPTER_ONE, CONFESS_SAID, _clueFits: clueFits, _options: options, _whyOut: whyOut };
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
  const CONFESS_SAID = W.CONFESS_SAID;                  // (the case's maker keeps these: here they are only borrowed)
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
    const given = W.valid((o.data || {}).case);
    const aCase = given || W.make({ level, rng });         // a case that is not whole: a fresh one, so the board never sticks
    const tier = W.tierOf(level);
    const title = (o.data && o.data.title) || 'Who ate the muffins?';
    const suspects = aCase.suspects, clues = aCase.clues;
    const used = [...new Set(clues.filter(k => k.kind !== 'alibi').map(k => k.tag))];
    const chips = id => (tier >= 3 ? '' : used.filter(tag => (aCase.traits[id] || []).includes(tag)).map(tag => `<i title="${esc(W.TAGS[tag].file)}">${W.TAGS[tag].icon}</i>`).join(''));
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
        o.ahead && o.ahead([SAYS.hello, SAYS.helloRead, SAYS.tapClue, SAYS.wrong, SAYS.last, SAYS.hint, SAYS.hintAsk, SAYS.right, SAYS.share, (CONFESS_SAID[aCase.culprit] && typeof o.voice === 'function' ? CONFESS_SAID[aCase.culprit][0] : aCase.confess)]
          .concat(clues.map(k => k.text), Object.values(aCase.why || {}), suspects.map(id => sentence(SAYS.sure, id))));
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
        await tell(SAYS.hint, 900);
        if (gone()) return;
        lit(i);
        await tell(k.text, reading(k.text));
        if (gone()) return;
        await tell(SAYS.hintAsk);
      });

      // ---- an accusation ----
      const close = () => { panel.hidden = true; panel.innerHTML = ''; };
      const file = id => (W.TRAITS[id] ? (aCase.traits[id] || []).map(tag => W.TAGS[tag]).filter(Boolean) : []);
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
        tell(sentence(SAYS.sure, id));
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
          card.querySelector('.qm-who-stamp').textContent = '🧁 Found!';
          root.classList.add('solved');
          hintBtn.hidden = true;
          root.querySelector('[data-do="read"]').hidden = true;
          try { strings(); } catch (e) { /* the string is a picture only */ }
          await tell(SAYS.right, 1200);
          if (gone()) return leave();
          const owned = CONFESS_SAID[aCase.culprit];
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
          await tell(SAYS.share, reading(SAYS.share));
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
        const because = (aCase.why && aCase.why[id]) || (out ? 'It cannot be ' + W.plainName(id) + '. ' + out.text : SAYS.wrong);
        await tell(because, reading(because));
        if (gone()) return leave();
        card.classList.remove('wrong');
        if (mine !== act || !panel.hidden) return;    // the player has moved on
        lit(-1);
        await tell(standing.length === 1 ? SAYS.last : SAYS.wrong);
      };

      // ---- off we go ----
      (async () => {
        if (tier === 1) {
          await tell(SAYS.helloRead);
          if (!gone() && !busy) await readAll();
          if (!gone() && !busy && panel.hidden) line.textContent = SAYS.hello;
        } else {
          await tell(SAYS.hello);
          if (!gone() && !busy && panel.hidden) await tell(SAYS.tapClue);
        }
      })();
    });
  };
})();
