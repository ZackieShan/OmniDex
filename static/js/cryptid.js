/* OmniDex cryptid.js — Cryptid Corner, a story game with Professor Sasquatch.
 *
 * Professor Sasquatch (no relation) studies creatures nobody has ever proved are real. A child
 * draws one they have just discovered, and the professor asks about it: where it was spotted,
 * when, what it was doing, and some words for his report: describing words, doing words and
 * thing words, picked from picture cards as in a game of fill-in-the-blanks. Among the cards
 * there are words of the wrong kind, and he says why they will not do: that is the lesson in it.
 * Then he develops the photographs and shows them one by one, his evidence, with a word on each:
 * a trail camera at night, a blurry one, a shaky one, one from very far away, one in the newspaper,
 * one with his thumb in it. The child's drawing is alive in every one of them, doing what it was
 * doing when it was seen. Then his case file (its name in Latin, its favourite food, its special
 * talent), and the case file leads to story time: he reads the child the story of the creature,
 * page by page, from a storybook. The story is written from the case file (cryptid.py on the
 * server, with a small language model when the box has one, from his own book when it has not).
 *
 * He speaks deeper than the other games: the house's recorded voice played slower, so that it
 * goes down as it slows, or this screen's own British voice, made low (chosen on his first page).
 * He has many ways of saying each thing, and says none of them twice running.
 * Every discovery is filed in his cabinet on the box (cryptid.py and the cabinet's routes in api.py),
 * in a drawer for whoever discovered it, and can be read again on any screen. A case that could not
 * be sent waits on this screen and is sent the next time the professor is visited.
 *
 * Every so often (about one discovery in five, never more than six in a row without) a real cryptid,
 * a friend of the professor's, walks into one of the photographs: he knows it personally, tells the
 * child its history, it waves in the story, and it is noted in the case file. The friends are
 * static/js/cryptidfriends.js; the cabinet has a drawer of those met, once the first one has been.
 *
 * The score is how many of the words were of the right kind at the first try.
 */
const Cryptid = (function () {
  'use strict';

  const KEEP = 'quiz_cryptids', KEEP_MOST = 24, REFUSED = 'quiz_cryptids_refused', PER = 8;
  const W = 800, H = 600;                                  // a photograph, as it is drawn
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const pick = (list, rng) => list[Math.floor((rng || Math.random)() * list.length)];
  const shuffle = (list, rng) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor((rng || Math.random)() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = text => String(text == null ? '' : text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const cap = text => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '');
  const capWords = text => String(text || '').split(/([ \-])/).map(cap).join('');

  // ---- words -----------------------------------------------------------------------------
  /** "a" or "an" before a word, by how it sounds. */
  function an(word) {
    const w = String(word || '').toLowerCase();
    if (/^(hour|honest|honou?r|heir)/.test(w)) return 'an';
    if (/^(uni|use|usu|uk|eu|one|once|ewe)/.test(w)) return 'a';
    return /^[aeiou]/.test(w) ? 'an' : 'a';
  }
  // the three kinds of word, as the professor explains them
  const KINDS = {
    adjective: { word: 'describing word', also: 'an adjective', what: 'it tells us what something is like', hint: 'What is it like?' },
    verb: { word: 'doing word', also: 'a verb', what: 'something you can do', hint: 'What can you do?' },
    noun: { word: 'thing word', also: 'a noun', what: 'a person, an animal, a place or a thing', hint: 'What thing is it?' },
  };
  /** The kinds of word asked for, in order: one of each for a small player, two of each from level 7. */
  const asksFor = level => (level >= 7 ? ['adjective', 'verb', 'noun', 'adjective', 'verb', 'noun'] : ['adjective', 'verb', 'noun']);
  const tierFor = level => (level >= 10 ? 3 : (level >= 7 ? 2 : 1));
  /** How many cards a page of places, of times and of doings holds: a fresh hand from the longer lists every round. */
  const HAND = { places: 12, times: 9, doings: 12 };
  /** A hand of cards: `most` of a list, picked at random and laid out in a new order each time. */
  const deal = (list, most, rng) => shuffle(list || [], rng).slice(0, most);
  // ---- red herrings: words of another kind that look like the kind asked for ----
  /** The plain stems of a word: 'wobbly' -> wobble, 'muddy' -> mud, 'sleepy' -> sleep, 'shiny' -> shine. */
  function stemsOf(word) {
    const w = String(word || '').toLowerCase(), out = new Set([w]);
    if (/ly$/.test(w)) out.add(w.slice(0, -2) + 'le');
    if (/y$/.test(w)) { out.add(w.slice(0, -1)); out.add(w.slice(0, -1) + 'e'); }
    if (/([b-df-hj-np-tv-z])\1y$/.test(w)) out.add(w.slice(0, -2));
    return out;
  }
  /** Describing words with a thing inside them: a sneaky card when a thing is asked for. */
  const THINGY = new Set(['muddy', 'hairy', 'furry', 'spiky', 'sticky', 'spotty', 'stripy', 'bumpy', 'lumpy', 'curly', 'prickly', 'puffy', 'slimy', 'sandy', 'rocky', 'snowy', 'leafy', 'woolly', 'golden', 'wooden']);
  /** Describing words with a doing word inside them: sneaky when a doing word is asked for. */
  const DOINGY = new Set(['giggly', 'wobbly', 'sleepy', 'bouncy', 'squeaky', 'cuddly', 'sparkly', 'stinky', 'shiny', 'speedy']);
  /** Doing words that sound like describing words ('wiggle', for wiggly): sneaky when a describing word is asked for. */
  const DESCRIBEY = new Set(['wiggle', 'giggle', 'sneeze', 'twirl', 'splash', 'buzz']);
  /** Is this card of another kind sneaky when `kind` is asked for: does it look like one? */
  function sneaky(word, ofKind, kind, words) {
    if (ofKind === kind) return false;
    const low = String(word).toLowerCase();
    if (kind === 'noun' && ofKind === 'adjective' && THINGY.has(low)) return true;
    if (kind === 'verb' && ofKind === 'adjective' && DOINGY.has(low)) return true;
    if (kind === 'adjective' && ((ofKind === 'verb' && DESCRIBEY.has(low)) || (ofKind === 'noun' && /[^e]y$/.test(low) && low.length > 4))) return true;
    const mine = stemsOf(word);
    return (words[kind] || []).some(w => { if (w.word === word) return false; const theirs = stemsOf(w.word); for (const x of mine) if (x.length > 2 && theirs.has(x)) return true; return false; });
  }
  /** The cards for one word: some of the kind asked for (the harder words first at a high level), and red
   *  herrings of the other kinds, the sneaky ones first, mixed in. A small player gets three of the kind and two
   *  red herrings; from level 7, four and three. */
  function cardsFor(kind, level, words, used, rng) {
    rng = rng || Math.random;
    const top = tierFor(level), taken = used || new Set();
    const usable = k => (words[k] || []).filter(w => w.tier <= top && !taken.has(w.word));
    const mine = usable(kind), hardest = mine.filter(w => w.tier === top), rest = mine.filter(w => w.tier !== top);
    const rightCount = level >= 7 ? 4 : 3, wrongCount = level >= 7 ? 3 : 2, sneakyMost = level >= 7 ? 2 : 1;
    const right = shuffle(hardest, rng).slice(0, top > 1 ? 2 : rightCount);
    shuffle(rest.concat(hardest.filter(w => !right.includes(w))), rng).forEach(w => { if (right.length < rightCount) right.push(w); });
    const others = Object.keys(KINDS).filter(k => k !== kind);
    const pool = shuffle(others.flatMap(k => usable(k).filter(w => w.tier === 1).map(w => Object.assign({ kind: k }, w))), rng);
    const tricky = pool.filter(w => sneaky(w.word, w.kind, kind, words)).slice(0, sneakyMost);
    const wrong = tricky.concat(pool.filter(w => !tricky.includes(w))).slice(0, wrongCount);
    return shuffle(right.map(w => Object.assign({ kind }, w)).concat(wrong), rng).map(w => ({ word: w.word, emoji: w.emoji, kind: w.kind, right: w.kind === kind, sneaky: w.kind !== kind && tricky.includes(w) }));
  }
  // ---- names: made at random from his lists and the child's own words, so there are always more ----
  const NAMES = {
    title: ['Sir', 'Lady', 'Lord', 'Captain', 'Doctor', 'Duke', 'Duchess', 'Baron', 'Baroness', 'Count', 'Countess', 'Admiral', 'Major', 'Colonel',
      'Madame', 'Mister', 'Little', 'Big', 'Old', 'Young', 'Uncle', 'Auntie', 'Granny', 'Grandpa', 'King', 'Queen', 'Prince', 'Princess', 'Squire',
      'Sergeant', 'Mayor', 'Chef', 'Commodore', 'Earl', 'Dame', 'Marquis', 'Viscount'],
    posh: ['Bartholomew', 'Percival', 'Reginald', 'Archibald', 'Montgomery', 'Cornelius', 'Ignatius', 'Horatio', 'Winifred', 'Gertrude', 'Mildred',
      'Agatha', 'Cecily', 'Humphrey', 'Algernon', 'Ebenezer', 'Clarence', 'Ambrose', 'Mortimer', 'Prudence', 'Hortense', 'Euphemia', 'Ottoline',
      'Fitzwilliam', 'Wilberforce', 'Peregrine', 'Jemima', 'Bertram', 'Cuthbert', 'Ferdinand', 'Gwendolyn', 'Lavinia', 'Marmaduke', 'Phineas',
      'Septimus', 'Thaddeus', 'Wilhelmina', 'Zebedee', 'Godfrey', 'Lancelot', 'Philomena', 'Cedric', 'Tarquin', 'Araminta', 'Hamish'],
    silly: ['Wobbles', 'Snuffles', 'Bumble', 'Fizz', 'Noodle', 'Pickles', 'Biscuit', 'Crumpet', 'Muffin', 'Pudding', 'Waffles', 'Sprout', 'Bubbles',
      'Twinkle', 'Sprinkles', 'Doodle', 'Tumble', 'Pip', 'Squiggle', 'Wiggles', 'Fuzzball', 'Gumdrop', 'Marmalade', 'Custard', 'Toffee', 'Dumpling',
      'Nibbles', 'Puddle', 'Sniffles', 'Hiccup', 'Flapjack', 'Snickerdoodle', 'Crumble', 'Fluff', 'Grumbles', 'Mumbles', 'Tickles', 'Bobble',
      'Mopsy', 'Bonkers', 'Kerfuffle', 'Hullabaloo', 'Razzmatazz', 'Whoopsie', 'Fiddlesticks', 'Thingamajig', 'Whatsit', 'Gizmo', 'Ziggy',
      'Sausage', 'Turnip', 'Parsnip', 'Pumpernickel', 'Nutmeg', 'Mochi', 'Pretzel', 'Meatball', 'Nugget', 'Scramble', 'Wonky', 'Boop',
      'Gobbledygook', 'Lollygag', 'Jingles', 'Bumbershoot', 'Skedaddle', 'Hobnob', 'Flumpet', 'Wibble'],
    surname: ['Fluffington', 'Wobbleton', 'McSnuffles', 'von Sniffle', 'Snoot-Smythe', 'Biscuitworth', 'Puddlewick', 'Thistlewaite', 'Picklesby',
      'Crumpetshire', 'Higginbottom', 'Tiddlywinks', 'Pennyfeather', 'Snodgrass', 'Muddlecombe', 'Buttonsworth', 'Wigglebottom', 'Knickerbocker',
      'Farthingale', 'Muffinton', 'Noodleham', 'Ticklebury', 'Puddingstone', 'Bumbleforth', 'Wobblesworth', 'Snufflebury', 'Toffeeton',
      'McWiggle', "O'Wobble", 'de la Fluff', 'Crumbleton', 'Fiddleford', 'Grumbleweed', 'Scrumpington', 'Twiddlethumbs', 'Fuzzlewick',
      'Bobbington', 'Sprocketsworth', 'Custardson', 'Pottersby', 'Wimbleton', 'Higgledy-Piggledy'],
    end: ['wump', 'snoot', 'kins', 'nose', 'paws', 'whiskers', 'toes', 'flump', 'puff', 'doodle', 'wocky', 'muncher', 'nibbler', 'snorkel',
      'wiggler', 'gobbler', 'boodle', 'floof', 'trotter', 'tail', 'fluff', 'chops', 'bumble', 'hopper', 'sniffer', 'squeak', 'whistle', 'bottom'],
    epithet: ['the Third', 'the Magnificent', 'the Unexpected', 'the Very Small', 'the Rather Large', 'the Ticklish', 'the Brave', 'the Mostly Harmless',
      'the Bold', 'the Wise', 'the Fourteenth', 'the Peculiar', 'the Polite', 'the Unbelievable', 'the Extremely Real', 'of Puddle Lane',
      'of Biscuit Hill', 'of the Bottom Drawer', 'of Muddy Meadow', 'of Crumpet Cove', 'the Snack Bandit', 'the Hiccup King', 'the Sock Collector',
      'the Second Best', 'of Upper Wobbleshire', 'the Untidy'],
  };
  /** Four names for a creature, each made a different way: two from the child's own words (a
   *  describing word and a thing word), two from his lists. At random, so there are always more. Each
   *  is the name as the story says it: "the Fluffy Sockasaurus", "Sir Wobbles". */
  function nameIdeas(adjective, noun, rng) {
    rng = rng || Math.random;
    const a = capWords(String(adjective || 'peculiar').split(' ')[0]), word = capWords(String(noun || 'creature').split(' ').pop());
    const stem = /[aeiouy]$/i.test(word) ? word.slice(0, -1) : word;
    const p = list => pick(NAMES[list], rng);
    const mine = [
      () => `the ${a} ${stem}asaurus`, () => `the Great ${a} ${p('silly')}`, () => `${p('posh')} the ${a}`, () => `the ${word}-${cap(p('end'))}`,
      () => `${p('posh')} ${word}${p('end')}`, () => `the ${a} ${p('silly')}${p('end')}`, () => `${p('title')} ${a} ${p('surname')}`,
    ];
    const his = [
      () => `${p('title')} ${p('silly')}`, () => `${p('title')} ${p('posh')} ${p('surname')}`, () => `${p('silly')} ${p('surname')}`,
      () => `${p('silly')} ${p('epithet')}`, () => `${p('title')} ${p('silly')}-${p('silly')}`, () => `${p('posh')} ${p('silly')}${p('end')}`,
    ];
    const out = [];
    const add = (ways, most) => {
      for (const way of shuffle(ways, rng)) {
        if (out.length >= most) return;
        for (let tries = 0; tries < 8; tries++) {
          const name = way().replace(/\s+/g, ' ').trim();
          if (name.length >= 3 && name.length <= 34 && !out.includes(name)) { out.push(name); break; }
        }
      }
    };
    add(mine, 2);
    add(his, 4);
    return out;
  }
  /** A name as the screen heard it said: letters, spaces, hyphens and apostrophes, every word with a
   *  capital but a "the" in front; '' when nothing in it can be a name. */
  function heardName(text) {
    const words = String(text || '').replace(/[^\p{L}\s'’-]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 5);
    const name = words.map((w, i) => (i === 0 && /^the$/i.test(w) ? 'the' : cap(w.toLowerCase()))).join(' ');
    return name.replace(/^the$/, '').length >= 3 && name.length <= 34 ? name : '';
  }
  // the screen's own ear (a tablet's speech recognition), where it has one
  const Hearing = (function () { try { return (typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)) || null; } catch (e) { return null; } })();
  /** Out of a hundred: the words that were of the right kind at the first try (a word typed by the player counts as right). */
  function scoreOf(picks) {
    const counted = (picks || []).filter(p => p.counted !== false);
    if (!counted.length) return 100;
    return Math.round(100 * counted.filter(p => p.first).length / counted.length);
  }

  // ---- what the professor says (every line a sentence: the recorded voice is at its best with sentences).
  // A list is many ways of saying one thing: a game takes them in a new order each time, and says
  // none of them twice running (he used to say "splendid" a great deal). A line has its own choices in it
  // too ({a|b|c}, vary.js), and a player hears a way they have not heard lately. {x} is what was picked,
  // {w} a word and {k} its kind (blanks, filled in afterwards).
  const SAYS = {
    hello: ['{Good day|Hello there|Good morning}! I am Professor Sasquatch. No relation. Welcome to Cryptid Corner, where we study creatures nobody has ever proved are real. Yet.',
      'Ah, there you are! Professor Sasquatch, at your service. No relation. Welcome {back |}to Cryptid Corner.',
      '{What ho|Hello hello}! Professor Sasquatch here. No relation, before you ask. Shall we discover something {marvellous|extraordinary|astonishing} today?',
      'Good heavens, a visitor! Professor Sasquatch. No relation. Do come in, and mind my feet. They are perfectly normal feet.',
      'Greetings, my young assistant! Professor Sasquatch, no relation. The creatures of the world are waiting to be {discovered|found}.',
      '{Tally-ho|Hooray}! Welcome to Cryptid Corner. I am Professor Sasquatch. No relation whatsoever.'],
    draw: ['Have you discovered a new creature? How {thrilling|exciting}! Draw it for me, please. Every whisker.',
      'Quickly, before it wanders off! Draw it for me, please. Every whisker and every toe.',
      'My pencil is sharpened and my spectacles are polished. Draw your creature for me, please.',
      'A new discovery? {By Jove|Goodness}! Draw it for me, please, exactly as you saw it.',
      'Paper at the ready! Draw me your creature, please. Spots, stripes, the lot.',
      'I say, what did you find? Draw it for me, please. Do not leave out a single {nostril|eyebrow|toenail}.',
      'Out with the drawing pad! What does your creature look like? Draw it for me, please.',
      '{Excellent|Perfect} timing. My notebook is open. Draw me your creature, please, from nose to tail.'],
    empty: '{Hmm|Goodness|Dear me}. I cannot see {anything at all|a single line}. Is it invisible? Draw it for me, please.',
    eyes: '{Where do its eyes go|Now, where are its eyes|And its eyes, where are they}? Tap two times{| on your drawing}.',
    drawn: ['Extraordinary! Science has never seen anything like it.', 'Good heavens! What a magnificent specimen.',
      'Remarkable! I must sit down. On a perfectly normal-sized chair.', 'By Jove! It is the find of the century.',
      'Great Scott! I have goosebumps under my tweed.', 'Gadzooks! What a peculiar little beastie.', 'I say! Even my eyebrows are astonished.',
      'Bless my bow tie! Look at it go.', 'Crumbs! The Royal Society will be green with envy.', 'Goodness gracious me. It is simply marvellous.',
      'Oh, how utterly spiffing! I must write to my mother at once.', 'What ho! A brand new creature. How perfectly thrilling.',
      'Jumping jellyfish! That is a first for science.', 'Golly! I have never been so excited. Not even at the library.'],
    where: '{Now then|Right then|So}. {Where did you discover it|Where was it when you found it|Where did you spot it}?',
    when: '{|Do tell. }{And when, precisely|And when was this, exactly|What time was it}?',
    doing: '{What was it doing|What was it up to} when you {spotted|saw|found} it?',
    heard: ['{x}! Capital, capital.', '{x}. How perfectly curious.', '{x}! I knew it all along.', '{x}. Jolly good show.', '{x}! Marvellous. I shall write that down.',
      '{x}? Good heavens. Do go on.', '{x}! Just as my cousin said.', '{x}. Most unusual, and most excellent.', '{x}! Simply ripping.',
      '{x}. Noted, in my very best handwriting.', '{x}! Oh, how thrilling.', '{x}. Indubitably, my dear assistant.', '{x}! Top hole, top hole.',
      '{x}. Rather fascinating, I must say.', '{x}! How very splendid.'],
    praise: ['{w}! Capital. A fine {k}.', '{w}. Top hole! That is a {k}.', '{w}! Marvellous. Just the {k} I wanted.', '{w}. Spiffing! A {k}, and a jolly good one.',
      '{w}! Bravo. What a {k}.', '{w}. Exquisite. A {k} of the highest quality.', '{w}! Smashing. Into the report it goes.',
      '{w}. Jolly good. I shall underline it twice.', '{w}! A perfectly splendid {k}.', '{w}. Rather! A first-rate {k}.', '{w}! Wizard. That is precisely a {k}.',
      '{w}. Delightful. My notebook is overjoyed.', '{w}! Corking. A {k} if ever I saw one.', '{w}. Superb. Even my cousin would agree.',
      '{w}! Bang on. A {k} it is.', '{w}. Oh, I say! What a lovely {k}.'],
    oops: ['Hmm.', 'Fiddlesticks.', 'Oh dear.', 'Not quite, old bean.', 'Balderdash! Well, nearly.', 'Close, but no crumpet.', 'Goodness, no.',
      'Ah. Not that one.', 'Oh, bother.', 'Poppycock! A good try, though.', 'Dear me, no.', 'Hold your horses.'],
    name: ['Every discovery needs a name. What shall we call it?', 'Now then, it needs a proper name. Something {distinguished|dignified|grand}. Which one shall it be?',
      'A creature without a name is like a teapot without tea. What shall we call it?',
      '{Next|And now}, the most important part: its name! Which one {shall it be|do you like}?',
      'What a creature! It deserves a fine name. Which one shall we give it?'],
    moreNames: ['Hmm, let me think. How about one of these?', 'Oh, I have more. Plenty more.', 'Righto. Some fresh names, hot from my notebook.',
      'Not those? Then perhaps one of these.', 'My notebook is bursting with names. Try these.', '{Fussy|Choosy}, are we? Quite right. Try these.'],
    named: ['{x}! Magnificent. I shall write it up for the Journal of Extremely Real Creatures.', '{x}! What a name. The Royal Society will be speechless.',
      '{x}. Oh, I do like that. Very distinguished.', '{x}! Capital. I shall have it engraved on a small brass plaque.', '{x}. A noble name for a noble beast.',
      '{x}! Bravo. My cousin will be ever so jealous. No relation.', '{x}. Splendiferous! That is a posh word for splendid.',
      '{x}! I shall tell the newspapers at once.', '{x}! {Marvellous|Wonderful}. It suits it perfectly.', '{x}. I shall {paint it on the door of my study|stitch it on a cushion}.'],
    develop: ['Now I shall develop the photographs. In my darkroom. Which is definitely not a cave.',
      'To the darkroom! Which is definitely not a cave. Caves are for Bigfoot. No relation.',
      'Now for the photographs. Do not mind the smell of wet fur in my darkroom. It is my tweed.',
      'Into the darkroom we go. Lights off, please. Not that I can see in the dark. Ahem.',
      '{Photographs next|Now, the photographs}! {Hold still|Wait right here} while I develop them.'],
    notes: ['Here is my case file. And now, story time! Tap the book, and I shall read you the story.',
      'My case file, all typed up. Now, would you like a story? Tap the book.', 'There. The case file, signed and stamped. Story time next! Tap the book.',
      'Case file complete. Now settle down, it is story time. Tap the book.', '{Done|Finished}! My case file is ready, and so is the story. Tap the book.'],
    notesAgain: ['{Here is my case file|My case file, as promised}. {Would you like the story again|Shall I read you the story again}? Tap the book.',
      'The book is ready when you are. Tap it, and I shall read the story again.', 'Story time again? Splendid idea. Tap the book.'],
    notReady: '{I am still writing the story|The story is nearly written|Just a moment, I am still writing}. {Nearly there|Almost done}.',
    begin: ['Sit comfortably, and I shall begin.', 'Ahem. Are you sitting comfortably? Then I shall begin.', 'Spectacles on. Tea poured. Here we go.',
      'Gather round, gather round. Our story begins.', 'Once upon a time, which is how all the best case files begin.', '{Ready|Comfy}? Then here is our story.'],
    end: ['And that is the end of the story.', 'The end. What a tale!', 'And that, my dear assistant, is the end.', 'The end. Bravo, my young assistant!',
      'And so ends another true story. Mostly true.', 'The end. {I shall file it at once|Into the cabinet it goes}.'],
    cabinet: ['{|Ahem. }{My filing cabinet|Behold, my filing cabinet}. Every case file ever written at Cryptid Corner, {each in its proper drawer|filed in its proper place}.',
      'Here it is, my trusty filing cabinet. Pick a drawer, any drawer.'],
    cabinetEmpty: '{My filing cabinet is empty|Not a single case file in my cabinet}. {Shocking|Goodness}! Let us discover something.',
    cabinetStuck: '{Drat|Bother|Oh dear}. My filing cabinet is stuck. Try again in a moment, please.',
    drawer: '{Ah, this drawer|Ah yes, this one}. Pick a case file, and we shall {read it again|have another look}.',
    friends: '{My dear old friends|My friends, my dear friends}. Every one of them {perfectly real|absolutely real}. Tap one, and I shall tell you all about them.',
    own: '{Say your own word|Tell me your own word}, {nice and clear|loud and clear}.',
    ownNo: '{Hmm|Oh dear}. I do not know that word. Try another one, please.',
    listening: '{I am all ears|My ear trumpet is ready}. Tell me its name!',
    heardName: '{x}! {Did I hear that right|Is that right}?',
    heardNone: '{I did not quite catch that.|Pardon?} Tap the microphone and say its name again.',
    micOff: 'My ear trumpet does not work on this screen. Pick a name instead, {please|if you would}.',
    heardNoWord: '{I did not quite catch that.|Pardon?} Tap the microphone and say your word again.',
    micOffWord: 'My ear trumpet does not work on this screen. Pick a card instead, {please|if you would}.',
    nameNo: '{Hmm|Oh dear}. That name is not quite right for my cabinet. Try another one, please.',
  };
  /** His lines for one game: each kind in a new order, none again until all have been said, and never the same one twice running. */
  function deckOf(rng) {
    const decks = {}, last = {};
    return kind => {
      const all = SAYS[kind];
      if (!Array.isArray(all)) return all;
      if (!decks[kind] || !decks[kind].length) {
        decks[kind] = shuffle(all, rng);
        if (decks[kind].length > 1 && decks[kind][0] === last[kind]) decks[kind].push(decks[kind].shift());
      }
      last[kind] = decks[kind].shift();
      return last[kind];
    };
  }
  /** What he asks for a word of this kind: the first time with what the kind is, the second time shorter (with its choices). */
  function askFor(kind, again) {
    const k = KINDS[kind];
    return again ? `{Another|One more} ${k.word}, please. ${k.hint}` : `{Now|Next} I need a ${k.word}. ${cap(k.also)}: ${k.what}.`;
  }
  /** What he says when a word of the wrong kind is picked (`oops` is how he begins; with its choices). */
  function notThat(word, got, want, oops) {
    return `${oops || 'Hmm.'} ${cap(word)} is a ${KINDS[got].word}, ${KINDS[got].also}. I {need|am looking for} a ${KINDS[want].word}. ${KINDS[want].hint}`;
  }

  // ---- never quite the same twice: what each player has heard lately, kept on this screen ----
  const HEARD = 'quiz_cryptids_heard', HEARD_MOST = 300;
  function heardOf(who) {
    try { const all = JSON.parse(localStorage.getItem(HEARD) || '{}'); const m = all && typeof all === 'object' ? all[who] : null; return Array.isArray(m) ? m.filter(x => typeof x === 'string').slice(-HEARD_MOST) : []; } catch (e) { return []; }
  }
  function keepHeard(who, memory) {
    try { const all = JSON.parse(localStorage.getItem(HEARD) || '{}'); const kept = all && typeof all === 'object' && !Array.isArray(all) ? all : {}; kept[who] = memory.slice(-HEARD_MOST); localStorage.setItem(HEARD, JSON.stringify(kept)); } catch (e) { /* this time only */ }
  }
  /** One way of saying a line, one this memory has not heard lately (vary.js); with no vary.js, its first way. */
  function wayOf(text, memory, values) {
    const V = (typeof window !== 'undefined' && window.Vary) || null;
    if (V && V.fresh) return V.fresh(text, memory, Math.random, values);
    let out = String(text == null ? '' : text), was = '';
    while (out !== was) { was = out; out = out.replace(/\{([^{}|]*)\|[^{}]*\}/, '$1'); }
    return out;
  }
  /** Every way a line can be said (for a cameo already in a story, whichever way it was said). */
  const waysOf = text => { const V = (typeof window !== 'undefined' && window.Vary) || null; return V && V.expand ? V.expand(text, 500) : [String(text)]; };
  /** What he says when a word of the right kind is picked (`how`, one of his ways of praising it). */
  const rightWord = (word, kind, how) => (how || SAYS.praise[0]).replace('{w}', cap(word)).replace('{k}', KINDS[kind].word);
  const fill = (line, x) => line.replace('{x}', x);

  // ---- the voice: deeper than the other games, or this screen's British voice -----------------------
  /** How he is to be said: the recorded voice slowed (and so lowered); the screen's own voice British and low. */
  const voiceOf = extra => Object.assign({ lang: 'en-GB', deep: 0.84, pitch: 0.62, rate: 0.86, own: false }, extra || {});      // (always the house's voice, lowered)

  // ---- his friends: every so often a real one walks into the photographs ------------------------
  const VISIT = 'quiz_cryptid_visit', VISIT_ODDS = 0.2, VISIT_MOST = 6;
  const Friends = () => { try { const F = window.CryptidFriends; return F && Array.isArray(F.LIST) && F.LIST.length ? F : null; } catch (e) { return null; } };
  const friendOf = id => { const F = Friends(); if (!F || !id) return null; return (F.byId ? F.byId(id) : F.LIST.find(f => f.id === id)) || null; };
  function sinceVisit() { try { return Math.max(0, Number(localStorage.getItem(VISIT)) || 0); } catch (e) { return 0; } }
  function noteVisit(came) { try { localStorage.setItem(VISIT, String(came ? 0 : sinceVisit() + 1)); } catch (e) { /* this time only */ } }
  /** Whether one of his friends walks into this discovery's photographs, and which (its id, '' for none): about one
   *  discovery in five, and never more than six in a row without one; one this player has not met first, one at home in the place most. */
  function visitFor(place, met, rng, since) {
    const F = Friends();
    rng = rng || Math.random;
    if (!F || !(since >= VISIT_MOST || rng() < VISIT_ODDS)) return '';
    const one = F.pick ? F.pick(rng, place, met || []) : pick(F.LIST, rng);
    return String((one && (one.id || one)) || '');
  }
  /** A friend drawn into a picture: standing on (x, feet), so tall, moving with the time. `look`: 'silhouette' (a photograph's) or 'portrait'. */
  function drawFriend(c, id, x, feet, tall, t, look) {
    const F = Friends();
    if (!F || !F.draw) return;
    c.save();
    try { F.draw(c, id, x, feet, tall, t, look || 'silhouette'); } catch (e) { /* a picture without its visitor */ }
    c.restore();
  }

  // ---- the professor, drawn ---------------------------------------------------------------
  /** Professor Sasquatch: big, furry (it is a tweed jacket, he says), spectacles, a bow tie, a
   *  mortarboard, and enormous feet in sensible shoes. His mouth moves while he talks. */
  function professor(cls) {
    return `<svg class="qg-cc-prof ${cls || ''}" viewBox="0 0 120 160" aria-hidden="true">
      <defs><pattern id="cc-tweed" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#8b6a44"/><path d="M0 3h6M3 0v6" stroke="#6d5133" stroke-width="1"/><path d="M0 0l6 6" stroke="#a3835a" stroke-width="0.6"/></pattern></defs>
      <path d="M14 150 C 8 116 12 88 28 72 L 22 66 L 31 66 L 27 58 L 37 62 C 40 64 80 64 83 62 L 93 58 L 89 66 L 98 66 L 92 72 C 108 88 112 116 106 150 Z" fill="#7a4828"/>
      <path d="M30 150 C 28 120 32 96 44 84 L 60 104 L 76 84 C 88 96 92 120 90 150 Z" fill="url(#cc-tweed)" stroke="#4e3820" stroke-width="1"/>
      <path d="M44 84 L 60 104 L 76 84 L 68 80 L 60 92 L 52 80 Z" fill="#f2e6cf"/>
      <path d="M48 112 h8 v9 h-8 z M64 112 h8 v9 h-8 z" fill="none" stroke="#4e3820" stroke-width="0.8"/>
      <g class="cc-tie"><path d="M50 82 L 60 87 L 50 92 Z M70 82 L 60 87 L 70 92 Z" fill="#c0392b"/><circle cx="60" cy="87" r="2.6" fill="#962d22"/></g>
      <g class="cc-hand"><path d="M96 96 C 104 92 110 100 106 108 C 102 114 94 110 94 104 Z" fill="#6b3f22"/><circle cx="104" cy="88" r="8" fill="rgba(190,225,255,0.35)" stroke="#c4cad3" stroke-width="2.4"/><path d="M100 95 L 97 104" stroke="#6b4a2a" stroke-width="3" stroke-linecap="round"/></g>
      <path d="M30 46 L 27 40 L 33 40 L 32 32 L 39 35 L 41 27 L 47 31 L 51 24 L 56 29 L 60 23 L 64 29 L 69 24 L 73 31 L 79 27 L 81 35 L 88 32 L 87 40 L 93 40 L 90 46 C 96 58 92 72 80 78 L 76 82 L 60 84 L 44 82 L 40 78 C 28 72 24 58 30 46 Z" fill="#6b3f22"/>
      <ellipse cx="60" cy="56" rx="19" ry="17" fill="#c99a6b"/>
      <path class="cc-brow" d="M45 41 Q 51 36 57 41" stroke="#3d2412" stroke-width="3.4" fill="none" stroke-linecap="round"/>
      <path class="cc-brow" d="M63 41 Q 69 36 75 41" stroke="#3d2412" stroke-width="3.4" fill="none" stroke-linecap="round"/>
      <g class="cc-eyes"><circle cx="51" cy="48" r="4.3" fill="#fff"/><circle cx="69" cy="48" r="4.3" fill="#fff"/><circle cx="52" cy="48.6" r="2.1" fill="#24160c"/><circle cx="70" cy="48.6" r="2.1" fill="#24160c"/></g>
      <circle cx="51" cy="48" r="6.6" fill="none" stroke="#d4af37" stroke-width="1.5"/><circle cx="69" cy="48" r="6.6" fill="none" stroke="#d4af37" stroke-width="1.5"/><path d="M57.6 47.4 Q 60 45.6 62.4 47.4" stroke="#d4af37" stroke-width="1.3" fill="none"/>
      <ellipse cx="60" cy="57" rx="5.4" ry="3.8" fill="#3a2214"/>
      <ellipse class="cc-mouth" cx="60" cy="65" rx="6.2" ry="2.9" fill="#5a1d12"/>
      <path d="M33 19 L 60 9 L 87 19 L 60 29 Z" fill="#1d1d22"/><path d="M44 23 L 44 29 Q 60 35 76 29 L 76 23 L 60 29 Z" fill="#2b2b33"/>
      <path class="cc-tassel" d="M60 19 L 84 23 L 84 33" stroke="#f2c230" stroke-width="1.6" fill="none"/><rect x="82" y="32" width="4" height="6" rx="1" fill="#f2c230"/>
      <ellipse cx="36" cy="153" rx="25" ry="7" fill="#5b3a1e"/><ellipse cx="84" cy="153" rx="25" ry="7" fill="#5b3a1e"/>
      <path d="M18 151 h30 M66 151 h30" stroke="#7d5530" stroke-width="1" stroke-dasharray="2 2"/>
    </svg>`;
  }

  // ---- a drawing made to fit a photograph: its middle at the middle, its size the same each time ----
  /** A copy of the drawing moved and scaled so that all of it lies within the middle of its sheet
   *  (it can then walk about a photograph without being cut off). */
  function fit(drawing) {
    const pts = [];
    const lines = (drawing.start || []).concat(drawing.lines || []);
    lines.forEach(l => l.pts.forEach(p => pts.push(p)));
    (drawing.eyes || []).forEach(p => pts.push(p));
    (drawing.parts || []).forEach(p => { pts.push(p.at); if (p.to) pts.push(p.to); });
    if (!pts.length) return { start: [], lines: [], eyes: [], parts: [] };
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const k = 58 / Math.max(12, x1 - x0, y1 - y0), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const at = p => [50 + (p[0] - mx) * k, 56 + (p[1] - my) * k];
    const line = l => ({ color: l.color, width: Math.max(1.6, l.width * Math.min(k, 1.6)), pts: l.pts.map(at) });
    return {
      start: (drawing.start || []).map(line), lines: (drawing.lines || []).map(line), eyes: (drawing.eyes || []).map(at),
      parts: (drawing.parts || []).map(p => Object.assign({}, p, { at: at(p.at) }, p.to ? { to: at(p.to) } : {})),
    };
  }

  // ---- the places, drawn: a sky for each time, and a picture for each place -----------------------
  const SKIES = {
    sunrise: { top: '#ff9a76', mid: '#ffc89a', bottom: '#ffe7c2', sun: [0.18, 0.66, '#fff1b8'], light: 0.95 },
    breakfast: { top: '#7cc4ff', bottom: '#dff2ff', sun: [0.22, 0.24, '#fff6c2'], light: 1 },
    lunch: { top: '#3f9ff5', bottom: '#bfe3ff', sun: [0.8, 0.14, '#fffbe0'], light: 1 },
    afternoon: { top: '#5aa6ee', bottom: '#ffe9b8', sun: [0.8, 0.3, '#ffe9a0'], light: 1 },
    sunset: { top: '#4b3b8f', mid: '#ff7e5f', bottom: '#ffc078', sun: [0.72, 0.6, '#ffb347'], light: 0.82 },
    bedtime: { top: '#232463', bottom: '#7a5ca8', moon: [0.8, 0.2], stars: 30, light: 0.62 },
    midnight: { top: '#050a24', bottom: '#17255c', moon: [0.78, 0.16], stars: 70, light: 0.48 },
    rainy: { top: '#5d6c7b', bottom: '#a7b3bf', rain: true, light: 0.8 },
    snowy: { top: '#aab9ca', bottom: '#eef3f8', snow: true, light: 0.96 },
    windy: { top: '#5fa8ea', bottom: '#d3ecff', sun: [0.14, 0.18, '#fff6c2'], clouds: 6, wind: true, light: 1 },
    foggy: { top: '#aab3bd', bottom: '#e3e7eb', sun: [0.72, 0.26, '#f7f4ea'], fog: true, light: 0.88 },
    starry: { top: '#070b2b', bottom: '#27306a', moon: [0.84, 0.16], stars: 150, shooting: true, light: 0.55 },
    autumn: { top: '#76aee0', bottom: '#ffe0ac', sun: [0.74, 0.26, '#ffe6a0'], leaves: ['#d9622b', '#e8a33d', '#b5402a', '#f2c14e'], light: 0.95 },
    spring: { top: '#86c6f4', bottom: '#eaf7ff', sun: [0.2, 0.2, '#fffbe0'], petals: ['#ffc0d9', '#ffe1ec', '#ffffff'], light: 1 },
    summer: { top: '#1a86ec', bottom: '#a8dcff', sun: [0.8, 0.16, '#fffef0'], rays: true, heat: true, light: 1.05 },
    rainbow: { top: '#58a6ee', bottom: '#e0f2ff', sun: [0.12, 0.17, '#fff6c2'], rainbow: true, clouds: 3, light: 1 },
    teatime: { top: '#6aa4e4', mid: '#ffd59a', bottom: '#ffe8c2', sun: [0.8, 0.44, '#ffe0a0'], light: 0.96 },
    eclipse: { top: '#11162e', mid: '#2a3158', bottom: '#565d86', eclipse: [0.64, 0.22], stars: 24, light: 0.5 },
    aurora: { top: '#020b1a', bottom: '#0f2747', stars: 70, aurora: true, light: 0.5 },
  };
  // a clock time for the trail camera's corner
  const CLOCK = { sunrise: '06:12 AM', breakfast: '07:45 AM', lunch: '12:31 PM', afternoon: '03:20 PM', sunset: '06:48 PM', bedtime: '08:05 PM', midnight: '12:00 AM', rainy: '10:17 AM', snowy: '08:30 AM',
    windy: '11:05 AM', foggy: '07:20 AM', starry: '10:40 PM', autumn: '02:15 PM', spring: '09:30 AM', summer: '01:45 PM', rainbow: '04:50 PM', teatime: '04:00 PM', eclipse: '02:22 PM', aurora: '11:30 PM' };
  const INDOORS = ['store', 'library', 'bathtub', 'kitchen', 'spaceship'];
  // where no sky is to be seen (the place draws all of it) and no weather falls: on the moon, under the sea, in a spaceship
  const NOSKY = ['moon', 'sea', 'spaceship'];
  const seeded = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const f = v => Math.max(0, Math.min(255, Math.round(v * k)));
    return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }
  function sky(c, x, y, w, h, when, R) {
    const s = SKIES[when] || SKIES.afternoon;
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, s.top); if (s.mid) g.addColorStop(0.55, s.mid); g.addColorStop(1, s.bottom);
    c.fillStyle = g; c.fillRect(x, y, w, h);
    if (s.sun) {
      const sx = x + s.sun[0] * w, sy = y + s.sun[1] * h, r = Math.max(8, 0.075 * h);
      const glow = c.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 3);
      glow.addColorStop(0, 'rgba(255,250,220,0.8)'); glow.addColorStop(1, 'rgba(255,250,220,0)');
      c.fillStyle = glow; c.fillRect(x, y, w, h);
      c.fillStyle = s.sun[2]; c.beginPath(); c.arc(sx, sy, r, 0, 7); c.fill();
    }
    if (s.stars) {
      c.fillStyle = '#fff';
      for (let i = 0; i < s.stars; i++) { const px = x + R() * w, py = y + R() * h * 0.7, r = 0.6 + R() * 1.4; c.globalAlpha = 0.4 + R() * 0.6; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill(); }
      c.globalAlpha = 1;
    }
    if (s.moon) {
      const mx = x + s.moon[0] * w, my = y + s.moon[1] * h, r = Math.max(7, 0.06 * h);
      c.fillStyle = '#fdf6d8'; c.beginPath(); c.arc(mx, my, r, 0, 7); c.fill();
      c.fillStyle = s.top; c.beginPath(); c.arc(mx + r * 0.45, my - r * 0.2, r * 0.9, 0, 7); c.fill();
    }
    if (s.rays && s.sun) {                             // a hot day: the sun's rays
      const sx = x + s.sun[0] * w, sy = y + s.sun[1] * h, r = Math.max(8, 0.075 * h);
      c.strokeStyle = 'rgba(255,250,200,0.6)'; c.lineWidth = Math.max(1.5, r * 0.16); c.lineCap = 'round';
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.beginPath(); c.moveTo(sx + Math.cos(a) * r * 1.5, sy + Math.sin(a) * r * 1.5); c.lineTo(sx + Math.cos(a) * r * 2.3, sy + Math.sin(a) * r * 2.3); c.stroke(); }
      c.lineCap = 'butt';
    }
    if (s.rainbow) {
      const most = Math.min(w, h * 1.6), band = Math.max(2, most * 0.024), r0 = most * 0.48, rx = x + w * 0.42, ry = y + h * 0.98;
      c.globalAlpha = 0.55; c.lineWidth = band;
      ['#ff4b4b', '#ff9f2e', '#ffe14d', '#4cd964', '#3aa0ff', '#5b5bd6', '#a35bd6'].forEach((colour, i) => { c.strokeStyle = colour; c.beginPath(); c.arc(rx, ry, r0 - i * band, Math.PI, Math.PI * 2); c.stroke(); });
      c.globalAlpha = 1;
    }
    if (s.eclipse) {                                   // the moon in front of the sun: a black sun with a ring of light
      const ex = x + s.eclipse[0] * w, ey = y + s.eclipse[1] * h, r = Math.max(7, 0.07 * h);
      const glow = c.createRadialGradient(ex, ey, r * 0.9, ex, ey, r * 2.8);
      glow.addColorStop(0, 'rgba(255,250,230,0.95)'); glow.addColorStop(0.3, 'rgba(255,240,200,0.4)'); glow.addColorStop(1, 'rgba(255,240,200,0)');
      c.fillStyle = glow; c.beginPath(); c.arc(ex, ey, r * 2.8, 0, 7); c.fill();
      c.fillStyle = '#05060c'; c.beginPath(); c.arc(ex, ey, r, 0, 7); c.fill();
    }
    if (s.aurora) {                                    // the northern lights: curtains of green, blue and pink
      c.globalCompositeOperation = 'lighter';
      [['80,255,170', 0.16, 0], ['110,150,255', 0.27, 1.7], ['200,100,255', 0.1, 3.1]].forEach(([rgb, top, turn]) => {
        for (let i = 0; i < 48; i++) {
          const px = x + i / 48 * w, py = y + h * (top + 0.06 * Math.sin(i / 6 + turn)), tall = h * 0.3;
          const g = c.createLinearGradient(0, py, 0, py + tall);
          g.addColorStop(0, `rgba(${rgb},0)`); g.addColorStop(0.25, `rgba(${rgb},0.42)`); g.addColorStop(1, `rgba(${rgb},0)`);
          c.fillStyle = g; c.fillRect(px, py, w / 48 + 1, tall);
        }
      });
      c.globalCompositeOperation = 'source-over';
    }
    if (s.clouds) for (let i = 0; i < s.clouds; i++) blob(c, x + R() * w, y + (0.1 + R() * 0.3) * h, Math.max(4, (0.045 + R() * 0.035) * h), 'rgba(255,255,255,0.88)');
  }
  function pine(c, x, base, h, color) {
    c.fillStyle = color;
    for (let i = 0; i < 3; i++) {
      const top = base - h + i * h * 0.22, wide = h * (0.22 + i * 0.09);
      c.beginPath(); c.moveTo(x, top); c.lineTo(x + wide, top + h * 0.42); c.lineTo(x - wide, top + h * 0.42); c.closePath(); c.fill();
    }
    c.fillRect(x - h * 0.03, base - h * 0.16, h * 0.06, h * 0.16);
  }
  function blob(c, x, y, r, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.arc(x + r * 0.8, y + r * 0.2, r * 0.8, 0, 7); c.arc(x - r * 0.8, y + r * 0.25, r * 0.75, 0, 7); c.fill(); }
  /** A leaf or a petal, turned. */
  function leaf(c, x, y, r, turn, colour) { c.save(); c.translate(x, y); c.rotate(turn); c.fillStyle = colour; c.beginPath(); c.ellipse(0, 0, r, r * 0.5, 0, 0, 7); c.fill(); c.restore(); }
  /** An airliner side on, its nose to the right, tilted up by `tilt` (taking off). */
  function plane(c, x, y, size, tilt, k) {
    c.save(); c.translate(x, y); c.rotate(tilt); c.scale(size, size);
    c.fillStyle = shade('#30a7d7', k); c.beginPath(); c.moveTo(-88, -6); c.lineTo(-116, -50); c.lineTo(-96, -50); c.lineTo(-60, -8); c.fill();
    c.fillStyle = shade('#f4f6f8', k); c.beginPath(); c.ellipse(0, 0, 110, 16, 0, 0, 7); c.fill();
    c.fillStyle = shade('#c9d1da', k); c.beginPath(); c.moveTo(-8, 4); c.lineTo(-46, 46); c.lineTo(-26, 46); c.lineTo(30, 6); c.fill();
    c.fillStyle = shade('#3b6bd6', k); for (let i = 0; i < 9; i++) c.fillRect(-60 + i * 16, -6, 8, 6);
    c.fillStyle = shade('#1d2530', k); c.beginPath(); c.ellipse(97, -4, 9, 5, 0, 0, 7); c.fill();
    c.restore();
  }
  function windowOf(c, x, y, w, h, when, R) {
    c.fillStyle = '#5b4632'; c.fillRect(x - 8, y - 8, w + 16, h + 16);
    sky(c, x, y, w, h, when, R);
    c.strokeStyle = '#5b4632'; c.lineWidth = 6; c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + h); c.moveTo(x, y + h / 2); c.lineTo(x + w, y + h / 2); c.stroke();
  }
  // each place: its picture behind the creature, and (some) a little in front of it
  const GROUND = 0.76;
  const PLACES = {
    forest(c, when, k, R) {
      const gy = H * GROUND;
      c.fillStyle = shade('#4b7f55', k * 0.8); c.beginPath(); c.moveTo(0, gy); for (let x = 0; x <= W; x += 40) c.lineTo(x, gy - 60 - 30 * Math.sin(x / 90)); c.lineTo(W, gy); c.fill();
      for (let i = 0; i < 15; i++) pine(c, (i + R() * 0.7) * W / 14, gy + 4, H * (0.24 + R() * 0.12), shade('#2f6b3a', k * 0.78));
      c.fillStyle = shade('#4f9a3a', k); c.fillRect(0, gy, W, H - gy);
      pine(c, W * 0.07, gy + 60, H * 0.62, shade('#1e5a2c', k)); pine(c, W * 0.93, gy + 70, H * 0.66, shade('#1e5a2c', k));
    },
    swamp(c, when, k, R) {
      const gy = H * 0.68;
      for (let i = 0; i < 9; i++) blob(c, (i + R() * 0.5) * W / 8, gy - 30 - R() * 40, 40 + R() * 30, shade('#3e5f3a', k * 0.8));
      c.fillStyle = shade('#566b45', k); c.fillRect(0, gy, W, H - gy);
      c.strokeStyle = shade('#6f8a5c', k); c.lineWidth = 2;
      for (let i = 0; i < 8; i++) { const y = gy + 20 + i * 22; c.beginPath(); c.moveTo(R() * W * 0.3, y); c.lineTo(W * 0.5 + R() * W * 0.5, y); c.stroke(); }
      for (let i = 0; i < 7; i++) { c.fillStyle = shade('#6aa84f', k); c.beginPath(); c.ellipse(R() * W, gy + 40 + R() * (H - gy - 60), 26, 10, 0, 0.3, 6.1); c.lineTo(R() * W, gy); c.fill(); }
    },
    swampFront(c, when, k) {
      for (let i = 0; i < 16; i++) {
        const x = i < 8 ? 20 + i * 16 : W - 150 + (i - 8) * 16, h = 90 + (i * 37 % 60);
        c.strokeStyle = shade('#5a7a3a', k); c.lineWidth = 4; c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x + 6, H - h / 2, x + (i % 3 - 1) * 8, H - h); c.stroke();
        if (i % 2) { c.fillStyle = shade('#6b4423', k); c.beginPath(); c.ellipse(x + (i % 3 - 1) * 8, H - h + 10, 5, 14, 0, 0, 7); c.fill(); }
      }
    },
    mountain(c, when, k) {
      const gy = H * GROUND;
      const peak = (x, top, wide, color) => {
        c.fillStyle = color; c.beginPath(); c.moveTo(x - wide, gy); c.lineTo(x, top); c.lineTo(x + wide, gy); c.fill();
        c.fillStyle = shade('#ffffff', Math.max(0.75, k)); c.beginPath(); c.moveTo(x, top); c.lineTo(x + wide * 0.28, top + (gy - top) * 0.28); c.lineTo(x + wide * 0.1, top + (gy - top) * 0.24); c.lineTo(x - wide * 0.05, top + (gy - top) * 0.3); c.lineTo(x - wide * 0.28, top + (gy - top) * 0.28); c.fill();
      };
      peak(W * 0.22, H * 0.2, W * 0.32, shade('#7d8899', k * 0.85)); peak(W * 0.7, H * 0.08, W * 0.4, shade('#6a7586', k)); peak(W * 0.98, H * 0.3, W * 0.25, shade('#848fa0', k * 0.9));
      c.fillStyle = shade('#e9eef3', k); c.fillRect(0, gy, W, H - gy);
      c.fillStyle = shade('#b8c1cb', k); for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(80 + i * 140, gy + 50 + (i % 2) * 40, 40, 12, 0, 0, 7); c.fill(); }
    },
    beach(c, when, k) {
      const sea = H * 0.56, gy = H * 0.7;
      c.fillStyle = shade('#2f8fd0', k); c.fillRect(0, sea, W, gy - sea);
      c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 3;
      for (let i = 0; i < 12; i++) { const x = (i * 97) % W, y = sea + 12 + (i * 23) % (gy - sea - 20); c.beginPath(); c.arc(x, y, 14, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
      c.fillStyle = shade('#f2d68c', k); c.fillRect(0, gy, W, H - gy);
      c.strokeStyle = shade('#8b5a2b', k); c.lineWidth = 16; c.lineCap = 'round';
      c.beginPath(); c.moveTo(W * 0.88, H); c.quadraticCurveTo(W * 0.92, H * 0.6, W * 0.84, H * 0.3); c.stroke();
      c.strokeStyle = shade('#2f9e44', k); c.lineWidth = 12;
      [[-1, 0.2], [-0.6, -0.1], [0.4, -0.15], [0.9, 0.15], [0.1, 0.25]].forEach(([dx, dy]) => { c.beginPath(); c.moveTo(W * 0.84, H * 0.3); c.quadraticCurveTo(W * (0.84 + dx * 0.08), H * (0.24 + dy * 0.3), W * (0.84 + dx * 0.16), H * (0.32 + dy * 0.6)); c.stroke(); });
      c.fillStyle = shade('#e0b860', k); c.fillRect(W * 0.08, gy + 40, 70, 40); c.fillRect(W * 0.08 + 10, gy + 18, 16, 22); c.fillRect(W * 0.08 + 44, gy + 18, 16, 22);
    },
    lake(c, when, k) {
      const far = H * 0.55, gy = H * 0.82;
      c.fillStyle = shade('#5d8f5d', k * 0.85); c.beginPath(); c.moveTo(0, far); for (let x = 0; x <= W; x += 50) c.lineTo(x, far - 40 - 35 * Math.sin(x / 120 + 1)); c.lineTo(W, far); c.fill();
      c.fillStyle = shade('#3d8fd8', k); c.fillRect(0, far, W, gy - far);
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2;
      for (let i = 0; i < 10; i++) { const y = far + 14 + i * 14; c.beginPath(); c.moveTo((i * 131) % W, y); c.lineTo((i * 131) % W + 120, y); c.stroke(); }
      c.fillStyle = shade('#b5651d', k); c.beginPath(); c.moveTo(W * 0.12, far + 40); c.lineTo(W * 0.3, far + 40); c.lineTo(W * 0.27, far + 58); c.lineTo(W * 0.15, far + 58); c.fill();
      c.fillStyle = shade('#5aa83c', k); c.fillRect(0, gy, W, H - gy);
    },
    backyard(c, when, k, R) {
      const gy = H * GROUND;
      blob(c, W * 0.15, H * 0.32, 70, shade('#3e8e41', k * 0.9)); c.fillStyle = shade('#6b4423', k); c.fillRect(W * 0.15 - 10, H * 0.38, 20, H * 0.3);
      c.fillStyle = shade('#d9b382', k);
      for (let x = 0; x < W; x += 46) { c.beginPath(); c.moveTo(x + 4, gy); c.lineTo(x + 4, H * 0.48); c.lineTo(x + 21, H * 0.44); c.lineTo(x + 38, H * 0.48); c.lineTo(x + 38, gy); c.fill(); }
      c.fillRect(0, H * 0.54, W, 10); c.fillRect(0, H * 0.68, W, 10);
      c.fillStyle = shade('#5cb85c', k); c.fillRect(0, gy, W, H - gy);
      for (let i = 0; i < 26; i++) { c.fillStyle = pick(['#ff7ac6', '#ffd23f', '#ffffff', '#ff8a3d'], R); c.beginPath(); c.arc(R() * W, gy + 10 + R() * (H - gy - 20), 5, 0, 7); c.fill(); }
    },
    school(c, when, k) {
      const gy = H * GROUND;
      c.fillStyle = shade('#5cb85c', k); c.fillRect(0, gy, W, H - gy);
      c.fillStyle = shade('#b5523b', k); c.fillRect(W * 0.28, H * 0.3, W * 0.62, gy - H * 0.3);
      c.fillStyle = shade('#8e3d2c', k); c.fillRect(W * 0.26, H * 0.27, W * 0.66, 16);
      c.fillStyle = shade('#cfe8ff', k);
      for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) c.fillRect(W * 0.32 + i * W * 0.11, H * 0.36 + r * H * 0.16, W * 0.07, H * 0.1);
      c.fillStyle = shade('#6b4423', k); c.fillRect(W * 0.55, gy - H * 0.14, W * 0.08, H * 0.14);
      c.strokeStyle = shade('#bbbbbb', k); c.lineWidth = 5; c.beginPath(); c.moveTo(W * 0.14, gy); c.lineTo(W * 0.14, H * 0.18); c.stroke();
      c.fillStyle = shade('#3b6bd6', k); c.fillRect(W * 0.14, H * 0.18, 60, 36);
      c.fillStyle = shade('#ffffff', k); c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.fillText('SCHOOL', W * 0.59, H * 0.3 - 2);
    },
    store(c, when, k, R) {
      c.fillStyle = '#f4efe4'; c.fillRect(0, 0, W, H);
      windowOf(c, W * 0.04, H * 0.05, W * 0.2, H * 0.14, when, R);
      c.fillStyle = '#d9d2c3'; c.fillRect(0, H * 0.8, W, H * 0.2);
      c.strokeStyle = '#c4bcab'; c.lineWidth = 2; for (let x = 0; x < W; x += 60) { c.beginPath(); c.moveTo(x, H * 0.8); c.lineTo(x - 40, H); c.stroke(); }
      [0.06, 0.38, 0.7].forEach(x0 => {
        c.fillStyle = '#8d99a6'; c.fillRect(W * x0, H * 0.24, W * 0.26, H * 0.56);
        for (let r = 0; r < 4; r++) {
          const y = H * 0.26 + r * H * 0.135;
          c.fillStyle = '#6c7783'; c.fillRect(W * x0, y + H * 0.11, W * 0.26, 6);
          for (let i = 0; i < 6; i++) { c.fillStyle = pick(['#ff5a5f', '#ffd23f', '#30a7d7', '#3ddc84', '#ff8a3d', '#b57bff'], R); c.fillRect(W * x0 + 6 + i * W * 0.042, y + 10 + R() * 10, W * 0.034, H * 0.11 - 12 - R() * 10); }
        }
      });
      c.fillStyle = '#ffd23f'; c.fillRect(W * 0.4, H * 0.08, W * 0.22, H * 0.09);
      c.fillStyle = '#7a1022'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText('CEREAL', W * 0.51, H * 0.145);
    },
    library(c, when, k, R) {
      c.fillStyle = '#e9dcc4'; c.fillRect(0, 0, W, H);
      windowOf(c, W * 0.74, H * 0.06, W * 0.2, H * 0.16, when, R);
      c.fillStyle = '#a0703f'; c.fillRect(0, H * 0.8, W, H * 0.2);
      [0.03, 0.36].forEach(x0 => {
        c.fillStyle = '#7a4b24'; c.fillRect(W * x0, H * 0.06, W * 0.3, H * 0.74);
        for (let r = 0; r < 5; r++) {
          const y = H * 0.08 + r * H * 0.142;
          let x = W * x0 + 8;
          while (x < W * (x0 + 0.3) - 14) { const w = 8 + R() * 10; c.fillStyle = pick(['#c0392b', '#2e86c1', '#27ae60', '#f39c12', '#8e44ad', '#d35400', '#16a085'], R); c.fillRect(x, y + 6 + R() * 8, w, H * 0.12 - 8 - R() * 8); x += w + 2; }
          c.fillStyle = '#5c3618'; c.fillRect(W * x0, y + H * 0.125, W * 0.3, 7);
        }
      });
    },
    bathtub(c, when, k, R) {
      c.fillStyle = '#d6eef5'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#b9dbe6'; c.lineWidth = 2;
      for (let x = 0; x < W; x += 50) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H * 0.82); c.stroke(); }
      for (let y = 0; y < H * 0.82; y += 50) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      windowOf(c, W * 0.06, H * 0.08, W * 0.18, H * 0.15, when, R);
      c.fillStyle = '#9fc9d6'; c.fillRect(0, H * 0.82, W, H * 0.18);
    },
    bathtubFront(c) {
      c.fillStyle = '#ffffff'; c.strokeStyle = '#c9d6dc'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(W * 0.12, H * 0.62); c.lineTo(W * 0.88, H * 0.62); c.quadraticCurveTo(W * 0.88, H * 0.88, W * 0.74, H * 0.88); c.lineTo(W * 0.26, H * 0.88); c.quadraticCurveTo(W * 0.12, H * 0.88, W * 0.12, H * 0.62); c.fill(); c.stroke();
      c.fillStyle = '#d4af37'; c.fillRect(W * 0.26, H * 0.88, 16, 26); c.fillRect(W * 0.72, H * 0.88, 16, 26);
      c.fillStyle = 'rgba(255,255,255,0.95)';
      for (let i = 0; i < 18; i++) { c.beginPath(); c.arc(W * 0.16 + i * W * 0.04, H * 0.61 - (i % 3) * 8, 14 + (i % 4) * 4, 0, 7); c.fill(); }
    },
    moon(c, when, k, R) {
      c.fillStyle = '#05060f'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { c.globalAlpha = 0.3 + R() * 0.7; c.beginPath(); c.arc(R() * W, R() * H * 0.6, 0.6 + R() * 1.2, 0, 7); c.fill(); } c.globalAlpha = 1;
      c.fillStyle = '#2e86c1'; c.beginPath(); c.arc(W * 0.8, H * 0.2, 44, 0, 7); c.fill();
      c.fillStyle = '#3ddc84'; c.beginPath(); c.ellipse(W * 0.79, H * 0.18, 18, 12, 0.6, 0, 7); c.ellipse(W * 0.82, H * 0.24, 12, 8, -0.4, 0, 7); c.fill();
      c.fillStyle = '#b9b9b9'; c.beginPath(); c.moveTo(0, H * 0.66); for (let x = 0; x <= W; x += 40) c.lineTo(x, H * 0.66 - 12 * Math.sin(x / 70)); c.lineTo(W, H); c.lineTo(0, H); c.fill();
      c.fillStyle = '#9a9a9a'; [[0.15, 0.8, 50], [0.45, 0.9, 34], [0.8, 0.78, 60], [0.62, 0.72, 22]].forEach(([x, y, r]) => { c.beginPath(); c.ellipse(W * x, H * y, r, r * 0.32, 0, 0, 7); c.fill(); });
      c.strokeStyle = '#ddd'; c.lineWidth = 3; c.beginPath(); c.moveTo(W * 0.12, H * 0.7); c.lineTo(W * 0.12, H * 0.48); c.stroke();
      c.fillStyle = '#ffcb05'; c.fillRect(W * 0.12, H * 0.48, 54, 30); c.fillStyle = '#1d1d22'; c.font = 'bold 22px sans-serif'; c.textAlign = 'left'; c.fillText('👣', W * 0.12 + 14, H * 0.48 + 23);
    },
    zoo(c, when, k) {
      const gy = H * GROUND;
      c.fillStyle = shade('#5cb85c', k); c.fillRect(0, H * 0.52, W, H);
      c.fillStyle = shade('#4aa3df', k); c.beginPath(); c.ellipse(W * 0.74, H * 0.6, W * 0.2, H * 0.07, 0, 0, 7); c.fill();
      c.fillStyle = shade('#c8c8c8', k); c.beginPath(); c.ellipse(W * 0.6, H * 0.57, 50, 18, 0, 0, 7); c.fill();
      [[0.56, 0.5], [0.62, 0.49], [0.86, 0.52]].forEach(([x, y]) => {
        c.fillStyle = shade('#1d1d22', k); c.beginPath(); c.ellipse(W * x, H * y, 13, 22, 0, 0, 7); c.fill();
        c.fillStyle = shade('#ffffff', k); c.beginPath(); c.ellipse(W * x, H * y + 5, 8, 15, 0, 0, 7); c.fill();
        c.fillStyle = shade('#ff8a3d', k); c.beginPath(); c.moveTo(W * x, H * y - 14); c.lineTo(W * x + 10, H * y - 11); c.lineTo(W * x, H * y - 8); c.fill();
      });
      c.fillStyle = shade('#8b6b4a', k);
      for (let x = 0; x < W; x += 32) c.fillRect(x, H * 0.6, 8, gy - H * 0.6);
      c.fillRect(0, H * 0.62, W, 8); c.fillRect(0, H * 0.7, W, 8);
      c.fillStyle = shade('#a0703f', k); c.fillRect(W * 0.06, H * 0.36, 150, 46); c.fillRect(W * 0.06 + 70, H * 0.36 + 46, 10, 60);
      c.fillStyle = shade('#fff7e0', k); c.font = 'bold 24px sans-serif'; c.textAlign = 'center'; c.fillText('PENGUINS', W * 0.06 + 75, H * 0.36 + 32);
      c.fillStyle = shade('#5cb85c', k); c.fillRect(0, gy, W, H - gy);
    },
    desert(c, when, k, R) {
      const gy = H * 0.72;
      c.fillStyle = shade('#c47a4f', k * 0.85);                       // flat-topped hills far away
      [[0.04, 0.3, 74], [0.6, 0.8, 48]].forEach(([a, b, h]) => { c.beginPath(); c.moveTo(W * a, gy); c.lineTo(W * a + 30, gy - h); c.lineTo(W * b - 30, gy - h); c.lineTo(W * b, gy); c.fill(); });
      c.fillStyle = shade('#e6be78', k * 0.92); c.beginPath(); c.moveTo(0, gy); for (let x = 0; x <= W; x += 40) c.lineTo(x, gy - 18 - 16 * Math.sin(x / 110)); c.lineTo(W, H); c.lineTo(0, H); c.fill();
      c.fillStyle = shade('#f2d391', k); c.fillRect(0, gy + 24, W, H - gy - 24);
      c.strokeStyle = shade('#d9b46e', k); c.lineWidth = 2;
      for (let i = 0; i < 7; i++) { const y = gy + 44 + i * 19; c.beginPath(); c.moveTo(R() * W * 0.4, y); c.quadraticCurveTo(W * 0.5, y - 6, W * 0.6 + R() * W * 0.4, y); c.stroke(); }
      const cactus = (x, base, h) => {
        c.strokeStyle = shade('#3f8f4a', k); c.lineCap = 'round'; c.lineWidth = h * 0.16;
        c.beginPath(); c.moveTo(x, base); c.lineTo(x, base - h);
        c.moveTo(x, base - h * 0.45); c.lineTo(x - h * 0.22, base - h * 0.45); c.lineTo(x - h * 0.22, base - h * 0.72);
        c.moveTo(x, base - h * 0.6); c.lineTo(x + h * 0.2, base - h * 0.6); c.lineTo(x + h * 0.2, base - h * 0.85); c.stroke();
        c.lineCap = 'butt';
      };
      cactus(W * 0.1, H * 0.96, H * 0.5); cactus(W * 0.9, H * 0.92, H * 0.42); cactus(W * 0.37, gy + 8, H * 0.13);
    },
    jungle(c, when, k, R) {
      const gy = H * GROUND;
      for (let i = 0; i < 12; i++) blob(c, (i + R() * 0.6) * W / 11, gy - 110 - R() * 90, 60 + R() * 40, shade(['#2e6b34', '#3c7f3a', '#255d2e'][i % 3], k * 0.85));
      c.fillStyle = shade('#5b3f26', k * 0.8); [0.18, 0.52, 0.83].forEach(x => c.fillRect(W * x - 12, gy - 200, 24, 200));
      c.fillStyle = shade('#3f7d2f', k); c.fillRect(0, gy, W, H - gy);
      c.lineWidth = 4;
      for (let i = 0; i < 9; i++) {                                  // creepers hanging from the top
        const x = (i + 0.4) * W / 9, long = 90 + R() * 170;
        c.strokeStyle = shade('#2f7a2a', k); c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 30 * Math.sin(i), long * 0.6, x + 10, long); c.stroke();
        c.fillStyle = shade('#4aa53a', k); c.beginPath(); c.ellipse(x + 10, long, 9, 5, 0.6, 0, 7); c.fill();
      }
      for (let i = 0; i < 12; i++) { c.fillStyle = shade(pick(['#ff5a8a', '#ffb020', '#ff7a2e', '#c86bff'], R), k); c.beginPath(); c.arc(R() * W, gy + 8 + R() * (H - gy - 16), 5, 0, 7); c.fill(); }
    },
    jungleFront(c, when, k) {                                        // big leaves in the corners
      [[30, H, -0.5, 90], [92, H + 10, -0.15, 110], [W - 40, H, 0.5, 95], [W - 112, H + 10, 0.2, 80]].forEach(([x, y, turn, r], i) => {
        c.save(); c.translate(x, y); c.rotate(turn);
        c.fillStyle = shade(i % 2 ? '#2f8a3a' : '#3ea24a', k); c.beginPath(); c.ellipse(0, -r, r * 0.42, r, 0, 0, 7); c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r * 1.9); c.stroke();
        c.restore();
      });
    },
    farm(c, when, k) {
      const gy = H * GROUND;
      c.fillStyle = shade('#7cbf5a', k * 0.9); c.beginPath(); c.moveTo(0, gy - 30); c.quadraticCurveTo(W * 0.5, gy - 110, W, gy - 40); c.lineTo(W, gy); c.lineTo(0, gy); c.fill();
      const bx = W * 0.05, bw = W * 0.3, top = gy - 200;              // the big red barn
      c.fillStyle = shade('#c0392b', k); c.fillRect(bx, top + 64, bw, gy - top - 64);
      c.fillStyle = shade('#8e2a20', k); c.beginPath(); c.moveTo(bx - 14, top + 68); c.lineTo(bx + bw / 2, top); c.lineTo(bx + bw + 14, top + 68); c.fill();
      c.fillStyle = shade('#f5efe0', k); c.fillRect(bx + bw * 0.32, gy - 92, bw * 0.36, 92); c.fillRect(bx + bw * 0.42, top + 78, bw * 0.16, 30);
      c.strokeStyle = shade('#c0392b', k); c.lineWidth = 5; c.beginPath(); c.moveTo(bx + bw * 0.32, gy - 92); c.lineTo(bx + bw * 0.68, gy); c.moveTo(bx + bw * 0.68, gy - 92); c.lineTo(bx + bw * 0.32, gy); c.stroke();
      c.fillStyle = shade('#b8c2cc', k); c.fillRect(W * 0.38, gy - 230, 60, 230); c.beginPath(); c.arc(W * 0.38 + 30, gy - 230, 30, Math.PI, 0); c.fill();   // the silo
      c.fillStyle = shade('#d9b382', k);                              // the fence
      for (let x = W * 0.55; x < W; x += 40) c.fillRect(x, gy - 52, 8, 52);
      c.fillRect(W * 0.55, gy - 44, W * 0.45, 7); c.fillRect(W * 0.55, gy - 24, W * 0.45, 7);
      c.fillStyle = shade('#e8c55a', k); [[0.74, gy - 40], [0.88, gy - 30]].forEach(([x, y]) => { c.beginPath(); c.ellipse(W * x, y, 36, 24, 0, 0, 7); c.fill(); });   // hay
      c.fillStyle = shade('#6fb24a', k); c.fillRect(0, gy, W, H - gy);
      c.strokeStyle = shade('#5a9a3c', k); c.lineWidth = 3; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, gy + 16 + i * 24); c.lineTo(W, gy + 10 + i * 26); c.stroke(); }
    },
    fair(c, when, k) {
      const gy = H * GROUND, night = k < 0.7;
      const fx = W * 0.72, fy = H * 0.34, r = H * 0.29;              // the Ferris wheel
      c.strokeStyle = shade('#e9e9f0', k); c.lineWidth = 8; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx - r * 0.55, gy); c.moveTo(fx, fy); c.lineTo(fx + r * 0.55, gy); c.stroke();
      c.lineWidth = 6; c.beginPath(); c.arc(fx, fy, r, 0, 7); c.stroke();
      c.lineWidth = 2.5; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + Math.cos(a) * r, fy + Math.sin(a) * r); c.stroke(); }
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; c.fillStyle = shade(['#ff5a5f', '#ffd23f', '#30a7d7', '#3ddc84'][i % 4], k); c.fillRect(fx + Math.cos(a) * r - 12, fy + Math.sin(a) * r, 24, 18); }
      const tx = W * 0.2, tw = W * 0.34, ty = gy - 170;              // the striped tent
      for (let i = 0; i < 8; i++) {
        c.fillStyle = shade(i % 2 ? '#ffffff' : '#e53935', k);
        c.fillRect(tx - tw / 2 + i * tw / 8, ty + 60, tw / 8 + 1, gy - ty - 60);
        c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx - tw / 2 + i * tw / 8, ty + 62); c.lineTo(tx - tw / 2 + (i + 1) * tw / 8, ty + 62); c.fill();
      }
      c.fillStyle = shade('#ffd23f', k); c.fillRect(tx - 2, ty - 30, 4, 32); c.beginPath(); c.moveTo(tx, ty - 30); c.lineTo(tx + 26, ty - 20); c.lineTo(tx, ty - 10); c.fill();
      c.fillStyle = shade('#d9b382', k); c.fillRect(0, gy, W, H - gy);
      c.strokeStyle = shade('#555555', k); c.lineWidth = 2; c.beginPath(); c.moveTo(0, 40); c.quadraticCurveTo(W / 2, 110, W, 40); c.stroke();   // bunting
      for (let i = 0; i < 14; i++) { const u = (i + 0.5) / 14, x = u * W, y = 40 + 140 * u * (1 - u); c.fillStyle = shade(['#ff5a5f', '#ffd23f', '#30a7d7', '#3ddc84', '#b57bff'][i % 5], k); c.beginPath(); c.moveTo(x - 14, y); c.lineTo(x + 14, y); c.lineTo(x, y + 26); c.fill(); }
      if (night) for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; c.fillStyle = 'rgba(255,230,140,0.95)'; c.beginPath(); c.arc(fx + Math.cos(a) * r, fy + Math.sin(a) * r, 4, 0, 7); c.fill(); }   // its lights, at night
    },
    castle(c, when, k) {
      const gy = H * GROUND, stone = shade('#9aa3ad', k), dark = shade('#6f7883', k);
      c.fillStyle = shade('#6aa84f', k * 0.9); c.fillRect(0, gy - 40, W, 40);
      c.fillStyle = stone; c.fillRect(W * 0.16, gy - 200, W * 0.68, 200);
      for (let x = W * 0.16; x < W * 0.84 - 10; x += 48) c.fillRect(x, gy - 218, 24, 18);          // battlements
      [[0.1, 260], [0.9, 260], [0.5, 300]].forEach(([x, h]) => {        // the towers, with pointed roofs and flags
        c.fillStyle = stone; c.fillRect(W * x - 46, gy - h, 92, h);
        c.fillStyle = shade('#3a5fb0', k); c.beginPath(); c.moveTo(W * x - 56, gy - h); c.lineTo(W * x, gy - h - 110); c.lineTo(W * x + 56, gy - h); c.fill();
        c.strokeStyle = shade('#444444', k); c.lineWidth = 3; c.beginPath(); c.moveTo(W * x, gy - h - 110); c.lineTo(W * x, gy - h - 146); c.stroke();
        c.fillStyle = shade('#ffd23f', k); c.beginPath(); c.moveTo(W * x, gy - h - 146); c.lineTo(W * x + 32, gy - h - 136); c.lineTo(W * x, gy - h - 126); c.fill();
        c.fillStyle = dark; c.fillRect(W * x - 10, gy - h + 40, 20, 34);
      });
      c.fillStyle = shade('#4a3423', k); c.beginPath(); c.moveTo(W * 0.43, gy); c.lineTo(W * 0.43, gy - 90); c.arc(W * 0.5, gy - 90, W * 0.07, Math.PI, 0); c.lineTo(W * 0.57, gy); c.fill();   // the gate
      c.fillStyle = shade('#3d8fd8', k); c.fillRect(0, gy, W, 26);    // the moat, the drawbridge, and the grass this side of it
      c.fillStyle = shade('#6b4a2a', k); c.fillRect(W * 0.43, gy, W * 0.14, 26);
      c.fillStyle = shade('#5cb85c', k); c.fillRect(0, gy + 26, W, H - gy - 26);
    },
    sea(c, when, k, R) {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, shade('#3aa6e8', k)); g.addColorStop(1, shade('#0b3d73', k));
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,0.08)';                         // light from far above
      for (let i = 0; i < 6; i++) { const x = (i + 0.3) * W / 6; c.beginPath(); c.moveTo(x - 20, 0); c.lineTo(x + 30, 0); c.lineTo(x + 120, H * 0.8); c.lineTo(x + 40, H * 0.8); c.fill(); }
      for (let i = 0; i < 6; i++) blob(c, (i + R() * 0.5) * W / 5, H * 0.74, 40 + R() * 30, shade('#2c5a78', k));
      c.fillStyle = shade('#d9c48a', k); c.beginPath(); c.moveTo(0, H * 0.78); for (let x = 0; x <= W; x += 40) c.lineTo(x, H * 0.78 - 10 * Math.sin(x / 90)); c.lineTo(W, H); c.lineTo(0, H); c.fill();
      const coral = (x, y, colour) => { c.strokeStyle = colour; c.lineCap = 'round'; c.lineWidth = 10; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 60); c.moveTo(x, y - 30); c.lineTo(x - 26, y - 70); c.moveTo(x, y - 40); c.lineTo(x + 24, y - 80); c.stroke(); c.lineCap = 'butt'; };
      coral(W * 0.12, H * 0.92, shade('#ff7a8a', k)); coral(W * 0.86, H * 0.9, shade('#ffa24c', k)); coral(W * 0.3, H * 0.84, shade('#c86bff', k));
      for (let i = 0; i < 5; i++) { c.fillStyle = shade(pick(['#fff0e0', '#ffd6e0', '#ffe9a8'], R), k); c.beginPath(); c.arc(R() * W, H * 0.86 + R() * H * 0.12, 6, Math.PI, 0); c.fill(); }
      for (let i = 0; i < 5; i++) {                                   // fish going by
        const x = 40 + R() * (W - 80), y = H * (0.12 + R() * 0.4);
        c.fillStyle = shade(pick(['#ffd23f', '#ff8a3d', '#30d0c0', '#ff6fb5'], R), k);
        c.beginPath(); c.ellipse(x, y, 16, 9, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x + 14, y); c.lineTo(x + 26, y - 8); c.lineTo(x + 26, y + 8); c.fill();
      }
    },
    seaFront(c, when, k, t) {                                        // weed swaying in front, and bubbles going up
      const now = t || 0;
      c.strokeStyle = shade('#2f9a4a', k); c.lineWidth = 7; c.lineCap = 'round';
      [[24, 150], [60, 110], [W - 30, 170], [W - 70, 120]].forEach(([x, h], i) => { c.beginPath(); c.moveTo(x, H); for (let y = 10; y <= h; y += 10) c.lineTo(x + 10 * Math.sin(y / 25 + now * 1.5 + i), H - y); c.stroke(); });
      c.lineCap = 'butt';
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2;
      for (let i = 0; i < 10; i++) { const up = (now * 0.25 + i / 10) % 1; c.beginPath(); c.arc((i * 89) % W + 6 * Math.sin(now * 2 + i), H - up * H, 3 + (i % 3) * 2, 0, 7); c.stroke(); }
    },
    northpole(c, when, k) {
      const gy = H * 0.7;
      c.fillStyle = shade('#d8eef8', k * 0.92);                        // icebergs far away
      [[0.15, 90, 120], [0.55, 60, 90], [0.9, 110, 140]].forEach(([x, h, w]) => { c.beginPath(); c.moveTo(W * x - w, gy); c.lineTo(W * x - w * 0.3, gy - h); c.lineTo(W * x + w * 0.2, gy - h * 0.7); c.lineTo(W * x + w, gy); c.fill(); });
      c.fillStyle = shade('#f4fbff', k); c.fillRect(0, gy, W, H - gy);
      c.fillStyle = shade('#cfe3ef', k); for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(60 + i * 150, gy + 60 + (i % 2) * 50, 50, 12, 0, 0, 7); c.fill(); }
      const ix = W * 0.2, iy = gy + 64, ir = 92;                       // the igloo
      c.fillStyle = shade('#ffffff', k); c.beginPath(); c.arc(ix, iy, ir, Math.PI, 0); c.fill();
      c.strokeStyle = shade('#b9d4e6', k); c.lineWidth = 2; c.beginPath(); c.arc(ix, iy, ir, Math.PI, 0); c.stroke();
      for (let row = 1; row < 4; row++) { const y = iy - row * ir / 4, half = Math.sqrt(Math.max(0, ir * ir - (iy - y) ** 2)); c.beginPath(); c.moveTo(ix - half, y); c.lineTo(ix + half, y); c.stroke(); }
      c.fillStyle = shade('#3a5470', k); c.beginPath(); c.arc(ix + 12, iy, 30, Math.PI, 0); c.fill();
      const px = W * 0.86;                                             // the pole, striped, with its sign
      for (let i = 0; i < 9; i++) { c.fillStyle = shade(i % 2 ? '#ffffff' : '#e53935', k); c.fillRect(px - 9, gy + 70 - (i + 1) * 30, 18, 30); }
      c.fillStyle = shade('#ffd23f', k); c.beginPath(); c.arc(px, gy - 200, 14, 0, 7); c.fill();
      c.fillStyle = shade('#8b5a2b', k); c.fillRect(px - 76, gy - 136, 152, 40);
      c.fillStyle = shade('#ffffff', k); c.font = 'bold 20px sans-serif'; c.textAlign = 'center'; c.fillText('NORTH POLE', px, gy - 109);
    },
    treehouse(c, when, k, R) {
      for (let i = 0; i < 9; i++) blob(c, (i + R() * 0.5) * W / 8, 40 + R() * 80, 70 + R() * 30, shade(['#3e8e41', '#4fa34a', '#2f7d32'][i % 3], k * 0.92));
      c.fillStyle = shade('#6b4423', k); c.fillRect(W * 0.62, 60, 90, H * 0.8);
      c.strokeStyle = shade('#6b4423', k); c.lineWidth = 22; c.lineCap = 'round';
      c.beginPath(); c.moveTo(W * 0.66, 220); c.lineTo(W * 0.95, 130); c.moveTo(W * 0.64, 300); c.lineTo(W * 0.42, 200); c.stroke(); c.lineCap = 'butt';
      const hx = W * 0.05, hy = H * 0.42, hw = W * 0.32, hh = H * 0.38;  // the little house
      c.fillStyle = shade('#c48a4a', k); c.fillRect(hx, hy, hw, hh);
      c.strokeStyle = shade('#9a6630', k); c.lineWidth = 2; for (let y = hy + 18; y < hy + hh; y += 18) { c.beginPath(); c.moveTo(hx, y); c.lineTo(hx + hw, y); c.stroke(); }
      c.fillStyle = shade('#a0462e', k); c.beginPath(); c.moveTo(hx - 18, hy + 4); c.lineTo(hx + hw / 2, hy - 80); c.lineTo(hx + hw + 18, hy + 4); c.fill();
      windowOf(c, hx + hw * 0.14, hy + hh * 0.2, hw * 0.32, hh * 0.28, when, R);
      c.fillStyle = shade('#5a3a20', k); c.fillRect(hx + hw * 0.6, hy + hh * 0.36, hw * 0.26, hh * 0.64);
      c.fillStyle = shade('#a0703f', k); c.fillRect(0, H * 0.8, W, H * 0.2);   // the deck, and its rail
      c.strokeStyle = shade('#7a5230', k); c.lineWidth = 2; for (let x = 0; x < W; x += 46) { c.beginPath(); c.moveTo(x, H * 0.8); c.lineTo(x, H); c.stroke(); }
      c.fillStyle = shade('#8b5a2b', k); c.fillRect(0, H * 0.66, W, 10); for (let x = 20; x < W; x += 70) c.fillRect(x, H * 0.66, 10, H * 0.14);
      c.strokeStyle = shade('#d9c08a', k); c.lineWidth = 4; c.beginPath();       // the rope ladder
      c.moveTo(W * 0.86, H * 0.8); c.lineTo(W * 0.86, H); c.moveTo(W * 0.93, H * 0.8); c.lineTo(W * 0.93, H);
      for (let y = H * 0.84; y < H; y += 24) { c.moveTo(W * 0.86, y); c.lineTo(W * 0.93, y); }
      c.stroke();
    },
    kitchen(c, when, k, R) {
      c.fillStyle = '#fbf1d6'; c.fillRect(0, 0, W, H);
      windowOf(c, W * 0.38, H * 0.08, W * 0.24, H * 0.2, when, R);
      c.fillStyle = '#7fb8a4'; c.fillRect(0, H * 0.04, W * 0.32, H * 0.22); c.fillRect(W * 0.68, H * 0.04, W * 0.32, H * 0.22);   // cupboards up high
      c.strokeStyle = '#5e9483'; c.lineWidth = 3; [0, 0.16, 0.68, 0.84].forEach(x => c.strokeRect(W * x + 6, H * 0.06, W * 0.16 - 12, H * 0.18));
      c.fillStyle = '#e6eef2'; c.fillRect(0, H * 0.32, W, H * 0.2);   // tiles
      c.strokeStyle = '#c9d6dc'; c.lineWidth = 1;
      for (let x = 0; x <= W; x += 32) { c.beginPath(); c.moveTo(x, H * 0.32); c.lineTo(x, H * 0.52); c.stroke(); }
      for (let y = H * 0.32; y <= H * 0.52; y += 30) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      c.fillStyle = '#7fb8a4'; c.fillRect(0, H * 0.52, W * 0.34, H * 0.28); c.fillStyle = '#d9cbb0'; c.fillRect(0, H * 0.5, W * 0.34, 14);   // the counter and the cooker
      c.fillStyle = '#e8e8ea'; c.fillRect(W * 0.04, H * 0.56, W * 0.22, H * 0.22); c.fillStyle = '#2b2b33'; c.fillRect(W * 0.07, H * 0.6, W * 0.16, H * 0.12);
      c.fillStyle = '#c0392b'; c.fillRect(W * 0.12 - 34, H * 0.44, 68, H * 0.06); c.beginPath(); c.ellipse(W * 0.12, H * 0.44, 34, 10, 0, 0, 7); c.fill();   // a pot on the hob
      c.fillStyle = '#f4f6f8'; c.fillRect(W * 0.74, H * 0.3, W * 0.22, H * 0.5);   // the fridge, with things stuck to it
      c.strokeStyle = '#c9d0d6'; c.lineWidth = 3; c.strokeRect(W * 0.74, H * 0.3, W * 0.22, H * 0.5); c.beginPath(); c.moveTo(W * 0.74, H * 0.48); c.lineTo(W * 0.96, H * 0.48); c.stroke();
      [['#ffd23f', 0.78, 0.36], ['#30a7d7', 0.86, 0.4], ['#ff5a5f', 0.8, 0.56], ['#3ddc84', 0.9, 0.62]].forEach(([colour, x, y]) => { c.fillStyle = colour; c.fillRect(W * x, H * y, 26, 22); });
      for (let y = H * 0.8; y < H; y += 30) for (let x = 0; x < W; x += 30) { c.fillStyle = Math.round((x + y) / 30) % 2 ? '#2b2b33' : '#f2f2f2'; c.fillRect(x, y, 30, 30); }   // the floor
    },
    spaceship(c, when, k, R) {
      c.fillStyle = '#5d6b7d'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#4a5666'; c.lineWidth = 3; for (let x = 0; x <= W; x += 100) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H * 0.82); c.stroke(); }
      c.fillStyle = '#8796a8'; for (let x = 10; x < W; x += 100) for (let y = 14; y < H * 0.8; y += 60) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }   // rivets
      [[W * 0.2, H * 0.27, 70, false], [W * 0.8, H * 0.27, 70, true]].forEach(([x, y, r, earth]) => {   // two round windows: the stars, and the Earth
        c.fillStyle = '#c4ccd6'; c.beginPath(); c.arc(x, y, r + 12, 0, 7); c.fill();
        c.fillStyle = '#05060f'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
        c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip();
        c.fillStyle = '#fff'; for (let i = 0; i < 30; i++) { c.globalAlpha = 0.4 + R() * 0.6; c.beginPath(); c.arc(x - r + R() * 2 * r, y - r + R() * 2 * r, 0.8 + R() * 1.2, 0, 7); c.fill(); }
        c.globalAlpha = 1;
        if (earth) { c.fillStyle = '#2e86c1'; c.beginPath(); c.arc(x + 20, y + 24, 44, 0, 7); c.fill(); c.fillStyle = '#3ddc84'; c.beginPath(); c.ellipse(x + 10, y + 14, 16, 10, 0.5, 0, 7); c.ellipse(x + 36, y + 40, 12, 8, -0.3, 0, 7); c.fill(); }
        c.restore();
      });
      c.fillStyle = '#39424f'; c.fillRect(W * 0.28, H * 0.5, W * 0.44, H * 0.32);   // the desk, its screen and its buttons
      c.fillStyle = '#1d2530'; c.fillRect(W * 0.31, H * 0.53, W * 0.38, H * 0.1);
      c.strokeStyle = '#3ddc84'; c.lineWidth = 2; c.beginPath(); c.moveTo(W * 0.32, H * 0.58); for (let x = 6; x <= W * 0.36; x += 6) c.lineTo(W * 0.32 + x, H * 0.58 + 10 * Math.sin(x / 12)); c.stroke();
      for (let i = 0; i < 10; i++) { c.fillStyle = ['#ff5a5f', '#ffd23f', '#3ddc84', '#30a7d7', '#4a5563'][i % 5]; c.beginPath(); c.arc(W * 0.32 + i * W * 0.04, H * 0.7, 7, 0, 7); c.fill(); }
      c.fillStyle = '#3d4654'; c.fillRect(0, H * 0.82, W, H * 0.18);   // the floor
      c.strokeStyle = '#2e3541'; c.lineWidth = 2; for (let x = 0; x < W + 40; x += 50) { c.beginPath(); c.moveTo(x, H * 0.82); c.lineTo(x - 30, H); c.stroke(); }
    },
    ship(c, when, k) {
      const sea = H * 0.5;
      c.fillStyle = shade('#2f7fc0', k); c.fillRect(0, sea, W, H * 0.2);
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2; for (let i = 0; i < 12; i++) { const x = (i * 113) % W, y = sea + 12 + (i * 17) % (H * 0.15); c.beginPath(); c.arc(x, y, 10, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
      c.fillStyle = shade('#5a9a5a', k * 0.85); c.beginPath(); c.ellipse(W * 0.32, sea, 70, 16, 0, Math.PI, 0); c.fill();   // an island far away
      const mx = W * 0.14;                                             // the mast, its sails and its flag
      c.fillStyle = shade('#6b4423', k); c.fillRect(mx - 8, 20, 16, H * 0.7);
      c.fillStyle = shade('#f8f3e6', k); c.beginPath(); c.moveTo(mx + 10, 44); c.quadraticCurveTo(mx + 170, 130, mx + 10, 250); c.fill(); c.beginPath(); c.moveTo(mx + 10, 270); c.quadraticCurveTo(mx + 150, 330, mx + 10, 390); c.fill();
      c.fillStyle = shade('#e53935', k); c.beginPath(); c.moveTo(mx, 20); c.lineTo(mx + 50, 32); c.lineTo(mx, 44); c.fill();
      c.strokeStyle = shade('#cdb68a', k); c.lineWidth = 2; c.beginPath(); c.moveTo(mx, 30); c.lineTo(W * 0.02, H * 0.64); c.moveTo(mx, 30); c.lineTo(W * 0.42, H * 0.64); c.stroke();
      c.fillStyle = shade('#8b5a2b', k); c.fillRect(0, H * 0.62, W, 12); for (let x = 10; x < W; x += 60) c.fillRect(x, H * 0.62, 10, H * 0.1);   // the rail and the deck
      c.fillStyle = shade('#b07a45', k); c.fillRect(0, H * 0.72, W, H * 0.28);
      c.strokeStyle = shade('#8a5c30', k); c.lineWidth = 2; for (let y = H * 0.72; y < H; y += 22) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      const wx = W * 0.86, wy = H * 0.52;                              // the ship's wheel
      c.fillStyle = shade('#6b4423', k); c.fillRect(wx - 8, wy, 16, H * 0.72 - wy);
      c.strokeStyle = shade('#6b4423', k); c.lineWidth = 8; c.beginPath(); c.arc(wx, wy, 50, 0, 7); c.stroke();
      c.lineWidth = 5; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; c.beginPath(); c.moveTo(wx + Math.cos(a) * 14, wy + Math.sin(a) * 14); c.lineTo(wx + Math.cos(a) * 66, wy + Math.sin(a) * 66); c.stroke(); }
    },
    airport(c, when, k) {
      const gy = H * 0.66;
      c.fillStyle = shade('#c9d1da', k); c.fillRect(W * 0.3, gy - 70, W * 0.5, 70);   // the terminal
      c.fillStyle = shade('#7fb3d9', k); for (let x = W * 0.32; x < W * 0.78; x += 30) c.fillRect(x, gy - 58, 20, 26);
      const cx = W * 0.1;                                              // the control tower
      c.fillStyle = shade('#b0b8c2', k); c.fillRect(cx, gy - 230, 34, 230);
      c.fillStyle = shade('#5f7d95', k); c.beginPath(); c.moveTo(cx - 30, gy - 230); c.lineTo(cx + 64, gy - 230); c.lineTo(cx + 54, gy - 284); c.lineTo(cx - 20, gy - 284); c.fill();
      c.fillStyle = shade('#8fc7ee', k); c.fillRect(cx - 16, gy - 276, 66, 32);
      c.strokeStyle = shade('#888888', k); c.lineWidth = 4; c.beginPath(); c.moveTo(W * 0.9, gy); c.lineTo(W * 0.9, gy - 110); c.stroke();   // the windsock
      for (let i = 0; i < 4; i++) { c.fillStyle = shade(i % 2 ? '#ffffff' : '#ff7a1a', k); c.beginPath(); c.moveTo(W * 0.9 + i * 18, gy - 110 + i * 3); c.lineTo(W * 0.9 + (i + 1) * 18, gy - 107 + i * 3); c.lineTo(W * 0.9 + (i + 1) * 18, gy - 88 - i * 2); c.lineTo(W * 0.9 + i * 18, gy - 85 - i * 2); c.fill(); }
      c.fillStyle = shade('#6fb24a', k); c.fillRect(0, gy, W, H - gy);  // the grass, the runway and its dashes
      c.fillStyle = shade('#55595f', k); c.fillRect(0, H * 0.74, W, H * 0.18);
      c.fillStyle = shade('#ffffff', k); for (let x = 20; x < W; x += 90) c.fillRect(x, H * 0.82, 50, 8);
      plane(c, W * 0.62, H * 0.2, 0.9, -0.18, k);                     // one taking off
    },
  };

  // what the creature was doing, drawn with it: [how it moves, what goes with it]
  const EXTRAS = {
    sleeping(c, x, y, s, t) { c.fillStyle = '#fff'; c.textAlign = 'center'; for (let i = 0; i < 3; i++) { const p = (t * 0.35 + i / 3) % 1; c.globalAlpha = 1 - p; c.font = `bold ${Math.round(s * (0.06 + 0.04 * p))}px sans-serif`; c.fillText('Z', x + s * (0.18 + 0.12 * p), y - s * (0.2 + 0.28 * p)); } c.globalAlpha = 1; },
    singing(c, x, y, s, t) { c.fillStyle = '#ffd23f'; c.textAlign = 'center'; c.font = `${Math.round(s * 0.09)}px sans-serif`; for (let i = 0; i < 3; i++) { const p = (t * 0.45 + i / 3) % 1; c.globalAlpha = 1 - p; c.fillText(i % 2 ? '♪' : '♫', x - s * 0.2 + i * s * 0.2 + Math.sin(t * 3 + i) * 10, y - s * (0.25 + 0.3 * p)); } c.globalAlpha = 1; },
    bubblebath(c, x, y, s, t) { c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2; for (let i = 0; i < 7; i++) { const p = (t * 0.3 + i / 7) % 1; c.globalAlpha = 1 - p; c.beginPath(); c.arc(x - s * 0.3 + (i * 53 % 100) / 100 * s * 0.6, y - s * 0.1 - p * s * 0.5, 6 + (i % 3) * 5, 0, 7); c.stroke(); } c.globalAlpha = 1; },
    juggling(c, x, y, s, t) { c.fillStyle = '#ff8a3d'; for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.1; c.beginPath(); c.arc(x + Math.cos(a) * s * 0.18, y - s * 0.42 + Math.sin(a) * s * 0.1 - Math.abs(Math.cos(a)) * s * 0.08, s * 0.035, 0, 7); c.fill(); } },
    spaghetti(c, x, y, s) { c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x + s * 0.22, y + s * 0.16, s * 0.12, s * 0.05, 0, 0, Math.PI); c.fill(); c.strokeStyle = '#ffd27a'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x + s * (0.14 + i * 0.05), y + s * 0.16); c.quadraticCurveTo(x + s * (0.12 + i * 0.05), y + s * 0.02, x + s * (0.2 + i * 0.02), y - s * 0.04); c.stroke(); } },
    baking(c, x, y, s) { const cx = x + s * 0.3, cy = y + s * 0.12; c.fillStyle = '#ff9fc7'; c.fillRect(cx - s * 0.09, cy - s * 0.08, s * 0.18, s * 0.08); c.fillStyle = '#fff3e0'; c.fillRect(cx - s * 0.1, cy, s * 0.2, s * 0.07); c.fillStyle = '#ffd23f'; c.fillRect(cx - 2, cy - s * 0.14, 4, s * 0.06); },
    kite(c, x, y, s, t) { const kx = x + s * 0.5 + Math.sin(t) * 20, ky = y - s * 0.75 + Math.cos(t * 1.3) * 10; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + s * 0.12, y - s * 0.05); c.quadraticCurveTo(x + s * 0.4, y - s * 0.2, kx, ky); c.stroke(); c.fillStyle = '#ff5a5f'; c.beginPath(); c.moveTo(kx, ky - 26); c.lineTo(kx + 18, ky); c.lineTo(kx, ky + 30); c.lineTo(kx - 18, ky); c.fill(); },
    skateboarding(c, x, y, s) { c.fillStyle = '#ff8a3d'; c.beginPath(); c.roundRect ? c.roundRect(x - s * 0.22, y + s * 0.24, s * 0.44, s * 0.04, 6) : c.rect(x - s * 0.22, y + s * 0.24, s * 0.44, s * 0.04); c.fill(); c.fillStyle = '#222'; c.beginPath(); c.arc(x - s * 0.14, y + s * 0.3, s * 0.025, 0, 7); c.arc(x + s * 0.14, y + s * 0.3, s * 0.025, 0, 7); c.fill(); },
    reading(c, x, y, s) { const bx = x + s * 0.02, by = y + s * 0.12; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - s * 0.12, by - s * 0.03); c.lineTo(bx - s * 0.12, by + s * 0.07); c.lineTo(bx, by + s * 0.1); c.lineTo(bx + s * 0.12, by + s * 0.07); c.lineTo(bx + s * 0.12, by - s * 0.03); c.fill(); c.strokeStyle = '#30a7d7'; c.lineWidth = 2; c.stroke(); },
    swimming(c, x, y, s, t) { c.fillStyle = 'rgba(48,140,220,0.75)'; c.beginPath(); c.moveTo(x - s * 0.5, y + s * 0.3); for (let i = 0; i <= 20; i++) c.lineTo(x - s * 0.5 + i * s / 20, y + s * 0.12 + Math.sin(i * 0.9 + t * 3) * 6); c.lineTo(x + s * 0.5, y + s * 0.3); c.fill(); },
    hideseek(c, x, y, s) { blob(c, x - s * 0.08, y + s * 0.14, s * 0.15, '#2f7d32'); },
    dancing(c, x, y, s, t) { c.fillStyle = '#ffd23f'; c.textAlign = 'center'; c.font = `${Math.round(s * 0.07)}px sans-serif`; for (let i = 0; i < 4; i++) { c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5 + i * 1.6); c.fillText('✦', x + Math.cos(i * 1.6) * s * 0.36, y - s * 0.1 + Math.sin(i * 1.6) * s * 0.26); } c.globalAlpha = 1; },
    drums(c, x, y, s, t) {
      const dx = x + s * 0.3, dy = y + s * 0.18, r = s * 0.1;
      c.fillStyle = '#e53935'; c.fillRect(dx - r, dy - r * 0.4, r * 2, r * 1.2);
      c.strokeStyle = '#ffd23f'; c.lineWidth = 2; c.beginPath(); c.moveTo(dx - r, dy); for (let i = 1; i <= 6; i++) c.lineTo(dx - r + i * r / 3, dy + (i % 2 ? r * 0.6 : 0)); c.stroke();
      c.fillStyle = '#f5f5f5'; c.beginPath(); c.ellipse(dx, dy - r * 0.4, r, r * 0.35, 0, 0, 7); c.fill();
      c.strokeStyle = '#c9a26b'; c.lineWidth = 4; c.lineCap = 'round';
      [-1, 1].forEach((side, n) => { const lift = Math.abs(Math.sin(t * 6 + n * Math.PI / 2)) * r * 0.9; c.beginPath(); c.moveTo(dx + side * r * 0.9, dy - r * 1.3 - lift); c.lineTo(dx + side * r * 0.25, dy - r * 0.45 - lift * 0.2); c.stroke(); });
      c.lineCap = 'butt';
      if (Math.abs(Math.sin(t * 6)) > 0.92) { c.fillStyle = '#fff'; c.font = `bold ${Math.round(s * 0.06)}px sans-serif`; c.textAlign = 'center'; c.fillText('BOOM', dx, dy - r * 1.9); }
    },
    painting(c, x, y, s, t) {
      const ex = x + s * 0.34, ey = y - s * 0.12, w = s * 0.2, h = s * 0.16;
      c.strokeStyle = '#8b5a2b'; c.lineWidth = 4; c.beginPath(); c.moveTo(ex - w * 0.4, ey + h + s * 0.24); c.lineTo(ex, ey - s * 0.04); c.lineTo(ex + w * 0.4, ey + h + s * 0.24); c.stroke();
      c.fillStyle = '#fffdf6'; c.fillRect(ex - w / 2, ey, w, h); c.strokeStyle = '#6b4423'; c.lineWidth = 2; c.strokeRect(ex - w / 2, ey, w, h);
      ['#ff5a5f', '#ffd23f', '#30a7d7', '#3ddc84', '#b57bff'].forEach((colour, i) => { if ((t * 0.8) % 6 > i) { c.fillStyle = colour; c.beginPath(); c.arc(ex - w * 0.3 + (i * 37 % 60) / 100 * w, ey + h * 0.25 + (i * 23 % 50) / 100 * h, s * 0.018, 0, 7); c.fill(); } });
      const bx = ex - w * 0.55 + Math.sin(t * 3) * s * 0.015;
      c.strokeStyle = '#c9a26b'; c.lineWidth = 3; c.beginPath(); c.moveTo(bx - s * 0.06, ey + h * 0.95); c.lineTo(bx, ey + h * 0.5); c.stroke();
    },
    icecream(c, x, y, s, t) {
      const ix = x + s * 0.26, iy = y + s * 0.02 + Math.sin(t * 2) * s * 0.006, r = s * 0.06;
      c.fillStyle = '#e8b86a'; c.beginPath(); c.moveTo(ix - r * 1.1, iy); c.lineTo(ix + r * 1.1, iy); c.lineTo(ix, iy + r * 3.2); c.fill();
      c.strokeStyle = '#c98f3c'; c.lineWidth = 1.5; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(ix - r * 1.1 + i * r * 0.55, iy); c.lineTo(ix + r * 0.35 - i * r * 0.1, iy + r * 2.6); c.stroke(); }
      [['#ff9fc7', 0], ['#fff3e0', -1.1], ['#8b5a3c', -2.1]].forEach(([colour, up]) => { c.fillStyle = colour; c.beginPath(); c.arc(ix, iy + up * r, r, 0, 7); c.fill(); });
      c.fillStyle = '#ff3b5c'; c.beginPath(); c.arc(ix, iy - r * 3.1, r * 0.3, 0, 7); c.fill();
    },
    yoga(c, x, y, s, t) {
      c.fillStyle = '#b57bff'; c.fillRect(x - s * 0.3, y + s * 0.31, s * 0.6, s * 0.035);
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = `italic ${Math.round(s * 0.05)}px Georgia, serif`;
      c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 1.2); c.fillText('ommm', x + s * 0.3, y - s * 0.32); c.globalAlpha = 1;
    },
    fishing(c, x, y, s, t) {
      const tipX = x + s * 0.5, tipY = y - s * 0.36, bob = y + s * 0.22 + Math.sin(t * 2.5) * s * 0.01, r = s * 0.018;
      c.strokeStyle = '#8b5a2b'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + s * 0.12, y + s * 0.06); c.lineTo(tipX, tipY); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(tipX, tipY); c.lineTo(tipX + 4, bob); c.stroke();
      c.fillStyle = '#ff3b3b'; c.beginPath(); c.arc(tipX + 4, bob, r, Math.PI, 0); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(tipX + 4, bob, r, 0, Math.PI); c.fill();
      const jump = (t % 5) / 1.2;                                       // now and then a fish jumps
      if (jump < 1) { c.fillStyle = '#ffb020'; c.beginPath(); c.ellipse(tipX + s * 0.04 + jump * s * 0.12, bob - Math.sin(jump * Math.PI) * s * 0.14, s * 0.03, s * 0.016, jump - 0.5, 0, 7); c.fill(); }
    },
    knitting(c, x, y, s, t) {
      const bx = x - s * 0.26, by = y + s * 0.25, r = s * 0.065;
      c.fillStyle = '#ff6fb5'; c.beginPath(); c.arc(bx, by, r, 0, 7); c.fill();
      c.strokeStyle = '#d94f95'; c.lineWidth = 1.5; for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(bx + i * r * 0.15, by, Math.max(1, r * (1 - Math.abs(i) * 0.2)), -1, 1); c.stroke(); }
      const long = s * (0.12 + 0.04 * Math.sin(t * 0.6));             // the scarf, growing (and a stitch dropped now and then)
      for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#30a7d7' : '#ffd23f'; c.fillRect(x + s * 0.06, y + s * 0.02 + i * long / 6, s * 0.06, long / 6 + 1); }
      const click = Math.sin(t * 5) * s * 0.012;
      c.strokeStyle = '#c9c9d1'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + s * 0.02, y - s * 0.02); c.lineTo(x + s * 0.2, y + s * 0.06 + click); c.moveTo(x + s * 0.2, y - s * 0.02); c.lineTo(x + s * 0.02, y + s * 0.06 - click); c.stroke();
    },
    magic(c, x, y, s, t) {
      const hx = x + s * 0.3, hy = y + s * 0.26, up = (t % 3) / 3;
      c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(hx - s * 0.015, hy - s * 0.1 - up * s * 0.06, s * 0.012, s * 0.04, -0.2, 0, 7); c.ellipse(hx + s * 0.015, hy - s * 0.1 - up * s * 0.06, s * 0.012, s * 0.04, 0.2, 0, 7); c.fill();   // a rabbit's ears, coming out
      c.fillStyle = '#1d1d22'; c.fillRect(hx - s * 0.06, hy - s * 0.1, s * 0.12, s * 0.1); c.beginPath(); c.ellipse(hx, hy, s * 0.09, s * 0.018, 0, 0, 7); c.fill();
      c.fillStyle = '#c0392b'; c.fillRect(hx - s * 0.06, hy - s * 0.035, s * 0.12, s * 0.015);
      c.strokeStyle = '#1d1d22'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - s * 0.18, y); c.lineTo(x - s * 0.34, y - s * 0.16); c.stroke();
      c.strokeStyle = '#ffffff'; c.beginPath(); c.moveTo(x - s * 0.31, y - s * 0.13); c.lineTo(x - s * 0.34, y - s * 0.16); c.stroke();
      c.fillStyle = '#ffd23f'; c.textAlign = 'center'; c.font = `${Math.round(s * 0.05)}px sans-serif`;
      for (let i = 0; i < 4; i++) { const a = t * 2 + i * 1.6; c.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(a)); c.fillText('✦', x - s * 0.36 + Math.cos(a) * s * 0.06, y - s * 0.2 + Math.sin(a) * s * 0.06); }
      c.globalAlpha = 1;
    },
    picnic(c, x, y, s) {
      const top = y + s * 0.3, w = s * 0.7, h = s * 0.06, n = 10;
      for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#ffffff' : '#e53935'; c.fillRect(x - w / 2 + i * w / n, top + j * h / 2, w / n + 1, h / 2 + 1); }
      const bx = x + s * 0.3, by = top - s * 0.01;
      c.fillStyle = '#c48a4a'; c.fillRect(bx - s * 0.06, by - s * 0.07, s * 0.12, s * 0.07);
      c.strokeStyle = '#9a6630'; c.lineWidth = 3; c.beginPath(); c.arc(bx, by - s * 0.07, s * 0.05, Math.PI, 0); c.stroke();
      c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(x - s * 0.28, top); c.lineTo(x - s * 0.2, top); c.lineTo(x - s * 0.24, top - s * 0.05); c.fill();   // a sandwich
    },
    skating(c, x, y, s, t) {
      [-1, 1].forEach((side, n) => {
        const sx = x + side * s * 0.1, sy = y + s * 0.31 - Math.abs(Math.sin(t * 4 + n * 1.6)) * s * 0.008;
        c.fillStyle = '#ff6fb5'; c.fillRect(sx - s * 0.05, sy - s * 0.03, s * 0.1, s * 0.03);
        c.fillStyle = '#ffffff'; c.fillRect(sx - s * 0.05, sy - s * 0.035, s * 0.1, s * 0.008);
        c.fillStyle = '#ffd23f'; [-0.03, 0.03].forEach(at => { c.beginPath(); c.arc(sx + at * s, sy + s * 0.01, s * 0.014, 0, 7); c.fill(); });
      });
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const ly = y + s * (0.22 + i * 0.03); c.beginPath(); c.moveTo(x - s * (0.24 + i * 0.05), ly); c.lineTo(x - s * (0.36 + i * 0.05), ly); c.stroke(); }
    },
    ball(c, x, y, s, t) {
      const p = (t * 1.4) % 1, up = 4 * p * (1 - p), r = s * 0.045;
      const bx = x + s * (0.22 + 0.06 * Math.sin(t * 0.7)), by = y + s * 0.28 - up * s * 0.18;
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(bx, by, r, 0, 7); c.fill(); c.strokeStyle = '#1d1d22'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = '#1d1d22'; c.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + t * 3; c.lineTo(bx + Math.cos(a) * r * 0.42, by + Math.sin(a) * r * 0.42); } c.fill();
    },
    surfing(c, x, y, s, t) {
      c.fillStyle = 'rgba(48,140,220,0.85)'; c.beginPath(); c.moveTo(x - s * 0.6, y + s * 0.42);
      for (let i = 0; i <= 24; i++) c.lineTo(x - s * 0.6 + i * s * 0.05, y + s * 0.34 + Math.sin(i * 0.7 + t * 2.5) * s * 0.012);
      c.lineTo(x + s * 0.6, y + s * 0.42); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x - s * 0.5 + i * s * 0.2, y + s * 0.335 + Math.sin(i * 1.4 + t * 2.5) * s * 0.012, s * 0.008, 0, 7); c.fill(); }
      c.fillStyle = '#ffb020'; c.beginPath(); c.ellipse(x, y + s * 0.32, s * 0.28, s * 0.025, Math.sin(t * 1.2) * 0.05, 0, 7); c.fill();
      c.fillStyle = '#e53935'; c.fillRect(x - s * 0.2, y + s * 0.315, s * 0.4, s * 0.008);
    },
    photos(c, x, y, s, t) {
      const cx = x + s * 0.24, cy = y - s * 0.02, w = s * 0.13, h = s * 0.09;
      c.fillStyle = '#2b2b33'; c.fillRect(cx - w / 2, cy - h / 2, w, h); c.fillRect(cx - w * 0.3, cy - h * 0.72, w * 0.3, h * 0.25);
      c.fillStyle = '#9fd3ff'; c.beginPath(); c.arc(cx, cy, h * 0.32, 0, 7); c.fill(); c.strokeStyle = '#c4cad3'; c.lineWidth = 3; c.stroke();
      if (t % 2.5 < 0.18) {                                             // the flash
        const g = c.createRadialGradient(cx + w * 0.3, cy - h * 0.5, 2, cx + w * 0.3, cy - h * 0.5, s * 0.35);
        g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.fillRect(cx - s * 0.4, cy - s * 0.4, s * 0.8, s * 0.8);
      }
    },
  };

  // what he says about each photograph
  const EVIDENCE = {
    trailcam: 'My trail camera caught it {in the act|red-handed}. Definitely real.',
    blurry: 'This one is a little blurry. I was {very excited|terribly excited}.',
    polaroid: 'An instant photograph. I shall have it {framed|put on my mantelpiece}.',
    shaky: 'A little shaky, {I am sorry to say|I must admit}. My hands are a perfectly normal size.',
    faraway: '{From very far away|Taken from rather a long way off}. It is there, I promise.',
    newspaper: 'It made the front page of {the newspaper|the morning paper}!',
    thumb: '{That is my thumb|Oops, my thumb}. A perfectly normal-sized thumb.',
    selfie: '{A selfie|My selfie}. That is not me in it. No relation.',
    sketch: 'And my field sketch. Every whisker, {exactly as you drew it|just as you drew it}.',
  };
  // the styles a photograph comes in
  const STYLES = [
    { id: 'trailcam', label: 'Trail camera' }, { id: 'blurry', label: 'Blurry' }, { id: 'polaroid', label: 'Instant photo' },
    { id: 'shaky', label: 'Shaky' }, { id: 'faraway', label: 'Very far away' }, { id: 'newspaper', label: 'In the newspaper' },
    { id: 'thumb', label: 'Thumb in the way' }, { id: 'selfie', label: 'Selfie' }, { id: 'sketch', label: 'Field sketch' },
  ];
  /** The styles for a story of so many lines: the trail camera first, the field sketch last, the rest in a new order each time. */
  function stylesFor(count, rng) {
    const middle = shuffle(STYLES.filter(s => s.id !== 'trailcam' && s.id !== 'sketch'), rng);
    const out = [STYLES[0]];
    for (let i = 1; i < count - 1; i++) out.push(middle[(i - 1) % middle.length]);
    if (count > 1) out.push(STYLES[STYLES.length - 1]);
    return out.slice(0, Math.max(1, count));
  }

  /** His face, at the edge of a selfie (it is not him, he says). */
  function face(c, x, y, r) {
    c.fillStyle = '#6b3f22'; c.beginPath();
    for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, rr = r * (i % 2 ? 0.9 : 1.05); c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.fill();
    c.fillStyle = '#c99a6b'; c.beginPath(); c.ellipse(x, y + r * 0.2, r * 0.68, r * 0.62, 0, 0, 7); c.fill();
    [-1, 1].forEach(side => {
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x + side * r * 0.3, y + r * 0.02, r * 0.15, 0, 7); c.fill();
      c.fillStyle = '#24160c'; c.beginPath(); c.arc(x + side * r * 0.3 - r * 0.04, y + r * 0.04, r * 0.075, 0, 7); c.fill();
      c.strokeStyle = '#d4af37'; c.lineWidth = r * 0.05; c.beginPath(); c.arc(x + side * r * 0.3, y + r * 0.02, r * 0.24, 0, 7); c.stroke();
      c.strokeStyle = '#3d2412'; c.lineWidth = r * 0.09; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + side * r * 0.14, y - r * 0.28); c.quadraticCurveTo(x + side * r * 0.3, y - r * 0.4, x + side * r * 0.46, y - r * 0.26); c.stroke();
    });
    c.fillStyle = '#3a2214'; c.beginPath(); c.ellipse(x, y + r * 0.32, r * 0.18, r * 0.12, 0, 0, 7); c.fill();
    c.fillStyle = '#5a1d12'; c.beginPath(); c.arc(x, y + r * 0.46, r * 0.3, 0.05 * Math.PI, 0.95 * Math.PI); c.fill();
    c.fillStyle = '#1d1d22'; c.beginPath(); c.moveTo(x - r * 1.05, y - r * 0.72); c.lineTo(x, y - r * 1.12); c.lineTo(x + r * 1.05, y - r * 0.72); c.lineTo(x, y - r * 0.38); c.fill();
    c.strokeStyle = '#f2c230'; c.lineWidth = r * 0.04; c.beginPath(); c.moveTo(x, y - r * 0.75); c.lineTo(x - r * 0.8, y - r * 0.6); c.lineTo(x - r * 0.8, y - r * 0.3); c.stroke();
  }

  // ---- a photograph, alive ----------------------------------------------------------------------
  const canFilter = (function () { try { return typeof document !== 'undefined' && 'filter' in document.createElement('canvas').getContext('2d'); } catch (e) { return false; } })();
  function made(w, h) { const el = document.createElement('canvas'); el.width = w; el.height = h; return el; }
  /** Draw photographs of a discovery onto a canvas, alive, until stopped. `o`: { place, when, doing, move, drawing (fitted), name, labels }.
   *  -> { show(style), stop() } */
  /** A place on its own, W x H, for the expedition's scenes (quest.js): its sky at that time, then the place. */
  function backdrop(c, place, when, seed) {
    const key = PLACES[place] && !/Front$/.test(place) ? place : 'forest';
    const R = seeded(seed || (7 + key.length * 13 + String(when || '').length));
    const s = SKIES[when] || SKIES.afternoon, indoors = INDOORS.includes(key);
    c.save();
    try {
      if (!NOSKY.includes(key)) sky(c, 0, 0, W, H, when, R);
      PLACES[key](c, when, indoors ? 1 : s.light, R);
    } finally { c.restore(); }
  }
  /** What stands in front of whoever is in a place (a fence, the water's edge), at t: drawn after them. */
  function foreground(c, place, when, t) {
    const front = PLACES[place + 'Front'];
    if (!front) return;
    const s = SKIES[when] || SKIES.afternoon;
    c.save();
    try { front(c, when, INDOORS.includes(place) ? 1 : s.light, Number(t) || 0); } finally { c.restore(); }
  }

  function film(canvas, o) {
    const c = canvas.getContext('2d');
    const scene = made(W, H), work = made(W, H), grain = made(160, 160);
    const R = seeded(7 + (o.place || '').length * 13 + (o.when || '').length);
    const s = SKIES[o.when] || SKIES.afternoon, indoors = INDOORS.includes(o.place), open = !indoors && !NOSKY.includes(o.place);
    // the place, once
    (function () {
      const p = scene.getContext('2d');
      p.save();
      if (!NOSKY.includes(o.place)) sky(p, 0, 0, W, H, o.when, R);
      (PLACES[o.place] || PLACES.forest)(p, o.when, indoors ? 1 : s.light, R);
      p.restore();
      const g = grain.getContext('2d'), dots = g.createImageData(160, 160);
      for (let i = 0; i < dots.data.length; i += 4) { const v = Math.floor(Math.random() * 255); dots.data[i] = dots.data[i + 1] = dots.data[i + 2] = v; dots.data[i + 3] = 255; }
      g.putImageData(dots, 0, 0);
    })();
    const front = PLACES[o.place + 'Front'] || null;
    const extra = EXTRAS[o.doing] || null;
    const moves = (window.Doodle && Doodle.MOVES) || {};
    let style = STYLES[0].id, variant = 0, began = Date.now(), frame = 0, gone = false, last = 0;
    let caller = '', callerLook = 'silhouette', callerSince = 0;      // a friend of the professor's who has called in, in the background
    const WATER = { lake: 0.68, beach: 0.62, bathtub: 0.64, ship: 0.6 };      // where a swimmer's waterline is, at the places with water (under the sea: on the sea floor)

    // the scene with the creature in it, at a moment
    function scenery(t, far) {
      const p = work.getContext('2d');
      p.save();
      p.drawImage(scene, 0, 0);
      const size = far ? H * 0.24 : H * 0.8;
      const cx = far ? W * 0.7 : W * 0.5, base = far ? H * 0.66 : H * (o.place === 'bathtub' ? 0.84 : 0.9);
      const at = [cx - size / 2, base - size * 0.86, size];
      if (caller) {                                    // behind the creature, a little further off, its height its own, getting about its own way
        const one = friendOf(caller), tall = Math.max(0.25, Math.min(1.7, Number(one && one.size) || 1)), since = (Date.now() - callerSince) / 1000;
        const ground = far ? H * 0.63 : H * (o.place === 'bathtub' ? 0.8 : 0.84), how = (one && one.moves) || 'walk';
        let gx = far ? W * 0.3 : W * 0.21, gy = ground;
        if (how === 'walk' || how === 'hop' || how === 'roll') gx += W * 0.06 * Math.sin(since * 0.45);
        else if (how === 'swim') gy = WATER[o.place] && !far ? H * WATER[o.place] : ground;
        else if (how === 'fly') { gy = H * (far ? 0.42 : 0.52) + 10 * Math.sin(since * 1.3); gx += W * 0.05 * Math.sin(since * 0.6); }
        else if (how === 'hover') gy = ground - H * 0.04 - 6 * Math.sin(since * 1.6);
        else if (how === 'drop') gy = far ? H * 0.5 : H * 0.56;      // hanging from its branch, up in the trees
        drawFriend(p, caller, gx, gy, (far ? 0.17 : 0.4) * H * tall, t, callerLook);
      }
      if (o.drawing && window.Doodle) {                // (a dark edge round every line: a white crayon shows against a daytime sky too)
        p.save(); p.shadowColor = 'rgba(0,0,0,0.6)'; p.shadowBlur = 5;
        Doodle.paint(p, o.drawing, { at, kind: o.move, t, free: true });
        p.restore();
      }
      const m = (moves[o.move] || moves.float || (() => ({ dx: 0, dy: 0 })))(t);
      const k = size / 100, x = cx + (m.dx || 0) * k, y = at[1] + (56 + (m.dy || 0)) * k;
      if (extra) { try { extra(p, x, y, size, t); } catch (e) { /* a picture without its extra */ } }
      if (front) front(p, o.when, indoors ? 1 : s.light, t);
      if (s.rain && open) { p.strokeStyle = 'rgba(220,230,255,0.55)'; p.lineWidth = 2; for (let i = 0; i < 70; i++) { const rx = (i * 97 + t * 400) % (W + 60) - 30, ry = (i * 61 + t * 700) % H; p.beginPath(); p.moveTo(rx, ry); p.lineTo(rx - 8, ry + 22); p.stroke(); } }
      if (s.snow && open) { p.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { const sx = (i * 113 + Math.sin(t + i) * 20) % W, sy = (i * 71 + t * 60) % H; p.beginPath(); p.arc(sx, sy, 2 + (i % 3), 0, 7); p.fill(); } }
      if (open && s.wind) {                           // leaves blown along, and the wind's own lines
        for (let i = 0; i < 16; i++) leaf(p, W + 40 - ((t * (240 + (i % 5) * 45) + i * 97) % (W + 80)), (i * 53) % (H * 0.85) + 20 * Math.sin(t * 3 + i), 7 + (i % 3) * 2, t * 7 + i, ['#6aa84f', '#a3c45a', '#c98b3a'][i % 3]);
        p.strokeStyle = 'rgba(255,255,255,0.5)'; p.lineWidth = 2;
        for (let i = 0; i < 6; i++) { const wx = W + 100 - ((t * 420 + i * 170) % (W + 200)), wy = 50 + i * 72; p.beginPath(); p.moveTo(wx, wy); p.quadraticCurveTo(wx + 40, wy - 8, wx + 90, wy); p.stroke(); }
      }
      if (open && s.leaves) for (let i = 0; i < 20; i++) leaf(p, (i * 131 + 40 * Math.sin(t * 0.9 + i)) % W, (i * 67 + t * (38 + (i % 4) * 12)) % (H + 20) - 10, 8 + (i % 3) * 2, t * 1.6 + i, s.leaves[i % s.leaves.length]);
      if (open && s.petals) for (let i = 0; i < 26; i++) leaf(p, (i * 97 + 30 * Math.sin(t * 1.1 + i)) % W, (i * 53 + t * (30 + (i % 3) * 10)) % (H + 20) - 10, 4 + (i % 2) * 2, t * 2 + i, s.petals[i % s.petals.length]);
      if (open && s.heat) {                           // the air wobbling over the hot ground
        p.strokeStyle = 'rgba(255,255,255,0.18)'; p.lineWidth = 3;
        for (let i = 0; i < 5; i++) { const hy = H * (0.62 + i * 0.07); p.beginPath(); p.moveTo(0, hy); for (let x = 20; x <= W; x += 20) p.lineTo(x, hy + 4 * Math.sin(x / 30 + t * 4 + i)); p.stroke(); }
      }
      if (open && s.shooting) {                       // a star falling, now and then
        const q = (t % 6) / 1.2;
        if (q < 1) {
          const sx = W * (0.12 + 0.5 * q), sy = H * (0.06 + 0.16 * q), g = p.createLinearGradient(sx - 120, sy - 50, sx, sy);
          g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.95)');
          p.strokeStyle = g; p.lineWidth = 3; p.beginPath(); p.moveTo(sx - 120, sy - 50); p.lineTo(sx, sy); p.stroke();
        }
      }
      if (open && s.fog) for (let i = 0; i < 4; i++) {  // fog drifting over everything (the creature too, a little)
        const fy = H * (0.3 + i * 0.17), a = 0.34 + 0.12 * Math.sin(t * 0.5 + i * 1.7), g = p.createLinearGradient(0, fy - 70, 0, fy + 70);
        g.addColorStop(0, 'rgba(236,239,243,0)'); g.addColorStop(0.5, `rgba(236,239,243,${a.toFixed(3)})`); g.addColorStop(1, 'rgba(236,239,243,0)');
        p.fillStyle = g; p.fillRect(0, fy - 70, W, 140);
      }
      p.restore();
      return { x: cx, y: base - size * 0.4, size };
    }
    const filtered = (filter, draw) => { if (canFilter) c.filter = filter; draw(); if (canFilter) c.filter = 'none'; };
    const hand = (text, x, y, size, color) => { c.font = `bold ${size}px "Comic Sans MS", "Chalkboard SE", "Marker Felt", cursive`; c.fillStyle = color; c.fillText(text, x, y); };

    function draw() {
      if (gone) return;
      const now = Date.now();
      if (now - last < 40) { frame = requestAnimationFrame(draw); return; }       // about 25 a second is plenty
      last = now;
      const t = (now - began) / 1000;
      c.save();
      c.clearRect(0, 0, W, H);
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      if (style === 'trailcam') {
        scenery(t);
        filtered('grayscale(1) contrast(1.35) brightness(1.15)', () => c.drawImage(work, 0, 0));
        c.globalCompositeOperation = 'multiply'; c.fillStyle = '#86ff8f'; c.fillRect(0, 0, W, H);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 0.16; c.drawImage(grain, -Math.random() * 60, -Math.random() * 60, W + 80, H + 80); c.globalAlpha = 1;
        c.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1);
        const v = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.7)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
        c.font = 'bold 26px "Courier New", monospace'; c.fillStyle = '#eaffea';
        c.fillText(`TRAIL CAM 3   ${o.date || ''}   ${CLOCK[o.when] || ''}`, 22, H - 24);
        if (Math.floor(t * 1.5) % 2 === 0) { c.fillStyle = '#ff3b3b'; c.beginPath(); c.arc(W - 90, 38, 10, 0, 7); c.fill(); c.font = 'bold 24px "Courier New", monospace'; c.fillText('REC', W - 72, 46); }
      } else if (style === 'blurry') {
        scenery(t);
        filtered('blur(6px) saturate(1.15)', () => c.drawImage(work, 0, 0));
        c.globalAlpha = 0.35; filtered('blur(3px)', () => c.drawImage(work, 18, 6)); c.globalAlpha = 1;
      } else if (style === 'shaky') {
        scenery(t);
        const jx = 9 * Math.sin(t * 23) + 5 * Math.sin(t * 37), jy = 7 * Math.cos(t * 29), turn = 0.025 * Math.sin(t * 17);
        c.translate(W / 2 + jx, H / 2 + jy); c.rotate(turn); c.scale(1.08, 1.08); c.translate(-W / 2, -H / 2);
        for (let i = 0; i < 3; i++) { c.globalAlpha = i ? 0.3 : 1; c.drawImage(work, i * 14, i * 5); }
        c.globalAlpha = 1;
      } else if (style === 'faraway') {
        const spot = scenery(t, true);
        filtered('blur(1.2px)', () => c.drawImage(work, 0, 0));
        c.strokeStyle = '#ff3b3b'; c.lineWidth = 7; c.beginPath(); c.ellipse(spot.x, spot.y, spot.size * 0.55, spot.size * 0.5, 0, 0, 7); c.stroke();
        c.beginPath(); c.moveTo(spot.x - spot.size * 1.9, spot.y - spot.size * 1.3); c.lineTo(spot.x - spot.size * 0.65, spot.y - spot.size * 0.42); c.stroke();
        c.beginPath(); c.moveTo(spot.x - spot.size * 0.65, spot.y - spot.size * 0.42); c.lineTo(spot.x - spot.size * 0.95, spot.y - spot.size * 0.46); c.moveTo(spot.x - spot.size * 0.65, spot.y - spot.size * 0.42); c.lineTo(spot.x - spot.size * 0.75, spot.y - spot.size * 0.7); c.stroke();
        c.textAlign = 'center'; hand("IT'S THERE!", spot.x - spot.size * 2.2, spot.y - spot.size * 1.45, 40, '#ff3b3b');
      } else if (style === 'polaroid') {
        scenery(t);
        c.fillStyle = '#3b2a1e'; c.fillRect(0, 0, W, H);
        c.translate(W / 2, H / 2); c.rotate(-0.035); c.translate(-W / 2, -H / 2);
        const fx = W * 0.14, fy = H * 0.04, fw = W * 0.72, fh = H * 0.9;
        c.fillStyle = '#fbfaf5'; c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 18; c.fillRect(fx, fy, fw, fh); c.shadowBlur = 0;
        const ix = fx + fw * 0.06, iy = fy + fw * 0.06, iw = fw * 0.88, ih = iw * 0.75;
        filtered('sepia(0.35) saturate(1.3) contrast(0.92) brightness(1.06)', () => c.drawImage(work, 0, 0, W, H, ix, iy, iw, ih));
        c.textAlign = 'center'; hand(o.name ? `${cap(o.name)}!` : 'Found it!', W / 2, iy + ih + (fy + fh - iy - ih) * 0.62, 34, '#2b2116');
      } else if (style === 'newspaper') {
        scenery(t);
        c.fillStyle = '#efe6d0'; c.fillRect(0, 0, W, H);
        c.fillStyle = '#2b2116'; c.textAlign = 'center'; c.font = 'bold 22px Georgia, serif'; c.fillText('THE DAILY CRYPTID', W / 2, 32);
        c.fillRect(30, 42, W - 60, 3);
        const head = `${(o.name || 'a creature').replace(/^the\s+/i, '').toUpperCase()} SPOTTED!`;
        let size = 50; c.font = `bold ${size}px Georgia, serif`; while (c.measureText(head).width > W - 70 && size > 26) { size -= 2; c.font = `bold ${size}px Georgia, serif`; }
        c.fillText(head, W / 2, 56 + size);
        const ix = 60, iy = 76 + size, iw = W * 0.56, ih = H - iy - 30;
        const sw = Math.min(W, H * iw / ih), sx = (W - sw) / 2;                 // the middle of the picture, as much of it as fits the column
        filtered('grayscale(1) contrast(1.4) sepia(0.45)', () => c.drawImage(work, sx, 0, sw, H, ix, iy, iw, ih));
        c.globalAlpha = 0.18; c.fillStyle = '#2b2116'; for (let y = iy; y < iy + ih; y += 6) for (let x = ix + ((y / 6) % 2) * 3; x < ix + iw; x += 6) c.fillRect(x, y, 2, 2); c.globalAlpha = 1;
        c.fillStyle = '#7d705c'; for (let y = iy + 6; y < H - 36; y += 16) c.fillRect(ix + iw + 26, y, W - ix - iw - 86, 6);
      } else if (style === 'thumb') {
        scenery(t);
        filtered('saturate(1.12)', () => c.drawImage(work, 0, 0));
        c.save();                                      // a thumb over the corner of the lens, much too close to be sharp
        if (canFilter) c.filter = 'blur(10px)';
        c.translate(W * 0.02, H * 1.04); c.rotate(0.62);
        const g = c.createLinearGradient(-110, 0, 110, 0);
        g.addColorStop(0, '#b97a63'); g.addColorStop(0.5, '#eab7a0'); g.addColorStop(1, '#b97a63');
        c.fillStyle = g; c.beginPath(); c.ellipse(0, -160, 105, 240, 0, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,228,218,0.85)'; c.beginPath(); c.ellipse(0, -318, 62, 72, 0, 0, 7); c.fill();
        c.restore();
      } else if (style === 'selfie') {
        scenery(t);
        c.translate(W / 2, H / 2); c.rotate(0.035); c.scale(1.06, 1.06); c.translate(-W / 2, -H / 2);         // held at arm's length, a little crooked
        filtered('saturate(1.2) contrast(1.05)', () => c.drawImage(work, 70, 0, W - 70, H, 0, 0, W, H));        // (the creature a little to the left: he is in the way on the right)
        face(c, W * 0.86, H * 0.62 + 4 * Math.sin(t * 2), H * 0.27);
        c.textAlign = 'center'; hand('(not me)', W * 0.84, H * 0.22, 32, '#fff');
      } else if (style === 'storybook') {            // a picture in a storybook: the place, the creature, warm and soft
        const spot = scenery(t);
        const zoom = [1, 1.35, 1.15][variant % 3] || 1, aimX = variant % 3 === 2 ? W * 0.36 : spot.x;
        const sw = W / zoom, sh = H / zoom, sx = Math.max(0, Math.min(W - sw, aimX - sw / 2)), sy = Math.max(0, Math.min(H - sh, spot.y - sh * 0.45));
        filtered('saturate(1.18) brightness(1.04)', () => c.drawImage(work, sx, sy, sw, sh, 0, 0, W, H));
        const v = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.9);
        v.addColorStop(0, 'rgba(255,240,210,0)'); v.addColorStop(1, 'rgba(110,70,30,0.42)');
        c.fillStyle = v; c.fillRect(0, 0, W, H);
        if (o.banner) {                                // the title, or the end
          c.fillStyle = 'rgba(253,246,227,0.94)'; c.strokeStyle = '#b03a2e'; c.lineWidth = 5;
          c.beginPath(); c.moveTo(W * 0.08, 26); c.lineTo(W * 0.92, 26); c.lineTo(W * 0.88, 92); c.lineTo(W * 0.92, 158); c.lineTo(W * 0.08, 158); c.lineTo(W * 0.12, 92); c.closePath(); c.fill(); c.stroke();
          c.textAlign = 'center'; c.fillStyle = '#7a2a1e';
          let size = 50; c.font = `bold ${size}px Georgia, serif`;
          while (c.measureText(o.banner).width > W * 0.7 && size > 24) { size -= 2; c.font = `bold ${size}px Georgia, serif`; }
          c.fillText(o.banner, W / 2, 92 + size * 0.36);
        }
      } else {                                         // the field sketch: on squared paper, still alive
        c.fillStyle = '#fbf8ee'; c.fillRect(0, 0, W, H);
        c.strokeStyle = 'rgba(80,140,210,0.25)'; c.lineWidth = 1;
        for (let x = 0; x < W; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
        for (let y = 0; y < H; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
        if (o.drawing && window.Doodle) Doodle.paint(c, o.drawing, { at: [W * 0.18, H * 0.02, H * 0.96], kind: 'float', t, free: true, light: true });
        c.textAlign = 'center'; hand(o.name ? cap(o.name) : 'A new creature', W / 2, 52, 38, '#1d3b6b');
        c.textAlign = 'left';
        (o.labels || []).slice(0, 3).forEach((label, i) => {
          const y = H * (0.3 + i * 0.22), x = i % 2 ? W * 0.74 : W * 0.03;
          hand(label, x, y, 26, '#1d3b6b');
          c.strokeStyle = '#1d3b6b'; c.lineWidth = 2; c.beginPath(); c.moveTo(i % 2 ? x - 6 : x + 120, y + 8); c.lineTo(W / 2 + (i % 2 ? 60 : -60), y + 30); c.stroke();
        });
        c.save(); c.translate(W * 0.8, H * 0.86); c.rotate(-0.2);
        c.strokeStyle = 'rgba(200,30,40,0.75)'; c.lineWidth = 5; c.strokeRect(-110, -30, 220, 56);
        c.fillStyle = 'rgba(200,30,40,0.75)'; c.font = 'bold 34px Georgia, serif'; c.textAlign = 'center'; c.fillText('CONFIRMED', 0, 10);
        c.restore();
      }
      c.restore();
      frame = requestAnimationFrame(draw);
    }
    draw();
    return {
      /** The style, and (a storybook's page) which picture of the place: 0 wide, 1 close, 2 from the side; `banner` its title or its end. */
      show(id, which, banner) { style = id === 'storybook' || STYLES.some(x => x.id === id) ? id : STYLES[0].id; variant = which || 0; o.banner = banner || ''; },
      /** One of his friends in the background ('' for nobody), as a photograph has it or in colour. */
      calledIn(id, look) { if ((id || '') !== caller) callerSince = Date.now(); caller = id || ''; callerLook = look || 'silhouette'; },
      stop() { gone = true; cancelAnimationFrame(frame); },
      _style: () => style,
    };
  }

  // ---- the cabinet: every case file, filed on the box ----------------------------------------------
  // A case that cannot be sent (the box out of reach) waits on this screen, as the casebook kept
  // them before there was a cabinet, and is sent the next time the professor is visited.
  function cases() { try { const all = JSON.parse(localStorage.getItem(KEEP) || '[]'); return Array.isArray(all) ? all.filter(x => x && typeof x === 'object' && Array.isArray(x.sentences)) : []; } catch (e) { return []; } }
  /** Keep a discovery on this screen until it can be filed (newest first, so many and no more). Says the number it was given here. */
  function keepCase(entry) {
    const all = cases();
    const n = all.reduce((most, x) => Math.max(most, Number(x.n) || 0), 0) + 1;
    all.unshift(Object.assign({ n }, entry));
    try { localStorage.setItem(KEEP, JSON.stringify(all.slice(0, KEEP_MOST))); } catch (e) { /* kept for this visit only */ }
    return n;
  }
  /** A case file as it is sent to the cabinet: what it is made of, and nothing the page added. */
  const plainCase = entry => {
    const out = {};
    ['name', 'child', 'place', 'when', 'doing', 'words', 'latin', 'intro', 'sentences', 'outro', 'food', 'talent', 'size', 'smell', 'call', 'danger',
      'source', 'friend', 'at', 'drawing'].forEach(k => { if (entry[k] !== undefined && entry[k] !== null) out[k] = entry[k]; });
    return out;
  };
  /** Send a case file to the cabinet: its number there; 0 when the box said no; null when it could not be asked. */
  function sendCase(entry) {
    return fetch('/api/cryptid/case', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(plainCase(entry)) })
      .then(r => (r.ok ? r.json() : null)).then(said => (said && said.ok ? Number(said.n) || 0 : (said && said.error ? 0 : null))).catch(() => null);
  }
  /** File a new discovery: in the cabinet, or on this screen until it can be. Resolves with its number in the cabinet, or 0. */
  function fileCase(entry) {
    return sendCase(entry).then(n => { if (n) return n; if (n === null) keepCase(plainCase(entry)); return 0; });
  }
  let filing = null;
  /** Send whatever waits on this screen (the oldest first). A case the box turned away is put aside, never lost. Resolves with how many were filed. */
  function fileWaiting() {
    if (filing) return filing;
    const waiting = cases().reverse();
    if (!waiting.length) return Promise.resolve(0);
    filing = (async () => {
      let filed = 0;
      const still = [], aside = [];
      for (const one of waiting) {
        const n = await sendCase(one);
        if (n) filed += 1; else if (n === 0) aside.push(one); else still.push(one);
      }
      try {
        localStorage.setItem(KEEP, JSON.stringify(still.reverse()));
        if (aside.length) { const old = JSON.parse(localStorage.getItem(REFUSED) || '[]'); localStorage.setItem(REFUSED, JSON.stringify((Array.isArray(old) ? old : []).concat(aside).slice(-KEEP_MOST))); }
      } catch (e) { /* they wait until next time */ }
      return filed;
    })().finally(() => { filing = null; });
    return filing;
  }

  // ==========================================================================
  // CRYPTID CORNER
  // ==========================================================================
  QuizDex.register({
    id: 'cryptid', title: 'Cryptid Corner', icon: '👣', subject: 'letters', min: 4, max: 14, steps: [4, 7, 10],
    blurb: 'Draw a creature nobody has ever seen. Professor Sasquatch (no relation) needs words for his report, then reads you the story.',
    start(ctx) {
      const level = ctx.level, child = ctx.player && ctx.player !== 'Guest' ? ctx.player : '';
      const asks = asksFor(level);
      const answers = { place: '', when: '', doing: '', words: { adjective: [], verb: [], noun: [] }, name: '' };
      const picks = [];                                   // every word picked: { kind, word, first, counted }
      const deck = deckOf();                              // his lines, never the same one twice running
      const heardLately = heardOf(child || 'Guest');       // and each said a way this player has not heard lately
      /** A line said one of its ways (the blanks filled from `values`), remembered as heard. */
      const way = (text, values) => { const said = wayOf(text, heardLately, values); keepHeard(child || 'Guest', heardLately); return said; };
      const line = (kind, values) => way(deck(kind), values);
      let metNow = Promise.resolve([]);                   // the friends of his this player has met (asked when a discovery begins)
      // what he will say at each step of this game, chosen now so that the voice can make it ahead
      const plan = {
        hello: line('hello'), draw: line('draw'), drawn: line('drawn'), name: line('name'), develop: line('develop'), notes: line('notes'), begin: line('begin'), end: line('end'),
        empty: line('empty'), eyes: line('eyes'), where: line('where'), when: line('when'), doing: line('doing'),
        evidence: Object.fromEntries(Object.keys(EVIDENCE).map(k => [k, way(EVIDENCE[k])])),
        asks: Object.fromEntries(Object.keys(KINDS).map(k => [k, [way(askFor(k, false)), way(askFor(k, true))]])),
      };
      let cabLine = '', drawLine = '', notesLine = '', friendsLine = '';      // what a page of the cabinet said when it opened
      let menu = null, sheetTool = null, reel = null, drawing = null, gone = false, talkN = 0, story = null, timers = [];
      const later = (fn, ms) => { const id = setTimeout(() => { if (!gone && ctx.alive()) fn(); }, ms); timers.push(id); return id; };
      this.stop = () => {
        gone = true;
        timers.forEach(clearTimeout); timers = [];
        if (sheetTool) { sheetTool.destroy(); sheetTool = null; }
        if (reel) { reel.stop(); reel = null; }
      };
      const clear = () => { timers.forEach(clearTimeout); timers = []; if (sheetTool) { sheetTool.destroy(); sheetTool = null; } if (reel) { reel.stop(); reel = null; } };
      /** He says it, his mouth going while he does. */
      const talk = (text, extra) => {
        const mine = ++talkN;
        const prof = ctx.stage.querySelector('.qg-cc-prof');
        if (prof) prof.classList.add('talking');
        const said = ctx.say(text, voiceOf(extra));
        return Promise.resolve(said).then(ok => { if (mine === talkN) { const p = ctx.stage.querySelector('.qg-cc-prof'); if (p) p.classList.remove('talking'); } return ok; });
      };
      const bubble = text => { const b = ctx.stage.querySelector('.qg-cc-bubble span'); if (b) b.textContent = text; };
      const steps = 1 + 3 + asks.length + 1;
      const head = n => ctx.head(n, steps, picks.filter(p => p.first && p.counted !== false).length);
      ctx.ahead(Object.values(plan).filter(v => typeof v === 'string').concat(Object.values(plan.evidence), Object.values(plan.asks).flat()));

      const getMenu = () => (menu ? Promise.resolve(menu) : fetch('/api/cryptid/menu').then(r => r.json()).then(m => { menu = m; return m; }));

      // ---- his first page: hello, the cabinet, his voice ----
      const hello = () => {
        clear();
        ctx.stage.innerHTML = `
          <div class="qg-round qg-cc qg-cc-hello">
            <div class="qg-cc-title"><span aria-hidden="true">👣</span> Cryptid Corner</div>
            <div class="qg-cc-hero">${professor('big')}<div class="qg-cc-bubble big"><span>${esc(plan.hello)}</span></div></div>
            <div class="qg-foot">
              <button type="button" class="quiz-big" data-do="go">🔍 I found a new one!</button>
              <button type="button" class="qg-again" data-do="book">🗄️ The cabinet<span class="qg-cc-count"></span></button>
            </div>
          </div>`;
        ctx.stage.querySelector('[data-do="go"]').addEventListener('click', () => { ctx.pop(); draw(); });
        ctx.stage.querySelector('[data-do="book"]').addEventListener('click', () => { ctx.pop(); cabinet(); });
        talk(plan.hello);
        // anything that waits on this screen is filed now, and the cabinet says how full it is
        fileWaiting().then(() => fetch('/api/cryptid/cabinet')).then(r => r.json()).then(c => {
          const count = ctx.stage.querySelector('.qg-cc-count');
          if (count && c && c.total) count.textContent = ` (${c.total})`;
        }).catch(() => { /* the button works all the same */ });
      };

      // ---- he asks for a drawing ----
      const draw = () => {
        clear();
        try { fetch('/api/cryptid/warm', { method: 'POST' }).catch(() => { /* he has his book */ }); } catch (e) { /* he has his book */ }   // (the story writer wakes while the child draws)
        metNow = Friends() ? fetch('/api/cryptid/friends?who=' + encodeURIComponent(child)).then(r => r.json()).then(d => (Array.isArray(d.met) ? d.met : [])).catch(() => []) : Promise.resolve([]);
        ctx.stage.innerHTML = head(0) + `
          <div class="qg-round qg-cc qg-doodle qg-cc-draw">
            <div class="qg-cc-talk">${professor('small')}<div class="qg-cc-bubble"><span>${esc(plan.draw)}</span></div></div>
            <div class="qg-doodle-sheet"><canvas class="qg-canvas" width="720" height="720" aria-label="The sheet to draw the creature on"></canvas></div>
            <div class="qg-doodle-tools">
              <div class="qg-crayons" role="group" aria-label="Crayons">${Doodle.CRAYONS.map((ink, i) => `<button type="button" class="${i ? '' : 'on'}" data-color="${ink}" style="--ink:${ink}" aria-label="Crayon ${i + 1}"></button>`).join('')}</div>
              <button type="button" class="qg-thick on" data-width="2.6" aria-label="A thin line"><i style="--w:6px"></i></button>
              <button type="button" class="qg-thick" data-width="5.4" aria-label="A thick line"><i style="--w:13px"></i></button>
              <div class="qg-stickers" role="group" aria-label="Stick on">${Object.keys(Doodle.PARTS).map(part => `<button type="button" data-part="${part}" aria-label="${Doodle.PARTS[part][1]}">${Doodle.PARTS[part][0]}</button>`).join('')}</div>
            </div>
            <div class="qg-foot"><button type="button" class="qg-again" data-do="undo">↶ Undo</button><button type="button" class="qg-clear" data-do="clear">Start over</button><button type="button" class="quiz-big" data-do="done">Done ✓</button></div>
          </div>`;
        const root = ctx.stage.querySelector('.qg-cc-draw');
        // on a short screen the sheet is what matters: the professor and the crayons make room for it, step by step
        for (const tight of ['', 'tight', 'tighter']) {
          root.classList.remove('tight', 'tighter');
          if (tight) root.classList.add(tight);
          if (root.querySelector('canvas').getBoundingClientRect().width >= 300) break;
        }
        const tool = sheetTool = Doodle.sheet(root.querySelector('canvas'), { start: [] });
        const crayons = [...root.querySelectorAll('[data-color]')], stickers = [...root.querySelectorAll('[data-part]')], thick = [...root.querySelectorAll('[data-width]')];
        const tips = { eye: 'Tap where an eye goes.', mouth: 'Tap where its mouth goes.', nose: 'Tap where its nose goes.', arm: 'Pull an arm out from its body.', leg: 'Pull a leg out from its body.' };
        crayons.forEach(b => b.addEventListener('click', () => { crayons.forEach(o => o.classList.toggle('on', o === b)); stickers.forEach(o => o.classList.remove('on')); tool.setColor(b.dataset.color); tool.stick(''); }));
        stickers.forEach(b => b.addEventListener('click', () => {
          const off = b.classList.contains('on');
          stickers.forEach(o => o.classList.toggle('on', o === b && !off));
          tool.stick(off ? '' : b.dataset.part);
          if (!off) bubble(tips[b.dataset.part]);
        }));
        thick.forEach(b => b.addEventListener('click', () => { thick.forEach(o => o.classList.toggle('on', o === b)); tool.setWidth(Number(b.dataset.width)); }));
        root.querySelector('[data-do="undo"]').addEventListener('click', () => tool.undo());
        root.querySelector('[data-do="clear"]').addEventListener('click', () => tool.clear());
        let done = false;
        const alive = async () => {
          if (gone || tool !== sheetTool) return;
          root.querySelector('.qg-foot').innerHTML = '';
          drawing = Doodle.plain(tool.drawing());
          tool.alive('wiggle');
          ctx.sound(true);
          bubble(plan.drawn);
          await talk(plan.drawn);
          if (gone || tool !== sheetTool || !ctx.alive()) return;
          later(() => where(), 300);
        };
        root.querySelector('[data-do="done"]').addEventListener('click', () => {
          if (done || gone) return;
          const count = tool.count();
          if (!(count.lines + count.parts)) { bubble(plan.empty); talk(plan.empty); return; }
          done = true;
          tool.lock();
          root.querySelector('.qg-doodle-tools').hidden = true;
          root.querySelector('.qg-foot').innerHTML = '';
          if (tool.drawing().eyes.length) return alive();
          // its eyes: two taps anywhere on the sheet (nothing is put over it), or none
          root.querySelector('.qg-foot').innerHTML = '<span class="qg-cc-eyes-tip">👀 Tap two times on the sheet</span><button type="button" class="qg-skip" data-do="noeyes">No eyes</button>';
          bubble(plan.eyes);
          talk(plan.eyes);
          tool.eyes(alive);
          root.querySelector('[data-do="noeyes"]').addEventListener('click', () => tool.noEyes());
        });
        talk(plan.draw);
        getMenu().catch(() => null);                    // (the cards, ready for the next page)
      };

      // ---- a page of picture cards: where, when, what it was doing ----
      const cards = (step, ask, list, chosen, then) => {
        clear();
        ctx.stage.innerHTML = head(step) + `
          <div class="qg-round qg-cc qg-cc-pick">
            <div class="qg-cc-talk">${professor('small')}<div class="qg-cc-bubble"><span>${esc(ask)}</span></div></div>
            <div class="qg-cc-cards" style="--cols:${list.length > 9 ? 4 : 3}">${list.map(item => `<button type="button" class="qg-cc-card" data-key="${esc(item.key)}"><i aria-hidden="true">${item.emoji}</i><b>${esc(item.label)}</b></button>`).join('')}</div>
          </div>`;
        let taken = false;
        ctx.stage.querySelectorAll('[data-key]').forEach(b => b.addEventListener('click', async () => {
          if (taken || gone) return;
          taken = true;
          const item = list.find(x => x.key === b.dataset.key);
          b.classList.add('right');
          ctx.stage.querySelectorAll('[data-key]').forEach(o => { if (o !== b) o.classList.add('dim'); });
          ctx.pop();
          chosen(item);
          const said = fill(line('heard'), item.label);
          bubble(said);
          await talk(said);
          if (!gone && ctx.alive()) later(then, 250);
        }));
        talk(ask);
      };
      const where = () => getMenu().then(m => cards(1, plan.where, deal(m.places, HAND.places), item => { answers.place = item.key; }, when))
        .catch(() => { ctx.stage.innerHTML = '<div class="qg-round qg-cc"><div class="qg-cc-bubble"><span>My notebook is not here just now. Try again in a moment.</span></div></div>'; });
      const when = () => cards(2, plan.when, deal(menu.times, HAND.times), item => { answers.when = item.key; }, doing);
      const doing = () => cards(3, plan.doing, deal(menu.doings, HAND.doings), item => { answers.doing = item.key; }, () => word(0));

      // ---- the words: a card of the right kind, or the professor says why that one will not do ----
      const word = i => {
        if (i >= asks.length) return naming();
        clear();
        const kind = asks[i], again = asks.indexOf(kind) < i;
        const used = new Set(Object.values(answers.words).flat());
        const deck = cardsFor(kind, level, menu.words, used);
        const ask = plan.asks[kind][again ? 1 : 0];
        const own = level >= 8 && !!Hearing && !deaf;       // a reader may say a word of their own (there is no typing)
        const how = line('praise');                     // how he will praise the right one, and begin about a wrong one
        ctx.stage.innerHTML = head(4 + i) + `
          <div class="qg-round qg-cc qg-cc-pick qg-cc-words">
            <div class="qg-cc-talk">${professor('small')}<div class="qg-cc-bubble"><span>${esc(ask)}</span></div></div>
            <div class="qg-cc-cards" style="--cols:${deck.length + (own ? 1 : 0) > 4 ? 3 : 2}">${deck.map((c, n) => `<button type="button" class="qg-cc-card word" data-card="${n}"><i aria-hidden="true">${c.emoji}</i><b>${esc(c.word)}</b></button>`).join('')}
              ${own ? '<button type="button" class="qg-cc-card word own mic" data-do="own"><i aria-hidden="true">🎤</i><b>Say my own word</b></button>' : ''}</div>
          </div>`;
        let missed = false, taken = false;
        const take = async (text, counted) => {
          taken = true;
          answers.words[kind].push(text);
          picks.push({ kind, word: text, first: !missed, counted });
          ctx.stage.querySelectorAll('.qg-cc-card').forEach(o => { if (!o.classList.contains('right')) o.classList.add('dim'); });
          const said = rightWord(text, kind, how);
          bubble(said);
          await talk(said);
          if (!gone && ctx.alive()) later(() => word(i + 1), 250);
        };
        ctx.stage.querySelectorAll('[data-card]').forEach(b => b.addEventListener('click', () => {
          if (taken || gone || b.classList.contains('wrong')) return;
          const card = deck[Number(b.dataset.card)];
          if (card.right) { b.classList.add('right'); ctx.sound(true); take(card.word, true); return; }
          missed = true;
          b.classList.add('wrong');
          ctx.sound(false);
          const said = way(notThat(card.word, card.kind, kind, line('oops')));
          bubble(said);
          talk(said);
        }));
        const ownCard = ctx.stage.querySelector('[data-do="own"]');
        let hearing = false;
        if (ownCard) ownCard.addEventListener('click', async () => {
          if (taken || hearing || gone) return;
          hearing = true;
          if (window.Speak) Speak.stop();
          ownCard.classList.add('listening');
          bubble('🎤 ' + line('own'));
          const heard = await listen(text => bubble('🎤 ' + text + '…'));
          ownCard.classList.remove('listening');
          hearing = false;
          if (gone || taken) return;
          if (heard === null) { deaf = true; ownCard.remove(); const why = line('micOffWord'); bubble(why); talk(why); return; }
          const one = String(heard || '').replace(/[^\p{L}\s'’-]/gu, ' ').split(/\s+/).filter(Boolean)[0] || '';
          let said = null;
          if (one) { try { said = await (await fetch('/api/cryptid/word', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ word: one }) })).json(); } catch (e) { said = null; } }
          if (gone || taken) return;
          if (!said || !said.ok || !said.word) { const why = line(one ? 'ownNo' : 'heardNoWord'); bubble(why); talk(why); return; }
          ownCard.classList.add('right');
          take(said.word, false);
        });
        talk(ask);
      };

      // ---- a name: four of his, more at a tap, one of the player's own, or one said out loud ----
      let deaf = false;                                   // this screen's ear was not allowed (it is not offered again this game)
      const naming = () => {
        clear();
        const ear = !!Hearing && !deaf;
        const ICONS = ['🦕', '🐾', '🔭', '🎩'];
        ctx.stage.innerHTML = head(steps - 1) + `
          <div class="qg-round qg-cc qg-cc-pick qg-cc-names">
            <div class="qg-cc-talk">${professor('small')}<div class="qg-cc-bubble"><span>${esc(plan.name)}</span></div></div>
            <div class="qg-cc-cards" style="--cols:1"></div>
            <div class="qg-cc-name-more">
              <button type="button" class="qg-cc-card more" data-do="more"><i aria-hidden="true">🎲</i><b>Other names</b></button>
              ${ear ? '<button type="button" class="qg-cc-card more mic" data-do="mic"><i aria-hidden="true">🎤</i><b>Say a name</b></button>' : ''}
            </div>
          </div>`;
        let taken = false, listening = false;
        const list = ctx.stage.querySelector('.qg-cc-names .qg-cc-cards');
        const deal = () => {                             // four names, new ones every time
          const ideas = nameIdeas(answers.words.adjective[0], answers.words.noun[0]);
          list.innerHTML = ideas.map((n, k) => `<button type="button" class="qg-cc-card name" data-name="${esc(n)}"><i aria-hidden="true">${ICONS[k % ICONS.length]}</i><b>${esc(cap(n))}</b></button>`).join('');
          list.querySelectorAll('[data-name]').forEach(b => b.addEventListener('click', () => { if (taken || gone) return; b.classList.add('right'); named(b.dataset.name); }));
        };
        const named = async name => {
          taken = true;
          answers.name = name;
          const said = fill(line('named'), cap(name));
          bubble(said);
          ctx.sound(true);
          // a friend of his may walk into the photographs (a secret until it does)
          const met = await Promise.race([metNow, wait(500).then(() => [])]);
          answers.friend = visitFor(answers.place, met, null, sinceVisit());
          noteVisit(!!answers.friend);
          const friend = friendOf(answers.friend);
          answers.friendAgain = !!friend && met.includes(friend.id);      // met before: he says less
          answers.friendLines = friend ? friendLines(friend.id, answers.friendAgain) : null;
          answers.cameo = friend ? way(friend.cameo) : '';
          if (friend) ctx.ahead(answers.friendLines.concat([answers.cameo]));
          const asked = write();
          await talk(said);
          if (!gone && ctx.alive()) darkroom(asked);
        };
        /** A name the player gave (typed or said): looked at by the box first. */
        const theirs = async given => {
          let said = null;
          try { said = await (await fetch('/api/cryptid/word', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: given }) })).json(); } catch (e) { said = null; }
          return said && said.ok && said.name ? said.name : '';
        };
        deal();
        ctx.stage.querySelector('[data-do="more"]').addEventListener('click', () => {
          if (taken || gone || listening) return;
          ctx.pop();
          deal();
          const said = line('moreNames');
          bubble(said);
          talk(said);
        });
        // a name said out loud: the screen's own ear hears it, the box looks at it, the player says yes
        const mic = ctx.stage.querySelector('[data-do="mic"]');
        if (mic) mic.addEventListener('click', async () => {
          if (taken || gone || listening) return;
          listening = true;
          Speak.stop();
          mic.classList.add('listening');
          bubble('🎤 ' + line('listening'));
          const heard = await listen(text => bubble('🎤 ' + text + '…'));
          mic.classList.remove('listening');
          listening = false;
          if (taken || gone || !ctx.alive()) return;
          if (heard === null) { deaf = true; mic.remove(); const why = line('micOff'); bubble(why); talk(why); return; }
          const name = heardName(heard) ? await theirs(heardName(heard)) : '';
          if (taken || gone) return;
          if (!name) { const why = line(heard ? 'nameNo' : 'heardNone'); bubble(why); talk(why); return; }
          list.innerHTML = `<div class="qg-cc-heard"><b>${esc(cap(name))}</b>
            <span><button type="button" class="quiz-big" data-do="yes">✓ Yes!</button><button type="button" class="qg-again" data-do="again">🎤 Say it again</button></span></div>`;
          list.querySelector('[data-do="yes"]').addEventListener('click', () => { if (!taken && !gone) named(name); });
          list.querySelector('[data-do="again"]').addEventListener('click', () => { if (!taken && !gone) { deal(); mic.click(); } });
          const ask = fill(line('heardName'), cap(name));
          bubble(ask);
          talk(ask);
        });
        talk(plan.name);
      };
      /** Listen for a few seconds with the screen's own ear: what was heard ('' for nothing), or null when the ear is not allowed. */
      const listen = partly => new Promise(resolve => {
        let ear = null, over = false, best = '';
        const end = text => { if (over) return; over = true; try { if (ear) ear.abort(); } catch (e) { /* it has stopped */ } resolve(text); };
        try {
          ear = new Hearing();
          ear.lang = (navigator.language || 'en-US');
          ear.interimResults = true;
          ear.maxAlternatives = 1;
          ear.continuous = false;
          ear.onresult = event => {
            const got = event.results[event.results.length - 1];
            best = (got && got[0] && got[0].transcript) || best;
            if (got && got.isFinal) end(best); else if (best) partly(best);
          };
          ear.onerror = event => end(event && /not-allowed|service-not-allowed|audio-capture/.test(event.error || '') ? null : best);
          ear.onend = () => end(best);
          ear.start();
          later(() => end(best), 9000);
        } catch (e) { end(null); }
      });

      // ---- he writes it up (the server: cryptid.py) ----
      const write = () => {
        const label = (list, key) => (list.find(x => x.key === key) || {}).label || key;
        const body = { child, level, place: answers.place, when: answers.when, doing: answers.doing, words: answers.words, name: answers.name };
        const local = () => ({                            // the server could not be asked: a few lines of his own
          name: answers.name, latin: '', intro: `${cap(answers.name)}. A field report by Professor Sasquatch. No relation.`,
          sentences: [`It was spotted ${label(menu.places, answers.place).toLowerCase()}, ${label(menu.times, answers.when).toLowerCase()}.`, `It was ${label(menu.doings, answers.doing).toLowerCase()}.`,
            `It was ${an(answers.words.adjective[0])} ${answers.words.adjective[0]} creature, and it liked to ${answers.words.verb[0]} with ${an(answers.words.noun[0])} ${answers.words.noun[0]}.`],
          outro: 'Another triumph for science!', food: 'buttered toast', talent: 'waving', source: 'page',
        });
        return fetch('/api/cryptid/story', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
          .then(r => (r.ok ? r.json() : null)).then(s => (s && Array.isArray(s.sentences) && s.sentences.length ? s : local())).catch(() => local());
      };

      // ---- the darkroom: the photographs come up; the story is written meanwhile ----
      const darkroom = async asked => {
        clear();
        ctx.stage.innerHTML = `
          <div class="qg-round qg-cc qg-cc-dark">
            <div class="qg-cc-talk">${professor('small')}<div class="qg-cc-bubble"><span>${esc(plan.develop)}</span></div></div>
            <div class="qg-cc-tray"><canvas width="${W}" height="${H}" aria-label="A photograph coming up"></canvas></div>
            <div class="qg-cc-wait" aria-live="polite">Developing…</div>
          </div>`;
        const doingOf = menu.doings.find(x => x.key === answers.doing) || {};
        reel = film(ctx.stage.querySelector('.qg-cc-tray canvas'), { place: answers.place, when: answers.when, doing: answers.doing, move: doingOf.move || 'float', drawing: fit(drawing || { start: [], lines: [] }), name: answers.name });
        reel.show('sketch');
        // the case file, as far as it is known; the story is added when it comes, and the case kept then
        const entry = { at: Date.now(), child, place: answers.place, when: answers.when, doing: answers.doing, words: answers.words, name: answers.name, drawing, sentences: null, friend: answers.friend || '', friendAgain: !!answers.friendAgain,
          friendLines: answers.friendLines || null, cameo: answers.cameo || '' };
        entry.ready = asked.then(story => {
          if (gone) return entry;
          Object.assign(entry, {
            name: story.name || answers.name, latin: story.latin || '', intro: story.intro || '', sentences: story.sentences || [], outro: story.outro || '',
            words: story.words || answers.words, food: story.food || '', talent: story.talent || '', source: story.source || '',
            size: story.size || '', smell: story.smell || '', call: story.call || '', danger: story.danger || '',
          });
          const friend = friendOf(entry.friend);             // it waves in the story too, just before the end
          const already = !!friend && waysOf(friend.cameo).some(w => entry.sentences.includes(w));
          const cameo = friend && !already ? (entry.cameo || (entry.cameo = way(friend.cameo))) : '';
          if (cameo && entry.sentences.length) entry.sentences.splice(Math.max(1, entry.sentences.length - 1), 0, cameo);
          entry.filed = fileCase(entry).then(n => { if (n) entry.n = n; return n; });         // into the cabinet
          ctx.ahead([entry.intro].concat(entry.sentences, [entry.outro]).filter(Boolean));     // the voice makes his story's lines while the evidence is shown
          return entry;
        });
        const begun = Date.now();
        await talk(plan.develop);
        while (!gone && ctx.alive() && Date.now() - begun < 4500) await wait(300);
        if (gone || !ctx.alive()) return;
        evidence(entry, false);
      };

      // ---- his evidence: the photographs, one by one, with a word on each ----
      const evidence = (entry, fromBook) => {
        clear();
        const looks = stylesFor(STYLES.length);
        const label = (list, key) => (((menu && menu[list]) || []).find(x => x.key === key) || {}).label || '';
        const doingOf = ((menu && menu.doings) || []).find(x => x.key === entry.doing) || {};
        const words = entry.words || {};
        ctx.stage.innerHTML = `
          <div class="qg-round qg-cc qg-cc-show">
            <div class="qg-cc-photo-tag" aria-live="polite"></div>
            <div class="qg-cc-photo"><canvas width="${W}" height="${H}" aria-label="A photograph of ${esc(entry.name)}"></canvas></div>
            <div class="qg-cc-reading">${professor('tiny')}<div class="qg-cc-caption" aria-live="polite"></div></div>
            <div class="qg-foot qg-cc-controls">
              <button type="button" class="qg-again" data-do="pause">⏸ Pause</button>
              <button type="button" class="quiz-big" data-do="notes">Case file ›</button>
            </div>
          </div>`;
        const canvas = ctx.stage.querySelector('.qg-cc-photo canvas'), tag = ctx.stage.querySelector('.qg-cc-photo-tag'), caption = ctx.stage.querySelector('.qg-cc-caption');
        const now = new Date();
        reel = film(canvas, {
          place: entry.place, when: entry.when, doing: entry.doing, move: doingOf.move || 'float', drawing: fit(entry.drawing || { start: [], lines: [] }), name: entry.name,
          date: `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}-${now.getFullYear()}`,
          labels: [(words.adjective || [])[0], (words.adjective || [])[1] ? `very ${(words.adjective || [])[1]}` : '', label('doings', entry.doing).toLowerCase()].filter(Boolean),
        });
        let at = 0, paused = false, round = 0, visited = false;
        const friend = friendOf(entry.friend);
        const visitAt = friend ? 1 + Math.floor(Math.random() * Math.min(6, looks.length - 2)) : -1;      // somewhere in the middle of the evidence
        const shown = i => {
          const look = looks[i];
          reel.show(look.id);
          reel.calledIn(i === visitAt ? friend.id : '');
          tag.textContent = `📷 ${look.label} · ${i + 1} of ${looks.length}`;
          caption.textContent = plan.evidence[look.id];
        };
        const run = async () => {
          const mine = ++round;
          while (!gone && ctx.alive() && !paused && mine === round && at < looks.length) {
            shown(at);
            await talk(plan.evidence[looks[at].id]);
            if (gone || paused || mine !== round) return;
            if (at === visitAt && !visited) {           // who is that in the background?
              visited = true;
              const again = !fromBook && !!entry.friendAgain;
              const said = (!fromBook && entry.friendLines) || friendLines(friend.id, again), gasp = said[0] || way(friend.gasp);
              caption.textContent = gasp;
              ctx.sound(true);
              await talk(gasp);
              if (gone || paused || mine !== round) return;
              await meet(friend, ctx.stage.querySelector('.qg-cc-show'), '', again, said);
              if (gone || mine !== round) return;
              reel.calledIn('');
            }
            await wait(900);
            if (gone || paused || mine !== round) return;
            at += 1;
          }
          if (!gone && mine === round && at >= looks.length) later(() => { if (mine === round) caseFile(entry, fromBook); }, 600);     // his case file comes by itself
        };
        const pauseButton = ctx.stage.querySelector('[data-do="pause"]');
        pauseButton.addEventListener('click', () => {
          paused = !paused;
          pauseButton.textContent = paused ? '▶ Go on' : '⏸ Pause';
          if (paused) { round += 1; Speak.stop(); const p = ctx.stage.querySelector('.qg-cc-prof'); if (p) p.classList.remove('talking'); } else run();
        });
        ctx.stage.querySelector('[data-do="notes"]').addEventListener('click', () => { round += 1; Speak.stop(); ctx.pop(); caseFile(entry, fromBook); });
        shown(0);
        run();
      };

      // ---- one of his friends: its card, read out by him ----
      /** His lines for meeting a friend, each said a way this player has not heard lately: a reader (level 7 and up) hears its story too. */
      const friendLines = (id, again) => Friends().says(id, !!again, { reader: level >= 7, say: text => way(text) });
      /** Show a friend's card over `where` and read it out; resolves when the player goes on (or, nobody tapping, a little after the end). */
      const meet = (friend, where, back, again, said) => new Promise(resolve => {
        if (!where || !friend) return resolve();
        const lines = (Array.isArray(said) && said.length ? said : friendLines(friend.id, !!again)).slice(1);      // (his gasp has been said)
        // the first time: his hello (0), who it is, where and when (the child's few lines), its story (a reader's), a fact (the last)
        const info = Friends().card ? Friends().card(friend.id) : null, few = again || !info ? 0 : info.about.length;
        const kindOf = k => (k === lines.length - 1 ? 'fact' : (k >= 1 && k <= few ? 'about' : ''));
        const card = document.createElement('div');
        card.className = 'qg-cc-visit';
        card.setAttribute('role', 'dialog');
        card.innerHTML = `<div class="qg-cc-visit-card">
            <div class="qg-cc-visit-head"><canvas class="qg-cc-visit-pic" width="280" height="280" aria-hidden="true"></canvas>
              <div><small>A friend of the professor's</small><b>${esc(friend.name)}</b><span>${esc([friend.where, friend.first ? 'first seen ' + (/^[A-Z][a-z]/.test(friend.first) ? friend.first.charAt(0).toLowerCase() + friend.first.slice(1) : friend.first) : ''].filter(Boolean).join(' · '))}</span></div></div>
            <div class="qg-cc-visit-text">${lines.map((l, k) => `<span data-line="${k}" class="${kindOf(k)}"${kindOf(k) === 'about' ? ' style="display:block;font-weight:700"' : ''}>${esc(l)}</span>`).join(' ')}</div>
          </div>
          <button type="button" class="quiz-big" data-do="onward">${esc(back || '📷 Back to the evidence ›')}</button>`;
        where.appendChild(card);
        const pic = card.querySelector('canvas'), began = Date.now();
        let done = false;
        const loop = () => { if (done || gone || !document.body.contains(pic)) return; try { Friends().portrait(pic, friend.id, (Date.now() - began) / 1000); } catch (e) { return; } requestAnimationFrame(loop); };
        loop();
        const finish = () => { if (done) return; done = true; Speak.stop(); card.remove(); resolve(); };
        card.querySelector('[data-do="onward"]').addEventListener('click', () => { ctx.pop(); finish(); });
        (async () => {
          for (let k = 0; k < lines.length && !done && !gone; k++) {
            card.querySelectorAll('[data-line]').forEach(el => el.classList.toggle('now', Number(el.dataset.line) === k));
            await talk(lines[k], { patient: true });
            if (done || gone) return;
            await wait(300);
          }
          card.querySelectorAll('[data-line]').forEach(el => el.classList.remove('now'));
          if (!back) later(() => finish(), 6000);       // nobody tapping: the evidence goes on all the same
        })();
      });

      // ---- story time: he reads the child the story, page by page, from a storybook ----
      /** The pages of a story: its title, its sentences two to a page (one where a sentence is long), and its end. */
      const pagesOf = entry => {
        const pages = [{ title: true, lines: [plan.begin, entry.intro].filter(Boolean) }];
        let page = [];
        (entry.sentences || []).forEach(line => {
          if (page.length && (page.length >= 2 || page[0].length + line.length > 170)) { pages.push({ lines: page }); page = []; }
          page.push(line);
        });
        if (page.length) pages.push({ lines: page });
        pages.push({ end: true, lines: [entry.outro, plan.end].filter(Boolean) });
        return pages;
      };
      const storyTime = (entry, fromBook) => {
        clear();
        const pages = pagesOf(entry);
        ctx.ahead(pages.flatMap(pg => pg.lines));
        const doingOf = ((menu && menu.doings) || []).find(x => x.key === entry.doing) || {};
        ctx.stage.innerHTML = `
          <div class="qg-round qg-cc qg-cc-story">
            <div class="qg-cc-storybook">
              <div class="qg-cc-pic"><canvas width="${W}" height="${H}" aria-label="A picture of ${esc(entry.name)}"></canvas></div>
              <div class="qg-cc-page"><div class="qg-cc-page-text" aria-live="polite"></div><div class="qg-cc-page-foot">${professor('tiny')}<small class="qg-cc-page-no"></small></div></div>
            </div>
            <div class="qg-foot qg-cc-controls">
              <button type="button" class="qg-again" data-do="pause">⏸ Pause</button>
              <button type="button" class="qg-again" data-do="again">↻ From the start</button>
              <button type="button" class="quiz-big" data-do="done" hidden>${fromBook ? '🗄️ Back to the drawer' : 'Finish ✓'}</button>
            </div>
          </div>`;
        const canvas = ctx.stage.querySelector('.qg-cc-pic canvas'), text = ctx.stage.querySelector('.qg-cc-page-text'), number = ctx.stage.querySelector('.qg-cc-page-no');
        const pageBox = ctx.stage.querySelector('.qg-cc-page');
        reel = film(canvas, { place: entry.place, when: entry.when, doing: entry.doing, move: doingOf.move || 'float', drawing: fit(entry.drawing || { start: [], lines: [] }), name: entry.name });
        let at = 0, paused = false, round = 0;
        const visitor = friendOf(entry.friend);
        const shown = (i, line) => {
          const pg = pages[i];
          reel.show('storybook', i, pg.title ? cap(entry.name) : (pg.end ? 'The End' : ''));
          reel.calledIn(visitor && ((entry.cameo && pg.lines.includes(entry.cameo)) || waysOf(visitor.cameo).some(w => pg.lines.includes(w))) ? visitor.id : '', 'portrait');
          if (text.dataset.page !== String(i)) {          // a new page: it turns
            text.dataset.page = String(i);
            pageBox.classList.remove('turn'); void pageBox.offsetWidth; pageBox.classList.add('turn');
            text.innerHTML = pg.title ? `<b class="qg-cc-page-title">${esc(cap(entry.name))}</b><span>by Professor Sasquatch (no relation)</span>`
              : (pg.end ? '<b class="qg-cc-page-title">The End</b>' : pg.lines.map((l, k) => `<span data-line="${k}">${esc(l)}</span>`).join(' '));
            number.textContent = pg.title ? '' : (pg.end ? '' : `Page ${i} of ${pages.length - 2}`);
          }
          text.querySelectorAll('[data-line]').forEach(el => el.classList.toggle('now', Number(el.dataset.line) === line));
        };
        const ending = () => {
          const done = ctx.stage.querySelector('[data-do="done"]');
          if (done) done.hidden = false;
          const endRound = round;                        // (read again, or paused: no longer the end)
          if (!fromBook) later(() => { if (!paused && round === endRound) finish(); }, 15000);       // nobody tapped: the stars all the same
        };
        const run = async () => {
          const mine = ++round;
          while (!gone && ctx.alive() && !paused && mine === round && at < pages.length) {
            const pg = pages[at];
            for (let k = 0; k < pg.lines.length; k++) {
              shown(at, k);
              await talk(pg.lines[k], { patient: true });
              if (gone || paused || mine !== round) return;
              await wait(350);
              if (gone || paused || mine !== round) return;
            }
            if (at < pages.length - 1) { await wait(700); if (gone || paused || mine !== round) return; at += 1; } else break;
          }
          if (!gone && mine === round && at >= pages.length - 1) ending();
        };
        const pauseButton = ctx.stage.querySelector('[data-do="pause"]');
        pauseButton.addEventListener('click', () => {
          paused = !paused;
          pauseButton.textContent = paused ? '▶ Go on' : '⏸ Pause';
          if (paused) { round += 1; Speak.stop(); const p = ctx.stage.querySelector('.qg-cc-prof'); if (p) p.classList.remove('talking'); } else run();
        });
        ctx.stage.querySelector('[data-do="again"]').addEventListener('click', () => { at = 0; paused = false; pauseButton.textContent = '⏸ Pause'; round += 1; Speak.stop(); text.dataset.page = ''; run(); });
        ctx.stage.querySelector('[data-do="done"]').addEventListener('click', () => { round += 1; Speak.stop(); ctx.pop(); if (fromBook) drawerAgain(); else finish(); });
        shown(0, 0);
        run();
      };
      let finished = false;
      const finish = () => { if (finished || gone) return; finished = true; ctx.finish(scoreOf(picks)); };

      // ---- his case file: it leads to story time ----
      const caseFile = async (entry, fromBook) => {
        clear();
        const label = (list, key) => (((menu && menu[list]) || []).find(x => x.key === key) || {}).label || '';
        const row = (what, value) => (value ? `<div><dt>${esc(what)}</dt><dd>${esc(value)}</dd></div>` : '');
        notesLine = fromBook ? line('notesAgain') : plan.notes;
        ctx.stage.innerHTML = `
          <div class="qg-round qg-cc qg-cc-notes-page">
            <div class="qg-cc-talk">${professor('small')}<div class="qg-cc-bubble"><span>${esc(notesLine)}</span></div></div>
            <div class="qg-cc-notes">
              <div class="qg-cc-notes-head"><b>Case file No. ${esc(entry.n || '')}</b><span>Cryptid Corner</span></div>
              <div class="qg-cc-notes-body">
                <dl>
                  ${row('Name', cap(entry.name))}${row('In Latin', entry.latin)}${row('Discovered by', entry.child || 'A young assistant')}
                  ${row('Spotted', [label('places', entry.place), label('times', entry.when)].filter(Boolean).join(', '))}${row('It was', label('doings', entry.doing))}
                  ${row('Favourite food', entry.sentences ? entry.food : '…')}${row('Special talent', entry.sentences ? entry.talent : '…')}
                  ${row('Size', entry.size)}${row('Smells of', entry.smell)}${row('Its call', entry.call)}${row('Also spotted', (friendOf(entry.friend) || {}).name)}${row('Danger level', entry.sentences ? (entry.danger || 'None whatsoever. Extremely huggable') : '…')}
                </dl>
                <canvas class="qg-cc-notes-pic" width="300" height="300" aria-label="${esc(cap(entry.name))}, alive"></canvas>
              </div>
            </div>
            <div class="qg-foot">
              <button type="button" class="quiz-big qg-cc-storytime" data-do="story" ${entry.sentences ? '' : 'disabled'}>📖 Story time!</button>
              ${fromBook ? '<button type="button" class="qg-again" data-do="photos">📷 The photos</button><button type="button" class="qg-again" data-do="book">🗄️ The drawer</button><button type="button" class="qg-again" data-do="new">🔍 A new one</button>' : ''}
            </div>
          </div>`;
        const pic = ctx.stage.querySelector('.qg-cc-notes-pic'), pen = pic.getContext('2d'), began = Date.now(), fitted = fit(entry.drawing || { start: [], lines: [] });
        const doingOf = ((menu && menu.doings) || []).find(x => x.key === entry.doing) || {};
        const loop = () => { if (gone || !document.body.contains(pic)) return; pen.clearRect(0, 0, 300, 300); Doodle.paint(pen, fitted, { at: [0, 0, 300], kind: doingOf.move || 'float', t: (Date.now() - began) / 1000, white: true }); requestAnimationFrame(loop); };
        loop();
        let moved = false;
        const act = { story: () => storyTime(entry, fromBook), photos: () => evidence(entry, true), book: drawerAgain, new: draw };
        ctx.stage.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => { if (b.disabled) return; moved = true; ctx.pop(); act[b.dataset.do](); }));
        const box = ctx.stage.querySelector('.qg-cc-notes');
        if (!entry.sentences) {                          // the story is still being written: he says so, and the book opens when it comes
          const notYet = line('notReady');
          bubble(notYet);
          talk(notYet);
          await entry.ready;
          if (gone || !ctx.alive() || !document.body.contains(box)) return;
          const rows = [...box.querySelectorAll('dl div')];
          const now = { 'Favourite food': entry.food, 'Special talent': entry.talent, 'Danger level': entry.danger || 'None whatsoever. Extremely huggable' };
          rows.forEach(r => { const dt = r.querySelector('dt').textContent; if (dt in now) r.querySelector('dd').textContent = now[dt]; });
          const latinRow = rows.find(r => r.querySelector('dt').textContent === 'In Latin');
          if (!latinRow && entry.latin) box.querySelector('dl div').insertAdjacentHTML('afterend', `<div><dt>In Latin</dt><dd>${esc(entry.latin)}</dd></div>`);
          const dangerRow = rows.find(r => r.querySelector('dt').textContent === 'Danger level');
          if (dangerRow) dangerRow.insertAdjacentHTML('beforebegin', [['Size', entry.size], ['Smells of', entry.smell], ['Its call', entry.call]].filter(r => r[1]).map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join(''));
          if (entry.filed) await entry.filed;
          const numbered = box.querySelector('.qg-cc-notes-head b');
          if (numbered && entry.n && document.body.contains(box)) numbered.textContent = `Case file No. ${entry.n}`;
          const button = ctx.stage.querySelector('[data-do="story"]');
          if (button) button.disabled = false;
        }
        const said = notesLine;
        bubble(said);
        await talk(said);
        if (!fromBook) later(() => { if (!moved && document.body.contains(box)) { moved = true; storyTime(entry, fromBook); } }, 9000);    // nobody tapped the book: he begins
      };

      // ---- the cabinet: a drawer for each discoverer, a folder for each case ----
      let lastDrawer = { who: '*', page: 0 };
      const drawerName = who => (who === '*' ? 'Everybody' : (who || 'Young assistants'));
      const cabinet = async () => {
        clear();
        cabLine = line('cabinet');
        ctx.stage.innerHTML = `
          <div class="qg-round qg-cc qg-cc-cabinet">
            <div class="qg-cc-talk">${professor('small')}<div class="qg-cc-bubble"><span>${esc(cabLine)}</span></div></div>
            <div class="qg-cc-drawers" aria-live="polite"><div class="qg-cc-wait">Opening the cabinet…</div></div>
            <div class="qg-foot"><button type="button" class="qg-again" data-do="back">‹ Back</button><button type="button" class="quiz-big" data-do="new">🔍 I found a new one!</button></div>
          </div>`;
        ctx.stage.querySelector('[data-do="back"]').addEventListener('click', () => { ctx.pop(); hello(); });
        ctx.stage.querySelector('[data-do="new"]').addEventListener('click', () => { ctx.pop(); draw(); });
        const box = ctx.stage.querySelector('.qg-cc-drawers');
        let got = null, friends = [];
        try {
          await fileWaiting();
          got = await (await fetch('/api/cryptid/cabinet')).json();
          if (Friends()) friends = ((await (await fetch('/api/cryptid/friends')).json()).friends || []).filter(f => friendOf(f.friend));
        } catch (e) { got = got || null; }
        if (gone || !document.body.contains(box)) return;
        if (!got || !Array.isArray(got.drawers)) { box.innerHTML = ''; const stuck = line('cabinetStuck'); bubble(stuck); talk(stuck); return; }
        const drawers = got.total ? [{ who: '*', count: got.total }].concat(got.drawers.map(d => ({ who: d.name, count: d.count }))) : [];
        if (friends.length) drawers.push({ who: '★', count: friends.length, friends });
        const many = d => (d.friends ? `${d.count} of ${Friends().LIST.length} met` : (d.count === 1 ? '1 case file' : d.count + ' case files'));
        box.innerHTML = drawers.length ? drawers.map((d, i) => `<button type="button" class="qg-cc-drawer ${d.friends ? 'friends' : ''}" data-drawer="${i}">
            <span class="qg-cc-label"><b>${esc(d.friends ? '⭐ His friends' : drawerName(d.who))}</b><small>${esc(many(d))}</small></span><i class="qg-cc-handle" aria-hidden="true"></i></button>`).join('')
          : '<div class="qg-cc-drawer empty"><span class="qg-cc-label"><b>Empty</b><small>Not a single case file</small></span><i class="qg-cc-handle" aria-hidden="true"></i></div>';
        box.querySelectorAll('[data-drawer]').forEach(b => b.addEventListener('click', () => { ctx.pop(); const d = drawers[Number(b.dataset.drawer)]; if (d.friends) friendsDrawer(d.friends, 0); else drawer(d.who, 0); }));
        const said = got.total ? cabLine : line('cabinetEmpty');
        bubble(said);
        talk(said);
      };
      const drawer = async (who, page) => {
        clear();
        lastDrawer = { who, page };
        drawLine = line('drawer');
        ctx.stage.innerHTML = `
          <div class="qg-round qg-cc qg-cc-book">
            <div class="qg-cc-talk">${professor('small')}<div class="qg-cc-bubble"><span>${esc(drawLine)}</span></div></div>
            <div class="qg-cc-drawer-name"><b>🗂️ ${esc(drawerName(who))}</b><small></small></div>
            <div class="qg-cc-cases"></div>
            <div class="qg-foot"><button type="button" class="qg-again" data-do="cabinet">‹ The cabinet</button><button type="button" class="qg-again" data-do="prev" disabled>‹ Newer</button><button type="button" class="qg-again" data-do="next" disabled>Older ›</button></div>
          </div>`;
        ctx.stage.querySelector('[data-do="cabinet"]').addEventListener('click', () => { ctx.pop(); cabinet(); });
        const shelf = ctx.stage.querySelector('.qg-cc-cases');
        let got = null;
        try { got = await (await fetch(`/api/cryptid/cases?who=${encodeURIComponent(who)}&page=${page}&per=${PER}`)).json(); } catch (e) { got = null; }
        if (gone || !document.body.contains(shelf)) return;
        if (!got || !Array.isArray(got.cases)) { const stuck = line('cabinetStuck'); bubble(stuck); talk(stuck); return; }
        const pages = Math.max(1, Math.ceil(got.total / got.per));
        lastDrawer.page = got.page;
        ctx.stage.querySelector('.qg-cc-drawer-name small').textContent = pages > 1 ? `Page ${got.page + 1} of ${pages}` : '';
        const day = at => { try { return new Date(at * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); } catch (e) { return ''; } };
        shelf.innerHTML = got.cases.map((x, i) => `<button type="button" class="qg-cc-case" data-case="${i}"><canvas width="160" height="160"></canvas><b>${esc(cap(x.name))}</b>
            <small>No. ${esc(x.n)} · ${esc(day(x.found))}${who === '*' ? ' · ' + esc(x.child || 'a young assistant') : ''}</small></button>`).join('');
        shelf.querySelectorAll('.qg-cc-case canvas').forEach((small, i) => { try { Doodle.paint(small.getContext('2d'), fit(got.cases[i].drawing || { start: [], lines: [] }), { at: [0, 0, 160], t: 0, white: true }); } catch (e) { /* a case without its picture */ } });
        shelf.querySelectorAll('[data-case]').forEach(b => b.addEventListener('click', () => {
          ctx.pop();
          const one = Object.assign({}, got.cases[Number(b.dataset.case)]);
          one.at = one.found * 1000;
          getMenu().catch(() => null).then(() => caseFile(one, true));
        }));
        const prev = ctx.stage.querySelector('[data-do="prev"]'), next = ctx.stage.querySelector('[data-do="next"]');
        prev.disabled = got.page <= 0;
        next.disabled = got.page >= pages - 1;
        prev.addEventListener('click', () => { if (!prev.disabled) { ctx.pop(); drawer(who, got.page - 1); } });
        next.addEventListener('click', () => { if (!next.disabled) { ctx.pop(); drawer(who, got.page + 1); } });
        talk(drawLine);
      };
      const drawerAgain = () => drawer(lastDrawer.who, lastDrawer.page);
      /** The drawer of his friends: every one of them, those met in colour with who met them first, the rest a secret. */
      const friendsDrawer = (met, page) => {
        clear();
        const F = Friends(), per = 12;
        const all = F ? F.LIST.filter(f => (F.isActive ? F.isActive(f.id) : true) || met.some(m => m.friend === f.id)) : [];      // (a retired friend: only where it was met)
        const pages = Math.max(1, Math.ceil(all.length / per));
        page = Math.max(0, Math.min(page, pages - 1));
        const seen = {};
        met.forEach(f => { seen[f.friend] = f; });
        const day = at => { try { return new Date(at * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); } catch (e) { return ''; } };
        const shown = all.slice(page * per, page * per + per);
        friendsLine = line('friends');
        ctx.stage.innerHTML = `
          <div class="qg-round qg-cc qg-cc-friends">
            <div class="qg-cc-talk">${professor('small')}<div class="qg-cc-bubble"><span>${esc(friendsLine)}</span></div></div>
            <div class="qg-cc-drawer-name"><b>⭐ His friends</b><small>${met.length} of ${all.length} met${pages > 1 ? ` · page ${page + 1} of ${pages}` : ''}</small></div>
            <div class="qg-cc-friend-grid">${shown.map(f => (seen[f.id]
              ? `<button type="button" class="qg-cc-friend met" data-friend="${esc(f.id)}"><canvas width="140" height="140"></canvas><b>${esc(f.name)}</b><small>${esc(seen[f.id].by || 'A young assistant')} · ${esc(day(seen[f.id].first))}</small></button>`
              : '<div class="qg-cc-friend secret"><i aria-hidden="true">?</i><b>Not yet met</b></div>')).join('')}</div>
            <div class="qg-foot"><button type="button" class="qg-again" data-do="cabinet">‹ The cabinet</button>${pages > 1 ? `<button type="button" class="qg-again" data-do="prev" ${page ? '' : 'disabled'}>‹</button><button type="button" class="qg-again" data-do="next" ${page < pages - 1 ? '' : 'disabled'}>›</button>` : ''}</div>
          </div>`;
        ctx.stage.querySelectorAll('.qg-cc-friend.met').forEach(b => {
          try { F.portrait(b.querySelector('canvas'), b.dataset.friend, 0.8); } catch (e) { /* a card without its picture */ }
          b.addEventListener('click', async () => {
            ctx.pop();
            await meet(friendOf(b.dataset.friend), ctx.stage.querySelector('.qg-cc-friends'), '‹ Back to his friends');
            if (!gone) friendsDrawer(met, page);
          });
        });
        ctx.stage.querySelector('[data-do="cabinet"]').addEventListener('click', () => { ctx.pop(); cabinet(); });
        const prev = ctx.stage.querySelector('[data-do="prev"]'), next = ctx.stage.querySelector('[data-do="next"]');
        if (prev) prev.addEventListener('click', () => { if (!prev.disabled) { ctx.pop(); friendsDrawer(met, page - 1); } });
        if (next) next.addEventListener('click', () => { if (!next.disabled) { ctx.pop(); friendsDrawer(met, page + 1); } });
        talk(friendsLine);
      };

      getMenu().catch(() => null);
      hello();
    },
  });

  return { scene: { W, H, GROUND, back: backdrop, front: foreground, INDOORS, NOSKY }, fitDrawing: fit, sneaky, stemsOf, an, cap, capWords, KINDS, SAYS, EVIDENCE, NAMES, asksFor, tierFor, cardsFor, nameIdeas, heardName, deckOf, scoreOf, askFor, notThat, rightWord, voiceOf, fit, STYLES, stylesFor, SKIES, CLOCK, PLACES: Object.keys(PLACES).filter(k => !/Front$/.test(k)), EXTRAS: Object.keys(EXTRAS), cases, keepCase, plainCase, fileCase, fileWaiting, professor, KEEP, KEEP_MOST, REFUSED, deal, HAND, _film: film, visitFor, VISIT_ODDS, VISIT_MOST };
})();
window.Cryptid = Cryptid;
