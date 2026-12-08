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
    hello: "{Ah, a visitor!|Good heavens, a new face!|Well, hello there!} I am Professor Sasquatch. No relation. {The Cryptid Society is looking for a brave new field agent. Could it be you?|Fancy joining the Cryptid Society as a field agent?|The Society needs a brave new field agent. Is it you?}",
    back: "{Welcome back|Hello again|Good to see you|Splendid to see you}, Agent {name}! {The case is waiting for you.|Shall we carry on?|Where were we?|Adventure awaits!}",
    done: "{Agent {name}!|Ah, {name}, our finest detective.|Well, well, Agent {name}.|Hello, Agent {name}!} {The case is closed, but a field agent's work is never done.|Fancy solving it all over again?|Shall we crack it once more?}",
    draw: "Every field agent needs a portrait for the Society's wall. {Draw your hero!|Draw your hero, please!|Time to draw your hero!} {It can be you, or anyone you like.|Anyone you like, even you.|Make it anyone you like.}",
    drawn: "{Marvellous!|Splendid!|Magnificent!|Oh, bravo!} {A true explorer if ever I saw one.|Now that is a face the Society can trust.|I shall hang it in the clubhouse at once.}",
    empty: "{The page is empty, Agent!|Not a single line yet, Agent!|Nothing on the page yet!} {Draw your hero first.|A quick drawing first, please.|Draw something first, please.}",
    name: "{And what shall we call you, Agent?|Now, what shall we call you?|And your name, Agent?|What name shall we write in the big book?}",
    moreNames: "{How about one of these?|More names, fresh from the Society's big book.|Let me think. Perhaps one of these?|Here are a few more.|Hmm. What about these?}",
    named: "{Agent {name}.|{name}!|Well, {name}!} {It has a lovely ring to it.|Write it in the big book at once.|A name for the history books.|Splendid choice.}",
    hat: "{No explorer goes anywhere without a proper hat.|Every agent needs a proper hat.|A field agent is nothing without a hat.} {Pick one!|Choose one!|Which one will it be?}",
    hatOn: "{Very dashing.|Oh, that suits you.|Now you look like a real field agent.|How smart!|Simply splendid.|Most distinguished.}{| You look marvellous.| I approve!}",
    kit: "Here is your field kit: a magnifying glass, a notebook for clues, and a torch for dark places. {Off you go!|Ready for anything!|Every agent needs one.}",
    listening: "{I am listening.|I am all ears.|Go on, I am listening.}",
    heardName: "{Did you say {name}?|Was that {name}?|I heard {name}. Is that right?}",
    heardNone: "{I did not quite catch that.|Sorry, I missed that.|Pardon?} {Try again, a little louder.|Once more, a bit louder.|Say it again, nice and clear.}",
    nameNo: "{Hmm, that one is not in the Society's big book.|The big book does not have that one.|Oh, that name will not do.} {Try another.|Try a different one.|Let us try another.}",
    micOff: "{My ears are not working on this screen.|The microphone is asleep on this screen.|Hmm, I cannot hear on this screen.} {Pick one instead.|Tap one instead.|Choose one instead, please.}",
    ownNo: "{Hmm, the big book will not take that one.|That one will not go in the big book.|The big book says no to that one.} Try another.",
    map: "{Where to next, Agent?|Tap where you want to go.|The map awaits, Agent.|Where shall we explore?|Pick a place on the map.|Off we go! Where to?}{| Adventure is calling.| The Society is counting on you.}",
    mapFirst: "This is the Society's map. {Tap the forest to set off.|Tap the forest, and off we go!|Our first stop is the forest. Tap it!}",
    mapNext: { forest: "{Tap the forest to set off.|The forest first. Tap it!|Off to the forest! Tap it.}", lake: "{The lake is next. Tap it!|Now the lake. Tap it!|On to the misty lake. Tap it!}", fair: "{On to the fair. Tap it!|The night fair is next. Tap it!|Now the fair! Tap it.}", treehouse: "{Back to the clubhouse!|To the clubhouse!|Home to the clubhouse!} {Everybody is waiting.|The whole gang is waiting.|Everyone is there already.}" },
    mapDone: "{Every place on the map, visited.|You have been everywhere on the map!|Not one place left unexplored!} {What an explorer!|Splendid work!|Bravo, Agent!}",
    mapChoose: "{Where to next, Agent?|Which way, Agent?|Your choice, Agent!} {places} {are waiting for you.|are open now.|are all ready to explore.} {You choose!|Pick one!|Off we go!}",
    arrive: "{Here we are, Agent.|We have arrived, Agent.|And here we are!|At last, Agent!} {Eyes and ears open!|Keep a sharp lookout.|Let us have a look around.}",
    stageDone: "{Well done, Agent!|Splendid work, Agent!|Bravo, Agent!|Top notch, Agent!} {Back to the map.|To the map we go.|Now, back to the map.}",
    visitQuiet: "{All is calm here now, thanks to you.|It is peaceful here now, thanks to you.|Everything is quiet here now.}{| What a difference you made.| Splendid.}",
    locked: "{Not yet, Agent.|Patience, Agent.|Not just yet.} {One adventure at a time.|That place is not ready for us.|We have other things to do first.}",
    visit: "{friend} {waves at you|gives you a big wave|waves hello}. {You are old friends now.|Good to see you again!|Friends for life.}",
    roll: "{Roll the dice of destiny!|Every explorer needs a little luck.|Feeling lucky?|Time for the dice of destiny!} {Tap it!|Tap the dice!|Give it a tap!}",
    clue: "{Into the notebook it goes!|A clue! Write that down, Agent.|Interesting. Very interesting.|Now that is a clue!|Excellent detective work.|Write that down, quick!}{| Most curious.| Well spotted.}",
    joins: "{friend} {has joined your expedition!|is coming with you!|joins your team!}{| Hooray!| Welcome aboard!}",
    joinsMany: "{friend} {have joined your expedition!|are coming with you!|join your team!}{| Hooray!| Welcome aboard!}",
    visitMany: "{friend} {wave at you|give you a big wave|wave hello}. {You are old friends now.|Good to see you again!|Friends for life.}",
    nextUp: "Agent {name}! {A brand new case has just come in.|Something new has happened.|There is news from the Society.} Chapter {n} is ready when you are!",
    chapters: "{Which chapter shall we play again, Agent?|Pick a chapter to play again.|Which one shall we play again?} It starts from the very beginning.",
    levelUp: "{Agent level {n}!|Level {n}!|Hooray, level {n}!} {The Society is terribly proud of you.|Your hat is practically glowing with pride.|What a field agent you are!|Onward and upward!}",
    newHat: "{And you have earned a new hat|A new hat for you|And here is a new hat}: {hat}!",
    backpack: "{Your backpack.|Here is your backpack.|Your trusty backpack.} Tap anything to hear what it is.",
    notebook: "{Your notebook.|Here is your notebook.|Your trusty notebook.} Tap a clue to hear it again.",
    clubhouse: "{The clubhouse wall|The Society's wall of fame|Our clubhouse wall}: every field agent of the Society.",
    deed: "{Or tap the microphone, and tell me what you do.|Or tap the microphone and say what you do.|Or tell me with the microphone.}",
    saved: "{All saved!|Saved and safe!|All tucked away!} {Your agent will be right here, waiting, next time.|Your agent will wait right here for you.|See you next time, Agent.}",
    savedFor: "{Saved to {player}.|Filed under {player}.|Kept for {player}.} Choose {player} on the games page to carry on.",
    saveTo: "{Whose agent is this?|Who does this agent belong to?|Whose is this agent?} Tap their name, and I shall file it under it.",
    taken: "{player} has an agent already. {Tap again to put this one in its place.|Tap once more to put this one in its place.|Tap again, and this one takes its place.}",
    riddleRight: "{Correct!|Right first time!|That is it!|Spot on!} {What a clever agent.|Brilliant.|Splendid thinking.|Sharp as a tack!}",
    riddleWrong: "{Not quite.|Hmm, no.|Close, but no.|Oh, not that one.} {Have another think!|Try again!|Think again!}",
    riddleHint: "{Here is a clue.|A little help.|Let me help.} The answer is shining.",
    lostFound: "{The cheeky raccoon is here with your things.|Look, the raccoon has your things.|The raccoon is minding your lost things.} Answer his riddle, and he will give one back.",
    lostNone: "{The Lost and Found is empty.|Nothing in the Lost and Found!|The Lost and Found has nothing of yours.} Everything is safe in your backpack.",
    sample: "{This is how I sound.|Hear how I sound.|This is my voice.} Rather distinguished, I think.",
    choose: "{What shall we do, Agent?|What do you think, Agent?|Your choice, Agent!|Hmm. What now?} {You decide.|Pick one.|Tap one.}",
    encounter: "{Look!|Goodness!|Well, I never!|Oh, my!} {It is {who}.|Here comes {who}.|{who} is here.} {What shall we do?|How can we help?|Now what, Agent?}",
    castAgain: "{It is|Here is|Look, it is} {who}{| again}, from {where}.",
    notYet: "{Not yet.|Not this time.|Maybe later.}",
    workshop: "{Good heavens,|Oh, crumbs,|Well, well,} this one is still being built in the Society's workshop. {Shall we carry on?|Let us carry on, shall we?|On we go!}",
    wantFriend: "{friend} {could help.|would know what to do.|could sort this out.}",
    wantItem: "{It needs: {item}.|You need: {item}.|What would help: {item}.}",
    herSample: "{Hello!|Hello there!|Hi!} I am the storyteller. I tell you what happens on your adventure.",
  };

  // ---- hats: drawn, so that they look the same on every screen. Each is drawn about 32 units wide, its
  // brim at 0 and its middle at 0 (up is minus), in a drawing's own units (a drawing is 100 high). ----
  const HATS = {
    pith: { name: 'Explorer helmet', say: "{An|Ah, an|Ooh, an} explorer helmet, the proper thing for the jungle." },
    beanie: { name: 'Woolly beanie', say: "{A|Ah, a|Ooh, a} woolly beanie with a bobble. Very cosy." },
    tophat: { name: 'Top hat', say: "{A|Ah, a|Ooh, a} top hat, for a very posh explorer." },
    propeller: { name: 'Propeller cap', say: "{A|Ah, a|Ooh, a} propeller cap. It spins round and round." },
    wizard: { name: 'Wizard hat', say: "{A|Ah, a|Ooh, a} wizard hat, covered in stars." },
    pirate: { name: 'Pirate hat', say: "{A|Ah, a|Ooh, a} pirate hat. Arr!" },
    crown: { name: 'Crown', say: "{A|Ah, a|Ooh, a} golden crown, fit for a king or a queen." },
    cowboy: { name: 'Cowboy hat', say: "{A|Ah, a|Ooh, a} cowboy hat, for riding the range." },
    viking: { name: 'Viking helmet', say: "{A|Ah, a|Ooh, a} viking helmet with two big horns." },
    chef: { name: "Chef's hat", say: "{A|Ah, a|Ooh, a} chef's hat, for baking muffins." },
    party: { name: 'Party hat', say: "{A|Ah, a|Ooh, a} party hat. Every day is a party!" },
    deerstalker: { name: "Detective's cap", say: "{A|Ah, a|Ooh, a} detective's cap, for an agent who has solved a case." },
    astro: { name: 'Space helmet', say: "{A|Ah, a|Ooh, a} space helmet, for an agent who has been to the Moon and back." },
  };
  const STARTER_HATS = ['pith', 'beanie', 'tophat'];
  const LEVEL_HATS = ['propeller', 'wizard', 'pirate', 'crown', 'cowboy', 'viking', 'chef', 'party'];      // one at each level from 2

  function drawHat(c, id, t) {
    const T = Number(t) || 0;
    const own = HATS[id] && typeof HATS[id].draw === 'function' ? HATS[id].draw : null;      // a chapter's own hat draws itself
    if (own) { c.save(); try { own(c, T); } catch (e) { /* a hat that cannot be drawn is not drawn */ } finally { c.restore(); } return; }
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
    glass: { icon: '🔍', name: 'Magnifying glass', say: "{A|Ah, a|Ooh, a} magnifying glass, for looking at tiny things very closely." },
    notebook: { icon: '📓', name: 'Field notebook', say: "{Your|Ah, your|Ooh, your} field notebook. Every clue you find is written in here." },
    torch: { icon: '🔦', name: 'Torch', say: "{A|Ah, a|Ooh, a} torch. It lights up dark tunnels and thick fog, and you keep it.", use: 'Lights dark places', keep: true },
    apple: { icon: '🍎', name: 'Apple', say: "{A|Ah, a|Ooh, a} crunchy apple. A hungry animal would love it.", use: 'Feed a hungry animal' },
    honey: { icon: '🍯', name: 'Honey', say: "{A|Ah, a|Ooh, a} pot of honey. Bees and sleepy animals adore it.", use: 'Bees love it' },
    key: { icon: '🗝️', name: 'Old key', say: "{An|Ah, an|Ooh, an} old key. It opens a locked gate, or a treasure chest.", use: 'Opens a lock' },
    umbrella: { icon: '☂️', name: 'Umbrella', say: "{An|Ah, an|Ooh, an} umbrella. It keeps the rain off, and you keep it.", use: 'Keeps the rain off', keep: true },
    balloon: { icon: '🎈', name: 'Balloon', say: "{A|Ah, a|Ooh, a} big balloon. Hold on tight and float over a river or a fallen tree.", use: 'Float over a river' },
    biscuit: { icon: '🍪', name: 'Biscuit', say: "{A|Ah, a|Ooh, a} biscuit. Feed it to a hungry animal, or share it with a friend you meet.", use: 'Feed an animal, or share it' },
    clover: { icon: '🍀', name: 'Lucky clover', say: "{A|Ah, a|Ooh, a} lucky clover. Use it to roll the dice of destiny again.", use: 'Roll the dice again' },
    ticket: { icon: '🎟️', name: 'Tunnel ticket', say: "{A|Ah, a|Ooh, a} secret tunnel ticket. Use it to skip one challenge, whenever you like.", use: 'Skips a challenge' },
    acorn: { icon: '🌰', name: 'Shiny acorn', say: "{A|Ah, a|Ooh, a} shiny acorn. A squirrel would swap a lot for this.", use: 'A squirrel would swap it' },
    star: { icon: '⭐', name: 'Gold star', say: "{A|Ah, a|Ooh, a} gold star. Use it on the map to fast travel straight to a place.", use: 'Fast travel' },
    sock: { icon: '🧦', name: 'Odd sock', say: "{An|Ah, an|Ooh, an} odd sock. Whose is it? Possibly RoboDad has lost one.", use: 'Somebody is missing it' },
    compass: { icon: '🧭', name: 'Compass', say: "{A|Ah, a|Ooh, a} compass. It finds the way through fog, and you keep it.", use: 'Finds the way in fog', keep: true },
    footprint: { icon: '👣', name: "Bigfoot's footprint", say: "{A|Ah, a|Ooh, a} plaster cast of Bigfoot's footprint. It is enormous." },
    shell: { icon: '🐚', name: "Nessie's shell", say: "{A|Ah, a|Ooh, a} shell from the bottom of the lake, from Nessie herself." },
    glowbadge: { icon: '🌟', name: "Mothman's badge", say: "{A|Ah, a|Ooh, a} glow in the dark badge from Mothman. It shines at night." },
    muffin: { icon: '🧁', name: 'Blueberry muffin', say: "{One|Ah, one|Ooh, one} of the professor's blueberry muffins, for closing the case." },
    saucer: { icon: '🛸', name: 'Toy flying saucer', say: "{A|Ah, a|Ooh, a} toy flying saucer from the Little Green Men. It really floats, and you keep it.", use: 'Float over a river', keep: true },
    beam: { icon: '🧲', name: 'Tractor beam', say: "{A|Ah, a|Ooh, a} little tractor beam from the Greys. Point it, and heavy things float out of the way. You keep it.", use: 'Lift heavy things away', keep: true },
    translator: { icon: '📟', name: 'Star translator', say: "{A|Ah, a|Ooh, a} star translator from the Nordics. With it, you can talk to any animal at all. You keep it.", use: 'Talk to any animal', keep: true },
    spacefood: { icon: '🥫', name: 'Space food', say: "{A|Ah, a|Ooh, a} pouch of space food, like astronauts eat. A hungry animal would love it.", use: 'Feed a hungry animal' },
    glowbattery: { icon: '🔋', name: 'Glow battery', say: "{A|Ah, a|Ooh, a} spare glow battery from the Little Green Men. It lights up dark places, and you keep it.", use: 'Lights dark places', keep: true },
  };
  const STARTER_ITEMS = ['glass', 'notebook', 'torch'];

  // The dice pick a band; the band, one of its happenings, not one had lately.
  const BANDS = [[1, 3, 'lose'], [4, 8, 'block'], [9, 13, 'side'], [14, 19, 'find'], [20, 99, 'hat']];
  const BAND_HEAD = { lose: ['Uh-oh!', '😱'], block: ['Something in the way!', '🚧'], side: ['A side quest!', '🗺️'], find: ['A lucky find!', '🎁'], hat: ['A perfect twenty!', '🎉'] };
  const bandFor = total => (BANDS.find(([lo, hi]) => total >= lo && total <= hi) || BANDS[0])[2];
  const LOST_WHERE = "It ended up in the Lost and Found. {Answer a riddle there to win it back.|A riddle there will win it back.|Solve a riddle there to get it back.}";
  const LOST_NONE = "{Luckily,|Phew,|Lucky for you,} there was nothing for it to take.";
  const HAPPEN = {
    lose: [
      { id: 'wind', icon: '💨', say: "{Whoosh!|Swoosh!|Whoo!} A gust of wind whips through your backpack!{| Oh my!| Goodness!}", took: "The wind whisks your {thing} away!{| Oh, bother.| Dear me.}" },
      { id: 'squirrel', icon: '🐿️', say: "A sneaky squirrel scampers up your leg and into your backpack!{| Oh my!| Goodness!}", took: "The squirrel runs off with your {thing}!{| Oh, bother.| Dear me.}" },
      { id: 'holes', icon: '🎒', say: "{Oh no!|Oh dear!|Uh-oh!} There is a hole in the bottom of your backpack!{| Oh my!| Goodness!}", took: "Your {thing} drops out through the hole!{| Oh, bother.| Dear me.}" },
      { id: 'monkey', icon: '🐒', say: "A cheeky monkey swings down from a tree, giggling.{| Oh my!| Goodness!}", took: "The monkey grabs your {thing} and swings away!{| Oh, bother.| Dear me.}" },
      { id: 'rain', icon: '🌧️', say: "Splish splosh! A sudden rain shower soaks the path.{| Oh my!| Goodness!}", took: "Your {thing} gets so soggy that it floats away!{| Oh, bother.| Dear me.}", protect: 'umbrella', saved: "You pop open your umbrella. Dry as a bone!{| Phew!| Clever you.}" },
      { id: 'banana', icon: '🍌', say: "Whoops! You slip on a banana skin!{| Oh my!| Goodness!}", took: "Your {thing} flies out of your backpack and rolls away!{| Oh, bother.| Dear me.}" },
    ],
    block: [
      { id: 'bison', icon: '🐃', say: "A sleepy bison is snoozing right across the path. It is far too big to climb over!{| Hmm.| What now?}",
        ways: [{ item: 'biscuit', say: "You wave a biscuit under its nose. The bison sniffs, smiles, and plods off after it.{| Hooray!| Phew!}" },
          { item: 'honey', say: "The bison licks the honey, sighs happily, and rolls out of the way.{| Hooray!| Phew!}" },
          { item: 'spacefood', say: "The bison slurps up your space food, does a happy little hop, and wanders off the path.{| Hooray!| Phew!}" },
          { item: 'translator', say: "Excuse me, says your star translator in perfect Bison. The bison says sorry, and shuffles aside.{| Hooray!| Phew!}" },
          { friend: 'bigfoot', say: "Bigfoot gives the bison a gentle push. It rolls right off the path, still snoring.{| Hooray!| Phew!}" }],
        other: { riddle: true, say: "The bison opens one eye. It will move, if you can answer its riddle.{| Ready?| Off we go.}" } },
      { id: 'hippo', icon: '🦛', say: "A hungry hippo is wallowing in the river, right where you need to cross.{| Hmm.| What now?}",
        ways: [{ item: 'apple', say: "Chomp! The hippo loves your apple so much that it gives you a ride across on its back!{| Hooray!| Phew!}", xp: 12 },
          { item: 'biscuit', say: "Gulp! One biscuit, and the hippo lets you hop across on its back.{| Hooray!| Phew!}" },
          { item: 'saucer', say: "You hop on your toy flying saucer, and float right over the hippo. It waves!{| Hooray!| Phew!}" },
          { friend: 'nessie', say: "Nessie swims up and carries you across. The hippo waves goodbye.{| Hooray!| Phew!}" }],
        other: { count: 'stepping stones', show: '⚪', say: "Count the stepping stones, and hop across!{| Ready?| Off we go.}" } },
      { id: 'duck', icon: '🦆', say: "A very grumpy duck is guarding the little bridge. Quack!{| Hmm.| What now?}",
        ways: [{ item: 'biscuit', say: "You share a biscuit. The grumpy duck becomes the happiest duck you have ever seen.{| Hooray!| Phew!}" },
          { item: 'apple', say: "The duck nibbles the apple, quacks thank you, and waddles off.{| Hooray!| Phew!}" },
          { friend: 'nessie', say: "Nessie peeks up out of the water, and the grumpy duck waddles off in a hurry.{| Hooray!| Phew!}" }],
        other: { riddle: true, say: "The duck will let you pass, if you answer its riddle. Quack.{| Ready?| Off we go.}" } },
      { id: 'tree', icon: '🌲', say: "A big old tree has fallen right across the path!{| Hmm.| What now?}",
        ways: [{ friend: 'bigfoot', say: "Bigfoot lifts the whole tree like a twig, and puts it neatly to one side.{| Hooray!| Phew!}" },
          { item: 'balloon', say: "You hold on to your balloon and float right over the tree!{| Hooray!| Phew!}" },
          { item: 'beam', say: "You point your tractor beam. The whole tree floats up, up, and gently down by the side of the path.{| Hooray!| Phew!}" }],
        other: { count: 'branches', show: '🌿', say: "Count the branches, and climb over them one by one!{| Ready?| Off we go.}" } },
      { id: 'tunnel', icon: '🕳️', say: "The path goes into a very dark tunnel. You cannot see a thing!{| Hmm.| What now?}",
        ways: [{ item: 'torch', say: "Click! Your torch lights the way through the tunnel.{| Hooray!| Phew!}" },
          { item: 'glowbattery', say: "Your glow battery shines green, and lights up the whole tunnel.{| Hooray!| Phew!}" },
          { friend: 'mothman', say: "Mothman's glowing eyes light the tunnel up like two lanterns.{| Hooray!| Phew!}" }],
        other: { count: 'glow worms', show: '✨', say: "Count the glow worms on the ceiling, and follow their light!{| Ready?| Off we go.}" } },
      { id: 'gate', icon: '🚪', say: "A tall gate with a big rusty padlock blocks the road.{| Hmm.| What now?}",
        ways: [{ item: 'key', say: "Your old key fits! Click. The gate swings open.{| Hooray!| Phew!}" },
          { friend: 'bigfoot', say: "Bigfoot lifts the gate off its hinges, and puts it back afterwards. Very polite.{| Hooray!| Phew!}" },
          { item: 'beam', say: "You point your tractor beam, and the gate floats open as light as a feather.{| Hooray!| Phew!}" }],
        other: { riddle: true, say: "The padlock is a riddle lock! Answer it, and it opens.{| Ready?| Off we go.}" } },
      { id: 'bees', icon: '🐝', say: "A buzzing cloud of busy bees is crossing the path.{| Hmm.| What now?}",
        ways: [{ item: 'honey', say: "You leave the honey for the bees. They buzz off with it, very happily.{| Hooray!| Phew!}" },
          { friend: 'mothman', say: "Mothman hums a buzzy tune, and the bees dance away after him.{| Hooray!| Phew!}" }],
        other: { count: 'bees', show: '🐝', say: "Count the bees as they fly past, and the path is clear!{| Ready?| Off we go.}" } },
      { id: 'fog', icon: '🌫️', say: "A thick white fog rolls in. Which way is the path?{| Hmm.| What now?}",
        ways: [{ item: 'compass', say: "Your compass points the way. Straight on!{| Hooray!| Phew!}" },
          { item: 'torch', say: "Your torch makes a bright path through the fog.{| Hooray!| Phew!}" },
          { friend: 'mothman', say: "Mothman glows, and you follow his light.{| Hooray!| Phew!}" }],
        other: { riddle: true, say: "A wise old owl hoots from the fog. Answer her riddle, and she will guide you.{| Ready?| Off we go.}" } },
      { id: 'river', icon: '🌊', say: "The bridge has washed away, and the river is far too deep to wade!{| Hmm.| What now?}",
        ways: [{ item: 'balloon', say: "You float over the river on your balloon. Wheee!{| Hooray!| Phew!}" },
          { item: 'saucer', say: "You hop on your toy flying saucer, and float across the river. Bleep bloop!{| Hooray!| Phew!}" },
          { friend: 'nessie', say: "Nessie gives you a ride across. Hold on tight!{| Hooray!| Phew!}" }],
        other: { count: 'stepping stones', show: '⚪', say: "Count the stepping stones, and hop across!{| Ready?| Off we go.}" } },
      { id: 'mud', icon: '🥾', say: "Squelch! Your boots are stuck fast in sticky mud!{| Hmm.| What now?}",
        ways: [{ friend: 'bigfoot', say: "Bigfoot pulls you out with one big hairy hand. Pop!{| Hooray!| Phew!}" },
          { item: 'umbrella', say: "You hook the handle of your umbrella round a branch, and pull yourself out.{| Hooray!| Phew!}" }],
        other: { riddle: true, say: "A friendly frog will pull you out, if you answer her riddle.{| Ready?| Off we go.}" } },
    ],
    side: [
      { id: 'duckling', icon: '🐥', say: "Peep peep! A lost little duckling needs your help.{| Well, well.| Fancy that!}" },
      { id: 'chest', icon: '📦', say: "A treasure chest, half buried in the leaves! Its lock is a riddle.{| Well, well.| Fancy that!}" },
      { id: 'duel', icon: '🤖', say: "Beep boop! RoboDad leaps out from behind a tree and challenges you to a dice duel!{| Well, well.| Fancy that!}" },
      { id: 'frog', icon: '🐸', say: "A fortune telling frog sits on a lily pad. She knows a secret about the case!{| Well, well.| Fancy that!}" },
      { id: 'puppy', icon: '🐶', say: "A lost puppy is wandering about, wagging its tail.{| Well, well.| Fancy that!}" },
      { id: 'well', icon: '⛲', say: "A wishing well! Close your eyes, and make a wish.{| Well, well.| Fancy that!}" },
      { id: 'picnic', icon: '🐜', say: "A family of ants is having a picnic, but their basket is empty!{| Well, well.| Fancy that!}" },
      { id: 'swap', icon: '🐿️', say: "A squirrel with a twitchy nose is looking for a shiny acorn.{| Well, well.| Fancy that!}" },
      { id: 'sock', icon: '🧦', say: "RoboDad is hopping about on one foot. He has lost a sock!{| Well, well.| Fancy that!}" },
      { id: 'map', icon: '🗺️', say: "A scrap of an old treasure map blows into your hands!{| Well, well.| Fancy that!}" },
    ],
    find: [
      { id: 'f-biscuit', item: 'biscuit', icon: '🍪', say: "You find a biscuit in your pocket. Hungry animals love biscuits!{| Lucky you!| How splendid!}" },
      { id: 'f-apple', item: 'apple', icon: '🍎', say: "A rosy apple falls from a tree, right into your hands!{| Lucky you!| How splendid!}" },
      { id: 'f-honey', item: 'honey', icon: '🍯', say: "A pot of honey, left on a tree stump by somebody kind!{| Lucky you!| How splendid!}" },
      { id: 'f-key', item: 'key', icon: '🗝️', say: "Something glints in the grass. With your magnifying glass, you find an old key!{| Lucky you!| How splendid!}" },
      { id: 'f-umbrella', item: 'umbrella', icon: '☂️', say: "An umbrella, hanging on a branch. Just in case it rains!{| Lucky you!| How splendid!}" },
      { id: 'f-balloon', item: 'balloon', icon: '🎈', say: "A big red balloon drifts down from the sky. Hold on tight!{| Lucky you!| How splendid!}" },
      { id: 'f-compass', item: 'compass', icon: '🧭', say: "A compass, dropped by some other explorer. Finders keepers!{| Lucky you!| How splendid!}" },
      { id: 'f-clover', item: 'clover', icon: '🍀', say: "A four leaf clover! Use it to roll the dice again.{| Lucky you!| How splendid!}" },
      { id: 'f-star', item: 'star', icon: '⭐', say: "A gold star! Use it on the map to fast travel straight to a place.{| Lucky you!| How splendid!}" },
      { id: 'f-ticket', item: 'ticket', icon: '🎟️', say: "A secret tunnel ticket! Use it to skip one challenge, whenever you like.{| Lucky you!| How splendid!}" },
    ],
    hat: [{ id: 'hat', icon: '🎉', say: "A perfect roll! A brand new hat blows by on the wind. It is yours!{| Hooray!| Wonderful!}" }],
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
    duckling: { reward: 'clover', xp: 10, open: "{Mother duck has lost count of her ducklings.|Oh dear, mother duck has lost count of her ducklings.|Quack! Mother duck cannot count her ducklings.} Can you count them for her?",
      well: "Mother duck quacks a {big|happy|huge} thank you, and gives you a lucky clover from her nest.", fair: "Mother duck quacks thank you. {Every duckling is safe.|All her ducklings are safe.|Not one duckling is lost.}" },
    chest: { reward: 'star', xp: 10, open: "{Answer the riddle on the lid,|Solve the riddle on the lid,|Read the riddle on the lid and answer it,} and the chest will open.",
      well: "{Click!|Clunk!|Creak!} The chest {creaks open|swings open|pops open}. Inside is a gold star!", fair: "{Click!|Clunk!|Creak!} The chest opens. It is full of old leaves, but well done anyway." },
    duel: { reward: 'ticket', xp: 8, open: "{Roll the dice!|Dice time!|Roll away!} The higher roll wins. RoboDad has bet his secret tunnel ticket.",
      won: "{You win!|Victory!|You did it!} RoboDad hands over his secret tunnel ticket, beeping {very sadly.|a little sadly.|a sad little beep.}",
      lost: "RoboDad wins! He takes something from your backpack and rolls off, beeping {happily.|a happy tune.|with glee.}", tie: "{A tie!|Neck and neck!|Exactly the same!} RoboDad declares himself the winner anyway, but lets you keep everything." },
    frog: { xp: 10, open: "{Answer my riddle,|Solve my riddle,|Guess my riddle,} and I shall tell you a secret about the case. Ribbit!",
      well: "{Ribbit!|Ribbit ribbit!|Croak!} Here is my secret. It was not {suspect}.", fair: "{Ribbit.|Croak.|Ribbit ribbit.} Close enough! My secret is this. It was not {suspect}.",
      done: "{Ribbit!|Croak!|Ribbit ribbit!} You know my secret already, so have a biscuit instead." },
    puppy: { xp: 10, open: "{Answer the riddle on its collar,|Solve the riddle on its collar,|Read the riddle on its collar,} and the puppy will find its way home!",
      back: "The puppy is so {happy|pleased|excited} that it runs off, and comes back with your {thing} from the Lost and Found!",
      gift: "The puppy is so {happy|pleased|excited} that it brings you a biscuit. {Good puppy!|Woof!|What a good puppy!}" },
    well: { xp: 6, open: "{Your wish comes true!|A wish come true!|The well grants your wish!} Something drops out of the bucket." },
    picnic: { xp: 10, open: "{Can you help them?|Will you help them?|Could you lend a hand?}", shared: "You share your biscuit. The ants give you a pot of honey {in return!|to say thank you!|as a thank you!}",
      fair: "The ants ask you a riddle instead, and give you a pot of honey {for the answer!|as a prize!|to say well done!}" },
    swap: { xp: 8, open: "{Do you have an acorn for her?|Have you an acorn for her?|Is there an acorn in your backpack for her?}", swapped: "You swap your shiny acorn for an old key. {What a bargain!|A fine swap!|Good trading!}",
      fair: "{No acorn?|No acorn at all?|Not one acorn?} She asks you to count her acorns instead, and gives you a biscuit for helping." },
    sock: { xp: 8, open: "{Have you seen it anywhere?|Have you spotted it?|Is it anywhere you have been?}", given: "{BEEP!|BEEP BEEP!|BLEEP!} MY FAVOURITE SOCK! RoboDad gives you his secret tunnel ticket to say thank you.",
      fair: "RoboDad finds it himself. It was on his other foot. He gives you a biscuit for {trying.|helping.|being kind.}" },
    map: { reward: 'star', xp: 10, open: "{To read the map,|To follow the map,|To work out the map,} answer the riddle written on it.",
      well: "The map leads you to a hollow tree, and inside is a gold star! {|Hooray!|Treasure!}", fair: "The map leads to a hollow tree. It is empty, but {what an adventure!|what fun!|what a journey!}" },
  };
  /** What the useful things do, said when they are used. */
  const USED = {
    clover: "{Your lucky clover glows.|Your clover gives a lucky little glow.|A glow from your lucky clover!} {Roll again!|Roll once more!|Have another roll!}",
    star: "{Whoosh!|Swoosh!|Zoom!} Your gold star whisks you {straight there.|there in a flash.|there at once.}",
    fast: "{Where to?|Where shall it be?|Which place?} Tap {a place on the map|any place on the map|where you want to go}, and whoosh!",
    ticket: "{Whoosh!|Swoosh!|Zip!} You hop through the secret tunnel and {skip right past it.|pop out the other side.|whizz straight past it.}",
    biscuit: "{friend} {gobbles up|munches|crunches up} your biscuit. {That is the way to a friend's heart!|Crumbs everywhere!|Delicious!}",
    biscuitMany: "{friend} {gobble up|munch|crunch up} your biscuit. {That is the way to a friend's heart!|Crumbs everywhere!|Delicious!}",
    again: "{You have one of those already,|You already have one of those,|Another one? You have one already,} so you get some experience instead.",
    blown: "It {blew|tumbled|floated} all the way to the Lost and Found.",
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
    took: "{Oh dear!|Oh no!|Uh-oh!} While you were {busy|not looking|thinking hard}, a cheeky raccoon pinched your {thing}!",
    where: "It is in the Lost and Found now. {Answer a riddle to win it back.|A riddle will win it back.|Solve a riddle there to get it back.}",
    nothing: "{Careful, Agent!|Watch out, Agent!|Psst, Agent!} A cheeky raccoon was sniffing round your backpack, but there was nothing he could pinch.",
    back: "The raccoon gives back your {thing}, {looking very sorry for himself.|with a sheepish little grin.|and says sorry, very quietly.}",
  };

  // ---- other ways a thing is lost (to the Lost and Found, as the raccoon's are) ----
  const LOSE = {
    wind: { icon: '💨', took: "{Whoosh!|Swoosh!|Whoo!} The wind {whisks your {thing} away!|carries your {thing} off!|blows your {thing} right away!}", where: "It {blew|tumbled|floated} all the way to the Lost and Found. Answer a riddle there to win it back.",
      nothing: "{Whoosh!|Swoosh!|Whoo!} The wind tugs at your backpack, but nothing blows away." },
    robodad: { icon: '🤖', took: "RoboDad takes your {thing}, and beeps that he will keep it {very safe.|ever so safe.|perfectly safe.}", where: "He drops it off at the Lost and Found. {Answer a riddle there to win it back.|A riddle there will win it back.|Solve a riddle there to get it back.}",
      nothing: "RoboDad {looks|peeks|peers} in your backpack, but there is nothing he wants." },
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
  /** A riddle for the level, not one asked lately; `extra`: a chapter's own riddles, asked as well as the book's. */
  function riddleFor(level, seen, rng, extra) {
    const R = typeof rng === 'function' ? rng : Math.random;
    const all = RIDDLES.concat(Array.isArray(extra) ? extra.filter(r => r && r.id && r.q && Array.isArray(r.a) && Array.isArray(r.no)) : []);
    const fits = all.filter(r => r.level <= Math.max(3, level) && r.level >= Math.min(Math.max(3, level) - 4, 8));
    const pool = fits.length ? fits : all.filter(r => r.level <= Math.max(3, level));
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
  // a way out of an encounter that needs a friend along who can do something: why it is greyed
  const WANT = {
    fly: 'If only someone could fly', swim: 'If only someone could swim', strong: 'If only someone were very strong', dark: 'If only someone could see in the dark',
    glow: 'If only someone could glow', tiny: 'If only someone were tiny', tall: 'If only someone were very tall', hide: 'If only someone could sneak',
    track: 'If only someone could follow tracks', cold: 'If only someone liked the cold', dig: 'If only someone could dig', zap: 'If only someone could make a spark',
    calm: 'If only someone had a soothing voice', talk: 'If only someone could talk to animals', beam: 'If only someone had a tractor beam',
    sing: 'If only someone could sing', paws: 'If only someone had clever paws', fix: 'If only someone could fix things', loud: 'If only someone were very loud',
    smell: 'If only someone had a good nose', change: 'If only someone could change shape',
  };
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
    dewdrop: { who: 'she', pitch: 1.18, rate: 0.86 },          // Dewdrop the Calm Fairy (Wellness, and the Dream World): soft, higher and slower than Nessie
  };

  // ---- what a chapter may bring of its own (from its own file; see docs/QUEST.md, "Writing a chapter") ----
  const PLACES = {};                                  // places for its scenes, as Cryptid Corner's are
  const FIGURES = {                                   // figures who are not of the cast: a guide, a lab critter
    // Dewdrop the Calm Fairy (Wellness), drawn by its own art where calm.js is on the page; she speaks as the book's 'dewdrop'
    dewdrop: { name: 'Dewdrop', short: 'Dewdrop', svg: size => (typeof window !== 'undefined' && window.CalmArt && window.CalmArt.fairy ? window.CalmArt.fairy(size) : ''), moves: 'fly', size: 0.45 },
  };
  const ID = /^[a-z0-9][a-z0-9_-]{0,31}$/;
  const named = (what, id) => { if (typeof id !== 'string' || !ID.test(id)) throw new Error(`${what} needs an id of small letters, digits and dashes.`); };
  /** A place for a chapter's scenes (a dream meadow, a lab room). def: { back(ctx, w, h, when): its still picture,
   *  sky and all, drawn once a page; live?(ctx, w, h, t, when): what moves, every frame, behind the cast;
   *  front?(ctx, w, h, t, when): what stands in front of them; water?: where a swimmer floats (a share of the height) }. */
  function addPlace(id, def) {
    named('A place', id);
    if (!def || typeof def.back !== 'function') throw new Error(`The place ${id} needs back(ctx, w, h, when).`);
    PLACES[id] = def;
    return def;
  }
  /** A figure who is not of the cast, for scenes and lines (Dewdrop the Calm Fairy, a lab critter). def: { name (as a
   *  sentence begins with it), short? (in the middle of one), draw?(ctx, x, feetY, h, t, look) or svg? (an SVG string, or
   *  a function giving one), size? (1 is a grown-up's height), moves? ('walk', 'fly', 'hover', 'swim'), plural? }. */
  function addFigure(id, def) {
    named('A figure', id);
    if (!def || !def.name || (typeof def.draw !== 'function' && !def.svg)) throw new Error(`The figure ${id} needs a name, and draw() or svg.`);
    FIGURES[id] = def;
    if (def.plural && !PLURAL.includes(id)) PLURAL.push(id);
    return def;
  }
  /** A hat of a chapter's own (a reward at its end): { name, say, draw(ctx, t) } drawn as the book's are (about 32 units
   *  wide, its brim at 0 and its middle at 0, up is minus, in a drawing's own units: a drawing is 100 high). */
  function addHat(id, def) {
    named('A hat', id);
    if (!def || !def.name || typeof def.draw !== 'function') throw new Error(`The hat ${id} needs a name and draw(ctx, t).`);
    HATS[id] = Object.assign({ say: `A ${def.name.toLowerCase()}.` }, def);
    return HATS[id];
  }
  /** A thing for the backpack: { icon, name, say, use? (a few words, shown in the backpack), keep? (true: never used up) }. */
  function addItem(id, def) {
    named('A thing', id);
    if (!def || !def.name || !def.icon) throw new Error(`The thing ${id} needs an icon and a name.`);
    ITEMS[id] = Object.assign({ say: `A ${def.name.toLowerCase()}.` }, def);
    return ITEMS[id];
  }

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
    // what it brings of its own, given in the chapter itself (as well as with addPlace and the rest)
    Object.keys(ch.voices || {}).forEach(id => { if (!VOICES[id]) VOICES[id] = ch.voices[id]; });
    (Array.isArray(ch.plural) ? ch.plural : []).forEach(id => { if (!PLURAL.includes(id)) PLURAL.push(id); });
    Object.keys(ch.places || {}).forEach(id => addPlace(id, ch.places[id]));
    Object.keys(ch.figures || {}).forEach(id => addFigure(id, ch.figures[id]));
    Object.keys(ch.hats || {}).forEach(id => addHat(id, ch.hats[id]));
    Object.keys(ch.items || {}).forEach(id => addItem(id, ch.items[id]));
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
    CHAPTERS, addChapter, shape: whole, get LAST() { return lastChapter(); }, challengesOf, TRAITS, WANT,
    PLACES, FIGURES, addPlace, addFigure, addHat, addItem,
  };
})();
if (typeof window !== 'undefined') window.QuestBook = QuestBook;
