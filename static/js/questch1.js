/* Cryptid Quest, Chapter 1: the woods behind the clubhouse.
 *
 * Four places, each with a story of its own: Bigfoot's forest (then the pines at night, and the Jersey Devil's
 * mischief), the misty lake (then the old stone wall at sunset, and the shy Dover Demon), the night fair (then
 * the little farm behind it, and the Chupacabra round the goat pen), and the Whispering Swamp (the Lizard Man,
 * grumpy about the litter in it; then the picnic spot, and a hungry Skunk Ape). A different mystery each time
 * the chapter is played, new ones first: the muffins, the treasure map, the bell's clapper, the muddy clubhouse
 * and the paint for the new sign.
 *
 * An agent who began before these stories were written keeps everything: the forest, the lake and the fair
 * are where they always were (the same steps, the same meetings, the same keys in the save), and once their
 * three friends are won over the clubhouse is ready for the finale, with the new places open as well, to
 * explore first or after. A new agent finds them all on the way (finaleNeeds).
 *
 * Added to the book (questbook.js) by itself; the expedition (quest.js) plays it. */
'use strict';
(function () {
  const Book = (typeof window !== 'undefined' && window.QuestBook) || (typeof QuestBook !== 'undefined' ? QuestBook : null);
  if (!Book || !Book.addChapter) return;
  const W = (typeof window !== 'undefined' && window.Whodunit) || null;

  // ==== the mysteries ===========================================================================
  // The muffins are the clue engine's own. The others happen at the same clubhouse, so they keep the muffins'
  // clues (fur on the ladder, big thumps, a note from the Owl ...) and tell only where the thing was kept.
  const OWN = ['muffins'];
  if (W && W.addCrime && W.TAGS && W.TRAITS && W.CRIMES && W.CRIMES.muffins) {
    const retell = words => {
      const T = JSON.parse(JSON.stringify(W.TAGS));
      const set = (tag, fn) => { if (T[tag]) fn(T[tag]); };
      set('fur', t => { t.scene = `A tuft of soft fur is stuck to ${words.spot}.`; if (t.not) t.not.scene = `There is not one single hair anywhere near ${words.spot}.`; });
      set('wet', t => { t.scene = `There are little wet drips all the way from the window to ${words.spot}.`; });
      set('reach', t => { t.scene = words.high[0]; t.seen = ['knows', words.high[1]]; });
      set('pine', t => { t.scene = `There are pine needles stuck to ${words.spot}. The thief came from the forest!`; });
      set('hands', t => { t.scene = words.hands[0]; t.seen = ['knows', words.hands[1]]; });
      set('metal', t => { t.scene = `A shiny little steel bolt is lying right next to ${words.spot}.`; });
      set('tracks', t => { t.scene = `There are two little wheel tracks across the floor, right up to ${words.spot}.`; });
      return T;
    };
    // what the newcomers would leave behind at the clubhouse (the rest are the clue engine's own)
    const traits = Object.assign({}, W.TRAITS, {
      lizardman: ['wet', 'weed', 'reach', 'hands', 'stomp', 'bigfeet'],
      jerseydevil: ['wings', 'pine', 'stomp', 'reach'],
      chupacabra: ['spikes', 'hop', 'small', 'hands'],
    });
    const alibi = Object.assign({}, W.CRIMES.muffins.alibi, {
      skunkape: { icon: '🧺', short: 'Skunk Ape: picnic', text: 'The Skunk Ape was at a picnic in the swamp all night. The frogs could smell him from a mile away.' },
      lizardman: { icon: '🌿', short: 'Lizard Man: swamp', text: 'The Lizard Man was tidying his swamp all night. The fireflies watched him do it.' },
      jerseydevil: { icon: '🌲', short: 'Jersey Devil: pines', text: 'The Jersey Devil was screeching in the pines all night. The whole forest heard it.' },
      chupacabra: { icon: '🐐', short: 'Chupacabra: farm', text: 'The Chupacabra was hiding behind the hay bales at the farm all night. The goats kept an eye on it.' },
      raccoon: { icon: '📦', short: 'Raccoon: Lost and Found', text: 'The cheeky raccoon was at the Lost and Found all night, sorting odd socks. The owls watched him do it.' },
    });
    const sources = ['scene', 'bigfoot', 'nessie', 'mothman', 'robodad'];
    const said = list => { const out = {}; Object.keys(list).forEach(id => { out[id] = `${list[id][0]} '${list[id][1]}'`; }); return out; };
    const crime = def => { W.addCrime(Object.assign({ traits, alibi, sources, confess: said(def.said) }, def)); OWN.push(def.id); };
    crime({
      id: 'c1map', title: 'Who took the treasure map?', stamp: '🗺️',
      tags: retell({
        spot: 'the map case',
        high: ['The map was rolled up on the very top shelf, and the ladder is broken. The thief reached it anyway!',
          'the map was kept on the very top shelf, where only somebody tall, or somebody who flies, could reach it'],
        hands: ['The map case does up with a buckle, and somebody undid it and did it up again. You need hands to do that!',
          'the map case does up with a buckle, and only somebody with hands could undo it'],
      }),
      suspects: ['bigfoot', 'mothman', 'skunkape', 'robodad'],
      said: {
        bigfoot: ['Bigfoot hangs his big hairy head.', 'I only wanted to see where all my friends live. I was going to roll it up again, honestly.'],
        mothman: ["Mothman's feelers droop.", 'There is a lamp drawn on the map, and I do love a lamp. I flew off to find it. Sorry!'],
        skunkape: ['The Skunk Ape shuffles his big feet.', 'I was looking for the best picnic spots. Hrmph. Sorry.'],
        robodad: ["RoboDad's lights flash pink.", 'I was scanning it for treasure. The treasure is: friendship. Beep. Sorry.'],
      },
      sorry: "{S} looks terribly sorry. 'I only wanted to borrow it!'",
      says: {
        hello: 'Here are all the clues you found, agent. Who took the treasure map? When you know, tap them.',
        helloRead: 'Here are all the clues you found, agent. Listen carefully. Who took the treasure map?',
        right: 'Case closed! The treasure map is safe again.',
        share: 'The map goes back in its case, and the professor draws a new place on it: where everybody made friends.',
      },
    });
    crime({
      id: 'c1bell', title: 'Who took the bell clapper?', stamp: '🔔',
      tags: retell({
        spot: 'the bell rope',
        high: ['The bell hangs right up at the very top of the treehouse, and the ladder is broken. The thief reached it anyway!',
          'the bell hangs at the very top of the treehouse, where only somebody tall, or somebody who flies, could reach it'],
        hands: ['The clapper was unhooked from inside the bell. You need hands to do that!',
          'the clapper hangs on a hook inside the bell, and only somebody with hands could unhook it'],
      }),
      suspects: ['mothman', 'nessie', 'jerseydevil', 'robodad'],
      said: {
        mothman: ["Mothman's red eyes go very wide.", 'The bell was so shiny in the moonlight. I only wanted to look at the clapper up close!'],
        nessie: ['Nessie dips her long neck shyly.', 'I wanted to ring it under the water, to call the fish for supper. It does not work under water.'],
        jerseydevil: ['The Jersey Devil flaps its wings and grins.', 'It was a joke! A bell with no ding! No? Not funny? Sorry.'],
        robodad: ["RoboDad's lights flash pink, then green.", 'I needed a part for my doorbell. Ding dong. Beep. Sorry.'],
      },
      sorry: "{S} looks terribly sorry. 'I only wanted to borrow it!'",
      says: {
        hello: 'Here are all the clues you found, agent. Who took the clapper from the bell? When you know, tap them.',
        helloRead: 'Here are all the clues you found, agent. Listen carefully. Who took the bell clapper?',
        right: 'Case closed! Ding, dong!',
        share: 'The clapper goes back in the bell. Ding, dong! The whole forest hears it ring.',
      },
    });
    crime({
      id: 'c1mud', title: 'Who made the muddy mess?', stamp: '👣',
      tags: retell({
        spot: 'the doormat',
        high: ['There are muddy smudges right up on the very top shelf, and the ladder is broken. The muddy visitor reached it anyway!',
          'there are muddy smudges on the very top shelf, where only somebody tall, or somebody who flies, could reach'],
        hands: ['The door latch was lifted, and then put down again. You need hands to do that!',
          'the clubhouse door has a latch, and only somebody with hands could lift it'],
      }),
      suspects: ['bigfoot', 'nessie', 'skunkape', 'lizardman'],
      said: {
        bigfoot: ['Bigfoot looks down at his enormous muddy feet.', 'I wiped my feet. On the inside of the door. Oh. I see the problem now.'],
        nessie: ['Nessie blushes right down to her flippers.', 'I popped in for a cup of tea and forgot that I am always dripping. Sorry, darling!'],
        skunkape: ['The Skunk Ape stares at the floor.', 'It was raining, and I wanted somewhere dry. Sorry about the smell too.'],
        lizardman: ['The Lizard Man blinks his red eyes slowly.', 'I came to ask for help with my swamp, and nobody was home. So I waited. On the carpet. Sorry.'],
      },
      sorry: "{S} looks terribly sorry. 'I never meant to make such a mess!'",
      says: {
        hello: 'Here are all the clues you found, agent. Who made the muddy mess? When you know, tap them.',
        helloRead: 'Here are all the clues you found, agent. Listen carefully. Who made the muddy mess?',
        right: 'Case closed! Now, who has a mop?',
        share: 'Everybody grabs a mop, and the clubhouse sparkles again.',
      },
    });
    crime({
      id: 'c1paint', title: 'Who took the paint?', stamp: '🎨',
      tags: retell({
        spot: 'the paint shelf',
        high: ['The paint pots were on the very top shelf, and the ladder is broken. The thief reached them anyway!',
          'the paint was kept on the very top shelf, where only somebody tall, or somebody who flies, could reach it'],
        hands: ['The paint tin lid was pried off and pushed back on. You need hands to do that!',
          'the paint tin has a tight lid, and only somebody with hands could pry it off'],
      }),
      suspects: ['nessie', 'mothman', 'raccoon', 'chupacabra'],
      said: {
        nessie: ['Nessie looks at her tail. It is bright blue.', 'I wanted to be a different color, just for one day. Do you like it?'],
        mothman: ["Mothman's wings are covered in yellow spots.", 'I wanted to paint myself like a lamp. Then I could be my own favourite thing!'],
        raccoon: ['The cheeky raccoon has paint on all four paws.', 'It was for the Lost and Found! Every lost thing deserves a nice coat of paint.'],
        chupacabra: ['The Chupacabra has green paint all down its spikes.', 'I wanted to look less spiky, so the goats would like me. Sorry.'],
      },
      sorry: "{S} looks terribly sorry. 'I only wanted to borrow it!'",
      says: {
        hello: 'Here are all the clues you found, agent. Who took the paint for the new sign? When you know, tap them.',
        helloRead: 'Here are all the clues you found, agent. Listen carefully. Who took the paint?',
        right: 'Case closed! And what a colorful one.',
        share: 'Everybody helps to paint the new sign: The Cryptid Society, friends always welcome.',
      },
    });
  }

  // ==== the map: the woods behind the clubhouse, the swamp, the pines, the stone wall and the farm =========
  function mapArt(routes, kit) {
    const K = kit || {};
    const tree = K.tree || (() => '');
    const pine = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-2.5" y="0" width="5" height="10" fill="#5c3d22"/><path d="M0 -36 L 13 -10 L 6 -10 L 15 4 L -15 4 L -6 -10 L -13 -10 Z" fill="#2b5e3a"/></g>`;
    const forest = [[60, 300, 1.1], [92, 330, 0.9], [170, 318, 1.0], [70, 420, 1.2], [190, 410, 0.85], [200, 360, 0.7]].map(t => tree(...t)).join('');
    const pines = [[40, 246, 0.9], [74, 236, 1.05], [106, 252, 0.85], [32, 300, 0.8], [52, 362, 0.9]].map(t => pine(...t)).join('');
    const reed = (x, y) => `<path d="M${x} ${y} q -3 -16 -1 -28 M${x + 5} ${y} q 2 -14 5 -24" stroke="#5d7a3a" stroke-width="2.5" fill="none" stroke-linecap="round"/><ellipse cx="${x - 1}" cy="${y - 29}" rx="2.6" ry="6" fill="#7a5230"/>`;
    return `${K.paper ? K.paper('') : ''}
      ${K.hill ? K.hill(84, 128, 62, 74, true) + K.hill(152, 128, 44, 50, false) + K.hill(520, 128, 64, 82, true) + K.hill(452, 128, 40, 46, false) : ''}
      <path d="M300 160 m -118 0 c 0 -58 58 -84 118 -84 c 70 0 120 30 120 82 c 0 50 -56 72 -118 70 c -64 -2 -120 -16 -120 -68 Z" fill="#7cc0e8" stroke="#3f88b8" stroke-width="3"/>
      <path d="M240 150 q 14 -6 28 0 M300 190 q 14 -6 28 0 M330 128 q 14 -6 28 0" stroke="#e6f6ff" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M190 206 C 160 250 150 300 112 330 C 86 352 66 400 70 450 C 74 480 86 500 96 508" stroke="#7cc0e8" stroke-width="9" fill="none" stroke-linecap="round"/>
      <path d="M44 520 C 40 488 84 470 128 482 C 172 494 186 530 166 560 C 146 590 86 592 58 574 C 40 562 46 540 44 520 Z" fill="#6f8f5a" stroke="#4a6338" stroke-width="3"/>
      <path d="M70 530 q 12 -5 24 0 M110 556 q 12 -5 24 0 M128 512 q 10 -4 20 0" stroke="#a9c48f" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      ${reed(52, 508)}${reed(160, 506)}${reed(176, 556)}${reed(62, 584)}
      <rect x="92" y="540" width="40" height="8" rx="4" fill="#7a5230" transform="rotate(-12 112 544)"/>
      ${pines}${forest}
      <path d="M206 226 l 14 -5 l 14 4 l 14 -6 l 14 5 l 14 -4" stroke="#9c8a74" stroke-width="7" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M206 226 l 14 -5 l 14 4 l 14 -6 l 14 5 l 14 -4" stroke="#c9b9a2" stroke-width="2" fill="none" stroke-dasharray="3 5"/>
      <g transform="translate(470 312)"><circle r="40" fill="none" stroke="#8b5e34" stroke-width="4"/>${[0, 1, 2, 3, 4, 5].map(i => `<line x1="0" y1="0" x2="${(40 * Math.cos(i * Math.PI / 3)).toFixed(1)}" y2="${(40 * Math.sin(i * Math.PI / 3)).toFixed(1)}" stroke="#8b5e34" stroke-width="2"/>`).join('')}<path d="M-12 48 L 0 0 L 12 48" stroke="#8b5e34" stroke-width="4" fill="none"/></g>
      <path d="M520 420 l 22 -34 l 22 34 z" fill="#e8505b" stroke="#8b3a3a" stroke-width="2"/><path d="M414 424 l 18 -28 l 18 28 z" fill="#f7c948" stroke="#a27b1a" stroke-width="2"/>
      <g transform="translate(512 486)"><rect x="-22" y="-14" width="44" height="30" fill="#c0392b" stroke="#7b241c" stroke-width="2.5"/><path d="M-27 -14 L 0 -34 L 27 -14 Z" fill="#922b21" stroke="#7b241c" stroke-width="2"/><rect x="-7" y="0" width="14" height="16" fill="#f5e6c8"/>
        <path d="M30 6 h 34 M30 14 h 34 M36 0 v 18 M50 0 v 18 M64 0 v 18" stroke="#8b6b3e" stroke-width="2.5"/></g>
      ${K.clubhouse ? K.clubhouse(300, 520) : ''}
      ${K.paths ? K.paths(routes) : ''}
      ${K.compass ? K.compass(552, 592) : ''}
      ${K.title ? K.title("The Society's Map") : ''}`;
  }

  // ==== what opens what =======================================================================
  // Old saves (made before these stories) have won the three friends over without choosing at the trailhead:
  // their clubhouse is ready. A new agent needs the swamp too, and two of the four second stories.
  const OLD_ROAD = ['forest.s1', 'lake.s1', 'fair.s1', '!trailhead'];
  const SECONDS = ['forest.s2', 'lake.s2', 'fair.s2', 'swamp.s2'];
  const TWO_OF = [];
  SECONDS.forEach((a, i) => SECONDS.slice(i + 1).forEach(b => TWO_OF.push([a, b])));
  const NEW_ROAD = ['forest.s1', 'lake.s1', 'fair.s1', 'swamp.s1', { any: TWO_OF }];
  const ALL_HERE = '{Here they all come!|Here comes everybody!|They are all here!}';
  const ROBO_TOO = '{And RoboDad, of course.|And RoboDad has invited himself, of course.|RoboDad rolls in too. Nobody asked him.}';
  const MUFFINS_ALL = '{And look! I baked muffins for everybody! Even RoboDad, who cannot eat them.|And now, muffins for everybody!|Time for muffins, everybody!}';
  const NOW_THINK = '{Now, Agent.|Right then, Agent.|Now then, Agent.} {Look at your clues. Think carefully.|Think about every clue.|Look carefully at your notebook.}';
  const GOODNESS = '{Oh, crumbs!|Goodness gracious!|Oh dear, oh dear!}';
  const MAGNIFY = '{But first|Before you go|First things first}, {out with your magnifying glass.|take out your magnifying glass.|use your magnifying glass.}';
  const TO_MAP = '{Back to the map, Agent. Over.|To the map, Agent. Over.|Onward, Agent. Over.}';

  // ==== the chapter ===========================================================================
  const C1 = {
    id: 'c1', n: 1, title: 'The Woods Behind the Clubhouse', icon: '🌲',
    suspects: ['bigfoot', 'nessie', 'mothman', 'robodad'],
    crimes: OWN,
    party: ['raccoon', 'robodad'],
    home: 'treehouse',
    order: ['forest', 'lake', 'fair', 'swamp'],
    finaleNeeds: { any: [OLD_ROAD, NEW_ROAD] },
    stops: {
      treehouse: { name: 'The Clubhouse', icon: '🏡', place: 'treehouse', when: 'afternoon', x: 300, y: 548 },
      forest: { name: "Bigfoot's Forest", icon: '🌲', place: 'forest', when: 'afternoon', x: 128, y: 366, friend: 'bigfoot', token: 'footprint' },
      lake: { name: 'The Misty Lake', icon: '🌊', place: 'lake', when: 'sunrise', x: 300, y: 160, friend: 'nessie', token: 'shell' },
      fair: { name: 'The Night Fair', icon: '🎡', place: 'fair', when: 'bedtime', x: 472, y: 366, friend: 'mothman', token: 'glowbadge' },
      swamp: { name: 'The Whispering Swamp', icon: '🐸', place: 'swamp', when: 'afternoon', x: 112, y: 524 },
    },
    routes: {
      'treehouse>forest': 'M300 548 C 230 540 150 470 128 366',
      'forest>lake': 'M128 366 C 120 280 200 190 300 160',
      'lake>fair': 'M300 160 C 400 190 470 270 472 366',
      'fair>treehouse': 'M472 366 C 460 460 380 540 300 548',
      'forest>swamp': 'M128 366 C 96 420 92 470 112 524',
      'swamp>treehouse': 'M112 524 C 170 566 240 566 300 548',
      'fair>swamp': 'M472 366 C 520 470 470 604 300 606 C 200 608 130 590 112 524',
    },
    mapArt,
    mapFirst: "{Here is the Society's map, Agent.|This is the Society's own map.|Behold, the Society's map!} {Tap Bigfoot's forest to set off.|The forest is first. Tap it to set off.|Off to the forest first, Agent. Tap it!}",
    mapNext: {
      forest: '{Bigfoot is waiting|Something is stirring|Adventure awaits} in the forest. {Tap it when you are ready.|Off you go, Agent.|Tap the forest to go.|Onward, to the forest!}',
      lake: '{Next stop, the misty lake.|The lake is waiting, Agent.|Now for the misty lake.} {Tap it to go.|Off you go!|Tap the lake when you are ready.|Onward, Agent!}',
      fair: '{The night fair is next.|Now for the night fair.|On to the fair, Agent.} {Tap it to go.|Off you go!|Tap the fair when you are ready.|Lights, please!}',
      swamp: '{The Whispering Swamp is calling.|Next, the Whispering Swamp.|On to the swamp, Agent.} {Mind your boots!|Tap it to go.|Squelch, squelch, off we go!|Tap the swamp when you are ready.}',
      treehouse: '{Everybody is ready at the clubhouse.|The clubhouse is ready for the big reveal.|Back to the clubhouse, Agent.} {Tap it to solve the case!|Time to crack this case!|Tap the clubhouse when you are ready.|The clues are waiting!}',
    },
    says: {
      mapChoose: [
        { if: OLD_ROAD, say: '{The case can be solved at the clubhouse now.|Everybody is ready at the clubhouse.|The clubhouse is ready for the big reveal.} {Or explore {places} first. You choose!|But {places} have new stories, if you like. You choose!|Or visit {places} first. Your call, Agent!}' },
        { say: '{Where to next, Agent?|Which way now?|So many places to explore!} {You can go to {places}.|Choose {places}.|Pick {places}.|Tap {places}.}' },
      ],
    },
    prologue: {
      first: "{Now then|Hello there|Ah, there you are}, Agent {name}. {Welcome to the clubhouse, the Society's very own treehouse.|This is the clubhouse, the Society's very own treehouse.|Welcome, welcome, to the Society's treehouse.}",
      again: [
        { if: 'crime:c1map', say: '{Oh, crumbs!|Goodness gracious!|Great galloping gumboots!} {The treasure map has gone!|Somebody has taken the treasure map!|Our treasure map is missing!}' },
        { if: 'crime:c1bell', say: '{Oh, crumbs!|Goodness gracious!|Great galloping gumboots!} {The bell has no clapper!|Somebody has taken the clapper out of the bell!|The clubhouse bell has gone silent!}' },
        { if: 'crime:c1mud', say: '{Oh, crumbs!|Goodness gracious!|Great galloping gumboots!} {There is mud all over the clubhouse!|Somebody has tracked mud everywhere!|What a muddy mess!}' },
        { if: 'crime:c1paint', say: '{Oh, crumbs!|Goodness gracious!|Great galloping gumboots!} {The paint for the new sign has gone!|Somebody has taken the paint!|Our paint pots are missing!}' },
        { say: '{Oh, crumbs!|Oh, crumbs and crumbs!|Goodness gracious!} {Not again! Somebody has eaten my muffins AGAIN!|The muffins have vanished again!|Not my muffins again!}' },
      ],
      brief: [
        [
          { if: 'crime:c1map', say: `${GOODNESS} The Society's treasure map has gone from its case. {It shows every secret place in the woods!|Every secret path in the woods is on it!|It is the only one we have!}` },
          { if: 'crime:c1bell', say: `${GOODNESS} Somebody has taken the clapper out of the clubhouse bell. {Now it cannot ding or dong!|How will we call the meetings now?|Not one single ding!}` },
          { if: 'crime:c1mud', say: `${GOODNESS} Somebody has tracked mud all over the clubhouse. {The rug, the stairs, even the ceiling!|Muddy prints everywhere!|What a squelchy mess!}` },
          { if: 'crime:c1paint', say: `${GOODNESS} The paint for our new sign has vanished from the shelf. {Every single pot!|Not one drop is left!|The brushes too!}` },
          { say: '{Oh, crumbs!|Oh, crumbs and crumbs!|Goodness gracious!} And I mean actual crumbs! {Somebody has eaten my blueberry muffins.|My blueberry muffins have been eaten.|My blueberry muffins are gone.} A whole plate of them!' },
        ],
        '{Last night, three friends of mine were about|Three friends of mine were out last night|Last night three friends of mine were nearby}: Bigfoot in the forest, Nessie at the lake, and Mothman at the fair.',
        '{Your mission|Here is your mission|Your task, Agent}: find them, make friends, and ask what they saw. {A good detective listens.|A good detective listens carefully.|Listening is a detective superpower.}',
        '{And there is more.|And another thing.|Oh, and one more thing.} The woods are full of other creatures too, some friendly and some rather grumpy. {Be kind, and use your wits.|Kindness and clever thinking will get you everywhere.|Be brave, be kind, and think.}',
        '{And keep an eye out for RoboDad.|Watch out for RoboDad, too.|And beware of RoboDad.} {He thinks he is the greatest explorer in the world. He is not.|He says he is the best detective ever. He is not.|He thinks he has solved it already. He has not.}',
      ],
      look: [
        { if: 'crime:c1map', say: `${MAGNIFY} Look closely at the empty map case.` },
        { if: 'crime:c1bell', say: `${MAGNIFY} Look closely at the silent bell.` },
        { if: 'crime:c1mud', say: `${MAGNIFY} Look closely at the muddy doormat.` },
        { if: 'crime:c1paint', say: `${MAGNIFY} Look closely at the empty paint shelf.` },
        { say: `${MAGNIFY} Look closely at the muffin plate.` },
      ],
      off: '{I shall be right here, on the walkie-talkie.|I shall stay here by the walkie-talkie.|I will be listening on the walkie-talkie.} {Off you go, Agent! Over.|Good luck, Agent! Over.|Away you go! Over and out.}',
    },
    sites: {
      // ---- Bigfoot's forest: the creek (as it always was), then the pines at night ----
      forest: {
        visit: [
          { if: 'devilfriend', say: '{The forest is peaceful now.|All is calm in the forest.|The forest is quiet.} The Jersey Devil waves a wing from the pines. {Friends forever!|What a pal.|Screech, it says. That means hello.}' },
          { if: 'trailhead=paint', say: '{The forest is peaceful now.|All is calm in the forest.|The forest is quiet.} Your fresh green signpost points the way for everybody. {Lovely work.|How splendid.|Smart as paint.}' },
          { say: '{The forest is peaceful now.|All is calm in the forest.|The forest is quiet.} Bigfoot is having a nap. {Shh.|Tiptoe, Agent.|Listen to him snore!}' },
        ],
        stages: [
          {
            id: 's1',
            arrive: '{The forest!|Here is the forest!|Ah, the forest!} {Tall trees, soft moss|Tall pines, soft moss|Whispering trees, springy moss}, and somewhere, a very shy Bigfoot. Over.',
            arriveLater: '{Back in the forest.|Here we are, back in the forest.|The forest again.} {Bigfoot must be close by.|Bigfoot cannot be far away now.|Keep your eyes peeled for Bigfoot.} Over.',
            steps: [
              { id: 'trailhead', choice: {
                ask: '{At the edge of the forest stands an old signpost|An old signpost stands at the start of the trail}, {so faded that nobody can read it.|its paint all peeled away.|so worn that the words have gone.} {What shall we do?|What do you think, Agent?|Your call, Agent.}',
                options: [
                  { id: 'paint', icon: '🎨', label: 'Paint it fresh', say: '{Splendid idea!|What a kind idea!|Good thinking!} {A fresh sign helps every traveller find the way.|Now nobody will get lost here.|Everybody will find their way now.}' },
                  { id: 'hurry', icon: '👣', label: 'Hurry on', say: '{Right you are.|Very well.|Onward, then.} {The sign can wait. Off we go!|Bigfoot will not wait forever!|We have a case to solve!}' },
                ] } },
              { id: 'paint', if: 'trailhead=paint', mini: 'color', subject: 'science', data: { task: 'mix', target: 'green', theme: 'sign' },
                before: '{The sign was green once.|It used to be a lovely green.|Green is the color of the woods.} {Can you mix green paint?|Mix some green paint, Agent!|Which colors make green?}',
                after: '{Look at that!|Marvellous!|There!} {The signpost is as good as new.|What a handsome sign.|The sign is green and bright again.}' },
              { id: 'read', mini: 'read', subject: 'letters', data: { sign: 'forest' },
                before: '{The path splits here, Agent.|Three paths, Agent!|The path goes three ways here.} {Read the signposts to find the way to the creek.|The signposts will show the way to the creek.|Which way to the creek? Read the signs.}',
                after: '{Well read!|Splendid reading!|Bravo!} {The creek is just ahead.|I can hear the creek already.|The creek is this way.}' },
              { id: 'bridge', mini: 'bridge', subject: 'science', data: { walker: 'bigfoot' },
                before: '{Oh dear.|Oh no.|Goodness.} {The bridge over the creek has washed away, and Bigfoot lives on the other side!|The bridge has been washed away, and Bigfoot is on the other side!|No bridge! And Bigfoot lives across the creek!}',
                after: '{Now, where has Bigfoot got to?|Now then, where is Bigfoot?|Across we go!} {Let us cross over and find him.|He must be on this side somewhere.|Let us go and find him.}' },
            ],
            meet: {
              peek: '{Look, behind that tree!|Look over there, behind the big pine!|Shh! Behind that tree!} {Bigfoot is peeking at you.|Two big eyes are peeking out. It is Bigfoot!|Bigfoot is peeping round the trunk.} He is terribly shy. {How will you say hello?|What will you do?|How will you greet him?}',
              favourite: 'bow',
              deeds: {
                wave: ['{You give Bigfoot a friendly wave.|You wave hello to Bigfoot.|You give a great big wave.}', '{Hello, small explorer. You found me.|Oh! Hello. Nobody ever finds me.|Hello, hello. You have sharp eyes.}'],
                bow: ['{You bow politely.|You make a very polite bow.|You bow your best bow.} {Bigfoot bows back, so low that he topples over into the moss!|Bigfoot bows too, and topples right over into the moss!|Bigfoot bows back, wobbles, and falls into the moss with a flump!}', '{Oof! Nobody has ever bowed to me before. I like you.|Oof. What lovely manners. I like you.|Nobody ever bows to me. You are my favourite.}'],
                sing: ['{You sing a little song.|You sing your favourite song.|You sing a cheerful tune.} {Bigfoot hums along. He only knows one song, and it is mostly grunts.|Bigfoot joins in. His song is mostly grunts, but very heartfelt.|Bigfoot hums along with a big, deep grumbly hum.}', '{That was beautiful. I may cry.|Lovely. Sing it again some time.|Oh, I do like a song.}'],
                snack: ['{You share a biscuit.|You offer Bigfoot a biscuit.|You hold out a biscuit.} {Bigfoot nibbles it very politely.|Bigfoot takes it ever so gently.|Bigfoot eats it in one tiny polite nibble.}', '{Delicious. Do you have forty more?|Yum. Is there another? Or forty?|Thank you. That was a very good biscuit.}'],
                dance: ['{You do a dance.|You dance a happy dance.|You hop and twirl.} {Bigfoot joins in, and the ground shakes. The birds fly off in a fluster.|Bigfoot dances too. Thump, thump! Every bird flies off.|Bigfoot stomps along, and the whole forest wobbles.}', '{I am a wonderful dancer. Everybody says so.|Was that not marvellous? I think it was.|I do love a stomp.}'],
                joke: ['{You tell a joke.|You tell Bigfoot your best joke.|You tell a silly joke.} {Bigfoot giggles a big, booming giggle.|Bigfoot laughs so hard he has to sit down.|Bigfoot chuckles, a deep rumbly chuckle.}', '{Why are my photos always blurry? Because I never sit still!|What do you call a shy forest giant? Me!|Why did Bigfoot cross the road? To get to the other side of the forest!}'],
                other: ['{Bigfoot tilts his big hairy head.|Bigfoot scratches his head.|Bigfoot blinks his big eyes.} {He is not sure what that was, but he smiles anyway.|He does not quite understand, but he grins all the same.|He looks puzzled, then smiles a huge smile.}', '{You are a funny one. I like you.|Hmm. Interesting. I like you anyway.|You are very unusual. Good.}'],
              },
              again: '{You two have met before, in one of your photographs!|You know each other already, from a photograph!|Bigfoot remembers you from a photograph!} {Bigfoot remembers you.|He waves straight away.|He gives you a big grin.}',
              tell: '{Bigfoot says he saw something last night, near the clubhouse.|Bigfoot whispers that he noticed something last night.|Bigfoot has something to tell you about last night.}',
              token: '{Bigfoot gives you a plaster cast of his footprint.|Bigfoot hands you a plaster cast of his own footprint.|Bigfoot gives you a keepsake: a cast of his footprint.} {It is enormous.|It is ever so big.|It is as big as a tea tray.}',
              bye: '{Bigfoot will meet you at the clubhouse later.|Bigfoot will come to the clubhouse later.|Bigfoot says he will see you at the clubhouse.} {Back to the map, Agent!|To the map, Agent!|Onward, Agent!}',
            },
          },
          {
            id: 's2',
            needs: ['lake.s1'],
            locked: '{The pines are dark and quiet for now.|Nothing stirs in the pines yet.|The pines can wait.} {Visit the lake first, Agent.|Come back after you have been to the lake.|First, the misty lake.}',
            arriveScene: { place: 'forest', when: 'midnight', friend: 'bigfoot' },
            arrive: [
              { if: 'trailhead=paint', say: '{The pines, deep in the forest, at midnight.|Deep in the pines, at night.|The pines, by moonlight.} Your green signpost shines in the moonlight. {But listen!|Hark!|Shh, listen!} Something is screeching in the treetops! Over.' },
              { say: '{The pines, deep in the forest, at midnight.|Deep in the pines, at night.|The pines, by moonlight.} {Listen!|Hark!|Shh, listen!} {Something is screeching in the treetops!|What is that screeching?|There is a terrible racket up in the trees!} Over.' },
            ],
            arriveLater: '{Back in the pines.|Here we are in the pines again.|The pines once more.} {Keep your torch handy.|It is still very dark.|Stay close, Agent.} Over.',
            steps: [
              { id: 'tracks', mini: 'field', subject: 'science', data: { task: 'tracks', ground: 'soil', theme: 'sign' }, scene: { place: 'forest', when: 'midnight', friend: 'bigfoot' },
                before: '{Bigfoot says lots of animals came this way in the night.|Bigfoot points at the ground.|Look at the ground, Agent.} {Let us read the tracks, like real detectives.|Whose tracks are these?|Tracks tell stories, if you know how to read them.}',
                after: '{Good tracking!|Well spotted!|What a tracker you are!} {Bigfoot is very impressed.|Bigfoot gives you a big thumbs up.|Even Bigfoot could not have done better.}' },
              { id: 'devil', scene: { place: 'forest', when: 'midnight' }, encounter: {
                who: 'jerseydevil',
                intro: '{Screech!|Skreeee!|Eeeek!} {Something with leathery wings swoops between the pines, knocking pinecones down on everybody.|A creature with bat wings and a horse face is zooming through the treetops, dropping pinecones.|Pinecones rain down as something with big wings whooshes past.}',
                says: '{Ha ha! You cannot catch me!|Pinecones away! Whee!|Screech! This is the best game ever!}',
                ways: [
                  { trait: 'fly', label: '{friend} flies up to play tag', say: '{friend} zooms up into the treetops, and {the two of them play tag until they are both quite puffed out.|they play tag round and round the pines.|they chase each other through the branches, giggling.}', then: 'befriend' },
                  { friend: 'nessie', label: 'Ask Nessie to sing a lullaby', say: 'Nessie sings a lullaby {so sweet that even the Jersey Devil yawns and settles on a branch.|so soft that the Jersey Devil stops to listen.|and the Jersey Devil sways along on its branch.}', then: 'befriend' },
                  { item: 'biscuit', label: 'Offer it your {item}', say: '{The Jersey Devil sniffs the biscuit, gobbles it up, and lands at last.|Crunch! The Jersey Devil swoops down for the biscuit.|The Jersey Devil cannot resist a biscuit. Down it comes.}', then: 'befriend' },
                  { mini: 'quiz', subject: 'numbers', data: { kind: 'math', n: 2 }, label: 'Challenge it to a counting game', then: 'outsmart' },
                  { kind: true, label: 'Ask it kindly to play gently', say: '{You ask, ever so kindly, if it could play a game that does not bonk anybody on the head.|You ask it, nicely, to stop throwing pinecones at people.|You smile, and ask if it would like to play a gentler game.}', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The Jersey Devil flaps down, grinning.|The Jersey Devil lands on a stump with a big grin.|Down swoops the Jersey Devil, smiling.} {It never meant to hurt anybody. It was only bored.|It was only bored, and wanted somebody to play with.|It says sorry. It just wanted a friend to play with.}', joins: true, sets: 'devilfriend' },
                  outsmart: { say: '{The Jersey Devil is so impressed by your counting that it stops throwing pinecones and counts them instead.|Your counting amazes the Jersey Devil, so it stops throwing pinecones and counts them instead.|The Jersey Devil loves your counting game and starts counting pinecones too.} {It even gives you an acorn to keep.|It gives you an acorn, as a prize.|It hands you an acorn and flaps away.}', give: 'acorn' },
                },
              } },
            ],
            bye: `{Peace and quiet in the pines at last.|The pines are quiet again.|All is calm in the pines.} ${TO_MAP}`,
          },
        ],
      },
      // ---- the misty lake: Nessie (as it always was), then the old stone wall at sunset ----
      lake: {
        visit: [
          { if: 'doverfriend', say: '{The lake is calm and misty.|The lake shines in the sun.|All is calm at the lake.} Two orange eyes blink a shy hello from the stone wall. {The Dover Demon remembers you.|Your shy friend is still there.|What a kind friend you made.}' },
          { say: '{The lake is calm and misty.|The lake shines in the sun.|All is calm at the lake.} Nessie waves a flipper from the middle. {Splash!|Hello, Nessie!|What a lovely day for a swim.}' },
        ],
        stages: [
          {
            id: 's1',
            needs: ['forest.s1'],
            locked: '{The lake is hidden in mist.|The mist is too thick to see the lake.|The lake can wait a little.} {Go to the forest first, Agent.|Bigfoot first, Agent!|The forest comes first.}',
            arrive: '{The lake.|Here is the lake.|The misty lake.} {Still water, misty hills|Still water and misty hills|Calm water, soft mist}, and a very famous friend of mine somewhere underneath. Over.',
            arriveLater: '{Back at the lake.|The lake again.|Here we are, back by the water.} {Nessie must be close.|Keep looking for Nessie.|Watch the water, Agent.} Over.',
            steps: [
              { id: 'count', mini: 'count', subject: 'numbers', data: { things: 'bubbles' },
                before: '{Nessie is hiding somewhere under the water.|Somewhere under the water, Nessie is hiding.|Nessie is under the water, playing hide and seek.} {Her bubbles will give her away!|Count her bubbles to find her!|Her bubbles will show us where she is!}',
                after: '{There she is!|Found her!|Aha!} {Well, there her bubbles are.|Or at least, there are her bubbles.|Those bubbles are definitely hers.}' },
              { id: 'rescue', mini: 'rescue', subject: 'world', data: { problem: 'hat' },
                before: '{But listen!|But wait!|Oh, listen!} {Somebody is in a terrible flap out on the water.|Somebody out on the water needs help.|There is a terrible fuss out on the lake.}',
                after: '{Here she comes, to say thank you!|Here comes Nessie to say thank you!|And here she comes, all smiles!}' },
            ],
            meet: {
              peek: '{Nessie rises out of the water|Up comes Nessie out of the lake|Out of the water rises Nessie}, wearing her hat at a jaunty angle. {How will you greet her?|How will you say hello?|What will you do?}',
              favourite: 'sing',
              deeds: {
                wave: ['{You wave hello.|You give Nessie a wave.|You wave at Nessie.} {Nessie waves back with her flipper, and splashes you a little.|Nessie waves a flipper, and splash! You are a bit wet now.|Nessie waves back and sends a little wave your way.}', '{Oops! Sorry about the splash, darling.|Oh! Did I splash you? Sorry, darling.|Hello, darling! Oops, a little splash.}'],
                bow: ['{You bow politely.|You make your politest bow.|You bow low.} {Nessie dips her long neck in a graceful bow.|Nessie bows her long neck gracefully.|Nessie curtseys with her flippers.}', '{Charmed, I am sure.|How very charming.|What manners! Charmed.}'],
                sing: ['{You sing a song.|You sing your best song.|You sing a cheerful tune.} {Nessie sings along in a voice like a foghorn, and every duck on the lake joins in!|Nessie joins in like a foghorn, and all the ducks quack along!|Nessie sings too, and the ducks join the chorus!}', '{Oh, I do love a sing-song!|What a lovely sing-song!|More! More! I love singing!}'],
                snack: ['{You share a biscuit.|You offer Nessie a biscuit.|You hold out a biscuit.} {Nessie gobbles it in one gulp.|Gulp! Gone in one bite.|Nessie swallows it whole.}', '{Lovely. Do you have any fish-flavoured ones?|Delicious, darling. Any with fish in?|Yum! Next time, a fishy one?}'],
                dance: ['{You do a dance.|You dance a jolly dance.|You twirl and skip.} {Nessie spins round and round in the water until she is quite dizzy.|Nessie twirls in the water until the lake spins.|Nessie dances in circles, splash, splash, splash.}', '{Whee! The whole lake is spinning!|Oh my, I am dizzy! What fun!|Again, again! Whee!}'],
                joke: ['{You tell a joke.|You tell Nessie your funniest joke.|You tell a silly joke.} {Nessie laughs so hard she makes waves. Actual waves.|Nessie giggles, and the whole lake wobbles.|Nessie laughs a foghorn laugh.}', '{Stop, stop! My neck hurts from laughing!|Oh, you are a scream, darling!|Ha! I must tell the ducks that one.}'],
                other: ['{Nessie blinks her big eyes.|Nessie tilts her long neck.|Nessie looks puzzled.} {She does not quite understand, but she smiles anyway.|She is not sure what that was, but she smiles.|She smiles kindly all the same.}', '{How very interesting, darling.|Fascinating, darling.|Well, I never. How lovely.}'],
              },
              again: '{You two have met before, in one of your photographs!|Nessie knows you already, from a photograph!|You and Nessie have met before, in a photograph!} {Nessie remembers you.|She waves a flipper hello.|She gives you a big smile.}',
              tell: '{Nessie says she saw something last night, from the middle of the lake.|Nessie whispers that she saw something last night.|Nessie has something to tell you about last night.}',
              token: '{Nessie gives you a shell from the bottom of the lake.|Nessie dives down and brings you a shell.|Nessie gives you a pretty shell from the lake bed.} {Keep it safe!|It is a beauty.|It still smells of the lake.}',
              bye: '{Nessie will swim along to the clubhouse later.|Nessie will come to the clubhouse later.|Nessie says she will see you at the clubhouse.} {Back to the map, Agent!|To the map, Agent!|Onward, Agent!}',
            },
          },
          {
            id: 's2',
            needs: ['swamp.s1'],
            locked: '{The path along the old stone wall is overgrown.|The old stone wall is all quiet.|Nothing stirs by the stone wall yet.} {Visit the swamp first, Agent.|The Whispering Swamp comes first.|Come back after the swamp.}',
            arriveScene: { place: 'lake', when: 'sunset' },
            arrive: '{The old stone wall by the lake path, at sunset.|Here is the old stone wall, as the sun goes down.|The stone wall by the lake, in the evening light.} {Shh.|Quietly now.|Tiptoe, Agent.} {Something shy lives here, they say.|They say a shy creature lives here.|Something small watches from this wall at night.} Over.',
            arriveLater: '{Back at the old stone wall.|The stone wall again.|Here we are by the wall.} {Quietly now.|Shh.|Gently does it.} Over.',
            steps: [
              { id: 'rocks', mini: 'field', subject: 'science', data: { task: 'rock', theme: 'sign' }, scene: { place: 'lake', when: 'sunset' },
                before: '{This old wall is built from different kinds of rock.|Look at the stones in this wall.|Every stone in this wall has a story.} {Can you sort them, like a real geologist?|Let us sort them, like real geologists.|Which kind of rock is which?}',
                after: '{Spot on!|Splendid!|Brilliant!} {A wall full of stories.|Rocks are made in fire, in water, and by squeezing.|You are a real rock detective.}' },
              { id: 'dover', scene: { place: 'lake', when: 'sunset' }, encounter: {
                who: 'dover',
                intro: '{Two big orange eyes peep over the wall.|Something peeps over the top of the wall.|A little head pops up over the stones.} {A little creature with a great big head is trembling like a leaf.|It has a huge round head, long thin fingers, and it is shaking all over.|It is small and pale, with a great big head, and it looks very frightened.}',
                says: '{Oh! Please do not shout.|Is that a torch? Please do not shine it at me.|Oh dear, oh dear. Visitors.}',
                ways: [
                  { trait: 'dark', label: '{friend} sees in the dark, so the torch goes off', say: '{friend} can see in the dark, so you switch off your torch. {The little creature stops trembling.|The little creature sighs with relief.|The little creature creeps a bit closer.}', then: 'befriend' },
                  { trait: 'sing', label: '{friend} sings very softly', say: '{friend} sings the softest song, and {the little creature peeps out a bit further.|the little creature stops shaking.|the little creature hums along, very quietly.}', then: 'befriend' },
                  { item: 'glowbadge', label: 'Show it your {item}', say: 'Your badge glows a soft, gentle green, not too bright at all. {The little creature loves it.|The little creature stares at it, amazed.|The little creature smiles for the first time.}', then: 'befriend' },
                  { kind: true, mini: 'calm', subject: 'world', data: { tool: 'balloon', who: 'dover', mood: 'scared' }, label: 'Breathe slowly together', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The Dover Demon tiptoes along the wall and shakes your hand with its long, thin fingers.|The little creature climbs down and gives you a shy little wave.|The Dover Demon smiles a tiny, shy smile.} {It whispers that it watches over the woods every night.|It says it keeps watch over the woods at night, all on its own.|It is shy, but it is very kind.}', joins: true, sets: 'doverfriend' },
                },
              } },
              { id: 'invite', choice: {
                ask: '{The Dover Demon has never been to a party.|The Dover Demon looks a little lonely.|The Dover Demon has never been to the clubhouse.} {Shall we invite it to the clubhouse for the big reveal?|Should we ask it to come to the clubhouse?|What do you think, Agent?}',
                options: [
                  { id: 'yes', icon: '💌', label: 'Invite it', say: '{The Dover Demon goes pink with happiness.|Its orange eyes sparkle.|It does a tiny happy dance.} {It will come, if the lights are not too bright.|It promises to come, very quietly.|It says yes, in a very small voice.}' },
                  { id: 'no', icon: '🤫', label: 'Let it rest', say: '{The Dover Demon nods.|The little creature nods gratefully.|It looks relieved.} {Big parties are a lot for a shy creature.|It likes the quiet best.|It will wave from the wall instead.}' },
                ] } },
            ],
            bye: `{The sun has set over the old stone wall.|The first stars come out over the wall.|Night falls softly by the lake.} ${TO_MAP}`,
          },
        ],
      },
      // ---- the night fair: Mothman (as it always was), then the little farm behind it ----
      fair: {
        visit: [
          { if: 'chupafriend', say: '{The fair is twinkling.|The big wheel turns and twinkles.|The fair lights shine.} {Behind it, the Chupacabra is giving the goats a gentle pat.|The goats and the Chupacabra are best friends now.|Out at the farm, the goats are playing with the Chupacabra.}' },
          { say: '{The fair is twinkling.|The big wheel turns and twinkles.|The fair lights shine.} {Mothman is dancing round the lights.|Mothman flutters round the big wheel.|Up on the big wheel, Mothman waves.}' },
        ],
        stages: [
          {
            id: 's1',
            needs: ['lake.s1'],
            locked: '{The fair is closed for now.|The fair lights are still off.|The fair is not open yet.} {Visit the lake first, Agent.|Nessie first, Agent!|The lake comes first.}',
            arrive: '{The fair, at night.|Here is the night fair.|The fair, after dark.} {But all the lights are off, and the big wheel is dark.|But the lights are out, and the big wheel is still.|But not one light is shining.} {How gloomy.|What a shame.|Oh dear.} Over.',
            arriveLater: '{Back at the fair.|The fair again.|Here we are at the fair.} {Still a little gloomy.|Let us get those lights on.|Mothman must be near.} Over.',
            steps: [
              { id: 'science', mini: 'science', subject: 'science', data: { topic: 'light' },
                before: '{Mothman loves lights more than anything.|Mothman adores lights.|There is nothing Mothman loves more than a light.} {Let us learn a little about light first.|First, a little science of light.|A bit of light science first, Agent.}',
                after: '{Bright work, Agent!|Brilliant!|What a bright spark you are!}' },
              { id: 'circuit', mini: 'circuit', subject: 'science', data: { lights: 'fair' },
                before: "{Now for the real thing.|Now let us light it up.|Now, the lights themselves.} {The fair's electrician has gone home for tea!|The electrician has gone home for tea!|The fair's electrician is fast asleep!}",
                after: '{Something is fluttering towards the lights.|Look, something is flying towards the lights!|The lights are on, and something is coming!} {Look up!|Up there!|Up, up, up!}' },
            ],
            meet: {
              peek: '{Something flutters down from the big wheel.|Down from the big wheel flutters a shape.|Something lands softly by the lights.} {Two glowing red eyes. It is Mothman!|Big wings, glowing red eyes. Mothman!|It is Mothman, with his glowing red eyes!} {How will you say hello?|How will you greet him?|What will you do?}',
              favourite: 'dance',
              deeds: {
                wave: ['{You wave hello.|You give Mothman a wave.|You wave at Mothman.} {Mothman waves both wings at once and nearly takes off by accident.|Mothman waves back with both wings and lifts off the ground.|Mothman waves, and floats up into the air.}', '{Hello! Sorry. Wings.|Oops. Hello! These wings have a mind of their own.|Hello there! Whoops.}'],
                bow: ['{You bow politely.|You make your politest bow.|You bow low.} {Mothman bows too, and his feelers wobble about.|Mothman bows, feelers bobbing.|Mothman bows back with a flutter.}', '{What lovely manners you have.|How very polite.|A bow! How splendid.}'],
                sing: ['{You sing a song.|You sing a gentle song.|You sing a cheerful tune.} {Mothman hums a soft, buzzy tune, like a very polite fridge.|Mothman hums along, buzzy and soft.|Mothman joins in with a soft hum.}', '{Hmm hmm hmm. I know all the words. They are all hmm.|Hum, hum. Lovely song.|Hmm, hmm. I do love a song.}'],
                snack: ['{You share a biscuit.|You offer Mothman a biscuit.|You hold out a biscuit.} {Mothman nibbles the edge, then nibbles your sleeve, then says sorry.|Mothman nibbles the biscuit, and then your sleeve.|Mothman eats the biscuit, and has a little nibble of your sleeve too.}', '{Sorry. Sleeves are tasty.|Oops. Your sleeve was very tasty.|Sorry about your sleeve.}'],
                dance: ['{You do a dance.|You dance under the lights.|You twirl round and round.} {Mothman dances in the twinkling lights, round and round the big wheel. What a show!|Mothman dances round the big wheel in the lights. Wonderful!|Mothman twirls in the lights like a firework.}', '{Dancing in the lights is my favourite thing in the whole world!|Lights and dancing! My two favourite things!|Again! Again! I love dancing in the lights!}'],
                joke: ['{You tell a joke.|You tell Mothman a funny joke.|You tell a silly joke.} {Mothman chuckles.|Mothman giggles a fluttery giggle.|Mothman laughs and his feelers shake.}', '{What did the moth say to the lamp? You light up my life!|Why do moths love parties? The lights!|What is a moth favourite dance? The light fantastic!}'],
                other: ["{Mothman's red eyes blink slowly.|Mothman tilts his head.|Mothman flutters, puzzled.} {He is not sure what that was, but he smiles anyway.|He does not understand, but he smiles all the same.|He smiles kindly anyway.}", '{How mysterious. I like mysterious.|Hmm. Mysterious. Lovely.|What a curious thing to do. I like it.}'],
              },
              again: '{You two have met before, in one of your photographs!|Mothman knows you, from a photograph!|You and Mothman have met before, in a photograph!} {Mothman remembers you.|He waves a wing hello.|His red eyes twinkle.}',
              tell: '{Mothman says he saw something last night, from up on the big wheel.|Mothman whispers that he saw something from the big wheel last night.|Mothman has something to tell you about last night.}',
              token: '{Mothman gives you a badge that glows in the dark.|Mothman pins a glowing badge on you.|Mothman gives you a little badge that glows.} {Very handy at night.|It shines a soft green.|It is not too bright, just right.}',
              bye: '{Mothman will flutter over to the clubhouse later.|Mothman will fly to the clubhouse later.|Mothman says he will see you at the clubhouse.} {Back to the map, Agent!|To the map, Agent!|Onward, Agent!}',
            },
          },
          {
            id: 's2',
            needs: ['fair.s1'],
            locked: '{The little farm behind the fair is asleep.|The farm gate is shut.|The farm is quiet for now.} {Visit the fair first, Agent.|Mothman first, Agent!|The fair comes first.}',
            arriveScene: { place: 'farm', when: 'sunset' },
            arrive: '{The little farm behind the fairground.|Here is the little farm behind the fair.|The farm, as the sun goes down.} {The goats are all huddled in a corner.|Uh oh. The goats look frightened.|The goats are hiding behind the hay.} {Something has been sneaking round their pen.|Something keeps creeping round the goat pen at night.|The farmer says something sneaks about here.} Over.',
            arriveLater: '{Back at the farm.|The farm again.|Here we are at the goat pen.} {The goats are still nervous.|Gently now, for the goats.|Let us help the goats.} Over.',
            steps: [
              { id: 'eats', mini: 'field', subject: 'science', data: { task: 'eats', theme: 'sign' }, scene: { place: 'farm', when: 'sunset' },
                before: '{First things first.|Before anything else, a job.|To begin with, a little job.} {The farmer needs help sorting the animal food.|The farmer needs a hand with the animal feed.|We must help sort out the feeding.} {Who eats plants, who eats meat, and who eats both?|Which animals eat plants, which eat meat, and which eat both?|Plants, meat, or both?}',
                after: '{Perfect!|Spot on!|Excellent!} {Goats eat plants: hay, grass and leaves.|Goats are plant-eaters, so they get the hay.|The goats get the hay and the leaves.}' },
              { id: 'chupa', scene: { place: 'farm', when: 'sunset' }, encounter: {
                who: 'chupacabra',
                intro: '{Psst! Look!|Shh! Over there!|Look by the fence!} {A spiky little creature is creeping round the goat pen, hopping on its back legs like a kangaroo.|Something spiky is sneaking round the goat pen, hop, hop, hop.|A small creature with spikes down its back is tiptoeing round the goats.}',
                says: '{I only want to stroke them!|Goats are so fluffy! I want a goat!|Shh! Do not tell the farmer!}',
                ways: [
                  { trait: 'strong', label: '{friend} stands guard at the gate', say: '{friend} stands at the gate, big and firm, and {the spiky creature hops off into the dusk.|the spiky creature scurries away.|the spiky creature backs off, hop, hop, hop.}', then: 'shoo' },
                  { trait: 'dark', label: '{friend} lights up the pen', say: '{friend} lights up the whole pen. {The spiky creature squeaks and scurries off.|The spiky creature blinks and hops away.|Squeak! Off goes the spiky creature.}', then: 'shoo' },
                  { item: 'apple', label: 'Offer it your {item}', say: '{The creature munches the apple happily. Crunch, crunch, crunch.|The spiky creature grabs the apple and crunches it up.|Crunch! The spiky creature loves apples.}', then: 'befriend' },
                  { mini: 'quiz', subject: 'numbers', data: { kind: 'math', n: 2 }, label: 'Count the goats together', then: 'outsmart' },
                  { kind: true, mini: 'calm', subject: 'world', data: { task: 'feelings', who: 'chupacabra' }, label: 'Ask how it feels', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{It turns out|It seems|Guess what?} the Chupacabra was only lonely. {The farmer says it may visit the goats in the daytime, if it is gentle.|The goats peep out, and one of them licks its nose.|Now it can visit the goats, as long as it is gentle.}', joins: true, sets: 'chupafriend' },
                  shoo: { say: '{The goats are safe for tonight.|The goats are safe and sound.|Phew, the goats are fine.} {But the spiky creature looks back, and it does not look happy.|But the spiky creature gives you a sulky look as it goes.|But you hear a sad little sniff from the darkness.}' },
                  outsmart: { say: '{Every goat is counted and safe.|All the goats are counted, every one.|Not one goat is missing.} {The creature is so surprised that it sits down and counts along.|The creature is amazed, and asks you to teach it to count.|The creature claps its little paws.}', give: 'clover' },
                },
              } },
              { id: 'goats', if: 'chupa=befriend', say: '{The goats bleat a thank you,|The goats come out to say thank you,|The goats skip about happily,} {and the farmer gives you a shiny red apple.|and the farmer hands you an apple.|and the farmer says you may keep an apple.}', give: 'apple' },
            ],
            bye: `{The farm is calm again.|All is quiet at the farm.|The goats settle down for the night.} ${TO_MAP}`,
          },
        ],
      },
      // ---- the Whispering Swamp: the Lizard Man and the litter, then the picnic spot and the Skunk Ape ----
      swamp: {
        visit: [
          { if: 'lizardfriend', say: '{The swamp is clean and quiet.|The swamp sparkles.|The swamp is a happy place now.} {The Lizard Man waves from the reeds.|The Lizard Man gives you a thumbs up from the water.|The Lizard Man is sweeping his swamp. Very tidy.}' },
          { say: '{The swamp bubbles and burps.|The swamp is quiet, apart from the frogs.|Ribbit, ribbit, says the swamp.} {Mind your boots!|Squelch.|What a place.}' },
        ],
        stages: [
          {
            id: 's1',
            needs: ['forest.s1'],
            locked: '{The swamp path is too muddy for now.|The swamp is hidden in fog.|The swamp can wait.} {Visit the forest first, Agent.|Bigfoot first, Agent!|The forest comes first.}',
            arrive: '{The Whispering Swamp.|Here is the Whispering Swamp.|The swamp, where the reeds whisper.} {Squelch, squelch.|Mind your boots, Agent.|Listen to the reeds whisper.} {Oh dear. Somebody has left litter everywhere.|Goodness. There is litter all over the place.|Oh no. Bottles and wrappers everywhere.} Over.',
            arriveLater: '{Back at the swamp.|The swamp again.|Here we are, squelching about.} {Mind the mud.|Careful, Agent.|Watch your step.} Over.',
            steps: [
              { id: 'litter', choice: {
                ask: '{Bottles, wrappers and an old boot, all over the swamp!|There is rubbish all over the swamp.|Litter is floating in the water and stuck in the reeds.} {What shall we do?|What do you think, Agent?|Your call, Agent.}',
                options: [
                  { id: 'clean', icon: '🧹', label: 'Pick it all up', say: '{Good for you, Agent!|Well done!|What a kind thing to do!} {Every bit of litter goes into the bin bag.|Into the bin bag it all goes.|Soon the swamp is spick and span.}' },
                  { id: 'later', icon: '👣', label: 'Leave it for later', say: '{Hmm.|Very well.|Right you are.} {We shall come back to it.|Maybe later, then.|Onward.}' },
                ] } },
              { id: 'thanks', if: 'litter=clean', encounter: {
                who: 'lizardman',
                intro: '{A tall green figure rises out of the reeds, red eyes blinking.|Something tall and green climbs out of the water.|Up from the reeds rises a scaly green giant.} {It is the Lizard Man, and he is smiling!|It is the Lizard Man, and he looks delighted!|It is the Lizard Man, grinning from ear to ear!}',
                says: '{You cleaned my swamp! Nobody ever does that!|Thank you, thank you! My swamp is clean!|Who cleaned my swamp? You did? Thank you!}',
                ways: [
                  { kind: true, label: 'Shake his hand', say: 'You shake his big, scaly, three-fingered hand. {It is cool and damp, like a frog.|It is as cool as a pond.|He shakes it very gently.}', then: 'befriend' },
                  { kind: true, icon: '🙌', label: 'Give him a high five', say: '{Slap! A three-fingered high five.|High five! With three green fingers.|Slap! What a high five.} {The Lizard Man laughs out loud.|The Lizard Man chuckles.|The Lizard Man grins.}', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The Lizard Man says he will always help a friend of the swamp.|The Lizard Man is your friend for life.|The Lizard Man says the swamp is yours to visit any time.}', joins: true, sets: 'lizardfriend' },
                },
              } },
              { id: 'lizard', if: '!litter=clean', encounter: {
                who: 'lizardman',
                intro: '{A tall green figure rises out of the reeds, red eyes blinking.|Something tall and green climbs out of the water.|Up from the reeds rises a scaly green giant.} {It is the Lizard Man, and he does NOT look happy.|It is the Lizard Man, and he is very grumpy indeed.|It is the Lizard Man, scowling at the litter.}',
                says: '{Who keeps dropping litter in my swamp?|My poor swamp is full of rubbish!|Hmph! Rubbish, rubbish, everywhere!}',
                ways: [
                  { trait: 'swim', label: '{friend} fishes the bottles out', say: '{friend} dives in and {fishes every bottle out of the water.|brings up every last bottle.|scoops all the litter out of the water.}', then: 'befriend' },
                  { trait: 'strong', label: '{friend} lifts the heavy junk out', say: '{friend} hauls {the old boot and the heavy junk out of the mud.|every heavy bit of junk out of the swamp.|the old tyre and the boot out of the mud.}', then: 'befriend' },
                  { mini: 'field', subject: 'science', data: { task: 'chain', place: 'swamp', theme: 'sign' }, label: 'Show him you know who lives here', then: 'outsmart' },
                  { kind: true, label: 'Say sorry and help clean up', say: '{You say sorry for the mess, even though it was not yours, and you help to clean it all up.|You say you are sorry about the mess, and help to tidy it all away.|You tell him you will help, and you pick up every bit of litter.}', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The Lizard Man stops scowling.|The Lizard Man smiles at last.|The Lizard Man looks around his clean swamp and smiles.} {He says thank you, and that he will help a friend of the swamp any time.|He says you are welcome in his swamp any time.|He shakes your hand with his three green fingers.}', joins: true, sets: 'lizardfriend' },
                  outsmart: { say: '{The Lizard Man is amazed.|The Lizard Man raises an eyebrow, impressed.|The Lizard Man nods slowly.} {Somebody who understands his swamp! He promises to tidy up himself.|You know his swamp as well as he does! He grumbles a little less.|He says a clever agent like you must come back and help him tidy one day.}' },
                },
              } },
              { id: 'chain', mini: 'field', subject: 'science', data: { task: 'chain', place: 'swamp', theme: 'sign' },
                before: '{The swamp is full of life.|So many creatures live in this swamp.|Listen to all the life in the swamp.} {Let us see who eats whom, from the sun all the way up.|Can you build the food chain of the swamp?|Who eats whom here? Let us find out.}',
                after: '{That is it!|Exactly right!|Splendid!} {Every creature needs the one before it. That is why a clean swamp matters.|Each one needs the one before. Keep the swamp clean, and they all do well.|Everything in the swamp is linked together.}' },
            ],
            bye: `{The swamp feels a happier place now.|The reeds whisper a thank you.|The frogs croak goodbye.} ${TO_MAP}`,
          },
          {
            id: 's2',
            needs: ['swamp.s1', 'lake.s1'],
            locked: '{The picnic spot is too far for now.|The far side of the swamp is foggy.|The picnic spot can wait.} {Visit the lake first, Agent.|Nessie first, Agent!|The lake comes first.}',
            arriveScene: { place: 'swamp', when: 'lunch' },
            arrive: '{The picnic spot at the edge of the swamp.|Here is the picnic spot.|The grassy picnic spot by the swamp.} {Pooh!|Phew!|Goodness!} {What is that smell?|Something smells terrible.|That smell is enough to curl your toes.} Over.',
            arriveLater: '{Back at the picnic spot.|The picnic spot again.|Here we are, at the picnic spot.} {The smell is still here.|Hold your nose.|Pooh, still smelly.} Over.',
            steps: [
              { id: 'sulk', if: 'chupa=shoo', scene: { place: 'swamp', when: 'lunch' }, encounter: {
                who: 'chupacabra',
                intro: '{The spiky little creature from the farm is here, sulking on a log.|Look! The spiky creature from the farm is sitting on a log, sulking.|The Chupacabra is here, and it is in a very bad mood.}',
                says: '{You chased me away. Hmph.|I only wanted to stroke the goats. Hmph.|Go away. I am sulking.}',
                ways: [
                  { item: 'apple', label: 'Offer it your {item}', say: '{The Chupacabra takes the apple, and crunches it slowly.|The Chupacabra sniffs the apple, then takes a big bite.|Crunch. The Chupacabra cheers up a little.}', then: 'befriend' },
                  { mini: 'quiz', subject: 'numbers', data: { kind: 'math', n: 2 }, label: 'Ask it to a counting game', then: 'outsmart' },
                  { kind: true, mini: 'calm', subject: 'world', data: { task: 'feelings', who: 'chupacabra' }, label: 'Say sorry, and ask how it feels', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The Chupacabra sniffs, and then it smiles.|The Chupacabra stops sulking.|The Chupacabra wipes its nose and smiles.} {It was lonely. Now it has a friend, and the farmer says it may visit the goats.|Friends again! The farmer says it may visit the goats, if it is gentle.|Everybody deserves a second chance.}', joins: true, sets: 'chupafriend' },
                  outsmart: { say: '{The Chupacabra forgets all about sulking.|The Chupacabra loves the game so much it forgets to sulk.|Sums cheer the Chupacabra right up.} {It hops off home, counting.|It hops away, counting its spikes.|It waves goodbye, much happier.}' },
                },
              } },
              { id: 'picnic', scene: { place: 'swamp', when: 'lunch' }, encounter: {
                who: 'skunkape',
                intro: '{A big hairy shape is rummaging through a picnic basket, grumbling to himself.|Somebody big, hairy and very smelly is digging through a picnic basket.|The Skunk Ape is sitting in the middle of a picnic, grumbling.}',
                says: '{Mine! All mine!|I am so hungry. Hrmph.|Go away. I am busy being hungry.}',
                ways: [
                  { trait: 'strong', label: '{friend} takes the basket back, gently', say: '{friend} lifts the basket out of reach, {ever so gently.|quite carefully.|without spilling a crumb.}', then: 'shoo' },
                  { friend: 'bigfoot', label: 'Ask Bigfoot to talk to him', say: 'Bigfoot and the Skunk Ape are a bit like cousins. {Bigfoot has a quiet word in his ear.|Bigfoot gives him a big, friendly hug.|Bigfoot whispers something, and the Skunk Ape nods.}', then: 'befriend' },
                  { item: 'apple', label: 'Share your {item}', say: '{The Skunk Ape takes the apple and munches it in three big bites.|Chomp, chomp, chomp. The apple is gone.|The Skunk Ape sniffs the apple, then gobbles it up.}', then: 'befriend' },
                  { mini: 'field', subject: 'science', data: { task: 'eats', theme: 'sign' }, label: 'Show him what the woods have to eat', then: 'outsmart' },
                  { kind: true, mini: 'calm', subject: 'world', data: { tool: 'lemons', who: 'skunkape', mood: 'grumpy' }, label: 'Squeeze the lemons together', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: [
                    { if: 'crime:muffins', say: '{The Skunk Ape smiles a big, smelly smile.|The Skunk Ape is much happier with something in his tummy.|The Skunk Ape stops grumbling.} {He says he was hungry, but he never went near the muffins. Not one crumb.|He says he never touched the muffins. He likes cheese best.|He did not take the muffins, he says. He has been here all day.}' },
                    { say: '{The Skunk Ape smiles a big, smelly smile.|The Skunk Ape is much happier with something in his tummy.|The Skunk Ape stops grumbling.} {He says thank you, in a gruff sort of way.|He even shares a sandwich. It is a bit squashed.|He says he was only grumpy because he was hungry.}' },
                  ], joins: true, sets: 'skunkfriend' },
                  shoo: { say: '{The Skunk Ape stomps off into the swamp, grumbling.|Off stomps the Skunk Ape.|The Skunk Ape grumbles away into the reeds.} {Pooh, what a smell he leaves behind!|The smell stays a while.|Somebody open a window!}' },
                  outsmart: { say: '{The Skunk Ape is amazed how much food the woods have.|The Skunk Ape scratches his head and nods.|The Skunk Ape grunts, impressed.} {He wanders off to find some berries.|He goes off to look for nuts and berries.|He stomps away, hunting for mushrooms.}' },
                },
              } },
              { id: 'geode', mini: 'field', subject: 'science', data: { task: 'geode', theme: 'sign' }, scene: { place: 'swamp', when: 'lunch' },
                before: '{Under the picnic blanket, you find a round, lumpy rock.|Look, a funny round rock by the basket!|What is this lumpy round stone?} {It might be a geode. Crack it open!|Crack it open and see what is inside!|Let us see what is inside.}',
                after: '{Ooh!|Wow!|Look at that!} {Sparkling quartz points, hidden inside all along.|It is full of sparkling quartz.|A whole sparkly cave inside a stone!}' },
            ],
            bye: `{The picnic spot is peaceful now.|A breeze blows the smell away at last.|The frogs come back to the picnic spot.} ${TO_MAP}`,
          },
        ],
      },
    },
    // a wise old tortoise sits on two of the roads with a riddle (the first time each is walked)
    riddles: { legs: ['lake', 'treehouse'], who: '{A wise old tortoise is sitting in the middle of the path.|A tortoise blocks the path, very slowly.|An old tortoise is having a rest right in the way.} {He has a riddle for you!|He says he will move, after a riddle.|He loves riddles!}', gift: 'biscuit' },
    // RoboDad turns up on the way to the fair, boasts, and lets his clue slip
    robodad: {
      leg: 'fair',
      lines: [
        '{Beep boop! It is I, RoboDad, the greatest explorer of all time!|Beep beep! Behold, RoboDad, explorer extraordinary!|Boop! RoboDad is here! The greatest detective in the world!}',
        '{I have already solved the case.|Case solved, by me.|I solved it already.} {The thief was a sandwich. Case closed. Beep.|It was a very hungry cloud. Case closed. Beep.|It was a ghost with a spanner. Case closed. Beep.}',
      ],
      prof: '{That is not what happened, RoboDad.|Nonsense, RoboDad.|RoboDad, really.} {Think again.|Somebody real did it.|That is not how detecting works.}',
      slip: '{Fine. Then I shall tell you what my sensors saw.|Very well. My sensors did notice something.|Oh, all right. My camera saw something.} {But only because I am generous.|Only because I am so very kind.|You are welcome. Beep.}',
      bye: '{Farewell! I must go and be magnificent somewhere else. Beep!|Goodbye! Magnificence awaits elsewhere. Beep!|Farewell, small detective! Beep boop!}',
    },
    finale: {
      arrive: [
        { if: OLD_ROAD, say: '{Splendid work, Agent {name}!|Well done, Agent {name}!|Bravo, Agent {name}!} {Three new friends, and a notebook full of clues.|Three friends won over, and a notebook bursting with clues.|Three friends, and the clues to crack the case.}' },
        { say: '{Splendid work, Agent {name}!|Well done, Agent {name}!|Bravo, Agent {name}!} {New friends all over the woods, and a notebook full of clues.|A notebook full of clues, and friends in every corner of the woods.|Friends at the forest, the lake, the fair and the swamp. And a notebook full of clues!}' },
      ],
      whistle: '{Now we need everybody here.|Let us call everybody together.|Time to gather the whole Society.} {Play the secret whistle of the Society to call them!|Play the secret whistle to call them all!|The secret whistle will bring them!}',
      whistleDone: [
        { if: ['devilfriend', 'doverfriend', 'invite=yes'], say: `${ALL_HERE} {The Jersey Devil swoops in, and the Dover Demon peeks shyly round the door.|The Jersey Devil zooms in, and two orange eyes peep in at the window.|Even the Jersey Devil, and the shy little Dover Demon!} ${ROBO_TOO}` },
        { if: 'devilfriend', say: `${ALL_HERE} {The Jersey Devil swoops in through the window. Screech!|With a screech, the Jersey Devil zooms in too.|The Jersey Devil lands on the roof with a thump.} ${ROBO_TOO}` },
        { if: ['doverfriend', 'invite=yes'], say: `${ALL_HERE} {The Dover Demon peeks shyly round the door.|Two orange eyes peep in at the window. The Dover Demon came!|The shy Dover Demon tiptoes in, very quietly.} ${ROBO_TOO}` },
        { if: 'lizardfriend', say: `${ALL_HERE} {The Lizard Man squelches in, wiping his feet very carefully.|The Lizard Man comes too, with clean feet.|Even the Lizard Man, all the way from the swamp.} ${ROBO_TOO}` },
        { if: 'skunkfriend', say: `${ALL_HERE} {The Skunk Ape comes too, and everybody holds their nose.|Pooh! The Skunk Ape has come along too.|The Skunk Ape squeezes in, smelling of cheese.} ${ROBO_TOO}` },
        { if: 'chupafriend', say: `${ALL_HERE} {The Chupacabra hops in, and promises not to sit on any cushions.|The Chupacabra comes too, hop, hop, hop.|Even the Chupacabra, with a goat by its side.} ${ROBO_TOO}` },
        { say: `${ALL_HERE} {And look who has invited himself. RoboDad, of course.|And RoboDad has invited himself, of course.|RoboDad rolls in too. Nobody asked him.}` },
      ],
      think: [
        { if: 'crime:c1map', say: `${NOW_THINK} {Who took the treasure map?|Who has our map?|Who took it?}` },
        { if: 'crime:c1bell', say: `${NOW_THINK} {Who took the bell clapper?|Who silenced our bell?|Who took it?}` },
        { if: 'crime:c1mud', say: `${NOW_THINK} {Who made the muddy mess?|Who tracked in all that mud?|Who was it?}` },
        { if: 'crime:c1paint', say: `${NOW_THINK} {Who took the paint?|Who has our paint pots?|Who took it?}` },
        { say: `${NOW_THINK} {Who ate my muffins?|Who gobbled up my muffins?|Who was it?}` },
      ],
      solved: '{Agent {name}, the whole Society is terribly proud of you.|Agent {name}, you are a credit to the Society.|Agent {name}, what a detective you are!}',
      reward: '{For solving the case, the Society gives you a proper detective cap!|The Society awards you a proper detective cap!|A proper detective cap, for a proper detective!}',
      party: [
        { if: 'crime:c1map', say: `{The map goes back in its case.|The treasure map is safe again.|Back goes the map.} ${MUFFINS_ALL}` },
        { if: 'crime:c1bell', say: `{Ding, dong! The bell rings again.|The bell rings out across the woods.|Ding! Dong! Hooray!} ${MUFFINS_ALL}` },
        { if: 'crime:c1mud', say: `{The clubhouse sparkles again.|Everybody mops until the floor shines.|The mud is gone at last.} ${MUFFINS_ALL}` },
        { if: 'crime:c1paint', say: `{The new sign is painted at last.|Everybody paints the new sign together.|The new sign says: friends always welcome.} ${MUFFINS_ALL}` },
        { say: '{And look! I baked a fresh batch.|And look what I baked!|And guess what?} {Muffins for everybody! Even RoboDad, who cannot eat them.|A fresh batch of muffins for everybody!|Muffins all round! Even RoboDad gets one, to look at.}' },
      ],
      tease: '{But what is that strange glow over the mountains?|But look! A strange glow, far away over the mountains!|But what is that green light over the mountains?} {Chapter two is ready when you are!|Chapter two awaits!|Another adventure is waiting in chapter two!}',
    },
    end: { hat: 'deerstalker', item: 'muffin' },
  };

  Book.addChapter(C1);
})();
