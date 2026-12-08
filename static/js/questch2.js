/* Cryptid Quest, Chapter 2: the lights over the mountains. The Little Green Men's saucer has crashed in the desert.
 *
 * Its case is one of three, a new one each time it is played: the Glow Battery, the star chart, the space snacks
 * (all taken from the saucer the same night, so the same four were about). Each place has a second stage that a
 * thing done in its first opens: the mended radio hears a rumble in the dunes (the Mongolian Death Worm, grumpy,
 * its zap with nowhere to go), the Greys' lit beacon calls the Mantis beings down (bossing the Greys about), and
 * landing on the Moon brings a second Nordic who is not quite right (one of the Reptilians, in disguise), before
 * the rocket's ignition is mended for the trip home. A save made before those stages were here has none of their
 * flags, so it goes on to the clubhouse as it always did.
 *
 * Added to the book (questbook.js) by itself; the expedition (quest.js) plays it. */
'use strict';
(function () {
  const Book = (typeof window !== 'undefined' && window.QuestBook) || (typeof QuestBook !== 'undefined' ? QuestBook : null);
  if (!Book || !Book.addChapter) return;
  const W = (typeof window !== 'undefined' && window.Whodunit) || null;

  // ---- its other two crimes, at the same saucer on the same night: the Glow Battery's clues, suspects and alibis ----
  if (W && W.addCrime && W.crimeOf) {
    const bat = W.crimeOf('battery');
    /** The battery's clues, with what is said about the thing itself made this crime's own. */
    const tagsWith = over => {
      const out = {};
      Object.keys(bat.tags).forEach(k => { out[k] = Object.assign({}, bat.tags[k], over[k] || {}); });
      return out;
    };
    const confessOf = said => { const out = {}; Object.keys(said).forEach(id => { out[id] = `${said[id][0]} '${said[id][1]}'`; }); return out; };
    const CHART_SAID = {
      greys: ['The Greys blink their great big eyes, and turn a little pink.', 'We only wanted to borrow it. Our own star map is so hard to read, and yours is so tidy!'],
      nordics: ['The Nordics smile very calmly, but their cheeks go rosy pink.', 'We are terribly sorry. We wanted to find the way to the Seven Sisters, and we only meant to look.'],
      raccoon: ['The cheeky raccoon covers his mask with his little hands.', 'It had shiny stars all over it! I took it to the Lost and Found. I was going to give it back. Probably.'],
      robodad: ["RoboDad's lights flash pink, then green, then pink again.", 'My map of the galaxy is out of date. I only wanted to copy it. Beep.'],
    };
    W.addCrime({
      id: 'chart', title: 'Who took the star chart?', stamp: '🗺️',
      tags: tagsWith({
        fingers: { scene: 'The star chart was rolled up in a tiny tube. Only long, thin fingers could have pulled it out!',
          seen: ['knows', 'the star chart sits rolled up in a tiny tube, where only long, thin fingers could reach it'], thief: 'The thief pulled it out with long, thin fingers' },
        golden: { scene: 'One long golden hair is caught on the chart tube.', seen: ['found', 'one long golden hair caught on the chart tube'] },
      }),
      traits: bat.traits, alibi: bat.alibi, lacks: bat.lacks, has: bat.has, witness: bat.witness,
      said: CHART_SAID, confess: confessOf(CHART_SAID), sorry: "{S} looks terribly sorry. 'It was covered in stars, and I simply had to borrow it!'",
      suspects: bat.suspects.slice(), sources: bat.sources.slice(),
      says: {
        hello: 'Here are all the clues you found, agent. Who took the star chart? When you know, tap them.',
        helloRead: 'Here are all the clues you found, agent. Listen carefully. Who took the star chart?',
        right: 'Case closed! Top notch detective work, agent.',
        share: 'The star chart goes back to the Little Green Men, and now they can find the way home!',
      },
    });
    const SNACKS_SAID = {
      greys: ['The Greys blink their great big eyes, and turn a little pink.', 'We have never tasted Earth snacks. We only meant to try one, and then one more, and then all of them.'],
      nordics: ['The Nordics smile very calmly, but their cheeks go rosy pink.', 'We are so sorry. Walking on the Moon makes us terribly hungry, and they smelled of home.'],
      raccoon: ['The cheeky raccoon covers his mask with his little hands.', 'They came in such shiny wrappers! I only wanted the wrappers. The snacks just sort of fell into my tummy.'],
      robodad: ["RoboDad's lights flash pink, then green, then pink again.", 'Robots do not eat snacks. Crunch. I mean, beep. I only wanted to see what eating was like.'],
    };
    W.addCrime({
      id: 'snacks', title: 'Who ate the space snacks?', stamp: '🥫',
      tags: tagsWith({
        fingers: { scene: 'The snacks were in a tiny cupboard with a tiny latch. Only long, thin fingers could have opened it!',
          seen: ['knows', 'the snacks sit in a tiny cupboard with a tiny latch, that only long, thin fingers could open'], thief: 'The thief opened the tiny latch with long, thin fingers' },
        golden: { scene: 'One long golden hair is lying in the crumbs on the snack shelf.', seen: ['found', 'one long golden hair lying in the crumbs on the snack shelf'] },
      }),
      traits: bat.traits, alibi: bat.alibi, lacks: bat.lacks, has: bat.has, witness: bat.witness,
      said: SNACKS_SAID, confess: confessOf(SNACKS_SAID), sorry: "{S} looks terribly sorry. 'They looked so tasty, I simply could not stop at one!'",
      suspects: bat.suspects.slice(), sources: bat.sources.slice(),
      says: {
        hello: 'Here are all the clues you found, agent. Who ate the space snacks? When you know, tap them.',
        helloRead: 'Here are all the clues you found, agent. Listen carefully. Who ate the space snacks?',
        right: 'Case closed! Top notch detective work, agent.',
        share: 'Everybody shares the snacks that are left, and the Little Green Men have plenty for the trip home!',
      },
    });
  }

  // ---- what a line says, by the case this time ----
  const byCrime = (battery, chart, snacks) => [{ if: 'crime:chart', say: chart }, { if: 'crime:snacks', say: snacks }, { say: battery }];

  // ---- the first stage at each place: as it always was (its steps, its friend), with the saucer's radio added ----
  const QUESTS = {
    desert: {
      arrive: '{The crash site!|Here is the crash site!|The crash site at last!} A flying saucer is stuck nose first in the sand, and it is {still fizzing|fizzing and popping|fizzing away}. Over.',
      steps: [
        { id: 'read', mini: 'read', subject: 'letters', data: { sign: 'desert' },
          before: '{The desert all looks the same.|Every dune looks the same.|Sand, sand, everywhere.} Read the signposts to find the saucer!',
          after: '{There it is!|Found it!|There is the saucer!} {What a crash.|What a bump.|Oh my, what a crash.} Over.' },
        { id: 'rescue', mini: 'rescue', subject: 'world', data: { problem: 'ledge' },
          before: '{Listen!|Shh, listen!|Hark!} A tiny voice is calling from up on {that big rock|that tall rock|the top of that rock}.',
          after: '{Saved!|Rescued!|Hooray!} The little alien is safe and sound, and {very grateful|ever so grateful|waving all of its hands}.' },
        { id: 'radio', mini: 'circuit', subject: 'science', data: { lights: 'saucer' }, sets: 'radio',
          before: "{The saucer's radio has gone quiet.|Not a crackle from the saucer's radio.|The saucer's radio has stopped working.} {Without it, the Little Green Men cannot call their mothership.|Let us mend it, so they can call home.|They need it to call their mothership.}",
          after: '{Crackle, crackle!|Bleep bloop!|Krrrk!} The radio works. {But listen: something is rumbling out in the dunes.|And what is that rumble, out in the dunes?|But hark, a strange rumble from the dunes.}' },
      ],
      meet: {
        peek: '{Lots of|Dozens of|A crowd of} little green faces peek out of the saucer, with big pointy ears and glowing eyes. {How will you say hello?|How will you greet them?|What will you do to say hello?}',
        favourite: 'dance',
        deeds: {
          wave: ['You wave hello{| with both hands| with a great big smile}. The Little Green Men wave back with all of their hands at once.', '{Bleep bloop!|Bloop bleep!|Bleep!} That means hello!'],
          bow: ['You bow {politely|very politely|low and polite}. The Little Green Men bow so low that they float upside down.', '{Bleep!|Bloop!|Bleep bloop!} We do not know which way is up.'],
          sing: ['You sing a song{| at the top of your voice| ever so sweetly}. The Little Green Men hum along through their noses. It sounds like a kazoo band.', '{Bloop bloop! Again! Again!|Bleep! More! More!|Bloop! One more song!}'],
          snack: ['You share a biscuit. The Little Green Men have never seen a biscuit, so they {try wearing it as a hat|wear it as a hat|put it on their heads}.', '{Bleep! Delicious hat!|Bloop! What a tasty hat!|Bleep bloop! The best hat ever!}'],
          dance: ['You do a dance{| with a twirl| with a wiggle}. The Little Green Men float up and dance in the air, glowing every colour of the rainbow!', '{Bleep bloop! A disco! We love a disco!|Bloop! A dance party!|Bleep! Let us dance all night!}'],
          joke: ['You tell a joke. The Little Green Men laugh so hard that their {big ears flap|ears wiggle|big ears wobble}.', '{Why did the alien go to the doctor? It was feeling a little spaced out! Bloop!|What do aliens spread on toast? Space jam! Bleep!|Where do aliens park their saucers? At a parking meteor! Bloop!}'],
          other: ['The Little Green Men tilt their heads, and their ears wobble. {Then they all clap anyway.|Then they clap all the same.|Then they cheer anyway.}', '{Bleep? Bloop!|Bloop? Bleep!|Bleep bloop?}'],
        },
        again: '{You have met the Little Green Men before|The Little Green Men know you already}, in one of your photographs! {They remember you.|They remember you well.|They have not forgotten you.}',
        tell: '{The Little Green Men say they saw something last night.|The Little Green Men saw something last night, they say.|The Little Green Men have something to tell you about last night.}',
        token: '{They give you a toy flying saucer.|Here is a toy flying saucer, for you.|They hand you a toy flying saucer.} {It really floats!|It floats, really and truly!|Watch it float!}',
        bye: '{Something is signalling from the Glowing Mountain.|The Glowing Mountain is blinking at us.|Next, the Glowing Mountain, where something is signalling.} {Back to the map, Agent!|To the map, Agent!|Off to the map!}',
      },
    },
    mountain: {
      arrive: '{The Glowing Mountain.|Here is the Glowing Mountain.|The Glowing Mountain at last.} Up at the very top, something is blinking {on and off|on and off, on and off|in the dark}. Over.',
      steps: [
        { id: 'stars', mini: 'science', subject: 'science', data: { topic: 'stars' },
          before: 'The Greys say they come from a faraway star called Zeta Reticuli. {On the way up, let us learn about the stars!|Let us learn about the stars on the way up!|A little star lesson on the climb!}',
          after: '{Star-tastic, Agent!|Stellar work, Agent!|Out of this world, Agent!} {Nearly at the top.|Almost at the top now.|The top is in sight.} Over.' },
        { id: 'circuit', mini: 'circuit', subject: 'science', data: { lights: 'beacon' }, sets: 'beaconlit',
          before: "{The Greys' signal beacon has gone dark.|Up top, the Greys' beacon has gone dark.|The Greys' beacon is not shining.} {They cannot call home to their star!|Now they cannot call home to their star!|They cannot call their star without it!}",
          after: '{The beacon is shining again!|The beacon blazes!|The beacon lights up the whole sky!} {Something is coming down the mountain.|Look, something is coming down to see.|Something is coming!}' },
      ],
      meet: {
        peek: '{Small grey visitors|Little grey visitors|Small, slender grey visitors} with great big black eyes peek out from behind the beacon. {How will you say hello?|How will you greet them?|What will you do to say hello?}',
        favourite: 'sing',
        deeds: {
          wave: ['You wave hello{| with both hands| with a great big smile}. The Greys wave back very slowly, all at exactly the same time.', '{Greetings, Earth friend.|Hello, Earth friend.|Greetings, small Earthling.} We are waving. Is this correct?'],
          bow: ['You bow {politely|very politely|low and polite}. The Greys bow too, and their big heads wobble.', '{A bow! How elegant.|How elegant, a bow!|A bow. How very elegant.} We shall bow back.'],
          sing: ['You sing a song{| at the top of your voice| ever so sweetly}. The Greys close their big black eyes and hum along, perfectly in tune.', '{Beautiful! Music sounds the same all over the galaxy.|Lovely! Music is the same on every star.|Beautiful. We shall hum it all the way home.}'],
          snack: ['You share a biscuit. The Greys have never tasted one, and their big eyes {grow even bigger|get bigger still|go wide}.', '{Crunchy! We must take the recipe home.|Crunchy! Our star has nothing like it.|Delicious. We shall need the recipe.}'],
          dance: ['You do a dance{| with a twirl| with a wiggle}. The Greys try it too, very carefully, as if they were reading the instructions.', '{Step, step, wiggle. We are dancing. Is this correct?|Step, wiggle, step. Is this dancing?|Wiggle, step, step. We are getting the hang of it.}'],
          joke: ['You tell a joke. The Greys think about it for a very long time, and then {all laugh at once|laugh all together|laugh in perfect time}.', '{Why did the star go to school? To get a little brighter! Ha. Ha. Ha.|What do stars do when they are tired? They go to bed and twinkle. Ha. Ha.|Why was the Moon so full? It had too much space cake. Ha. Ha. Ha.}'],
          other: ['The Greys tilt their big heads, and blink their big black eyes. {Then they give you a thumbs up.|Then they nod, very slowly.|Then they give you a little wave.}', '{Interesting. Very interesting.|Most interesting.|How interesting. Very.}'],
        },
        again: '{You have met the Greys before|The Greys know you already}, in one of your photographs! {They remember you.|They remember you well.|They have not forgotten you.}',
        tell: '{The Greys say they saw something last night, from up on the mountain.|From up on the mountain, the Greys saw something last night.|The Greys have something to tell you about last night.}',
        token: '{They give you a little tractor beam.|Here is a little tractor beam, for you.|They hand you a little tractor beam.} {Point it, and heavy things float!|Point it at something heavy, and up it floats!|Heavy things float when you point it!}',
        bye: '{Now, the Moon! You will need a rocket for that.|Next, the Moon, and that needs a rocket.|To the Moon next, by rocket!} {Back to the map, Agent!|To the map, Agent!|Off to the map!}',
      },
    },
    moon: {
      arrive: '{The launch pad!|Here is the launch pad!|The launch pad at last!} Stars everywhere, and the Moon is {big and bright|round and bright|huge and silver} tonight. Over.',
      arriveLater: '{Back on the Moon!|The Moon again!|Here we are on the Moon!} {Mind the craters.|Watch out for craters.|Hop carefully.} Over.',
      arriveScene: { place: 'desert', when: 'starry', friend: '' },
      steps: [
        { id: 'countdown', mini: 'countdown', subject: 'numbers', data: { kind: 'auto', theme: 'launch' }, scene: { place: 'desert', when: 'starry', friend: '' },
          before: '{Mission Control here!|This is Mission Control!|Mission Control calling!} Before lift-off, answer three questions, {quick as a countdown|before the countdown ends|as quick as you can}!',
          after: '{All systems go!|Systems go!|We are go for launch!} {Now, let us build your rocket.|Time to build your rocket.|Next, your rocket.}' },
        { id: 'rocket', mini: 'rocket', subject: 'science', data: { to: 'moon' }, scene: { place: 'desert', when: 'starry', friend: '' },
          before: '{To reach the Moon, you need a rocket.|A rocket is the only way to the Moon.|The Moon is far away. You need a rocket!} {Time to build one!|Let us build one!|Build it well!}',
          after: '{Touchdown on the Moon!|We have landed on the Moon!|The Eagle has landed. Well, the agent has.} {One small step for an agent.|What a landing!|The Moon at last!} Over.' },
        { id: 'planets', mini: 'science', subject: 'science', data: { topic: 'planets' }, sets: 'landed',
          before: '{Look! From the Moon you can see the whole Earth.|From up here you can see the whole Earth!|Look, the whole Earth!} {Let us learn about the planets.|Time for the planets.|Now, the planets.}',
          after: '{Out of this world, Agent!|Planet-tastic, Agent!|Spot on, Agent!} {Somebody is waving from behind a crater.|Who is that, behind the crater?|Something silver is shining behind a crater.}' },
      ],
      meet: {
        peek: '{Tall visitors in shiny silver suits, with long golden hair,|Tall silver-suited visitors with long golden hair} step out from behind a crater. {How will you say hello?|How will you greet them?|What will you do to say hello?}',
        favourite: 'bow',
        deeds: {
          wave: ['You wave hello{| with both hands| with a great big smile}. The Nordics wave back, ever so gracefully.', '{Hello, little traveller. Welcome to the Moon.|Welcome to the Moon, little traveller.|Hello, little traveller. What a long way you have come.}'],
          bow: ['You bow {politely|very politely|low and polite}. The Nordics bow back, and their golden hair floats up in the low gravity.', '{Such good manners! You would be welcome on any star.|Such lovely manners. Every star would welcome you.|What good manners! You are welcome among the stars.}'],
          sing: ['You sing a song{| at the top of your voice| ever so sweetly}. The Nordics join in, and their voices ring out like little bells.', '{What a lovely song. We shall sing it all the way home.|A lovely song. We shall sing it all the way home.|We shall sing your song among the stars.}'],
          snack: ['You share a biscuit. The Nordics break it into tiny pieces, so that {everybody gets some|everyone has a bite|nobody is left out}.', '{Sharing makes everything taste better.|Shared food is the tastiest food.|Everything tastes better shared.}'],
          dance: ['You do a dance. On the Moon, every hop is a giant hop! You all bounce {sky high|very high|up and up}.', '{Wheee! Low gravity is the best kind of gravity!|Wheee! What a bounce!|Up we go! The Moon is the best place to dance.}'],
          joke: ['You tell a joke. The Nordics laugh so hard that they {float up off the ground|float up into the air|bob up like balloons}.', '{How do you get a baby astronaut to sleep? You rock-et!|What is an astronaut\'s favourite key? The space bar!|Why did the cow jump over the Moon? To get to the Milky Way!}'],
          other: ['The Nordics smile kindly, and nod as if they understand {completely|perfectly|every word}.', '{Every world has its own ways. We like yours.|Every world has its ways. Yours are lovely.|We like your ways very much.}'],
        },
        again: '{You have met the Nordics before|The Nordics know you already}, in one of your photographs! {They remember you.|They remember you well.|They have not forgotten you.}',
        tell: '{The Nordics say they saw something last night, from up on the Moon.|From up on the Moon, the Nordics saw something last night.|The Nordics have something to tell you about last night.}',
        token: '{They give you a star translator.|Here is a star translator, for you.|They hand you a star translator.} {With it, you can talk to any animal!|It lets you talk to any animal!|Now you can talk to any animal!}',
        bye: '{Back to Earth! Everybody is meeting at the clubhouse.|Home to Earth, where everybody is meeting at the clubhouse.|Back to Earth, Agent.} {Back to the map, Agent!|To the map, Agent!|Off to the map!}',
      },
    },
  };

  // ---- the second stages: opened by the radio, the beacon and the landing ----
  const DUNES = {
    id: 's2', needs: ['radio'],
    locked: '{The dunes are quiet for now.|Nothing stirs in the dunes yet.|All is still out in the dunes.}',
    arrive: '{Out in the dunes|Here in the dunes|Over the dunes}, the sand is {rumbling|wobbling|trembling} like a jelly. {Careful, Agent. Over.|Stay alert. Over.|Over.}',
    arriveLater: '{Back in the dunes.|The dunes again.} {The sand is still now.|The rumbling has stopped.} Over.',
    steps: [
      { id: 'path', scene: { place: 'desert', when: 'afternoon' }, choice: {
        ask: '{Two ways lead into the dunes.|The path splits in two.|There are two ways across the sand.} {Which way, Agent?|Which shall we take?|You choose!}',
        options: [
          { id: 'ridge', icon: '⛰️', label: 'Along the high ridge', say: '{You climb the ridge.|Up the ridge you go.} From up here you can see {the whole desert|for miles}, and a long, wiggly trail in the sand.' },
          { id: 'hollow', icon: '🏜️', label: 'Through the low hollow', say: '{Down into the hollow you go.|You slide down into the hollow.|Whee, down into the hollow!} It is cool in the shade, and a lucky clover is growing there!', give: 'clover' },
        ] } },
      { id: 'trail', if: 'path=ridge', narrate: '{The wiggly trail you saw from the ridge ends right here.|Here is the end of the wiggly trail.|The trail stops here, at a heap of sand.}' },
      { id: 'worm', scene: { place: 'desert', when: 'afternoon' }, encounter: {
        who: 'deathworm',
        intro: '{Whoosh!|Fwoomp!|Sploosh!} A big red worm {bursts|pops} up out of the sand, crackling with little sparks. It is the Mongolian Death Worm!',
        says: '{Bzzt!|Zzzap!|Crackle!} {Go away!|Leave me alone!|Shoo!} My zap is all fizzy, and it {tickles|prickles|has nowhere to go}!',
        ways: [
          { trait: 'beam', label: '{friend}: a gentle lift', say: '{friend} to the rescue! {Up the worm floats, ever so gently, and down it comes far from the path.|The worm floats up, wriggling, and lands softly far from the path.|Gently, gently, the worm floats away from the path.}', then: 'shoo' },
          { trait: 'calm', label: '{friend}: a soft hum', say: '{friend} to the rescue! {A slow, soft hum, and the sparks fade away.|A gentle hum, and the crackling stops.|A soft, slow song, and the sparks go out one by one.}', then: 'befriend' },
          { item: 'translator', label: 'Talk to it with your {item}', say: 'Your star translator {squeaks and crackles|beeps and fizzes|hums and crackles}. The worm says its zap feels fizzy, and it is ever so cross about it.', then: 'befriend' },
          { mini: 'circuit', subject: 'science', data: { lights: 'worm' }, label: 'Wire its zap to a lamp', then: 'befriend' },
          { mini: 'quiz', subject: 'numbers', data: { kind: 'math' }, label: 'Count its sparks with it', then: 'outsmart' },
          { kind: true, label: 'Ask what is wrong', say: '{You ask kindly.|You ask, ever so gently.|You ask softly what the matter is.} The worm says its zap is all bottled up, and it makes it feel fizzy and cross.', then: 'befriend' },
        ],
        outcomes: {
          befriend: { say: '{The worm curls up happily.|The worm stops crackling, and smiles.|The worm wiggles with joy.} It digs up something shiny and gives it to you: a gold star!', give: 'star' },
          shoo: { say: '{The worm grumbles and burrows away.|With one last crackle, the worm dives back under the sand.} {You can hear it grumbling underground.|The sand goes still.}' },
          outsmart: { say: '{The worm blinks.|The worm is so surprised that it forgets to zap.} {What a clever agent!|You can count!} It wiggles off to think about numbers.' },
        },
      } },
      { id: 'pod', scene: { place: 'desert', when: 'sunset' }, choice: {
        ask: '{The Little Green Men want to say thank you.|The Little Green Men have a thank-you for you.} {A ride in their little escape pod, or a walk back with a present?|Would you like a ride in their escape pod, or a present for the walk?}',
        options: [
          { id: 'ride', icon: '🛸', label: 'A ride in the pod', say: '{Whoosh!|Zoom!|Vroom!} The little pod skims over the dunes, and the Little Green Men cheer the whole way.' },
          { id: 'walk', icon: '🥫', label: 'A present for the walk', say: '{They give you a pouch of space food.|Here is a pouch of space food for the walk.|A pouch of space food, for the walk home.} A hungry animal on the road would love it.', give: 'spacefood' },
        ] } },
    ],
    bye: '{Back to the map, Agent.|Onward, Agent!|To the map, Agent.}',
  };
  const MANTIS = {
    id: 's2', needs: ['beaconlit'],
    locked: '{The mountain is quiet for now.|All is calm on the mountain, for now.|Nothing more on the mountain just yet.}',
    arrive: "{Back on the Glowing Mountain.|The Glowing Mountain again.} {The beacon's light called somebody else down too.|Somebody else saw the beacon's light.} Tall visitors are bossing the Greys about! Over.",
    arriveLater: '{Back on the mountain.|The Glowing Mountain again.} {The Greys are resting.|All is calm now.} Over.',
    steps: [
      { id: 'mantis', scene: { place: 'mountain', when: 'starry' }, encounter: {
        who: 'mantis',
        intro: '{Tall, thin visitors, shaped like praying mantises,|Two tall Mantis beings, with long folded arms,} are {telling the Greys what to do|giving the Greys orders}. Carry this! Polish that! Faster!',
        says: '{We are in charge here.|We give the orders here.|Hmm. Who are you?} The Greys must polish the beacon {at once|right now|this instant}.',
        ways: [
          { trait: 'calm', label: '{friend}: calm words', say: '{friend} to the rescue! {Calm, gentle words, and the Mantis beings start to listen.|A few calm words, and the Mantis beings stop to think.|Soft, calm words, and the bossing stops.}', then: 'befriend' },
          { friend: 'nordics', label: 'Ask the Nordics to talk to them', say: 'The Nordics talk to the Mantis beings about kindness, {softly and slowly|calmly and kindly|slowly and gently}.', then: 'befriend' },
          { item: 'translator', label: 'Speak to them with your {item}', say: 'Your star translator turns your words into clicks. The Mantis beings listen {very carefully|with their heads on one side|without a single click}.', then: 'befriend' },
          { mini: 'quiz', subject: 'science', data: { kind: 'science', topic: 'stars' }, label: 'Answer their star quiz', then: 'outsmart' },
          { kind: true, label: 'Ask them to be kind', say: '{You say, politely,|You say, ever so politely,|You say, kindly,} that everybody works better with a kind word and a rest.', then: 'befriend' },
        ],
        outcomes: {
          befriend: { say: '{The Mantis beings fold their long arms and think.|The Mantis beings tilt their heads.} {Perhaps you are right, they say.|You are right, they say.} {The Greys get a rest at last.|The Greys sit down for a rest.}' },
          outsmart: { say: '{The Mantis beings are impressed.|The Mantis beings click their long fingers in delight.} {Such a clever agent!|What a clever agent!} They give the Greys the rest of the night off.' },
        },
      } },
      { id: 'invite', choice: {
        ask: '{The Mantis beings would like to see the clubhouse.|The Mantis beings ask about your clubhouse.} {Shall we invite them to the party?|Invite them to the party, Agent?}',
        options: [
          { id: 'yes', icon: '🎉', label: 'Invite them', say: '{The Mantis beings bow very low.|The Mantis beings click with joy.|The Mantis beings nod, delighted.} They will come to the party, on their best behaviour.' },
          { id: 'no', icon: '👋', label: 'Wave goodbye', say: '{The Mantis beings wave their long arms.|The Mantis beings nod, and wave.|The Mantis beings bow goodbye.} Off they float, back to their saucer.' },
        ] } },
      { id: 'gift', choice: {
        ask: '{The Greys would like to thank you.|The Greys have a thank-you for you.} {A float up high in their beam, or a little star compass to keep?|A float in their beam, or a star compass?}',
        options: [
          { id: 'float', icon: '🌟', label: 'A float in the beam', say: '{Up you float, high over the mountain.|Up, up you float!|Up you float, light as a feather.} You can see every star at once, and one of them falls right into your hand. A gold star!', give: 'star' },
          { id: 'compass', icon: '🧭', label: 'A star compass', say: '{They give you a little compass.|Here is a little compass.|A little compass, just for you.} Its needle always finds the way, even in a sandstorm.', give: 'compass' },
        ] } },
    ],
    bye: '{Back to the map, Agent.|Onward, Agent!|To the map, Agent.}',
  };
  const TWINS = {
    id: 's2', needs: ['landed'],
    locked: '{The Moon is quiet for now.|All is still on the Moon, for now.|Nothing stirs on the Moon just yet.}',
    arrive: '{Back on the Moon.|The Moon again.} {The Nordics are waving, but wait.|The Nordics wave from a crater, but look.} {There are two of one of them!|One of them seems to be there twice!} Over.',
    arriveLater: '{Back on the Moon.|The Moon again.} {The rocket is waiting.|Your rocket is ready and waiting.} Over.',
    steps: [
      { id: 'earthrise', scene: { place: 'moon', when: 'midnight', friend: 'nordics' }, choice: {
        ask: '{Look! The Earth is rising over the Moon.|The Earth is coming up over the edge of the Moon!} {Stop and watch it, or hurry on?|Watch it for a while, or hurry on?}',
        options: [
          { id: 'watch', icon: '🌍', label: 'Stop and watch', say: '{It is blue and white and round, and it is beautiful.|What a sight! The Earth is blue and white and round.|Home looks so small and blue from here.} The Nordics smile. Not everybody stops to look.' },
          { id: 'hurry', icon: '🏃', label: 'Hurry on', say: '{Off you hop,|You bounce on,|Away you bound,} in great big Moon hops. You arrive so quickly that you catch somebody by surprise.' },
        ] } },
      { id: 'early', if: 'earthrise=hurry', narrate: '{One of the Nordics is still only half dressed as a Nordic.|One Nordic has a scaly tail sticking out behind it.|One of the two Nordics has green, scaly hands.}' },
      { id: 'twin', scene: { place: 'moon', when: 'midnight' }, encounter: {
        who: 'reptilians',
        intro: '{Two Nordics stand side by side, exactly alike.|There are two Nordics who look exactly the same.} {But one of them keeps fidgeting.|But one of them does not quite smile right.}',
        says: '{Hello, earthling.|Greetings, little traveller.} I am a {perfectly ordinary|completely normal} Nordic. {Nothing to see here.|Ahem.|Honestly.}',
        ways: [
          { trait: 'dark', label: '{friend}: a close look', say: '{friend} to the rescue! {A close look in the dark, and there it is: the shimmer of a disguise.|One look in the dark, and the disguise shimmers.|A careful look, and one Nordic is shimmering at the edges.}', then: 'outsmart' },
          { trait: 'talk', label: '{friend}: a tricky question', say: '{friend} to the rescue! {One question about their home star, and the second Nordic gets all muddled.|One question about the Seven Sisters, and the second Nordic gets it all wrong.|A tricky question, and the second Nordic starts to stammer.}', then: 'outsmart' },
          { item: 'translator', label: 'Listen with your {item}', say: 'Your star translator squeaks every time the second Nordic says a fib. {Squeak! Squeak!|Squeak, squeak, squeak!|Squeak! Oops.}', then: 'outsmart' },
          { mini: 'quiz', subject: 'science', data: { kind: 'science', topic: 'space' }, label: 'Take the space quiz together', then: 'outsmart' },
          { kind: true, label: 'Say you like it as it is', say: '{You say that you would rather meet it as it really is.|You say, kindly, that it can just be itself.|You say there is no need to pretend.}', then: 'befriend' },
        ],
        outcomes: {
          befriend: { say: '{With a shimmer and a wobble,|Shimmer, wobble, pop!} the Nordic turns into a green, scaly Reptilian with a long tail. {Nobody ever asked to meet the real me before, it says.|Thank you for liking the real me, it says.}', give: 'clover' },
          outsmart: { say: '{Found out!|Rumbled!} With a shimmer, the second Nordic turns into a green, scaly Reptilian. {It laughs, bows, and scampers off over the craters.|It giggles and hops away over the craters.}' },
        },
      } },
      { id: 'teach', if: 'twin=befriend', choice: {
        ask: '{The Reptilian wants to come to the party.|The Reptilian would love to come to the party.} {Should it learn to bow like a real Nordic first, or come just as it is?|Teach it a Nordic bow, or let it come as itself?}',
        options: [
          { id: 'bow', icon: '🙇', label: 'Teach it to bow', say: '{You show it how.|You bow, and it copies you.|You bow slowly, and it watches.} It wobbles, and topples over, and then gets it just right.' },
          { id: 'itself', icon: '🦎', label: 'Come as itself', say: '{The Reptilian grins from ear to ear.|The Reptilian swishes its tail happily.|The Reptilian does a little happy dance.} It will come as itself, scales and all.' },
        ] } },
      { id: 'ignition', mini: 'circuit', subject: 'science', data: { lights: 'ignition' }, scene: { place: 'moon', when: 'midnight', friend: 'nordics' },
        before: "{Mission Control here!|This is Mission Control!} {To fly home, the rocket's ignition must be mended.|The rocket's ignition needs mending before you fly home.}",
        after: '{We have ignition!|Ignition!|Engines on!} {Next stop, Earth!|Home you go!|All the way home!}' },
    ],
    bye: '{Home to the clubhouse, Agent!|Back to Earth, Agent!|To the map, Agent.}',
  };

  const C2 = {
    id: 'c2', n: 2, title: 'The Lights Over the Mountains', icon: '🛸',
    tune: 'mothership', tuneButton: '🎵 The alien song ›',
    mapFirst: "{This is|Here is|Behold,} the Society's star map. {Tap the crash site to set off.|The crash site is first. Tap it!|Tap the crash site, and off we go.}",
    happen: {                                          // the road in this chapter: these as well as the usual ones
      lose: [
        { id: 'dustdevil', icon: '🌪️', say: "A little dust devil comes twirling down the path, round and round!{| Oh my!| Goodness!}", took: "It whirls your {thing} up into the sky and away!{| Oh, bother.| Dear me.}" },
        { id: 'jackrabbit', icon: '🐇', say: "A jackrabbit with enormous ears bounds over and peeks into your backpack.{| Oh my!| Goodness!}", took: "Boing! The jackrabbit bounces off with your {thing}!{| Oh, bother.| Dear me.}" },
      ],
      block: [
        { id: 'camel', icon: '🐪', say: "A sleepy camel is lying right across the path, chewing very, very slowly.{| Hmm.| What now?}",
          ways: [{ item: 'biscuit', say: "The camel sniffs your biscuit, gets up with a grumbly grunt, and wanders off after it.{| Hooray!| Phew!}" },
            { item: 'apple', say: "Crunch! The camel loves your apple so much that it gives you a bumpy ride on its hump.{| Hooray!| Phew!}" },
            { item: 'spacefood', say: "The camel slurps your space food, smiles a big toothy smile, and steps aside.{| Hooray!| Phew!}" },
            { item: 'translator', say: "Your star translator says please in Camel. The camel says, oh, why did you not say so, and gets up.{| Hooray!| Phew!}" },
            { friend: 'greys', say: "The Greys float the camel gently into the air, and set it down beside the path. It does not even wake up.{| Hooray!| Phew!}" }],
          other: { riddle: true, say: "The camel will move, if you can answer its riddle. It is a very clever camel.{| Ready?| Off we go.}" } },
        { id: 'crater', icon: '☄️', say: "{Thump!|Thud!|Bump!} A huge crater is right in the middle of the path, and it is ever so deep!{| Hmm.| What now?}",
          ways: [{ item: 'balloon', say: "You hold on to your balloon and float right over the crater!{| Hooray!| Phew!}" },
            { item: 'saucer', say: "You hop on your toy flying saucer, and float across the crater. Bleep bloop!{| Hooray!| Phew!}" },
            { friend: 'mothman', say: "Mothman flaps down, and carries you over the crater.{| Hooray!| Phew!}" }],
          other: { count: 'stones', show: '⚪', say: "Count the stones round the edge, and tiptoe your way round!{| Ready?| Off we go.}" } },
        { id: 'sandstorm', icon: '🏜️', say: "A sandstorm! Sand is whirling everywhere, and you can hardly see a thing.{| Hmm.| What now?}",
          ways: [{ item: 'compass', say: "Your compass points the way, straight through the sandstorm.{| Hooray!| Phew!}" },
            { item: 'glowbattery', say: "Your glow battery shines through the sand like a little green lighthouse.{| Hooray!| Phew!}" },
            { item: 'umbrella', say: "You hide under your umbrella and walk on, while the sand goes pitter patter.{| Hooray!| Phew!}" },
            { friend: 'littlemen', say: "The Little Green Men float up and glow, and you follow their light through the sand.{| Hooray!| Phew!}" }],
          other: { riddle: true, say: "A wise old lizard knows the way. He will show you, if you answer his riddle.{| Ready?| Off we go.}" } },
        { id: 'cactus', icon: '🌵', say: "A great big prickly cactus is growing right across the path. Ouch!{| Hmm.| What now?}",
          ways: [{ item: 'balloon', say: "You float over the cactus on your balloon, holding your toes up high.{| Hooray!| Phew!}" },
            { item: 'beam', say: "You point your tractor beam, and float yourself right over the cactus. No ouch at all!{| Hooray!| Phew!}" },
            { friend: 'bigfoot', say: "Bigfoot lifts you high over the cactus. He says ouch, ouch, ouch the whole way.{| Hooray!| Phew!}" }],
          other: { count: 'cactus flowers', show: '🌸', say: "Count the cactus flowers, and squeeze carefully round!{| Ready?| Off we go.}" } },
      ],
      find: [
        { id: 'f-shootingstar', item: 'star', icon: '🌠', say: "A shooting star lands with a soft plink at your feet. It is a gold star!{| Lucky you!| How splendid!}" },
        { id: 'f-spacefood', item: 'spacefood', icon: '🥫', say: "A pouch of space food, dropped by an astronaut! A hungry animal would love it.{| Lucky you!| How splendid!}" },
        { id: 'f-desertclover', item: 'clover', icon: '🍀', say: "A lucky clover, growing in the desert? Now that is lucky!{| Lucky you!| How splendid!}" },
        { id: 'f-skyballoon', item: 'balloon', icon: '🎈', say: "A runaway party balloon drifts down out of the night sky. Grab it!{| Lucky you!| How splendid!}" },
      ],
    },
    mapNext: {
      desert: '{Tap|Touch} the crash site {to set off|and off we go|to begin}{|, Agent}.',
      mountain: '{The Glowing Mountain is next|Next stop, the Glowing Mountain|Up next, the Glowing Mountain}. {Tap it!|Give it a tap!|Tap the mountain!|Off we go!}',
      moon: '{To the launch pad!|Next, the launch pad!|Off to the launch pad!} {Tap the rocket.|Tap the rocket to go.|Give the rocket a tap.|The rocket is waiting.}',
      treehouse: '{Back to the clubhouse!|Home to the clubhouse!|To the clubhouse!} {Everybody is waiting.|Everyone is there.|The whole gang is waiting.|Time to solve the case.}',
    },
    suspects: ['greys', 'nordics', 'raccoon', 'robodad'],
    sources: ['scene', 'littlemen', 'greys', 'nordics', 'robodad'],
    crime: 'battery',
    crimes: ['battery', 'chart', 'snacks'],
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
      first: '{Agent {name}! Thank goodness you are here.|Agent {name}! Just in time.|Ah, Agent {name}! Thank goodness.} {Do you remember that strange glow over the mountains?|You remember that strange glow over the mountains?|Remember the strange glow over the mountains?}',
      again: byCrime(
        '{Oh no!|Oh dear!|Not again!} The Little Green Men have lost their Glow Battery {AGAIN|all over again}!',
        "{Oh no!|Oh dear!|Not again!} Somebody has taken the Little Green Men's star chart {AGAIN|all over again}!",
        "{Oh no!|Oh dear!|Not again!} Somebody has eaten the Little Green Men's space snacks {AGAIN|all over again}!"),
      brief: [
        '{It was a flying saucer!|That glow was a flying saucer!|It was a saucer, Agent!} The Little Green Men have crash-landed in the desert, and {now they cannot get home|they cannot get home|they are stuck}.',
        byCrime(
          "{Somebody has taken the Glow Battery out of their saucer.|Their saucer's Glow Battery has been taken.|Somebody took the Glow Battery right out of their saucer.} {Without it, the saucer will not fly.|Without it, the saucer cannot fly.|No battery, no flying.}",
          '{And somebody has taken their star chart.|And their star chart has gone missing.|And now their star chart is gone.} {Without it, they cannot find the way home.|They need it to find their way home.|Without it, they would never find their way home.}',
          '{And somebody has eaten all their space snacks.|And every one of their space snacks has been gobbled up.|And their space snacks have all been eaten.} {Their tummies are rumbling.|They are ever so hungry.|Nobody can fly home on an empty tummy.}'),
        '{Four suspects were about last night|Four suspects were nearby last night|Last night, four suspects were about}: the Greys, the Nordics, a cheeky raccoon who loves shiny things, and RoboDad. {Of course.|Naturally.|As usual.}',
      ],
      look: byCrime(
        '{They radioed this photograph of the battery box.|They sent this photograph of the battery box.|Here is a photograph of the battery box.} {Out with your magnifying glass, and look closely.|Look closely, Agent.|Use your magnifying glass.}',
        '{They radioed this photograph of the empty chart tube.|They sent this photograph of the empty chart tube.|Here is a photograph of the empty chart tube.} {Out with your magnifying glass, and look closely.|Look closely, Agent.|Use your magnifying glass.}',
        '{They radioed this photograph of the empty snack cupboard.|They sent this photograph of the empty snack cupboard.|Here is a photograph of the empty snack cupboard.} {Out with your magnifying glass, and look closely.|Look closely, Agent.|Use your magnifying glass.}'),
      off: '{Find the Little Green Men first, at the crash site.|First, find the Little Green Men at the crash site.|The crash site first, to find the Little Green Men.} {I shall be on the walkie-talkie. Over!|I will be on the walkie-talkie. Over!|Call me on the walkie-talkie. Over and out!}',
    },
    quests: QUESTS,
    sites: {
      desert: {
        visit: [{ if: 'worm=befriend', say: '{The Mongolian Death Worm pokes its head out of the sand and waves its tail at you.|The worm pops up and waves its tail. Friends at last!|A happy wiggle in the sand: the worm says hello.}' },
          { say: '{The crash site is quiet now.|All is quiet at the crash site.|The sand blows softly over the crash site.}' }],
        stages: [Object.assign({ id: 's1', needs: [] }, QUESTS.desert), DUNES],
      },
      mountain: {
        visit: [{ if: 'invite=yes', say: '{The Mantis beings wave their long arms. See you at the party, they click.|The Mantis beings click hello. They are looking forward to the party.|The Mantis beings click and wave. Party soon!}' },
          { if: 'mantis=befriend', say: '{The Mantis beings and the Greys are sharing the work now, and taking turns to rest.|The Greys and the Mantis beings polish the beacon together, kindly.|The Mantis beings are helping the Greys now, not bossing them.}' },
          { say: '{The beacon is shining over the mountain.|The Glowing Mountain glows softly.|All is calm on the Glowing Mountain.}' }],
        stages: [Object.assign({ id: 's1', needs: ['desert.s1'] }, QUESTS.mountain), MANTIS],
      },
      moon: {
        visit: [{ if: 'twin=befriend', say: '{The Reptilian waves its tail from behind a crater.|A green, scaly tail waves at you from a crater.|The Reptilian peeks out of a crater and grins.}' },
          { say: '{The Moon is silver and still.|All is still on the Moon.|The Moon shines, quiet and silver.}' }],
        stages: [Object.assign({ id: 's1', needs: ['mountain.s1'] }, QUESTS.moon), TWINS],
      },
    },
    // the clubhouse, once the first stages are done, and every second stage that something opened
    finaleNeeds: ['desert.s1', 'mountain.s1', 'moon.s1', { any: ['desert.s2', '!radio'] }, { any: ['mountain.s2', '!beaconlit'] }, { any: ['moon.s2', '!landed'] }],
    riddles: { legs: ['moon', 'treehouse'], who: '{A wise old tortoise is sitting in the middle of the path.|In the middle of the path sits a wise old tortoise.|A wise old tortoise blocks the path.} {He has a riddle for you!|He has a riddle for you, Agent!|He loves a riddle!}', gift: 'biscuit' },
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
      arrive: [{ if: 'pod=ride', say: '{Splendid work|Marvellous work|Wonderful work}, Agent {name}! {You zoomed back in a little escape pod, with a notebook full of clues.|An escape pod ride, three new friends, and a notebook full of clues.}' },
        { say: '{Splendid work|Marvellous work|Wonderful work}, Agent {name}! {Three new friends from outer space, and a notebook full of clues.|New friends from outer space, and a notebook full of clues.|A notebook full of clues, and friends from the stars.}' }],
      whistle: '{Now play the alien song, to call the mothership down to the clubhouse!|Play the alien song, and call the mothership down!|Time for the alien song! Call the mothership down to the clubhouse.}',
      whistleDone: [
        { if: 'invite=yes', say: '{Here comes the mothership!|The mothership is landing!} {And everybody is here, even the Mantis beings, on their best behaviour.|Everybody is here, and the Mantis beings came too!}' },
        { if: 'worm=befriend', say: '{Here comes the mothership!|The mothership is landing!} {And look, the Mongolian Death Worm has popped up in the garden to see it.|Even the Mongolian Death Worm has come, poking out of the flowerbed.}' },
        { if: 'twin=befriend', say: '{Here comes the mothership!|The mothership is landing!} {And the Reptilian has come too, waving its tail.|The Reptilian is here as well, grinning from ear to ear.}' },
        { say: '{Here comes the mothership!|Look, the mothership!|The mothership is landing!} {And everybody is here. Even the raccoon. Even RoboDad.|Everybody is here, even the raccoon and RoboDad.|Everybody has come, the raccoon and RoboDad too.}' }],
      think: byCrime(
        '{Now, Agent.|Right, Agent.|Well, Agent.} {Look at your clues.|Study your clues.|Read your clues.} Who took the Glow Battery?',
        '{Now, Agent.|Right, Agent.|Well, Agent.} {Look at your clues.|Study your clues.|Read your clues.} Who took the star chart?',
        '{Now, Agent.|Right, Agent.|Well, Agent.} {Look at your clues.|Study your clues.|Read your clues.} Who ate the space snacks?'),
      solved: [{ if: 'earthrise=watch', say: 'Agent {name}, {the whole galaxy is proud of you|every star in the sky is proud of you|the whole galaxy is cheering}, and of an agent who stops to watch the Earth rise.' },
        { say: 'Agent {name}, {the whole galaxy is proud of you|the whole galaxy is cheering for you|every star in the sky is proud of you}.' }],
      reward: '{For solving the case, the Society gives you a proper space helmet!|The Society gives you a proper space helmet, for solving the case!|A proper space helmet for you, from the Society!}',
      party: [
        { if: { all: ['crime:chart', 'teach=bow'] }, say: '{The star chart is back!|The chart is home again!|Hooray, the star chart!} The Reptilian bows a perfect Nordic bow, and the Little Green Men zoom off into the stars.' },
        { if: { all: ['crime:snacks', 'teach=bow'] }, say: '{Everybody shares the snacks!|Snacks for everybody!|Snack time for all!} The Reptilian bows a perfect Nordic bow, and the Little Green Men zoom off into the stars.' },
        { if: 'teach=bow', say: '{The battery is back!|The Glow Battery is home!|Hooray, the battery!} The Reptilian bows a perfect Nordic bow, and the Little Green Men zoom off into the stars.' },
        { if: 'crime:chart', say: '{The star chart is back!|The chart is home again!|Hooray, the star chart!} The Little Green Men find their way at once, wave goodbye, and zoom off into the stars.' },
        { if: 'crime:snacks', say: '{Everybody shares the snacks that are left.|Snacks for everybody!|Snack time for all!} The Little Green Men fill their tummies, wave goodbye, and zoom off into the stars.' },
        { say: '{The battery is back!|The Glow Battery is home!|Hooray, the battery!} The saucer glows, the Little Green Men wave, and off they zoom into the stars.' }],
      tease: '{What a day!|Phew, what a day!} {You are yawning, Agent.|Agent, you are yawning.} {Sweet dreams.|Off to sleep.} {Who knows where dreams might take you?|Dreams take you to the strangest places.} Chapter three is coming soon!',
    },
    end: { hat: 'astro', item: 'glowbattery' },
  };

  Book.addChapter(C2);
})();
