/* Cryptid Quest: the chapters (what happens where, what is said, found and won), and the things an agent
 * can own (hats, the backpack's things). The expedition itself (quest.js) plays whatever is written here,
 * so a new chapter is mostly a new file that adds itself (questch1.js, questch2.js, ...).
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
    mapChoose: "Where to next, Agent? {places} are waiting for you. You choose!",
    arrive: "Here we are, Agent. Eyes and ears open!",
    stageDone: "Well done, Agent! Back to the map.",
    visitQuiet: "All is calm here now, thanks to you.",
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
  const XP = { first: 20, helped: 10, meet: 25, stage: 15, choice: 5, encounter: 15, favourite: 10, clue: 5, solved: 50, solvedLater: 25 };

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
  // what the two who are not in the cast can do (the cast's own are in cryptidfriends.js)
  const TRAITS = { raccoon: ['paws', 'tiny', 'hide'], robodad: ['fix', 'strong', 'glow', 'zap'] };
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

  // ---- the chapters: each one in a file of its own (questch1.js, questch2.js, ...) that adds itself ----
  const CHAPTERS = {};
  /** A chapter adds itself: its number is its place (a chapter added again under the same number replaces it). */
  function addChapter(ch) {
    if (!ch || typeof ch !== 'object' || !ch.id || !(Number(ch.n) >= 1)) throw new Error('A chapter needs an id and a number.');
    CHAPTERS[Number(ch.n)] = whole(ch);
    return ch;
  }
  /** A chapter as the expedition plays it. Its places are `sites`, each with `stages` played one after another
   *  (see docs/QUEST.md, "Writing a chapter"). A chapter written the first way (`order` and `quests`: one stop
   *  after another, each with its steps and its friend to meet) becomes one stage at each stop, each opening once
   *  the stop before it is done, as it always did. */
  function whole(ch) {
    ch.home = ch.home || 'treehouse';
    if (!ch.sites) {
      ch.sites = {};
      (ch.order || []).forEach((stop, i) => {
        const q = (ch.quests || {})[stop] || {};
        ch.sites[stop] = { stages: [Object.assign({ id: 's1', needs: i ? [`${ch.order[i - 1]}.s1`] : [] }, q)] };
      });
    }
    ch.order = Array.isArray(ch.order) && ch.order.length ? ch.order.filter(id => ch.sites[id]) : Object.keys(ch.sites);
    Object.keys(ch.sites).forEach(id => {
      const site = ch.sites[id];
      site.id = id;
      site.stages = Array.isArray(site.stages) ? site.stages : [];
      site.stages.forEach((st, i) => {
        st.id = st.id || 's' + (i + 1);
        st.steps = Array.isArray(st.steps) ? st.steps : [];
        if (st.needs === undefined) st.needs = [];               // (a site's stages come one after another anyway)
      });
    });
    ch.crimes = Array.isArray(ch.crimes) && ch.crimes.length ? ch.crimes.slice() : [ch.crime || 'muffins'];
    return ch;
  }
  /** The last chapter there is. */
  const lastChapter = () => Math.max(0, ...Object.keys(CHAPTERS).map(Number));

  /** The challenges of a chapter, in order: each with its stop and its key in the save ('c1-forest-read'). */
  function challengesOf(ch) {
    const out = [];
    (ch.order || []).forEach(stop => (((ch.sites || {})[stop] || {}).stages || []).forEach(st => (st.steps || []).forEach(step => {
      if (step.mini) out.push(Object.assign({ stop, stage: st.id, key: st.id === 's1' ? `${ch.id}-${stop}-${step.id}` : `${ch.id}-${stop}-${st.id}-${step.id}` }, step));
    })));
    out.push({ stop: ch.home, key: `${ch.id}-finale-whistle`, id: 'whistle', mini: 'tune', subject: 'world', data: { tune: ch.tune || 'whistle' } });
    out.push({ stop: ch.home, key: `${ch.id}-finale-accuse`, id: 'accuse', mini: 'whodunit', subject: 'letters' });
    return out;
  }

  return {
    PLURAL, SAYS, HATS, STARTER_HATS, LEVEL_HATS, drawHat, ITEMS, STARTER_ITEMS, NAMES, nameIdeas, levelAt, xpFor, xpFromFirst, XP, DEEDS, VOICES,
    RACCOON, LOSE, RIDDLES, riddleFor, SIDE, USED, ducklings, BANDS, BAND_HEAD, bandFor, HAPPEN, happening, LOST_WHERE, LOST_NONE,
    CHAPTERS, addChapter, shape: whole, get LAST() { return lastChapter(); }, challengesOf, TRAITS,
  };
})();
if (typeof window !== 'undefined') window.QuestBook = QuestBook;
