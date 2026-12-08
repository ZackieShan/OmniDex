/* Cryptid Quest, Chapter 1: the woods behind the clubhouse, and the case of the missing muffins.
 * Added to the book (questbook.js) by itself; the expedition (quest.js) plays it. */
'use strict';
(function () {
  const Book = (typeof window !== 'undefined' && window.QuestBook) || (typeof QuestBook !== 'undefined' ? QuestBook : null);
  if (!Book || !Book.addChapter) return;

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

  Book.addChapter(C1);
})();
