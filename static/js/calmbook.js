/* OmniDex calmbook.js: Wellness, the stories and the calm tools. Runs in a browser and under Node (tests).
 *
 * Dr. Sasquatch, a doctor for big feelings, tells short stories of the hard moments of being small:
 * game time is over, other children will not let you play, somebody wants your favourite toy, you lose,
 * the tower keeps falling ... In each one the child says how they might feel (every feeling is allowed),
 * then the Calm Fairy, Dewdrop, offers ideas: two or three that help and one that would not. A helpful
 * idea is then PRACTISED on the glass (a breath, a squeeze, a sentence said out loud), and the story
 * ends well. Every tool practised goes into the child's calm kit.
 *
 * What is taught is what children's feelings work usually teaches: name the feeling, calm the body
 * (slow breathing, squeezing and letting go, counting), use calm words, take turns, take a break, ask a
 * grown-up you trust, and, for older children, size up the problem and catch the thoughts that trick
 * us. Nothing here is a diagnosis or a treatment. Somebody being hurt, or picked on again and again, is
 * always for a grown-up to know.
 *
 * Bands: 3 to 5 (everything spoken, two helpful ideas), 6 to 8 ("I feel" sentences, big deal or little
 * deal), 9 and up (thinking traps, box breathing, 5-4-3-2-1).
 *
 *   CalmBook.STORIES, TOOLS, FEELINGS, TRAPS, DEALS, HELPERS, PLACES, SENSES, SAYS
 *   CalmBook.band(level)                 'little' | 'middle' | 'big'
 *   CalmBook.tellOf(story, level)        what Dr. Sasquatch says to begin the story
 *   CalmBook.offered(story, level, rng)  the ideas offered: helpful ones and exactly one that is not
 *   CalmBook.facesFor(story, level, rng) the feelings to choose from
 *   CalmBook.feelLine(story, feeling)    what Dr. Sasquatch says about the feeling chosen
 *   CalmBook.pick(level, mine, rng)      the stories of a visit, those not heard yet first
 *   CalmBook.keptOf(raw, player)         a player's calm kit and stories heard, from what the screen kept
 *   CalmBook.lines()                     every line the game can say
 *   CalmBook.questPlan(data, level, rng, names, pick)   Cryptid Quest's calm challenge (QuestMinis.calm, in calm.js):
 *                                        the tool or the feelings task, the mood, and every line settled
 */
(function () {
  'use strict';

  const band = level => (level <= 5 ? 'little' : (level <= 8 ? 'middle' : 'big'));
  const perVisit = level => (level <= 5 ? 3 : 4);                    // stories in a visit
  const helpfulCount = level => (level <= 5 ? 2 : 3);                // helpful ideas offered (and one that is not)
  const faceCount = level => (level <= 5 ? 4 : (level <= 8 ? 6 : 8));
  /** A value that can differ by level: { 3: ..., 9: ... } gives the one for the highest level not above this one. */
  function forLevel(v, level) {
    if (!v || Array.isArray(v) || typeof v !== 'object') return v;
    const keys = Object.keys(v).map(Number).filter(k => k <= level).sort((a, b) => b - a);
    return keys.length ? v[keys[0]] : v[Object.keys(v).map(Number).sort((a, b) => a - b)[0]];
  }
  const fits = (thing, level) => (thing.min || 3) <= level && level <= (thing.max || 14);
  function shuffled(list, rng) {
    const a = list.slice(), R = typeof rng === 'function' ? rng : Math.random;
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ---- feelings: every one is allowed ---------------------------------------------------------------
  const FEELINGS = [
    { id: 'happy', word: 'happy', says: `Happy` }, { id: 'sad', word: 'sad', says: `Sad` }, { id: 'angry', word: 'angry', says: `Angry` },
    { id: 'worried', word: 'worried', says: `Worried` }, { id: 'scared', word: 'scared', says: `Scared` },
    { id: 'frustrated', word: 'frustrated', says: `Frustrated` }, { id: 'leftout', word: 'left out', says: `Left out` },
    { id: 'jealous', word: 'jealous', says: `Jealous` }, { id: 'disappointed', word: 'disappointed', says: `Disappointed` },
    { id: 'embarrassed', word: 'embarrassed', says: `Embarrassed` }, { id: 'bored', word: 'bored', says: `Bored` },
    { id: 'tired', word: 'tired', says: `Tired` }, { id: 'excited', word: 'excited', says: `Excited` },
    { id: 'calm', word: 'calm', says: `Calm` }, { id: 'proud', word: 'proud', says: `Proud` },
  ];
  const feelingOf = id => FEELINGS.find(f => f.id === id) || null;
  /** Faces filled in after a story's likely ones, in this order, so that the choice is never only the expected. */
  const FILL = ['happy', 'sad', 'angry', 'worried', 'scared', 'calm', 'tired', 'excited', 'frustrated', 'proud'];
  /** What Dr. Sasquatch says about a feeling a story did not expect: it is allowed all the same. */
  const ANY_FEELING = {
    happy: `Maybe you would feel OK about it. Everybody feels things in their own way.`,
    sad: `Sad is OK. It is how we feel when something hurts.`,
    angry: `Angry is OK. What we do with angry is what matters.`,
    worried: `Worried is OK. Worries can feel big, and they can shrink.`,
    scared: `Scared is OK. Being scared means your body is trying to keep you safe.`,
    frustrated: `Frustrated is OK. It is how we feel when something is hard.`,
    leftout: `Left out is a hard feeling. It is OK to feel it.`,
    jealous: `Jealous is OK. Everybody feels it sometimes.`,
    disappointed: `Disappointed is OK. It is how we feel when things don't go the way we hoped.`,
    embarrassed: `Embarrassed is OK. Everybody feels it sometimes.`,
    bored: `Bored is OK. Some things take a long time.`,
    tired: `Tired can make everything feel harder. That makes sense.`,
    excited: `Excited! Feelings can surprise us, and that's OK.`,
    calm: `Calm is a lovely way to feel. Somebody else might feel upset, and that's OK too.`,
    proud: `Proud is a great feeling. You can feel proud and something else at the same time.`,
  };
  /** How big a feeling is: three sizes for the smallest players, five after. */
  const SIZES = { little: [`A little`, `A medium`, `A big`], more: [`A tiny`, `A small`, `A medium`, `A big`, `A huge`] };

  // ---- the calm tools: each one is practised on the glass --------------------------------------------
  const TOOLS = [
    { id: 'balloon', name: `Balloon breathing`, icon: '🎈', min: 3,
      teach: [`Let's do balloon breathing. Breathe in through your nose, and fill your tummy like a balloon.`, `Then breathe out slowly, and let the balloon go down.`],
      again: `Balloon breathing! Breathe in as the balloon grows, and out as it shrinks.`,
      steps: { in: `Breathe in...`, out: `And breathe out...`, touch: `You can hold your finger on the balloon to breathe in, and lift it to breathe out.` },
      done: `Lovely breathing. Your body feels calmer now.` },
    { id: 'starfish', name: `Starfish hand`, icon: '✋', min: 3,
      teach: [`This is starfish breathing. Trace up a finger as you breathe in, and down the other side as you breathe out.`],
      again: `Starfish hand! Up a finger, breathe in. Down the other side, breathe out.`,
      steps: { in: `Up, and breathe in...`, out: `Down, and breathe out...`, follow: `Follow the glowing dot with your finger.` },
      done: `Five fingers, five calm breaths. You can trace your own hand like this, anywhere.` },
    { id: 'lemons', name: `Squeeze the lemons`, icon: '🍋', min: 3,
      teach: [`Pretend you have a lemon in your hand. Squeeze it as hard as you can!`, `Hold your finger on the lemon until the circle is full.`],
      again: `Squeeze the lemons! Hold on until the circle is full, then let go.`,
      steps: { squeeze: `Squeeze, squeeze, squeeze...`, keep: `Keep squeezing until the circle is full.`, go: `Now let go. Feel how soft and floppy your hand is.`, other: `Now the other hand. Squeeze!` },
      done: `Tight, then soft. That is how muscles let go of a big feeling.` },
    { id: 'jar', name: `The calm jar`, icon: 'jar', min: 3,
      teach: [`This is a calm jar. When we shake it, the sparkles swirl around, like big feelings.`, `Breathe slowly, and watch them settle.`],
      again: `The calm jar! Shake it, then watch the sparkles settle.`,
      steps: { shake: `Tap the jar to shake it.`, watch: `Now breathe slowly, and watch the sparkles settle.` },
      done: `The jar is calm again, and so are you.` },
    { id: 'count', name: `Count to ten`, icon: '🔟', min: 3,
      teach: [`Counting slowly gives a big feeling time to get smaller. Let's count to ten together.`],
      again: `Let's count to ten, nice and slowly.`,
      steps: { tap: `Tap each number as it lights up.`, candle: `Now blow out the candle! Tap the flame.` },
      done: `Ten slow numbers. Feel how much calmer you are.` },
    { id: 'name', name: `Name the feeling`, icon: '🌡️', min: 3,
      teach: [`When we name a feeling, it gets smaller. Which face shows how you feel?`],
      again: `Let's name a feeling. Which face is most like you?`,
      steps: { pick: `Tap the face that shows how you feel.`, size: `How big is the feeling?` },
      done: `Thank you for telling me. Naming a feeling is a superpower.` },
    { id: 'words', name: `Use your words`, icon: '💬', min: 3,
      teach: [`Calm words help other people understand how we feel. Let's practise.`],
      again: `Let's practise some calm, strong words.`,
      steps: { build: `Tap the words in order to build what you will say.`, say: `Now you say it, out loud!` },
      done: `Great talking! Calm words are strong words.` },
    { id: 'break', name: `Take a break`, icon: '🛋️', min: 3,
      teach: [`Sometimes a big feeling needs a break. We go somewhere quiet, breathe, and come back when we are ready.`],
      again: `Let's take a little break in the calm corner.`,
      steps: { rest: `Rest here and breathe slowly until the sand runs out.`, ready: `Come back when you're ready.` },
      done: `Welcome back! Taking a break is a smart choice.` },
    { id: 'help', name: `Ask for help`, icon: '🙋', min: 3,
      teach: [`Everybody needs help sometimes. The grown-ups you trust want to help you.`],
      again: `Who could you ask for help?`,
      steps: { who: `Who would you ask? Tap one.`, say: `Now say it out loud!` },
      done: `Asking for help is brave and smart.` },
    { id: 'hug', name: `Hug a cuddly toy`, icon: '🤗', min: 3,
      teach: [`A hug helps our bodies feel safe. Let's give this cuddly bear a big, long hug.`],
      again: `Time for a big, cozy hug!`,
      steps: { hold: `Hold your finger on the bear to hug it.`, more: `Keep hugging...` },
      done: `Give your own cuddly toy a squeeze, or wrap your arms around yourself. That is a hug too!` },
    { id: 'place', name: `My happy place`, icon: '🏝️', min: 3,
      teach: [`A happy place is somewhere calm you can visit in your mind. Pick one.`],
      again: `Let's visit a happy place. Which one?`,
      steps: { pick: `Tap the place you would like to visit.` },
      done: `You can visit your happy place any time, just by closing your eyes.` },
    { id: 'size', name: `Big deal or little deal`, icon: '⚖️', min: 6,
      teach: [`Some problems are little deals, and some are big deals. A little deal needs only a little reaction.`],
      again: `Let's sort some problems: little deal, or big deal?`,
      steps: { sort: `Is it a little deal, or a big deal? Tap one.`, wrong: `Hmm. Does this need a grown-up's help right now? Think again.` },
      done: `A little deal gets a little reaction. A big deal needs a grown-up, right away.` },
    { id: 'box', name: `Box breathing`, icon: '🔲', min: 9,
      teach: [`Box breathing has four sides: breathe in for four, hold for four, breathe out for four, and hold for four.`],
      again: `Let's draw a box with our breath.`,
      steps: { in: `Breathe in, two, three, four.`, hold: `Hold, two, three, four.`, out: `Breathe out, two, three, four.`, rest: `Hold again, two, three, four.` },
      done: `Three calm boxes. Your heart is slowing down.` },
    { id: 'senses', name: `5-4-3-2-1`, icon: '👀', min: 9,
      teach: [`This one brings your mind back to right here, right now. We use all five senses.`],
      again: `Let's play 5-4-3-2-1.`,
      steps: { see: `Name five things you can see. Tap an eye for each one.`, hear: `Now four things you can hear.`, touch: `Three things you can feel or touch.`, smell: `Two things you can smell.`, taste: `And one thing you can taste.` },
      done: `You're right here, right now. Well done.` },
    { id: 'traps', name: `Thinking traps`, icon: '💭', min: 9,
      teach: [`Sometimes our thoughts play tricks on us. We call them thinking traps. Let's find a kinder, truer thought.`],
      again: `Let's catch a thinking trap!`,
      steps: { pick: `Which thought is kinder and truer?`, wrong: `That one is still a trap. Try another.` },
      done: `Trap caught! Kinder thoughts help us feel better.` },
  ];
  const toolOf = id => TOOLS.find(t => t.id === id) || null;
  const toolsFor = level => TOOLS.filter(t => fits(t, level));

  // ---- what the practices need ------------------------------------------------------------------------
  /** Thoughts that trick us, each with a kinder, truer one and two that are still traps. */
  const TRAPS = [
    { id: 'nobody', trap: `Nobody ever plays with me.`, better: `Those two said no this time. I have played with lots of friends before.`,
      worse: [`I will never have a friend.`, `Everybody else has more fun than me.`] },
    { id: 'always', trap: `I always lose.`, better: `I lost this time. I've won before, and I can keep practising.`,
      worse: [`I'm the worst at every game.`, `I should never play again.`] },
    { id: 'unkind', trap: `If the raccoon says so, my dragon must be bad.`, better: `One person's words don't make it true. I love my dragon.`,
      worse: [`I can't draw anything.`, `Everybody will laugh at my pictures.`] },
    { id: 'more', trap: `Everyone has more than me.`, better: `Nessie has a new bike. I have things I love too.`,
      worse: [`I never get anything.`, `Nothing is ever fair.`] },
    { id: 'ruined', trap: `The whole day is ruined.`, better: `The picnic is off, but the rest of the day can still be fun.`,
      worse: [`Nothing good ever happens.`, `Every day is spoiled.`] },
    { id: 'bad', trap: `I'm bad at math.`, better: `I got this one wrong. Mistakes help me learn.`,
      worse: [`I'll never get it.`, `Everyone is cleverer than me.`] },
  ];
  const trapOf = id => TRAPS.find(t => t.id === id) || null;
  /** Problems to size up: a little deal (I can handle it, maybe with a breath) or a big deal (a grown-up, right away). */
  const DEALS = [
    { id: 'crayon', text: `Your crayon breaks`, size: 'little' }, { id: 'cup', text: `You get the plain cup`, size: 'little' },
    { id: 'lose', text: `You lose a game`, size: 'little' }, { id: 'turn', text: `It's not your turn yet`, size: 'little' },
    { id: 'sock', text: `Your sock feels lumpy`, size: 'little' }, { id: 'castle', text: `Your sandcastle gets squished`, size: 'little' },
    { id: 'rain', text: `Rain stops the picnic`, size: 'little' }, { id: 'gametime', text: `Game time ends before you finish`, size: 'little' },
    { id: 'cookie', text: `No cookie before dinner`, size: 'little' }, { id: 'spill', text: `You spill a little juice`, size: 'little' },
    { id: 'hurt', text: `Somebody falls and is badly hurt`, size: 'big' }, { id: 'smoke', text: `You smell smoke`, size: 'big' },
    { id: 'lost', text: `You are lost and can't find your grown-up`, size: 'big' }, { id: 'again', text: `Somebody keeps hurting you`, size: 'big' },
    { id: 'stuck', text: `A friend is stuck high up in a tree`, size: 'big' },
    { id: 'stranger', text: `Somebody you don't know asks you to go with them`, size: 'big', min: 9 },
  ];
  /** Grown-ups to ask for help. */
  const HELPERS = [
    { id: 'home', word: `A grown-up at home`, icon: '🏠' }, { id: 'teacher', word: `Your teacher`, icon: '🏫' },
    { id: 'grand', word: `A grandparent`, icon: '👵' }, { id: 'helper', word: `A helper you know`, icon: '🦺' },
  ];
  /** Happy places to visit in the mind: what there is to see, hear and feel there. */
  const PLACES = [
    { id: 'beach', word: `A sunny beach`, see: `Gentle waves roll in. The sand is warm and golden.`, hear: `Listen. Swish, swash. The waves come and go.`, feel: `The sun is warm on your face.` },
    { id: 'forest', word: `A quiet forest`, see: `Tall green trees, and soft moss on the ground.`, hear: `Leaves rustle. A songbird sings, far away.`, feel: `The air is cool and fresh.` },
    { id: 'stars', word: `Under the stars`, see: `Thousands of stars twinkle above you.`, hear: `Everything is quiet. Just crickets, softly singing.`, feel: `You are snuggled in a warm sleeping bag.` },
    { id: 'fort', word: `A blanket fort`, see: `Little lights glow on the blanket walls.`, hear: `Just your own slow breathing.`, feel: `Soft pillows all around you. Cozy and safe.` },
  ];
  /** The five senses, and how many things of each to notice. */
  const SENSES = [['see', '👀', 5], ['hear', '👂', 4], ['touch', '✋', 3], ['smell', '👃', 2], ['taste', '👅', 1]];
  const NUMBERS = [`One`, `Two`, `Three`, `Four`, `Five`, `Six`, `Seven`, `Eight`, `Nine`, `Ten`];

  // ---- the stories ------------------------------------------------------------------------------------
  // scene: a place (drawn in calm.js), who is there [id, x across, height] and things [kind, x across, how].
  // A choice: says (on its card), ok (it helps), tool (practised after it; its picture is the tool's), icon (the
  // picture of an idea that would not help: what it is, never a mark that gives it away), reply (Dewdrop's answer),
  // then (how the story goes on), and for a tool that needs them: words (to say out loud), want (the end of
  // an "I feel" sentence), trap (a thinking trap), min (from this level). `first`: always offered.
  const STORIES = [
    { id: 'gametime', title: `Game time is over`,
      scene: { place: 'room', cast: [['robodad', 0.74, 0.5]], props: [['tablet', 0.34]] },
      tell: { 3: [`You are playing a game, and you are nearly at the end of the level.`, `RoboDad beeps. "Game time is over. Time to put it away."`],
        9: [`You are one jump away from beating the hardest level of your game.`, `RoboDad beeps. "Game time is over. Please put it away now."`] },
      when: `game time ends before I finish`, deal: 'gametime',
      likely: ['angry', 'frustrated', 'sad'],
      feel: { angry: `Angry makes sense. You were so close to the end!`, frustrated: `Frustrated is how it feels when something stops us. That makes sense.`, sad: `Sad makes sense. Stopping something fun is hard.` },
      choices: [
        { id: 'breathe', ok: true, says: `Take slow balloon breaths`, tool: 'balloon', reply: `Good idea. Slow breaths tell your body it is safe, and the cross feeling shrinks.`, then: `Your body feels calmer. You put the game away and give RoboDad a high five.` },
        { id: 'tomorrow', ok: true, says: `Ask: "Can I finish my level tomorrow?"`, tool: 'words', words: `Can I finish my level tomorrow, please?`, want: `to finish my level tomorrow`, reply: `Asking in a calm voice is a great idea. Let's practise saying it.`, then: `RoboDad beeps happily. "Yes! Your game will wait for you."` },
        { id: 'count', ok: true, says: `Count to ten, then put it away`, tool: 'count', reply: `Counting slowly gives the big feeling time to settle.`, then: `Ten! You put the game away, and RoboDad gives a proud beep.` },
        { id: 'size', ok: true, min: 6, says: `Ask yourself: big deal or little deal?`, tool: 'size', reply: `Good thinking. Sizing up a problem helps us choose how big to react.`, then: `"It's a little deal," you decide. The game will still be there tomorrow.` },
        { id: 'scream', ok: false, icon: '🗯️', says: `Scream and keep playing`, reply: `Screaming makes the feeling bigger, and game time is still over. What else could you try?` },
      ],
      end: `Later, you build a pillow fort with RoboDad. That's fun too!` },

    { id: 'leftout', title: `Can I play?`,
      scene: { place: 'meadow', cast: [['nessie', 0.3, 0.42], ['mothman', 0.72, 0.62]] },
      tell: { 3: [`Nessie and Mothman are playing tag in the meadow.`, `You ask, "Can I play?" Mothman says, "Not now. We are in the middle of a game."`],
        9: [`Nessie and Mothman are playing tag, and you run over to join in.`, `Mothman says, "Not this time, we already picked teams." They run off without you.`] },
      when: `my friends say I can't play`,
      likely: ['leftout', 'sad', 'angry'],
      feel: { leftout: `Left out is a hard feeling. Everybody feels it sometimes.`, sad: `Sad makes sense. It hurts when we want to play and somebody says no.`, angry: `Angry makes sense. You really wanted to play.` },
      choices: [
        { id: 'later', ok: true, says: `Ask: "Can I play in the next game?"`, tool: 'words', words: `Can I play in the next game?`, want: `to play in the next game`, reply: `Asking again in a friendly voice is brave. Let's practise.`, then: `Mothman smiles. "Sure! In the next game, you can be it!"` },
        { id: 'someone', ok: true, says: `Find somebody else to play with`, tool: 'words', words: `Hi! Do you want to play with me?`, want: `somebody to play with`, reply: `There are lots of friends in the meadow. Let's practise asking.`, then: `The jackalope hops over. "Yes! Let's play hopscotch!"` },
        { id: 'breathe', ok: true, says: `Take slow balloon breaths first`, tool: 'balloon', reply: `Slow breaths help a hurt feeling get smaller. Let's breathe together.`, then: `With a calmer body, you ask again. "OK!" says Nessie. "Come and play!"` },
        { id: 'newgame', ok: true, min: 6, says: `Suggest a game everybody can play`, tool: 'words', words: `Let's all play hide and seek together!`, want: `a game we can all play`, reply: `A game for everybody is a kind idea. Let's practise saying it.`, then: `"Hide and seek? Yes!" says Nessie. Everybody plays, and it's the best game yet.` },
        { id: 'trap', ok: true, min: 9, says: `Catch the thinking trap: "Nobody ever plays with me"`, tool: 'traps', trap: 'nobody', reply: `Thoughts like that can trick us. Let's find a kinder, truer one.`, then: `You remember all the times you played together. You ask again, and they say yes.` },
        { id: 'shout', ok: false, icon: '🗯️', says: `Shout "You're mean!" and stomp off`, reply: `Shouting might hurt their feelings, and the game would stay closed. What else could you try?` },
      ],
      end: `Later, you see the raccoon sitting on his own, so you ask him to play too.` },

    { id: 'share', title: `My special spaceship`,
      scene: { place: 'room', cast: [['littlemen', 0.74, 0.54]], props: [['spaceship', 0.32]] },
      tell: { 3: [`You are playing with your favorite toy, a shiny silver spaceship.`, `The Little Green Men want a turn. "Can we play with it, please?"`],
        9: [`Your shiny silver spaceship is the best toy you own, and you are in the middle of a mission.`, `The Little Green Men ask for a turn. You really don't want to share it.`] },
      when: `somebody wants my favorite toy`,
      likely: ['worried', 'angry', 'sad'],
      feel: { worried: `Worried makes sense. Our special things matter to us.`, angry: `Angry can come when somebody wants our favorite thing. That's OK.`, sad: `Sad makes sense. You were having so much fun.` },
      choices: [
        { id: 'timer', ok: true, says: `Take turns, and count each turn`, tool: 'count', reply: `Taking turns is fair, and counting helps everybody wait. Let's count a turn together.`, then: `When the count is done, it's their turn. Soon the spaceship comes back to you.` },
        { id: 'trade', ok: true, says: `Offer something else to play with`, tool: 'words', words: `You can play with my robot while I finish my turn.`, want: `to finish my turn first`, reply: `Offering something else is kind and fair. Let's practise saying it.`, then: `"A robot! Cool!" they say. Now everybody has something to play with.` },
        { id: 'special', ok: true, says: `Keep your most special toy safe, and share the others`, tool: 'words', words: `This one is extra special to me. Let's play with these together!`, want: `to keep my special toy safe`, reply: `It's OK to have one special thing. Sharing the others is kind.`, then: `"OK!" they say. You build a big launch pad together with the other toys.` },
        { id: 'squeeze', ok: true, min: 6, says: `Squeeze the lemons, then decide`, tool: 'lemons', reply: `Letting the tight feeling out of your body helps you think. Let's squeeze.`, then: `Your hands feel soft again. You decide they can have a turn while you watch.` },
        { id: 'grab', ok: false, icon: '🗯️', says: `Hug it tight and shout "MINE!"`, reply: `Shouting "mine" might make your friends sad, and then nobody has fun. What else could you try?` },
      ],
      end: `Sharing can be hard. You found a way that worked for everybody.` },

    { id: 'cup', title: `Not the cup I wanted`,
      scene: { place: 'table', cast: [['nessie', 0.25, 0.46], ['bigfoot', 0.76, 0.62]], props: [['cups', 0.5]] },
      tell: { 3: [`It's snack time. You wanted the cup with the stars on it.`, `But Nessie already has the star cup. Bigfoot gives you a plain one.`] },
      when: `I don't get the cup I wanted`, deal: 'cup',
      likely: ['disappointed', 'angry', 'sad'],
      feel: { disappointed: `Disappointed is the feeling when we don't get what we hoped for. That makes sense.`, angry: `Angry makes sense. You really wanted that cup.`, sad: `It's OK to feel sad about it.` },
      choices: [
        { id: 'breathe', ok: true, says: `Take slow balloon breaths`, tool: 'balloon', reply: `Slow breaths help the cross feeling shrink. Let's breathe.`, then: `You feel calmer, and you notice the plain cup is a lovely color too.` },
        { id: 'next', ok: true, says: `Ask: "Can I have the star cup next time?"`, tool: 'words', words: `Can I have the star cup next time, please?`, want: `the star cup next time`, reply: `Asking for next time is a great idea. Let's practise.`, then: `Bigfoot nods. "Of course! Tomorrow the star cup is yours."` },
        { id: 'count', ok: true, says: `Count to ten slowly`, tool: 'count', reply: `Counting slowly gives a big feeling time to settle.`, then: `By ten, the cup doesn't seem so important. You drink your juice and smile.` },
        { id: 'size', ok: true, min: 6, says: `Ask yourself: big deal or little deal?`, tool: 'size', reply: `Good thinking. Let's work out how big this problem really is.`, then: `"A little deal," you decide. Juice tastes just as good in a plain cup.` },
        { id: 'spill', ok: false, icon: '🥤', says: `Tip your juice onto the floor`, reply: `That makes a sticky mess, and you would still have the plain cup. What else could you try?` },
      ],
      end: `You and Nessie clink your cups together. Snack time is fun again!` },

    { id: 'lose', title: `I lost the game`,
      scene: { place: 'table', cast: [['greys', 0.74, 0.5]], props: [['board', 0.38]] },
      tell: { 3: [`You are playing a board game with the Greys.`, `The Greys get to the finish first. They win, and you lose.`],
        9: [`You and the Greys have been racing to the finish for ages.`, `On the very last roll, the Greys win. You were so close!`] },
      when: `I lose a game`, deal: 'lose',
      likely: ['sad', 'angry', 'disappointed'],
      feel: { sad: `Sad makes sense. You wanted to win.`, angry: `Angry makes sense. Losing is hard.`, disappointed: `Disappointed makes sense. You were hoping to win.` },
      choices: [
        { id: 'goodgame', ok: true, says: `Say "Good game!"`, tool: 'words', words: `Good game! Can we play again?`, want: `to play again`, reply: `Saying "good game" is what great players do. Let's practise.`, then: `The Greys smile their big-eyed smile. "Yes! Let's play again!"` },
        { id: 'squeeze', ok: true, says: `Squeeze the lemons to let the cross feeling out`, tool: 'lemons', reply: `Squeezing and letting go helps the cross feeling leave your body.`, then: `Your body feels soft again. You set up the game for another round.` },
        { id: 'breathe', ok: true, says: `Take slow balloon breaths`, tool: 'balloon', reply: `Slow breaths help you feel steady again. Let's breathe.`, then: `You feel calmer, and you shake hands with the Greys.` },
        { id: 'trap', ok: true, min: 9, says: `Catch the thinking trap: "I always lose"`, tool: 'traps', trap: 'always', reply: `"Always" is a tricky word. Let's find a truer thought.`, then: `You remember winning last week. Winning and losing take turns.` },
        { id: 'throw', ok: false, icon: '🎲', says: `Throw the game pieces across the room`, reply: `Throwing could hurt somebody, or lose the pieces. What else could you try?` },
      ],
      end: `In the next game, you win! Everybody wins sometimes, and loses sometimes.` },

    { id: 'tower', title: `The tower keeps falling`,
      scene: { place: 'room', cast: [['bigfoot', 0.8, 0.6]], props: [['blocks', 0.36, 'fallen']] },
      tell: { 3: [`You are building the tallest tower ever.`, `Crash! It falls down again. That's the third time!`] },
      when: `my tower keeps falling down`,
      likely: ['frustrated', 'angry', 'sad'],
      feel: { frustrated: `Frustrated is the feeling when something is hard. That makes sense.`, angry: `Angry makes sense. You worked so hard on it.`, sad: `Sad makes sense. You wanted it to stand up.` },
      choices: [
        { id: 'pause', ok: true, says: `Take a break, then try again`, tool: 'break', reply: `A break gives your brain a rest. Fresh eyes see new ideas.`, then: `After your break, you try a wider bottom. The tower stands tall!` },
        { id: 'help', ok: true, says: `Ask for help`, tool: 'help', reply: `Asking for help is smart. Everybody needs help sometimes.`, then: `Bigfoot shows you a trick: big blocks at the bottom. Now it stands tall!` },
        { id: 'yet', ok: true, says: `Say: "I can't do it yet"`, tool: 'words', words: `I can't do it yet, but I'm learning.`, want: `to keep trying`, reply: `"Yet" is a magic word. It means you are still learning.`, then: `You try again, slowly and carefully. This time it works!` },
        { id: 'squeeze', ok: true, min: 6, says: `Squeeze the lemons first`, tool: 'lemons', reply: `Squeezing lets the frustrated feeling out of your hands.`, then: `With soft, steady hands, you build again. It stays up!` },
        { id: 'kick', ok: false, icon: '🦶', says: `Kick the blocks and say "I quit forever!"`, reply: `Kicking might hurt your foot, and you would miss the fun of building. What else could you try?` },
      ],
      end: `Mistakes help us learn. Your tower is the tallest one yet!` },

    { id: 'knocked', title: `Oops, my sandcastle!`,
      scene: { place: 'beach', cast: [['bigfoot', 0.74, 0.6]], props: [['castle', 0.33, 'squashed']] },
      tell: { 3: [`You spent all morning building a sandcastle.`, `Bigfoot doesn't see it. Squish! His big foot flattens a tower by accident.`] },
      when: `my sandcastle gets squished`, deal: 'castle',
      likely: ['angry', 'sad', 'frustrated'],
      feel: { angry: `Angry makes sense. You worked hard on that castle.`, sad: `Sad makes sense. It was special to you.`, frustrated: `Frustrated makes sense. Now it needs fixing.` },
      choices: [
        { id: 'tell', ok: true, says: `Tell Bigfoot how you feel`, tool: 'words', words: `I feel sad. My castle got squished.`, want: `help to fix it`, reply: `Telling somebody how you feel helps them understand. Let's practise.`, then: `Bigfoot says, "Oh no! I'm so sorry. Can I help you fix it?"` },
        { id: 'count', ok: true, says: `Count to ten before you talk`, tool: 'count', reply: `Counting first helps you say things calmly.`, then: `By ten, you remember it was an accident. Bigfoot didn't mean to do it.` },
        { id: 'breathe', ok: true, says: `Take slow balloon breaths`, tool: 'balloon', reply: `Slow breaths help the angry feeling get smaller.`, then: `You feel calmer. Bigfoot says sorry, and offers to help.` },
        { id: 'size', ok: true, min: 6, says: `Ask yourself: big deal or little deal?`, tool: 'size', reply: `Good thinking. Let's work out how big this problem is.`, then: `"Little deal," you decide. Sand can always be built again.` },
        { id: 'kicksand', ok: false, icon: '🏖️', says: `Kick sand at Bigfoot`, reply: `Sand could hurt his eyes, and your castle would still be squished. What else could you try?` },
      ],
      end: `You build it again together, and it's even bigger than before.` },

    { id: 'waiting', title: `Waiting for a turn`,
      scene: { place: 'park', cast: [], props: [['swing', 0.4, 'raccoon']] },
      tell: { 3: [`Everybody wants a turn on the swing, and you are next.`, `The raccoon is swinging and swinging and swinging. Waiting is hard!`] },
      when: `I have to wait a long time`, deal: 'turn',
      likely: ['frustrated', 'bored', 'angry'],
      feel: { frustrated: `Frustrated makes sense. Waiting is hard work!`, bored: `Bored makes sense. Waiting can feel very long.`, angry: `Angry makes sense. You want your turn.` },
      choices: [
        { id: 'count', ok: true, says: `Count to ten slowly`, tool: 'count', reply: `Counting helps waiting feel shorter.`, then: `Ten! The raccoon hops off. "Your turn!" he says.` },
        { id: 'ask', ok: true, says: `Ask: "Can I have the next turn, please?"`, tool: 'words', words: `Can I have the next turn, please?`, want: `a turn on the swing`, reply: `Asking politely helps everybody know you are waiting.`, then: `The raccoon nods. "Ten more swings, then it's yours!"` },
        { id: 'starfish', ok: true, says: `Trace your starfish hand while you wait`, tool: 'starfish', reply: `Starfish breathing keeps your hands and mind busy while you wait.`, then: `By the time you finish, the swing is free. Your turn!` },
        { id: 'senses', ok: true, min: 9, says: `Play 5-4-3-2-1 while you wait`, tool: 'senses', reply: `Noticing the world around you makes waiting easier.`, then: `You notice so many things that the wait flies by. Your turn!` },
        { id: 'push', ok: false, icon: '🤚', says: `Push the raccoon off the swing`, reply: `Pushing could hurt him badly. What else could you try?` },
      ],
      end: `You swing so high, you can almost touch the clouds!` },

    { id: 'newplace', title: `The first day at camp`,
      scene: { place: 'camp', cast: [['yeti', 0.22, 0.56], ['jackalope', 0.8, 0.3]], props: [['tent', 0.54]] },
      tell: { 3: [`Today is your first day at Cryptid Camp.`, `You don't know anybody yet, and your tummy feels wobbly.`] },
      when: `I go somewhere new`,
      likely: ['worried', 'scared', 'excited'],
      feel: { worried: `Worried makes sense. New places can feel big.`, scared: `Scared makes sense. Your body is being careful in a new place.`, excited: `Excited makes sense too! We can feel worried and excited at the same time.` },
      choices: [
        { id: 'breathe', ok: true, says: `Take slow balloon breaths`, tool: 'balloon', reply: `Slow breaths calm a wobbly tummy. Let's breathe together.`, then: `Your tummy settles. The Yeti waves at you, and you wave back.` },
        { id: 'hug', ok: true, says: `Hug your cuddly toy from home`, tool: 'hug', reply: `A cuddly friend from home can make a new place feel cozy.`, then: `With your cuddly toy close, you feel brave enough to look around.` },
        { id: 'hello', ok: true, says: `Say hello to one new friend`, tool: 'words', words: `Hi! Do you want to play?`, want: `to make a new friend`, reply: `One brave step at a time. Let's practise saying hello.`, then: `The jackalope bounces over. "Hi! Do you want to see the camp pond?"` },
        { id: 'stay', ok: true, min: 6, says: `Ask a grown-up to stay for a little while`, tool: 'help', reply: `It's OK to ask for help in a new place.`, then: `A camp helper stays with you until you feel settled.` },
        { id: 'hide', ok: false, icon: '🙈', says: `Hide under a table all day`, reply: `Hiding all day would mean missing all the fun. What else could you try?` },
      ],
      end: `By lunchtime, you have a new friend. New places get easier, one brave step at a time.` },

    { id: 'unkind', title: `An unkind word`,
      scene: { place: 'park', cast: [['raccoon', 0.72, 0.26]], props: [['drawing', 0.33]] },
      tell: { 3: [`You drew a picture of a dragon, and you love it.`, `The raccoon looks at it and says something unkind about it.`] },
      when: `somebody says something unkind`,
      likely: ['sad', 'angry', 'embarrassed'],
      feel: { sad: `Sad makes sense. Unkind words can hurt.`, angry: `Angry makes sense. That wasn't kind.`, embarrassed: `Embarrassed makes sense. Your drawing is special to you.` },
      choices: [
        { id: 'stop', ok: true, says: `Say: "Stop. I don't like that."`, tool: 'words', words: `Stop. I don't like that.`, want: `kind words`, reply: `A strong, calm voice is the best way to say it. Let's practise.`, then: `The raccoon blinks. "Sorry," he mumbles. "It's actually a great dragon."` },
        { id: 'walk', ok: true, says: `Walk away and find a friend`, tool: 'break', reply: `Walking away from unkind words is strong, not weak.`, then: `You find Nessie, who says, "Wow! What a great dragon!"` },
        { id: 'tell', ok: true, says: `Tell a grown-up if it keeps happening`, tool: 'help', reply: `Grown-ups want to know. Telling is how we get help.`, then: `A grown-up talks with the raccoon, and he learns to use kind words.` },
        { id: 'trap', ok: true, min: 9, says: `Remember: one unkind word doesn't make it true`, tool: 'traps', trap: 'unkind', reply: `What somebody says isn't always true. Let's find a truer thought.`, then: `You look at your dragon again. You still love it, and that's what counts.` },
        { id: 'back', ok: false, icon: '🗯️', says: `Say something unkind back`, reply: `Being unkind back would make two hurt friends instead of one. What else could you try?` },
      ],
      end: `Your dragon goes up on the wall. You still love it, and that's what matters.` },

    { id: 'jealous', title: `Nessie's new bike`,
      scene: { place: 'park', cast: [['nessie', 0.7, 0.42]], props: [['bike', 0.3]] },
      tell: { 3: [`Nessie got a shiny new bike with a bell on it.`, `You wish you had one too. A prickly feeling bubbles up inside you.`] },
      when: `a friend gets something I want`,
      likely: ['jealous', 'sad', 'happy'],
      feel: { jealous: `That prickly feeling is called jealous. Everybody feels it sometimes.`, sad: `Sad makes sense. Wanting something we don't have is hard.`, happy: `You can be happy for a friend and wish for one too. Both are OK.` },
      choices: [
        { id: 'name', ok: true, says: `Name the feeling`, tool: 'name', reply: `Naming a feeling helps it get smaller. Let's name it.`, then: `"I feel jealous," you say. Saying it out loud makes it smaller.` },
        { id: 'cool', ok: true, says: `Say: "Cool bike! Can I try the bell?"`, tool: 'words', words: `Cool bike! Can I try the bell?`, want: `to have a turn`, reply: `Being happy for a friend is kind, and asking for a turn is fair.`, then: `Nessie grins. "Sure! Ring it!" Ding ding!` },
        { id: 'breathe', ok: true, says: `Take slow balloon breaths`, tool: 'balloon', reply: `Slow breaths help the prickly feeling settle down.`, then: `The prickly feeling fades. You tell Nessie her bike is amazing.` },
        { id: 'trap', ok: true, min: 9, says: `Catch the thinking trap: "Everyone has more than me"`, tool: 'traps', trap: 'more', reply: `That thought can trick us. Let's find a truer one.`, then: `You remember your scooter and your favorite books. You have lots too.` },
        { id: 'nogood', ok: false, icon: '🗯️', says: `Tell Nessie her bike is no good`, reply: `That might hurt Nessie's feelings, and the prickly feeling would stay. What else could you try?` },
      ],
      end: `Nessie lets you ride with her to the pond. Ding ding!` },

    { id: 'rain', title: `Rain on picnic day`,
      scene: { place: 'rain', cast: [['bigfoot', 0.74, 0.6]], props: [['picnic', 0.34]] },
      tell: { 3: [`Today is picnic day! You packed sandwiches and juice.`, `But then the rain comes. Pitter patter. The picnic is off.`] },
      when: `my plans get spoiled`, deal: 'rain',
      likely: ['disappointed', 'sad', 'angry'],
      feel: { disappointed: `Disappointed makes sense. You were looking forward to it.`, sad: `Sad makes sense. You were so excited.`, angry: `Angry makes sense. Rain spoiled your plan.` },
      choices: [
        { id: 'inside', ok: true, says: `Ask: "Can we have a picnic inside?"`, tool: 'words', words: `Can we have a picnic inside instead?`, want: `a new plan`, reply: `Making a new plan is clever. Let's practise asking.`, then: `Bigfoot claps his big hands. "An indoor picnic! What a great idea!"` },
        { id: 'name', ok: true, says: `Name the feeling`, tool: 'name', reply: `Naming a feeling helps it get smaller.`, then: `"I feel disappointed," you say. Bigfoot gives you a big, furry hug.` },
        { id: 'place', ok: true, says: `Visit your happy place`, tool: 'place', reply: `You can visit a sunny place in your mind, even on a rainy day.`, then: `You open your eyes, feeling sunny inside. The rain sounds cozy now.` },
        { id: 'trap', ok: true, min: 9, says: `Catch the thinking trap: "The whole day is ruined"`, tool: 'traps', trap: 'ruined', reply: `One spoiled plan doesn't spoil a whole day. Let's find a truer thought.`, then: `The picnic is off, but the day isn't ruined. You plan a game afternoon.` },
        { id: 'stomp', ok: false, icon: '🦶', says: `Stomp and shout at the rain all day`, reply: `The rain can't hear you, and shouting would spoil the whole day. What else could you try?` },
      ],
      end: `You spread a blanket on the floor and have a picnic inside. It's cozy and fun!` },

    { id: 'no', title: `RoboDad says no`,
      scene: { place: 'table', cast: [['robodad', 0.72, 0.52]], props: [['cookies', 0.34]] },
      tell: { 3: [`You ask RoboDad for a cookie before dinner.`, `RoboDad beeps. "Not now. Dinner is almost ready."`] },
      when: `a grown-up says no`, deal: 'cookie',
      likely: ['angry', 'disappointed', 'frustrated'],
      feel: { angry: `Angry makes sense. You really wanted a cookie.`, disappointed: `Disappointed makes sense. You were hoping for a yes.`, frustrated: `Frustrated makes sense. Hearing no is hard.` },
      choices: [
        { id: 'after', ok: true, says: `Say "OK" and ask: "Can I have one after dinner?"`, tool: 'words', words: `OK. Can I have one after dinner, please?`, want: `a cookie after dinner`, reply: `Accepting a no, and asking about later, is very grown-up.`, then: `RoboDad beeps. "Yes! One cookie after dinner. Good plan!"` },
        { id: 'jar', ok: true, says: `Watch the calm jar settle`, tool: 'jar', reply: `As the sparkles settle, a big feeling settles too.`, then: `By the time the jar is calm, so are you. You help RoboDad set the table.` },
        { id: 'squeeze', ok: true, says: `Squeeze the lemons`, tool: 'lemons', reply: `Squeezing and letting go helps the cross feeling leave your body.`, then: `Your hands feel soft. Dinner smells yummy anyway.` },
        { id: 'size', ok: true, min: 6, says: `Ask yourself: big deal or little deal?`, tool: 'size', reply: `Good thinking. Let's size up this problem.`, then: `"A little deal," you decide. The cookies will still be there later.` },
        { id: 'kickfloor', ok: false, icon: '🦶', says: `Scream and kick the floor`, reply: `Screaming and kicking make the feeling bigger, and the answer is still no. What else could you try?` },
      ],
      end: `After dinner, you and RoboDad share a cookie. Waiting made it extra tasty!` },

    { id: 'sleep', title: `Can't fall asleep`,
      scene: { place: 'night', cast: [], props: [['bear', 0.66]] },
      tell: { 3: [`It's bedtime, but your eyes keep popping open.`, `Your thoughts are spinning round and round like a top.`] },
      when: `I can't fall asleep`,
      likely: ['worried', 'tired', 'excited'],
      feel: { worried: `Worried thoughts can keep us awake. That's OK. We can help them rest.`, tired: `Tired but awake is a funny feeling. Your body is ready to rest.`, excited: `Excited thoughts can keep us awake too. Let's help them settle.` },
      choices: [
        { id: 'squeeze', ok: true, says: `Squeeze the lemons, then let your body go floppy`, tool: 'lemons', reply: `Squeezing and letting go helps your whole body relax.`, then: `Your arms feel heavy and soft, like warm noodles.` },
        { id: 'breathe', ok: true, says: `Take slow balloon breaths`, tool: 'balloon', reply: `Slow breaths are a lullaby for your body.`, then: `Each breath makes you a little sleepier.` },
        { id: 'place', ok: true, says: `Visit your happy place`, tool: 'place', reply: `Let's imagine a calm, cozy place.`, then: `You float in your happy place, and your eyes get heavy.` },
        { id: 'cuddle', ok: true, says: `Cuddle your cuddly toy`, tool: 'hug', reply: `Cuddles tell your body it is safe and cozy.`, then: `Your cuddly bear is warm and soft. You snuggle down.` },
        { id: 'box', ok: true, min: 9, says: `Try box breathing`, tool: 'box', reply: `Box breathing slows everything down. Let's draw a box with our breath.`, then: `Four sides, four breaths. Your mind slows down like a sleepy turtle.` },
        { id: 'jump', ok: false, icon: '🛏️', says: `Jump on the bed until morning`, reply: `Jumping wakes your body up even more. What else could you try?` },
      ],
      end: `Your body gets heavy and warm, and soon you are fast asleep. Goodnight!` },

    { id: 'oops', title: `Not quite right`,
      scene: { place: 'school', cast: [['yeti', 0.78, 0.56]], props: [['sum', 0.36]] },
      tell: { 3: [`At camp school, the Yeti asks, "What is two plus two?"`, `You say, "Five!" The Yeti says, "Not quite." Your cheeks feel hot.`],
        9: [`At camp school, you answer a question in front of everybody.`, `The Yeti says, "Not quite. Let's look again." Your cheeks feel hot.`] },
      when: `I get an answer wrong`,
      likely: ['embarrassed', 'sad', 'frustrated'],
      feel: { embarrassed: `Embarrassed makes sense. Everybody feels it when they get something wrong.`, sad: `Sad makes sense. You wanted to get it right.`, frustrated: `Frustrated makes sense. Learning can be hard work.` },
      choices: [
        { id: 'show', ok: true, says: `Ask: "Can you show me how?"`, tool: 'words', words: `Can you show me how, please?`, want: `to learn how`, reply: `Asking how is what learners do. Let's practise.`, then: `The Yeti counts with you on his big fingers. Two and two make four!` },
        { id: 'breathe', ok: true, says: `Take slow balloon breaths`, tool: 'balloon', reply: `Slow breaths cool hot cheeks. Let's breathe.`, then: `Your cheeks cool down. You try again, and get it right!` },
        { id: 'grow', ok: true, says: `Say: "Mistakes help my brain grow"`, tool: 'words', words: `Mistakes help my brain grow.`, want: `to keep learning`, reply: `It's true! Every mistake teaches your brain something.`, then: `You try again. Four! The Yeti gives you a big thumbs-up.` },
        { id: 'trap', ok: true, min: 9, says: `Catch the thinking trap: "I'm bad at math"`, tool: 'traps', trap: 'bad', reply: `One wrong answer doesn't make you bad at anything. Let's find a truer thought.`, then: `You remember all the sums you got right this week. You're learning!` },
        { id: 'rip', ok: false, icon: '📄', says: `Rip up your paper`, reply: `Ripping it up won't help you learn, and you would lose your work. What else could you try?` },
      ],
      end: `Everybody makes mistakes. That's how brains learn new things!` },

    { id: 'sorry', title: `Oops! I broke it`,
      scene: { place: 'room', cast: [['littlemen', 0.74, 0.54]], props: [['rocket', 0.36, 'broken']] },
      tell: { 3: [`You are running in the playroom, and you bump the table.`, `The Little Green Men's model rocket falls and breaks. They look very sad.`] },
      when: `I break something by accident`,
      likely: ['embarrassed', 'worried', 'sad'],
      feel: { embarrassed: `Embarrassed makes sense. Accidents happen to everybody.`, worried: `Worried makes sense. You care about your friends.`, sad: `Sad makes sense. You didn't want the rocket to break.` },
      choices: [
        { id: 'sorry', ok: true, first: true, says: `Say: "I'm sorry. Can I help fix it?"`, tool: 'words', words: `I'm sorry. Can I help you fix it?`, want: `to make it right`, reply: `A real sorry, and an offer to help, makes things better. Let's practise.`, then: `The Little Green Men smile. "Thank you. We can fix it together!"` },
        { id: 'help', ok: true, says: `Ask a grown-up to help fix it`, tool: 'help', reply: `Grown-ups are good at fixing things. Asking is smart.`, then: `RoboDad brings the glue, and the rocket is as good as new.` },
        { id: 'breathe', ok: true, says: `Take a slow breath first, so you can think`, tool: 'balloon', reply: `A calm body helps you think about what to do next.`, then: `Calm again, you say sorry, and you help pick up the pieces.` },
        { id: 'run', ok: false, icon: '🏃', says: `Say "It wasn't me!" and run away`, reply: `Running away leaves your friends sad and the rocket broken. What else could you try?` },
      ],
      end: `Together, you fix the rocket. It looks even better than before!` },

    { id: 'again', title: `It keeps happening`,
      scene: { place: 'park', cast: [['raccoon', 0.72, 0.26]], props: [['snack', 0.34]] },
      tell: { 3: [`Every day this week, the raccoon has taken your snack.`, `Today he grabs it again and runs away.`] },
      when: `somebody keeps taking my things`,
      likely: ['angry', 'sad', 'worried'],
      feel: { angry: `Angry makes sense. That's not fair.`, sad: `Sad makes sense. It keeps happening, and that's hard.`, worried: `Worried makes sense. You want it to stop.` },
      choices: [
        { id: 'tell', ok: true, first: true, says: `Tell a grown-up you trust`, tool: 'help', reply: `When something keeps happening, always tell a grown-up you trust.`, then: `The grown-ups talk to the raccoon. He gives your snack back and says sorry.` },
        { id: 'stop', ok: true, says: `Say firmly: "Stop. That's mine."`, tool: 'words', words: `Stop. That's mine.`, want: `my snack back`, reply: `A strong, calm voice tells him clearly. Let's practise.`, then: `The raccoon stops in surprise, and gives the snack back.` },
        { id: 'friends', ok: true, says: `Sit with your friends at snack time`, tool: 'words', words: `Can I sit with you at snack time?`, want: `to sit with my friends`, reply: `Friends look after each other. Let's practise asking.`, then: `Bigfoot says, "Of course!" Snack time is safe and fun again.` },
        { id: 'secret', ok: false, icon: '🤐', says: `Keep it a secret and never tell`, reply: `When something keeps happening, keeping it secret makes it harder. Grown-ups can help. What else could you try?` },
      ],
      end: `Now the raccoon asks before he takes anything. Telling a grown-up helped.` },
  ];
  const storyOf = id => STORIES.find(s => s.id === id) || null;
  /** The very first visit tells these first: not getting your way, not being let in, not wanting to share, losing. */
  const FIRST = ['gametime', 'leftout', 'share', 'lose'];

  // ---- what the two of them say around the stories -----------------------------------------------------
  const SAYS = {
    hello: [`Hello! I'm Dr. Sasquatch. I'm a doctor for big feelings.`, `Every feeling is OK. What we do with our feelings is what matters.`,
      `I'd like you to meet my friend. She is very small, and very calm.`],
    fairyHello: [`Hello! I'm Dewdrop, the Calm Fairy. I know lots of ways to feel calm.`, `Let's try one together, right now!`],
    afterHello: `Wonderful breathing! Now, let's hear some stories.`,
    welcome: `Welcome back! Would you like a story, or some calm time?`,
    welcomeLittle: `Tap the book for stories, the balloon to feel calm now, or the box for your calm kit.`,
    feelAsk: `How might you feel?`,
    feelAskLittle: `How might you feel? Tap a face.`,
    helpAsk: `What could help?`,
    helpAskLittle: `What could help? Tap one.`,
    newTool: `You learned a new calm tool: {tool}! It's in your calm kit now.`,
    nextStory: `Ready for another story?`,
    goodbye: `Thank you for visiting! You were kind and brave today.`,
    fairyBye: `Come back whenever you want to feel calm.`,
    calmNow: `I'm here with you. Let's breathe together, nice and slow.`,
    calmJar: `Now let's watch the calm jar.`,
    calmDone: `Well done. Your body is calmer now. You can come back any time.`,
    kit: `Here is your calm kit. Tap a tool to practise it.`,
    kitEmpty: `Your calm kit is empty. Hear a story to learn your first calm tool!`,
    kitLocked: `You'll learn this one in a story.`,
    skip: `That's OK. We can practise another time.`,
    saidIt: `Wonderful! Calm, strong words.`,
    helpWords: `Can you help me, please? I feel {feeling}.`,
    named: `You feel {feeling}. {size} feeling. Thank you for telling me.`,
    deals: { little: `Little deal`, big: `Big deal` },
    dealSorted: `That's right!`,
    placeOff: `Let's go there now. Close your eyes if you like.`,
  };
  /** What a tool practises when it is opened from the calm kit, away from any story. */
  const PRACTICE = { words: `Can I have a turn, please?`, feeling: 'frustrated', when: `my tower falls down`, want: `to try again`, trap: 'nobody' };

  // ---- choosing -----------------------------------------------------------------------------------------
  const tellOf = (story, level) => forLevel(story.tell, level) || [];
  /** The ideas offered for a story at a level: helpful ones (those always offered first, then those made
   *  for older players, then the others) and exactly one that is not. Shuffled when an rng is given. */
  function offered(story, level, rng) {
    const fit = story.choices.filter(c => fits(c, level));
    const good = fit.filter(c => c.ok);
    const kept = good.filter(c => c.first), aged = good.filter(c => !c.first && (c.min || 3) > 3);
    const rest = good.filter(c => !kept.includes(c) && !aged.includes(c));
    const chosen = kept.concat(rng ? shuffled(aged, rng) : aged, rng ? shuffled(rest, rng) : rest).slice(0, helpfulCount(level));
    const not = fit.find(c => !c.ok);
    const all = chosen.concat(not ? [not] : []);
    return rng ? shuffled(all, rng) : all;
  }
  /** The faces offered: the story's likely feelings, and others, so that no one answer is expected. */
  function facesFor(story, level, rng) {
    const n = faceCount(level), likely = (story && story.likely) || [];
    const ids = likely.slice(0, Math.min(3, n - 1));
    for (const id of FILL) { if (ids.length >= n) break; if (!ids.includes(id)) ids.push(id); }
    return rng ? shuffled(ids, rng) : ids;
  }
  function feelLine(story, feeling) {
    return (story && story.feel && story.feel[feeling]) || ANY_FEELING[feeling] || ANY_FEELING.sad;
  }
  const storiesFor = level => STORIES.filter(s => fits(s, level));
  /** The stories of a visit: never heard first (on the very first visit, the ones in FIRST, in order), then
   *  the ones heard least; no story twice. */
  function pick(level, mine, rng) {
    const heard = (mine && mine.heard) || {};
    const can = storiesFor(level), n = Math.min(perVisit(level), can.length);
    if (!Object.keys(heard).length) {
      const first = FIRST.map(storyOf).filter(s => s && can.includes(s));
      return first.concat(shuffled(can.filter(s => !first.includes(s)), rng)).slice(0, n);
    }
    return shuffled(can, rng).sort((a, b) => (heard[a.id] || 0) - (heard[b.id] || 0)).slice(0, n);
  }
  /** A player's own: met (heard the hello), kit (tools practised, in order), heard (story: times), visits. */
  function keptOf(raw, player) {
    const all = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const m = all[player] && typeof all[player] === 'object' && !Array.isArray(all[player]) ? all[player] : {};
    const kit = Array.isArray(m.kit) ? [...new Set(m.kit.filter(id => typeof id === 'string' && toolOf(id)))] : [];
    const heard = {};
    if (m.heard && typeof m.heard === 'object' && !Array.isArray(m.heard)) {
      Object.keys(m.heard).forEach(id => { const n = Math.floor(Number(m.heard[id])); if (storyOf(id) && n > 0) heard[id] = Math.min(n, 999); });
    }
    return { met: m.met === true, kit, heard, visits: Math.max(0, Math.floor(Number(m.visits) || 0)) };
  }
  /** Out of 100: two stars a story (a helpful idea picked first; its practice done). */
  const score = (stars, stories) => Math.max(0, Math.min(100, Math.round(100 * stars / Math.max(1, 2 * stories))));
  const fill = (text, vals) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vals && vals[k] != null ? String(vals[k]) : m));
  const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);
  /** The "I feel" sentence, in its three parts. */
  function feelWords(feeling, when, want) {
    const f = feelingOf(feeling);
    return [`I feel ${f ? f.word : 'upset'}`, `when ${when}.`, `I want ${want}.`];
  }

  /** Every line the game can say (the faces' and numbers' single words too). */
  function lines() {
    const out = [];
    const add = x => { if (typeof x === 'string') out.push(x); else if (Array.isArray(x)) x.forEach(add); else if (x && typeof x === 'object') Object.values(x).forEach(add); };
    STORIES.forEach(s => {
      Object.values(s.tell).forEach(add);
      add(Object.values(s.feel));
      s.choices.forEach(c => { add(c.says); add(c.reply); add(c.then); add(c.words); });
      add(s.end);
    });
    TOOLS.forEach(t => { add(t.name); add(t.teach); add(t.again); add(t.steps); add(t.done); });
    TRAPS.forEach(t => { add(t.trap); add(t.better); add(t.worse); });
    DEALS.forEach(d => add(d.text));
    HELPERS.forEach(h => add(h.word));
    PLACES.forEach(p => { add(p.word); add(p.see); add(p.hear); add(p.feel); });
    FEELINGS.forEach(f => add(f.says));
    add(Object.values(ANY_FEELING)); add(NUMBERS); add(SAYS); add(SIZES);
    return out;
  }


  // ==================================================================================================
  // Cryptid Quest: the calm tools as a challenge (QuestMinis.calm in calm.js). A chapter asks Dewdrop to help
  // somebody who is grumpy, frightened, sad or worried: the child practises a calm tool with them (data.tool),
  // or works out how they feel and what would help (data.task 'feelings'). Every line is in the Quest's Vary
  // grammar: {a|b|c} is a choice (one is picked each time it is said, nested choices too, {|x} is "x or
  // nothing"); {Who}, {who}, {Whose}, {whose} and {is} are filled in first with the one being calmed (the
  // Greys are, the Yeti is). The Quest hands a picker (o.vary); without one, vary() below picks.
  // ==================================================================================================
  const QUEST_TOOLS = ['balloon', 'starfish', 'lemons', 'jar', 'count', 'box', 'senses'];
  const MOODS = ['grumpy', 'scared', 'sad', 'worried'];
  /** The groups among the cast, spoken of as "they are" (the Quest's own list is used where it is on the page). */
  const GROUPS = ['littlemen', 'martians', 'greys', 'nordics', 'melonheads', 'nightcrawlers', 'reptilians', 'mantis', 'pleiadians', 'arcturians', 'sirians', 'andromedans', 'anunnaki'];
  const QUEST = {
    look: {
      grumpy: `{Who} {is} {stamping and huffing|huffing and puffing|stomping about}, {with a face like a thundercloud|in a great big grump|very cross indeed}.`,
      scared: `{Who} {is} {trembling|shaking like a leaf|quivering all over}, {hiding and peeking out|wide-eyed and very still|curled up small}.`,
      sad: `{Who} {is} {drooping|slumped down low|sitting all alone}, {with a tear rolling down|sniffing quietly|staring at the ground}.`,
      worried: `{Who} {is} {pacing round and round|fidgeting and fretting|twisting about}, {muttering "what if, what if"|unable to sit still|with a wrinkled brow}.`,
    },
    start: {
      grumpy: `{Hmph!|Grumble, grumble...|Harrumph!} {Everything is wrong today!|Not now!|I'm in a grump.}`,
      scared: `{Eek!|Oh! Oh!|Who's there?} {I'm frightened.|Everything is so big and strange.|I don't like this.}`,
      sad: `{Sniff...|Oh, sniff.|Boo hoo...} {Nothing is going right.|I feel so sad.|Nobody understands.}`,
      worried: `{Oh dear, oh dear...|What if, what if...|Hmm, hmm, hmm...} {What if it all goes wrong?|I can't stop worrying.|My tummy feels wobbly.}`,
    },
    theme: {
      dream: `{In the Dream World|In this dream|Here in dreamland}, big feelings {swirl like clouds|drift and whirl|can grow very big}.`,
      hike: `{Out here in the deep woods|Here among the tall trees|On a long hike}, {anybody can get tired and cross|feelings can get big|a big feeling can sneak up}.`,
      lab: `{This old lab|This dusty old lab|The empty lab} is {creaky and strange|full of odd noises|a puzzling place}{, and that can feel scary|}.`,
      sign: `{Even in the friendly woods|Here by the old signpost|Out in the woods}, {big feelings happen|feelings can get big|a day can go wrong}.`,
    },
    offer: `{Let's help {who} {feel calm again|find some calm|feel better}.|Shall we help {who} {feel calm again|find some calm}?|Come on, let's help {who} feel better.}`,
    teach: {
      balloon: `{Let's|We can|Now let's} {breathe like a balloon|do balloon breathing}{ together|}. {In as it grows, and out as it shrinks.|Fill up slowly, then let it go.|Breathe in as it grows, out as it shrinks.}`,
      starfish: `{Let's|We can} {trace a starfish hand|do starfish breathing}{ together|}. {Up a finger, breathe in. Down, breathe out.|Trace up and breathe in, trace down and breathe out.}`,
      lemons: `{Let's|We can} {squeeze some lemons|do the lemon squeeze}{ together|}. {Hold on tight until the circle fills, then let go.|Squeeze tight, then let go and go floppy.}`,
      jar: `{Let's|We can} {watch the calm jar|shake the calm jar}{ together|}. {Tap to shake it, then breathe while the sparkles settle.|Shake it, and watch the sparkles drift down.}`,
      count: `{Let's|We can} count to ten{ together|}, {nice and slowly|slow as a snail|one number at a time}. {Tap each number as it lights up.|Tap each glowing number.}`,
      box: `{Let's|We can} {draw a box with our breath|do box breathing}{ together|}. {In for four, hold for four, out for four, hold for four.|Up, across, down and back, four counts each.}`,
      senses: `{Let's|We can} {play 5-4-3-2-1|use all five senses}{ together|}. {Notice things around you, and tap one for each.|Tap one each time you notice something.}`,
    },
    steps: {
      balloon: { in: `{Breathe in...|And in...|In, nice and slow...|Fill up the balloon...|Slowly in...|In through your nose...}`,
        out: `{And out...|Breathe out...|Slowly out...|Let it go...|All the way out...|Out, nice and slow...}` },
      starfish: { in: `{Up, and breathe in...|Up we go, breathe in...|In, up the finger...|Up the finger, slowly in...|Breathe in, up we go...}`,
        out: `{Down, and breathe out...|Down we go, breathe out...|Out, down the finger...|Down the finger, slowly out...|Breathe out, down we go...}`,
        follow: `{Follow the glowing dot.|Trace along with the dot.|Let your finger follow the dot.}` },
      lemons: { squeeze: `{Squeeze, squeeze, squeeze...|Squeeze tight!|Hold on and squeeze...}`, keep: `{Keep squeezing until the circle is full.|Hold on a little longer.|Nearly there, keep squeezing.}`,
        go: `{Now let go. All soft and floppy.|And let go. Feel your hand go soft.|Let go now. Lovely and floppy.}`, other: `{Now the other hand!|And the other lemon!|Other hand, squeeze!}`,
        help: `{I'll help you squeeze.|Let's squeeze it together.|Here, I'll help.}` },
      jar: { shake: `{Tap the jar to shake it.|Give the jar a shake.|Shake it up!}`, watch: `{Now breathe slowly, and watch them settle.|Breathe, and watch the sparkles fall.|Slow breaths while they settle.}` },
      count: { tap: `{Tap each number as it lights up.|Tap each glowing number.|Count with me, and tap.}`, candle: `{Now blow out the candle! Tap the flame.|Blow out the candle! Tap it.|And blow! Tap the flame.}` },
      box: { in: `{Breathe in, two, three, four.|In, two, three, four.|In... two... three... four.}`, hold: `{Hold, two, three, four.|And hold, two, three, four.|Hold... two... three... four.}`,
        out: `{Breathe out, two, three, four.|Out, two, three, four.|Out... two... three... four.}`, rest: `{Hold again, two, three, four.|Hold, two, three, four.|And rest, two, three, four.}` },
      senses: { see: `{Five things you can see. Tap an eye for each.|Look around: five things you see!|Spot five things, and tap an eye for each.}`,
        hear: `{Four things you can hear.|Listen: four sounds!|Four things to hear.}`, touch: `{Three things you can touch.|Three things to feel.|Touch three things.}`,
        smell: `{Two things you can smell.|Two smells, sniff sniff!|Sniff out two things.}`, taste: `{And one thing you can taste.|One thing to taste.|And one taste.}`,
        help: `{Tap the glowing one.|Try the one that glows.|This one, glowing!}` },
    },
    calmer: {
      grumpy: `{Look|See|Oh look}, {whose} {frown|scowl|stormy face} is {softening|fading|melting away}.`,
      scared: `{Look|See|Oh look}, {whose} {shaking|trembling|wobbling} is {slowing down|getting smaller|nearly gone}.`,
      sad: `{Look|See|Oh look}, {whose} {face is brightening|sniffles are stopping|tears are drying}.`,
      worried: `{Look|See|Oh look}, {whose} {brow is smoothing out|fidgeting is slowing|worries are shrinking}.`,
    },
    thanks: {
      grumpy: `{Harrumph... oh.|Hmm.|Well!} {Thank you|Thanks}{, friend|, agent|}. {I feel much calmer now.|My grump has gone.|That really helped.}`,
      scared: `{Oh! Oh.|Phew.|Oh my.} {Thank you|Thanks}{, friend|, agent|}. {I'm not so scared now.|I feel braver.|That helped me feel safe.}`,
      sad: `{Sniff... oh.|Oh.|Ahh.} {Thank you|Thanks}{, friend|, agent|}. {I feel a bit better.|That was kind of you.|My heart feels lighter.}`,
      worried: `{Phew.|Ahh.|Oh.} {Thank you|Thanks}{, friend|, agent|}. {My worries feel smaller.|I can think clearly now.|I feel steadier.}`,
    },
    praise: `{You did it!|Well done!|Beautiful!|Wonderful!} {A calm friend helps others feel calm.|Your calm was catching.|Calm is a gift we can share.}`,
    feelings: {
      ask: `{Look closely|Have a good look|Look carefully}. How might {who} feel?`,
      right: `{Yes|That's right|Good noticing}! {I think so too.|That's what I think.|I agree.}`,
      wrong: `{Hmm, not quite.|Let's look again.|Look closely again.} {Think about what {who} {is} doing.|Remember what {who} {is} doing.|Try another face.}`,
      ideaAsk: `{What could help {who}?|How could we help {who}?|What would be kind to do?}`,
      ideaGood: `{Yes|Good idea|Kind thinking}!`,
      ideaNot: `{Hmm.|Oh, let's think.|Let's think about that.}`,
      ideaAgain: `{What else could help?|What else could we try?|Try another idea.}`,
    },
  };
  /** The faces that are right for each mood (the first is the one always shown), and the others shown with them. */
  const MOOD_FACES = { grumpy: ['angry', 'frustrated'], scared: ['scared', 'worried'], sad: ['sad', 'disappointed'], worried: ['worried', 'scared'] };
  const OTHER_FACES = ['happy', 'calm', 'excited', 'tired', 'proud', 'bored', 'jealous', 'embarrassed'];
  /** What could help, for each mood: kind ways, and one that would not help (with why, said kindly). */
  const MOOD_IDEAS = {
    grumpy: [
      { id: 'ask', ok: true, icon: '💬', says: `Ask what is wrong`, why: `Asking shows you care, and a grump often has a reason.` },
      { id: 'breathe', ok: true, icon: '🎈', says: `Breathe slowly together`, why: `Slow breaths help a cross body calm down.` },
      { id: 'soft', ok: true, icon: '💗', says: `Speak in a soft, kind voice`, why: `A soft voice helps a big feeling settle.` },
      { id: 'space', ok: true, icon: '🌿', says: `Give some space, and wait nearby`, why: `Sometimes a little space helps a grump pass.` },
      { id: 'laugh', ok: false, icon: '😂', says: `Laugh at the grumpy face`, why: `Being laughed at can make a grump much bigger.` },
    ],
    scared: [
      { id: 'soft', ok: true, icon: '💗', says: `Speak in a soft, gentle voice`, why: `A gentle voice tells a frightened heart it is safe.` },
      { id: 'breathe', ok: true, icon: '🎈', says: `Breathe slowly together`, why: `Slow breaths help a frightened body feel safe.` },
      { id: 'close', ok: true, icon: '🤝', says: `Stay close and be calm`, why: `A calm friend nearby helps fear shrink.` },
      { id: 'show', ok: true, icon: '🔦', says: `Show there is nothing to fear`, why: `Seeing what is really there can make fear smaller.` },
      { id: 'boo', ok: false, icon: '💥', says: `Jump out and shout "Boo!"`, why: `A big surprise would make the fear much bigger.` },
    ],
    sad: [
      { id: 'ask', ok: true, icon: '💬', says: `Ask what is wrong`, why: `Asking shows you care, and sharing a sad feeling helps.` },
      { id: 'sit', ok: true, icon: '💞', says: `Sit together quietly`, why: `Just being there can make a sad heart feel less alone.` },
      { id: 'hug', ok: true, icon: '🤗', says: `Offer a hug, if they want one`, why: `A hug can help, and asking first is kind.` },
      { id: 'kind', ok: true, icon: '💗', says: `Say something kind`, why: `Kind words can warm a sad heart.` },
      { id: 'stop', ok: false, icon: '🗯️', says: `Say "Stop being sad!"`, why: `Feelings can't be stopped on command. Kindness helps more.` },
    ],
    worried: [
      { id: 'breathe', ok: true, icon: '🎈', says: `Breathe slowly together`, why: `Slow breaths help a worried mind slow down.` },
      { id: 'together', ok: true, icon: '🤝', says: `Say "We'll work it out together"`, why: `Knowing a friend will help makes a worry smaller.` },
      { id: 'plan', ok: true, icon: '📝', says: `Help make a plan`, why: `A plan turns a big worry into small steps.` },
      { id: 'soft', ok: true, icon: '💗', says: `Speak in a soft, kind voice`, why: `A soft voice helps a worried heart settle.` },
      { id: 'silly', ok: false, icon: '🗯️', says: `Say "Your worries are silly"`, why: `Calling a worry silly can leave someone alone with it.` },
    ],
  };
  /** Which tools a level is offered when the chapter leaves the choice to the game ('auto'). */
  const autoTools = level => (level <= 5 ? ['balloon', 'lemons', 'jar', 'count', 'starfish'] : (level <= 8 ? ['balloon', 'starfish', 'lemons', 'jar', 'count'] : QUEST_TOOLS.slice()));

  /** The Vary grammar, picked here when the Quest hands no picker of its own: every {a|b|c} becomes one of its
   *  choices (inner ones first); a {word} with no bar is a blank, left for fillQuest(). */
  function vary(text, rng) {
    const R = typeof rng === 'function' ? rng : Math.random;
    let s = String(text), guard = 0;
    for (;;) {
      const m = s.match(/\{([^{}]*\|[^{}]*)\}/);                     // an innermost choice: no braces inside, at least one bar
      if (!m || guard++ > 200) break;
      const options = m[1].split('|');
      s = s.slice(0, m.index) + options[Math.min(options.length - 1, Math.floor(R() * options.length))] + s.slice(m.index + m[0].length);
    }
    return s;
  }
  /** Every way a line can be said (for the tests: short enough, nothing left unfilled). */
  function ways(text, cap) {
    const most = cap || 5000, out = [];
    const walk = s => {
      if (out.length >= most) return;
      const m = s.match(/\{([^{}]*\|[^{}]*)\}/);
      if (!m) { out.push(s); return; }
      m[1].split('|').forEach(o => walk(s.slice(0, m.index) + o + s.slice(m.index + m[0].length)));
    };
    walk(String(text));
    return out;
  }
  /** The one being calmed, in a line: {Who}/{who} (the Yeti; the Greys), {Whose}/{whose} (the Yeti's; the Greys'), {is} (is; are). */
  function fillQuest(text, n) {
    const who = (n && n.who) || 'our friend', many = !!(n && n.plural);
    const whose = /s$/.test(who) && many ? who + "'" : who + "'s";
    const vals = { who, Who: cap(who), whose, Whose: cap(whose), is: many ? 'are' : 'is' };
    return String(text).replace(/\{(who|Who|whose|Whose|is)\}/g, (m, k) => vals[k]);
  }
  /** Is this member of the cast a group ("the Greys are")? data.plural decides where the chapter says so. */
  function plural(id, data, groups) {
    if (data && typeof data.plural === 'boolean') return data.plural;
    return (Array.isArray(groups) ? groups : []).concat(GROUPS).includes(id);
  }

  /** What a calm challenge will be, for a chapter's data at a level: the tool (or the feelings task), the mood,
   *  and every line settled now (so ahead() makes ready exactly what is said). n: { who, plural } (names
   *  filled in); pick: the Quest's picker (o.vary) or none. */
  function questPlan(data, level, rng, n, pick) {
    data = data && typeof data === 'object' ? data : {};
    const R = typeof rng === 'function' ? rng : Math.random;
    const L = Math.max(3, Math.min(14, Math.round(Number(level) || 7)));
    const say = text => { const filled = fillQuest(text, n); let out = null; try { out = typeof pick === 'function' ? pick(filled) : null; } catch (e) { out = null; } return typeof out === 'string' && out ? out : vary(filled, R); };
    const task = data.task === 'feelings' ? 'feelings' : 'tool';
    const mood = MOODS.includes(data.mood) ? data.mood : (task === 'feelings' ? MOODS[Math.floor(R() * MOODS.length)] : 'grumpy');
    const tool = task === 'tool' ? (QUEST_TOOLS.includes(data.tool) ? data.tool : autoTools(L)[Math.floor(R() * autoTools(L).length)]) : null;
    const theme = QUEST.theme[data.theme] ? data.theme : '';
    const lines = { look: say(QUEST.look[mood]), start: say(QUEST.start[mood]), theme: theme ? say(QUEST.theme[theme]) : '', offer: say(QUEST.offer),
      calmer: say(QUEST.calmer[mood]), thanks: say(QUEST.thanks[mood]), praise: say(QUEST.praise) };
    const plan = { task, mood, tool, theme, level: L, lines, say };
    if (task === 'tool') {
      lines.teach = say(QUEST.teach[tool]);
      plan.breaths = L <= 5 ? 3 : 4;
      plan.boxes = 2;
      return plan;
    }
    const right = MOOD_FACES[mood];
    const others = OTHER_FACES.filter(f => !right.includes(f));
    const faces = L <= 5 ? [right[0]].concat(shuffled(others, R).slice(0, 3)) : right.concat(shuffled(others, R).slice(0, 4));
    plan.faces = shuffled(faces, R);
    plan.rightFaces = right.slice();
    const ideas = MOOD_IDEAS[mood], good = shuffled(ideas.filter(i => i.ok), R).slice(0, L <= 5 ? 2 : 3);
    plan.ideas = shuffled(good.concat(ideas.filter(i => !i.ok)), R).map(i => Object.assign({}, i, { reply: i.ok ? `${say(QUEST.feelings.ideaGood)} ${i.why}` : `${say(QUEST.feelings.ideaNot)} ${i.why} ${say(QUEST.feelings.ideaAgain)}` }));
    lines.ask = say(QUEST.feelings.ask);
    lines.right = say(QUEST.feelings.right);
    lines.wrong = [say(QUEST.feelings.wrong), say(QUEST.feelings.wrong)];
    lines.ideaAsk = say(QUEST.feelings.ideaAsk);
    return plan;
  }
  /** The challenge's score: everything right at the first go is 100; a helping hand or a second go costs a little; never below 10. */
  function questScore(r) {
    r = r || {};
    if (r.task === 'feelings') {
      const got = (r.faceMisses ? (r.faceMisses > 1 ? 0.25 : 0.5) : 1) + (r.ideaMisses ? 0.5 : 1);
      return Math.max(10, Math.min(100, Math.round(50 * got)));
    }
    return r.helped ? 60 : 100;
  }
  /** Every Quest line as written (for the tests: each way of saying it). */
  function questLines() {
    const out = [];
    const add = x => { if (typeof x === 'string') out.push(x); else if (Array.isArray(x)) x.forEach(add); else if (x && typeof x === 'object') Object.values(x).forEach(add); };
    add(QUEST);
    Object.values(MOOD_IDEAS).forEach(list => list.forEach(i => { add(i.says); add(i.why); }));
    return out;
  }

  const CalmBook = {
    STORIES, TOOLS, FEELINGS, TRAPS, DEALS, HELPERS, PLACES, SENSES, NUMBERS, SAYS, SIZES, ANY_FEELING, FIRST, PRACTICE,
    band, perVisit, helpfulCount, faceCount, forLevel, fits, tellOf, offered, facesFor, feelLine, storiesFor, pick, keptOf, score,
    fill, cap, feelWords, toolOf, toolsFor, storyOf, trapOf, feelingOf, lines, shuffled,
    QUEST, QUEST_TOOLS, MOODS, GROUPS, MOOD_FACES, MOOD_IDEAS, autoTools, vary, ways, fillQuest, plural, questPlan, questScore, questLines,
  };
  if (typeof window !== 'undefined') window.CalmBook = CalmBook;
  if (typeof module !== 'undefined' && module.exports) module.exports = CalmBook;
})();
