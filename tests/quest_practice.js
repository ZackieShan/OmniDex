/* A practice chapter of the new kind, for the tests (tests/quest_harness.js) and the browser checks
 * (omnidex-wall/questcheck.js); the page never loads it. Two sites open at once; a stage that waits for one
 * elsewhere; a choice whose answer changes what comes later (a thank-you, a line, a cave opened); an encounter
 * with every kind of way out; an optional stage; a finale that needs only what it names; a thing found at one
 * site and taken back at another; a figure who says her own line; a stage that ends with a ride straight home.
 * It borrows Chapter 1's friend at the meadow (Bigfoot's meeting), its RoboDad, its finale and its end. */
'use strict';
(function () {
  const Book = (typeof window !== 'undefined' && window.QuestBook) || null;
  if (!Book || !Book.CHAPTERS[1]) return;
  const C1 = Book.CHAPTERS[1];
  const practice = {
    id: 'c9', n: 9, title: 'Practice in the Meadow', icon: '🧪',
    home: 'treehouse', suspects: ['bigfoot', 'nessie', 'mothman', 'robodad'], crimes: ['muffins'],
    routes: {
      'treehouse>meadow': 'M300 548 C 230 540 150 470 128 366',
      'meadow>pond': 'M128 366 C 120 280 200 190 300 160',
      'pond>cave': 'M300 160 C 400 190 470 270 472 366',
      'cave>treehouse': 'M472 366 C 460 460 380 540 300 548',
      'treehouse>pond': 'M300 548 C 290 420 310 290 300 160',
      'meadow>cave': 'M128 366 C 250 330 350 330 472 366',
    },
    stops: {
      treehouse: { name: 'The Clubhouse', icon: '🏡', place: 'treehouse', when: 'afternoon', x: 300, y: 548 },
      meadow: { name: 'The Meadow', icon: '🌾', place: 'forest', when: 'afternoon', x: 128, y: 366, friend: 'bigfoot', token: 'footprint' },
      pond: { name: 'The Pond', icon: '🐸', place: 'lake', when: 'sunrise', x: 300, y: 160 },
      cave: { name: 'The Cave', icon: '🕳️', place: 'forest', when: 'bedtime', x: 472, y: 366 },
    },
    mapFirst: '{This is the practice map.|Here is the practice map.} Two places are open. You choose!',
    prologue: {
      first: '{Hello|Welcome}, Agent {name}. This is a practice case.',
      again: '{Practice again!|Another practice!|Once more, for practice!}',
      brief: ['Somebody ate a practice muffin.', 'Two places are open: the meadow and the pond. You choose where to go first.'],
      look: 'Look closely at the plate.',
      off: '{Off you go!|Away you go!|Good luck, Agent!}',
    },
    sites: {
      meadow: {
        visit: [{ if: 'goats=help', say: 'The goats wave their tails at you. Friends for life.' }, { say: 'The meadow is quiet now.' }],
        stages: [
          {
            arrive: '{The meadow!|Here is the meadow.|Ah, the meadow.} The grass is tall and green.',
            steps: [
              { id: 'goats', choice: { ask: 'The goats look hungry. {What shall we do?|What now, Agent?}', options: [
                { id: 'help', icon: '🥕', label: 'Feed the goats', say: 'The goats munch happily.', sets: 'kind' },
                { id: 'leave', icon: '👣', label: 'Walk on by', say: 'The goats bleat crossly as you go.' },
              ] } },
              { id: 'thanks', if: 'goats=help', say: 'A goat gives you a lucky clover to say thank you.', give: 'clover' },
              { id: 'read', mini: 'read', subject: 'letters', data: { sign: 'forest' }, before: 'Read the signposts to find the way.', after: 'Well read!' },
            ],
            meet: (C1.quests ? C1.quests.forest : C1.sites.forest.stages[0]).meet,      // (Bigfoot's meeting, however Chapter 1 is written)
          },
          {
            needs: ['pond.s1'],
            locked: 'The meadow is waiting for news from the pond.',
            arrive: [{ if: 'goats=help', say: 'The goats wave hello. They remember you.' }, { say: 'Back at the meadow. The goats look cross.' }],
            steps: [{ id: 'look', clue: 'scene' }],
            bye: 'Back to the map, Agent.',
          },
        ],
      },
      pond: {
        stages: [
          {
            arrive: 'The pond. {Something smells funny.|What is that smell?}',
            steps: [
              { id: 'skunk', encounter: {
                who: 'skunkape',
                intro: 'The Skunk Ape is sitting right across the path, grumbling.',
                says: 'My picnic! Somebody ate my whole picnic!',
                ways: [
                  { trait: 'strong', label: '{friend} moves him gently', say: '{friend} lifts the Skunk Ape out of the way, ever so gently.', then: 'shoo' },
                  { friend: 'nessie', label: 'Ask Nessie to sing', say: 'Nessie sings, and the Skunk Ape smiles.', then: 'befriend' },
                  { item: 'apple', label: 'Share your {item}', say: 'The Skunk Ape munches the apple.', then: 'befriend' },
                  { mini: 'quiz', subject: 'numbers', data: { kind: 'math' }, label: 'Count his picnic things', then: 'outsmart' },
                  { kind: true, label: 'Ask what is wrong', say: 'You ask kindly. He only wanted his lunch.', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The Skunk Ape grins.|The Skunk Ape is happy now.} He waves you past.', sets: 'skunkfriend' },
                  shoo: { say: 'The Skunk Ape grumbles off into the reeds.' },
                  outsmart: { say: 'Impressed, he tells you a secret.', clue: 'nessie' },
                },
              } },
            ],
            bye: 'On we go, Agent.',
          },
        ],
      },
      cave: {
        stages: [
          { needs: ['kind'], optional: true, locked: 'The cave is dark. Maybe a kind deed will light the way.', arrive: 'The cave! It sparkles inside.',
            steps: [{ id: 'gift', say: 'A bat gives you a gold star.', give: 'star' }] },
        ],
      },
    },
    finaleNeeds: ['meadow.s2', 'pond.s1'],
    riddles: { legs: [], who: C1.riddles.who, gift: 'biscuit' },
    robodad: Object.assign({}, C1.robodad, {
      leg: 'pond',
      lines: ['{Beep boop!|Bleep bloop!} It is I, RoboDad.', [{ if: 'goats=help', say: 'I saw you feed the goats. Very efficient. Beep.' }, { say: 'I saw you walk past the goats. Beep.' }]],
      prof: '{RoboDad,|Now then, RoboDad,} what did you see last night?',
    }),
    finale: C1.finale,
    end: C1.end,
  };
  // ---- added to what is above (and kept apart from it): what the tests of the engine's newer parts turn on ----
  const [meadow1, meadow2] = practice.sites.meadow.stages;
  // the meadow's meeting: Bigfoot's, with lines of its own, turning on the choice made and the crime, said a different way each time
  meadow1.meet = Object.assign({}, meadow1.meet, {
    peek: [{ if: 'goats=help', say: '{Something big|A big furry shape} is watching from the grass. It saw you feed the goats.' },
      { say: '{Something big|A big furry shape} is hiding in the tall grass.' }],
    tell: [{ if: 'crime:muffins', say: 'Bigfoot says he smelled {blueberries|warm muffins} in the night.' }, { say: 'Bigfoot says he saw something in the night.' }],
    token: '{Bigfoot gives you|Here is, from Bigfoot,} a plaster footprint.',
    bye: [{ if: 'kind', say: 'Bigfoot waves at the goats as you go.' }, { say: 'Back to the map, Agent.' }],
  });
  // a thing of its own, found at the pond and taken back at the meadow; then a ride home, straight to the finale (no map)
  practice.items = { brasskey: { icon: '🔑', name: 'Brass key', say: '{A|Ah, a|Ooh, a} little brass key. It opens a little door somewhere.', use: 'Opens a little door' } };
  practice.sites.pond.stages[0].steps.push({ id: 'key', give: 'brasskey', say: 'Something glints at the edge of the pond. {A little brass key!|It is a little brass key!}' });
  // a figure who says a line of her own, in her own voice, in a bubble by her (drawn in the scene)
  practice.sites.pond.stages[0].steps.push({ id: 'fairy', who: 'dewdrop', say: '{Hello, Agent!|Oh, hello there, Agent!} I saw a little light bobbing in the reeds last night.' });
  meadow2.steps.push({ id: 'door', take: 'brasskey', say: 'The brass key opens a little door in the old oak tree. {Click!|Click, it turns!} Inside is a note: go home!' });
  meadow2.travel = 'home';
  meadow2.bye = 'A big friendly goat gives you a ride, all the way home to the clubhouse. {Hold on tight!|Off we go!}';
  if (typeof window !== 'undefined') window.QuestPractice = practice;
})();
