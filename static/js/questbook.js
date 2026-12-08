/* Cryptid Quest: the chapters (what happens where, what is said, found and won), and the things an agent
 * can own (hats, the backpack's things). The expedition itself (quest.js) plays whatever is written here,
 * so a new chapter is mostly a new entry in CHAPTERS.
 *
 * Everything the professor says is a whole sentence or two (the recorded voice is at its best with
 * sentences), at most 220 characters, kind and silly. {name} is the agent's name. */
'use strict';
window.QuestMinis = window.QuestMinis || {};

const QuestBook = (function () {
  // ---- the professor's lines; where there are several, he never says the same one twice running ----
  const SAYS = {
    hello: [
      "Ah, a visitor! I am Professor Sasquatch. No relation. The Cryptid Society is looking for a brave new field agent. Could it be you?",
      "Good heavens, a new face! I am Professor Sasquatch. No relation. Fancy joining the Cryptid Society as a field agent?",
    ],
    back: [
      "Welcome back, Agent {name}! The case is waiting for you.",
      "Agent {name}! Perfect timing. Shall we carry on?",
      "Ah, {name}, my favourite field agent. Where were we?",
      "Good to see you again, Agent {name}. Adventure awaits!",
    ],
    done: [
      "Agent {name}! The case is closed, but a field agent's work is never done.",
      "Ah, {name}, our finest detective. Fancy solving it all over again?",
    ],
    draw: ["Every field agent needs a portrait for the Society's wall. Draw your hero! It can be you, or anyone you like."],
    drawn: ["Marvellous! A true explorer if ever I saw one.", "Now that is a face the Society can trust.", "Magnificent. I shall hang it in the clubhouse at once."],
    empty: "The page is empty, Agent! Draw your hero first.",
    name: ["And what shall we call you, Agent?"],
    moreNames: ["How about one of these?", "More names, fresh from the Society's big book.", "Let me think. Perhaps one of these?"],
    named: ["Agent {name}. It has a lovely ring to it.", "{name}! Write it in the big book at once.", "{name}. A name for the history books."],
    hat: ["No explorer goes anywhere without a proper hat. Pick one!"],
    hatOn: ["Very dashing.", "Oh, that suits you.", "Now you look like a real field agent."],
    kit: ["Here is your field kit: a magnifying glass, a notebook for clues, and a torch for dark places."],
    listening: "I am listening.",
    heardName: "Did you say {name}?",
    heardNone: "I did not quite catch that. Try again, a little louder.",
    nameNo: "Hmm, that one is not in the Society's big book. Try another.",
    micOff: "My ears are not working on this screen. Pick one instead.",
    ownNo: "Hmm, the big book will not take that one. Try another.",
    map: ["Where to next, Agent?", "Tap where you want to go.", "The map awaits, Agent."],
    mapFirst: "This is the Society's map. Tap the forest to set off.",
    mapNext: { forest: "Tap the forest to set off.", lake: "The lake is next. Tap it!", fair: "On to the fair. Tap it!", treehouse: "Back to the clubhouse! Everybody is waiting." },
    mapDone: "Every place on the map, visited. What an explorer!",
    locked: "Not yet, Agent. One adventure at a time.",
    visit: "{friend} waves at you. You are old friends now.",
    roll: ["Roll the dice of destiny! Tap it!", "Every explorer needs a little luck. Tap the dice!", "Feeling lucky? Tap the dice!"],
    clue: ["Into the notebook it goes!", "A clue! Write that down, Agent.", "Interesting. Very interesting."],
    joins: "{friend} has joined your expedition!",
    joinsMany: "{friend} have joined your expedition!",
    visitMany: "{friend} wave at you. You are old friends now.",
    nextUp: "Agent {name}! A brand new case has just come in. Chapter {n} is ready when you are!",
    chapters: "Which chapter shall we play again, Agent? It starts from the very beginning.",
    levelUp: ["Agent level {n}! The Society is terribly proud of you.", "Level {n}! Your hat is practically glowing with pride."],
    newHat: "And you have earned a new hat: {hat}!",
    backpack: "Your backpack. Tap anything to hear what it is.",
    notebook: "Your notebook. Tap a clue to hear it again.",
    clubhouse: "The clubhouse wall: every field agent of the Society.",
    deed: "Or tap the microphone, and tell me what you do.",
    saved: "All saved! Your agent will be right here, waiting, next time.",
    savedFor: "Saved to {player}. Choose {player} on the games page to carry on.",
    saveTo: "Whose agent is this? Tap their name, and I shall file it under it.",
    taken: "{player} has an agent already. Tap again to put this one in its place.",
    riddleRight: ["Correct! What a clever agent.", "Right first time! Brilliant.", "That is it! Splendid thinking."],
    riddleWrong: ["Not quite. Have another think!", "Hmm, no. Try again!", "Close, but no. Think again!"],
    riddleHint: "Here is a clue. The answer is shining.",
    lostFound: "The cheeky raccoon is here with your things. Answer his riddle, and he will give one back.",
    lostNone: "The Lost and Found is empty. Everything is safe in your backpack.",
    sample: "This is how I sound. Rather distinguished, I think.",
    herSample: "Hello! I am the storyteller. I tell you what happens on your adventure.",
  };

  // ---- hats: drawn, so that they look the same on every screen. Each is drawn about 32 units wide, its
  // brim at 0 and its middle at 0 (up is minus), in a drawing's own units (a drawing is 100 high). ----
  const HATS = {
    pith: { name: 'Explorer helmet', say: 'An explorer helmet, the proper thing for the jungle.' },
    beanie: { name: 'Woolly beanie', say: 'A woolly beanie with a bobble. Very cosy.' },
    tophat: { name: 'Top hat', say: 'A top hat, for a very posh explorer.' },
    propeller: { name: 'Propeller cap', say: 'A propeller cap. It spins round and round.' },
    wizard: { name: 'Wizard hat', say: 'A wizard hat, covered in stars.' },
    pirate: { name: 'Pirate hat', say: 'A pirate hat. Arr!' },
    crown: { name: 'Crown', say: 'A golden crown, fit for a king or a queen.' },
    cowboy: { name: 'Cowboy hat', say: 'A cowboy hat, for riding the range.' },
    viking: { name: 'Viking helmet', say: 'A viking helmet with two big horns.' },
    chef: { name: "Chef's hat", say: "A chef's hat, for baking muffins." },
    party: { name: 'Party hat', say: 'A party hat. Every day is a party!' },
    deerstalker: { name: "Detective's cap", say: "A detective's cap, for an agent who has solved a case." },
    astro: { name: 'Space helmet', say: 'A space helmet, for an agent who has been to the Moon and back.' },
  };
  const STARTER_HATS = ['pith', 'beanie', 'tophat'];
  const LEVEL_HATS = ['propeller', 'wizard', 'pirate', 'crown', 'cowboy', 'viking', 'chef', 'party'];      // one at each level from 2

  function drawHat(c, id, t) {
    const T = Number(t) || 0;
    const ell = (x, y, rx, ry, fill) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); };
    const shape = (pts, fill, stroke) => {
      c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      c.closePath(); c.fillStyle = fill; c.fill();
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.2; c.stroke(); }
    };
    const dome = (w, h, fill) => { c.beginPath(); c.moveTo(-w, 0); c.bezierCurveTo(-w, -h, w, -h, w, 0); c.closePath(); c.fillStyle = fill; c.fill(); };
    c.save();
    c.lineJoin = 'round'; c.lineCap = 'round';
    switch (id) {
      case 'pith':
        ell(0, 0, 19, 4.5, '#c9a86a');
        dome(13, 22, '#e2c27f');
        c.fillStyle = '#7a5a2a'; c.fillRect(-13, -4, 26, 3);
        ell(0, -16, 2.2, 1.5, '#c9a86a');
        break;
      case 'beanie':
        dome(14, 26, '#e8505b');
        c.fillStyle = '#f7c948'; c.fillRect(-15, -5, 30, 6);
        ell(0, -20, 5, 5, '#fff3d6');
        break;
      case 'tophat':
        ell(0, 0, 18, 4, '#22252b');
        c.fillStyle = '#2c3038'; c.fillRect(-11, -24, 22, 24);
        c.fillStyle = '#b23a48'; c.fillRect(-11, -7, 22, 4);
        ell(0, -24, 11, 2.6, '#3a3f49');
        break;
      case 'propeller': {
        dome(14, 24, '#4dabf7');
        c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -17); c.strokeStyle = '#f7c948'; c.lineWidth = 3; c.stroke();
        ell(-14, 1, 6, 2, '#f03e3e');
        c.fillStyle = '#333'; c.fillRect(-1, -24, 2, 7);
        ell(0, -24, 12 * Math.abs(Math.cos(T * 14)) + 1.5, 2, '#f7c948');
        break;
      }
      case 'wizard':
        ell(0, 0, 18, 4, '#5f3dc4');
        shape([[-12, 0], [3, -34], [12, 0]], '#7048e8');
        c.fillStyle = '#ffe066';
        [[-3, -8], [4, -17], [-5, -15]].forEach(([x, y]) => { c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 1.2 : 3, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); } c.closePath(); c.fill(); });
        break;
      case 'pirate':
        c.beginPath(); c.moveTo(-21, 0); c.quadraticCurveTo(-14, -22, 0, -23); c.quadraticCurveTo(14, -22, 21, 0); c.quadraticCurveTo(0, -7, -21, 0);
        c.fillStyle = '#212529'; c.fill();
        ell(0, -11, 3.4, 3, '#f8f9fa');
        c.strokeStyle = '#f8f9fa'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-5, -5); c.lineTo(5, -9); c.moveTo(-5, -9); c.lineTo(5, -5); c.stroke();
        break;
      case 'crown':
        shape([[-14, 0], [-14, -16], [-7, -8], [0, -19], [7, -8], [14, -16], [14, 0]], '#fcc419', '#e67700');
        ell(0, -6, 2.4, 2.4, '#e03131'); ell(-8, -5, 1.8, 1.8, '#1c7ed6'); ell(8, -5, 1.8, 1.8, '#2f9e44');
        break;
      case 'cowboy':
        c.beginPath(); c.moveTo(-23, -3); c.quadraticCurveTo(0, 7, 23, -3); c.quadraticCurveTo(18, 4, 0, 4); c.quadraticCurveTo(-18, 4, -23, -3);
        c.fillStyle = '#8d5a2b'; c.fill();
        c.beginPath(); c.moveTo(-11, 0); c.bezierCurveTo(-13, -22, -3, -17, 0, -15); c.bezierCurveTo(3, -17, 13, -22, 11, 0); c.closePath(); c.fillStyle = '#a5672f'; c.fill();
        c.fillStyle = '#5c3a1a'; c.fillRect(-11, -5, 22, 3);
        break;
      case 'viking':
        shape([[-13, -9], [-25, -24], [-21, -11]], '#fff4e6', '#c9a86a');
        shape([[13, -9], [25, -24], [21, -11]], '#fff4e6', '#c9a86a');
        dome(14, 24, '#adb5bd');
        c.fillStyle = '#868e96'; c.fillRect(-15, -4, 30, 4); c.fillRect(-1.5, -18, 3, 14);
        break;
      case 'chef':
        ell(-7, -15, 8, 8, '#ffffff'); ell(7, -15, 8, 8, '#ffffff'); ell(0, -20, 9, 8, '#ffffff');
        c.fillStyle = '#f8f9fa'; c.fillRect(-11, -10, 22, 10);
        c.strokeStyle = '#ced4da'; c.lineWidth = 1; c.strokeRect(-11, -10, 22, 10);
        break;
      case 'party':
        shape([[-11, 0], [0, -30], [11, 0]], '#f783ac');
        c.strokeStyle = '#ffe066'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-7, -9); c.lineTo(6, -13); c.moveTo(-4, -19); c.lineTo(4, -21); c.stroke();
        ell(0, -31, 3.4, 3.4, '#ffd43b');
        break;
      case 'astro': {
        c.save();
        c.beginPath(); c.arc(0, -12, 17, Math.PI * 0.95, Math.PI * 2.05); c.closePath();
        c.fillStyle = 'rgba(190,230,255,0.45)'; c.fill();
        c.strokeStyle = '#e9ecef'; c.lineWidth = 2.2; c.stroke();
        c.fillStyle = '#ced4da'; c.fillRect(-18, -3, 36, 5);
        c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.6; c.beginPath(); c.arc(-6, -18, 7, Math.PI * 1.1, Math.PI * 1.5); c.stroke();
        c.strokeStyle = '#adb5bd'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(8, -27); c.lineTo(12, -36); c.stroke();
        ell(12, -37, 2.4, 2.4, Math.sin(T * 5) > 0 ? '#ff6b6b' : '#ffd43b');
        c.restore();
        break;
      }
      case 'deerstalker':
        dome(15, 25, '#a17a4d');
        c.strokeStyle = '#6e4f2c'; c.lineWidth = 1.1;
        for (let x = -11; x <= 11; x += 4) { c.beginPath(); c.moveTo(x, -1); c.lineTo(x + 2, -15); c.stroke(); }
        shape([[-15, -1], [-23, 3], [-13, 3]], '#8a6640'); shape([[15, -1], [23, 3], [13, 3]], '#8a6640');
        c.fillStyle = '#6e4f2c'; c.fillRect(-1, -22, 2, 4);
        break;
      default:
        break;
    }
    c.restore();
  }

  // ---- the backpack's things ----
  const ITEMS = {
    glass: { icon: '🔍', name: 'Magnifying glass', say: 'A magnifying glass, for looking at tiny things very closely.' },
    notebook: { icon: '📓', name: 'Field notebook', say: 'Your field notebook. Every clue you find is written in here.' },
    torch: { icon: '🔦', name: 'Torch', say: 'A torch. It lights up dark tunnels and thick fog, and you keep it.', use: 'Lights dark places', keep: true },
    apple: { icon: '🍎', name: 'Apple', say: 'A crunchy apple. A hungry animal would love it.', use: 'Feed a hungry animal' },
    honey: { icon: '🍯', name: 'Honey', say: 'A pot of honey. Bees and sleepy animals adore it.', use: 'Bees love it' },
    key: { icon: '🗝️', name: 'Old key', say: 'An old key. It opens a locked gate, or a treasure chest.', use: 'Opens a lock' },
    umbrella: { icon: '☂️', name: 'Umbrella', say: 'An umbrella. It keeps the rain off, and you keep it.', use: 'Keeps the rain off', keep: true },
    balloon: { icon: '🎈', name: 'Balloon', say: 'A big balloon. Hold on tight and float over a river or a fallen tree.', use: 'Float over a river' },
    biscuit: { icon: '🍪', name: 'Biscuit', say: 'A biscuit. Feed it to a hungry animal, or share it with a friend you meet.', use: 'Feed an animal, or share it' },
    clover: { icon: '🍀', name: 'Lucky clover', say: 'A lucky clover. Use it to roll the dice of destiny again.', use: 'Roll the dice again' },
    ticket: { icon: '🎟️', name: 'Tunnel ticket', say: 'A secret tunnel ticket. Use it to skip one challenge, whenever you like.', use: 'Skips a challenge' },
    acorn: { icon: '🌰', name: 'Shiny acorn', say: 'A shiny acorn. A squirrel would swap a lot for this.', use: 'A squirrel would swap it' },
    star: { icon: '⭐', name: 'Gold star', say: 'A gold star. Use it on the map to fast travel straight to a place.', use: 'Fast travel' },
    sock: { icon: '🧦', name: 'Odd sock', say: 'An odd sock. Whose is it? Possibly RoboDad has lost one.', use: 'Somebody is missing it' },
    compass: { icon: '🧭', name: 'Compass', say: 'A compass. It finds the way through fog, and you keep it.', use: 'Finds the way in fog', keep: true },
    footprint: { icon: '👣', name: "Bigfoot's footprint", say: "A plaster cast of Bigfoot's footprint. It is enormous." },
    shell: { icon: '🐚', name: "Nessie's shell", say: 'A shell from the bottom of the lake, from Nessie herself.' },
    glowbadge: { icon: '🌟', name: "Mothman's badge", say: 'A glow in the dark badge from Mothman. It shines at night.' },
    muffin: { icon: '🧁', name: 'Blueberry muffin', say: "One of the professor's blueberry muffins, for closing the case." },
    saucer: { icon: '🛸', name: 'Toy flying saucer', say: 'A toy flying saucer from the Little Green Men. It really floats, and you keep it.', use: 'Float over a river', keep: true },
    beam: { icon: '🧲', name: 'Tractor beam', say: 'A little tractor beam from the Greys. Point it, and heavy things float out of the way. You keep it.', use: 'Lift heavy things away', keep: true },
    translator: { icon: '📟', name: 'Star translator', say: 'A star translator from the Nordics. With it, you can talk to any animal at all. You keep it.', use: 'Talk to any animal', keep: true },
    spacefood: { icon: '🥫', name: 'Space food', say: 'A pouch of space food, like astronauts eat. A hungry animal would love it.', use: 'Feed a hungry animal' },
    glowbattery: { icon: '🔋', name: 'Glow battery', say: 'A spare glow battery from the Little Green Men. It lights up dark places, and you keep it.', use: 'Lights dark places', keep: true },
  };
  const STARTER_ITEMS = ['glass', 'notebook', 'torch'];

  // The dice pick a band; the band, one of its happenings, not one had lately.
  const BANDS = [[1, 3, 'lose'], [4, 8, 'block'], [9, 13, 'side'], [14, 19, 'find'], [20, 99, 'hat']];
  const BAND_HEAD = { lose: ['Uh-oh!', '😱'], block: ['Something in the way!', '🚧'], side: ['A side quest!', '🗺️'], find: ['A lucky find!', '🎁'], hat: ['A perfect twenty!', '🎉'] };
  const bandFor = total => (BANDS.find(([lo, hi]) => total >= lo && total <= hi) || BANDS[0])[2];
  const LOST_WHERE = "It ended up in the Lost and Found. Answer a riddle there to win it back.";
  const LOST_NONE = "Luckily, there was nothing for it to take.";
  const HAPPEN = {
    lose: [
      { id: 'wind', icon: '💨', say: "Whoosh! A gust of wind whips through your backpack!", took: "The wind whisks your {thing} away!" },
      { id: 'squirrel', icon: '🐿️', say: "A sneaky squirrel scampers up your leg and into your backpack!", took: "The squirrel runs off with your {thing}!" },
      { id: 'holes', icon: '🎒', say: "Oh no! There is a hole in the bottom of your backpack!", took: "Your {thing} drops out through the hole!" },
      { id: 'monkey', icon: '🐒', say: "A cheeky monkey swings down from a tree, giggling.", took: "The monkey grabs your {thing} and swings away!" },
      { id: 'rain', icon: '🌧️', say: "Splish splosh! A sudden rain shower soaks the path.", took: "Your {thing} gets so soggy that it floats away!", protect: 'umbrella', saved: "You pop open your umbrella. Dry as a bone!" },
      { id: 'banana', icon: '🍌', say: "Whoops! You slip on a banana skin!", took: "Your {thing} flies out of your backpack and rolls away!" },
    ],
    block: [
      { id: 'bison', icon: '🐃', say: "A sleepy bison is snoozing right across the path. It is far too big to climb over!",
        ways: [{ item: 'biscuit', say: "You wave a biscuit under its nose. The bison sniffs, smiles, and plods off after it." },
          { item: 'honey', say: "The bison licks the honey, sighs happily, and rolls out of the way." },
          { item: 'spacefood', say: "The bison slurps up your space food, does a happy little hop, and wanders off the path." },
          { item: 'translator', say: "Excuse me, says your star translator in perfect Bison. The bison says sorry, and shuffles aside." },
          { friend: 'bigfoot', say: "Bigfoot gives the bison a gentle push. It rolls right off the path, still snoring." }],
        other: { riddle: true, say: "The bison opens one eye. It will move, if you can answer its riddle." } },
      { id: 'hippo', icon: '🦛', say: "A hungry hippo is wallowing in the river, right where you need to cross.",
        ways: [{ item: 'apple', say: "Chomp! The hippo loves your apple so much that it gives you a ride across on its back!", xp: 12 },
          { item: 'biscuit', say: "Gulp! One biscuit, and the hippo lets you hop across on its back." },
          { item: 'saucer', say: "You hop on your toy flying saucer, and float right over the hippo. It waves!" },
          { friend: 'nessie', say: "Nessie swims up and carries you across. The hippo waves goodbye." }],
        other: { count: 'stepping stones', show: '⚪', say: "Count the stepping stones, and hop across!" } },
      { id: 'duck', icon: '🦆', say: "A very grumpy duck is guarding the little bridge. Quack!",
        ways: [{ item: 'biscuit', say: "You share a biscuit. The grumpy duck becomes the happiest duck you have ever seen." },
          { item: 'apple', say: "The duck nibbles the apple, quacks thank you, and waddles off." },
          { friend: 'nessie', say: "Nessie peeks up out of the water, and the grumpy duck waddles off in a hurry." }],
        other: { riddle: true, say: "The duck will let you pass, if you answer its riddle. Quack." } },
      { id: 'tree', icon: '🌲', say: "A big old tree has fallen right across the path!",
        ways: [{ friend: 'bigfoot', say: "Bigfoot lifts the whole tree like a twig, and puts it neatly to one side." },
          { item: 'balloon', say: "You hold on to your balloon and float right over the tree!" },
          { item: 'beam', say: "You point your tractor beam. The whole tree floats up, up, and gently down by the side of the path." }],
        other: { count: 'branches', show: '🌿', say: "Count the branches, and climb over them one by one!" } },
      { id: 'tunnel', icon: '🕳️', say: "The path goes into a very dark tunnel. You cannot see a thing!",
        ways: [{ item: 'torch', say: "Click! Your torch lights the way through the tunnel." },
          { item: 'glowbattery', say: "Your glow battery shines green, and lights up the whole tunnel." },
          { friend: 'mothman', say: "Mothman's glowing eyes light the tunnel up like two lanterns." }],
        other: { count: 'glow worms', show: '✨', say: "Count the glow worms on the ceiling, and follow their light!" } },
      { id: 'gate', icon: '🚪', say: "A tall gate with a big rusty padlock blocks the road.",
        ways: [{ item: 'key', say: "Your old key fits! Click. The gate swings open." },
          { friend: 'bigfoot', say: "Bigfoot lifts the gate off its hinges, and puts it back afterwards. Very polite." },
          { item: 'beam', say: "You point your tractor beam, and the gate floats open as light as a feather." }],
        other: { riddle: true, say: "The padlock is a riddle lock! Answer it, and it opens." } },
      { id: 'bees', icon: '🐝', say: "A buzzing cloud of busy bees is crossing the path.",
        ways: [{ item: 'honey', say: "You leave the honey for the bees. They buzz off with it, very happily." },
          { friend: 'mothman', say: "Mothman hums a buzzy tune, and the bees dance away after him." }],
        other: { count: 'bees', show: '🐝', say: "Count the bees as they fly past, and the path is clear!" } },
      { id: 'fog', icon: '🌫️', say: "A thick white fog rolls in. Which way is the path?",
        ways: [{ item: 'compass', say: "Your compass points the way. Straight on!" },
          { item: 'torch', say: "Your torch makes a bright path through the fog." },
          { friend: 'mothman', say: "Mothman glows, and you follow his light." }],
        other: { riddle: true, say: "A wise old owl hoots from the fog. Answer her riddle, and she will guide you." } },
      { id: 'river', icon: '🌊', say: "The bridge has washed away, and the river is far too deep to wade!",
        ways: [{ item: 'balloon', say: "You float over the river on your balloon. Wheee!" },
          { item: 'saucer', say: "You hop on your toy flying saucer, and float across the river. Bleep bloop!" },
          { friend: 'nessie', say: "Nessie gives you a ride across. Hold on tight!" }],
        other: { count: 'stepping stones', show: '⚪', say: "Count the stepping stones, and hop across!" } },
      { id: 'mud', icon: '🥾', say: "Squelch! Your boots are stuck fast in sticky mud!",
        ways: [{ friend: 'bigfoot', say: "Bigfoot pulls you out with one big hairy hand. Pop!" },
          { item: 'umbrella', say: "You hook the handle of your umbrella round a branch, and pull yourself out." }],
        other: { riddle: true, say: "A friendly frog will pull you out, if you answer her riddle." } },
    ],
    side: [
      { id: 'duckling', icon: '🐥', say: "Peep peep! A lost little duckling needs your help." },
      { id: 'chest', icon: '📦', say: "A treasure chest, half buried in the leaves! Its lock is a riddle." },
      { id: 'duel', icon: '🤖', say: "Beep boop! RoboDad leaps out from behind a tree and challenges you to a dice duel!" },
      { id: 'frog', icon: '🐸', say: "A fortune telling frog sits on a lily pad. She knows a secret about the case!" },
      { id: 'puppy', icon: '🐶', say: "A lost puppy is wandering about, wagging its tail." },
      { id: 'well', icon: '⛲', say: "A wishing well! Close your eyes, and make a wish." },
      { id: 'picnic', icon: '🐜', say: "A family of ants is having a picnic, but their basket is empty!" },
      { id: 'swap', icon: '🐿️', say: "A squirrel with a twitchy nose is looking for a shiny acorn." },
      { id: 'sock', icon: '🧦', say: "RoboDad is hopping about on one foot. He has lost a sock!" },
      { id: 'map', icon: '🗺️', say: "A scrap of an old treasure map blows into your hands!" },
    ],
    find: [
      { id: 'f-biscuit', item: 'biscuit', icon: '🍪', say: "You find a biscuit in your pocket. Hungry animals love biscuits!" },
      { id: 'f-apple', item: 'apple', icon: '🍎', say: "A rosy apple falls from a tree, right into your hands!" },
      { id: 'f-honey', item: 'honey', icon: '🍯', say: "A pot of honey, left on a tree stump by somebody kind!" },
      { id: 'f-key', item: 'key', icon: '🗝️', say: "Something glints in the grass. With your magnifying glass, you find an old key!" },
      { id: 'f-umbrella', item: 'umbrella', icon: '☂️', say: "An umbrella, hanging on a branch. Just in case it rains!" },
      { id: 'f-balloon', item: 'balloon', icon: '🎈', say: "A big red balloon drifts down from the sky. Hold on tight!" },
      { id: 'f-compass', item: 'compass', icon: '🧭', say: "A compass, dropped by some other explorer. Finders keepers!" },
      { id: 'f-clover', item: 'clover', icon: '🍀', say: "A four leaf clover! Use it to roll the dice again." },
      { id: 'f-star', item: 'star', icon: '⭐', say: "A gold star! Use it on the map to fast travel straight to a place." },
      { id: 'f-ticket', item: 'ticket', icon: '🎟️', say: "A secret tunnel ticket! Use it to skip one challenge, whenever you like." },
    ],
    hat: [{ id: 'hat', icon: '🎉', say: "A perfect roll! A brand new hat blows by on the wind. It is yours!" }],
  };
  /** One happening for a band, not one of those had lately ('seen', newest last). */
  function happening(band, seen, rng, extra) {
    const R = typeof rng === 'function' ? rng : Math.random;
    const all = (HAPPEN[band] || HAPPEN.find).concat(Array.isArray(extra) ? extra : []);     // (a chapter's own, mixed in)
    const recent = new Set((seen || []).slice(-Math.max(0, all.length - 2)));
    const fresh = all.filter(e => !recent.has(e.id));
    const from = fresh.length ? fresh : all;
    return from[Math.floor(R() * from.length)];
  }

  /** The side quests the dice can bring: what is said, the reward for doing it well, and the consolation. */
  const SIDE = {
    duckling: { reward: 'clover', xp: 10, open: "Mother duck has lost count of her ducklings. Can you count them for her?",
      well: "Mother duck quacks a big thank you, and gives you a lucky clover from her nest.", fair: "Mother duck quacks thank you. Every duckling is safe." },
    chest: { reward: 'star', xp: 10, open: "Answer the riddle on the lid, and the chest will open.",
      well: "Click! The chest creaks open. Inside is a gold star!", fair: "Click! The chest opens. It is full of old leaves, but well done anyway." },
    duel: { reward: 'ticket', xp: 8, open: "Roll the dice! The higher roll wins. RoboDad has bet his secret tunnel ticket.",
      won: "You win! RoboDad hands over his secret tunnel ticket, beeping very sadly.",
      lost: "RoboDad wins! He takes something from your backpack and rolls off, beeping happily.", tie: "A tie! RoboDad declares himself the winner anyway, but lets you keep everything." },
    frog: { xp: 10, open: "Answer my riddle, and I shall tell you a secret about the case. Ribbit!",
      well: "Ribbit! Here is my secret. It was not {suspect}.", fair: "Ribbit. Close enough! My secret is this. It was not {suspect}.",
      done: "Ribbit! You know my secret already, so have a biscuit instead." },
    puppy: { xp: 10, open: "Answer the riddle on its collar, and the puppy will find its way home!",
      back: "The puppy is so happy that it runs off, and comes back with your {thing} from the Lost and Found!",
      gift: "The puppy is so happy that it brings you a biscuit. Good puppy!" },
    well: { xp: 6, open: "Your wish comes true! Something drops out of the bucket." },
    picnic: { xp: 10, open: "Can you help them?", shared: "You share your biscuit. The ants give you a pot of honey in return!",
      fair: "The ants ask you a riddle instead, and give you a pot of honey for the answer!" },
    swap: { xp: 8, open: "Do you have an acorn for her?", swapped: "You swap your shiny acorn for an old key. What a bargain!",
      fair: "No acorn? She asks you to count her acorns instead, and gives you a biscuit for helping." },
    sock: { xp: 8, open: "Have you seen it anywhere?", given: "BEEP! MY FAVOURITE SOCK! RoboDad gives you his secret tunnel ticket to say thank you.",
      fair: "RoboDad finds it himself. It was on his other foot. He gives you a biscuit for trying." },
    map: { reward: 'star', xp: 10, open: "To read the map, answer the riddle written on it.",
      well: "The map leads you to a hollow tree, and inside is a gold star!", fair: "The map leads to a hollow tree. It is empty, but what an adventure!" },
  };
  /** What the useful things do, said when they are used. */
  const USED = {
    clover: "Your lucky clover glows. Roll again!",
    star: "Whoosh! Your gold star whisks you straight there.",
    fast: "Where to? Tap a place on the map, and whoosh!",
    ticket: "Whoosh! You hop through the secret tunnel and skip right past it.",
    biscuit: "{friend} gobbles up your biscuit. That is the way to a friend's heart!",
    biscuitMany: "{friend} gobble up your biscuit. That is the way to a friend's heart!",
    again: "You have one of those already, so you get some experience instead.",
    blown: "It blew all the way to the Lost and Found.",
  };
  /** A count of ducklings for a player's numbers level: a few to count for the youngest, more later, and some
   *  more coming along for a sum from level 9. */
  function ducklings(level, rng) {
    const R = typeof rng === 'function' ? rng : Math.random, L = Math.max(3, Number(level) || 3);
    const int = (lo, hi) => lo + Math.floor(R() * (hi - lo + 1));
    if (L <= 5) { const n = int(2, 5); return { n, more: 0, answer: n }; }
    if (L <= 8) { const n = int(4, 9); return { n, more: 0, answer: n }; }
    const n = int(4, 9), more = int(3, 9);
    return { n, more, answer: n + more };
  }

  // ---- too many misses in a challenge: a cheeky raccoon pinches something from the backpack. It waits in the
  // Lost and Found, to be won back with a riddle. Never the field kit, a friend's keepsake, the hat being
  // worn, or the detective's cap; a found thing first, then a hat. ----
  const RACCOON = {
    took: "Oh dear! While you were busy, a cheeky raccoon pinched your {thing}!",
    where: "It is in the Lost and Found now. Answer a riddle to win it back.",
    nothing: "Careful, Agent! A cheeky raccoon was sniffing round your backpack, but there was nothing he could pinch.",
    back: "The raccoon gives back your {thing}, looking very sorry for himself.",
  };

  // ---- other ways a thing is lost (to the Lost and Found, as the raccoon's are) ----
  const LOSE = {
    wind: { icon: '💨', took: "Whoosh! The wind whisks your {thing} away!", where: "It blew all the way to the Lost and Found. Answer a riddle there to win it back.",
      nothing: "Whoosh! The wind tugs at your backpack, but nothing blows away." },
    robodad: { icon: '🤖', took: "RoboDad takes your {thing}, and beeps that he will keep it very safe.", where: "He drops it off at the Lost and Found. Answer a riddle there to win it back.",
      nothing: "RoboDad looks in your backpack, but there is nothing he wants." },
  };

  // ---- riddles: on the road (a wise old tortoise has one), and in the Lost and Found. Each is for a level and
  // up: the answer, and two that are not, each with a picture (a small player answers from the pictures) ----
  const RIDDLES = [
    { id: 'sun', level: 3, q: 'I am yellow and hot, and I shine in the sky in the daytime. What am I?', a: ['☀️', 'The sun'], no: [['🌙', 'The moon'], ['🍎', 'An apple']] },
    { id: 'dog', level: 3, q: 'I have four legs and a waggy tail, and I say woof. What am I?', a: ['🐶', 'A dog'], no: [['🐱', 'A cat'], ['🐟', 'A fish']] },
    { id: 'snow', level: 3, q: 'I am cold and white, and I fall from the sky in winter. What am I?', a: ['❄️', 'Snow'], no: [['🌧️', 'Rain'], ['🍂', 'A leaf']] },
    { id: 'elephant', level: 3, q: 'I have a long trunk and big flappy ears, and I am very, very big. What am I?', a: ['🐘', 'An elephant'], no: [['🐭', 'A mouse'], ['🦒', 'A giraffe']] },
    { id: 'moon', level: 4, q: 'I come out at night, round and silvery. Sometimes I am thin, like a smile. What am I?', a: ['🌙', 'The moon'], no: [['☀️', 'The sun'], ['🍌', 'A banana']] },
    { id: 'boots', level: 4, q: 'You wear us on your feet on rainy days, and we love to splash in puddles. What are we?', a: ['👢', 'Boots'], no: [['🎩', 'A hat'], ['🧤', 'Gloves']] },
    { id: 'orange', level: 4, q: 'I am round and orange, I grow on a tree, and you peel me before you eat me. What am I?', a: ['🍊', 'An orange'], no: [['🥕', 'A carrot'], ['🍌', 'A banana']] },
    { id: 'umbrella', level: 5, q: 'I go up when the rain comes down. What am I?', a: ['☂️', 'An umbrella'], no: [['🪁', 'A kite'], ['🎈', 'A balloon']] },
    { id: 'clock', level: 6, q: 'I have hands, but I cannot clap. What am I?', a: ['🕰️', 'A clock'], no: [['🧤', 'A glove'], ['🌳', 'A tree']] },
    { id: 'bottle', level: 6, q: 'I have a neck, but no head. What am I?', a: ['🍾', 'A bottle'], no: [['🐍', 'A snake'], ['🦒', 'A giraffe']] },
    { id: 'sponge', level: 7, q: 'I am full of holes, but I can still hold water. What am I?', a: ['🧽', 'A sponge'], no: [['🥅', 'A net'], ['🧀', 'A cheese']] },
    { id: 'age', level: 7, q: 'What goes up, but never ever comes down?', a: ['🎂', 'Your age'], no: [['⚽', 'A ball'], ['🎈', 'A balloon']] },
    { id: 'cold', level: 7, q: 'What can you catch, but never throw?', a: ['🤧', 'A cold'], no: [['⚽', 'A ball'], ['🐟', 'A fish']] },
    { id: 'legs', level: 8, q: 'What has its bottom at the top?', a: ['🦵', 'Your legs'], no: [['🌳', 'A tree'], ['🏠', 'A house']] },
    { id: 'piano', level: 8, q: 'I have lots of keys, but I cannot open a single lock. What am I?', a: ['🎹', 'A piano'], no: [['🚪', 'A door'], ['🚗', 'A car']] },
    { id: 'footsteps', level: 9, q: 'The more of us you take, the more of us you leave behind. What are we?', a: ['👣', 'Footsteps'], no: [['🍪', 'Biscuits'], ['📷', 'Photographs']] },
    { id: 'towel', level: 9, q: 'What gets wetter and wetter, the more it dries?', a: ['🛁', 'A towel'], no: [['🧽', 'A sponge'], ['☀️', 'The sun']] },
    { id: 'map', level: 10, q: 'I have cities with no houses, forests with no trees, and rivers with no fish. What am I?', a: ['🗺️', 'A map'], no: [['📖', 'A storybook'], ['🌍', 'The world']] },
    { id: 'stamp', level: 10, q: 'What can travel all around the world, while staying in a corner?', a: ['✉️', 'A stamp'], no: [['🕷️', 'A spider'], ['🐌', 'A snail']] },
    { id: 'name', level: 11, q: 'It belongs to you, but other people use it much more than you do. What is it?', a: ['📛', 'Your name'], no: [['🧸', 'Your toys'], ['🛏️', 'Your bed']] },
    { id: 'echo', level: 12, q: 'I speak without a mouth, and hear without ears. I answer you from the hills. What am I?', a: ['⛰️', 'An echo'], no: [['📻', 'A radio'], ['🦜', 'A parrot']] },
    { id: 'silence', level: 12, q: 'What breaks as soon as you say its name?', a: ['🤫', 'Silence'], no: [['🥚', 'An egg'], ['🍽️', 'A plate']] },
  ];
  /** A riddle for a player's level that has not been asked lately ('seen': the ids asked before, newest last). */
  function riddleFor(level, seen, rng) {
    const R = typeof rng === 'function' ? rng : Math.random;
    const fits = RIDDLES.filter(r => r.level <= Math.max(3, level) && r.level >= Math.min(Math.max(3, level) - 4, 8));
    const pool = fits.length ? fits : RIDDLES.filter(r => r.level <= Math.max(3, level));
    const recent = new Set((seen || []).slice(-Math.max(0, pool.length - 2)));
    const fresh = pool.filter(r => !recent.has(r.id));
    const from = fresh.length ? fresh : pool;
    return from[Math.floor(R() * from.length)] || RIDDLES[0];
  }

  // ---- names for an agent: four at a time, made at random ----
  const NAMES = {
    title: ['Agent', 'Captain', 'Explorer', 'Ranger', 'Scout', 'Detective', 'Doctor', 'Admiral', 'Commander', 'Inspector'],
    first: ['Pip', 'Sprout', 'Biscuit', 'Pickle', 'Noodle', 'Wiggles', 'Sparks', 'Puddle', 'Moonbeam', 'Twig', 'Pebble', 'Bumble',
      'Zigzag', 'Comet', 'Skipper', 'Waffles', 'Tumble', 'Jellybean', 'Nugget', 'Sprinkles', 'Zoom', 'Toffee', 'Gizmo', 'Fizz'],
    surname: ['Muddyboots', 'Fuzzlebottom', 'Quickfoot', 'Starwhistle', 'Thistlewhistle', 'Puddlejump', 'Bramblesworth', 'Wobbleton',
      'Snickerdoodle', 'Moonwhistle', 'Tumbleweed', 'Fizzwick', 'Pocketwatch', 'Bigboots', 'Sparkletoes', 'Hopscotch'],
  };
  function nameIdeas(rng) {
    const R = typeof rng === 'function' ? rng : Math.random;
    const p = list => list[Math.floor(R() * list.length)];
    const ways = [
      () => `${p(NAMES.title)} ${p(NAMES.first)}`,
      () => `${p(NAMES.title)} ${p(NAMES.surname)}`,
      () => `${p(NAMES.first)} ${p(NAMES.surname)}`,
      () => `${p(NAMES.title)} ${p(NAMES.first)} ${p(NAMES.surname)}`,
    ];
    const out = [];
    for (let i = 0; out.length < 4 && i < 40; i++) {
      const name = ways[i % ways.length]();
      if (name.length <= 30 && !out.includes(name)) out.push(name);
    }
    return out;
  }

  // ---- an agent's level, from experience: level 2 at 25, 3 at 75, 4 at 150, 5 at 250... ----
  // A level is worth a hat, so it is earned: level 2 at 60, 3 at 180, 4 at 360, 5 at 600, 6 at 900.
  const xpFor = n => (n <= 1 ? 0 : 30 * (n - 1) * n);
  const levelAt = xp => { let n = 1; while (n < 99 && xpFor(n + 1) <= (Number(xp) || 0)) n += 1; return n; };
  /** The first agents were kept on an easier ladder (25, 75, 150, 250...): on this one they keep their level,
   *  and are as far along it. */
  function xpFromFirst(xp) {
    const old = n => (n <= 1 ? 0 : 25 * (n - 1) * n / 2);
    const had = Math.max(0, Number(xp) || 0);
    let n = 1;
    while (n < 99 && old(n + 1) <= had) n += 1;
    const along = (had - old(n)) / Math.max(1, old(n + 1) - old(n));
    return Math.round(xpFor(n) + along * (xpFor(n + 1) - xpFor(n)));
  }
  // what is worth experience
  const XP = { first: 20, helped: 10, meet: 25, favourite: 10, clue: 5, solved: 50, solvedLater: 25 };

  // ---- meeting a friend: what an agent can do, and how each friend takes it (kindness always works) ----
  const DEEDS = {
    wave: { icon: '👋', label: 'Wave hello', words: ['wave', 'waving', 'waved', 'hello', 'hi', 'hiya', 'hey', 'greet'] },
    bow: { icon: '🙇', label: 'Bow politely', words: ['bow', 'bowing', 'bowed', 'curtsy', 'curtsey', 'polite', 'politely'] },
    sing: { icon: '🎵', label: 'Sing a song', words: ['sing', 'singing', 'sang', 'song', 'songs', 'music', 'hum', 'humming', 'tune'] },
    snack: { icon: '🍪', label: 'Share a biscuit', words: ['biscuit', 'biscuits', 'cookie', 'cookies', 'snack', 'snacks', 'food', 'feed', 'share', 'give', 'treat', 'eat'] },
    dance: { icon: '💃', label: 'Do a dance', words: ['dance', 'dancing', 'danced', 'boogie', 'wiggle', 'spin', 'twirl', 'jig'] },
    joke: { icon: '😄', label: 'Tell a joke', words: ['joke', 'jokes', 'funny', 'laugh', 'silly', 'tickle'] },
  };

  // ---- the cast's voices. The professor speaks in the house's recorded voice; everybody else in this
  // screen's own: a woman's voice for a she, a man's for a he (where the screen's voices say which is
  // which), each a little higher or lower. The storyteller (a she) tells what happens. ----
  /** Friends who are a group, and are spoken of as one ('the Greys have joined'). */
  const PLURAL = ['littlemen', 'martians', 'greys', 'nordics', 'melonheads', 'nightcrawlers'];
  const VOICES = {
    storyteller: { who: 'she', pitch: 1.0, rate: 0.95 },
    nessie: { who: 'she', pitch: 1.12, rate: 0.97 },
    bigfoot: { who: 'he', pitch: 0.62, rate: 0.84 },
    mothman: { who: 'he', pitch: 0.95, rate: 0.9 },
    robodad: { who: 'robot', pitch: 0.2, rate: 1.05 },
    littlemen: { who: 'squeak', pitch: 1.75, rate: 1.15 },
    greys: { who: 'squeak', pitch: 1.3, rate: 0.82 },
    nordics: { who: 'she', pitch: 0.96, rate: 0.88 },
    raccoon: { who: 'squeak', pitch: 1.4, rate: 1.1 },
  };

  // ---- Chapter 1 ----
  const C1 = {
    id: 'c1', n: 1, title: 'The Case of the Missing Muffins', icon: '🧁',
    suspects: ['bigfoot', 'nessie', 'mothman', 'robodad'],
    home: 'treehouse',
    order: ['forest', 'lake', 'fair'],          // the adventures, one after the other; then everybody back at the clubhouse
    stops: {
      treehouse: { name: 'The Clubhouse', icon: '🏡', place: 'treehouse', when: 'afternoon', x: 300, y: 548 },
      forest: { name: "Bigfoot's Forest", icon: '🌲', place: 'forest', when: 'afternoon', x: 128, y: 366, friend: 'bigfoot', token: 'footprint' },
      lake: { name: 'The Misty Lake', icon: '🌊', place: 'lake', when: 'sunrise', x: 300, y: 160, friend: 'nessie', token: 'shell' },
      fair: { name: 'The Night Fair', icon: '🎡', place: 'fair', when: 'bedtime', x: 472, y: 366, friend: 'mothman', token: 'glowbadge' },
    },
    prologue: {
      first: "Now then, Agent {name}. Welcome to the clubhouse, the Society's very own treehouse.",
      again: "Oh, crumbs! Not again! Somebody has eaten my muffins AGAIN!",
      brief: [
        "Oh, crumbs! And I mean actual crumbs! Somebody has eaten my blueberry muffins. A whole plate of them!",
        "Last night, three friends of mine were about: Bigfoot in the forest, Nessie at the lake, and Mothman at the fair.",
        "Your mission: find them, make friends, and ask each one what they saw. A good detective listens.",
        "And keep an eye out for RoboDad. He thinks he is the greatest explorer in the world. He is not.",
      ],
      look: "But first, out with your magnifying glass. Look closely at the muffin plate.",
      off: "I shall be right here, on the walkie-talkie. Off you go, Agent! Over.",
    },
    quests: {
      forest: {
        arrive: "The forest! Tall trees, soft moss, and somewhere, a very shy Bigfoot. Over.",
        steps: [
          { id: 'read', mini: 'read', subject: 'letters', data: { sign: 'forest' },
            before: "The path splits here, Agent. Read the signposts to find the way to the creek.",
            after: "Well read! The creek is just ahead." },
          { id: 'bridge', mini: 'bridge', subject: 'science', data: { walker: 'bigfoot' },
            before: "Oh dear. The bridge over the creek has washed away, and Bigfoot lives on the other side!",
            after: "Now, where has Bigfoot got to? Let us cross over and find him." },
        ],
        meet: {
          peek: "Look, behind that tree! Bigfoot is peeking at you. He is terribly shy. How will you say hello?",
          favourite: 'bow',
          deeds: {
            wave: ["You give Bigfoot a friendly wave.", "Hello, small explorer. You found me."],
            bow: ["You bow politely. Bigfoot bows back, so low that he topples over into the moss!", "Oof! Nobody has ever bowed to me before. I like you."],
            sing: ["You sing a little song. Bigfoot hums along. He only knows one song, and it is mostly grunts.", "That was beautiful. I may cry."],
            snack: ["You share a biscuit. Bigfoot nibbles it very politely.", "Delicious. Do you have forty more?"],
            dance: ["You do a dance. Bigfoot joins in, and the ground shakes. The birds fly off in a fluster.", "I am a wonderful dancer. Everybody says so."],
            joke: ["You tell a joke. Bigfoot giggles a big, booming giggle.", "Why are my photos always blurry? Because I never sit still!"],
            other: ["Bigfoot tilts his big hairy head. He is not sure what that was, but he smiles anyway.", "You are a funny one. I like you."],
          },
          again: "You two have met before, in one of your photographs! Bigfoot remembers you.",
          tell: "Bigfoot says he saw something last night, near the clubhouse.",
          token: "Bigfoot gives you a plaster cast of his footprint. It is enormous.",
          bye: "Bigfoot will meet you at the clubhouse later. Back to the map, Agent!",
        },
      },
      lake: {
        arrive: "The lake. Still water, misty hills, and a very famous friend of mine somewhere underneath. Over.",
        steps: [
          { id: 'count', mini: 'count', subject: 'numbers', data: { things: 'bubbles' },
            before: "Nessie is hiding somewhere under the water. Her bubbles will give her away!",
            after: "There she is! Well, there her bubbles are." },
          { id: 'rescue', mini: 'rescue', subject: 'world', data: { problem: 'hat' },
            before: "But listen! Somebody is in a terrible flap out on the water.",
            after: "Here she comes, to say thank you!" },
        ],
        meet: {
          peek: "Nessie rises out of the water, wearing her hat at a jaunty angle. How will you greet her?",
          favourite: 'sing',
          deeds: {
            wave: ["You wave hello. Nessie waves back with her flipper, and splashes you a little.", "Oops! Sorry about the splash, darling."],
            bow: ["You bow politely. Nessie dips her long neck in a graceful bow.", "Charmed, I am sure."],
            sing: ["You sing a song. Nessie sings along in a voice like a foghorn, and every duck on the lake joins in!", "Oh, I do love a sing-song!"],
            snack: ["You share a biscuit. Nessie gobbles it in one gulp.", "Lovely. Do you have any fish-flavoured ones?"],
            dance: ["You do a dance. Nessie spins round and round in the water until she is quite dizzy.", "Whee! The whole lake is spinning!"],
            joke: ["You tell a joke. Nessie laughs so hard she makes waves. Actual waves.", "Stop, stop! My neck hurts from laughing!"],
            other: ["Nessie blinks her big eyes. She does not quite understand, but she smiles anyway.", "How very interesting, darling."],
          },
          again: "You two have met before, in one of your photographs! Nessie remembers you.",
          tell: "Nessie says she saw something last night, from the middle of the lake.",
          token: "Nessie gives you a shell from the bottom of the lake.",
          bye: "Nessie will swim along to the clubhouse later. Back to the map, Agent!",
        },
      },
      fair: {
        arrive: "The fair, at night. But all the lights are off, and the big wheel is dark. How gloomy. Over.",
        steps: [
          { id: 'science', mini: 'science', subject: 'science', data: { topic: 'light' },
            before: "Mothman loves lights more than anything. Let us learn a little about light first.",
            after: "Bright work, Agent!" },
          { id: 'circuit', mini: 'circuit', subject: 'science', data: { lights: 'fair' },
            before: "Now for the real thing. The fair's electrician has gone home for tea!",
            after: "Something is fluttering towards the lights. Look up!" },
        ],
        meet: {
          peek: "Something flutters down from the big wheel. Two glowing red eyes. It is Mothman! How will you say hello?",
          favourite: 'dance',
          deeds: {
            wave: ["You wave hello. Mothman waves both wings at once and nearly takes off by accident.", "Hello! Sorry. Wings."],
            bow: ["You bow politely. Mothman bows too, and his feelers wobble about.", "What lovely manners you have."],
            sing: ["You sing a song. Mothman hums a soft, buzzy tune, like a very polite fridge.", "Hmm hmm hmm. I know all the words. They are all hmm."],
            snack: ["You share a biscuit. Mothman nibbles the edge, then nibbles your sleeve, then says sorry.", "Sorry. Sleeves are tasty."],
            dance: ["You do a dance. Mothman dances in the twinkling lights, round and round the big wheel. What a show!", "Dancing in the lights is my favourite thing in the whole world!"],
            joke: ["You tell a joke. Mothman chuckles.", "What did the moth say to the lamp? You light up my life!"],
            other: ["Mothman's red eyes blink slowly. He is not sure what that was, but he smiles anyway.", "How mysterious. I like mysterious."],
          },
          again: "You two have met before, in one of your photographs! Mothman remembers you.",
          tell: "Mothman says he saw something last night, from up on the big wheel.",
          token: "Mothman gives you a badge that glows in the dark.",
          bye: "Mothman will flutter over to the clubhouse later. Back to the map, Agent!",
        },
      },
    },
    // a wise old tortoise sits on two of the roads with a riddle (the first time each is walked)
    riddles: { legs: ['lake', 'treehouse'], who: "A wise old tortoise is sitting in the middle of the path. He has a riddle for you!", gift: 'biscuit' },
    // RoboDad turns up on the way to the fair, boasts, and lets his clue slip
    robodad: {
      leg: 'fair',
      lines: [
        "Beep boop! It is I, RoboDad, the greatest explorer of all time!",
        "I have already solved the case. The muffin thief was a sandwich. Case closed. Beep.",
      ],
      prof: "A sandwich did not eat my muffins, RoboDad.",
      slip: "Fine. Then I shall tell you what my sensors saw. But only because I am generous.",
      bye: "Farewell! I must go and be magnificent somewhere else. Beep!",
    },
    finale: {
      arrive: "Splendid work, Agent {name}! Three new friends, and a notebook full of clues.",
      whistle: "Now we need everybody here. Play the Society's secret whistle to call them!",
      whistleDone: "Here they all come! And look who has invited himself. RoboDad, of course.",
      think: "Now, Agent. Look at your clues. Think carefully. Who ate my muffins?",
      solved: "Agent {name}, the whole Society is terribly proud of you.",
      reward: "For solving the case, the Society gives you a proper detective's cap!",
      party: "And look! I baked a fresh batch. Muffins for everybody! Even RoboDad, who cannot eat them.",
      tease: "But what is that strange glow over the mountains? Chapter two is ready when you are!",
    },
    end: { hat: 'deerstalker', item: 'muffin' },
  };

  // ---- Chapter 2: the Little Green Men's saucer has crashed in the desert, and its Glow Battery is gone ----
  const C2 = {
    id: 'c2', n: 2, title: 'The Lights Over the Mountains', icon: '🛸',
    tune: 'mothership', tuneButton: '🎵 The alien song ›',
    mapFirst: "This is the Society's star map. Tap the crash site to set off.",
    happen: {                                          // the road in this chapter: these as well as the usual ones
      lose: [
        { id: 'dustdevil', icon: '🌪️', say: "A little dust devil comes twirling down the path, round and round!", took: "It whirls your {thing} up into the sky and away!" },
        { id: 'jackrabbit', icon: '🐇', say: "A jackrabbit with enormous ears bounds over and peeks into your backpack.", took: "Boing! The jackrabbit bounces off with your {thing}!" },
      ],
      block: [
        { id: 'camel', icon: '🐪', say: "A sleepy camel is lying right across the path, chewing very, very slowly.",
          ways: [{ item: 'biscuit', say: "The camel sniffs your biscuit, gets up with a grumbly grunt, and wanders off after it." },
            { item: 'apple', say: "Crunch! The camel loves your apple so much that it gives you a bumpy ride on its hump." },
            { item: 'spacefood', say: "The camel slurps your space food, smiles a big toothy smile, and steps aside." },
            { item: 'translator', say: "Your star translator says please in Camel. The camel says, oh, why did you not say so, and gets up." },
            { friend: 'greys', say: "The Greys float the camel gently into the air, and set it down beside the path. It does not even wake up." }],
          other: { riddle: true, say: "The camel will move, if you can answer its riddle. It is a very clever camel." } },
        { id: 'crater', icon: '☄️', say: "Thump! A huge crater is right in the middle of the path, and it is ever so deep!",
          ways: [{ item: 'balloon', say: "You hold on to your balloon and float right over the crater!" },
            { item: 'saucer', say: "You hop on your toy flying saucer, and float across the crater. Bleep bloop!" },
            { friend: 'mothman', say: "Mothman flaps down, and carries you over the crater." }],
          other: { count: 'stones', show: '⚪', say: "Count the stones round the edge, and tiptoe your way round!" } },
        { id: 'sandstorm', icon: '🏜️', say: "A sandstorm! Sand is whirling everywhere, and you can hardly see a thing.",
          ways: [{ item: 'compass', say: "Your compass points the way, straight through the sandstorm." },
            { item: 'glowbattery', say: "Your glow battery shines through the sand like a little green lighthouse." },
            { item: 'umbrella', say: "You hide under your umbrella and walk on, while the sand goes pitter patter." },
            { friend: 'littlemen', say: "The Little Green Men float up and glow, and you follow their light through the sand." }],
          other: { riddle: true, say: "A wise old lizard knows the way. He will show you, if you answer his riddle." } },
        { id: 'cactus', icon: '🌵', say: "A great big prickly cactus is growing right across the path. Ouch!",
          ways: [{ item: 'balloon', say: "You float over the cactus on your balloon, holding your toes up high." },
            { item: 'beam', say: "You point your tractor beam, and float yourself right over the cactus. No ouch at all!" },
            { friend: 'bigfoot', say: "Bigfoot lifts you high over the cactus. He says ouch, ouch, ouch the whole way." }],
          other: { count: 'cactus flowers', show: '🌸', say: "Count the cactus flowers, and squeeze carefully round!" } },
      ],
      find: [
        { id: 'f-shootingstar', item: 'star', icon: '🌠', say: "A shooting star lands with a soft plink at your feet. It is a gold star!" },
        { id: 'f-spacefood', item: 'spacefood', icon: '🥫', say: "A pouch of space food, dropped by an astronaut! A hungry animal would love it." },
        { id: 'f-desertclover', item: 'clover', icon: '🍀', say: "A lucky clover, growing in the desert? Now that is lucky!" },
        { id: 'f-skyballoon', item: 'balloon', icon: '🎈', say: "A runaway party balloon drifts down out of the night sky. Grab it!" },
      ],
    },
    mapNext: { desert: "Tap the crash site to set off.", mountain: "The Glowing Mountain is next. Tap it!", moon: "To the launch pad! Tap the rocket.", treehouse: "Back to the clubhouse! Everybody is waiting." },
    suspects: ['greys', 'nordics', 'raccoon', 'robodad'],
    sources: ['scene', 'littlemen', 'greys', 'nordics', 'robodad'],
    crime: 'battery',
    party: ['littlemen', 'greys', 'nordics', 'raccoon', 'robodad'],
    home: 'treehouse',
    order: ['desert', 'mountain', 'moon'],
    map: 'c2',
    routes: {
      'treehouse>desert': 'M300 548 C 230 540 150 470 128 366',
      'desert>mountain': 'M128 366 C 120 280 200 190 300 160',
      'mountain>moon': 'M300 160 C 400 190 470 270 472 366',
      'moon>treehouse': 'M472 366 C 460 460 380 540 300 548',
    },
    stops: {
      treehouse: { name: 'The Clubhouse', icon: '🏡', place: 'treehouse', when: 'bedtime', x: 300, y: 548 },
      desert: { name: 'The Crash Site', icon: '🛸', place: 'desert', when: 'sunset', x: 128, y: 366, friend: 'littlemen', token: 'saucer' },
      mountain: { name: 'The Glowing Mountain', icon: '⛰️', place: 'mountain', when: 'starry', x: 300, y: 160, friend: 'greys', token: 'beam' },
      moon: { name: 'To the Moon!', icon: '🚀', place: 'moon', when: 'midnight', x: 472, y: 366, friend: 'nordics', token: 'translator' },
    },
    prologue: {
      first: "Agent {name}! Thank goodness you are here. Do you remember that strange glow over the mountains?",
      again: "Oh no! The Little Green Men have lost their Glow Battery AGAIN!",
      brief: [
        "It was a flying saucer! The Little Green Men have crash-landed in the desert, and now they cannot get home.",
        "Somebody has taken the Glow Battery out of their saucer. Without it, the saucer will not fly.",
        "Four suspects were about last night: the Greys, the Nordics, a cheeky raccoon who loves shiny things, and RoboDad. Of course.",
      ],
      look: "They radioed this photograph of the battery box. Out with your magnifying glass, and look closely.",
      off: "Find the Little Green Men first, at the crash site. I shall be on the walkie-talkie. Over!",
    },
    quests: {
      desert: {
        arrive: "The crash site! A flying saucer is stuck nose first in the sand, and it is still fizzing. Over.",
        steps: [
          { id: 'read', mini: 'read', subject: 'letters', data: { sign: 'desert' },
            before: "The desert all looks the same. Read the signposts to find the saucer!",
            after: "There it is! What a crash. Over." },
          { id: 'rescue', mini: 'rescue', subject: 'world', data: { problem: 'ledge' },
            before: "Listen! A tiny voice is calling from up on that big rock.",
            after: "Saved! The little alien is safe and sound, and very grateful." },
        ],
        meet: {
          peek: "Lots of little silver faces peek out of the saucer, with big pointy ears and glowing eyes. How will you say hello?",
          favourite: 'dance',
          deeds: {
            wave: ["You wave hello. The Little Green Men wave back with all of their hands at once.", "Bleep bloop! That means hello!"],
            bow: ["You bow politely. The Little Green Men bow so low that they float upside down.", "Bleep! We do not know which way is up."],
            sing: ["You sing a song. The Little Green Men hum along through their noses. It sounds like a kazoo band.", "Bloop bloop! Again! Again!"],
            snack: ["You share a biscuit. The Little Green Men have never seen a biscuit, so they try wearing it as a hat.", "Bleep! Delicious hat!"],
            dance: ["You do a dance. The Little Green Men float up and dance in the air, glowing every colour of the rainbow!", "Bleep bloop! A disco! We love a disco!"],
            joke: ["You tell a joke. The Little Green Men laugh so hard that their big ears flap.", "Why did the alien go to the doctor? It was feeling a little spaced out! Bloop!"],
            other: ["The Little Green Men tilt their heads, and their ears wobble. Then they all clap anyway.", "Bleep? Bloop!"],
          },
          again: "You have met the Little Green Men before, in one of your photographs! They remember you.",
          tell: "The Little Green Men say they saw something last night, when the battery went.",
          token: "They give you a toy flying saucer. It really floats!",
          bye: "Next, the Glowing Mountain, where something is signalling. Back to the map, Agent!",
        },
      },
      mountain: {
        arrive: "The Glowing Mountain. Up at the very top, something is blinking on and off. Over.",
        steps: [
          { id: 'stars', mini: 'science', subject: 'science', data: { topic: 'stars' },
            before: "The Greys say they come from a faraway star called Zeta Reticuli. On the way up, let us learn about the stars!",
            after: "Star-tastic, Agent! Nearly at the top. Over." },
          { id: 'circuit', mini: 'circuit', subject: 'science', data: { lights: 'beacon' },
            before: "The Greys' signal beacon has gone dark. They cannot call home to their star!",
            after: "The beacon is shining again! Something is coming down the mountain." },
        ],
        meet: {
          peek: "Small grey visitors with great big black eyes peek out from behind the beacon. How will you say hello?",
          favourite: 'sing',
          deeds: {
            wave: ["You wave hello. The Greys wave back very slowly, all at exactly the same time.", "Greetings, Earth friend. We are waving. Is this correct?"],
            bow: ["You bow politely. The Greys bow too, and their big heads wobble.", "A bow! How elegant. We shall bow back."],
            sing: ["You sing a song. The Greys close their big black eyes and hum along, perfectly in tune.", "Beautiful! Music sounds the same all over the galaxy."],
            snack: ["You share a biscuit. The Greys have never tasted one, and their big eyes grow even bigger.", "Crunchy! We must take the recipe home."],
            dance: ["You do a dance. The Greys try it too, very carefully, as if they were reading the instructions.", "Step, step, wiggle. We are dancing. Is this correct?"],
            joke: ["You tell a joke. The Greys think about it for a very long time, and then all laugh at once.", "Why did the star go to school? To get a little brighter! Ha. Ha. Ha."],
            other: ["The Greys tilt their big heads, and blink their big black eyes. Then they give you a thumbs up.", "Interesting. Very interesting."],
          },
          again: "You have met the Greys before, in one of your photographs! They remember you.",
          tell: "The Greys say they saw something last night, from up on the mountain.",
          token: "They give you a little tractor beam. Point it, and heavy things float!",
          bye: "Now, the Moon! You will need a rocket for that. Back to the map, Agent!",
        },
      },
      moon: {
        arrive: "The launch pad! Stars everywhere, and the Moon is big and bright tonight. Over.",
        arriveLater: "Back on the Moon! Mind the craters. Over.",
        arriveScene: { place: 'desert', when: 'starry', friend: '' },
        steps: [
          { id: 'countdown', mini: 'countdown', subject: 'numbers', data: { kind: 'auto', theme: 'launch' }, scene: { place: 'desert', when: 'starry', friend: '' },
            before: "Mission Control here! Before lift-off, answer three questions, quick as a countdown!",
            after: "All systems go! Now, let us build your rocket." },
          { id: 'rocket', mini: 'rocket', subject: 'science', data: { to: 'moon' }, scene: { place: 'desert', when: 'starry', friend: '' },
            before: "To reach the Moon, you need a rocket. Time to build one!",
            after: "Touchdown on the Moon! One small step for an agent. Over." },
          { id: 'planets', mini: 'science', subject: 'science', data: { topic: 'planets' },
            before: "Look! From the Moon you can see the whole Earth. Let us learn about the planets.",
            after: "Out of this world, Agent!" },
        ],
        meet: {
          peek: "Tall visitors in shiny silver suits, with long golden hair, step out from behind a crater. How will you say hello?",
          favourite: 'bow',
          deeds: {
            wave: ["You wave hello. The Nordics wave back, ever so gracefully.", "Hello, little traveller. Welcome to the Moon."],
            bow: ["You bow politely. The Nordics bow back, and their golden hair floats up in the low gravity.", "Such good manners! You would be welcome on any star."],
            sing: ["You sing a song. The Nordics join in, and their voices ring out like little bells.", "What a lovely song. We shall sing it all the way home."],
            snack: ["You share a biscuit. The Nordics break it into tiny pieces, so that everybody gets some.", "Sharing makes everything taste better."],
            dance: ["You do a dance. On the Moon, every hop is a giant hop! You all bounce sky high.", "Wheee! Low gravity is the best kind of gravity!"],
            joke: ["You tell a joke. The Nordics laugh so hard that they float up off the ground.", "How do you get a baby astronaut to sleep? You rock-et!"],
            other: ["The Nordics smile kindly, and nod as if they understand completely.", "Every world has its own ways. We like yours."],
          },
          again: "You have met the Nordics before, in one of your photographs! They remember you.",
          tell: "The Nordics say they saw something last night, from up on the Moon.",
          token: "They give you a star translator. With it, you can talk to any animal!",
          bye: "Back to Earth! Everybody is meeting at the clubhouse. Back to the map, Agent!",
        },
      },
    },
    riddles: { legs: ['moon', 'treehouse'], who: "A wise old tortoise is sitting in the middle of the path. He has a riddle for you!", gift: 'biscuit' },
    robodad: {
      leg: 'mountain',
      lines: [
        "Beep boop! It is I, RoboDad, the greatest space explorer in the galaxy!",
        "I have built the fastest rocket ever. It runs on batteries. Very shiny batteries. Beep.",
      ],
      prof: "RoboDad, where exactly did you get those shiny batteries?",
      slip: "From the shop! But I shall tell you what my space sensors saw. Only because I am generous.",
      bye: "Farewell! I must go and be magnificent in outer space. Beep!",
    },
    finale: {
      arrive: "Splendid work, Agent {name}! Three new friends from outer space, and a notebook full of clues.",
      whistle: "Now play the alien song, to call the mothership down to the clubhouse!",
      whistleDone: "Here comes the mothership! And everybody is here. Even the raccoon. Even RoboDad.",
      think: "Now, Agent. Look at your clues. Who took the Glow Battery?",
      solved: "Agent {name}, the whole galaxy is proud of you.",
      reward: "For solving the case, the Society gives you a proper space helmet!",
      party: "The battery is back! The saucer glows, the Little Green Men wave, and off they zoom into the stars.",
      tease: "But who has checked in at that spooky old hotel on the hill? A mystery for another day. Chapter three is coming soon!",
    },
    end: { hat: 'astro', item: 'glowbattery' },
  };

  /** The challenges of a chapter, in order: each with its stop and its key in the save ('c1-forest-read'). */
  function challengesOf(ch) {
    const out = [];
    ch.order.forEach(stop => (ch.quests[stop].steps || []).forEach(step => out.push(Object.assign({ stop, key: `${ch.id}-${stop}-${step.id}` }, step))));
    out.push({ stop: ch.home, key: `${ch.id}-finale-whistle`, id: 'whistle', mini: 'tune', subject: 'world', data: { tune: ch.tune || 'whistle' } });
    out.push({ stop: ch.home, key: `${ch.id}-finale-accuse`, id: 'accuse', mini: 'whodunit', subject: 'letters' });
    return out;
  }

  return {
    PLURAL, SAYS, HATS, STARTER_HATS, LEVEL_HATS, drawHat, ITEMS, STARTER_ITEMS, NAMES, nameIdeas, levelAt, xpFor, xpFromFirst, XP, DEEDS, VOICES,
    RACCOON, LOSE, RIDDLES, riddleFor, SIDE, USED, ducklings, BANDS, BAND_HEAD, bandFor, HAPPEN, happening, LOST_WHERE, LOST_NONE,
    CHAPTERS: { 1: C1, 2: C2 }, LAST: 2, challengesOf,
  };
})();
if (typeof window !== 'undefined') window.QuestBook = QuestBook;
