/* Cryptid Quest, Chapter 3: the Dream World.
 *
 * After the party for the Little Green Men the agent falls asleep in the treehouse, and wakes inside a dream whose
 * colors have drained away, whose lullaby is lost, or whose moonbeam is gone (three crimes, one each time it is
 * played). Dewdrop the Calm Fairy (Wellness) is the guide. Four places of the dream's own, each in two stages:
 *   the gray meadow    Color Lab: mixing, the rainbow bridge, tints and shades       the Loveland Frog
 *   the song clouds    a songbird's tune to copy, and a song of the agent's own      Caddy
 *   the calm grove     the calm tools, for a gentle giant lost in the dream          Mokele-mbembe
 *   the starlit sky    light mixing, and the science of light                        the Pleiadians
 * with the dream's mischief-makers (the Snallygaster, the Ahool, the Van Meter Visitor) and its kind guides (the
 * Sirians, the Arcturians, the Andromedans), decisions that change what comes later, an optional thank-you picnic
 * for an agent who made friends of the dream's troublemakers, and a little music-making challenge of its own
 * (QuestMinis.compose). It brings its own map, places, hat, things and songs (see docs/QUEST.md, "Writing a
 * chapter"), and adds itself to the book; the expedition (quest.js) plays it. Every line is written in the Vary
 * grammar, so that it is never heard the same way twice. Gentle, colorful, musical, calm: the wind-down chapter. */
'use strict';
(function () {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const Book = root.QuestBook || (typeof QuestBook !== 'undefined' ? QuestBook : null);
  if (!Book || !Book.addChapter) return;
  const TAU = Math.PI * 2;

  // =========================================================================================
  // The dream's crimes: three of them, told with the same kinds of clue at three places in the dream
  // =========================================================================================
  // The suspects are the dream's mischief-makers, the cheeky raccoon and RoboDad. What each leaves behind:
  // the Snallygaster (a winged dragon of Maryland's old stories, with scales, a hard beak and a loud screech),
  // the Ahool (a great bat of Java, furry, with a call that gives it its name, at home in the dark), the Van Meter
  // Visitor (huge bat wings and a horn on its head that shone a beam of light, people said in 1903), the raccoon
  // (small, furry, clever little hands, loves shiny things, sees well at night) and RoboDad (steel, glows, beeps,
  // wheels). Every two of the five leave something different.
  const SUSPECTS = ['snallygaster', 'ahool', 'vanmeter', 'raccoon', 'robodad'];
  const SOURCES = ['scene', 'lovelandfrog', 'caddy', 'mokele', 'pleiadians', 'robodad'];
  const TRAITS = {
    snallygaster: ['wings', 'scales', 'beak', 'loud'],
    ahool: ['wings', 'hairy', 'loud', 'dark'],
    vanmeter: ['wings', 'glow', 'horn', 'dark'],
    raccoon: ['hairy', 'small', 'paws', 'shiny', 'dark'],
    robodad: ['glow', 'beep', 'tracks', 'metal'],
  };
  /** The clues' own words, at one place in the dream: `spot` (the paint well), `near` (by the paint well), `what`. */
  function dreamTags(spot, near, what) {
    const note = `A note ${near} says:`, owl = 'Signed, the Dream Owl.';
    return {
      wings: {
        icon: '💨', short: 'Flowers blown flat', file: 'Has wings',
        scene: `The dream flowers ${near} are all blown flat, as if great wings had flapped there.`,
        seen: ['found', `the dream flowers ${near} all blown flat, as if great wings had flapped there`],
        thief: 'The thief flapped in on great wings', lacks: '{S} {has} no wings',
        not: { short: 'Nothing flew in', scene: `${note} nothing flew anywhere near ${spot} all night. ${owl}`,
          seen: `nothing flew anywhere near ${spot} all night`, thief: 'Nothing flew in all night', has: '{S} always {flies} about on great wings' },
      },
      scales: {
        icon: '🐉', short: 'A shiny scale', file: 'Has scales',
        scene: `A shiny green scale is lying on the ground ${near}.`,
        seen: ['found', `a shiny green scale on the ground ${near}`],
        thief: 'The thief dropped a shiny scale', lacks: '{S} {has} no scales at all',
        not: { short: 'No scales', scene: `There is not a single scale anywhere near ${spot}.`,
          seen: `there was not a single scale anywhere near ${spot}`, thief: 'The thief left no scales at all', has: '{S} {is} covered in shiny scales' },
      },
      beak: {
        icon: '🐦', short: 'A peck mark', file: 'Has a beak',
        scene: `There is a little peck mark on ${spot}, made by a hard, pointy beak.`,
        seen: ['found', `a little peck mark on ${spot}, made by a hard, pointy beak`],
        thief: 'The thief pecked with a hard, pointy beak', lacks: '{S} {has} no beak',
      },
      loud: {
        icon: '📢', short: 'A great loud call', file: 'Very loud',
        scene: `${note} heard a great loud call in the night. ${owl}`,
        seen: ['heard', `a great loud call in the night, ${near}`],
        thief: 'The thief made a great loud call', lacks: '{S} {is} far too quiet for a call like that',
        not: { short: 'Not a sound', scene: `${note} it was as quiet as a whisper all night long. ${owl}`,
          seen: `it was as quiet as a whisper ${near} all night long`, thief: 'The thief was as quiet as a whisper', has: '{S} {is} far too loud to keep that quiet' },
      },
      hairy: {
        icon: '🧶', short: 'A few soft hairs', file: 'Has fur',
        scene: `A few soft hairs are caught on ${spot}.`,
        seen: ['found', `a few soft hairs caught on ${spot}`],
        thief: 'The thief left a few soft hairs', lacks: '{S} {has} no fur at all',
        not: { short: 'Not one hair', scene: `There is not one single hair on ${spot}. Not one!`,
          seen: `there was not one single hair on ${spot}`, thief: 'The thief left no hair at all', has: '{S} {is} furry all over' },
      },
      dark: {
        icon: '🌑', short: 'Lamps out', file: 'Sees in the dark',
        scene: `The dream lamps ${near} were out all night, so the thief must see in the dark.`,
        seen: ['knows', `the dream lamps ${near} were out all night, so the thief must see in the dark`],
        thief: 'The thief found the way in the dark', lacks: '{S} cannot see in the dark',
        not: { short: 'Lamps on', scene: `The dream lamps ${near} were on all night, and the thief needed them to see.`,
          seen: `the thief needed the dream lamps to see the way to ${spot}`, thief: 'The thief needed a lamp to see', has: '{S} can see in the dark perfectly well' },
      },
      glow: {
        icon: '💡', short: 'A bright glow', file: 'Glows',
        scene: `${note} saw a bright glow there at midnight. ${owl}`,
        seen: ['saw', `a bright glow ${near} at midnight`],
        thief: 'The thief glowed brightly', lacks: '{S} {does} not glow',
        not: { short: 'No glow at all', scene: `${note} no light at all came near all night. ${owl}`,
          seen: `no light at all came near ${spot} all night`, thief: 'The thief made no light at all', has: '{S} {glows} brightly' },
      },
      horn: {
        icon: '🦄', short: 'A round hole', file: 'Has a horn',
        scene: `There is a little round hole in ${spot}, poked by something with a horn.`,
        seen: ['found', `a little round hole in ${spot}, poked by something with a horn`],
        thief: 'The thief poked it with a horn', lacks: '{S} {has} no horn',
      },
      small: {
        icon: '🐭', short: 'The tiny gap', file: 'Very small',
        scene: `The dream gate ${near} was locked, so the thief squeezed through the tiny gap underneath. Only somebody small could fit!`,
        seen: ['knows', `the dream gate ${near} was locked, so the thief must have squeezed through the tiny gap under it`],
        thief: 'The thief squeezed through the tiny gap', lacks: '{S} {is} far too big for the tiny gap',
        not: { short: 'Too big to fit', scene: `${note} the thief was far too big for the tiny gap under the gate. ${owl}`,
          seen: 'the thief was far too big for the tiny gap under the dream gate', thief: 'The thief was far too big for the tiny gap',
          has: '{S} could slip through the tiny gap easily' },
      },
      paws: {
        icon: '🐾', short: 'Little handprints', file: 'Clever little hands',
        scene: `There are little handprints all over ${spot}, with five tiny fingers each.`,
        seen: ['found', `little handprints all over ${spot}, with five tiny fingers each`],
        thief: 'The thief left little handprints', lacks: '{S} {has} no clever little hands',
      },
      shiny: {
        icon: '🥄', short: 'Shiny beads gone', file: 'Loves shiny things',
        scene: `Every shiny dream bead ${near} has gone too!`,
        seen: ['saw', `somebody filling a sack with every shiny dream bead ${near}`],
        thief: 'The thief took every shiny thing in sight', lacks: '{S} {does} not collect shiny things',
        not: { short: 'Beads still there', scene: `Every shiny dream bead ${near} is still there. The thief only took ${what}.`,
          seen: `every shiny dream bead ${near} was still there in the morning`, thief: 'The thief left every shiny thing behind',
          has: '{S} could never leave a shiny thing behind' },
      },
      beep: {
        icon: '🔊', short: 'A beep-boop', file: 'Beeps',
        scene: `${note} heard a loud beep-boop at midnight. ${owl}`,
        seen: ['heard', `a loud beep-boop ${near} at midnight`],
        thief: 'The thief went beep-boop', lacks: '{S} {does} not beep',
        not: { short: 'No beeps', scene: `${note} not one beep all night. ${owl}`,
          seen: `there was not one single beep ${near} all night`, thief: 'Not one beep was heard all night', has: '{S} {beeps} all day long' },
      },
      tracks: {
        icon: '🛤️', short: 'Wheel tracks', file: 'Rolls on wheels',
        scene: `There are two little wheel tracks in the dream dust, right up to ${spot}.`,
        seen: ['found', `two little wheel tracks in the dream dust ${near}`],
        thief: 'The thief left wheel tracks', lacks: '{S} {has} no wheels',
        not: { short: 'No wheel tracks', scene: 'There are no wheel tracks anywhere in the dream dust.',
          seen: `there were no wheel tracks anywhere ${near}`, thief: 'The thief left no wheel tracks', has: '{S} {rolls} about on wheels' },
      },
      metal: {
        icon: '🔩', short: 'A little bolt', file: 'Made of steel',
        scene: `A shiny little steel bolt is lying on the ground ${near}.`,
        seen: ['found', `a shiny little steel bolt ${near}`],
        thief: 'The thief dropped a little steel bolt', lacks: '{S} {is} not made of steel',
      },
    };
  }
  // A suspect's own way of saying why a clue cannot be theirs ...
  const LACKS = {
    wings: { raccoon: 'The cheeky raccoon has no wings. He can only climb.', robodad: 'RoboDad has no wings. He rolls about on wheels.' },
    scales: { ahool: 'The Ahool is furry all over, with no scales at all.', vanmeter: 'The Van Meter Visitor had smooth bat wings, people said, not scales.',
      raccoon: 'The cheeky raccoon is furry, not scaly.', robodad: 'RoboDad is made of steel, not scales.' },
    beak: { ahool: 'The Ahool has a furry face like a monkey, people say, not a beak.', vanmeter: 'The Van Meter Visitor has a horn on its head, not a beak.',
      raccoon: 'The cheeky raccoon has a little pointy nose, not a beak.', robodad: 'RoboDad has a screen for a face, not a beak.' },
    loud: { vanmeter: 'The Van Meter Visitor shone a light, people said, but it flew without a sound.', raccoon: 'The cheeky raccoon only chitters, ever so softly.',
      robodad: 'RoboDad beeps, but he never calls out like that.' },
    hairy: { snallygaster: 'The Snallygaster has scales and feathers, people say, but no fur.', vanmeter: 'The Van Meter Visitor had no fur at all, people said.',
      robodad: 'RoboDad is shiny steel all over, with no fur at all.' },
    dark: { snallygaster: 'The Snallygaster cannot see a thing in the dark.', robodad: 'RoboDad needs his headlights to see in the dark.' },
    glow: { snallygaster: 'The Snallygaster does not glow, not even a little.', ahool: 'The Ahool is a creature of the night. It never glows.',
      raccoon: 'The cheeky raccoon does not glow. He only wishes he did.' },
    horn: { snallygaster: 'The Snallygaster has a beak, not a horn.', ahool: 'The Ahool has no horn on its head.', raccoon: 'The cheeky raccoon has round fuzzy ears, not a horn.',
      robodad: 'RoboDad has an antenna, not a horn.' },
    small: { snallygaster: 'The Snallygaster is far too big to squeeze through that gap.', ahool: 'The Ahool has enormous wings. It could never squeeze through.',
      vanmeter: 'The Van Meter Visitor was huge, people said, far too big for the gap.', robodad: 'RoboDad is far too square to squeeze through the gap.' },
    paws: { snallygaster: 'The Snallygaster has claws, not clever little hands.', ahool: 'The Ahool has wings, not little hands.',
      vanmeter: 'The Van Meter Visitor has wings, not little hands.', robodad: 'RoboDad has big clumsy claws, not little hands.' },
    shiny: { snallygaster: 'The Snallygaster only wants colors, not shiny beads.', ahool: 'The Ahool only wants a good night of sleep, not shiny beads.',
      vanmeter: 'The Van Meter Visitor is shiny enough already.', robodad: 'RoboDad is shiny enough already, thank you.' },
    beep: { snallygaster: 'The Snallygaster screeches, but it never beeps.', ahool: 'The Ahool calls out, but it never beeps.',
      vanmeter: 'The Van Meter Visitor never beeps.', raccoon: 'The cheeky raccoon chitters, but he never beeps.' },
    tracks: { snallygaster: 'The Snallygaster flies. It has no wheels.', ahool: 'The Ahool flies. It has no wheels.', vanmeter: 'The Van Meter Visitor flies. It has no wheels.',
      raccoon: 'The cheeky raccoon scurries on paws, not wheels.' },
    metal: { snallygaster: 'The Snallygaster has a shiny beak, but it is not made of steel.', ahool: 'The Ahool is soft and furry, not steel.',
      vanmeter: 'The Van Meter Visitor is not made of steel.', raccoon: 'The cheeky raccoon is soft and furry, not steel.' },
  };
  // ... and why a "not" clue cannot be about them
  const HAS = {
    wings: { snallygaster: 'The Snallygaster flaps about on great big wings.', ahool: 'The Ahool has enormous bat wings.', vanmeter: 'The Van Meter Visitor had huge bat wings, people said.' },
    scales: { snallygaster: 'The Snallygaster is covered in shiny scales, people say.' },
    loud: { snallygaster: 'The Snallygaster screeches very loudly, people say.', ahool: 'The Ahool calls its own name, ahool, very loudly.' },
    hairy: { ahool: 'The Ahool is furry all over.', raccoon: 'The cheeky raccoon is furry all over, even his stripy tail.' },
    dark: { ahool: 'The Ahool can see in the dark perfectly well.', vanmeter: 'The Van Meter Visitor flew about at night, people said.', raccoon: 'The cheeky raccoon is out and about every night.' },
    glow: { vanmeter: 'The Van Meter Visitor shone a bright beam from its horn, people said.', robodad: 'RoboDad has glowing lights all over.' },
    small: { raccoon: 'The cheeky raccoon is small enough to squeeze through anything.' },
    shiny: { raccoon: 'The cheeky raccoon could never leave a shiny thing behind.' },
    beep: { robodad: 'RoboDad beeps all day long.' },
    tracks: { robodad: 'RoboDad rolls about on wheels.' },
  };
  // where each was all night (in the dream): what everybody saw
  const ALIBI = {
    snallygaster: { icon: '🏰', short: 'Snallygaster: castle', text: 'The Snallygaster was asleep on top of a dream castle all night. The dream owls watched it snore.' },
    ahool: { icon: '🌴', short: 'Ahool: palm tree', text: 'The Ahool was hanging upside down in a dream palm tree all night. Everybody heard it yawning.' },
    vanmeter: { icon: '🌾', short: 'Visitor: old barn', text: 'The Van Meter Visitor was sleeping in an old dream barn all night. The cows saw its horn glowing there.' },
    raccoon: { icon: '📦', short: 'Raccoon: Lost and Found', text: 'The cheeky raccoon was at the Lost and Found all night, sorting odd socks. The dream owls watched him do it.' },
    robodad: { icon: '🔌', short: 'RoboDad: charging', text: 'RoboDad was plugged into his charger all night. His battery log shows he never moved.' },
  };
  const WITNESS = {
    found: ['{F} found something: {x}.', 'His sensors found something: {x}.'],
    saw: ['{F} saw something in the night: {x}.', 'His camera saw something in the night: {x}.'],
    heard: ['{F} heard something in the night: {x}.', 'His microphone heard something in the night: {x}.'],
    knows: ['{F} {knows} something important: {x}.', 'His memory chip says something important: {x}.'],
  };
  /** A crime of the dream: its place, what was taken, the culprits' own words, the board's lines. */
  function dreamCrime(id, title, stamp, spot, near, what, said, says, sorry) {
    const confess = {};
    Object.keys(said).forEach(k => { confess[k] = `${said[k][0]} '${said[k][1]}'`; });
    return { id, title, stamp, tags: dreamTags(spot, near, what), traits: TRAITS, alibi: ALIBI, lacks: LACKS, has: HAS, witness: WITNESS,
      confess, said, sorry, suspects: SUSPECTS.slice(), sources: SOURCES.slice(), says };
  }
  const CRIMES = [
    dreamCrime('dreamcolors', 'Who drained the colors?', '🎨', 'the paint well', 'by the paint well', 'the colors', {
      snallygaster: ['The Snallygaster tucks its head under its gray wing.', 'My wings have always been gray. I only wanted to be bright, like the rest of the dream!'],
      ahool: ['The Ahool hides its furry face behind its great big wings.', 'I thought the colors were keeping me awake. They are so very bright!'],
      vanmeter: ["The Van Meter Visitor's horn flickers pink.", 'I wanted to shine my light through every color at once. Just to see the rainbow!'],
      raccoon: ['The cheeky raccoon covers his mask with his little hands.', 'They were so shiny and swirly! I took them to the Lost and Found. I was going to give them back. Probably.'],
      robodad: ["RoboDad's lights flash pink, then green, then pink again.", 'I wanted to paint myself in every color. Gray is so last year. Beep.'],
    }, {
      hello: 'Here are all the clues you found, agent. Who drained the colors? When you know, tap them.',
      helloRead: 'Here are all the clues you found, agent. Listen carefully. Who drained the colors?',
      right: 'Case closed! Top notch dream detective work, agent.',
      share: 'The colors go back into the paint well, and the whole dream glows again!',
    }, "{S} looks terribly sorry. 'The colors were so lovely, I simply had to borrow them!'"),
    dreamCrime('lullaby', 'Who took the lullaby?', '🎵', 'the music box', 'by the music box', 'the lullaby', {
      snallygaster: ['The Snallygaster goes pink right to the tip of its beak.', 'I only wanted a song of my very own. Nobody ever sings to a Snallygaster!'],
      ahool: ['The Ahool lets out a tiny, quiet ahool.', 'I could not fall asleep without a lullaby. I thought if I kept it, I could hear it every night!'],
      vanmeter: ['The Van Meter Visitor dims its horn and looks at its feet.', 'I wanted it to play while I shone my light. A song and a light show, together!'],
      raccoon: ['The cheeky raccoon covers his mask with his little hands.', 'The music box was so shiny! I took it to the Lost and Found. I was going to give it back. Probably.'],
      robodad: ["RoboDad's lights flash pink, then green, then pink again.", 'I wanted a new ringtone. That one was very catchy. Beep.'],
    }, {
      hello: 'Here are all the clues you found, agent. Who took the lullaby? When you know, tap them.',
      helloRead: 'Here are all the clues you found, agent. Listen carefully. Who took the lullaby?',
      right: 'Case closed! Top notch dream detective work, agent.',
      share: 'The lullaby goes back into the music box, and the whole dream yawns happily.',
    }, "{S} looks terribly sorry. 'The song was so lovely, I simply had to borrow it!'"),
    dreamCrime('moonbeam', 'Who took the moonbeam?', '🌙', 'the moon ladder', 'by the moon ladder', 'the moonbeam', {
      snallygaster: ['The Snallygaster hides its beak under its wing.', 'I wanted to see my scales sparkle in the moonlight. Just for a little while!'],
      ahool: ['The Ahool wraps itself up in its great big wings.', 'It was so bright that I could not sleep. I only wanted to tuck it away for one night!'],
      vanmeter: ["The Van Meter Visitor's horn flickers, very softly.", 'I wanted the brightest light in the sky to be mine. That was not very kind of me.'],
      raccoon: ['The cheeky raccoon covers his mask with his little hands.', 'It was so shiny! I took it to the Lost and Found. I was going to give it back. Probably.'],
      robodad: ["RoboDad's lights flash pink, then green, then pink again.", 'My battery was low, and the moonbeam glowed so nicely. I only had a little sip of light. Beep.'],
    }, {
      hello: 'Here are all the clues you found, agent. Who took the moonbeam? When you know, tap them.',
      helloRead: 'Here are all the clues you found, agent. Listen carefully. Who took the moonbeam?',
      right: 'Case closed! Top notch dream detective work, agent.',
      share: 'The moonbeam goes back up the moon ladder, and the moon glows like a lantern again!',
    }, "{S} looks terribly sorry. 'It shone so beautifully, I simply had to borrow it!'"),
  ];
  const W = root.Whodunit;
  if (W && typeof W.addCrime === 'function') CRIMES.forEach(def => W.addCrime(def));

  // =========================================================================================
  // The dream's places: painted on the expedition's scenes (800 by 600) and every challenge's backdrop
  // =========================================================================================
  /** A little seeded chance, so that a place looks the same every time it is painted. */
  const seeded = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const sky = (c, w, h, stops) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    stops.forEach(([at, ink]) => g.addColorStop(at, ink));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  };
  const puff = (c, x, y, r, ink, alpha) => {
    c.globalAlpha = alpha == null ? 1 : alpha;
    c.fillStyle = ink;
    [[0, 0, 1], [-0.9, 0.25, 0.7], [0.9, 0.25, 0.72], [-0.45, -0.35, 0.75], [0.45, -0.3, 0.7], [-1.5, 0.45, 0.5], [1.5, 0.45, 0.52]].forEach(([dx, dy, k]) => {
      c.beginPath(); c.arc(x + dx * r, y + dy * r, Math.max(1, r * k), 0, TAU); c.fill();
    });
    c.globalAlpha = 1;
  };
  const glowAt = (c, x, y, r, ink, alpha) => {
    const g = c.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
    g.addColorStop(0, ink); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalAlpha = alpha == null ? 1 : alpha;
    c.fillStyle = g; c.beginPath(); c.arc(x, y, Math.max(1, r), 0, TAU); c.fill();
    c.globalAlpha = 1;
  };
  const hills = (c, w, h, y0, amp, ink, phase) => {
    c.fillStyle = ink;
    c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) c.lineTo(x, y0 - amp * (0.5 + 0.5 * Math.sin(x / w * TAU * 1.3 + (phase || 0))));
    c.lineTo(w, h); c.closePath(); c.fill();
  };
  const RAINBOW = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'];
  const flower = (c, x, y, size, petal, middle, stem) => {
    c.strokeStyle = stem; c.lineWidth = Math.max(1, size * 0.18); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y + size * 2.6); c.quadraticCurveTo(x + size * 0.4, y + size * 1.3, x, y); c.stroke();
    c.fillStyle = petal;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; c.beginPath(); c.ellipse(x + Math.cos(a) * size * 0.62, y + Math.sin(a) * size * 0.62, size * 0.5, size * 0.32, a, 0, TAU); c.fill(); }
    c.fillStyle = middle; c.beginPath(); c.arc(x, y, size * 0.38, 0, TAU); c.fill();
  };
  /** A note of music, drawn (one, or two joined by a beam). */
  const notes = (c, x, y, size, ink, double) => {
    c.fillStyle = ink; c.strokeStyle = ink; c.lineWidth = Math.max(1, size * 0.12);
    c.beginPath(); c.ellipse(x, y, size * 0.36, size * 0.26, -0.4, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(x + size * 0.32, y); c.lineTo(x + size * 0.32, y - size * 1.1); c.stroke();
    if (double) {
      c.beginPath(); c.ellipse(x + size * 0.8, y - size * 0.2, size * 0.36, size * 0.26, -0.4, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(x + size * 1.12, y - size * 0.2); c.lineTo(x + size * 1.12, y - size * 1.3); c.stroke();
      c.lineWidth = Math.max(1, size * 0.22); c.beginPath(); c.moveTo(x + size * 0.32, y - size * 1.1); c.lineTo(x + size * 1.12, y - size * 1.3); c.stroke();
    } else {
      c.beginPath(); c.moveTo(x + size * 0.32, y - size * 1.1); c.quadraticCurveTo(x + size * 0.85, y - size * 0.8, x + size * 0.62, y - size * 0.4); c.stroke();
    }
  };

  const PLACES = {
    // The meadow: gray when the dream has lost its colors, in bloom once they come back.
    dreammeadow: {
      back(c, w, h, when) {
        const gray = when !== 'bloom', r = seeded(31);
        sky(c, w, h, gray ? [[0, '#c4c5ce'], [0.6, '#dcdce2'], [1, '#a9abb5']] : [[0, '#c7b6ff'], [0.45, '#ffd3e8'], [1, '#fff1c4']]);
        if (!gray) {                                       // a rainbow over the hills
          RAINBOW.forEach((ink, i) => {
            c.strokeStyle = ink; c.globalAlpha = 0.55; c.lineWidth = Math.max(4, w * 0.018);
            c.beginPath(); c.arc(w * 0.5, h * 0.78, Math.max(10, w * 0.46 - i * w * 0.017), Math.PI, TAU); c.stroke();
          });
          c.globalAlpha = 1;
        }
        puff(c, w * 0.18, h * 0.18, w * 0.042, gray ? '#eceef2' : '#ffffff', 0.85);
        puff(c, w * 0.76, h * 0.12, w * 0.035, gray ? '#e4e5ea' : '#fff8fb', 0.8);
        hills(c, w, h, h * 0.66, h * 0.083, gray ? '#a3a5ae' : '#9ad79a', 0.6);
        hills(c, w, h, h * 0.76, h * 0.067, gray ? '#8f919b' : '#74c476', 2.2);
        c.fillStyle = gray ? '#7e808a' : '#5fb563'; c.fillRect(0, h * 0.86, w, h * 0.14);
        for (let i = 0; i < 22; i++) {                     // dream flowers over the meadow
          const x = r() * w, y = h * (0.7 + r() * 0.2), s = h * (0.012 + r() * 0.015);
          const petal = gray ? ['#b5b7bf', '#c9cad1', '#9fa1aa'][i % 3] : ['#ff8787', '#ffd43b', '#f783ac', '#b197fc', '#ffa94d', '#74c0fc'][i % 6];
          flower(c, x, y, s, petal, gray ? '#e9e9ee' : '#fff3bf', gray ? '#8c8e98' : '#40a14a');
        }
      },
      live(c, w, h, t, when) {
        const gray = when !== 'bloom';
        for (let i = 0; i < 16; i++) {                     // specks drifting down (gray), or sparkles rising (bloom)
          const life = (t * (gray ? 0.05 : 0.09) + i / 16) % 1;
          const x = ((i * 97) % w) + Math.sin(t * 0.9 + i) * 14;
          const y = gray ? h * (0.05 + life * 0.8) : h * (0.85 - life * 0.75);
          c.globalAlpha = Math.max(0, Math.sin(life * Math.PI)) * (gray ? 0.6 : 0.9);
          c.fillStyle = gray ? '#f1f1f4' : RAINBOW[i % RAINBOW.length];
          c.beginPath(); c.arc(x, y, gray ? 2.2 : 3.2, 0, TAU); c.fill();
        }
        c.globalAlpha = 1;
      },
      front(c, w, h, t, when) {
        const gray = when !== 'bloom';
        c.strokeStyle = gray ? '#6f717b' : '#3f9a45'; c.lineWidth = 3; c.lineCap = 'round';
        for (let x = 6; x < w; x += 14) {
          const sway = Math.sin(t * 1.4 + x * 0.05) * 5, tall = 18 + ((x * 7) % 22);
          c.beginPath(); c.moveTo(x, h); c.quadraticCurveTo(x + sway * 0.5, h - tall * 0.6, x + sway, h - tall); c.stroke();
        }
      },
    },
    // The song clouds: a sunset of pinks and purples, a cloud sea below, and the cloud gate.
    songclouds: {
      water: 0.86,
      back(c, w, h, when) {
        sky(c, w, h, [[0, '#9fb8ff'], [0.45, '#f3c4ef'], [0.8, '#ffd8b5'], [1, '#ffe9cc']]);
        glowAt(c, w * 0.18, h * 0.3, h * 0.2, 'rgba(255,240,200,0.95)', 0.8);
        puff(c, w * 0.28, h * 0.22, h * 0.066, '#ffffff', 0.75); puff(c, w * 0.62, h * 0.14, h * 0.05, '#fff4fa', 0.7);
        // the cloud gate: two great doors of cloud under an arch, wide open once a new song is sung
        const gx = w * 0.72, gy = h * 0.62, open = when === 'open', arch = h * 0.2;
        c.lineWidth = Math.max(6, h * 0.043); c.strokeStyle = '#ffffff'; c.globalAlpha = 0.95;
        c.beginPath(); c.arc(gx, gy, arch, Math.PI, TAU); c.stroke(); c.globalAlpha = 1;
        [-1, 1].forEach(side => {
          const shift = open ? side * arch * 0.6 : 0;
          puff(c, gx + side * arch * 0.43 + shift, gy - arch * 0.17, arch * 0.28, '#fdf7ff', 0.97);
          puff(c, gx + side * arch * 0.43 + shift, gy - arch * 0.58, arch * 0.23, '#fdf7ff', 0.95);
        });
        if (open) glowAt(c, gx, gy - arch * 0.33, arch * 0.75, 'rgba(255,250,210,0.95)', 0.9);
        // the cloud sea
        c.fillStyle = '#ffffff';
        for (let x = -40; x < w + 60; x += h * 0.117) { c.beginPath(); c.arc(x, h * 0.9, h * 0.093, 0, TAU); c.fill(); }
        c.fillRect(0, h * 0.9, w, h * 0.1);
      },
      live(c, w, h, t) {
        for (let i = 0; i < 9; i++) {                      // notes floating up from the clouds
          const life = (t * 0.08 + i / 9) % 1;
          const x = w * (0.08 + (i * 0.37) % 0.86) + Math.sin(t + i * 2) * 16, y = h * (0.88 - life * 0.75);
          c.globalAlpha = Math.max(0, Math.sin(life * Math.PI)) * 0.85;
          notes(c, x, y, h * (0.027 + (i % 3) * 0.007), RAINBOW[(i * 2) % RAINBOW.length], i % 2 === 0);
        }
        c.globalAlpha = 1;
        puff(c, ((t * 14) % (w + 200)) - 100, h * 0.36, h * 0.037, '#ffffff', 0.55);
      },
      front(c, w, h, t) {
        for (let i = 0; i < 7; i++) puff(c, i * w / 6 + Math.sin(t * 0.5 + i) * 10, h * 0.99, h * 0.05, '#ffffff', 0.95);
      },
    },
    // The calm grove: soft glowing trees at twilight, a still pond of stars, fireflies.
    calmgrove: {
      water: 0.9,
      back(c, w, h) {
        const r = seeded(77);
        sky(c, w, h, [[0, '#1c2c55'], [0.55, '#265e6b'], [1, '#2f7a6c']]);
        for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(255,248,220,' + (0.4 + r() * 0.5).toFixed(2) + ')'; c.beginPath(); c.arc(r() * w, r() * h * 0.45, 0.8 + r() * 1.6, 0, TAU); c.fill(); }
        hills(c, w, h, h * 0.66, h * 0.05, '#1f5a52', 1.4);
        // the glowing trees: round, soft, like lanterns
        [[0.1, 0.62, 0.117], [0.3, 0.56, 0.143], [0.55, 0.6, 0.107], [0.82, 0.55, 0.153], [0.97, 0.64, 0.1]].forEach(([fx, fy, fr], i) => {
          const x = w * fx, y = h * fy, rr = h * fr;
          c.fillStyle = '#3b2f2a'; c.fillRect(x - h * 0.01, y, h * 0.02, h * 0.3);
          glowAt(c, x, y - rr * 0.3, rr * 1.6, ['rgba(180,255,214,0.75)', 'rgba(255,230,170,0.7)', 'rgba(200,190,255,0.7)'][i % 3], 0.65);
          c.fillStyle = ['#5fd3a0', '#f7d58b', '#b9a7ff'][i % 3]; c.globalAlpha = 0.9;
          c.beginPath(); c.arc(x, y - rr * 0.3, rr * 0.75, 0, TAU); c.fill(); c.globalAlpha = 1;
        });
        // the moss, and the pond with the stars in it
        c.fillStyle = '#245f50'; c.fillRect(0, h * 0.8, w, h * 0.2);
        c.fillStyle = '#183b5c'; c.beginPath(); c.ellipse(w * 0.62, h * 0.92, w * 0.36, h * 0.07, 0, 0, TAU); c.fill();
        for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(255,248,220,0.7)'; c.beginPath(); c.arc(w * (0.32 + r() * 0.6), h * (0.88 + r() * 0.07), 1.4, 0, TAU); c.fill(); }
        // glowing toadstools
        [[0.08, 0.88], [0.2, 0.9], [0.92, 0.88]].forEach(([fx, fy]) => {
          const x = w * fx, y = h * fy, k = h / 600;
          c.fillStyle = '#f1f3f5'; c.fillRect(x - 3 * k, y - 10 * k, 6 * k, 12 * k);
          glowAt(c, x, y - 12 * k, 26 * k, 'rgba(255,170,220,0.9)', 0.6);
          c.fillStyle = '#ff9ad5'; c.beginPath(); c.ellipse(x, y - 12 * k, 13 * k, 8 * k, 0, Math.PI, TAU); c.fill();
        });
      },
      live(c, w, h, t) {
        for (let i = 0; i < 14; i++) {                     // fireflies
          const x = w * (0.5 + 0.45 * Math.sin(t * 0.21 * (1 + i % 3) + i * 1.7)), y = h * (0.55 + 0.3 * Math.sin(t * 0.33 + i * 2.3));
          const bright = 0.5 + 0.5 * Math.sin(t * 2 + i);
          glowAt(c, x, y, 14, 'rgba(255,245,160,0.95)', 0.35 + bright * 0.5);
          c.fillStyle = '#fff9db'; c.beginPath(); c.arc(x, y, 2.2, 0, TAU); c.fill();
        }
      },
      front(c, w, h, t) {
        c.fillStyle = '#1b4d41';
        [[0, 1], [w, -1]].forEach(([x0, side]) => {
          for (let i = 0; i < 5; i++) {
            const sway = Math.sin(t * 0.8 + i) * 4;
            c.beginPath(); c.ellipse(x0 + side * (20 + i * 16) + sway, h - 30 - i * 6, 10, 46, side * (0.6 - i * 0.1), 0, TAU); c.fill();
          }
        });
      },
    },
    // The starlit sky: dim until the agent lights it (when: 'dim' or 'bright'), with the Seven Sisters and the moon.
    starsky: {
      back(c, w, h, when) {
        const bright = when === 'bright', r = seeded(5);
        sky(c, w, h, bright ? [[0, '#0b1446'], [0.6, '#22307a'], [1, '#43489a']] : [[0, '#0a0f2c'], [0.6, '#151b46'], [1, '#262a5e']]);
        const many = bright ? 190 : 70;
        for (let i = 0; i < many; i++) {
          const a = bright ? 0.55 + r() * 0.45 : 0.18 + r() * 0.3;
          c.fillStyle = `rgba(255,250,225,${a.toFixed(2)})`; c.beginPath(); c.arc(r() * w, r() * h * 0.8, 0.7 + r() * (bright ? 2 : 1.2), 0, TAU); c.fill();
        }
        // the Seven Sisters: a little cluster of stars, the Pleiades
        [[0, 0], [14, -6], [26, 2], [9, 12], [-10, 8], [20, 16], [34, -10]].forEach(([dx, dy]) => {
          const x = w * 0.22 + dx, y = h * 0.2 + dy;
          if (bright) glowAt(c, x, y, 10, 'rgba(190,220,255,0.95)', 0.7);
          c.fillStyle = bright ? '#e7f5ff' : 'rgba(231,245,255,0.45)'; c.beginPath(); c.arc(x, y, bright ? 2.6 : 1.6, 0, TAU); c.fill();
        });
        // the moon
        const mx = w * 0.8, my = h * 0.2, mr = h * 0.073;
        glowAt(c, mx, my, bright ? mr * 3 : mr * 1.4, bright ? 'rgba(255,249,219,0.95)' : 'rgba(200,200,210,0.6)', bright ? 0.85 : 0.5);
        c.fillStyle = bright ? '#fff9db' : '#9ea3b0'; c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fill();
        c.fillStyle = bright ? '#f1e9c6' : '#8b909c';
        [[-0.32, -0.23, 0.2], [0.27, 0.32, 0.16], [0.36, -0.36, 0.11]].forEach(([dx, dy, rr]) => { c.beginPath(); c.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, TAU); c.fill(); });
        // a floor of clouds to stand on
        c.fillStyle = bright ? '#d0d7ff' : '#7d84b8';
        for (let x = -40; x < w + 60; x += h * 0.107) { c.beginPath(); c.arc(x, h * 0.92, h * 0.083, 0, TAU); c.fill(); }
        c.fillRect(0, h * 0.92, w, h * 0.08);
      },
      live(c, w, h, t, when) {
        const bright = when === 'bright';
        for (let i = 0; i < 10; i++) {                     // big stars twinkling
          const x = w * ((i * 0.137 + 0.05) % 1), y = h * (0.08 + ((i * 0.29) % 0.55));
          const tw = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.9);
          c.globalAlpha = (bright ? 0.5 : 0.2) + tw * (bright ? 0.5 : 0.3);
          c.fillStyle = '#fffbe6';
          c.beginPath();
          for (let k = 0; k < 8; k++) { const rr = k % 2 ? 1.4 : 5, a = k * Math.PI / 4; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
          c.closePath(); c.fill();
        }
        c.globalAlpha = 1;
        const life = (t * 0.16) % 1;                      // a shooting star now and then
        if (bright && life < 0.25) {
          const k = life / 0.25, x = w * (0.1 + k * 0.5), y = h * (0.08 + k * 0.2);
          c.strokeStyle = 'rgba(255,255,240,' + (1 - k).toFixed(2) + ')'; c.lineWidth = 2.5;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x - 60, y - 22); c.stroke();
        }
      },
      front(c, w, h, t, when) {
        const bright = when === 'bright';
        for (let i = 0; i < 7; i++) puff(c, i * w / 6 + Math.sin(t * 0.4 + i) * 8, h * 0.995, h * 0.047, bright ? '#e3e8ff' : '#959bc9', 0.95);
      },
    },
  };

  // =========================================================================================
  // The dream's songs (the tune challenge: Copy Cat on the cloud pipes), and a song of the agent's own
  // =========================================================================================
  // Where each note sits for each length (the pipe, lowest 0), on the same steps as the mothership's song.
  const STEPS = { 3: [0, 2, 4], 4: [0, 2, 3, 4], '4w': [0, 2, 3, 4], 5: [0, 2, 3, 4, 6], 6: [0, 2, 3, 4, 6, 7], 7: [0, 2, 3, 4, 8, 10, 12], 8: [0, 2, 3, 4, 8, 10, 11, 12] };
  const ladder = rows => Object.fromEntries(Object.keys(STEPS).map(k => [k, { rows: rows[k], steps: STEPS[k] }]));
  const SONGBIRD = ladder({ 3: [2, 4, 3], 4: [3, 5, 4, 5], '4w': [3, 6, 4, 5], 5: [3, 5, 4, 6, 5], 6: [3, 5, 4, 6, 5, 7], 7: [3, 5, 4, 6, 5, 7, 6], 8: [3, 5, 4, 6, 5, 7, 6, 8] });
  const LULLABY = ladder({ 3: [4, 3, 2], 4: [5, 4, 3, 2], '4w': [6, 4, 5, 3], 5: [4, 6, 5, 3, 2], 6: [5, 7, 6, 4, 3, 2], 7: [5, 7, 6, 4, 3, 2, 0], 8: [5, 7, 6, 4, 5, 3, 2, 0] });
  const TUNES = {
    songbird: {
      intro: '{Listen!|Hush, listen.} The dream songbird is singing its tune{.|, high and sweet.} {Then play it back on the cloud pipes.|Can you play it back?}',
      miss: ['{Oops,|Hmm,} that note floated off on a cloud. {Try another pipe.|Try again.}', '{Not quite.|Nearly.|Almost.} You can listen to the songbird again if you like.'],
      done: ['{The songbird twirls with joy!|Tweet tweet! The songbird loves it!} {You played its song perfectly.|That was its very own song.}',
        '{What lovely playing!|Beautiful!} The songbird {sings it again with you|joins in}, and the clouds {sway|bob} along.',
        '{Perfect!|Spot on!} The whole cloud {hums|sings} along with the songbird.'],
      ladder: SONGBIRD, voice: 'flute', when: 'gate', place: 'songclouds',
    },
    lullaby: {
      intro: '{This is the dream lullaby.|Here is the dream lullaby.} {Listen carefully|Listen closely}, then play it on the pipes to call everybody {home|to the treehouse}.',
      miss: ['{Oops,|Hmm,} that note drifted off into the dream. {Try another pipe.|Try again.}', '{Not quite.|Nearly.|Almost.} You can listen to the lullaby again if you like.'],
      done: ['{Everybody heard the lullaby!|There goes the lullaby!} {Here they all come, drifting in on the clouds.|Here they come, floating along.}',
        '{What a lovely lullaby!|Beautifully played!} {The whole dream yawns and smiles.|Even the stars are humming it.}',
        '{Perfect!|Spot on!} {Everybody is on the way.|The dream is coming to the treehouse.}'],
      ladder: LULLABY, voice: 'piano', when: 'midnight',
    },
  };
  const QB = root.QuestBuild;
  /** One way of saying a line (the tune challenge shows its lines as they are given, so it is given them said). */
  const oneWay = text => (root.Vary && root.Vary.pick ? root.Vary.pick(text) : String(text).replace(/\{([^{}]*\|[^{}]*)\}/g, (all, inner) => inner.split('|')[0]));
  if (QB && typeof QB.addTune === 'function') Object.keys(TUNES).forEach(id => {
    const tn = QB.addTune(id, TUNES[id]);
    // each time the challenge reads a line, a different way of saying it
    Object.defineProperty(tn, 'intro', { get: () => oneWay(TUNES[id].intro), enumerable: true, configurable: true });
    ['miss', 'done'].forEach(k => Object.defineProperty(tn, k, { get: () => TUNES[id][k].map(oneWay), enumerable: true, configurable: true }));
  });
  root.QuestDreamSongs = TUNES;                         // (the songs' lines as written, for the tests)

  // QuestMinis.compose: the agent makes up a song on five cloud notes (seven for older players), in the challenge's
  // contract. Any song is a song for the youngest; from level 6 it ends on the home note so that it sounds
  // finished; from level 10 it climbs up and comes back down, like a hill, and ends at home. The cloud gate sings it
  // back and opens.
  const NOTES = [['C', 261.63, '#ff6b6b'], ['D', 293.66, '#ffa94d'], ['E', 329.63, '#ffd43b'], ['G', 392.0, '#69db7c'], ['A', 440.0, '#4dabf7'],
    ['C', 523.25, '#9775fa'], ['D', 587.33, '#f783ac']];
  const Compose = {
    /** How the challenge goes at a level: how many notes, how many clouds, the rule (none, 'home', 'hill'). */
    plan(level) {
      const L = Math.max(3, Math.min(14, Math.round(Number(level) || 6)));
      if (L <= 5) return { level: L, length: 4, pads: 5, rule: 'none', names: false };
      if (L <= 9) return { level: L, length: 6, pads: 5, rule: 'home', names: L >= 8 };
      return { level: L, length: 8, pads: 7, rule: 'hill', names: true };
    },
    /** What is wrong with a song, as its rule sees it ('' for nothing): 'short', 'home' or 'hill'. */
    check(song, plan) {
      if (!Array.isArray(song) || song.length < plan.length) return 'short';
      if (plan.rule === 'none') return '';
      if (song[song.length - 1] !== 0) return 'home';
      if (plan.rule === 'hill') {
        const top = Math.max(...song);
        if (top === 0 || song.indexOf(top) === 0 || song.lastIndexOf(top) === song.length - 1) return 'hill';
      }
      return '';
    },
    LINES: {
      intro: { none: '{Make up a song of your own!|Time to make your very own song!} Tap four clouds, {any you like|in any order you like}.',
        home: '{Make up a song of your own!|Time to make your own song!} Tap six clouds, and end on the home cloud, the {lowest|deepest} one, so it sounds finished.',
        hill: '{Make up a song of your own!|Time to compose!} Tap eight clouds. Climb up like a hill, come back down, and end on the home cloud{.|, the lowest one.}' },
      short: ['{A few more notes, please!|Add a few more notes first.} {Your song is not long enough yet.|It needs to be a little longer.}', 'Tap some more clouds{.|, then try again.|, please.}', 'Nearly there! {Add more notes.|Just a few more notes.|A few more clouds.}'],
      home: ['{Nearly!|So close!|Almost!} End on the home cloud, the lowest one, and your song will sound finished.', 'Try ending on the home cloud{.|, the deepest note.|, the lowest one.}', 'A song likes to come home at the end. {Make the last note the lowest cloud.|Finish on the lowest cloud.|End on the home cloud.}'],
      hill: ['{Nearly!|So close!|Almost!} Make your song climb up, then come back down, like a hill.', 'Put your highest note in the middle, and finish on the home cloud{.|, like a hill.|, nice and low.}', 'Up the hill, then down again! {The top note goes in the middle.|Keep the top note for the middle.|Highest note in the middle.}'],
      done: ['{The gate heard your song!|Listen! The gate is singing your song back.} {It swings wide open.|Open it goes!}', '{What a song!|Bravo, composer!} The cloud gate {sings it back and opens|opens with a happy hum}.',
        '{Your very own song!|A brand new song!} The gate {loves it|is humming it}, and it swings open.'],
    },
    /** A line with its choices, as one plain way (where no Quest is there to say it its own way). */
    plain: text => String(text).replace(/\{([^{}]*\|[^{}]*)\}/g, (all, inner) => inner.split('|')[0]),
  };
  /** A note, softly: a triangle wave with a gentle start and fade (silent where the page's sound is off). */
  function chime(freq, at, long) {
    try {
      const A = root.SkyDexAudio;
      if (!A || !A.init || !A.init()) return;
      const ctx = A.ctx, t0 = ctx.currentTime + (at || 0), vol = typeof root.getVolume === 'function' ? root.getVolume() : 0.85;
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'triangle'; osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.18 * vol + 0.0001, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (long || 0.5));
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t0); osc.stop(t0 + (long || 0.5) + 0.05);
    } catch (e) { /* a song is never stopped by its sounds */ }
  }
  const STYLE = `
    .q3c { display:flex; flex-direction:column; gap:10px; height:100%; min-height:0; padding:12px; box-sizing:border-box; color:#2b2560;
      background:linear-gradient(180deg,#b9a7ff 0%,#f3c4ef 55%,#ffd8b5 100%); border-radius:22px; }
    .q3c-top { display:flex; align-items:center; justify-content:space-between; gap:8px; }
    .q3c-top b { font-size:24px; }
    .q3c-rule { font-size:18px; font-weight:700; text-align:right; }
    .q3c-gate { flex:1 1 auto; min-height:110px; border-radius:18px; overflow:hidden; }
    .q3c-gate canvas { width:100%; height:100%; display:block; object-fit:cover; }
    .q3c-song { display:flex; justify-content:center; gap:8px; }
    .q3c-slot { width:52px; height:52px; border-radius:50%; border:3px dashed rgba(43,37,96,0.45); box-sizing:border-box; display:flex; align-items:center; justify-content:center; font:800 20px system-ui, sans-serif; color:#2b2560; }
    .q3c-slot.on { border:3px solid #fff; }
    .q3c-pads { display:flex; justify-content:center; align-items:flex-end; gap:12px; }
    .q3c-pad { width:78px; border-radius:50% 50% 46% 46%; border:4px solid rgba(255,255,255,0.9); font:800 22px system-ui, sans-serif; color:#2b2560; box-shadow:0 6px 0 rgba(0,0,0,0.18); cursor:pointer; touch-action:manipulation; }
    .q3c-pad.home { outline:4px solid #fff3bf; outline-offset:3px; }
    .q3c-pad.ring { transform:translateY(3px) scale(0.96); }
    .q3c-pad.glow { box-shadow:0 0 0 7px #fff3bf, 0 6px 0 rgba(0,0,0,0.18); }
    .q3c-acts { display:flex; justify-content:center; gap:10px; flex-wrap:wrap; }
    .q3c-acts button { min-height:58px; min-width:120px; font-size:20px; }
    .q3c-say { min-height:2.6em; text-align:center; font-size:19px; font-weight:700; }
    .q3c.n7 .q3c-pad { width:66px; font-size:19px; }
    .q3c.n8 .q3c-slot { width:46px; height:46px; }
  `;
  function styleOnce() {
    if (typeof document === 'undefined' || document.getElementById('q3c-style')) return;
    const el = document.createElement('style'); el.id = 'q3c-style'; el.textContent = STYLE; document.head.appendChild(el);
  }
  root.QuestMinis = root.QuestMinis || {};
  root.QuestMinis.compose = function (host, o) {
    o = o || {};
    const plan = Compose.plan(o.level), alive = typeof o.alive === 'function' ? o.alive : () => true;
    const say = typeof o.say === 'function' ? t => Promise.resolve(o.say(t)).catch(() => false) : () => Promise.resolve(true);
    const vary = typeof o.vary === 'function' ? o.vary : Compose.plain;
    const pick = list => list[Math.floor(Math.random() * list.length) % list.length];
    styleOnce();
    const song = [];
    let misses = 0, finished = false, open = false, frame = 0, glowNote = -1;
    const began = Date.now();
    const pads = NOTES.slice(0, plan.pads);
    host.innerHTML = `<div class="q3c n${plan.pads}${plan.length === 8 ? ' n8' : ''}">
      <div class="q3c-top"><b>🎼 Make a song</b><span class="q3c-rule"></span></div>
      <div class="q3c-gate"><canvas width="640" height="260" aria-label="The cloud gate"></canvas></div>
      <div class="q3c-song" aria-label="Your song">${Array.from({ length: plan.length }, (_, i) => `<span class="q3c-slot" data-slot="${i}"></span>`).join('')}</div>
      <div class="q3c-pads">${pads.map(([name, , ink], i) => `<button type="button" class="q3c-pad${i === 0 ? ' home' : ''}" data-note="${i}" style="background:${ink};height:${70 + i * 6}px" aria-label="${i === 0 ? 'The home cloud, ' : ''}note ${name}${i >= 5 ? ' up high' : ''}">${plan.names ? name : ''}</button>`).join('')}</div>
      <div class="q3c-acts"><button type="button" class="qg-again" data-do="play">▶ Play it</button><button type="button" class="qg-again" data-do="undo">↶ Undo</button><button type="button" class="quiz-big" data-do="done">Open the gate ›</button></div>
      <div class="q3c-say" aria-live="polite"></div></div>`;
    const $ = s => host.querySelector(s);
    const line = $('.q3c-say');
    $('.q3c-rule').textContent = plan.rule === 'none' ? `Tap ${plan.length} clouds` : (plan.rule === 'home' ? `${plan.length} notes, end at home` : `${plan.length} notes: up, down, home`);
    const tell = text => { const said = vary(text); line.textContent = said; return say(said); };
    const refresh = () => {
      host.querySelectorAll('[data-slot]').forEach((el, i) => {
        const n = song[i];
        el.classList.toggle('on', n !== undefined);
        el.style.background = n !== undefined ? NOTES[n][2] : 'transparent';
        el.textContent = n !== undefined && plan.names ? NOTES[n][0] : '';
      });
      host.querySelectorAll('[data-note]').forEach(b => b.classList.toggle('glow', Number(b.dataset.note) === glowNote));
      host.dataset.song = song.join(',');
    };
    const canvas = $('.q3c-gate canvas'), pen = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    const draw = () => {
      if (!pen || !canvas.isConnected || finished) return;
      const w = canvas.width, h = canvas.height, t = (Date.now() - began) / 1000;
      try {
        PLACES.songclouds.back(pen, w, h, open ? 'open' : 'gate');
        const gx = w * 0.72, gy = h * 0.62, arch = h * 0.2;
        song.forEach((n, i) => { const a = Math.PI + (i + 0.5) / plan.length * Math.PI; glowAt(pen, gx + Math.cos(a) * arch, gy + Math.sin(a) * arch, h * 0.06, NOTES[n][2], 0.95); });
        PLACES.songclouds.live(pen, w, h, t);
      } catch (e) { /* a still gate */ }
      frame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(draw) : 0;
    };
    draw();
    return new Promise(resolve => {
      let watch = 0;
      const end = result => {
        if (finished) return;
        finished = true;
        clearInterval(watch);
        if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
        resolve(result);
      };
      watch = setInterval(() => { if (!alive()) end({ done: false }); }, 250);
      const playBack = () => { song.forEach((n, i) => chime(NOTES[n][1], i * 0.36, 0.45)); return song.length * 360 + 200; };
      host.querySelectorAll('[data-note]').forEach(b => b.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (finished || open) return;
        const n = Number(b.dataset.note);
        chime(NOTES[n][1], 0, 0.5);
        b.classList.add('ring'); setTimeout(() => b.classList.remove('ring'), 150);
        if (song.length < plan.length) song.push(n); else song[song.length - 1] = n;
        glowNote = -1;
        refresh();
      }));
      $('[data-do="undo"]').addEventListener('click', () => { if (!finished && !open && song.length) { song.pop(); if (typeof o.pop === 'function') o.pop(); refresh(); } });
      $('[data-do="play"]').addEventListener('click', () => { if (!finished && song.length) playBack(); });
      $('[data-do="done"]').addEventListener('click', async () => {
        if (finished || open) return;
        const wrong = Compose.check(song, plan);
        if (wrong === 'short') { tell(pick(Compose.LINES.short)); return; }
        if (wrong) {
          misses += 1;
          if (typeof o.sound === 'function') o.sound(false);
          if (misses >= 2) glowNote = 0;                  // the home cloud glows after two tries
          refresh();
          tell(pick(Compose.LINES[wrong]));
          return;
        }
        if (typeof o.sound === 'function') o.sound(true);
        const long = playBack();
        open = true;
        host.querySelectorAll('button').forEach(x => { x.disabled = true; });
        await tell(pick(Compose.LINES.done));
        await new Promise(r => setTimeout(r, Math.max(500, long - 1500)));
        if (!alive()) return end({ done: false });
        end({ done: true, first: misses === 0, tries: 1 + misses, score: Math.max(40, 100 - misses * 20), song: song.slice() });
      });
      refresh();
      if (typeof o.ahead === 'function') o.ahead([Compose.LINES.intro[plan.rule]]);
      tell(Compose.LINES.intro[plan.rule]);
    });
  };
  root.QuestCompose = Compose;

  // =========================================================================================
  // The dream's map: the Society's paper, gone the color of a summer night
  // =========================================================================================
  function dreamMap(routes, kit) {
    const r = seeded(11);
    const stars = Array.from({ length: 46 }, () => [Math.round(24 + r() * 552), Math.round(26 + r() * 230), +(0.8 + r() * 2.2).toFixed(1)]);
    const cloud = (x, y, k, ink) => `<g transform="translate(${x} ${y}) scale(${k})" fill="${ink || '#ffffff'}" opacity="0.92"><circle cx="0" cy="0" r="22"/><circle cx="-22" cy="8" r="15"/><circle cx="22" cy="8" r="16"/><circle cx="-10" cy="-12" r="15"/><circle cx="12" cy="-10" r="14"/><rect x="-34" y="6" width="68" height="18" rx="9"/></g>`;
    const glowTree = (x, y, ink) => `<g transform="translate(${x} ${y})"><rect x="-3" y="0" width="6" height="16" fill="#5b4636"/><circle cx="0" cy="-8" r="26" fill="${ink}" opacity="0.28"/><circle cx="0" cy="-8" r="16" fill="${ink}"/></g>`;
    const flowerAt = (x, y, ink) => `<g transform="translate(${x} ${y})"><path d="M0 0 V 14" stroke="#4f9a5a" stroke-width="2.5"/><circle cx="0" cy="0" r="6" fill="${ink}"/><circle cx="0" cy="0" r="2.4" fill="#fff3bf"/></g>`;
    const rainbow = RAINBOW.map((ink, i) => `<path d="M ${40 + i * 9} 478 A ${116 - i * 9} ${116 - i * 9} 0 0 1 ${272 - i * 9} 478" fill="none" stroke="${ink}" stroke-width="8" opacity="0.8"/>`).join('');
    const sisters = [[0, 0], [10, -4], [18, 2], [6, 8], [-6, 6], [14, 10], [24, -7]].map(([dx, dy]) => `<circle cx="${452 + dx}" cy="${118 + dy}" r="2.6" fill="#e7f5ff"/>`).join('');
    return `
      <defs>
        <radialGradient id="qx3-paper" cx="50%" cy="45%" r="78%"><stop offset="0" stop-color="#f3e6ff"/><stop offset="0.7" stop-color="#e2d3f7"/><stop offset="1" stop-color="#c7b2e8"/></radialGradient>
        <radialGradient id="qx3-moon" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff9db" stop-opacity="0.95"/><stop offset="1" stop-color="#fff9db" stop-opacity="0"/></radialGradient>
      </defs>
      <rect x="6" y="6" width="588" height="628" rx="22" fill="url(#qx3-paper)" stroke="#6f5a9a" stroke-width="5"/>
      <path d="M18 32 Q18 18 32 18 H568 Q582 18 582 32 V282 Q450 262 300 274 Q150 286 18 268 Z" fill="#2b2560"/>
      ${kit.stars(stars)}${sisters}
      <circle cx="300" cy="110" r="54" fill="url(#qx3-moon)"/><circle cx="300" cy="110" r="24" fill="#fff9db"/><circle cx="310" cy="104" r="20" fill="#2b2560"/>
      <rect x="18" y="18" width="564" height="604" rx="14" fill="none" stroke="#9c86c4" stroke-width="1.5" stroke-dasharray="6 5"/>
      ${cloud(150, 222, 1.4)}${cloud(78, 176, 0.75, '#fbe7ff')}${cloud(236, 168, 0.66, '#ffeef8')}
      ${rainbow}
      ${[[60, 438, '#ff8787'], [92, 460, '#ffd43b'], [168, 448, '#b197fc'], [204, 462, '#f783ac'], [236, 440, '#74c0fc']].map(t => flowerAt(...t)).join('')}
      ${glowTree(424, 462, '#5fd3a0')}${glowTree(506, 444, '#f7d58b')}${glowTree(552, 470, '#b9a7ff')}${glowTree(396, 418, '#b9a7ff')}
      <ellipse cx="484" cy="496" rx="56" ry="14" fill="#3b5bdb" opacity="0.55"/>
      ${kit.paths(routes)}
      ${kit.clubhouse(300, 520)}
      ${kit.compass(540, 590)}
      ${kit.title("The Society's Dream Map", '#fff3bf')}`;
  }

  // =========================================================================================
  // The dream's hat and things
  // =========================================================================================
  const HATS = {
    nightcap: {
      name: 'Nightcap',
      say: '{A|Ah, a|Ooh, a} nightcap with a pompom, for an agent who solved a case in a dream{.|. Sweet dreams!}',
      draw(c, t) {
        const swing = Math.sin((Number(t) || 0) * 1.6) * 2.5;
        c.save();
        c.beginPath(); c.moveTo(-15, 0); c.quadraticCurveTo(-14, -24, 2, -27); c.quadraticCurveTo(18, -28, 20 + swing, -10); c.lineTo(9, -12); c.quadraticCurveTo(6, -14, 13, 0); c.closePath();
        c.fillStyle = '#4c6ef5'; c.fill();
        c.clip();
        c.strokeStyle = '#fff3bf'; c.lineWidth = 3.2;
        for (let x = -30; x < 30; x += 9) { c.beginPath(); c.moveTo(x, 4); c.lineTo(x + 22, -30); c.stroke(); }
        c.restore();
        c.save();
        c.beginPath(); c.ellipse(0, -2, 17, 4.2, 0, 0, Math.PI * 2); c.fillStyle = '#f8f9fa'; c.fill();
        c.beginPath(); c.arc(20 + swing, -9, 5.2, 0, Math.PI * 2); c.fillStyle = '#fff3bf'; c.fill();
        c.fillStyle = '#ffd43b';
        [[-6, -14], [6, -21]].forEach(([x, y]) => { c.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? 1 : 2.4, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); } c.closePath(); c.fill(); });
        c.restore();
      },
    },
  };
  const ITEMS = {
    paintbrush: { icon: '🖌️', name: 'Magic paintbrush', say: '{A|Ah, a|Ooh, a} magic paintbrush from the Loveland Frog. One stroke, and gray turns to color. You keep it.', use: 'Paint gray things bright', keep: true },
    songnote: { icon: '🎶', name: 'Dream song', say: '{A|Ah, a|Ooh, a} dream song from Caddy, rolled up in a little cloud. Unroll it, and it sings. You keep it.', use: 'Sing a soft lullaby', keep: true },
    nightlight: { icon: '🏮', name: 'Night-light', say: '{A|Ah, a|Ooh, a} little night-light from Mokele-mbembe. It glows softly in any dark corner. You keep it.', use: 'Light a dark place gently', keep: true },
    starlight: { icon: '✨', name: 'Jar of starlight', say: '{A|Ah, a|Ooh, a} jar of starlight from the Pleiadians. It twinkles like the Seven Sisters. You keep it.', use: 'Shine a gentle light', keep: true },
    dreamjar: { icon: '🌈', name: 'Jar of dream colors', say: '{A|Ah, a|Ooh, a} jar of dream colors. Open it, and colors swirl out like a rainbow. You keep it.', use: 'Bring back the colors', keep: true },
  };

  // =========================================================================================
  // Lines used in more than one place
  // =========================================================================================
  const DEWDROP = { friend: 'dewdrop', look: 'portrait', peek: 1 };
  // Dewdrop as the book has her, drawn from Wellness's own art, but with the SVG namespace a picture needs: an SVG
  // without it does not load as an image, and the guide would be missing from every page she is on.
  const withXmlns = svg => (typeof svg === 'string' && svg && !/xmlns=/.test(svg) ? svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"') : svg);
  const FIGURES = {
    dewdrop: Object.assign({}, (Book.FIGURES && Book.FIGURES.dewdrop) || { name: 'Dewdrop', short: 'Dewdrop', moves: 'fly', size: 0.45 },
      { svg: size => withXmlns(root.CalmArt && root.CalmArt.fairy ? root.CalmArt.fairy(size) : '') }),
  };
  const backToMap = start => `${start} {Back to the map, Agent!|To the map, Agent!|Off to the map!|Back to the dream map, Agent!}`;
  const helloHow = '{How will you say hello?|How shall we say hello?|What will you do to say hello?}';
  /** A place already done says how it is now, a different way each time. */
  const nowThen = text => `${text} {|All is well here.|How lovely.|How peaceful.}`;
  /** A place not open yet says so, a different way each time. */
  const notYet = text => `${text} {|Patience, Agent.|Not long now.|Soon, Agent.}`;

  // =========================================================================================
  // The chapter
  // =========================================================================================
  const C3 = {
    id: 'c3', n: 3, title: 'The Dream World', icon: '🌙',
    tune: 'lullaby', tuneButton: '🎵 The dream lullaby ›',
    home: 'treehouse',
    mapArt: dreamMap,
    places: PLACES, hats: HATS, items: ITEMS, figures: FIGURES,
    suspects: SUSPECTS.slice(), sources: SOURCES.slice(), crimes: CRIMES.map(x => x.id),
    party: ['raccoon', 'robodad'],
    routes: {
      'treehouse>meadow': 'M300 548 C 240 530 160 480 128 410',
      'treehouse>grove': 'M300 548 C 360 530 440 480 472 410',
      'meadow>clouds': 'M128 410 C 96 330 104 262 150 200',
      'grove>sky': 'M472 410 C 504 330 496 262 450 200',
      'clouds>sky': 'M150 200 C 230 150 370 150 450 200',
      'meadow>grove': 'M128 410 C 220 452 380 452 472 410',
    },
    stops: {
      treehouse: { name: 'The Clubhouse', icon: '🏡', place: 'treehouse', when: 'midnight', x: 300, y: 548 },
      meadow: { name: 'The Gray Meadow', icon: '🌈', place: 'dreammeadow', when: 'gray', x: 128, y: 410, friend: 'lovelandfrog', token: 'paintbrush' },
      clouds: { name: 'The Song Clouds', icon: '☁️', place: 'songclouds', when: 'gate', x: 150, y: 200, friend: 'caddy', token: 'songnote' },
      grove: { name: 'The Calm Grove', icon: '🌳', place: 'calmgrove', when: 'twilight', x: 472, y: 410, friend: 'mokele', token: 'nightlight' },
      sky: { name: 'The Starlit Sky', icon: '✨', place: 'starsky', when: 'dim', x: 450, y: 200, friend: 'pleiadians', token: 'starlight' },
    },
    order: ['meadow', 'grove', 'clouds', 'sky'],
    mapFirst: "{This is the Society's dream map.|Here is the Society's dream map.|Look, the Society's map, all dreamy and purple.} {The meadow and the grove are open.|Two places are open, the meadow and the grove.} You choose where to go first!",
    mapNext: {
      meadow: '{The gray meadow is waiting.|The meadow is waiting for its colors.|Shall we try the meadow?} {Tap it!|Tap the meadow!|Off you go!} {|Dewdrop is waving.|Dewdrop flutters ahead.}',
      grove: '{The calm grove is waiting.|Somebody in the calm grove needs you.|Shall we try the grove?} {Tap it!|Tap the grove!|Off you go!} {|Dewdrop is waving.|Dewdrop flutters ahead.}',
      clouds: '{The song clouds are waiting.|Up to the song clouds!|Shall we float up to the song clouds?} {Tap them!|Tap the clouds!|Off you go!} {|Dewdrop is waving.|Dewdrop flutters ahead.}',
      sky: '{The starlit sky is waiting.|Up to the starlit sky!|Shall we float up to the stars?} {Tap it!|Tap the stars!|Off you go!} {|Dewdrop is waving.|Dewdrop flutters ahead.}',
      treehouse: '{Back to the treehouse!|Home to the treehouse!|To the treehouse, Agent!} {Everybody is waiting.|Everybody is gathering there.|The case is ready to solve.} {|Dewdrop is waving.|Dewdrop flutters ahead.}',
    },
    prologue: {
      first: '{Yawn!|Oh, what a yawn!|Yaaawn!} {What a day, Agent {name}.|What a busy day, Agent {name}.} After all that space travel, {the whole Society is sleepy|everybody is sleepy}{.| indeed.}',
      again: '{Back to the Dream World, Agent!|Time to dream again, Agent!|Off to the Dream World again!} {Close your eyes|Snuggle down}{, and off we go.|, and here we go.}',
      brief: [
        '{You curl up in the treehouse|You snuggle into your sleeping bag in the treehouse}, and {your eyes close|you drift off to sleep}{.|, slowly, slowly.}',
        '{A tiny glowing fairy|A little glowing fairy with soft wings} is waiting for you {inside your dream|in the dream}. It is Dewdrop, the Calm Fairy!',
        [
          { if: 'crime:dreamcolors', say: '{Dewdrop says|Dewdrop whispers that} somebody has drained every color out of the Dream World{.|, and everything has gone gray.}' },
          { if: 'crime:lullaby', say: '{Dewdrop says|Dewdrop whispers that} somebody has taken the dream lullaby, and now nobody can sleep{.|, not even the stars.}' },
          { say: '{Dewdrop says|Dewdrop whispers that} somebody has taken the moonbeam, and the Dream World is growing dim{.|, star by star.}' },
        ],
        '{Five were seen about in the night:|Five were out and about in the night:} the Snallygaster, the Ahool, the Van Meter Visitor, the cheeky raccoon, and RoboDad, who never sleeps{.|. Of course.}',
      ],
      look: '{Dewdrop has a dream picture of|Here is a dream picture of} the place where it happened. {Look closely, Agent.|Out with your magnifying glass, and look closely.}',
      off: '{Off you go!|Follow Dewdrop!|Away into the dream!} {The meadow and the grove are open.|The meadow and the grove are waiting.} You choose where to go first.',
    },
    sites: {
      // ---- the gray meadow: Color Lab ----
      meadow: {
        visit: [
          { if: 'snally=befriend', say: nowThen('{The Snallygaster is sunning its rainbow wings in the meadow.|The Snallygaster waves a rainbow wing at you.|The meadow is bright, and the Snallygaster is dozing in it.}') },
          { say: nowThen('{The meadow is humming with color now.|The meadow is bright and blooming.|Every flower in the meadow is smiling.}') },
        ],
        stages: [
          {
            arrive: '{Oh my|Goodness|Well I never}, Agent. The meadow is {all gray|as gray as a raincloud}{, every blade of grass.| from the grass to the sky.} Not a single color is left!',
            arriveLater: '{Back in the gray meadow.|Here we are in the meadow again.|The meadow again.} {Some of it is waiting for its colors.|There is more painting to do.}',
            steps: [
              { id: 'fairy', scene: DEWDROP, choice: {
                who: 'dewdrop',
                ask: '{Hello, Agent!|Hello there, Agent!|Hi, Agent!} It is me, Dewdrop, the Calm Fairy. {Let us paint the meadow.|Shall we paint the meadow?} What shall we paint first?',
                options: [
                  { id: 'grass', icon: '🌿', label: 'The grass', say: '{The grass it is!|Grass first!} {Grass is green.|Green grass, coming up.} {Dewdrop claps her tiny hands.|Dewdrop does a little twirl.}' },
                  { id: 'flowers', icon: '🌼', label: 'The flowers', say: '{The flowers it is!|Flowers first!} {Orange flowers would be lovely.|Let us make them orange.} {Dewdrop claps her tiny hands.|Dewdrop does a little twirl.}' },
                  { id: 'sky', icon: '☁️', label: 'The sky', say: '{The sky it is!|Sky first!} {A dreamy purple sky would be lovely.|Let us make it purple.} {Dewdrop claps her tiny hands.|Dewdrop does a little twirl.}' },
                ],
              } },
              { id: 'paintgrass', if: 'fairy=grass', mini: 'color', subject: 'science', data: { task: 'mix', target: 'green', theme: 'dream' },
                before: '{Mix the paint to make the grass green again!|Let us mix some green paint for the grass.} {Which two colors make green?|What makes green?}',
                after: '{Green grass!|The grass is green again!} {It swishes and sways, happy as can be.|It waves at you in the breeze.}' },
              { id: 'paintflowers', if: 'fairy=flowers', mini: 'color', subject: 'science', data: { task: 'mix', target: 'orange', theme: 'dream' },
                before: '{Mix the paint to make the flowers orange!|Let us mix some orange paint for the flowers.} {Which two colors make orange?|What makes orange?}',
                after: '{Orange flowers!|The flowers are bright orange!} {They open up and smile at the sun.|They nod their heads to say thank you.}' },
              { id: 'paintsky', if: 'fairy=sky', mini: 'color', subject: 'science', data: { task: 'mix', target: 'purple', theme: 'dream' },
                before: '{Mix the paint to make the sky a dreamy purple!|Let us mix some purple paint for the sky.} {Which two colors make purple?|What makes purple?}',
                after: '{A purple sky!|The sky is a dreamy purple!} {The clouds look so pretty against it.|Even the clouds look happier.}' },
              { id: 'frog', choice: {
                ask: '{Look, under that gray toadstool!|Over there, under a gray toadstool!} A shy little frog face is peeking out, holding a tiny wand that fizzes. {What shall we do?|What now, Agent?}',
                options: [
                  { id: 'wave', icon: '👋', label: 'Wave and smile', say: '{You wave and smile.|You give a little wave and a big smile.} The frog face {smiles back|blinks, then smiles}.', sets: 'gentle' },
                  { id: 'wait', icon: '🤫', label: 'Sit quietly', say: '{You sit down quietly and wait.|You sit very still and wait.} {Slowly, slowly,|Little by little,} the frog hops a bit closer.', sets: 'gentle' },
                  { id: 'call', icon: '📣', label: 'Call out hello', say: '{You call out a big hello!|Hello, you shout!} {The frog jumps and hides.|The shy frog ducks out of sight.} {Never mind. He will peek out again soon.|He just needs a moment.}' },
                ],
              } },
              { id: 'peekagain', if: 'frog=call',
                narrate: '{The shy frog peeks out again, very carefully this time.|Very slowly, the shy frog peeks out again.} {A gentle hello works best with shy friends.|Shy friends like a gentle hello.}' },
            ],
            meet: {
              peek: '{A frog as tall as a small child hops out, standing on two legs!|Out hops a frog on two legs, as tall as a small child!} ' + helloHow,
              favourite: 'joke',
              deeds: {
                wave: ['{You wave hello.|You give a friendly wave.|You wave a cheery hello.} The Loveland Frog waves his wand, and little sparks fly out.', '{Ribbit! Hello!|Hello, hello! Ribbit.} {|Ribbit.}'],
                bow: ['{You bow politely.|You give a polite bow.|You bow, very politely.} The Loveland Frog bows so low that his wand touches the ground.', '{Such manners! Ribbit.|What a lovely bow. Ribbit.} {|Ribbit.}'],
                sing: ['{You sing a song.|You sing a little song.|You sing a happy tune.} The Loveland Frog croaks along, very nearly in tune.', '{Croak croak! What a song!|Ribbit! More, more!} {|Ribbit.}'],
                snack: ['{You share a biscuit.|You offer a biscuit.|You share a biscuit, kindly.} The Loveland Frog catches the crumbs with his long tongue.', '{Yum! Ribbit.|Delicious! Ribbit ribbit.} {|Ribbit.}'],
                dance: ['{You do a dance.|You dance a little dance.|You do a happy little dance.} The Loveland Frog hops round and round you in a circle.', '{Hop, hop, hooray!|Ribbit! A hop dance!} {|Ribbit.}'],
                joke: ['{You tell a joke.|You tell your best joke.|You tell a funny joke.} The Loveland Frog laughs so hard that he falls off his toadstool!', '{What do frogs drink? Croak-a-cola! Ribbit!|Why are frogs so happy? They eat whatever bugs them! Ribbit!} {|Ribbit.}'],
                other: ['{Hmm.|Oh!|Well.} The Loveland Frog tilts his head, then waves his wand and makes a little shower of sparks.', '{Ribbit?|Ribbit! Ribbit?} {|Ribbit.}'],
              },
              again: '{You have met the Loveland Frog before!|The Loveland Frog remembers you!} {He hops up and down with joy.|He gives you a froggy grin.}',
              tell: '{|Listen, Agent.|Oh, Agent!} {The Loveland Frog says he saw something in the night, when it all happened.|The Loveland Frog croaks that he saw something in the night.}',
              token: '{He gives you a magic paintbrush.|He hands you a magic paintbrush.} One stroke, and gray turns to color! {|What a gift!|How kind!}',
              bye: backToMap('{The Loveland Frog is coming with you!|Your new froggy friend hops along beside you.}'),
            },
          },
          {
            needs: ['clouds.s1', 'grove.s1'],
            locked: notYet('{The meadow is waiting for news from the song clouds and the calm grove.|Not yet. The song clouds and the calm grove come first.|The rainbow bridge is not ready yet. Visit the song clouds and the calm grove first.}'),
            arriveScene: { when: 'bloom' },
            arrive: [
              { if: 'fairy=grass', say: '{Back in the meadow!|The meadow again!} The grass you painted is {waving at you|swishing hello}{, as green as can be.|, green and bright.}' },
              { if: 'fairy=flowers', say: '{Back in the meadow!|The meadow again!} The orange flowers you painted {are nodding hello|turn to say hello}{.|, bright as the sun.}' },
              { say: '{Back in the meadow!|The meadow again!} The purple sky you painted {is glowing softly|looks so dreamy}{.|, like a sunset.}' },
            ],
            steps: [
              { id: 'snally', scene: { when: 'bloom' }, encounter: {
                who: 'snallygaster',
                intro: '{Whoosh!|Swoosh!} {Something big swoops over the meadow|A great winged shape zooms over the meadow} and {grabs|snatches up} the paint pots!',
                says: '{Mine! Mine!|Paint, all mine!|All mine, all mine!} I want colors for my dull gray wings!',
                ways: [
                  { trait: 'fly', label: '{friend} flies after it', say: '{friend} {zooms up after it|flies up beside it}, and asks it, {very politely|ever so nicely}, to bring the paint back.', then: 'shoo' },
                  { item: 'paintbrush', label: 'Paint it with your {item}', say: 'You paint the Snallygaster\'s wings with every color of the rainbow{.|, stroke by stroke.|, swish by swish.}', then: 'befriend' },
                  { mini: 'quiz', subject: 'numbers', data: { kind: 'math' }, label: 'Count the pots it drops', then: 'outsmart' },
                  { kind: true, label: 'Ask why it wants colors', say: '{You ask kindly.|You ask, ever so kindly.|You ask gently.} It says its wings have always been gray, and it only wanted to look bright like the rest of the dream.', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: 'The Snallygaster {gives back every pot|hands back the paint pots} and does a happy loop-the-loop in the sky{.|, wings shining.}', sets: 'snallyfriend' },
                  shoo: { say: 'The Snallygaster drops the pots and flaps away, {grumbling to itself|muttering crossly}{.|, wings still gray.}' },
                  outsmart: { say: '{Amazed at your counting,|Very impressed with your sums,|Impressed by your clever counting,} the Snallygaster sets the pots down gently, and leaves you a gold star.', give: 'star' },
                },
              } },
              { id: 'rainbow', scene: { when: 'bloom' }, mini: 'color', subject: 'science', data: { task: 'rainbow', theme: 'dream' },
                before: '{To reach the song clouds|To float up to the song clouds}, we need the rainbow bridge. {Put its colors in order!|Paint its colors in the right order!}',
                after: '{The rainbow bridge is shining!|What a rainbow!} {It stretches all the way up to the clouds.|Red, orange, yellow, green, blue and purple, right up to the clouds.}' },
              { id: 'softsky', scene: { when: 'bloom' }, mini: 'color', subject: 'science', data: { task: 'shade', base: 'blue', want: 'lighter', theme: 'dream' },
                before: '{The sky near the bridge is a little too dark.|One corner of the sky is still too dark.} {Make the blue lighter, a soft morning blue.|Add white to make a lighter blue.}',
                after: '{A soft morning blue!|What a gentle blue!} {Adding white makes a color lighter. That is called a tint.|White makes a lighter color, called a tint.}' },
              { id: 'ride', if: 'snally=befriend', scene: { when: 'bloom', friend: 'snallygaster', look: 'portrait', peek: 1 },
                narrate: '{The Snallygaster swoops down and gives you a ride along the rainbow!|Whee! The Snallygaster carries you along the rainbow bridge!} {Its new colors sparkle all the way.|Its painted wings flash every color.}' },
            ],
            bye: backToMap('{The meadow is blooming again.|What a colorful meadow!|The meadow is full of color now.}'),
          },
          {
            needs: [{ any: ['snally=befriend', 'ahool=befriend', 'yeren=befriend'] }],
            optional: true,
            locked: notYet('{The meadow is having a quiet day.|Nothing new in the meadow just yet.|Maybe a friend from the dream will invite you here one day.}'),
            arriveScene: { when: 'bloom' },
            arrive: '{A picnic in the meadow!|Look, a picnic in the meadow!} {The dream friends you made|Your new dream friends} have laid out {a blanket and a feast|a feast on a blanket} to say thank you.',
            steps: [
              { id: 'picnic', scene: { when: 'bloom' }, narrate: [
                { if: 'snally=befriend', say: '{The Snallygaster|Your friend the Snallygaster} {brought rainbow buns|made rainbow buns}, and {the frog brought lemonade|everybody shares the lemonade}.' },
                { if: 'ahool=befriend', say: '{The Ahool|Your friend the Ahool} {hums the lullaby very softly|sings a very quiet song} while everybody eats.' },
                { say: '{The Yeren|Your friend the Yeren} {shares a basket of berries|hands round a basket of berries}, smiling shyly.' },
              ] },
              { id: 'thanks', scene: { when: 'bloom' }, say: '{Being kind turned troublemakers into friends.|Kindness made friends of the troublemakers.} {Here is a lucky clover to say thank you.|They give you a lucky clover.}', give: 'clover' },
            ],
            bye: backToMap('{What a lovely picnic!|What a happy picnic!|Kindness is the best thing in any dream.}'),
          },
        ],
      },
      // ---- the song clouds: the songbird's tune, the cloud gate, a song of the agent's own ----
      clouds: {
        visit: [
          { if: 'ahool=befriend', say: nowThen('{The Ahool is fast asleep on a cloud, snoring softly.|The Ahool is curled up on a cloud, humming the lullaby.|The Ahool waves a sleepy wing from its cloud.}') },
          { say: nowThen('{The song clouds are humming softly.|The clouds are full of music now.|A little tune drifts by on the breeze.}') },
        ],
        stages: [
          {
            needs: ['meadow.s1'],
            locked: notYet('{The song clouds are too high to reach just yet.|Not yet. Visit the gray meadow first.|The meadow first, then up to the clouds.}'),
            arrive: '{Up, up, up we float to the song clouds.|We float up and up, all the way to the song clouds.} {Listen, Agent.|Hush, Agent.} {Somewhere a little bird is singing.|A dream songbird is singing somewhere, ever so softly.}',
            arriveLater: '{Back on the song clouds.|Here we are on the clouds again.} {Listen. The songbird is still singing.|The songbird is waiting for you.}',
            steps: [
              { id: 'songbird', mini: 'tune', subject: 'world', data: { tune: 'songbird' },
                before: '{The songbird sings a little tune.|A dream songbird lands on a cloud and sings.} {Can you play it back on the cloud pipes?|Play it back on the pipes!}',
                after: '{The songbird twirls with joy!|Tweet tweet!} {It has not heard its song played back for ages.|Nobody has played its song back in years.}' },
              { id: 'sirians', encounter: {
                who: 'sirians',
                intro: '{Splash!|Sploosh!} {Friendly faces pop up out of the cloud sea, laughing.|Some laughing swimmers pop up out of the cloud sea.} They want to play a game before they let you pass!',
                says: '{Hello, land friend! Play with us!|Welcome! First, a game!} {Can you read our sign?|Read our sign to pass!}',
                ways: [
                  { trait: 'swim', label: '{friend} swims with them', say: '{friend} {dives into the cloud sea|splashes into the clouds} and plays tag with the swimmers{.|. Splash!}', then: 'befriend' },
                  { mini: 'quiz', subject: 'letters', data: { kind: 'read' }, label: 'Read their sign', then: 'outsmart' },
                  { kind: true, label: 'Play tag with them', say: '{You play tag in the clouds.|You splash and play tag together.} {Everybody is giggling.|Nobody can stop laughing.}', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The swimmers wave goodbye|The Sirians wave and dive away}, and leave you a lucky clover on a cloud{.|. How kind.}', give: 'clover', sets: 'played' },
                  outsmart: { say: '{Clever reading!|What good reading!} The Sirians cheer, and {wave you on|let you float past}{.|, splashing happily.}' },
                },
              } },
              { id: 'sing', scene: { friend: 'caddy', look: 'silhouette', peek: 0.4 }, choice: {
                ask: '{A long neck rises out of the cloud waves|A long neck pops up out of the clouds}, swimming as if the clouds were the sea! {Shall we sing to her?|How shall we greet her?|What shall we do?}',
                options: [
                  { id: 'soft', icon: '🤫', label: 'Sing softly', say: '{You sing a soft little song.|You sing very softly.} She closes her eyes and sways{.|, like a boat on a calm sea.}', sets: 'softsong' },
                  { id: 'loud', icon: '📣', label: 'Sing loudly', say: '{You sing a great big song!|You sing at the top of your voice!} She laughs and splashes the clouds{.|, sending puffs everywhere.}' },
                  { id: 'listen', icon: '👂', label: 'Listen first', say: '{You listen quietly.|You listen first.} She hums a lullaby, but she stops in the middle{.|. She has forgotten the end.}' },
                ],
              } },
            ],
            meet: {
              peek: '{The sea serpent swims closer through the clouds, with a head like a friendly camel.|Out of the clouds swims a sea serpent with a kind, camel-like face.} ' + helloHow,
              favourite: 'sing',
              deeds: {
                wave: ['{You wave hello.|You give a friendly wave.|You wave a cheery hello.} Caddy waves back with the tip of her long tail.', '{Hello, little cloud swimmer!|Ahoy! Hello there!} {|Splash!}'],
                bow: ['{You bow politely.|You give a polite bow.|You bow, very politely.} Caddy bows her long neck all the way down to the clouds.', '{Such good manners!|How very polite.} {|Splash!}'],
                sing: ['{You sing a song.|You sing a little song.|You sing a happy tune.} Caddy sings along in a voice like the sea, slow and gentle.', '{Oh, how lovely! I could listen all day.|What a beautiful song!} {|Splash!}'],
                snack: ['{You share a biscuit.|You offer a biscuit.|You share a biscuit, kindly.} Caddy nibbles it very carefully, crumb by crumb.', '{Mmm! Much nicer than seaweed.|Delicious. Thank you, kind swimmer.} {|Splash!}'],
                dance: ['{You do a dance.|You dance a little dance.|You do a happy little dance.} Caddy loops and swirls through the clouds around you.', '{Whee! Round and round!|What fun! Again!} {|Splash!}'],
                joke: ['{You tell a joke.|You tell your best joke.|You tell a funny joke.} Caddy laughs so much that the clouds wobble.', '{What did the cloud say to the sea? Nothing, it just waved!|Why was the sea so tired? It had been up all night, making waves!} {|Splash!}'],
                other: ['{Hmm.|Oh!|Well.} Caddy tilts her long neck, then smiles a kind, slow smile.', '{How interesting.|What a curious thing to do.} {|Splash!}'],
              },
              again: '{You have met Caddy before!|Caddy remembers you!} {She swishes her tail with joy.|She gives a happy little splash.}',
              tell: '{|Listen, Agent.|Oh, Agent!} {Caddy says she saw something in the night, from the top of the clouds.|Caddy says she noticed something in the night.}',
              token: '{She gives you a dream song|She hands you a dream song}, rolled up in a little cloud. Unroll it, and it sings! {|What a gift!|How kind!}',
              bye: backToMap('{Caddy is coming with you!|Caddy swims along beside you through the clouds.}'),
            },
          },
          {
            needs: ['meadow.s2'],
            locked: notYet('{The cloud gate is far away. Cross the rainbow bridge first.|Not yet. The rainbow bridge in the meadow comes first.|First the rainbow bridge, then the cloud gate.}'),
            arrive: [
              { if: 'sirians=befriend', say: '{The cloud gate!|Look, the cloud gate!} {The Sirians splash past and wave hello.|Your swimming friends wave from the cloud sea.} The gate only opens for a brand new song.' },
              { say: '{The cloud gate!|Look, the cloud gate!} {It is closed tight|Its two great cloud doors are closed}, and it only opens for a brand new song.' },
            ],
            steps: [
              { id: 'ahool', encounter: {
                who: 'ahool',
                intro: '{Ahool! Ahool!|Ahooool!} {A great big bat with a furry face is calling so loudly that the clouds wobble!|A huge bat with a funny furry face is calling and calling!}',
                says: '{I am wide awake!|I am so tired!|I just want to sleep!} {Nobody sings me a lullaby any more!|There is no lullaby for me!}',
                ways: [
                  { trait: 'calm', label: '{friend} speaks to it softly', say: '{friend} speaks to the Ahool {in a soft, calm voice|ever so softly|very gently}, and its great wings slowly fold.', then: 'befriend' },
                  { friend: 'caddy', label: 'Ask Caddy to hum', say: 'Caddy hums her lullaby{, low and slow.|, soft as the sea.|, sweet and slow.} The Ahool\'s eyes begin to close.', then: 'befriend' },
                  { item: 'songnote', label: 'Unroll your {item}', say: 'You unroll your dream song, and it sings {a gentle lullaby|the softest lullaby|a sleepy lullaby} all by itself.', then: 'befriend' },
                  { mini: 'quiz', subject: 'letters', data: { kind: 'spelling' }, label: 'Spell a sleepy word', then: 'outsmart' },
                  { kind: true, mini: 'calm', subject: 'world', data: { tool: 'balloon', who: 'ahool', mood: 'grumpy', theme: 'dream' }, label: 'Breathe slowly together', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: [
                    { if: 'softsong', say: '{The Ahool remembers your soft song, and hums it.|Your soft song is still in the clouds, and the Ahool hums it.|The Ahool hums your soft little song.} Then it yawns a great big yawn and curls up on a cloud.' },
                    { say: 'The Ahool {yawns a great big yawn|gives a huge yawn}, curls up on a cloud, and {whispers thank you|smiles a sleepy smile}.' },
                  ], sets: 'ahoolfriend', joins: true },
                  outsmart: { say: '{What a sleepy word!|Good spelling!} {Just hearing it makes the Ahool yawn.|The Ahool yawns, and flaps off to find a quieter cloud.}', give: 'clover' },
                },
              } },
              { id: 'gate', scene: { when: 'gate' }, mini: 'compose', subject: 'world', data: { theme: 'gate' },
                before: '{Now make up a brand new song to open the cloud gate.|The gate only opens for a brand new song. Make one up!} {Any song you like!|It can be any song at all.}',
                after: '{The gate heard your song!|What a song!} {It swings wide open.|The doors swing wide.} {Bravo, composer!|You are a real composer!}' },
              { id: 'remember', if: 'sing=listen', scene: { when: 'open', friend: 'caddy', look: 'portrait', peek: 1 },
                narrate: '{Caddy hums along to your song|Your song reminds Caddy of something}, and this time she remembers the very end of her lullaby{.|. What a happy sea serpent.}' },
            ],
            bye: backToMap('{The cloud gate is open.|The gate is open wide.|Through the gate drifts a happy tune.}'),
          },
        ],
      },
      // ---- the calm grove: the calm tools, for a gentle giant lost in the dream ----
      grove: {
        visit: [
          { if: 'kindgiant', say: nowThen('{Mokele-mbembe is still wrapped up snug, sleeping peacefully.|The gentle giant is snoozing, warm and snug.|Mokele-mbembe snores a gentle, rumbly snore.}') },
          { say: nowThen('{The grove is calm and quiet.|The trees glow softly.|The fireflies float about, nice and slow.}') },
        ],
        stages: [
          {
            arrive: '{The calm grove.|Here is the calm grove.} The trees glow softly, and {fireflies float|little lights drift} between them. {Shh.|Hush.} Something big is {trembling|shaking} behind the tallest tree.',
            arriveLater: '{Back in the calm grove.|The grove again.} {Shh. Somebody still needs you here.|Somebody big is still waiting for you.}',
            steps: [
              { id: 'feel', scene: DEWDROP, choice: {
                who: 'dewdrop',
                ask: '{A gentle giant is lost in the dream, and she is very worried.|A big, gentle giant is lost here, and she feels very worried.} {How can we help her feel calm?|What could help her calm down?}',
                options: [
                  { id: 'balloon', icon: '🎈', label: 'Breathe like a balloon', say: '{Good idea.|Yes, let us try that.} {Slow breaths help a worried heart.|Slow breaths can calm a busy heart.}' },
                  { id: 'starfish', icon: '🖐️', label: 'Trace a starfish hand', say: '{Good idea.|Yes, let us try that.} {Tracing your fingers slowly helps you breathe slowly.|Slow tracing means slow breathing.}' },
                  { id: 'jar', icon: '✨', label: 'Shake the calm jar', say: '{Good idea.|Yes, let us try that.} {Watching the sparkles settle helps us settle too.|As the sparkles settle, we settle too.}' },
                ],
              } },
              { id: 'calmballoon', if: 'feel=balloon', mini: 'calm', subject: 'world', data: { tool: 'balloon', who: 'mokele', mood: 'worried', theme: 'dream' },
                before: '{Let us do balloon breathing with her.|Breathe in, and the balloon grows. Breathe out, and it shrinks.|Let us breathe like a balloon, nice and slow.}',
                after: '{Her breathing is slow and calm now.|She is breathing slowly and calmly now.} {Well done, Agent.|That really helped.}' },
              { id: 'calmstarfish', if: 'feel=starfish', mini: 'calm', subject: 'world', data: { tool: 'starfish', who: 'mokele', mood: 'worried', theme: 'dream' },
                before: '{Let us trace a starfish hand together.|Trace up a finger as you breathe in, and down as you breathe out.|Let us trace our fingers, nice and slow.}',
                after: '{Her breathing is slow and calm now.|She is breathing slowly and calmly now.} {Well done, Agent.|That really helped.}' },
              { id: 'calmjar', if: 'feel=jar', mini: 'calm', subject: 'world', data: { tool: 'jar', who: 'mokele', mood: 'worried', theme: 'dream' },
                before: '{Let us shake the calm jar together.|Shake the jar, then watch the sparkles slowly settle.|Let us shake the calm jar, and watch it settle.}',
                after: '{Her breathing is slow and calm now.|She is breathing slowly and calmly now.} {Well done, Agent.|That really helped.}' },
              { id: 'blanket', choice: {
                ask: '{She is shivering a little.|The gentle giant is still shivering a little.} {Shall we share your dream blanket?|Will you share your blanket with her?|What shall we do?}',
                options: [
                  { id: 'share', icon: '🧣', label: 'Share my blanket', say: '{You tuck your blanket round her.|You wrap your blanket round her shoulders.} {She sighs a big, happy sigh.|She smiles a slow, sleepy smile.}', sets: 'kindgiant' },
                  { id: 'leaves', icon: '🌿', label: 'Make a leafy bed', say: '{You make her a bed of soft, warm leaves.|You pile up soft leaves into a cosy bed.} {She snuggles in happily.|She curls up, warm at last.}', sets: 'kindgiant' },
                  { id: 'keep', icon: '🛏️', label: 'Keep it for me', say: '{That is all right. It is your blanket.|That is fine. Your blanket is yours.} {She snuggles into the warm moss instead.|She finds a warm, mossy spot instead.}' },
                ],
              } },
            ],
            meet: {
              peek: '{A long neck lifts slowly out of the pond.|Very slowly, a long neck rises up out of the pond.} {It is a gentle giant, as tall as a tree!|What a gentle giant!} ' + helloHow,
              favourite: 'snack',
              deeds: {
                wave: ['{You wave hello.|You give a gentle wave.|You wave, ever so gently.} Mokele-mbembe waves back with her long tail, very slowly.', '{Hello, little one.|Hello, kind friend.} {|Mmm.}'],
                bow: ['{You bow politely.|You give a polite bow.|You bow, very politely.} Mokele-mbembe bows her long neck, gentle as a swaying reed.', '{Thank you. You are very kind.|What lovely manners.} {|Mmm.}'],
                sing: ['{You sing a song.|You sing a little song.|You sing a happy tune.} Mokele-mbembe hums along, deep and low, like a far away river.', '{Mmm. That makes me feel safe.|What a calm song.} {|Mmm.}'],
                snack: ['{You share a biscuit.|You offer a biscuit.|You share a biscuit, kindly.} Mokele-mbembe has never tasted one, and her eyes go wide with joy.', '{Crunchy and sweet! Thank you!|Oh! Can I keep the crumbs?} {|Mmm.}'],
                dance: ['{You do a dance.|You dance a little dance.|You do a happy little dance.} Mokele-mbembe sways from side to side, ever so gently.', '{I like slow dances best.|Swaying is my favourite kind of dancing.} {|Mmm.}'],
                joke: ['{You tell a joke.|You tell your best joke.|You tell a funny joke.} Mokele-mbembe laughs a slow, rumbly laugh.', '{Why are rivers so rich? Because they have two banks! Ha ha.|What do you call a sleepy giant? A big dozer!} {|Mmm.}'],
                other: ['{Hmm.|Oh!|Well.} Mokele-mbembe blinks her big gentle eyes, then nods kindly.', '{Hmm. How nice.|Thank you, little friend.} {|Mmm.}'],
              },
              again: '{You have met Mokele-mbembe before!|Mokele-mbembe remembers you!} {She dips her long neck to say hello.|She smiles a slow, gentle smile.}',
              tell: '{|Listen, Agent.|Oh, Agent!} {Mokele-mbembe says she saw something in the night, before she got lost.|Mokele-mbembe says she noticed something in the night.}',
              token: '{She gives you a little night-light.|She hands you a little night-light.} It glows softly in any dark corner. {|What a gift!|How kind!}',
              bye: backToMap('{Mokele-mbembe is coming with you!|The gentle giant walks beside you, very carefully.}'),
            },
          },
          {
            needs: ['sky.s1', 'meadow.s1'],
            locked: notYet('{The grove is resting. Visit the gray meadow and the starlit sky first.|Not yet. The meadow and the starlit sky come first.|First the meadow and the stars, then back to the grove.}'),
            arrive: [
              { if: 'kindgiant', say: '{Back in the grove.|The calm grove again.} Mokele-mbembe is still snug, {smiling sleepily|humming softly}{.|, warm and calm.}' },
              { say: '{Back in the calm grove.|The calm grove again.} The trees {glow|shimmer} like lanterns{.|, nice and calm.}' },
            ],
            steps: [
              { id: 'yeren', encounter: {
                who: 'yeren',
                intro: '{Two big eyes are peeping out of the tall dream grass.|Somebody is hiding in the tall dream grass.} {Somebody tall and hairy is hiding, very still.|A tall, hairy shape is keeping very still.}',
                says: '{I do not like the dark.|It is so dark here.} {I am too shy to come out.|Please do not look at me.}',
                ways: [
                  { trait: 'glow', label: '{friend} glows softly', say: '{friend} glows {softly|gently|warmly}, and the dark grass turns golden.', then: 'befriend' },
                  { item: 'nightlight', label: 'Lend him your {item}', say: 'You set your night-light down in the grass. {Its soft glow fills the dark.|The dark is not so dark any more.|Everything turns warm and golden.}', then: 'befriend' },
                  { mini: 'quiz', subject: 'science', data: { kind: 'science' }, label: 'Tell him a star fact', then: 'outsmart' },
                  { kind: true, mini: 'calm', subject: 'world', data: { tool: 'starfish', who: 'yeren', mood: 'worried', theme: 'dream' }, label: 'Breathe calmly together', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The Yeren steps out of the grass, smiling shyly.|Out steps the Yeren, very shy, but smiling.} {He waves a big hairy hand.|He gives you a gentle wave.}', sets: 'yerenfriend', joins: true },
                  outsmart: { say: '{The Yeren loves your star fact.|What a good fact!} {He peeks out to look at the stars, and leaves you a gold star.|He looks up at the stars, and gives you a gold star.}', give: 'star' },
                },
              } },
              { id: 'fireflies', mini: 'count', subject: 'numbers', data: { things: 'lanterns' },
                before: '{The little lights of the grove are drifting away.|The little lanterns of the grove are floating off.} {Count them, so none get lost!|Count them as they glow!}',
                after: '{Every light is safe and glowing.|All the lights are back.} {The grove is calm and bright.|What a calm, bright grove.}' },
              { id: 'lift', if: 'yeren=befriend', scene: { friend: 'yeren', look: 'portrait', peek: 1 },
                narrate: '{The Yeren lifts you up high, so you can see over the treetops.|Up you go! The Yeren lifts you over the trees.} {The starlit sky is twinkling, just above.|Up above, the stars are twinkling.}' },
            ],
            bye: backToMap('{The calm grove is peaceful again.|The grove glows, calm and quiet.|What a calm, quiet grove.}'),
          },
        ],
      },
      // ---- the starlit sky: light mixing, the science of light, the dream sky's kind guides ----
      sky: {
        visit: [
          { if: 'visitor=befriend', say: nowThen('{The Van Meter Visitor is shining a gentle little light.|The Visitor dims its horn and waves.|The horn of the Visitor glows softly, like a night-light.}') },
          { say: nowThen('{The stars are twinkling brightly.|The starlit sky is bright and beautiful.|Every star is shining.}') },
        ],
        stages: [
          {
            needs: ['grove.s1'],
            locked: notYet('{The starlit sky is too high to reach just yet.|Not yet. Visit the calm grove first.|First the calm grove, then up to the stars.}'),
            arrive: '{The starlit sky!|Up among the stars!} {But the stars are dim|But half of the stars have gone dim}, and the moon is {hardly glowing at all|only a pale gray}.',
            arriveLater: '{Back among the stars.|Here we are in the starlit sky again.} {Some stars are still dim.|There is still light to mend.}',
            steps: [
              { id: 'lights', choice: {
                ask: '{Three lanterns of light float by: red, green and blue.|Look, three floating lights: one red, one green, one blue.} {Which two shall we shine together?|Which pair shall we try first?}',
                options: [
                  { id: 'yellow', icon: '💛', label: 'Red and green', say: '{Red and green light together|Red light and green light} make yellow! {Like the moon.|Just like moonlight.}' },
                  { id: 'cyan', icon: '💧', label: 'Green and blue', say: '{Green and blue light together|Green light and blue light} make a bright sky blue, called cyan{.|. How pretty.}' },
                  { id: 'magenta', icon: '💗', label: 'Red and blue', say: '{Red and blue light together|Red light and blue light} make a bright pink, called magenta{.|. How pretty.}' },
                ],
              } },
              { id: 'lightyellow', if: 'lights=yellow', mini: 'color', subject: 'science', data: { task: 'light', target: 'yellow', theme: 'dream' },
                before: '{Shine the lights to make yellow, for the moon!|Make yellow light to wake up the moon!|The moon needs yellow light. Mix it!}',
                after: '{The moon glows yellow again!|Look at the moon glow!} {Light mixing makes things lighter, not darker.|Mixing light makes it brighter, not darker like paint.}' },
              { id: 'lightcyan', if: 'lights=cyan', mini: 'color', subject: 'science', data: { task: 'light', target: 'cyan', theme: 'dream' },
                before: '{Shine the lights to make cyan, for the stars!|Make cyan light to wake up the stars!|The stars need cyan light. Mix it!}',
                after: '{The stars twinkle cyan!|Look at the stars shine!} {Light mixing makes things lighter, not darker.|Mixing light makes it brighter, not darker like paint.}' },
              { id: 'lightmagenta', if: 'lights=magenta', mini: 'color', subject: 'science', data: { task: 'light', target: 'magenta', theme: 'dream' },
                before: '{Shine the lights to make magenta, for the comets!|Make magenta light to wake up the comets!|The comets need magenta light. Mix it!}',
                after: '{The comets glow magenta!|Look at the comets glow!} {Light mixing makes things lighter, not darker.|Mixing light makes it brighter, not darker like paint.}' },
              { id: 'lightlesson', mini: 'science', subject: 'science', data: { topic: 'light' },
                before: '{While the stars wake up, let us learn about light!|Let us learn a little about light.|Time for a little science of light!}',
                after: '{What a bright agent!|Brilliant, Agent!} {Now you know how light works.|Light is a wonderful thing.}' },
              { id: 'arcturians', encounter: {
                who: 'arcturians',
                intro: '{Tiny lights are bobbing about in the dark, lost.|Little lights are drifting about, lost in the dim sky.} {They are the kind Arcturians, healers of the dream sky, and they cannot find their way.|The kind Arcturians have lost their way in the dim sky.}',
                says: '{Please help us!|Can you help us?} {We cannot see our way home.|The sky is too dim to find our star.}',
                ways: [
                  { trait: 'glow', label: '{friend} lights the way', say: '{friend} glows {brightly|softly}, and the Arcturians follow the light{.|, all the way home.}', then: 'befriend' },
                  { item: 'torch', label: 'Shine your {item}', say: 'You shine your torch across the sky{, and they follow the beam.|. They follow it home.|, like a lighthouse.}', then: 'befriend' },
                  { mini: 'quiz', subject: 'science', data: { kind: 'science' }, label: 'Answer their star question', then: 'outsmart' },
                  { kind: true, label: 'Point the way home', say: '{You point to the brightest star.|You point the way, to the brightest star of all.} {That is Arcturus, their home star.|There is Arcturus, their home.}', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The Arcturians twinkle with thanks.|The Arcturians shine brighter, with thanks.} {They promise to help you heal the dream.|They promise to come when the dream needs mending.}', sets: 'healers' },
                  outsmart: { say: '{What a clever answer!|You know your stars!} {The Arcturians twinkle, and give you a gold star.|The Arcturians cheer, and leave you a gold star.}', give: 'star' },
                },
              } },
            ],
            meet: {
              peek: '{Seven bright lights gather together, and become tall, kind visitors with silver hair.|Seven lights come together into tall, kind visitors, shining softly.} ' + helloHow,
              favourite: 'wave',
              deeds: {
                wave: ['{You wave hello.|You give a friendly wave.|You wave a cheery hello.} The Pleiadians wave back, all seven of them, glowing brighter.', '{Hello, dear traveller.|Welcome to the stars.} {|Twinkle twinkle.}'],
                bow: ['{You bow politely.|You give a polite bow.|You bow, very politely.} The Pleiadians bow back, and their silver hair floats like starlight.', '{Such grace.|What lovely manners.} {|Twinkle twinkle.}'],
                sing: ['{You sing a song.|You sing a little song.|You sing a happy tune.} The Pleiadians hum along, and the stars twinkle in time.', '{The stars love your song.|What a starry song.} {|Twinkle twinkle.}'],
                snack: ['{You share a biscuit.|You offer a biscuit.|You share a biscuit, kindly.} The Pleiadians break it into seven tiny pieces, one each.', '{Sharing makes everything taste better.|Seven crumbs, for seven sisters.} {|Twinkle twinkle.}'],
                dance: ['{You do a dance.|You dance a little dance.|You do a happy little dance.} The Pleiadians twirl around you like falling stars.', '{Round and round, like the stars at night!|What a joyful dance.} {|Twinkle twinkle.}'],
                joke: ['{You tell a joke.|You tell your best joke.|You tell a funny joke.} The Pleiadians laugh softly, like little bells.', "{Why did the star get good marks? It was so bright!|What is a star's favourite drink? Twinkle tea!} {|Twinkle twinkle.}"],
                other: ['{Hmm.|Oh!|Well.} The Pleiadians smile kindly, and their light glows a little brighter.', '{Every gift is welcome here.|We like your way of saying hello.} {|Twinkle twinkle.}'],
              },
              again: '{You have met the Pleiadians before!|The Pleiadians remember you!} {Their light grows warm and bright.|They shine a little brighter to see you.}',
              tell: '{|Listen, Agent.|Oh, Agent!} {The Pleiadians say they saw something in the night, from high up in the sky.|The Pleiadians say they noticed something in the night.}',
              token: '{They give you a jar of starlight.|They hand you a jar of starlight.} It twinkles like the Seven Sisters! {|What a gift!|How kind!}',
              bye: backToMap('{The Pleiadians are coming with you!|The Pleiadians float along beside you, glowing.}'),
            },
          },
          {
            needs: ['grove.s2'],
            locked: notYet('{The stars are resting. Visit the calm grove again first.|Not yet. The calm grove needs you again first.|First back to the grove, then up to the stars.}'),
            arriveScene: { when: 'bright' },
            arrive: [
              { if: 'arcturians=befriend', say: '{Back up among the stars.|The starlit sky again.} The Arcturians {twinkle hello|bob up to meet you}, and lead you up to the brightest stars.' },
              { if: 'lights=yellow', say: '{Back up among the stars.|The starlit sky again.} The yellow moon you lit is {shining|glowing} {beautifully|softly}.' },
              { if: 'lights=cyan', say: '{Back up among the stars.|The starlit sky again.} The cyan stars you lit are {twinkling|shining} {beautifully|softly}.' },
              { say: '{Back up among the stars.|The starlit sky again.} The magenta comets you lit are {glowing|shining} {beautifully|softly}.' },
            ],
            steps: [
              { id: 'visitor', scene: { when: 'bright' }, encounter: {
                who: 'vanmeter',
                intro: '{Look!|Over there!} {A huge winged visitor with a horn on its head is shining its light everywhere.|A great winged visitor is shining a beam from its horn, all over the sky.} Nobody in the dream can sleep!',
                says: '{Look at my light!|Is my light not wonderful?} {Is it not the brightest in the sky?|Brighter than the moon itself!}',
                ways: [
                  { trait: 'dark', label: '{friend} shows it the night', say: '{friend} shows it how lovely the night sky looks {when the lights are low|with just the stars|in the soft dark}.', then: 'befriend' },
                  { item: 'starlight', label: 'Show it your {item}', say: 'You open your jar of starlight. {It is gentle, not dazzling, and the Visitor gasps.|Its soft twinkle makes the Visitor go quiet.|The Visitor has never seen a light so gentle.}', then: 'befriend' },
                  { mini: 'color', subject: 'science', data: { task: 'light', target: 'white', theme: 'dream' }, label: 'Mix a gentle moonlight', then: 'outsmart' },
                  { kind: true, label: 'Ask it to dim its horn', say: '{You ask, ever so politely.|You ask it very kindly.} {It never knew its light was keeping everybody awake.|It did not know its light was too bright for sleeping.}', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The Van Meter Visitor dims its horn to a gentle glow.|The Visitor turns its horn down to a soft, gentle glow.} {It promises to light the way home later.|It says it will light your way home.}', sets: 'beacon' },
                  outsmart: { say: '{Red, green and blue light make white!|All three lights make white!} {The Visitor is amazed, and dims its horn to watch your moonlight.|The Visitor dims its horn to watch.}', give: 'clover' },
                },
              } },
              { id: 'andromedans', scene: { when: 'bright' }, encounter: {
                who: 'andromedans',
                intro: '{A soft beam of light comes down from far, far away.|A gentle beam shines down from a faraway galaxy.} {It is the Andromedans, kind guides of the dream sky.|The kind Andromedans are calling from their faraway home.}',
                says: '{Hello, young traveller.|Greetings, little dreamer.} {Will you help us light the last stars?|Will you help us switch the last stars back on?}',
                ways: [
                  { trait: 'beam', label: '{friend} beams back', say: '{friend} beams a light back to them, and the last stars switch on{.|, one by one.|, twinkle by twinkle.}', then: 'befriend' },
                  { mini: 'count', subject: 'numbers', data: { things: 'stars' }, label: 'Count the stars back on', then: 'befriend' },
                  { kind: true, label: 'Wave a thank you', say: '{You wave a big thank you|You wave to the faraway galaxy}, and the beam twinkles back{.|, happily.}', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The last stars shine!|Every star is shining now!} {The Andromedans say the Dream World is nearly whole again.|The Andromedans say the dream is almost mended.}' },
                },
              } },
            ],
            bye: backToMap('{The starlit sky is shining again.|What a starry sky!|Every star is twinkling now.}'),
          },
        ],
      },
    },
    riddles: { legs: ['clouds', 'grove'], who: '{A sleepy dream owl blinks at you from a cloud.|A dream owl in a nightcap is sitting on the path.} {It has a riddle for you!|It has a riddle!}', gift: 'biscuit' },
    robodad: {
      leg: 'sky',
      lines: [
        '{Beep boop!|Beep beep boop!} RoboDad never sleeps. {I am on dream patrol.|I am on standby mode, patrolling your dream.}',
        '{My dream sensors are the finest in the galaxy.|My sensors work even in dreams.} {Beep.|Beep boop.}',
      ],
      prof: '{RoboDad, what are you doing in a dream?|RoboDad! Robots do not dream!} {Robots do not even sleep!|You are supposed to be charging!}',
      slip: '{Every robot dreams of electric sheep.|I dream about shiny new batteries.} {But I shall tell you what my sensors saw.|Here is what my sensors saw.} Only because I am generous.',
      bye: '{Back to standby mode.|Time to recharge.} {Zzz. Beep.|Beep. Zzz.}',
    },
    happen: {
      lose: [
        { id: 'dreambreeze', icon: '🌬️', say: '{A sleepy dream breeze sighs past|A gentle dream breeze drifts by} and {tickles|ruffles} your backpack{.|. Oh my!}', took: '{Whoosh!|Wheee!} It floats your {thing} away into the clouds{.|! Oh, bother.}' },
        { id: 'dreammouse', icon: '🐭', say: '{A tiny dream mouse in a nightcap|A little dream mouse in pajamas} tiptoes past your backpack{.|. How sweet.}', took: '{Squeak!|Eek!} The dream mouse borrows your {thing} for a pillow and scampers off{.|. Oh, bother.}' },
      ],
      block: [
        { id: 'sheep', icon: '🐑', say: '{A whole flock of fluffy dream sheep is|Lots of fluffy dream sheep are} {asleep across the path.|snoozing right across the path.} {What now?|Hmm.}',
          ways: [{ item: 'balloon', say: '{You float right over the sleepy sheep on your balloon.|Up you go on your balloon, over the sleeping sheep.} {Not one of them wakes up.|They do not even stir.}' },
            { friend: 'mothman', say: '{Mothman lifts you over the sheep|Mothman flies you over the flock} without waking a single one{.|. Shh.}' },
            { friend: 'greys', say: '{The Greys float the sleepy sheep gently aside.|The Greys lift the sheep gently out of the way.} {They keep right on sleeping.|Not one of them wakes.}' }],
          other: { count: 'sheep', show: '🐑', say: '{Count the sheep as you tiptoe past.|Tiptoe past, counting the sheep.} {Ready?|Off we go.|Quietly now.}' } },
        { id: 'dreamfog', icon: '🌫️', say: '{A thick, soft cloud of dream fog|A big puff of dream fog} rolls across the path{.|. You can hardly see a thing.}',
          ways: [{ item: 'torch', say: '{Your torch shines a path through the fog.|You shine your torch, and the fog parts.} {On we go!|Phew!}' },
            { item: 'compass', say: '{Your compass points the way through the fog.|You follow your compass, straight through the fog.} {On we go!|Phew!}' },
            { friend: 'littlemen', say: '{The Little Green Men glow,|The Little Green Men light up,} and you follow their light through the fog{.|. On we go!}' }],
          other: { riddle: true, say: '{A wise old moth in the fog will show you the way, if you answer its riddle.|A wise moth knows the way through the fog. First, a riddle!} {Ready?|Off we go.}' } },
        { id: 'starstairs', icon: '⭐', say: '{The path turns into a staircase of stars.|The path becomes a staircase made of stars.} {Up and up it goes!|It goes up and up!}',
          ways: [{ item: 'beam', say: '{You point your tractor beam, and float gently to the top.|Your tractor beam floats you gently up the stairs.} {Easy!|Wheee!}' },
            { friend: 'greys', say: '{The Greys float you up the starry stairs.|The Greys lift you gently up the stairs.} {Easy!|Wheee!}' }],
          other: { count: 'starry steps', show: '⭐', say: '{Count the starry steps as you climb.|Climb up, counting every starry step.} {Ready?|Off we go.|Up we go.}' } },
      ],
      find: [
        { id: 'f-dreamstar', item: 'star', icon: '🌟', say: '{A star drifts down like a snowflake|A little star floats down} and lands in your hand. A gold star{!|! Lucky you!}' },
        { id: 'f-dreamclover', item: 'clover', icon: '🍀', say: '{A lucky clover, glowing softly in the dream grass!|Look, a lucky clover, glowing in the grass!} {Lucky you!|How lucky!|What luck!}' },
        { id: 'f-dreamballoon', item: 'balloon', icon: '🎈', say: '{A balloon floats down from a cloud, all by itself.|A runaway balloon drifts down from the clouds.} {Grab it!|Catch it!|Got it!}' },
      ],
    },
    finale: {
      arrive: '{Splendid work, Agent {name}!|Well done, Agent {name}!} {Four new dream friends,|The whole dream is cheering,} and a notebook full of clues{.|!}',
      whistle: '{Now play the dream lullaby|Now play the lullaby}, to call everybody to the treehouse{.| in the clouds.}',
      whistleDone: [
        { if: 'visitor=befriend', say: "{Here they all come, lit by the Van Meter Visitor's gentle horn.|The Visitor lights the way, and here they all come.} {Even the raccoon. Even RoboDad, in his pajamas.|Even the raccoon, and RoboDad in his pajamas.}" },
        { say: '{Here they all come, drifting in on the clouds.|Here they come, floating in on a breeze.} {Even the raccoon. Even RoboDad, in his pajamas.|Even the raccoon, and RoboDad in his pajamas.}' },
      ],
      think: [
        { if: 'crime:dreamcolors', say: '{Now, Agent.|Right then, Agent.} {Look at your clues.|Look closely at your clues.} Who drained the colors?' },
        { if: 'crime:lullaby', say: '{Now, Agent.|Right then, Agent.} {Look at your clues.|Look closely at your clues.} Who took the lullaby?' },
        { say: '{Now, Agent.|Right then, Agent.} {Look at your clues.|Look closely at your clues.} Who took the moonbeam?' },
      ],
      solved: '{Agent {name}, the whole Dream World is proud of you.|Agent {name}, every dreamer is proud of you.} {Sweet dreams!|What a dream detective!}',
      reward: '{For solving the dream case, Dewdrop gives you a cosy nightcap.|Dewdrop gives you a cosy nightcap, for solving the dream case.} {It has a pompom on the end!|It is covered in tiny stars!}',
      party: [
        { if: 'crime:dreamcolors', say: '{The colors come flooding back!|Every color comes rushing home!} {Every flower, every cloud and every star is bright again.|The meadow, the clouds and the stars all glow.}' },
        { if: 'crime:lullaby', say: '{Dewdrop plays the lullaby,|The music box plays the lullaby,} and the whole Dream World {yawns, smiles and snuggles down|sighs happily and settles down to sleep}.' },
        { say: '{The moonbeam is back!|Up goes the moonbeam!} {The moon glows like a lantern, and every star twinkles.|The moon shines like a lantern again.}' },
      ],
      tease: [
        { if: 'kindgiant', say: '{Mokele-mbembe tucks you in, and you wake up in the treehouse.|You wake up in the treehouse, still wrapped in your warm blanket.|You wake up in the treehouse, warm and snug.} But what is that light, deep in the woods, in an old empty lab?' },
        { say: '{And then you wake up, snug in the treehouse.|Then you open your eyes, snug in the treehouse.|You wake up, cosy in the treehouse.} But what is that light, deep in the woods, in an old empty lab?' },
      ],
    },
    end: { hat: 'nightcap', item: 'dreamjar' },
  };

  Book.addChapter(C3);
})();
