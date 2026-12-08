/* OmniDex cryptidfriends.js — Professor Sasquatch's friends: real cryptids for Cryptid Corner.
 *
 * Once in a while a creature from a real legend walks into one of the professor's photographs,
 * and he knows it personally: Bigfoot is a friend of his cousin's (no relation), Nessie was head
 * girl at his school, the Melon Heads beat him at chess. This file holds who they are and how
 * each is drawn; cryptid.js decides when one turns up.
 *
 * Every friend has a true legend behind it, told kindly for small children: where and when it was
 * first reported, and who saw it, with nothing frightening, nobody hurt and nothing sad. Where a
 * famous photograph was a trick, he says so. Every line is a whole sentence the recorded voice can
 * say in one go, and every line is looked at by tests/test_cryptid_friends.py against the same
 * list of what is not for this game that his stories are checked with.
 *
 *   LIST                              the friends, as plain data (no functions)
 *   byId(id)                          one of them, or null
 *   pick(rng, placeKey, met)          a friend for a discovery made at that place: one that lives
 *                                     there, one not met yet first (met: ids, an array or a Set);
 *                                     at a place none of them lives, one of those that visit
 *                                     backyards. rng: a function giving 0 to 1 (Math.random)
 *   says(id, again)                   his lines for a meeting, in order: the first time, or again
 *   lines(id)                         every line a friend can be given (to have them made ahead)
 *   draw(c, id, x, y, h, t, look)     draw it on a 2D context with the middle of its feet (or its
 *                                     waterline) at x, y, its drawing h pixels tall, alive at t
 *                                     seconds; look 'silhouette' (the famous blurry-photo shape,
 *                                     glowing eyes where the legend has them) or 'portrait'
 *                                     (coloured and friendly). Returns its box { x, y, w, h }
 *   portrait(canvas, id, t)           a whole card: its own background, and the friend in colour
 *   wide(id)                          how wide its drawing is, for each unit of height
 *
 * size (in LIST) is the height of its drawing next to a grown-up's (Bigfoot 1.45: taller than any
 * grown-up; the Moon Rabbit 0.35). A drawing's box takes in what it does: a hop, a branch, steam.
 */
const CryptidFriends = (function () {
  'use strict';

  // ---- who they are ----------------------------------------------------------------------------
  // moves: how it gets about (walk, swim, fly, hover, hop, roll, drop), for whoever moves it across a picture
  const LIST = [
    {
      id: 'bigfoot', name: 'Bigfoot', short: 'Bigfoot', where: 'The forests of North America', first: '1958',
      habitats: ['forest', 'mountain', 'lake', 'backyard', 'northpole'], size: 1.45, moves: 'walk',
      gasp: '{Great Scott|Good heavens|By Jove}! Something very big and very hairy is strolling along behind your creature!',
      relation: "That is Bigfoot, a dear friend of my cousin's. We are not related in the slightest. No relation!",
      history: [
        'In 1958, a man called Jerry Crew found enormous footprints near his work at Bluff Creek, in the forests of California.',
        'A newspaper wrote about them and called the creature Bigfoot, and the name stuck.',
        'In 1967, two men filmed something tall and hairy walking beside the same creek, and it looked back at the camera.',
        'People have been looking for Bigfoot in the forests of North America ever since.',
      ],
      fact: 'In 1969, one county in Washington State made a real law to keep Bigfoot safe.',
      cameo: 'Just then, Bigfoot strolled past behind us and gave a great big friendly wave.',
      again: '{Bigfoot again|Ah, Bigfoot|Bigfoot, old friend}! Do give my regards to my cousin, old chap.',
      about: [
        'Bigfoot is said to be a very tall, hairy giant who walks on two legs, with enormous feet.',
        'People say he lives in the forests of North America, most of all in the Pacific Northwest.',
        'He has been famous since 1958, when giant footprints were found in California.',
      ],
      plural: false, traits: ['strong', 'track', 'hide'], temper: 'kind', voice: { who: 'he', pitch: 0.62, rate: 0.84 },
    },
    {
      id: 'yeti', name: 'The Yeti', short: 'the Yeti', where: 'The Himalaya mountains of Nepal and Tibet', first: '1921',
      habitats: ['mountain', 'northpole'], size: 1.35, moves: 'walk',
      gasp: '{By Jove|Gosh|Good gracious}! A great white shaggy shape is waving at us from the snow!',
      relation: 'Why, that is the Yeti! Some call him abominable, but he is quite adorable. A pen pal of mine for forty years. No relation.',
      history: [
        'The Sherpa people of Nepal have told stories of the yeti, a shaggy creature of the high mountains, for hundreds of years.',
        'In 1921, climbers near Mount Everest saw great footprints in the snow, and a newspaper called the creature the Abominable Snowman.',
        'In 1951, a mountaineer called Eric Shipton took a famous photograph of one giant footprint in the snow.',
        'Nobody has ever photographed the Yeti himself. He is terribly shy, and very good at hiding in snow.',
      ],
      fact: 'In 1960, Sir Edmund Hillary, who climbed Mount Everest with Tenzing Norgay, went looking for the Yeti too.',
      cameo: 'Just then, the Yeti popped by to say hello, and left one very large footprint behind.',
      again: '{The Yeti|Why, the Yeti}! How lovely to see you again. Do mind the snow on my tweed, old fellow.',
      about: [
        'The Yeti is said to be a big, shaggy, white giant of the snowy mountains.',
        'People say he lives high in the Himalaya mountains of Nepal and Tibet.',
        'The Sherpa people have told stories of the yeti for hundreds of years.',
      ],
      plural: false, traits: ['cold', 'strong', 'hide'], temper: 'kind', voice: { who: 'he', pitch: 0.66, rate: 0.84 },
    },
    {
      id: 'nessie', name: 'Nessie, the Loch Ness Monster', short: 'Nessie', where: 'Loch Ness, in Scotland', first: 'The year 565',
      habitats: ['lake', 'beach', 'bathtub', 'sea', 'ship'], size: 0.95, moves: 'swim',
      gasp: '{Goodness gracious|Bless my bow tie|Oh my}! A long neck is popping up out of the water, right behind your creature!',
      relation: 'That is Nessie! We were at school together in Scotland. She was head girl, and a marvellous swimmer.',
      history: [
        'Nessie lives in Loch Ness, a long, deep lake in Scotland.',
        'An old story says that in the year 565, a monk called Saint Columba met a great water beast in the river beside it.',
        'In 1933, a new road was built along the loch, and lots of people began to spot something with humps in the water.',
        'Her most famous photograph, from 1934, was really a toy submarine with a little model head on top. Tut, tut.',
      ],
      fact: 'Loch Ness holds more water than all the lakes in England and Wales put together.',
      cameo: 'Just then, Nessie popped her head up out of the water, said how do you do, and popped back down again.',
      again: '{Nessie again|Dear Nessie|Nessie, my old school friend}! Do send my very best to your mother in the loch.',
      about: [
        'Nessie is said to be a big water creature with a long neck and humps on her back.',
        'People say she lives in Loch Ness, a long, deep lake in Scotland.',
        'Her oldest story is from the year 565, and she became famous in 1933.',
      ],
      plural: false, traits: ['swim', 'tall', 'sing'], temper: 'kind', voice: { who: 'she', pitch: 1.12, rate: 0.97 },
    },
    {
      id: 'champ', name: 'Champ', short: 'Champ', where: 'Lake Champlain, between New York and Vermont', first: '1883',
      habitats: ['lake', 'beach', 'bathtub', 'sea', 'ship'], size: 0.9, moves: 'swim',
      gasp: '{I say|Gracious|My word}! Look at those humps in the water! Three of them, all in a row!',
      relation: 'Why, it is Champ, the lake monster of Lake Champlain! He taught me to skip stones, though mine always sink. Big hands. I mean, sensible hands.',
      history: [
        'Champ lives in Lake Champlain, a long lake between New York and Vermont, with a little bit of it in Canada.',
        'In 1883, a sheriff called Nathan Mooney said he saw a great snake-like creature swimming in the lake.',
        'In 1977, a lady called Sandra Mansi took a famous photograph of something with a long neck rising out of the water.',
        'People around the lake have been telling stories about Champ for well over a hundred years.',
      ],
      fact: 'A baseball team in Vermont, the Lake Monsters, has Champ as its mascot.',
      cameo: 'Just then, Champ swam by with three humps in a row, and splashed us ever so gently.',
      again: '{Champ, old friend|Champ again|Ahoy, Champ}! Still skipping stones, I hope?',
      about: [
        'Champ is said to be a big lake creature with a long neck and humps, rather like Nessie.',
        'People say he lives in Lake Champlain, between New York and Vermont.',
        'He was first reported in 1883.',
      ],
      plural: false, traits: ['swim', 'strong'], temper: 'kind', voice: { who: 'he', pitch: 0.85, rate: 0.9 },
    },
    {
      id: 'mothman', name: 'Mothman', short: 'Mothman', where: 'Point Pleasant, West Virginia', first: '1966',
      habitats: ['forest', 'backyard', 'school', 'library', 'fair', 'treehouse', 'airport'], size: 1.25, moves: 'fly',
      gasp: '{Gadzooks|Crikey|Good heavens}! Two glowing red eyes, and the biggest wings I have ever seen!',
      relation: 'That is Mothman, an old friend of mine. Like every moth, he simply adores a porch light. He borrowed my reading lamp once, and I never saw it again.',
      history: [
        'In November 1966, people in Point Pleasant, West Virginia, said they saw a very tall fellow with great big wings.',
        'They said his eyes glowed red, like the lights on the back of a car.',
        'The newspapers called him Mothman, and the name stuck.',
        'Today Point Pleasant has a shiny silver statue of him, and a Mothman festival every September.',
      ],
      fact: 'There is a whole museum about Mothman in Point Pleasant, just along from his statue.',
      cameo: 'Just then, Mothman fluttered past looking for a porch light, and gave us a polite little bow.',
      again: '{Mothman|Ah, Mothman|Mothman again}! Have you finished with my reading lamp yet, old chap?',
      about: [
        'Mothman is said to be a very tall fellow with great big wings and glowing red eyes.',
        'People say he was seen around Point Pleasant, a town in West Virginia.',
        'He was first seen in November 1966.',
      ],
      plural: false, traits: ['fly', 'dark'], temper: 'kind', voice: { who: 'he', pitch: 0.95, rate: 0.9 },
    },
    {
      id: 'melonheads', name: 'The Melon Heads', short: 'the Melon Heads', where: 'The woods of Connecticut', first: 'Long ago',
      habitats: ['forest', 'backyard', 'school', 'library', 'castle', 'treehouse'], size: 0.65, moves: 'walk',
      gasp: 'Well I never! Little folk with great round heads are peeking out from behind your creature!',
      relation: 'Those are the Melon Heads! They live in the woods of Connecticut, and they are dreadfully shy. They beat me at chess every Tuesday. Very big brains, you see.',
      history: [
        'In Connecticut, people tell stories about the Melon Heads, little folk with great round heads.',
        'They are said to live in the woods along quiet country lanes, near towns like Shelton and Trumbull.',
        'People in Ohio and Michigan tell stories about Melon Heads too.',
        'They are so shy that nobody has ever taken a clear photograph of one.',
      ],
      fact: 'Their heads are said to be as big and round as melons, which is how they got their name.',
      cameo: 'Just then, two little Melon Heads peeked out from behind a bush, waved shyly, and tiptoed away.',
      again: 'The Melon Heads again! Same time on Tuesday for chess, my friends?',
      about: [
        'The Melon Heads are said to be little folk with great round heads.',
        'People say they live in the woods of Connecticut, and in Ohio and Michigan too.',
        'People have told stories about them for a long time.',
      ],
      plural: true, traits: ['tiny', 'hide'], temper: 'shy', voice: { who: 'squeak', pitch: 1.4, rate: 1.0 },
    },
    {
      id: 'greys', name: 'The Greys', short: 'the Greys', where: 'Outer space, and Roswell, New Mexico', first: '1947',
      habitats: ['backyard', 'moon', 'beach', 'mountain', 'forest', 'desert', 'farm', 'spaceship', 'airport'], size: 0.75, moves: 'walk',
      gasp: '{Heavens above|Great galaxies|Good gracious}! A flying saucer, and a little grey visitor with enormous black eyes!',
      relation: 'Those are the Greys, old friends from outer space. They borrowed my lawnmower to make a crop circle, and brought it back with a thank-you note.',
      history: [
        'In July 1947, something fell out of the sky onto a ranch near Roswell, in New Mexico.',
        'The army said it was a weather balloon, but lots of people believe it was a flying saucer.',
        'Visitors from space are often drawn as small grey people with big heads and big black eyes, and people call them the Greys.',
        'Roswell now has a UFO museum, and a UFO festival every summer.',
      ],
      fact: 'Many crop circles in England were made by two gentlemen with a plank and some rope, who owned up in 1991.',
      cameo: 'Just then, one of the Greys waved from a little flying saucer, and zoomed off into the sky.',
      again: '{The Greys, back again|Look, the Greys are back|The Greys again}! I do hope you have not come for the lawnmower.',
      about: [
        'The Greys are visitors from UFO stories: small and thin, with grey skin, big heads and big black eyes.',
        'People say they come from outer space, and their most famous story is from Roswell, in New Mexico.',
        'The Roswell story began in the summer of 1947.',
      ],
      plural: true, traits: ['beam', 'fix', 'calm'], temper: 'kind', voice: { who: 'squeak', pitch: 1.3, rate: 0.82 },
    },
    {
      id: 'littlemen', name: 'The Little Green Men', short: 'the Little Green Men', where: 'Kelly, near Hopkinsville, Kentucky', first: '1955',
      habitats: ['backyard', 'forest', 'moon', 'farm', 'fair', 'spaceship', 'kitchen'], size: 0.6, moves: 'hover',
      gasp: '{Bless my bow tie|Gosh|Well I never}! Little silvery fellows, with great big pointed ears!',
      relation: 'Those are the Little Green Men. We had a picnic once, and their ears are even bigger than my feet. Not that my feet are big.',
      history: [
        'In the summer of 1955, a family on a farm near Hopkinsville, Kentucky, said some little visitors came to their farmhouse in the night.',
        'They were about as tall as a small child, with big pointed ears and round glowing eyes.',
        'The newspapers called them little green men, although the family said they were silver all over.',
        'Today the little town of Kelly holds a Little Green Men festival to remember them.',
      ],
      fact: 'The family said the little visitors seemed to float along, rather than walk.',
      cameo: 'Just then, one of the Little Green Men floated past, silver from head to toe, and wiggled his great big ears at us.',
      again: '{The Little Green Men again|Ah, the Little Green Men}! Your ears are looking very well, I must say.',
      about: [
        'The Little Green Men are little visitors from UFO stories, about as tall as a small child, with big ears.',
        'Their most famous story is from a farm near Kelly, in Kentucky.',
        'That story happened on a summer night in 1955.',
      ],
      plural: true, traits: ['glow', 'tiny'], temper: 'kind', voice: { who: 'squeak', pitch: 1.75, rate: 1.15 },
    },
    {
      id: 'flatwoods', name: 'The Flatwoods Monster', short: 'the Flatwoods Monster', where: 'Flatwoods, West Virginia', first: '1952',
      habitats: ['forest', 'mountain', 'backyard', 'desert', 'spaceship'], size: 1.7, moves: 'hover',
      gasp: '{Good gracious|My word|Great Scott}! A tall visitor with a pointed hood, shaped like the ace of spades!',
      relation: 'That is the Flatwoods Monster, a very tall and very polite visitor. He floats instead of walking, which he says saves a fortune on shoes.',
      history: [
        'In September 1952, some boys in Flatwoods, West Virginia, saw a bright light come down on a hill.',
        'They climbed up with a grown-up and some friends, and said they saw a very tall visitor with a round red face and glowing eyes.',
        'Behind its head was a tall pointed hood, shaped just like the ace of spades.',
        'Today the county has giant chairs shaped like him, and a museum all about him.',
      ],
      fact: 'He is also called the Braxton County Monster, after the county where he was seen.',
      cameo: 'Just then, the Flatwoods Monster floated by in his tall pointed hood, and gave us a very polite nod.',
      again: '{The Flatwoods Monster|Why, the Flatwoods Monster}! Still floating, I see. Very sensible.',
      about: [
        'The Flatwoods Monster is said to be a very tall visitor with a round red face, glowing eyes and a pointed hood.',
        'It was seen on a hill in Flatwoods, a little town in West Virginia.',
        'It was seen one evening in September 1952.',
      ],
      plural: false, traits: ['glow', 'tall', 'smell'], temper: 'shy', voice: { who: 'robot', pitch: 0.7, rate: 0.85 },
    },
    {
      id: 'martians', name: 'The Martians', short: 'the Martians', where: 'The planet Mars', first: '1895',
      habitats: ['moon', 'backyard', 'mountain', 'desert', 'spaceship'], size: 0.55, moves: 'hop',
      gasp: 'Tally-ho! A little green visitor in a round glass helmet!',
      relation: 'Those are the Martians, all the way from Mars. They are terribly proud of their canals, and I have never had the heart to tell them the truth.',
      history: [
        'In 1895, an astronomer called Percival Lowell looked at Mars through a big telescope in Arizona.',
        'He was sure he could see long straight canals, and he thought Martians must have dug them.',
        'Later telescopes, and spacecraft that flew to Mars, showed there were no canals at all, just a trick of the eye.',
        'But people have been telling stories about the Martians ever since.',
      ],
      fact: 'Mars looks red because its dust is a little bit rusty, like an old bicycle left out in the rain.',
      cameo: 'Just then, one of the Martians hopped past in a round glass helmet, and offered us a very small flag.',
      again: 'The Martians again! How are the canals? Lovely, I am sure.',
      about: [
        'The Martians are little visitors from stories about the planet Mars.',
        'People once said they lived on Mars, our red neighbour in space.',
        'Their stories began in 1895, when an astronomer thought he saw canals on Mars.',
      ],
      plural: true, traits: ['tiny', 'fix'], temper: 'kind', voice: { who: 'squeak', pitch: 1.5, rate: 1.1 },
    },
    {
      id: 'moonrabbit', name: 'The Moon Rabbit', short: 'the Moon Rabbit', where: 'The moon, in stories from China, Japan and Korea', first: 'Over two thousand years ago',
      habitats: ['moon', 'kitchen', 'spaceship'], size: 0.35, moves: 'hop',
      gasp: 'Goodness me! A rabbit, with a little wooden mallet and a great big bowl!',
      relation: 'That is the Moon Rabbit! Whenever I visit the moon, she makes me a rice cake, and I bring the tea.',
      history: [
        'In China, Japan and Korea, people say that a rabbit lives on the moon.',
        'Look at a full moon, and the dark patches look like a rabbit, busy with a bowl and a mallet.',
        'In Japan and Korea she is making rice cakes, and in China she is mixing a special medicine.',
        'In China, families tell her story at the Mid-Autumn Festival, and eat round moon cakes.',
      ],
      fact: 'In 2013, China sent a little rover to drive about on the moon, and named it Yutu, after the Moon Rabbit.',
      cameo: 'Just then, the Moon Rabbit hopped by with her little mallet, and gave everybody a warm rice cake.',
      again: 'The Moon Rabbit! Is that a rice cake? You really are too kind.',
      about: [
        'The Moon Rabbit is a rabbit that people see in the patterns on the full moon.',
        'Her stories are told in China, Japan and Korea.',
        'They are over two thousand years old.',
      ],
      plural: false, traits: ['tiny'], temper: 'kind', voice: { who: 'she', pitch: 1.2, rate: 1.0 },
    },
    {
      id: 'jackalope', name: 'The Jackalope', short: 'the jackalope', where: 'Douglas, Wyoming, and the Wild West', first: 'The 1930s',
      habitats: ['backyard', 'forest', 'mountain', 'zoo', 'desert', 'farm', 'fair'], size: 0.4, moves: 'hop',
      gasp: 'Crikey! A rabbit with antlers! A pair of proper antlers!',
      relation: 'That is the jackalope, a rabbit with antlers like a deer. We sing in the same choir. It sings high, and I sing very low, being big-boned.',
      history: [
        'Cowboys in the Wild West told stories of the jackalope, a jackrabbit with antlers like a deer.',
        'They said it could copy any voice, and would sing along to their songs around the campfire.',
        'In the 1930s, two brothers in Douglas, Wyoming, made a jackalope for a hotel, and it became famous.',
        'Douglas now calls itself the home of the jackalope, and it has a giant jackalope statue.',
      ],
      fact: 'The jackalope is said to sing best on stormy nights.',
      cameo: 'Just then, a jackalope hopped past with its little antlers, and sang us a song in a lovely high voice.',
      again: 'The jackalope! Have you been practising your singing, my friend?',
      about: [
        'The jackalope is said to be a jackrabbit with antlers like a deer.',
        'People say it lives in the Wild West, and most of all in Douglas, Wyoming.',
        'Its famous story began in the 1930s.',
      ],
      plural: false, traits: ['tiny', 'sing'], temper: 'shy', voice: { who: 'squeak', pitch: 1.3, rate: 1.1 },
    },
    {
      id: 'skunkape', name: 'The Skunk Ape', short: 'the Skunk Ape', where: 'The swamps of Florida', first: 'The 1970s',
      habitats: ['swamp', 'forest', 'backyard', 'beach', 'store', 'jungle', 'kitchen'], size: 1.25, moves: 'walk',
      gasp: '{Goodness|Phew|Oh dear}! What is that smell? And who is that large, hairy fellow behind your creature?',
      relation: "That is the Skunk Ape, Bigfoot's cousin from Florida. No relation to me. None at all. I smell of buttered crumpets, and he smells of old cheese.",
      history: [
        'In the warm, wet swamps of Florida, people tell of the Skunk Ape, a big hairy creature a lot like Bigfoot.',
        'It gets its name from its smell, which is said to be very strong indeed.',
        'In the year 2000, somebody sent the police in Sarasota, Florida, two photographs of a large hairy creature.',
        'The letter with them said the creature had been helping itself to apples left out in a backyard.',
      ],
      fact: 'Florida has a Skunk Ape Research Headquarters, where visitors can learn all about it.',
      cameo: 'Just then, the Skunk Ape ambled past, smelling ever so strongly of old cheese, and waved hello.',
      again: '{The Skunk Ape again|Ah, the Skunk Ape}! I knew you were coming by the smell, old chap. Only joking.',
      about: [
        'The Skunk Ape is said to be a big, hairy creature a lot like Bigfoot, with a very strong smell.',
        'People say it lives in the warm, wet swamps of Florida.',
        'People have told stories about it since the 1970s.',
      ],
      plural: false, traits: ['smell', 'strong', 'hide'], temper: 'grumpy', voice: { who: 'he', pitch: 0.68, rate: 0.88 },
    },
    {
      id: 'lovelandfrog', name: 'The Loveland Frog', short: 'the Loveland Frog', where: 'Loveland, Ohio', first: '1955',
      habitats: ['lake', 'swamp', 'backyard', 'jungle', 'fair'], size: 0.7, moves: 'hop',
      gasp: '{I say|Goodness|Well I never}! A frog, standing up on two legs, as tall as a child!',
      relation: 'That is the Loveland Frog. We do our morning exercises together, hopping along the river. Very good for the knees, especially big-boned knees.',
      history: [
        'In 1955, a man driving near Loveland, Ohio, said he saw three little frog-like people by the side of the road.',
        'In one telling, one of them held up a stick that gave off sparks, like a magic wand.',
        'In 1972, two police officers said they saw a frog about as tall as a child, standing on two legs near the Little Miami River.',
        'Years later, one of them said it might have been a big pet lizard that had wandered away from home.',
      ],
      fact: 'Real frogs cannot walk about on two legs, which makes the Loveland Frog very special indeed.',
      cameo: 'Just then, the Loveland Frog hopped past on two legs, gave a cheerful croak, and waved its little wand.',
      again: '{The Loveland Frog|Ah, the Loveland Frog}! Shall we do our hopping exercises, old friend?',
      about: [
        'The Loveland Frog is said to be a frog as tall as a child, standing up on two legs.',
        'People say it was seen near Loveland, a town in Ohio, by the Little Miami River.',
        'It was first reported in 1955.',
      ],
      plural: false, traits: ['swim', 'hide'], temper: 'shy', voice: { who: 'squeak', pitch: 1.2, rate: 1.0 },
    },
    {
      id: 'hodag', name: 'The Hodag', short: 'the Hodag', where: 'Rhinelander, Wisconsin', first: '1893',
      habitats: ['forest', 'lake', 'swamp', 'backyard', 'jungle', 'fair'], size: 0.6, moves: 'walk',
      gasp: 'Gracious me! Horns, spikes, and the biggest grin in the whole wide world!',
      relation: 'That is the Hodag! He grins all day long, so I taught him to brush his teeth twice a day. He is very proud of his smile.',
      history: [
        'In 1893, a man called Eugene Shepard in Rhinelander, Wisconsin, said he had found a creature called the Hodag.',
        'It had horns on its head, spikes all along its back, and a great big grin.',
        'A few years later he showed a Hodag at the county fair, but it was really a wooden model, worked with hidden wires.',
        'Rhinelander loves its Hodag so much that it has a big Hodag statue, and the school teams are called the Hodags.',
      ],
      fact: 'When scientists said they would come and look at it, Eugene Shepard owned up that the Hodag was a joke.',
      cameo: 'Just then, the Hodag trundled by with its horns and its spikes, and gave us its very biggest grin.',
      again: 'The Hodag! Have you been brushing those teeth twice a day, old fellow?',
      about: [
        'The Hodag is said to have horns, spikes all along its back and a great big grin.',
        'People say it lives near Rhinelander, a town in Wisconsin.',
        'It was first reported in 1893.',
      ],
      plural: false, traits: ['strong', 'smell'], temper: 'mischief', voice: { who: 'he', pitch: 0.9, rate: 1.0 },
    },
    {
      id: 'nightcrawlers', name: 'The Fresno Nightcrawlers', short: 'the Fresno Nightcrawlers', where: 'Fresno, California', first: '2007',
      habitats: ['backyard', 'forest', 'school', 'store', 'farm', 'airport'], size: 0.85, moves: 'walk',
      gasp: '{Well I never|Goodness me|I say}! Two little white figures, walking along like a pair of trousers out for a stroll!',
      relation: 'Those are the Fresno Nightcrawlers. We go for long walks at night. They do all the walking, and I do all the talking.',
      history: [
        'In 2007, a security camera in Fresno, California, filmed two small white figures walking across a lawn at night.',
        'They seemed to be all legs, with no arms and hardly any body at all.',
        'In 2011, another camera, in Yosemite National Park, filmed some more of them.',
        'Nobody knows what they are, but they do look like a pair of trousers out for a walk.',
      ],
      fact: 'They are called Nightcrawlers because they have only ever been seen at night.',
      cameo: 'Just then, two Fresno Nightcrawlers walked past on their long white legs, like a pair of trousers out for a stroll.',
      again: '{The Fresno Nightcrawlers again|Look, the Fresno Nightcrawlers}! Out for another stroll, I see.',
      about: [
        'The Fresno Nightcrawlers are said to be small white figures that are nearly all legs.',
        'They were filmed in Fresno and in Yosemite National Park, in California.',
        'The first film of them was made in 2007.',
      ],
      plural: true, traits: ['tall', 'hide'], temper: 'shy', voice: { who: 'squeak', pitch: 1.35, rate: 0.9 },
    },
    {
      id: 'kappa', name: 'The Kappa', short: 'the kappa', where: 'The rivers and ponds of Japan', first: 'Long ago',
      habitats: ['lake', 'swamp', 'bathtub', 'beach', 'castle', 'sea', 'kitchen'], size: 0.55, moves: 'walk',
      gasp: 'Goodness gracious! A little green fellow with a shell on his back and a dish on his head!',
      relation: 'That is a kappa, from Japan. Every time we meet, he bows to me and I bow back. We can be at it for hours. Marvellous manners.',
      history: [
        'In Japan, old stories tell of the kappa, a little river creature with a shell like a turtle and a beak like a bird.',
        'On top of its head is a dish full of water, which gives it its strength.',
        'If you bow to a kappa, it must bow back, and the water spills out of its dish.',
        'Kappas love cucumbers more than anything in the world.',
      ],
      fact: 'In Japan, a sushi roll with cucumber inside is called a kappa roll, after the kappa.',
      cameo: 'Just then, a kappa waddled by, bowed politely, and spilled a little water from the dish on his head.',
      again: 'A kappa! Do bow carefully, my friend, or you will spill your dish.',
      about: [
        'The kappa is a little river creature from stories in Japan, with a shell, a beak and a dish of water on its head.',
        'People say it lives in the rivers and ponds of Japan.',
        'Its stories are hundreds of years old.',
      ],
      plural: false, traits: ['swim', 'tiny'], temper: 'mischief', voice: { who: 'squeak', pitch: 1.25, rate: 1.05 },
    },
    {
      id: 'tsuchinoko', name: 'The Tsuchinoko', short: 'the tsuchinoko', where: 'The hills and fields of Japan', first: 'Long ago',
      habitats: ['forest', 'mountain', 'backyard', 'jungle'], size: 0.3, moves: 'hop',
      gasp: '{Heavens|Gosh|My word}! A little round snake, bouncing along like a ball!',
      relation: 'That is the tsuchinoko, from Japan. We play leapfrog together, and it always wins. It can jump much further than I can.',
      history: [
        'In Japan, people tell of the tsuchinoko, a short snake that is wide in the middle, like a bottle.',
        'It is said to jump a very long way, and some even say it can talk.',
        'Some towns in Japan have offered a big prize to anybody who can find a real one.',
        'Nobody has won the prize yet.',
      ],
      fact: 'Its name means child of the mallet, because it is shaped like a little wooden mallet.',
      cameo: 'Just then, a tsuchinoko bounced past, as round as a bottle, and hopped clean over a puddle.',
      again: '{The tsuchinoko|Why, the tsuchinoko}! Shall we have another game of leapfrog? You will win, of course.',
      about: [
        'The tsuchinoko is said to be a short, round snake, wide in the middle like a bottle.',
        'People say it lives in the hills and fields of Japan.',
        'Its stories are very old, and people still look for it today.',
      ],
      plural: false, traits: ['hide', 'tiny'], temper: 'shy', voice: { who: 'squeak', pitch: 1.3, rate: 1.05 },
    },
    {
      id: 'bodmin', name: 'The Beast of Bodmin Moor', short: 'the Beast of Bodmin', where: 'Bodmin Moor, in Cornwall, England', first: 'The 1970s',
      habitats: ['forest', 'mountain', 'zoo', 'backyard', 'farm', 'castle'], size: 0.55, moves: 'walk',
      gasp: '{By Jove|Gracious|My word}! A great big black cat, with glowing green eyes!',
      relation: 'That is the Beast of Bodmin, though really she is a great big shy cat. We take tea on the moor. She likes her milk without the tea.',
      history: [
        'On Bodmin Moor, in Cornwall, England, people have said for many years that they have seen a big black cat, like a panther.',
        'Lots of people have taken photographs and films of a large dark cat walking across the moor.',
        'In 1995, the British government looked into it, and said there was no proof of a big cat at all.',
        'But people on the moor still keep a lookout for her.',
      ],
      fact: 'In Britain, a big cat seen where no big cats should live is sometimes called an alien big cat.',
      cameo: 'Just then, the Beast of Bodmin padded past, a great big shy black cat, and purred hello.',
      again: '{The Beast of Bodmin|Why, the Beast of Bodmin}! More milk, my dear? No tea, I know.',
      about: [
        'The Beast of Bodmin is said to be a big black cat, like a panther.',
        'People say it roams Bodmin Moor, a wild open moor in Cornwall, in England.',
        'People have reported it since the 1970s.',
      ],
      plural: false, traits: ['hide', 'track'], temper: 'shy', voice: { who: 'she', pitch: 0.85, rate: 0.9 },
    },
    {
      id: 'gouger', name: 'The Sidehill Gouger', short: 'the sidehill gouger', where: 'The hills of North America, in lumberjack tales', first: 'Over a hundred years ago',
      habitats: ['mountain', 'forest', 'desert', 'farm'], size: 0.65, moves: 'walk',
      gasp: 'Goodness! A creature with longer legs on one side than the other!',
      relation: 'That is the sidehill gouger. We once walked round and round a hill together for three whole days, because it simply cannot turn round.',
      history: [
        'Lumberjacks in America told tall tales about the sidehill gouger around their campfires.',
        'Its legs are shorter on one side than the other, which is perfect for walking round a steep hill.',
        'But it can only go round the hill one way, because if it turns round, it topples over.',
        'Some say the gougers with short left legs and the gougers with short right legs can never meet.',
      ],
      fact: 'Some people say the little paths that run round steep hills were made by sidehill gougers.',
      cameo: 'Just then, a sidehill gouger trotted by, with short legs on one side and long legs on the other.',
      again: 'The sidehill gouger! Still going round the same way, I see.',
      about: [
        'The sidehill gouger is a creature of tall tales, with legs shorter on one side than the other.',
        'Lumberjacks said it lived on the steep hills of North America.',
        'Its tall tales are over a hundred years old.',
      ],
      plural: false, traits: ['dig'], temper: 'shy', voice: { who: 'he', pitch: 0.95, rate: 1.0 },
    },
    {
      id: 'hoopsnake', name: 'The Hoop Snake', short: 'the hoop snake', where: 'The farms and forests of America, and Australia', first: 'Pioneer days',
      habitats: ['forest', 'mountain', 'backyard', 'school', 'desert', 'farm'], size: 0.45, moves: 'roll',
      gasp: 'Great heavens! Something round is rolling along like a wheel, all by itself!',
      relation: 'That is the hoop snake. I gave it a gentle push down a hill once, and it sent me a postcard from three towns away.',
      history: [
        'Farmers and lumberjacks in America told tall tales about the hoop snake.',
        'It takes its tail in its mouth and rolls along like a hoop, faster than a horse can run.',
        'Some said the way to stop one was to hop right through the middle of the hoop.',
        'People in Australia tell stories about the hoop snake too.',
      ],
      fact: 'Real snakes cannot roll along like hoops, which makes the hoop snake a very clever snake indeed.',
      cameo: 'Just then, a hoop snake came rolling past like a wheel, with its tail in its mouth, and rolled away down the path.',
      again: 'The hoop snake again! And where are you rolling to today, old thing?',
      about: [
        'The hoop snake is a snake of tall tales that rolls along like a hoop.',
        'Farmers said it lived on the farms and in the forests of America, and in Australia.',
        'Its tall tales go back to pioneer days.',
      ],
      plural: false, traits: ['hide'], temper: 'mischief', voice: { who: 'squeak', pitch: 1.1, rate: 1.15 },
    },
    {
      id: 'furtrout', name: 'The Fur-Bearing Trout', short: 'the fur-bearing trout', where: 'The cold lakes of Canada and Montana', first: 'Long ago',
      habitats: ['lake', 'mountain', 'bathtub', 'sea', 'northpole', 'ship'], size: 0.4, moves: 'swim',
      gasp: 'Bless me! A fish, leaping out of the water in a fluffy fur coat!',
      relation: 'That is the fur-bearing trout. Every winter we compare coats. Its fur is very fine, and mine is a tweed jacket, of course.',
      history: [
        'Fishermen in Canada and Montana told tall tales about the fur-bearing trout.',
        'They said the lakes were so cold that the trout grew thick fur coats to keep warm.',
        'There is a fur-covered trout in a museum in Scotland, though somebody clever may have stuck the fur on.',
      ],
      fact: 'One old story says the trout grew their fur after a bottle of hair tonic fell into the lake.',
      cameo: 'Just then, a fur-bearing trout leapt out of the water in its fluffy coat, and splashed back in.',
      again: 'The fur-bearing trout! Your coat is looking very fine this year.',
      about: [
        'The fur-bearing trout is a fish of tall tales with a thick coat of fur.',
        'Fishermen said it lived in the cold lakes of Canada and Montana.',
        'Its tall tales are very old.',
      ],
      plural: false, traits: ['swim', 'cold'], temper: 'shy', voice: { who: 'squeak', pitch: 1.2, rate: 1.0 },
    },
    {
      id: 'teakettler', name: 'The Teakettler', short: 'the teakettler', where: 'The north woods of America, in lumberjack tales', first: 'The 1930s',
      habitats: ['forest', 'backyard', 'library', 'store', 'castle', 'northpole', 'treehouse', 'kitchen'], size: 0.3, moves: 'walk',
      gasp: 'Do I hear a kettle? A little creature, puffing steam and whistling!',
      relation: 'That is the teakettler, my dearest friend. It whistles whenever the tea is ready, which in my house is all day long.',
      history: [
        'Lumberjacks in the north woods of America told of the teakettler, a little creature a bit like a puppy.',
        'It walks backwards, and it whistles just like a kettle coming to the boil, with steam puffing out of its nose.',
        'Lots of lumberjacks said they had heard one, but hardly anybody ever saw one.',
        'Its story was written down in 1939, in a book of lumberjack tales called Fearsome Critters.',
      ],
      fact: 'Its whistle is said to sound just like a teakettle, which is how it got its name.',
      cameo: 'Just then, a teakettler trotted past backwards, whistling like a kettle, with little puffs of steam coming out of its nose.',
      again: 'The teakettler! Is the tea ready? It always is, when you are about.',
      about: [
        'The teakettler is a little creature of tall tales that whistles like a kettle.',
        'Lumberjacks said it lived in the north woods of America.',
        'Its story was written down in 1939.',
      ],
      plural: false, traits: ['loud', 'tiny'], temper: 'shy', voice: { who: 'squeak', pitch: 1.5, rate: 1.05 },
    },
    {
      id: 'dropbear', name: 'The Drop Bear', short: 'the drop bear', where: 'The gum trees of Australia', first: 'The 1980s',
      habitats: ['forest', 'zoo', 'backyard', 'jungle', 'treehouse'], size: 0.6, moves: 'drop',
      gasp: 'Crikey! Look up! Something furry is hanging from that branch!',
      relation: 'That is the drop bear, a cousin of the koala. It dropped in on me once, quite literally, and we have been friends ever since.',
      history: [
        'Australians love to tell visitors about the drop bear, a big cousin of the koala that drops out of trees.',
        'It is mostly a joke, and the visitors always look up, which makes everybody laugh.',
        'Some Australians say that speaking in an Australian accent, or putting toothpaste behind your ears, keeps drop bears away.',
        'The Australian Museum even made a page about it, with a pretend science name: Thylarctos plummetus.',
      ],
      fact: 'Real koalas sleep for up to twenty hours a day, so they hardly ever drop anything.',
      cameo: 'Just then, a drop bear dropped out of a tree, landed on its feet, and gave everybody a cuddle.',
      again: 'The drop bear! Do try to land a little more softly this time, old thing.',
      about: [
        'The drop bear is a pretend cousin of the koala that drops out of gum trees.',
        'Australians say it lives in the gum trees of Australia, mostly to tease visitors.',
        'It has been a favourite joke since the 1980s.',
      ],
      plural: false, traits: ['hide'], temper: 'mischief', voice: { who: 'he', pitch: 0.9, rate: 1.0 },
    },
    {
      id: 'batsquatch', name: 'Batsquatch', short: 'Batsquatch', where: 'Mount St Helens, Washington', first: '1994',
      habitats: ['mountain', 'forest', 'airport'], size: 1.5, moves: 'fly',
      gasp: 'Great Scott! A big hairy fellow, flying about on bat wings!',
      relation: 'That is Batsquatch! He has squatch in his name, but he is no relation. A different side of the family entirely. In fact, not family at all.',
      history: [
        'In 1994, a truck driver near Mount St Helens, in Washington State, said a very tall creature with great big wings landed on the road.',
        'He said it had purple-blue fur, yellow eyes, and wings like a bat.',
        'After a while, it flapped its wings and flew away over the trees.',
        'People call it Batsquatch, because it looks rather like Bigfoot with bat wings.',
      ],
      fact: 'Mount St Helens is a volcano, and it is said to be one of the places Batsquatch likes best.',
      cameo: 'Just then, Batsquatch flapped overhead on his great bat wings, and gave us a friendly wave.',
      again: 'Batsquatch again! Still no relation, I am pleased to say.',
      about: [
        'Batsquatch is said to be a big, hairy creature with wings like a bat.',
        'People say it flies near Mount St Helens, a volcano in Washington State.',
        'It was first reported in 1994.',
      ],
      plural: false, traits: ['fly', 'strong'], temper: 'kind', voice: { who: 'he', pitch: 0.7, rate: 0.9 },
    },
    {
      id: 'nordics', name: 'The Nordics', short: 'the Nordics', where: 'Outer space, and the California desert', first: '1952',
      habitats: ['desert', 'moon', 'spaceship', 'mountain', 'backyard', 'beach'], size: 1.3, moves: 'walk',
      gasp: '{Great galaxies|My stars|Good heavens}! A very tall visitor in a shiny silver suit, with long golden hair!',
      relation: 'Those are the Nordics, visitors from the stars. They are terribly polite, and they always wipe their space boots before coming in.',
      history: [
        'In 1952, a man called George Adamski said he met a visitor with long golden hair in the California desert.',
        'He said the visitor came from the planet Venus, and wanted everybody on Earth to live in peace.',
        'Later stories said visitors like him came from the Pleiades, a little cluster of stars also called the Seven Sisters.',
        'People call these tall, kind visitors from the stories the Nordics.',
      ],
      fact: 'Nobody could live on Venus: under its thick clouds it is hotter than any oven in a kitchen, hot enough to melt lead.',
      cameo: 'Just then, one of the Nordics strolled past in a shiny silver suit, and gave us a very polite wave.',
      again: '{The Nordics again|Ah, the Nordics}! Do come in, and mind your heads on the door frame.',
      about: [
        'The Nordics are visitors from UFO stories, said to be very tall people with long golden hair.',
        'In the stories they come from outer space, and their first story is from the California desert.',
        'That first story was told in 1952.',
      ],
      plural: true, traits: ['calm', 'talk'], temper: 'kind', voice: { who: 'she', pitch: 0.96, rate: 0.88 },
    },
    // ---- cryptids of the user's list, new in 2026-12 ----
    {
      id: 'chupacabra', name: 'The Chupacabra', short: 'the Chupacabra', plural: false, where: 'Puerto Rico, and the farms of the Americas', first: '1995',
      habitats: ['farm', 'desert', 'jungle', 'backyard', 'zoo', 'kitchen'], size: 0.7, moves: 'hop',
      about: [
        'The Chupacabra is said to be a small, spiny creature with big dark eyes that sneaks round farms at night.',
        'People say it lives in Puerto Rico, and on farms all over the Americas.',
        'The first stories about it were told in 1995.',
      ],
      gasp: '{Good heavens|Gracious me|I say}! Something spiny is creeping past the goat pen, behind your creature!',
      relation: 'That is the Chupacabra! A terrible sneak, but he means well. He once hid in my wellies for a whole afternoon.',
      history: [
        'In 1995, farmers in Puerto Rico said a strange little creature had been sneaking into their goat pens at night.',
        'A lady called Madelyne Tolentino said it stood on two legs, had spikes down its back, and hopped like a kangaroo.',
        'Its name is Spanish, and cabra is the Spanish word for a goat.',
        'Later, stories about it spread to farms in Mexico, in Texas and all over the Americas.',
      ],
      fact: 'Some of the chupacabras found in Texas turned out to be coyotes that had lost their fur to an itchy skin illness, poor things.',
      cameo: 'Just then, the Chupacabra hopped past on tiptoe, trying very hard not to be noticed.',
      again: '{The Chupacabra again|Ah, the Chupacabra}! Do keep out of my wellies, old fellow.',
      traits: ['hide', 'track'], temper: 'mischief', voice: { who: 'squeak', pitch: 1.25, rate: 1.08 },
    },
    {
      id: 'jerseydevil', name: 'The Jersey Devil', short: 'the Jersey Devil', plural: false, where: 'The Pine Barrens of New Jersey', first: 'The 1700s',
      habitats: ['forest', 'swamp', 'fair', 'castle', 'backyard', 'treehouse'], size: 1.1, moves: 'fly',
      about: [
        'The Jersey Devil is said to have a head like a horse, wings like a bat, hooves, and a long forked tail.',
        'People say it flies over the Pine Barrens, a great pine forest in New Jersey.',
        'People there have told its story for nearly three hundred years.',
      ],
      gasp: '{Crikey|Great Scott|Goodness}! Hooves, a forked tail and bat wings, flapping over the pines!',
      relation: 'Why, it is the Jersey Devil! A terrible show-off, and he screeches like a kettle. We play draughts by moonlight. He cheats.',
      history: [
        'The Pine Barrens of New Jersey are a huge forest of pine trees, sandy paths and cedar swamps.',
        'People there have told stories for nearly three hundred years about a winged creature that screeches in the night.',
        'In one week in January 1909, people all over New Jersey said they found strange hoof prints in the snow, even on rooftops.',
        'Some schools and shops closed for the day, because everybody was out looking for it.',
      ],
      fact: 'The Pine Barrens cover more than a million acres, which is about a fifth of the whole of New Jersey.',
      cameo: 'Just then, the Jersey Devil swooped over the trees with a great big screech, and waved a hoof.',
      again: '{The Jersey Devil again|Oh, it is the Jersey Devil}! Have you stopped cheating at draughts yet?',
      traits: ['fly', 'loud'], temper: 'mischief', voice: { who: 'he', pitch: 1.2, rate: 1.12 },
    },
    {
      id: 'deathworm', name: 'The Mongolian Death Worm', short: 'the Mongolian Death Worm', plural: false, where: 'The Gobi Desert, in Mongolia', first: 'Hundreds of years ago',
      habitats: ['desert', 'beach', 'zoo'], size: 0.45, moves: 'roll',
      about: [
        'The Mongolian Death Worm is said to be a big, plump, bright red worm, as long as a grown-up is tall.',
        'People say it lives under the sand of the Gobi Desert, in Mongolia.',
        'Herders in the Gobi have told stories about it for hundreds of years.',
      ],
      gasp: '{Jumping jellyfish|Heavens above|My word}! A great red worm is poking out of the sand!',
      relation: 'That is the Mongolian Death Worm. Quite grumpy in the heat, and he gives a little zap if you tickle him. We are on polite nodding terms.',
      history: [
        'Herders in Mongolia call it the olgoi-khorkhoi, a name that describes its long, plump shape.',
        'They say it sleeps under the sand, and comes out after the summer rain.',
        'Stories say it can give a zap from a distance, like an electric eel.',
        'Explorers have gone looking for it many times, but nobody has ever found one.',
      ],
      fact: 'The Gobi is a cold desert: in winter it gets colder than a freezer, and snow falls on the sand.',
      cameo: 'Just then, the Mongolian Death Worm wriggled out of the sand, gave a tiny zap, and wriggled back in.',
      again: '{The Mongolian Death Worm|Our wriggly friend, the Mongolian Death Worm}! No zapping, please. I have just combed my fur.',
      traits: ['dig', 'zap'], temper: 'grumpy', voice: { who: 'he', pitch: 0.72, rate: 0.86 },
    },
    {
      id: 'mokele', name: 'Mokele-mbembe', short: 'Mokele-mbembe', plural: false, where: 'The rivers and swamps of the Congo Basin, in Central Africa', first: 'Long ago',
      habitats: ['jungle', 'lake', 'swamp'], size: 1.4, moves: 'swim',
      about: [
        'Mokele-mbembe is said to be a huge river animal with a very long neck and a long tail, a bit like a dinosaur.',
        'People say it lives in the rivers and swamps of the Congo Basin, in Central Africa.',
        'People there have told of it for a very long time, and visitors began writing it down about a hundred years ago.',
      ],
      gasp: '{Good gracious|Great galloping galoshes|I say}! A long, long neck is rising out of the river!',
      relation: 'That is Mokele-mbembe, the gentle giant of the Congo rivers. Very shy, and she only eats plants. I once lent her my umbrella. It was rather small for her.',
      history: [
        'Its name comes from the Lingala language, and it is said to mean one who stops the flow of rivers.',
        'People say it is so big that it can block a whole river, and that it eats only plants.',
        'Explorers have searched for it since the early 1900s, deep in the swamps around Lake Tele.',
        'Nobody has found one yet, but the swamps are so huge that new animals are still being discovered there.',
      ],
      fact: 'The Congo River is the deepest river in the world: in places it is more than seven hundred feet deep.',
      cameo: 'Just then, Mokele-mbembe raised her long neck out of the river, blinked, and sank slowly back down.',
      again: '{Mokele-mbembe|My dear Mokele-mbembe}! Still keeping the river all to yourself, I see.',
      traits: ['swim', 'tall', 'strong'], temper: 'shy', voice: { who: 'she', pitch: 0.82, rate: 0.82 },
    },
    {
      id: 'bunyip', name: 'The Bunyip', short: 'the Bunyip', plural: false, where: 'The billabongs, swamps and rivers of Australia', first: 'Thousands of years ago',
      habitats: ['swamp', 'lake', 'beach'], size: 0.85, moves: 'swim',
      about: [
        'The Bunyip is a great water creature from the stories of Aboriginal Australian peoples.',
        'People say it lives in billabongs, the quiet pools beside rivers, and in swamps and creeks across Australia.',
        'Its stories are very old: they have been told in Australia for thousands of years.',
      ],
      gasp: '{Hush|Listen|Oh my}! A great booming call, from the reeds by the water.',
      relation: 'That is the Bunyip. In the stories of Aboriginal Australian peoples, it guards the deep water holes. I always greet it with great respect.',
      history: [
        'Different Aboriginal peoples tell different stories of the Bunyip, and they describe it in different ways.',
        'Many of the stories say it lives in deep water holes, and they teach children to stay safe and keep away from deep water.',
        'People say its great booming call can be heard at night, from the reeds.',
        'Some think the booming may be the call of the bittern, a shy bird that booms in Australian swamps.',
      ],
      fact: 'A billabong is a pool left behind when a river changes its course, and the word comes from an Aboriginal language.',
      cameo: 'Just then, the Bunyip gave a great booming call from the reeds, and the water rippled ever so gently.',
      again: 'The Bunyip! {We greet you with respect|Good day to you, guardian of the water holes}, and we shall stay well back from the deep water.',
      traits: ['swim', 'loud'], temper: 'shy', voice: { who: 'he', pitch: 0.66, rate: 0.82 },
    },
    {
      id: 'yowie', name: 'The Yowie', short: 'the Yowie', plural: false, where: 'The forests and mountains of eastern Australia', first: 'The 1800s',
      habitats: ['forest', 'mountain', 'jungle', 'backyard'], size: 1.4, moves: 'walk',
      about: [
        'The Yowie is said to be a tall, hairy giant who walks on two legs, rather like Bigfoot.',
        'People say it lives in the forests and mountains of eastern Australia, along the Great Dividing Range.',
        'People in Australia have told stories about it since the 1800s.',
      ],
      gasp: '{Strewth|My stars|By Jove}! A tall, hairy fellow is peeking out from behind a gum tree!',
      relation: 'That is the Yowie, Bigfoot\'s pen pal from Australia. No relation of mine either. Lovely chap. Calls everybody mate.',
      history: [
        'The Yowie is a tall, hairy creature of the forests of eastern Australia, said to have long arms and big feet.',
        'Settlers wrote about it in Australian newspapers in the 1800s, and people still say they see it today.',
        'Many sightings come from the Blue Mountains near Sydney, where the forest goes on for miles and miles.',
        'People say yowies are shy, and slip behind the gum trees whenever anybody comes near.',
      ],
      fact: 'The Blue Mountains look blue from far away because of a fine mist given off by their gum trees.',
      cameo: 'Just then, the Yowie strolled out from behind a gum tree, said g\'day, and strolled back again.',
      again: '{The Yowie|Our friend from Australia, the Yowie}! G\'day to you too, old mate.',
      traits: ['strong', 'hide', 'track'], temper: 'shy', voice: { who: 'he', pitch: 0.7, rate: 0.9 },
    },
    {
      id: 'mapinguari', name: 'The Mapinguari', short: 'the Mapinguari', plural: false, where: 'The Amazon rainforest of Brazil and Bolivia', first: 'Long ago',
      habitats: ['jungle', 'forest', 'swamp'], size: 1.5, moves: 'walk',
      about: [
        'The Mapinguari is said to be a huge, shaggy creature with long claws and a very strong smell.',
        'People say it lives deep in the Amazon rainforest, in Brazil and Bolivia.',
        'Peoples of the Amazon have told its stories for a very long time.',
      ],
      gasp: '{Phew|Goodness gracious|Oh my}! What a smell! And a huge shaggy shape among the trees!',
      relation: 'That is the Mapinguari, the great guardian of the Amazon forest in the stories of its peoples. It can be grumpy, so we are always very polite.',
      history: [
        'In the stories of peoples of the Amazon, the Mapinguari guards the deep forest.',
        'People say it is huge and shaggy, with long claws, and some say it has only one eye.',
        'They say you smell it long before you see it, because its smell is so strong.',
        'Some scientists wonder if the stories remember giant ground sloths, which lived in South America long ago.',
      ],
      fact: 'Giant ground sloths were as big as elephants, and they disappeared about ten thousand years ago.',
      cameo: 'Just then, the Mapinguari pushed through the leaves, sniffed the air, and gave a long, low grumble.',
      again: 'The Mapinguari! {Good day to you, guardian of the forest|We shall tread softly in your forest}, I promise.',
      traits: ['strong', 'smell'], temper: 'grumpy', voice: { who: 'he', pitch: 0.58, rate: 0.8 },
    },
    {
      id: 'ogopogo', name: 'Ogopogo', short: 'Ogopogo', plural: false, where: 'Okanagan Lake, in British Columbia, Canada', first: 'Long ago',
      habitats: ['lake', 'sea', 'beach', 'ship'], size: 0.85, moves: 'swim',
      about: [
        'Ogopogo is said to be a long, snake-like lake creature with humps along its back.',
        'People say it lives in Okanagan Lake, a long, deep lake in British Columbia, in Canada.',
        'The Syilx people have long told of a spirit of the lake, and the name Ogopogo was first used in the 1920s.',
      ],
      gasp: '{I say|Goodness|Look there}! A long row of humps is gliding along the lake!',
      relation: 'That is Ogopogo. The Syilx people of the Okanagan tell of a powerful spirit of this lake, so I always greet the water with respect.',
      history: [
        'The Syilx people of the Okanagan Valley have long told stories of a powerful spirit that lives in the lake.',
        'Long ago, people crossing the lake by canoe would offer a small gift to the water, for a safe crossing.',
        'In the 1920s, people began calling a long creature seen in the lake Ogopogo, a name taken from a funny song.',
        'People still say they see its humps gliding across the water on calm summer days.',
      ],
      fact: 'Okanagan Lake is about eighty miles long, and in places it is more than seven hundred feet deep.',
      cameo: 'Just then, Ogopogo glided past with a long row of humps, and was gone again under the water.',
      again: '{Ogopogo|Ah, Ogopogo}! {What a calm, bright day for the lake|The water is sparkling for you today}.',
      traits: ['swim', 'hide'], temper: 'shy', voice: { who: '', pitch: 0.8, rate: 0.85 },
    },
    {
      id: 'dover', name: 'The Dover Demon', short: 'the Dover Demon', plural: false, where: 'Dover, Massachusetts', first: '1977',
      habitats: ['backyard', 'forest', 'farm', 'school', 'library'], size: 0.6, moves: 'walk',
      about: [
        'The Dover Demon is said to be a small, thin creature with a big round head and huge glowing orange eyes.',
        'People say it was seen in Dover, a little town in Massachusetts.',
        'It was seen on two spring nights in 1977, and never again.',
      ],
      gasp: '{Oh my|Gosh|Well I never}! Two huge orange eyes, peeping over the stone wall!',
      relation: 'That is the Dover Demon. Dreadfully shy, and very polite. He once helped me look for my spectacles. They were on my head.',
      history: [
        'On a spring night in 1977, a young man called Bill Bartlett was driving home through Dover.',
        'He said he saw a little creature with a big head and glowing orange eyes, creeping along an old stone wall.',
        'Two more young people said they saw it too, before the week was out.',
        'Bill drew a picture of what he saw, and his drawing is how everybody knows what it looks like.',
      ],
      fact: 'Some people think the Dover visitor may have been a baby moose, seen by the light of a car at night.',
      cameo: 'Just then, the Dover Demon tiptoed along the stone wall, blinked his big orange eyes, and vanished.',
      again: '{The Dover Demon|Ah, our shy little friend, the Dover Demon}! Do sit down on the wall, old chap.',
      traits: ['tiny', 'dark', 'hide'], temper: 'shy', voice: { who: 'squeak', pitch: 1.5, rate: 0.95 },
    },
    {
      id: 'ahool', name: 'The Ahool', short: 'the Ahool', plural: false, where: 'The rainforests of Java, in Indonesia', first: '1925',
      habitats: ['jungle', 'forest', 'castle', 'treehouse', 'zoo'], size: 1.0, moves: 'fly',
      about: [
        'The Ahool is said to be a giant bat, with wings wider than a grown-up can stretch, and a face like a monkey.',
        'People say it lives in the rainforests of Java, an island of Indonesia.',
        'A naturalist first wrote about it in 1925.',
      ],
      gasp: '{Listen|Did you hear that|Goodness}! A great flapping, and a big ahool, ahool, from the trees!',
      relation: 'That is the Ahool! His name is the sound of his call. He is a little grumpy before supper. So am I.',
      history: [
        'In 1925, a naturalist called Ernst Bartels was exploring a waterfall in the mountains of Java.',
        'He said a huge bat flew right over his head, calling ahool, ahool, ahool.',
        'People say the Ahool lives near waterfalls, and comes out at night to look for fish in the rivers.',
        'Some think people may have seen a very big owl, or one of the giant fruit bats that live in Java.',
      ],
      fact: 'The biggest fruit bats of Java have wings that stretch about five feet from tip to tip.',
      cameo: 'Just then, the Ahool flapped over the treetops, calling ahool, ahool, and was gone.',
      again: '{The Ahool again|Why, the Ahool}! Have you had your supper, old fellow? You seem in a better mood.',
      traits: ['fly', 'loud', 'dark'], temper: 'grumpy', voice: { who: 'squeak', pitch: 1.15, rate: 1.0 },
    },
    {
      id: 'kongamato', name: 'The Kongamato', short: 'the Kongamato', plural: false, where: 'The rivers and swamps of Zambia, Angola and the Congo', first: '1923',
      habitats: ['swamp', 'jungle', 'lake', 'zoo'], size: 0.95, moves: 'fly',
      about: [
        'The Kongamato is said to be a big flying creature with leathery wings and a long, toothy beak.',
        'People say it flies over the rivers and swamps of Zambia, Angola and the Congo, in Africa.',
        'A traveller wrote about it in a book in 1923.',
      ],
      gasp: '{Look out|Good gracious|I say}! Something with leathery wings is swooping low over the river!',
      relation: 'That is the Kongamato! Its name is said to mean breaker of boats, so I never take my canoe out when it is about.',
      history: [
        'In 1923, a traveller called Frank Melland wrote a book about his time in Zambia.',
        'He said people there told him about the Kongamato, a flying creature that swooped over the swamps.',
        'When he showed them a picture of a pterosaur, a flying reptile from the time of the dinosaurs, they said that was it.',
        'Pterosaurs disappeared millions of years ago, so most scientists think people saw a big bird.',
      ],
      fact: 'The shoebill is a real bird of African swamps, as tall as a child, with a huge beak shaped like a shoe.',
      cameo: 'Just then, the Kongamato swooped low over the water, clacked its long beak, and flapped away.',
      again: '{The Kongamato|Our swooping friend, the Kongamato}! My canoe is safely in the shed, I promise.',
      traits: ['fly', 'loud'], temper: 'grumpy', voice: { who: 'he', pitch: 1.05, rate: 1.05 },
    },
    {
      id: 'nandibear', name: 'The Nandi Bear', short: 'the Nandi Bear', plural: false, where: 'The forests and grasslands of western Kenya', first: 'The early 1900s',
      habitats: ['jungle', 'forest', 'mountain', 'zoo'], size: 1.0, moves: 'walk',
      about: [
        'The Nandi Bear is said to be a big, shaggy animal with a sloping back, a bit like a bear and a bit like a hyena.',
        'People say it roams the forests and grasslands of western Kenya, in Africa.',
        'Visitors first wrote about it in the early 1900s.',
      ],
      gasp: '{Steady now|Careful|Gracious}! A big shaggy animal with a sloping back, far off in the grass!',
      relation: 'That is the Nandi Bear. A wild animal, not a pet, so we admire it from very far away. Respect, my dear assistant.',
      history: [
        'The Nandi people of western Kenya, and the visitors who came later, told of a big, shaggy animal in the forests.',
        'People said it was very strong and fierce, and best left well alone.',
        'No bears live in Africa today, so it has puzzled people for more than a hundred years.',
        'Some think people saw a big spotted hyena or a honey badger, or remember giant hyenas from long ago.',
      ],
      fact: 'A spotted hyena has a sloping back because its front legs are longer than its back legs.',
      cameo: 'Just then, the Nandi Bear lumbered across the far-off grass, and we kept very still until it had gone.',
      again: '{The Nandi Bear|Look, the Nandi Bear}, far away. We shall stay right here and let it go on its way.',
      traits: ['strong', 'track'], temper: 'wild', voice: { who: 'he', pitch: 0.6, rate: 0.85 },
    },
    {
      id: 'tatzelwurm', name: 'The Tatzelwurm', short: 'the Tatzelwurm', plural: false, where: 'The Alps of Switzerland, Austria, Germany and Italy', first: 'Hundreds of years ago',
      habitats: ['mountain', 'castle', 'northpole', 'forest'], size: 0.45, moves: 'walk',
      about: [
        'The Tatzelwurm is said to be a short, chubby lizard with a face like a cat and two little front legs.',
        'People say it lives among the rocks of the Alps, the great mountains of Switzerland, Austria, Germany and Italy.',
        'Mountain people have told stories about it for hundreds of years.',
      ],
      gasp: '{Hiss|Goodness|Great Scott}! A chubby little lizard with a cat\'s face, sunning itself on the rocks!',
      relation: 'That is the Tatzelwurm! A grumpy little fellow who hisses at everybody. He likes a sunny rock, a good nap, and nothing else.',
      history: [
        'Its name is German, and it means worm with paws.',
        'For hundreds of years, people in the Alps have said they saw it sunning itself on a rock, or hissing from a crack.',
        'Some say it has two legs and some say four, but everybody agrees it has a face like a cat.',
        'In 1934, a photographer in Switzerland said he had taken its picture, but nobody is sure it was real.',
      ],
      fact: 'The Alps stretch across eight countries, all the way from France to Slovenia.',
      cameo: 'Just then, the Tatzelwurm hissed at us from a sunny rock, then went straight back to sleep.',
      again: '{The Tatzelwurm|Oh, it is the Tatzelwurm}! Sorry to wake you, old chap. Do carry on napping.',
      traits: ['dig', 'hide'], temper: 'grumpy', voice: { who: 'squeak', pitch: 1.05, rate: 1.1 },
    },
    {
      id: 'thunderbird', name: 'The Thunderbird', short: 'the Thunderbird', plural: false, where: 'The skies over North America, in the stories of many First Nations', first: 'Thousands of years ago',
      habitats: ['mountain', 'sea', 'forest', 'lake'], size: 1.35, moves: 'fly',
      about: [
        'The Thunderbird is a mighty bird, bigger than any other, in the stories of many First Nations of North America.',
        'People say it lives high in the mountains, and in the skies above them.',
        'Its stories are very old, and they are still told today.',
      ],
      gasp: '{Listen|Hark|Oh my}! A rumble of thunder, and a mighty bird high above the mountains!',
      relation: 'That is the Thunderbird. In the stories of many First Nations it is a great and powerful being, so we watch it with wonder and respect.',
      history: [
        'Many First Nations of North America tell stories of the Thunderbird, and each nation tells them in its own way.',
        'In many of the stories, the beat of its great wings makes the thunder, and lightning flashes from its eyes.',
        'Peoples of the Pacific Northwest carve thunderbirds at the top of some of their totem poles.',
        'These stories belong to the peoples who tell them, and they are told with great respect.',
      ],
      fact: 'The biggest flying bird of North America today is the California condor: its wings stretch nearly ten feet.',
      cameo: 'Just then, thunder rumbled far away, and the Thunderbird soared high above the mountains.',
      again: 'The Thunderbird! {We watch it with wonder|What a sight}, soaring high above the mountains.',
      traits: ['fly', 'strong', 'loud'], temper: 'shy', voice: { who: 'he', pitch: 0.7, rate: 0.78 },
    },
    {
      id: 'orangpendek', name: 'Orang Pendek', short: 'Orang Pendek', plural: false, where: 'The rainforests of Sumatra, in Indonesia', first: 'The early 1900s',
      habitats: ['jungle', 'forest', 'zoo', 'treehouse'], size: 0.8, moves: 'walk',
      about: [
        'Orang Pendek is said to be a short, strong, hairy creature who walks on two legs, about as tall as a child.',
        'People say it lives in the rainforests of Sumatra, an island of Indonesia.',
        'People have told of it for at least a hundred years.',
      ],
      gasp: '{Gracious|My word|Shh}! Somebody short and hairy just walked across the path on two legs!',
      relation: 'That is Orang Pendek! Terribly shy, and quick on his feet. He beat me in a race once. I tripped over my own feet. They are very large.',
      history: [
        'Orang Pendek means short person in the Indonesian language.',
        'People who live near the Kerinci Seblat forest of Sumatra have long said they see a short, hairy creature walking upright.',
        'Visitors wrote about it in the early 1900s, and scientists have searched the forest with hidden cameras.',
        'Some think it may be a kind of ape that nobody has found yet, because the forest is so big.',
      ],
      fact: 'Sumatra is the only place in the world where tigers, elephants, rhinos and orangutans live in the same forests.',
      cameo: 'Just then, Orang Pendek dashed across the path on two legs, and vanished into the leaves.',
      again: '{Orang Pendek|Our speedy friend, Orang Pendek}! No racing today, please. My feet are still sore.',
      traits: ['tiny', 'hide', 'track'], temper: 'shy', voice: { who: 'squeak', pitch: 1.2, rate: 1.0 },
    },
    {
      id: 'almas', name: 'The Almas', short: 'the Almas', plural: true, where: 'The mountains of Central Asia, from the Caucasus to Mongolia', first: 'Hundreds of years ago',
      habitats: ['mountain', 'desert', 'northpole', 'forest'], size: 1.2, moves: 'walk',
      about: [
        'The Almas are said to be wild, hairy people who walk on two legs and live far away from towns.',
        'People say they live in the mountains of Central Asia, all the way from the Caucasus to Mongolia.',
        'Travellers have written about them for hundreds of years.',
      ],
      gasp: '{By Jove|Goodness|Look}! Hairy wild folk are watching us from the rocks!',
      relation: 'Those are the Almas! Shy mountain folk with long, shaggy hair. They taught me to climb. I still prefer the stairs.',
      history: [
        'Almas is a Mongolian word, and it is said to mean wild person.',
        'Travellers in the mountains of Mongolia and the Caucasus have written about wild, hairy folk for hundreds of years.',
        'An old Mongolian book of medicine has a picture of a wild, hairy person among its drawings of animals.',
        'People say the Almas are shy and gentle, and very good at keeping out of sight.',
      ],
      fact: 'The Caucasus mountains hold Mount Elbrus, which many people count as the highest mountain in Europe.',
      cameo: 'Just then, the Almas peeked down at us from the rocks, then quietly climbed away.',
      again: '{The Almas|Our mountain friends, the Almas}! Do come down for tea. I have the kettle on.',
      traits: ['cold', 'hide', 'track'], temper: 'shy', voice: { who: 'he', pitch: 0.85, rate: 0.9 },
    },
    {
      id: 'lizardman', name: 'The Lizard Man', short: 'the Lizard Man', plural: false, where: 'Scape Ore Swamp, near Bishopville, South Carolina', first: '1988',
      habitats: ['swamp', 'lake', 'forest', 'backyard', 'store'], size: 1.3, moves: 'walk',
      about: [
        'The Lizard Man is said to be a tall, green, scaly creature with red eyes and three fingers on each hand.',
        'People say he lives in Scape Ore Swamp, near the town of Bishopville, in South Carolina.',
        'He was first reported in the summer of 1988.',
      ],
      gasp: '{Goodness|My word|Great Scott}! A tall green fellow with red eyes, by the swamp!',
      relation: 'That is the Lizard Man! Rather grumpy, I am told, because people keep dropping litter in his swamp. Quite right too.',
      history: [
        'In the summer of 1988, a young man called Christopher Davis said he saw a tall green creature near Scape Ore Swamp.',
        'He said it was taller than a grown-up, with scaly skin, glowing red eyes and three fingers on each hand.',
        'Lots of people came to look for the Lizard Man that summer, and the swamp became famous.',
        'People bought Lizard Man T-shirts, and visitors still come to see the swamp where he was seen.',
      ],
      fact: 'The swamps of South Carolina are home to real frogs, turtles and snakes, and even alligators.',
      cameo: 'Just then, the Lizard Man waded out of the swamp, picked up a bit of litter, and gave us a nod.',
      again: '{The Lizard Man|Ah, the Lizard Man}! I have brought a bin bag. Shall we tidy your swamp together?',
      traits: ['swim', 'strong', 'dark'], temper: 'grumpy', voice: { who: 'he', pitch: 0.8, rate: 0.92 },
    },
    // ---- visitors of UFO stories, new in 2026-12 ----
    {
      id: 'reptilians', name: 'The Reptilians', short: 'the Reptilians', plural: true, where: 'Outer space, in UFO stories', first: 'The 1960s',
      habitats: ['spaceship', 'moon', 'desert', 'fair', 'castle'], size: 1.25, moves: 'walk',
      about: [
        'The Reptilians are visitors from UFO stories, said to look like tall, scaly lizards that walk on two legs.',
        'In the stories they come from outer space, and some say they can change their shape.',
        'People have told stories about them since the 1960s.',
      ],
      gasp: '{Goodness|I say|Well I never}! A tall, scaly visitor, and he keeps changing colour!',
      relation: 'Those are the Reptilians, the great tricksters of UFO stories. They love dressing up as other people. I am never quite sure who I am talking to.',
      history: [
        'In UFO stories from the 1960s onwards, some visitors from space are said to look like tall, scaly lizards.',
        'Storytellers say the Reptilians can change their shape and dress up as anybody at all, which makes them great tricksters.',
        'Nobody has ever found any real proof of them, so they are just stories.',
      ],
      fact: 'Real chameleons can change their colour, to warm up, to cool down, and to show how they feel.',
      cameo: 'Just then, one of the Reptilians tiptoed past pretending to be a hat stand, and gave us a wink.',
      again: '{The Reptilians|Is that one of the Reptilians}? Or is it my cousin? Oh, I can never tell.',
      traits: ['change', 'hide'], temper: 'mischief', voice: { who: 'he', pitch: 0.9, rate: 1.05 },
    },
    {
      id: 'mantis', name: 'The Mantis Beings', short: 'the Mantis Beings', plural: true, where: 'Outer space, in UFO stories', first: 'The 1980s',
      habitats: ['spaceship', 'moon', 'desert', 'farm', 'airport'], size: 1.5, moves: 'walk',
      about: [
        'The Mantis Beings are visitors from UFO stories, said to look like very tall praying mantises.',
        'In the stories they come from outer space on great ships, and nobody knows their home.',
        'People began telling stories about them in the 1980s.',
      ],
      gasp: '{Good heavens|My word|I say}! A very tall green visitor, with arms folded like a praying mantis!',
      relation: 'Those are the Mantis Beings. Ever so clever, and a little bossy. They like everything just so. My messy desk makes them twitch.',
      history: [
        'In some UFO stories, people say they met very tall visitors that looked like praying mantises.',
        'The stories say they are clever and serious, and that they are in charge of the little Greys.',
        'Nobody agrees where they come from, and there is no proof of them at all, so they are just stories.',
      ],
      fact: 'A real praying mantis can turn its head to look over its shoulder, which most insects cannot do.',
      cameo: 'Just then, one of the Mantis Beings stalked past on long thin legs, tidying everything as it went.',
      again: '{The Mantis Beings|Ah, the Mantis Beings}! Do not mind my desk. I am getting round to it.',
      traits: ['tall', 'fix'], temper: 'grumpy', voice: { who: '', pitch: 0.8, rate: 0.82 },
    },
    {
      id: 'pleiadians', name: 'The Pleiadians', short: 'the Pleiadians', plural: true, where: 'The Pleiades, a cluster of stars, in New Age stories', first: 'The 1970s',
      habitats: ['spaceship', 'moon', 'mountain', 'beach', 'library', 'sea'], size: 1.25, moves: 'hover',
      about: [
        'The Pleiadians are kind, glowing visitors from stories, said to look very like people.',
        'People say they come from the Pleiades, a little cluster of stars you can see in the winter sky.',
        'Stories about them began in the 1970s.',
      ],
      gasp: '{Twinkle twinkle|Good gracious|Oh my}! A gentle visitor, glowing softly like starlight!',
      relation: 'Those are the Pleiadians, gentle visitors from the stories. They are terribly kind, and they always bring a little starlight with them.',
      history: [
        'In the 1970s, a man in Switzerland said he had met visitors from the Pleiades, a cluster of stars.',
        'Since then, many people have told stories of the Pleiadians as kind, wise visitors who want everybody to get along.',
        'There is no proof that anybody lives near the Pleiades, so these are stories, but the stars themselves are real.',
      ],
      fact: 'The Pleiades are real young, hot, blue stars, and on a dark night you can count six or seven of them.',
      cameo: 'Just then, one of the Pleiadians floated past in a soft cloud of starlight, and smiled.',
      again: '{The Pleiadians|Our starlit friends, the Pleiadians}! How lovely. You always brighten up the room.',
      traits: ['calm', 'glow'], temper: 'kind', voice: { who: 'she', pitch: 1.05, rate: 0.86 },
    },
    {
      id: 'arcturians', name: 'The Arcturians', short: 'the Arcturians', plural: true, where: 'The star Arcturus, in New Age stories', first: 'The 1990s',
      habitats: ['spaceship', 'moon', 'mountain', 'school', 'library'], size: 0.9, moves: 'hover',
      about: [
        'The Arcturians are gentle visitors from stories, said to be small and slender, with big, kind eyes.',
        'People say they come from near Arcturus, one of the brightest stars in the night sky.',
        'Most stories about them have been told since the 1990s.',
      ],
      gasp: '{Goodness|My stars|Oh my}! A small, gentle visitor with big kind eyes and a soft blue glow!',
      relation: 'Those are the Arcturians! In the stories they are healers. They once mended my sore paw with a little hum. At least, it felt better.',
      history: [
        'In some modern stories, people say that gentle visitors called the Arcturians come from near the star Arcturus.',
        'The stories say they are healers and teachers, who are kind to everybody.',
        'There is no proof that anybody lives near Arcturus, but the star is real, and you can see it on a clear night.',
      ],
      fact: 'Arcturus is a giant orange star, about twenty-five times wider than our Sun.',
      cameo: 'Just then, one of the Arcturians floated by, humming a gentle tune, and everybody felt a little calmer.',
      again: '{The Arcturians|Our gentle friends, the Arcturians}! My paw is much better, thank you.',
      traits: ['calm', 'talk'], temper: 'kind', voice: { who: 'squeak', pitch: 1.12, rate: 0.82 },
    },
    {
      id: 'sirians', name: 'The Sirians', short: 'the Sirians', plural: true, where: 'The star Sirius, in New Age stories', first: 'The twentieth century',
      habitats: ['sea', 'ship', 'beach', 'spaceship', 'bathtub'], size: 1.0, moves: 'swim',
      about: [
        'The Sirians are visitors from stories, told of in many ways: like people, like cats, or as swimmers.',
        'People say they come from near Sirius, the brightest star in the whole night sky.',
        'People have told stories about them since the twentieth century.',
      ],
      gasp: '{Splish splash|Good gracious|I say}! A shining blue visitor, swimming through the waves!',
      relation: 'Those are the Sirians! Some stories say they look like cats, and some say they love the sea. These ones do both. They purr under water.',
      history: [
        'Sirius is the brightest star in the night sky, and in some modern stories, visitors called the Sirians come from near it.',
        'Different stories describe them in different ways: some like people, some like cats, and some as swimmers of great oceans.',
        'There is no proof of anybody living near Sirius, so these are stories, but Sirius really does shine brightly every winter.',
      ],
      fact: 'Sirius is also called the Dog Star, because it belongs to a group of stars called the Great Dog.',
      cameo: 'Just then, one of the Sirians swam past through the waves, purring like a happy cat.',
      again: '{The Sirians|Our swimming friends, the Sirians}! Did you bring your towel this time?',
      traits: ['swim', 'talk'], temper: 'kind', voice: { who: 'she', pitch: 1.0, rate: 0.9 },
    },
    {
      id: 'andromedans', name: 'The Andromedans', short: 'the Andromedans', plural: true, where: 'The Andromeda Galaxy, in New Age stories', first: 'The twentieth century',
      habitats: ['spaceship', 'moon', 'mountain', 'library', 'castle'], size: 1.35, moves: 'hover',
      about: [
        'The Andromedans are visitors from stories, said to be tall, wise and very, very old.',
        'People say they come from the Andromeda Galaxy, the nearest big galaxy to our own.',
        'People have told stories about them since the twentieth century.',
      ],
      gasp: '{My stars|Great galaxies|Goodness}! A very tall visitor, robed in a swirl of stars!',
      relation: 'Those are the Andromedans. Ancient and wise, and they speak ever so slowly. One of them began a sentence last Tuesday. I am still waiting for the end.',
      history: [
        'In some stories, people say very old, wise visitors come from the Andromeda Galaxy.',
        'Different stories describe them differently, but they are always said to be gentle and kind.',
        'There is no proof of any visitors, but the Andromeda Galaxy is real, and it is full of stars.',
      ],
      fact: 'The Andromeda Galaxy is the farthest thing you can see with just your eyes: its light set off over two million years ago.',
      cameo: 'Just then, one of the Andromedans drifted past, said hello very slowly, and smiled.',
      again: '{The Andromedans|Our wise friends, the Andromedans}! Do finish your sentence from last time. I am all ears.',
      traits: ['calm', 'beam'], temper: 'kind', voice: { who: 'he', pitch: 0.85, rate: 0.78 },
    },
    {
      id: 'anunnaki', name: 'The Anunnaki', short: 'the Anunnaki', plural: true, where: 'Ancient Mesopotamia, mostly in what is now Iraq', first: 'Over four thousand years ago',
      habitats: ['desert', 'castle', 'library', 'mountain', 'spaceship'], size: 1.4, moves: 'walk',
      about: [
        'The Anunnaki were gods in the stories of the people of ancient Mesopotamia.',
        'Their stories come from Mesopotamia, the land between two rivers, mostly in what is now Iraq.',
        'Their stories were written down on tablets of clay over four thousand years ago.',
      ],
      gasp: '{Goodness|My word|Good gracious}! Tall visitors in long robes, holding tablets of clay!',
      relation: 'Those are the Anunnaki, from the very oldest stories in my library. I always ask them to read me a clay tablet. Rather heavy books.',
      history: [
        'The people of ancient Mesopotamia wrote stories about the Anunnaki on tablets of clay.',
        'In 1976, a writer imagined that the Anunnaki were really visitors from a planet he called Nibiru.',
        'Astronomers have looked very carefully, and there is no planet Nibiru, so that part is only a story.',
        'The people of Mesopotamia were brilliant: they built great cities, and invented one of the first kinds of writing.',
      ],
      fact: 'The people of Mesopotamia counted in sixties, and that is why an hour has sixty minutes.',
      cameo: 'Just then, the Anunnaki strolled past carrying a great clay tablet, and nodded very grandly.',
      again: '{The Anunnaki|Ah, the Anunnaki}! Have you brought another clay tablet for my library?',
      traits: ['tall', 'talk'], temper: 'kind', voice: { who: 'he', pitch: 0.78, rate: 0.8 },
    },
  ];

  // Their list is the cast. These were here before it and are no longer dealt anywhere (not in a photograph, not
  // to the Quest); they stay so that an old casebook, a cabinet or a save that met one still shows it.
  const RETIRED = ['melonheads', 'martians', 'moonrabbit', 'jackalope', 'hodag', 'kappa', 'gouger', 'hoopsnake', 'furtrout', 'teakettler', 'dropbear', 'batsquatch'];
  /** What a friend can do to calm a situation or solve a problem: the Quest's encounters use these. */
  const TRAITS = {
    fly: 'carries over gaps, and looks from above', swim: 'crosses water, and dives', strong: 'lifts, pushes and holds firm',
    dark: 'sees in the dark', glow: 'lights the way', tiny: 'squeezes through small gaps', tall: 'reaches high places',
    hide: 'sneaks about unseen', track: 'follows footprints and sniffs things out', cold: 'is fine in snow and ice', dig: 'burrows',
    zap: 'is electric', calm: 'has a soothing voice and a gentle mind', talk: 'understands animals and visitors', beam: 'lifts heavy things from afar',
    sing: 'has a song that charms', paws: 'has clever hands for latches, knots and locks', fix: 'mends machines',
    loud: 'has a great call that carries far', smell: 'has a stink that clears the path, or a nose that finds', change: 'changes shape',
  };
  /** How each one meets a child: kind (a friend from the start), shy (needs a gentle approach), grumpy (needs a way to
   *  calm it), mischief (a troublemaker who can be won over), wild (an animal to respect and get past safely, never a helper). */
  const TEMPERS = ['kind', 'shy', 'grumpy', 'mischief', 'wild'];
  /** The Quest's two helpers who are not cryptids, with their traits too. */
  const OTHERS = {
    robodad: { traits: ['fix', 'strong', 'glow', 'zap'], temper: 'kind', voice: { who: 'robot', pitch: 0.2, rate: 1.05 } },
    raccoon: { traits: ['paws', 'tiny', 'hide'], temper: 'mischief', voice: { who: 'squeak', pitch: 1.4, rate: 1.1 } },
  };

  const byId = id => LIST.find(f => f.id === id) || null;
  /** Whether a friend is dealt today: on the list, and drawn. */
  const dealt = f => !!f && !RETIRED.includes(f.id) && !!ART[f.id];
  /** The cast as it is dealt (every friend on the list that has its drawing), in order. */
  const active = () => LIST.filter(dealt);

  /** A friend for a discovery made at a place: one that lives there, one not met yet first. Only the cast is dealt. */
  function pick(rng, placeKey, met) {
    const roll = typeof rng === 'function' ? rng : Math.random;
    const seen = new Set(met instanceof Set ? [...met] : (Array.isArray(met) ? met : []));
    const cast = active();
    const here = cast.filter(f => f.habitats.includes(placeKey));
    const pool = here.length ? here : cast.filter(f => f.habitats.includes('backyard'));      // a place none of them lives: one that visits backyards
    const fresh = pool.filter(f => !seen.has(f.id));
    const from = fresh.length ? fresh : pool;
    return from[Math.min(from.length - 1, Math.floor(roll() * from.length))] || null;
  }

  /** One way of saying a line that has its choices in it ({a|b}): by chance, or the first way where vary.js is not loaded. */
  function oneWay(text) {
    const V = (typeof window !== 'undefined' && window.Vary) || null;
    if (V && V.pick) return V.pick(text);
    let out = String(text == null ? '' : text), was = '';
    while (out !== was) { was = out; out = out.replace(/\{([^{}|]*)\|[^{}]*\}/, '$1'); }
    return out;
  }
  /** A few sentences written as one string, one by one. */
  const sentencesOf = text => String(text || '').split(/(?<=[.!?])\s+(?=[A-Z])/).map(x => x.trim()).filter(Boolean);
  /** Who it is, where it is said to be found, and when (three short lines for a small child): a list of lines, or one
   *  string of them. */
  const aboutOf = f => (Array.isArray(f.about) ? f.about.filter(x => typeof x === 'string') : sentencesOf(f.about));
  /** His lines for a meeting, in order. The first time: his greeting, who it is to him, who it is, where and when (for
   *  a small child), its story (for a reader), and a fact; again: his greeting, his hello, and the fact.
   *  opts: { reader: false } leaves the story out; { say(line) } says each line one of its ways (a player's own memory
   *  of what was heard, Vary.fresh), else each is said a way picked by chance. */
  function says(id, again, opts) {
    const f = byId(id);
    if (!f) return [];
    const o = opts || {}, way = typeof o.say === 'function' ? o.say : oneWay;
    const all = again ? [f.gasp, f.again, f.fact] : [f.gasp, f.relation].concat(aboutOf(f), o.reader === false ? [] : f.history, [f.fact]);
    return all.map(line => way(line));
  }
  /** Every line a friend can be given, as written (with its choices): for making ahead, and for the tests. */
  function lines(id) {
    const f = byId(id);
    return f ? [f.gasp, f.relation].concat(aboutOf(f), f.history, [f.fact, f.cameo, f.again]) : [];
  }
  /** A friend's card: its name; where and when; who it is, where and when for a small child (about); and more for a reader. */
  function card(id) {
    const f = byId(id);
    return f ? { id: f.id, name: f.name, where: f.where, first: f.first, about: aboutOf(f).slice(), more: f.history.concat([f.fact]) } : null;
  }

  // ---- how they are drawn ------------------------------------------------------------------------
  // Each is drawn in a box 100 high with the middle of its feet (or its waterline) at 0, 0: up is
  // minus. `w` is how wide the box is. In a silhouette every body colour is the one dark shape of a
  // blurry photograph; what gives off light (glowing eyes, steam, sparks, splashes) still does.
  const TAU = Math.PI * 2;
  const SIL = 'rgba(24,19,15,0.94)';
  let SCALE = 1;                                       // pixels to a unit of the box, while one is drawn

  function oval(c, fill, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, Math.abs(rx)), Math.max(0.1, Math.abs(ry)), rot || 0, 0, TAU); c.fillStyle = fill; c.fill(); }
  function line(c, stroke, w, pts) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.strokeStyle = stroke; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
  }
  function poly(c, fill, pts) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); c.fillStyle = fill; c.fill(); }
  /** A furry oval: its edge in little points. */
  function fuzz(c, fill, x, y, rx, ry, n, d, rot) {
    const r = rot || 0, cos = Math.cos(r), sin = Math.sin(r);
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = i / n * TAU, m = i % 2 ? 1 - d : 1 + d * 0.3;
      const px = Math.cos(a) * rx * m, py = Math.sin(a) * ry * m;
      const X = x + px * cos - py * sin, Y = y + px * sin + py * cos;
      if (i) c.lineTo(X, Y); else c.moveTo(X, Y);
    }
    c.closePath(); c.fillStyle = fill; c.fill();
  }
  function smile(c, stroke, x, y, w, deep, lw) { c.beginPath(); c.moveTo(x - w / 2, y); c.quadraticCurveTo(x, y + deep, x + w / 2, y); c.strokeStyle = stroke; c.lineWidth = lw || 1; c.lineCap = 'round'; c.stroke(); }
  /** Something that gives off light: a soft glow round it. */
  function glow(c, color, x, y, rx, ry) {
    c.save(); c.shadowColor = color; c.shadowBlur = Math.max(2, Math.max(rx, ry || rx) * SCALE * 2.2); oval(c, color, x, y, rx, ry || rx); c.restore();
  }
  /** A friendly eye: white, a pupil looking a little to one side, and a shine. */
  function eye(c, x, y, r, look) {
    const lx = (look || 0) * r * 0.3;
    oval(c, '#ffffff', x, y, r, r);
    oval(c, '#1d1510', x + lx, y + r * 0.08, r * 0.55, r * 0.6);
    oval(c, '#ffffff', x + lx - r * 0.2, y - r * 0.22, r * 0.2, r * 0.2);
  }
  function star(c, color, x, y, r) {
    c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, rr = i % 2 ? r * 0.38 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); c.fillStyle = color; c.fill();
  }

  // id: { w: how wide, bg: [top, bottom] behind its portrait, draw(c, t, S, K) }; K(colour) is the colour, or the dark of a silhouette
  const ART = {
    bigfoot: {
      w: 70, bg: ['#bfdcb8', '#46734a'],
      draw(c, t, S, K) {
        const p = t * 2.6, sw = Math.sin(p), bob = Math.abs(Math.cos(p)) * 1.6;
        const fur = K('#5a3b22'), far = K('#462c19');
        c.translate(0, -bob);
        line(c, far, 13, [[-8, -50], [-10 - sw * 2, -27], [-10 - sw * 4, -7]]);
        oval(c, far, -12 - sw * 4, -4, 9, 4.5);
        line(c, fur, 13, [[8, -50], [10 + sw * 2, -27], [10 + sw * 4, -7]]);
        oval(c, fur, 12 + sw * 4, -4, 9, 4.5);
        c.beginPath(); c.moveTo(-14, -46);
        c.bezierCurveTo(-20, -58, -26, -72, -24, -82);
        c.bezierCurveTo(-18, -90, 18, -90, 24, -82);
        c.bezierCurveTo(26, -72, 20, -58, 14, -46);
        c.closePath(); c.fillStyle = fur; c.fill();
        [-1, 1].forEach(side => {
          line(c, fur, 10, [[side * 22, -80], [side * 28 + sw * side * -2, -62], [side * 27 - sw * side * 5, -43]]);
          oval(c, fur, side * 27 - sw * side * 5, -40, 5, 6);
        });
        [[-20, -79, 8, 7], [20, -79, 8, 7], [-13, -49, 8, 5], [13, -49, 8, 5]].forEach(([x, y, rx, ry]) => fuzz(c, fur, x, y, rx, ry, 14, 0.3));
        [-1, 1].forEach(side => fuzz(c, fur, side * 28 + sw * side * -2, -62, 6.5, 5, 12, 0.3));
        c.beginPath(); c.moveTo(-10, -83); c.quadraticCurveTo(-10, -95, -2, -100); c.lineTo(2, -100); c.quadraticCurveTo(10, -95, 10, -83); c.closePath(); c.fillStyle = fur; c.fill();
        if (!S) {
          c.strokeStyle = '#7b5535'; c.lineWidth = 1.2;
          [[-14, -72], [-6, -64], [4, -74], [10, -60], [-12, -56], [14, -70], [0, -54]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2, y + 5); c.stroke(); });
          oval(c, '#a47c58', 0, -89, 6.6, 7);
          eye(c, -2.7, -91, 1.8, 0); eye(c, 2.7, -91, 1.8, 0);
          oval(c, '#3a2112', 0, -88, 1.5, 1);
          smile(c, '#3a2112', 0, -85.6, 4.6, 2, 0.9);
        }
      },
    },
    yeti: {
      w: 72, bg: ['#e4f1fc', '#9db8d4'],
      draw(c, t, S, K) {
        const fur = K('#eef2f7'), shade = K('#c3d0dd'), wave = Math.sin(t * 5) * 0.35, breathe = Math.sin(t * 1.6) * 0.8;
        fuzz(c, shade, -11, -15, 9, 14, 14, 0.14);
        fuzz(c, shade, 11, -15, 9, 14, 14, 0.14);
        oval(c, shade, -13, -3, 12, 4.5); oval(c, shade, 13, -3, 12, 4.5);
        c.save(); c.translate(-23, -62); c.rotate(0.25); fuzz(c, fur, 0, 14, 7, 18, 14, 0.16); c.restore();
        fuzz(c, fur, 0, -48 - breathe, 26, 32, 30, 0.08);
        c.save(); c.translate(22, -66); c.rotate(-2.3 + wave); fuzz(c, fur, 0, 14, 7, 17, 14, 0.16); c.restore();
        fuzz(c, fur, 0, -82 - breathe, 16, 15, 24, 0.1);
        if (!S) {
          oval(c, '#8fa4b9', 0, -79 - breathe, 10.5, 9);
          eye(c, -4.2, -82 - breathe, 2.3, 0); eye(c, 4.2, -82 - breathe, 2.3, 0);
          oval(c, '#4a5a6b', 0, -78.5 - breathe, 1.8, 1.2);
          c.beginPath(); c.moveTo(-5, -75.5 - breathe); c.quadraticCurveTo(0, -70 - breathe, 5, -75.5 - breathe); c.closePath(); c.fillStyle = '#7a3646'; c.fill();
          c.strokeStyle = '#b9c7d6'; c.lineWidth = 1.1;
          [[-14, -50], [-6, -40], [8, -52], [14, -36], [0, -28]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2, y + 5); c.stroke(); });
        }
      },
    },
    nessie: {
      w: 150, bg: ['#cfe8f4', '#3d7fa6'],
      draw(c, t, S, K) {
        const skin = K('#3e8a57'), back = K('#2f6e45'), bob = Math.sin(t * 1.5) * 2.5;
        [[8, 13, 15], [32, 11, 12], [54, 8, 8]].forEach(([x, r, hgt], i) => {
          c.beginPath(); c.ellipse(x, 0, r, Math.max(1, hgt + bob * (i % 2 ? -0.6 : 0.6)), 0, Math.PI, TAU); c.closePath(); c.fillStyle = i ? back : skin; c.fill();
        });
        c.beginPath(); c.moveTo(62, 0); c.quadraticCurveTo(70, -6 + bob, 68, -13 + bob); c.quadraticCurveTo(64, -6, 58, 0); c.closePath(); c.fillStyle = back; c.fill();
        c.beginPath();
        c.moveTo(-30, 0);
        c.bezierCurveTo(-26, -40, -30, -64, -50, -84 + bob);
        c.lineTo(-58, -78 + bob);
        c.bezierCurveTo(-42, -60, -40, -36, -48, 0);
        c.closePath(); c.fillStyle = skin; c.fill();
        oval(c, skin, -59, -85 + bob, 12, 7.5, 0.12);
        c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.6;
        [[-39, 12], [8, 16], [32, 13], [54, 10], [64, 7]].forEach(([x, r]) => { c.beginPath(); c.ellipse(x, 0.5, r, 2.2, 0, 0, Math.PI); c.stroke(); });
        if (!S) {
          [[2, -8], [10, -11], [28, -6], [36, -8], [50, -4]].forEach(([x, y]) => oval(c, '#6fb27c', x, y, 1.8, 1.4));
          eye(c, -61, -88 + bob, 2.4, -1);
          oval(c, '#22442f', -69, -86 + bob, 0.9, 0.7);
          smile(c, '#22442f', -64, -82 + bob, 5, 1.6, 0.9);
          c.save(); c.translate(-37, -34);
          poly(c, '#c0392b', [[0, 0], [-8, -5], [-8, 5]]); poly(c, '#c0392b', [[0, 0], [8, -5], [8, 5]]);
          c.strokeStyle = '#1e6b3a'; c.lineWidth = 1; [[-6, -4, -6, 4], [6, -4, 6, 4], [-8, 0, 8, 0]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); });
          oval(c, '#962d22', 0, 0, 1.8, 1.8);
          c.restore();
        }
      },
    },
    champ: {
      w: 142, bg: ['#d3ecf6', '#457fa0'],
      draw(c, t, S, K) {
        const skin = K('#5b6e4f'), back = K('#48593d'), mane = K('#33402b'), bob = Math.sin(t * 1.3 + 1) * 2.4;
        [[-56, 10, 11], [-32, 12, 13], [-8, 10, 10]].forEach(([x, r, hgt], i) => {
          c.beginPath(); c.ellipse(x, 0, r, Math.max(1, hgt + bob * (i % 2 ? 0.6 : -0.6)), 0, Math.PI, TAU); c.closePath(); c.fillStyle = i === 1 ? skin : back; c.fill();
        });
        c.beginPath(); c.moveTo(22, 0);
        c.bezierCurveTo(18, -36, 26, -60, 40, -78 + bob);
        c.lineTo(51, -73 + bob);
        c.bezierCurveTo(36, -58, 34, -34, 38, 0);
        c.closePath(); c.fillStyle = skin; c.fill();
        oval(c, skin, 52, -79 + bob, 14, 7.6, -0.18);
        poly(c, skin, [[42, -84 + bob], [44, -93 + bob], [48, -85 + bob]]);
        c.strokeStyle = mane; c.lineWidth = 2.2; c.lineCap = 'round';
        for (let i = 0; i < 7; i++) { const y = -74 + i * 7 + bob * (1 - i / 7), x = 38 - i * 2.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 5, y + 2); c.stroke(); }
        c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.6;
        [[-56, 12], [-32, 14], [-8, 12], [30, 12]].forEach(([x, r]) => { c.beginPath(); c.ellipse(x, 0.5, r, 2.2, 0, 0, Math.PI); c.stroke(); });
        if (!S) {
          eye(c, 53, -82 + bob, 2.3, 1);
          oval(c, '#22301b', 64, -79 + bob, 0.9, 0.7);
          smile(c, '#22301b', 59, -76 + bob, 5, 1.5, 0.9);
          c.save(); c.translate(48, -86 + bob); c.rotate(-0.18);
          c.beginPath(); c.ellipse(0, 0, 8, 5.5, 0, Math.PI, TAU); c.closePath(); c.fillStyle = '#c62828'; c.fill();
          c.beginPath(); c.ellipse(9, 0, 7, 1.8, 0, 0, TAU); c.fill();
          oval(c, '#ffffff', 0, -3, 2.2, 1.6);
          c.restore();
        }
      },
    },
    mothman: {
      w: 126, bg: ['#3b4170', '#14172c'],
      draw(c, t, S, K) {
        const body = K('#4f463f'), wing = K('#615549'), flap = Math.sin(t * 6), hover = Math.sin(t * 2.2) * 2;
        c.translate(0, -5 + hover);
        [-1, 1].forEach(side => {
          c.save(); c.scale(side * (0.82 + 0.18 * Math.cos(t * 6)), 1);
          c.beginPath(); c.moveTo(6, -70);
          c.quadraticCurveTo(28, -92 - flap * 3, 60, -86 - flap * 5);
          c.quadraticCurveTo(48, -64, 57, -44);
          c.quadraticCurveTo(34, -40, 8, -48);
          c.closePath(); c.fillStyle = wing; c.fill();
          if (!S) {
            oval(c, '#c98a4c', 38, -68, 8, 6); oval(c, '#3b2a1d', 38, -68, 4, 3); oval(c, '#f1d9a8', 37, -69, 1.2, 1);
            c.strokeStyle = '#7a6b5b'; c.lineWidth = 1; c.beginPath(); c.moveTo(8, -60); c.quadraticCurveTo(30, -60, 50, -50); c.stroke();
          }
          c.restore();
        });
        line(c, body, 3.5, [[-5, -30], [-6, -3]]); line(c, body, 3.5, [[5, -30], [6, -3]]);
        oval(c, body, -7, -2, 3.5, 1.6); oval(c, body, 7, -2, 3.5, 1.6);
        fuzz(c, body, 0, -56, 12, 30, 26, 0.06);
        c.strokeStyle = body; c.lineWidth = 1.6;
        [-1, 1].forEach(side => {
          c.beginPath(); c.moveTo(side * 4, -84); c.quadraticCurveTo(side * 8, -92, side * 15, -93); c.stroke();
          for (let i = 1; i < 4; i++) { const x = side * (4 + i * 2.8), y = -86 - i * 2.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + side * 2, y - 2.4); c.stroke(); }
        });
        if (S) { glow(c, '#ff2a2a', -5.5, -73, 4, 3.2); glow(c, '#ff2a2a', 5.5, -73, 4, 3.2); }
        else {
          oval(c, '#7a1c1c', -5.5, -73, 4.6, 3.8); oval(c, '#7a1c1c', 5.5, -73, 4.6, 3.8);
          oval(c, '#e53935', -5.5, -73, 3.8, 3.1); oval(c, '#e53935', 5.5, -73, 3.8, 3.1);
          oval(c, '#ffcdd2', -6.6, -74.2, 1.1, 0.9); oval(c, '#ffcdd2', 4.4, -74.2, 1.1, 0.9);
          smile(c, '#2b231e', 0, -65, 5, 1.8, 1);
        }
      },
    },
    melonheads: {
      w: 66, bg: ['#cfe6bd', '#4b7a3e'],
      draw(c, t, S, K) {
        const skin = K('#e3ecce'), cloth = K('#6c5f93');
        c.rotate(Math.sin(t * 2) * 0.04);
        line(c, skin, 4.6, [[-5, -16], [-6, -3]]); line(c, skin, 4.6, [[5, -16], [6, -3]]);
        oval(c, skin, -7, -2, 4, 2); oval(c, skin, 7, -2, 4, 2);
        poly(c, cloth, [[-10, -35], [10, -35], [13, -14], [-13, -14]]);
        line(c, skin, 3.6, [[-9, -32], [-16, -21]]);
        line(c, skin, 3.6, [[9, -32], [17, -26]]);
        line(c, K('#5d4037'), 1.2, [[18, -26], [19, -20]]);
        glow(c, '#ffd54f', 19, -17, 3.4, 4);
        oval(c, skin, 0, -62, 29, 27);
        if (!S) {
          c.strokeStyle = '#a9c98a'; c.lineWidth = 2.2;
          [-2, -1, 0, 1, 2].forEach(i => { c.beginPath(); c.moveTo(i * 8, -88.5); c.quadraticCurveTo(i * 13, -62, i * 8, -35.5); c.stroke(); });
          const look = Math.sin(t * 0.7) > 0 ? 1 : -1;
          eye(c, -10, -63, 5.6, look); eye(c, 10, -63, 5.6, look);
          oval(c, '#f4a9a8', -17, -54, 3.4, 2); oval(c, '#f4a9a8', 17, -54, 3.4, 2);
          smile(c, '#5a4a3a', 0, -51, 7, 2.6, 1.2);
          poly(c, '#4e4373', [[-3, -35], [3, -35], [0, -31]]);
        }
      },
    },
    greys: {
      w: 76, bg: ['#232a5c', '#5b3f7c'],
      draw(c, t, S, K) {
        const skin = K('#b7bfc7');
        c.save(); c.translate(24, -91 + Math.sin(t * 2) * 1.6);
        oval(c, K('#8c96a1'), 0, 0, 13, 3.6);
        c.beginPath(); c.ellipse(0, -2, 6, 5, 0, Math.PI, TAU); c.closePath(); c.fillStyle = S ? SIL : 'rgba(190,225,245,0.92)'; c.fill();
        for (let i = -2; i <= 2; i++) oval(c, (Math.floor(t * 4) + i) % 2 ? '#ffe066' : '#ff8a65', i * 5, 0.6, 1.1, 1.1);
        c.restore();
        line(c, skin, 3, [[-4, -20], [-5, -3]]); line(c, skin, 3, [[4, -20], [5, -3]]);
        oval(c, skin, -6, -2, 3, 1.5); oval(c, skin, 6, -2, 3, 1.5);
        oval(c, skin, 0, -34, 8, 16);
        line(c, skin, 2.6, [[-7, -44], [-12, -32], [-14, -22]]);
        c.save(); c.translate(7, -44); c.rotate(-2.4 + Math.sin(t * 4) * 0.3); line(c, skin, 2.6, [[0, 0], [0, 12], [1, 21]]);
        line(c, skin, 1.2, [[1, 21], [3, 25]]); line(c, skin, 1.2, [[1, 21], [-1, 25]]); line(c, skin, 1.2, [[1, 21], [1, 26]]);
        c.restore();
        c.beginPath(); c.moveTo(0, -52);
        c.bezierCurveTo(-8, -54, -17, -66, -16, -76);
        c.bezierCurveTo(-15, -90, 15, -90, 16, -76);
        c.bezierCurveTo(17, -66, 8, -54, 0, -52);
        c.closePath(); c.fillStyle = skin; c.fill();
        const black = S ? 'rgba(0,0,0,0.75)' : '#0d0d10';
        c.save(); c.translate(-7, -71); c.rotate(0.45); oval(c, black, 0, 0, 6.5, 3.6); c.restore();
        c.save(); c.translate(7, -71); c.rotate(-0.45); oval(c, black, 0, 0, 6.5, 3.6); c.restore();
        if (!S) {
          oval(c, '#ffffff', -8.5, -72.5, 1.3, 0.9); oval(c, '#ffffff', 5.5, -72.5, 1.3, 0.9);
          smile(c, '#59626b', 0, -58, 3.2, 1, 0.8);
        }
      },
    },
    nordics: {
      w: 64, bg: ['#1b2f5e', '#7aa2d6'],
      draw(c, t, S, K) {
        const skin = K('#f1d3b8'), suit = K('#cfd8dc'), hair = K('#f2c94c'), boot = K('#78909c');
        c.translate(0, Math.sin(t * 1.4) * 0.6);
        line(c, suit, 6.4, [[-5, -44], [-6, -5]]); line(c, suit, 6.4, [[5, -44], [6, -5]]);          // legs in the suit
        oval(c, boot, -7, -3, 5, 2.4); oval(c, boot, 7, -3, 5, 2.4);
        c.beginPath(); c.moveTo(-11, -76); c.quadraticCurveTo(0, -80, 11, -76); c.lineTo(9, -42); c.lineTo(-9, -42); c.closePath();
        c.fillStyle = suit; c.fill();                                                                // a one-piece suit
        if (!S) line(c, '#f4f8fa', 2, [[-5, -73], [-4, -46]]);
        c.fillStyle = K('#90a4ae'); c.fillRect(-9.5, -51, 19, 3.6);
        if (S) glow(c, '#80deea', 0, -49.2, 2.2, 2.2); else oval(c, '#80deea', 0, -49.2, 2.4, 2.2);   // the belt's light
        line(c, suit, 4.4, [[-10, -74], [-14, -58], [-13, -44]]); oval(c, skin, -13, -42, 2.8, 2.8);
        c.save(); c.translate(10, -74); c.rotate(-2.5 + Math.sin(t * 3) * 0.28);                     // a polite wave
        line(c, suit, 4.4, [[0, 0], [0, 13], [1, 22]]); oval(c, skin, 1, 24, 2.8, 2.8); c.restore();
        line(c, skin, 4.6, [[0, -77], [0, -81]]);
        c.beginPath(); c.moveTo(-9.5, -92); c.quadraticCurveTo(-14, -80, -11.5, -70); c.lineTo(11.5, -70);
        c.quadraticCurveTo(14, -80, 9.5, -92); c.closePath(); c.fillStyle = hair; c.fill();           // long golden hair
        oval(c, skin, 0, -88, 8.2, 9.6);
        c.beginPath(); c.ellipse(0, -92, 9.6, 7.4, 0, Math.PI, TAU); c.closePath(); c.fillStyle = hair; c.fill();
        if (!S) {
          oval(c, '#ffffff', -3.2, -88, 2, 1.5); oval(c, '#ffffff', 3.2, -88, 2, 1.5);
          oval(c, '#1e88e5', -3.2, -88, 1.1, 1.1); oval(c, '#1e88e5', 3.2, -88, 1.1, 1.1);
          oval(c, '#f4a9a8', -5.4, -84.4, 1.6, 1); oval(c, '#f4a9a8', 5.4, -84.4, 1.6, 1);
          smile(c, '#a1665e', 0, -83.2, 3, 1.2, 0.9);
        } else { glow(c, '#90caf9', -3.2, -88, 1, 1); glow(c, '#90caf9', 3.2, -88, 1, 1); }
      },
    },
    littlemen: {
      w: 70, bg: ['#1c2b4c', '#3e5a3b'],
      draw(c, t, S, K) {
        const skin = K('#c7cfd6'), lift = (Math.sin(t * 1.8) + 1) * 4, float = Math.sin(t * 2.4) * 1.5;
        c.translate(0, -3 + float);
        line(c, skin, 4, [[-4, -24], [-5, -4]]); line(c, skin, 4, [[4, -24], [5, -4]]);
        oval(c, skin, 0, -38, 9, 15);
        [-1, 1].forEach(side => {
          line(c, skin, 3.4, [[side * 8, -48], [side * 14, -30 - lift], [side * 16, -12 - lift * 2]]);
          [-1, 0, 1].forEach(f => line(c, skin, 1.4, [[side * 16, -12 - lift * 2], [side * 16 + f * 2, -8 - lift * 2]]));
          poly(c, skin, [[side * 11, -71], [side * 33, -86], [side * 13, -60]]);
        });
        oval(c, skin, 0, -66, 14, 13);
        if (S) { glow(c, '#ffe14d', -5.5, -67, 4.2, 4); glow(c, '#ffe14d', 5.5, -67, 4.2, 4); }
        else {
          poly(c, '#e9a0a8', [[-14, -70], [-28, -82], [-14, -63]]); poly(c, '#e9a0a8', [[14, -70], [28, -82], [14, -63]]);
          c.strokeStyle = '#eef3f7'; c.lineWidth = 1.4;
          c.beginPath(); c.arc(-3, -70, 8, 3.6, 4.4); c.stroke();
          c.beginPath(); c.arc(-2, -40, 6, 3.4, 4.3); c.stroke();
          oval(c, '#ffd54f', -5.5, -67, 4.3, 4.1); oval(c, '#ffd54f', 5.5, -67, 4.3, 4.1);
          oval(c, '#3a2a10', -5.5, -66.6, 1.8, 2.2); oval(c, '#3a2a10', 5.5, -66.6, 1.8, 2.2);
          oval(c, '#ffffff', -6.4, -68, 0.9, 0.9); oval(c, '#ffffff', 4.6, -68, 0.9, 0.9);
          smile(c, '#5b646c', 0, -59, 5, 1.8, 1);
        }
      },
    },
    flatwoods: {
      w: 64, bg: ['#2c2452', '#1b3a2b'],
      draw(c, t, S, K) {
        const hood = K('#262a33'), body = K('#2c3038'), skirt = K('#3d7a48');
        c.translate(0, -6 + Math.sin(t * 2) * 3);
        if (!S) oval(c, 'rgba(190,255,190,0.22)', 0, 2, 22, 4);
        poly(c, skirt, [[-10, -46], [10, -46], [22, -4], [-22, -4]]);
        if (!S) { c.strokeStyle = '#2d5f37'; c.lineWidth = 1; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * 2.6, -46); c.lineTo(i * 6, -4); c.stroke(); } }
        oval(c, body, 0, -50, 11, 7);
        [-1, 1].forEach(side => {
          line(c, body, 2.6, [[side * 10, -50], [side * 17, -42], [side * 19, -36]]);
          [-1, 0, 1].forEach(f => line(c, body, 1.1, [[side * 19, -36], [side * 19 + f * 1.6, -32]]));
        });
        c.beginPath(); c.moveTo(0, -100);
        c.bezierCurveTo(-6, -92, -26, -84, -24, -72);
        c.bezierCurveTo(-23, -64, -12, -62, -6, -66);
        c.lineTo(-4, -57); c.lineTo(4, -57); c.lineTo(6, -66);
        c.bezierCurveTo(12, -62, 23, -64, 24, -72);
        c.bezierCurveTo(26, -84, 6, -92, 0, -100);
        c.closePath(); c.fillStyle = hood; c.fill();
        oval(c, S ? SIL : '#c9473a', 0, -72, 9, 9.5);
        if (S) { glow(c, '#d8ff63', -3.6, -73, 2.4, 2.2); glow(c, '#d8ff63', 3.6, -73, 2.4, 2.2); }
        else {
          oval(c, '#d8ff63', -3.6, -73, 2.5, 2.3); oval(c, '#d8ff63', 3.6, -73, 2.5, 2.3);
          oval(c, '#33401a', -3.4, -72.6, 1, 1.2); oval(c, '#33401a', 3.8, -72.6, 1, 1.2);
          smile(c, '#7a2018', 0, -68, 4, 1.6, 0.9);
        }
      },
    },
    martians: {
      w: 58, bg: ['#f2b285', '#9c3f26'],
      draw(c, t, S, K) {
        const skin = K('#74c95c'), suit = K('#c3cad2'), boot = K('#8a939e'), hop = Math.abs(Math.sin(t * 3)) * 5, wave = Math.sin(t * 5) * 2;
        c.translate(0, -hop);
        line(c, suit, 6, [[-5, -22], [-6, -7]]); line(c, suit, 6, [[5, -22], [6, -7]]);
        oval(c, boot, -7, -4, 5, 3); oval(c, boot, 7, -4, 5, 3);
        oval(c, suit, 0, -32, 12, 14);
        if (!S) { c.fillStyle = '#f2c94c'; c.fillRect(-11, -29, 22, 3); }
        line(c, suit, 4.5, [[-11, -38], [-18, -28]]);
        line(c, suit, 4.5, [[11, -38], [18, -46]]);
        line(c, K('#8d6e63'), 1.3, [[18, -46], [18, -68]]);
        poly(c, S ? SIL : '#e53935', [[18, -68], [30, -65 + wave], [18, -59]]);
        oval(c, skin, 0, -60, 12, 11);
        line(c, skin, 1.6, [[-5, -69], [-9, -77]]); line(c, skin, 1.6, [[5, -69], [9, -77]]);
        oval(c, skin, -9, -78, 2.2, 2.2); oval(c, skin, 9, -78, 2.2, 2.2);
        c.beginPath(); c.arc(0, -62, 19, 0, TAU); c.fillStyle = S ? 'rgba(24,19,15,0.25)' : 'rgba(200,235,255,0.22)'; c.fill();
        c.strokeStyle = S ? SIL : 'rgba(255,255,255,0.8)'; c.lineWidth = 1.5; c.stroke();
        if (!S) {
          eye(c, -4.6, -61, 3.2, 0); eye(c, 4.6, -61, 3.2, 0);
          smile(c, '#2e6b22', 0, -55, 6, 2.4, 1.1);
          c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, -62, 15, 3.7, 4.4); c.stroke();
        }
      },
    },
    moonrabbit: {
      w: 78, bg: ['#0f1236', '#2d3163'],
      draw(c, t, S, K) {
        const fur = K('#f3f0e8'), wood = K('#8a6440'), pound = Math.abs(Math.sin(t * 2.6)), ang = 0.59 - pound * 1.4;
        poly(c, wood, [[14, -24], [42, -24], [38, -7], [18, -7]]);
        c.fillStyle = wood; c.fillRect(22, -7, 12, 7);
        oval(c, S ? SIL : '#fbfaf5', 28, -24, 11, 3.6);
        oval(c, fur, -8, -34, 15, 21);
        oval(c, fur, -14, -3, 9, 3.5); oval(c, fur, 0, -3, 9, 3.5);
        fuzz(c, fur, -23, -26, 5, 5, 10, 0.2);
        [[-9, -70, -0.28], [-1, -71, 0.12]].forEach(([x, y, r]) => {
          c.save(); c.translate(x, y); c.rotate(r); oval(c, fur, 0, -14, 4.6, 15); if (!S) oval(c, '#f4b6c2', 0, -14, 2.2, 11); c.restore();
        });
        oval(c, fur, -4, -62, 11, 10);
        line(c, fur, 4, [[-2, -46], [4, -40]]);
        c.save(); c.translate(4, -40); c.rotate(ang); line(c, wood, 2.6, [[0, 0], [25, 0]]); c.fillStyle = wood; c.fillRect(23, -5, 7, 10); c.restore();
        if (!S) {
          oval(c, '#2a1d14', 0, -64, 1.7, 2); oval(c, '#ffffff', -0.5, -64.8, 0.6, 0.6);
          oval(c, '#f48fb1', 6.6, -60, 1.5, 1.1);
          smile(c, '#7a5b4b', 4.5, -57.5, 3.4, 1.4, 0.8);
          oval(c, '#f8c9d3', 1, -58, 2.2, 1.4);
        }
      },
    },
    jackalope: {
      w: 62, bg: ['#f7dba6', '#c27b3e'],
      draw(c, t, S, K) {
        const fur = K('#b98f5d'), ant = K('#7b5b3a'), hop = Math.abs(Math.sin(t * 2.4)) * 8;
        c.translate(0, -hop);
        oval(c, fur, -10, -3, 12, 4);
        oval(c, fur, -6, -20, 17, 14);
        if (!S) oval(c, '#ead8b8', -2, -16, 9, 8);
        fuzz(c, K('#f4efe6'), -22, -24, 5, 5, 10, 0.2);
        line(c, fur, 4, [[6, -14], [9, -4]]);
        oval(c, fur, 10, -36, 9, 8);
        [[6, -42, -0.5], [9, -43, -0.25]].forEach(([x, y, r]) => { c.save(); c.translate(x, y); c.rotate(r); oval(c, fur, 0, -10, 3.2, 11); if (!S) oval(c, '#e8b4a0', 0, -10, 1.4, 8); c.restore(); });
        const antler = (x0, y0, s) => {
          line(c, ant, 2.6, [[x0, y0], [x0 + 4 * s, y0 - 14], [x0 + 2 * s, y0 - 30]]);
          line(c, ant, 2, [[x0 + 3 * s, y0 - 10], [x0 + 12 * s, y0 - 18]]);
          line(c, ant, 2, [[x0 + 3.4 * s, y0 - 21], [x0 + 11 * s, y0 - 29]]);
          line(c, ant, 1.8, [[x0 + 2.4 * s, y0 - 27], [x0 - 4 * s, y0 - 35]]);
        };
        antler(9, -43, -1); antler(14, -43, 1);
        if (!S) {
          oval(c, '#2a1d14', 13, -38, 1.8, 2); oval(c, '#ffffff', 12.5, -38.8, 0.6, 0.6);
          oval(c, '#f48fb1', 18.6, -35, 1.4, 1.1);
          smile(c, '#5b4030', 16, -32.5, 3.4, 1.4, 0.8);
          c.fillStyle = '#5c6bc0'; c.font = '11px serif'; c.textAlign = 'center'; c.fillText('♪', 26, -52 + Math.sin(t * 3) * 2);
        }
      },
    },
    skunkape: {
      w: 70, bg: ['#d2e3ad', '#53713a'],
      draw(c, t, S, K) {
        const fur = K('#7a4a29'), far = K('#5a351c'), p = t * 2.2, sw = Math.sin(p);
        const stink = S ? 'rgba(170,220,110,0.55)' : '#9ccc65';
        c.strokeStyle = stink; c.lineWidth = 1.6; c.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const y0 = -66 - ((t * 12 + i * 6) % 16), x0 = -16 + i * 9;
          c.beginPath(); c.moveTo(x0, y0);
          for (let k = 1; k <= 8; k++) c.lineTo(x0 + Math.sin(k * 1.2 + t * 3) * 2.4, y0 - k * 2);
          c.stroke();
        }
        line(c, far, 10, [[-6, -60], [-12, -36], [-12 + sw * 3, -7]]);
        oval(c, far, -12 + sw * 3, -4, 5, 4);
        line(c, far, 11, [[-10, -36], [-12 - sw * 4, -18], [-14 - sw * 6, -5]]);
        oval(c, far, -12 - sw * 6, -3, 8, 3.6);
        oval(c, fur, -2, -50, 22, 24, -0.35);
        line(c, fur, 12, [[2, -34], [4 + sw * 4, -18], [6 + sw * 6, -5]]);
        oval(c, fur, 9 + sw * 6, -3, 9, 4);
        oval(c, fur, 16, -70, 11, 10);
        line(c, fur, 10, [[12, -62], [20, -38], [22 - sw * 3, -9]]);
        oval(c, fur, 22 - sw * 3, -5, 5, 4);
        if (!S) {
          oval(c, '#c08a5e', 19, -68, 7.5, 6.5);
          eye(c, 16.5, -70.5, 1.9, 1); eye(c, 21.5, -70.5, 1.9, 1);
          oval(c, '#3a2112', 20, -67, 1.6, 1);
          smile(c, '#3a2112', 19.5, -64.6, 4, 1.6, 0.9);
          c.strokeStyle = '#9b6a44'; c.lineWidth = 1.1;
          [[-12, -58], [-4, -44], [4, -56], [-14, -42]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2, y + 5); c.stroke(); });
        }
      },
    },
    lovelandfrog: {
      w: 64, bg: ['#c6e6cf', '#3d7c61'],
      draw(c, t, S, K) {
        const skin = K('#4f9d46'), wood = K('#5d4037');
        [-1, 1].forEach(side => {
          line(c, skin, 6.5, [[side * 7, -24], [side * 20, -16], [side * 12, -5]]);
          poly(c, skin, [[side * 21, -1], [side * 4, -1], [side * 9, -4], [side * 12, -7]]);
        });
        oval(c, skin, 0, -36, 16, 20);
        oval(c, skin, 0, -26, 18, 11);
        if (!S) oval(c, '#cfe7a4', 0, -33, 10, 15);
        line(c, skin, 4, [[-13, -48], [-19, -36]]);
        [-0.6, 0, 0.6].forEach(a => line(c, skin, 1.8, [[-19, -36], [-19 + Math.sin(a) * 5, -36 + Math.cos(a) * 5]]));
        line(c, skin, 4, [[13, -48], [20, -58]]);
        oval(c, skin, 0, -58, 19, 9.5);
        oval(c, skin, -16, -61, 6, 5.6); oval(c, skin, 16, -61, 6, 5.6);
        if (S) { oval(c, 'rgba(255,245,190,0.7)', -16.5, -61.5, 2.2, 1.8); oval(c, 'rgba(255,245,190,0.7)', 16.5, -61.5, 2.2, 1.8); }     // (a frog's eyes shine back at a camera)
        line(c, wood, 2, [[20, -58], [28, -78]]);
        for (let i = 0; i < 4; i++) {
          const a = t * 3 + i * 1.6, tw = 0.6 + 0.4 * Math.sin(t * 7 + i * 2);
          star(c, '#ffe066', 28 + Math.cos(a) * 6.5, -80 + Math.sin(a) * 6.5, 2.6 * tw);
        }
        glow(c, '#fff3a0', 28, -79, 1.6, 1.6);
        if (!S) {
          eye(c, -16, -61.5, 4.4, -0.6); eye(c, 16, -61.5, 4.4, 0.6);
          smile(c, '#2e5f28', 0, -57, 20, 4, 1.4);
          oval(c, '#f4a9a8', -14, -55, 2.6, 1.5); oval(c, '#f4a9a8', 14, -55, 2.6, 1.5);
        }
      },
    },
    hodag: {
      w: 116, bg: ['#d2e9c4', '#3d6a39'],
      draw(c, t, S, K) {
        const skin = K('#2e5a39'), dark = K('#244a2e'), bone = S ? SIL : '#efe9dc', sw = Math.sin(t * 2.4);
        line(c, skin, 6, [[-34, -30], [-46, -36], [-54, -46]]);
        poly(c, skin, [[-54, -46], [-63, -44], [-56, -57], [-50, -48]]);
        line(c, dark, 7, [[-24, -22], [-24 - sw * 3, -3]]); line(c, dark, 7, [[14, -22], [14 + sw * 3, -3]]);
        for (let i = 0; i < 7; i++) {
          const x = -34 + i * 9, u = (x + 6) / 34, top = -32 - 17 * Math.sqrt(Math.max(0, 1 - u * u));
          poly(c, bone, [[x - 4, top + 3], [x, top - 9 - (i % 2) * 3], [x + 4, top + 3]]);
        }
        oval(c, skin, -6, -32, 34, 17);
        line(c, skin, 8, [[-18, -20], [-18 + sw * 3, -3]]); line(c, skin, 8, [[8, -20], [8 - sw * 3, -3]]);
        oval(c, skin, 31, -38, 17, 15);
        c.beginPath(); c.moveTo(22, -49); c.quadraticCurveTo(15, -66, 21, -75); c.quadraticCurveTo(24, -62, 29, -51); c.closePath(); c.fillStyle = bone; c.fill();
        c.beginPath(); c.moveTo(35, -52); c.quadraticCurveTo(39, -68, 47, -73); c.quadraticCurveTo(43, -62, 41, -49); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(19, -35); c.quadraticCurveTo(33, -22, 47, -36); c.quadraticCurveTo(33, -29, 19, -35); c.closePath();
        c.fillStyle = S ? 'rgba(245,240,228,0.8)' : '#fbf8f0'; c.fill();
        c.strokeStyle = S ? 'rgba(24,19,15,0.8)' : '#7a6f5a'; c.lineWidth = 0.8;
        c.beginPath(); for (let i = 0; i <= 10; i++) { const x = 21 + i * 2.5; c.lineTo(x, -32 + (i % 2 ? 2.5 : -0.5) + Math.abs(i - 5) * -0.25); } c.stroke();
        if (!S) {
          eye(c, 26, -45, 2.6, 1); eye(c, 36, -46, 2.6, 1);
          [-22, -14, 4, 12].forEach(x => poly(c, '#efe9dc', [[x - 2, -2], [x, 1], [x + 2, -2]]));
          c.strokeStyle = '#3b7349'; c.lineWidth = 1.1;
          [[-24, -36], [-10, -28], [4, -38], [-30, -26]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 3, 0.2, 2.6); c.stroke(); });
        }
      },
    },
    nightcrawlers: {
      w: 76, bg: ['#22384a', '#0c1319'],
      draw(c, t, S) {
        const white = '#f4f5ef';
        if (S) { c.shadowColor = 'rgba(255,255,255,0.75)'; c.shadowBlur = Math.max(2, 3 * SCALE); }
        [[-14, 1, 0], [20, 0.72, 1.7]].forEach(([x0, s, ph]) => {
          const st = Math.sin(t * 3 + ph), waist = -80 * s;
          const left = x0 - 4 * s + st * 7 * s, right = x0 + 4 * s - st * 7 * s;
          poly(c, white, [[x0 - 6.4 * s, waist], [x0 - 0.7 * s, waist], [left + 1.7 * s, -2], [left - 1.7 * s, -2]]);
          poly(c, white, [[x0 + 0.7 * s, waist], [x0 + 6.4 * s, waist], [right + 1.7 * s, -2], [right - 1.7 * s, -2]]);
          oval(c, white, x0, waist - 1.5 * s, 6.6 * s, 3.4 * s);
          oval(c, white, x0, -90 * s, 5 * s, 8 * s);
          if (!S) {
            c.strokeStyle = '#b9bcb2'; c.lineWidth = 0.8;
            c.beginPath(); c.ellipse(x0, -90 * s, 5 * s, 8 * s, 0, 0, TAU); c.stroke();
            line(c, '#c9ccc3', 0.8, [[x0, waist + 1], [x0, waist + 6 * s]]);
            if (s < 1) { poly(c, '#c62828', [[x0, -83.5 * s], [x0 - 4 * s, -86 * s], [x0 - 4 * s, -81 * s]]); poly(c, '#c62828', [[x0, -83.5 * s], [x0 + 4 * s, -86 * s], [x0 + 4 * s, -81 * s]]); }
          }
        });
      },
    },
    kappa: {
      w: 64, bg: ['#d3edf8', '#5b9fc3'],
      draw(c, t, S, K) {
        const skin = K('#62b35c'), shell = K('#8a6a3d'), water = '#6fb8ea', bow = Math.max(0, Math.sin(t * 1.4)) * 0.55;
        [-1, 1].forEach(side => { line(c, skin, 5, [[side * 5, -16], [side * 6, -4]]); poly(c, skin, [[side * 2, -1], [side * 11, -1], [side * 6, -5]]); });
        c.save(); c.translate(0, -16); c.rotate(bow); c.translate(0, 16);
        oval(c, shell, -9, -34, 12, 17);
        if (!S) { c.strokeStyle = '#6b4f2a'; c.lineWidth = 1; c.beginPath(); c.moveTo(-18, -38); c.lineTo(-12, -42); c.lineTo(-6, -38); c.moveTo(-18, -28); c.lineTo(-12, -32); c.lineTo(-6, -28); c.moveTo(-12, -42); c.lineTo(-12, -48); c.stroke(); }
        oval(c, skin, 1, -32, 12, 17);
        if (!S) oval(c, '#d5e8a6', 4, -30, 6, 11);
        line(c, skin, 3.6, [[8, -40], [16, -33]]);
        oval(c, K('#3f9a45'), 19, -31, 3, 9, 0.6);
        if (!S) [[17, -36], [19, -31], [21, -26]].forEach(([x, y]) => oval(c, '#7cc576', x, y, 0.7, 0.7));
        oval(c, skin, 4, -58, 12, 11);
        poly(c, K('#f2c14e'), [[13, -58], [21, -55], [13, -52]]);
        c.strokeStyle = K('#3f7f3a'); c.lineWidth = 1.6;
        for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI, x = 4 + Math.cos(a) * 11, y = -64 + Math.sin(a) * 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 2.6, y + 3); c.stroke(); }
        oval(c, S ? SIL : '#efe7d4', 4, -69, 9, 2.8);
        oval(c, water, 4, -69.6, 7, 1.6);
        if (bow > 0.38) for (let i = 0; i < 4; i++) oval(c, water, 12 + i * 2.2, -68 + ((t * 40 + i * 9) % 22), 1.1, 1.7);
        if (!S) { eye(c, 8, -60, 2.6, 1); smile(c, '#2f5f2a', 9, -53.5, 4, 1.2, 0.8); }
        c.restore();
      },
    },
    tsuchinoko: {
      w: 96, bg: ['#f4e9c6', '#a58752'],
      draw(c, t, S, K) {
        const skin = K('#8b6b45'), ph = (t * 1.1) % 1, hop = Math.sin(ph * Math.PI) * 46, tilt = (ph - 0.5) * 0.45;
        if (!S) oval(c, 'rgba(60,40,20,0.18)', 0, 0, 30 - hop * 0.3, 3);
        c.translate(0, -hop); c.rotate(tilt);
        c.beginPath(); c.moveTo(-44, -8);
        c.quadraticCurveTo(-28, -12, -18, -20); c.quadraticCurveTo(-6, -27, 8, -20); c.quadraticCurveTo(18, -16, 24, -15);
        c.lineTo(24, -5); c.quadraticCurveTo(14, -2, 4, -1); c.quadraticCurveTo(-14, 0, -26, -3); c.quadraticCurveTo(-36, -5, -44, -8);
        c.closePath(); c.fillStyle = skin; c.fill();
        oval(c, skin, 32, -11, 10, 7.5);
        if (!S) {
          oval(c, '#cdb48a', -6, -5, 18, 3);
          [[-30, -9], [-19, -15], [-7, -19], [5, -16], [15, -13]].forEach(([x, y]) => poly(c, '#5e4630', [[x - 3, y], [x, y - 2.6], [x + 3, y], [x, y + 2.6]]));
          eye(c, 34, -13, 2.4, 1);
          smile(c, '#4a3522', 37, -8.5, 4, 1.4, 0.8);
          if (Math.sin(t * 5) > 0.7) line(c, '#e53935', 0.9, [[42, -10], [46, -10], [48, -12], [46, -10], [48, -8]]);
        }
      },
    },
    bodmin: {
      w: 118, bg: ['#cfc8de', '#58527a'],
      draw(c, t, S, K) {
        const fur = K('#1d1d22'), sw = Math.sin(t * 2.6);
        c.beginPath(); c.moveTo(-36, -44); c.bezierCurveTo(-56, -46, -60, -66, -50, -74 + sw * 2);
        c.strokeStyle = fur; c.lineWidth = 5; c.lineCap = 'round'; c.stroke();
        line(c, fur, 6, [[-26, -34], [-28 - sw * 5, -3]]); line(c, fur, 6, [[18, -34], [20 + sw * 5, -3]]);
        oval(c, fur, -4, -44, 34, 13);
        line(c, fur, 7, [[-22, -36], [-22 + sw * 5, -3]]); line(c, fur, 7, [[22, -36], [22 - sw * 5, -3]]);
        oval(c, fur, -20 + sw * 5, -2, 4.5, 2.4); oval(c, fur, 24 - sw * 5, -2, 4.5, 2.4);
        oval(c, fur, 36, -52, 12, 10);
        poly(c, fur, [[28, -58], [30, -70], [36, -60]]); poly(c, fur, [[38, -60], [44, -70], [46, -56]]);
        oval(c, fur, 45, -49, 6, 5);
        if (S) { glow(c, '#76ff7a', 33.5, -54, 2, 1.6); glow(c, '#76ff7a', 40.5, -54, 2, 1.6); }
        else {
          c.strokeStyle = '#3b3b48'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-30, -54); c.quadraticCurveTo(-4, -60, 24, -54); c.stroke();
          oval(c, '#8bc34a', 33.5, -54, 2.6, 2); oval(c, '#8bc34a', 40.5, -54, 2.6, 2);
          oval(c, '#111111', 33.5, -54, 0.7, 1.8); oval(c, '#111111', 40.5, -54, 0.7, 1.8);
          oval(c, '#f48fb1', 48, -50, 1.6, 1.1);
          smile(c, '#f5f5f5', 46, -46.5, 4, 1.2, 0.7);
          c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 0.6;
          [[-2, 0], [0, 1.5], [2, 3]].forEach(([a, b]) => { c.beginPath(); c.moveTo(47, -48 + b * 0.6); c.lineTo(56, -50 + b + a); c.stroke(); });
          poly(c, '#c62828', [[29, -44], [24, -47], [24, -41]]); poly(c, '#c62828', [[29, -44], [34, -47], [34, -41]]);
        }
      },
    },
    gouger: {
      w: 100, bg: ['#d9eef8', '#8db2c8'],
      draw(c, t, S, K) {
        const fur = K('#8b6b4b'), horn = K('#d9c7a0'), hoof = K('#3e2c1c'), sh = Math.sin(t * 3) * 1.2;
        const gy = x => -4 - (x + 50) * 0.5;
        poly(c, K('#7cb35a'), [[-50, gy(-50)], [50, gy(50)], [50, 0], [-50, 0]]);
        if (!S) { c.strokeStyle = '#5f9a42'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-50, gy(-50)); c.lineTo(50, gy(50)); c.stroke(); }
        c.translate(0, sh * 0.4);
        [[-16, 1], [-8, -1], [8, 1], [16, -1]].forEach(([x, ph]) => {
          const step = Math.sin(t * 3 + ph) * 1.5;
          line(c, fur, 4.4, [[x, -50], [x + step, gy(x) - 1]]);
          oval(c, hoof, x + step, gy(x) - 0.5, 2.8, 1.6);
        });
        fuzz(c, fur, 0, -62, 23, 15, 30, 0.1);
        oval(c, fur, 0, -70, 10, 10);
        [-1, 1].forEach(side => { c.beginPath(); c.arc(side * 10, -76, 5.5, side > 0 ? -2.6 : -0.5, side > 0 ? 1.4 : 3.6); c.strokeStyle = horn; c.lineWidth = 3; c.stroke(); });
        if (!S) {
          eye(c, -3.8, -72, 2, 0); eye(c, 3.8, -72, 2, 0);
          oval(c, '#3e2c1c', 0, -67, 1.8, 1.2);
          smile(c, '#3e2c1c', 0, -64.5, 4, 1.4, 0.9);
        }
      },
    },
    hoopsnake: {
      w: 100, bg: ['#fdf1c8', '#d6a24a'],
      draw(c, t, S, K) {
        const skin = K('#3f9b4d'), band = '#ecd34c', R = 40;
        if (!S) { c.strokeStyle = '#90a4ae'; c.lineWidth = 1.4; [[-46, -30], [-48, -44], [-46, -58]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x - 6, y); c.stroke(); }); }
        c.save(); c.translate(0, -R - 7); c.rotate(t * 2.4);
        c.beginPath(); c.arc(0, 0, R, 0.32, TAU - 0.06); c.strokeStyle = skin; c.lineWidth = 12; c.lineCap = 'round'; c.stroke();
        if (!S) for (let a = 0.7; a < TAU - 0.3; a += 0.55) { c.beginPath(); c.arc(0, 0, R, a, a + 0.16); c.strokeStyle = band; c.lineWidth = 12; c.lineCap = 'butt'; c.stroke(); }
        c.save(); c.translate(R, 2); c.rotate(-1.35);
        oval(c, skin, 0, -4, 9.5, 7);
        if (!S) { eye(c, 2.5, -7, 2.2, 1); smile(c, '#245d2d', -1, -1, 5, 1.4, 0.9); }
        c.restore();
        c.restore();
      },
    },
    furtrout: {
      w: 114, bg: ['#d6edf8', '#4c8db1'],
      draw(c, t, S, K) {
        const fur = K('#8a7965'), water = S ? 'rgba(255,255,255,0.55)' : '#a9d9f2';
        // in a photograph it leaps out of the lake and back, and rests under the water a moment; on its card it is always leaping
        const cyc = (t * 0.75) % (S ? 1.35 : 1), ph = Math.min(1, cyc), arc = Math.sin(ph * Math.PI), low = S ? 8 : -24, high = S ? 62 : 36;
        c.strokeStyle = water; c.lineWidth = 1.6;
        [12, 22, 30].forEach((r, i) => { const grow = ((t * 0.9 + i * 0.3) % 1); c.globalAlpha = 1 - grow; c.beginPath(); c.ellipse(0, 0.5, r * (0.5 + grow * 0.6), 2.4, 0, 0, Math.PI); c.stroke(); });
        c.globalAlpha = 1;
        if (cyc < 1) {
          c.save(); c.beginPath(); c.rect(-60, -120, 120, 120); c.clip();
          c.translate(0, low - arc * high); c.rotate((ph - 0.5) * (S ? 1.1 : 0.7));
          poly(c, fur, [[-30, 0], [-50, -13], [-45, 0], [-50, 13]]);
          poly(c, fur, [[-6, -11], [6, -20], [12, -10]]);
          fuzz(c, fur, 0, 0, 37, 13, 44, 0.14);
          if (!S) {
            oval(c, '#e892a6', 2, 1, 27, 3.2);
            [[-18, -5], [-10, -7], [-2, -6], [8, -7], [-14, 5], [-4, 6], [6, 5], [14, -4]].forEach(([x, y]) => oval(c, '#4e4234', x, y, 1.1, 1.1));
            eye(c, 26, -3, 2.6, 1);
            smile(c, '#4e4234', 30, 3.6, 5, 1.6, 0.9);
          }
          c.restore();
        }
        for (let i = 0; i < 5; i++) {
          const q = (t * 1.6 + i * 0.21) % 1;
          oval(c, water, -16 + i * 8 + q * (i - 2) * 4, -2 - Math.sin(q * Math.PI) * 14, 1.3, 1.8);
        }
      },
    },
    teakettler: {
      w: 72, bg: ['#f5e8d5', '#ae8961'],
      draw(c, t, S, K) {
        const fur = K('#a7896b'), ear = K('#7e634a'), sw = Math.sin(-t * 3);
        for (let i = 0; i < 4; i++) {
          const q = (t * 0.55 + i / 4) % 1;
          oval(c, `rgba(255,255,255,${(0.9 * (1 - q)).toFixed(3)})`, 29 + q * 9, -35 - q * 56, 3 + q * 6, 3 + q * 6);
        }
        c.beginPath(); c.moveTo(-12, -30); c.bezierCurveTo(-22, -54, 6, -58, -2, -31);
        c.strokeStyle = fur; c.lineWidth = 3.6; c.lineCap = 'round'; c.stroke();
        [[-11, 0], [-5, 1.6], [7, 3.1], [12, 4.7]].forEach(([x, ph]) => line(c, fur, 4.4, [[x, -16], [x + Math.sin(-t * 3 + ph) * 2.6, -3]]));
        oval(c, fur, 0, -22, 17, 10);
        oval(c, fur, 17, -31, 9, 8);
        oval(c, fur, 24.5, -33, 5, 3.6, -0.3);
        oval(c, ear, 12, -35, 3.5, 6, 0.5);
        if (!S) {
          eye(c, 18.5, -33.5, 1.9, 1);
          oval(c, '#3a2a1c', 28.6, -34.6, 1.5, 1.2);
          smile(c, '#3a2a1c', 23, -28.5, 3.4, 1.4, 0.8);
          c.fillStyle = '#6d4c33'; c.font = '9px serif'; c.textAlign = 'center'; c.fillText('♪', 36, -48 + sw * 2);
        }
      },
    },
    dropbear: {
      w: 78, bg: ['#daeecd', '#6c9761'],
      draw(c, t, S, K) {
        const fur = K('#9aa1a8'), light = K('#e7e3dd'), bark = K('#6d4c33'), leaf = K('#8fb48c');
        line(c, bark, 5, [[-38, -94], [38, -90]]);
        [[-34, -97, -0.4], [-26, -99, 0.3], [30, -95, -0.3], [36, -93, 0.5]].forEach(([x, y, r]) => oval(c, leaf, x, y, 5, 2.2, r));
        c.save(); c.translate(0, -93); c.rotate(Math.sin(t * 2) * 0.12); c.translate(0, 93);
        line(c, fur, 5, [[-8, -93], [-11, -74]]); line(c, fur, 5, [[8, -93], [11, -74]]);
        oval(c, fur, -8, -93, 3, 2.6); oval(c, fur, 8, -93, 3, 2.6);
        oval(c, fur, 0, -54, 15, 18);
        if (!S) oval(c, '#e7e3dd', 0, -50, 9, 12);
        line(c, fur, 5.5, [[-7, -40], [-8, -30]]); line(c, fur, 5.5, [[7, -40], [8, -30]]);
        oval(c, fur, 0, -72, 13, 11);
        fuzz(c, fur, -13, -78, 7, 7, 12, 0.18); fuzz(c, fur, 13, -78, 7, 7, 12, 0.18);
        if (!S) { oval(c, light, -13, -78, 3.6, 3.6); oval(c, light, 13, -78, 3.6, 3.6); }
        oval(c, S ? SIL : '#2b2b2e', 0, -70, 3.6, 4.6);
        if (!S) {
          eye(c, -5.6, -74, 2, 0); eye(c, 5.6, -74, 2, 0);
          oval(c, '#ffffff', -1, -72, 0.8, 1);
          smile(c, '#4a4a4f', 0, -64.5, 6, 2.4, 1);
        }
        c.restore();
      },
    },
    batsquatch: {
      w: 150, bg: ['#ffd29e', '#6a4c9c'],
      draw(c, t, S, K) {
        const fur = K('#5a4a96'), wing = K('#3e3170'), flap = Math.sin(t * 5);
        c.translate(0, -8 + Math.sin(t * 2) * 3);
        [-1, 1].forEach(side => {
          c.save(); c.scale(side, 1);
          const tip = -88 - flap * 8;
          c.beginPath(); c.moveTo(8, -72); c.lineTo(36, tip + 4); c.lineTo(70, tip);
          c.quadraticCurveTo(62, -66, 60, -56); c.quadraticCurveTo(50, -62, 44, -54);
          c.quadraticCurveTo(34, -60, 28, -50); c.quadraticCurveTo(18, -58, 10, -52);
          c.closePath(); c.fillStyle = wing; c.fill();
          if (!S) { c.strokeStyle = '#2c2254'; c.lineWidth = 1.2; [[70, tip], [60, -56], [44, -54], [28, -50]].forEach(([x, y]) => { c.beginPath(); c.moveTo(8, -72); c.lineTo(x, y); c.stroke(); }); }
          c.restore();
        });
        line(c, fur, 6, [[-6, -36], [-8, -17]]); line(c, fur, 6, [[6, -36], [8, -17]]);
        oval(c, fur, -9, -15, 4.6, 2.4); oval(c, fur, 9, -15, 4.6, 2.4);
        fuzz(c, fur, 0, -54, 14, 21, 24, 0.08);
        poly(c, fur, [[-8, -84], [-12, -96], [-3, -88]]); poly(c, fur, [[8, -84], [12, -96], [3, -88]]);
        fuzz(c, fur, 0, -80, 10, 9, 18, 0.1);
        if (S) { glow(c, '#ffd54f', -4, -81, 2.4, 2); glow(c, '#ffd54f', 4, -81, 2.4, 2); }
        else {
          oval(c, '#9584cc', 0, -78, 6.6, 5.6);
          oval(c, '#ffd54f', -4, -81, 2.4, 2.1); oval(c, '#ffd54f', 4, -81, 2.4, 2.1);
          oval(c, '#2a1d40', -4, -80.8, 0.9, 1.4); oval(c, '#2a1d40', 4, -80.8, 0.9, 1.4);
          smile(c, '#2a1d40', 0, -75.5, 4, 1.4, 0.9);
        }
      },
    },
    chupacabra: {
      w: 84, bg: ['#f6dcb4', '#a8743f'],
      draw(c, t, S, K) {
        const skin = K('#7d8a72'), dark = K('#5d6a55'), spine = K('#8e3b4a'), hop = Math.abs(Math.sin(t * 3.2)) * 5;
        c.translate(0, -hop);
        line(c, dark, 3.2, [[-10, -26], [-24, -18], [-36, -8 - Math.sin(t * 3) * 3]]);
        oval(c, dark, -6, -22, 10, 15, -0.2);
        oval(c, skin, 6, -24, 10, 15, 0.2);
        oval(c, dark, -8, -3, 9, 3.2); oval(c, skin, 10, -3, 9, 3.2);
        oval(c, skin, 2, -46, 14, 22, 0.25);
        for (let i = 0; i < 7; i++) {
          const a = i / 6, x = -10 + a * 2 - Math.sin(a * 3) * 2, y = -66 + a * 38;
          poly(c, spine, [[x + 2, y - 3], [x - 9 + Math.sin(t * 4 + i) * 0.6, y + 1], [x + 1, y + 4]]);
        }
        line(c, skin, 3.4, [[12, -54], [20, -46], [24, -48]]);
        line(c, skin, 1.2, [[24, -48], [27, -50]]); line(c, skin, 1.2, [[24, -48], [27, -46]]);
        oval(c, skin, 10, -70, 11, 10);
        poly(c, skin, [[2, -77], [0, -88], [7, -79]]); poly(c, skin, [[14, -78], [18, -89], [19, -77]]);
        if (S) { glow(c, '#ff5252', 7, -71, 2.6, 2); glow(c, '#ff5252', 15, -71, 2.6, 2); }
        else {
          oval(c, '#1b1414', 7, -71, 3.4, 4.2, -0.3); oval(c, '#1b1414', 15, -71, 3.4, 4.2, 0.3);
          oval(c, '#ff8a80', 7.8, -72.5, 1, 1); oval(c, '#ff8a80', 15.8, -72.5, 1, 1);
          oval(c, '#55624d', 11, -64.5, 1.2, 0.8);
          smile(c, '#3a4235', 11, -62.6, 5, 1.6, 0.9);
        }
      },
    },
    jerseydevil: {
      w: 140, bg: ['#c9d6e8', '#2c3a52'],
      draw(c, t, S, K) {
        const hide = K('#6b4a35'), wing = K('#4a3226'), hoof = K('#2b1d16'), flap = Math.sin(t * 5.5), swish = Math.sin(t * 3) * 3;
        c.translate(0, -10 + Math.sin(t * 2.1) * 3);
        [-1, 1].forEach(side => {
          c.save(); c.scale(side, 1);
          const tip = -86 - flap * 9;
          c.beginPath(); c.moveTo(6, -66); c.lineTo(30, tip + 6); c.lineTo(64, tip);
          c.quadraticCurveTo(58, -64, 56, -52); c.quadraticCurveTo(46, -58, 40, -50);
          c.quadraticCurveTo(30, -56, 24, -46); c.quadraticCurveTo(16, -52, 8, -48);
          c.closePath(); c.fillStyle = wing; c.fill();
          if (!S) { c.strokeStyle = '#2e1f17'; c.lineWidth = 1.1; [[64, tip], [56, -52], [40, -50], [24, -46]].forEach(([x, y]) => { c.beginPath(); c.moveTo(6, -66); c.lineTo(x, y); c.stroke(); }); }
          c.restore();
        });
        c.beginPath(); c.moveTo(2, -34); c.bezierCurveTo(14, -22, 18, -10, 30 + swish, -12); c.strokeStyle = hide; c.lineWidth = 2.6; c.lineCap = 'round'; c.stroke();
        poly(c, hide, [[29 + swish, -12], [36 + swish, -17], [34 + swish, -10]]); poly(c, hide, [[29 + swish, -12], [37 + swish, -9], [32 + swish, -6]]);
        line(c, hide, 4, [[-4, -36], [-6, -22], [-4, -14]]); line(c, hide, 4, [[4, -36], [7, -22], [5, -14]]);
        oval(c, hoof, -4, -12, 3, 2); oval(c, hoof, 5, -12, 3, 2);
        oval(c, hide, 0, -50, 10, 17);
        line(c, hide, 7, [[0, -62], [2, -72]]);
        oval(c, hide, 3, -79, 7.5, 9, 0.15);
        oval(c, hide, 6, -70.5, 5.2, 4.6, 0.25);
        poly(c, hoof, [[-1, -86], [-3, -95], [1.5, -87]]); poly(c, hoof, [[6, -87], [8, -96], [9, -86]]);
        poly(c, hide, [[-4, -83], [-9, -88], [-3, -80]]); poly(c, hide, [[9, -83], [14, -87], [9, -80]]);
        if (S) { glow(c, '#ff3d3d', 0.5, -80, 1.8, 1.4); glow(c, '#ff3d3d', 6, -80, 1.8, 1.4); }
        else {
          oval(c, '#ffd54f', 0.5, -80, 2, 1.6); oval(c, '#ffd54f', 6, -80, 2, 1.6);
          oval(c, '#2b1d16', 0.8, -80, 0.8, 1.2); oval(c, '#2b1d16', 6.2, -80, 0.8, 1.2);
          oval(c, '#3a271c', 5, -68.5, 0.9, 0.7); oval(c, '#3a271c', 8.4, -69.5, 0.9, 0.7);
          smile(c, '#2b1d16', 6, -67, 4, 1.4, 0.8);
        }
      },
    },
    deathworm: {
      w: 130, bg: ['#f8e6b4', '#c99a52'],
      draw(c, t, S, K) {
        const red = K('#d84a3a'), deep = K('#a8322a'), sand = K('#e0bf7a'), sway = Math.sin(t * 1.8) * 4;
        c.beginPath(); c.moveTo(-62, 0); c.quadraticCurveTo(-30, -16, 0, -10); c.quadraticCurveTo(30, -6, 62, 0); c.closePath(); c.fillStyle = sand; c.fill();
        const pts = [[-44, -6], [-38, -34], [-20, -56], [2 + sway * 0.4, -62], [18 + sway, -52]];
        line(c, deep, 19, pts);
        line(c, red, 15, pts);
        if (!S) {
          c.strokeStyle = 'rgba(120,30,25,0.5)'; c.lineWidth = 1.2;
          [[-42, -16], [-38, -30], [-31, -42], [-22, -52], [-12, -58], [-1, -61], [9, -59]].forEach(([x, y], i) => { c.beginPath(); c.ellipse(x, y, 7, 2.2, -0.9 + i * 0.32, 0, Math.PI); c.stroke(); });
        }
        oval(c, red, 22 + sway, -48, 11, 10);
        oval(c, deep, 30 + sway, -45, 3.4, 3.8);
        if (!S) {
          eye(c, 20 + sway, -52, 2.2, 1); eye(c, 26 + sway, -52, 2.2, 1);
          smile(c, '#6d1f1a', 23 + sway, -45.5, 4, 1.4, 0.9);
        }
        if ((Math.sin(t * 2.3) + 1) / 2 > 0.6) {          // a little zap, now and then (it gives off light)
          c.save(); c.strokeStyle = '#ffeb3b'; c.lineWidth = 1.6; c.lineCap = 'round'; c.lineJoin = 'round'; c.shadowColor = '#ffeb3b'; c.shadowBlur = 6 * SCALE;
          c.beginPath(); c.moveTo(34 + sway, -58); c.lineTo(40 + sway, -64); c.lineTo(37 + sway, -66); c.lineTo(44 + sway, -73); c.stroke();
          c.beginPath(); c.moveTo(36 + sway, -48); c.lineTo(44 + sway, -48); c.lineTo(42 + sway, -51); c.lineTo(50 + sway, -52); c.stroke();
          c.restore();
        }
      },
    },
    mokele: {
      w: 150, bg: ['#d3ead0', '#3e7a57'],
      draw(c, t, S, K) {
        const hide = K('#7a5b3e'), back = K('#634830'), bob = Math.sin(t * 1.2) * 2.2;
        c.beginPath(); c.ellipse(-14, 0, 34, Math.max(1, 15 + bob * 0.5), 0, Math.PI, TAU); c.closePath(); c.fillStyle = back; c.fill();
        c.beginPath(); c.ellipse(-56, 0, 14, Math.max(1, 5 - bob * 0.3), 0, Math.PI, TAU); c.closePath(); c.fillStyle = hide; c.fill();
        c.beginPath(); c.moveTo(6, 0);
        c.bezierCurveTo(10, -30, 22, -62, 40, -84 + bob);
        c.lineTo(49, -80 + bob);
        c.bezierCurveTo(34, -60, 22, -30, 22, 0);
        c.closePath(); c.fillStyle = hide; c.fill();
        oval(c, hide, 50, -86 + bob, 11, 6.5, 0.15);
        if (!S) {
          c.strokeStyle = 'rgba(70,48,30,0.55)'; c.lineWidth = 1.3;
          for (let i = 0; i < 6; i++) { const y = -10 - i * 12, x = 14 + i * 4.4; c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x + 4, y - 2); c.stroke(); }
          eye(c, 52, -88 + bob, 1.9, 1);
          oval(c, '#3b2a1c', 60, -85.5 + bob, 0.8, 0.6);
          smile(c, '#3b2a1c', 56, -83 + bob, 4, 1.2, 0.8);
        }
        c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1.5;
        [[-14, 36], [-56, 16], [14, 12]].forEach(([x, r]) => { c.beginPath(); c.ellipse(x, 0.5, r, 2.2, 0, 0, Math.PI); c.stroke(); });
      },
    },
    bunyip: {
      w: 120, bg: ['#dbe6c6', '#56714a'],
      draw(c, t, S, K) {
        const fur = K('#5b4636'), dark = K('#45352a'), reed = K('#6f8f4a'), head = K('#4f3c2e'), seed = K('#7a5432'), bob = Math.sin(t * 1.4) * 1.8;
        [[-52, -58, -0.05], [-46, -70, 0.04], [-40, -50, -0.08], [-34, -62, 0.06]].forEach(([x, top, lean], i) => {
          const sw = Math.sin(t * 1.6 + i) * 2;
          line(c, reed, 1.8, [[x, 0], [x + lean * 40 + sw, top]]);
          oval(c, seed, x + lean * 40 + sw, top + 6, 2.2, 6);
        });
        c.beginPath(); c.ellipse(4, 0, 32, Math.max(1, 16 + bob), 0, Math.PI, TAU); c.closePath(); c.fillStyle = fur; c.fill();
        oval(c, dark, 30, -4 + bob * 0.5, 10, 3.4, -0.5);
        oval(c, fur, 30, -26 + bob, 9, 11);
        oval(c, head, 36, -38 + bob, 11, 9.5);
        oval(c, head, 45, -35 + bob, 6.5, 5);
        poly(c, dark, [[30, -45 + bob], [28, -53 + bob], [34, -47 + bob]]);
        if (!S) {
          c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 1;
          [[-14, -8], [-4, -12], [8, -10], [18, -8]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 3, y - 4); c.stroke(); });
          eye(c, 38, -41 + bob, 2, 1);
          oval(c, '#1f1712', 50.5, -36 + bob, 1.4, 1.1);
          c.strokeStyle = '#2b211a'; c.lineWidth = 0.6;
          [0, 1.5, 3].forEach(d => { c.beginPath(); c.moveTo(47, -34 + bob + d * 0.6); c.lineTo(55 + d, -35 + bob + d * 1.2); c.stroke(); });
        }
        c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.4;
        [[4, 34], [32, 12]].forEach(([x, r]) => { c.beginPath(); c.ellipse(x, 0.6, r, 2, 0, 0, Math.PI); c.stroke(); });
      },
    },
    yowie: {
      w: 74, bg: ['#ece0c2', '#8a6a3e'],
      draw(c, t, S, K) {
        const p = t * 2.2, sw = Math.sin(p), bob = Math.abs(Math.cos(p)) * 1.4;
        const fur = K('#9a5a2c'), far = K('#7d4620'), leaf = K('#8aa476'), bark = K('#b8a68e');
        line(c, bark, 4, [[-36, -96], [-14, -84]]);
        [[-34, -92, -0.6], [-28, -88, 0.5], [-22, -86, -0.4], [-17, -82, 0.6]].forEach(([x, y, r]) => oval(c, leaf, x, y, 6, 1.8, r));
        c.translate(0, -bob);
        line(c, far, 12, [[-7, -46], [-9 - sw * 2, -25], [-9 - sw * 4, -6]]);
        oval(c, far, -11 - sw * 4, -4, 8.5, 4.2);
        line(c, fur, 12, [[7, -46], [9 + sw * 2, -25], [9 + sw * 4, -6]]);
        oval(c, fur, 11 + sw * 4, -4, 8.5, 4.2);
        c.save(); c.translate(0, -62); c.rotate(0.08);
        fuzz(c, fur, 0, 0, 22, 25, 30, 0.1);
        c.restore();
        [-1, 1].forEach(side => {
          line(c, fur, 8.5, [[side * 19, -76], [side * 25 + sw * side * -2, -54], [side * 24 - sw * side * 3, -30]]);
          oval(c, far, side * 24 - sw * side * 3, -27, 4.6, 5.4);
        });
        fuzz(c, fur, 4, -88, 11, 10, 20, 0.12);
        if (!S) {
          c.strokeStyle = '#b97a45'; c.lineWidth = 1.1;
          [[-10, -70], [-2, -60], [8, -72], [12, -56], [-12, -54]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2, y + 5); c.stroke(); });
          oval(c, '#c89466', 5, -87, 7, 6.6);
          eye(c, 2.5, -89, 1.8, 0.5); eye(c, 7.8, -89, 1.8, 0.5);
          oval(c, '#4a2a14', 5.5, -85.6, 1.5, 1);
          smile(c, '#4a2a14', 5.5, -83, 4.4, 1.8, 0.9);
        }
      },
    },
    mapinguari: {
      w: 116, bg: ['#d2e6bc', '#2f5a33'],
      draw(c, t, S, K) {
        const fur = K('#6b5a45'), far = K('#56473a'), claw = K('#e8dcc4'), sway = Math.sin(t * 1.3) * 1.5;
        c.save(); c.strokeStyle = S ? 'rgba(150,190,90,0.35)' : 'rgba(140,190,70,0.7)'; c.lineWidth = 2; c.lineCap = 'round';
        [[-34, -70], [34, -80], [-40, -40]].forEach(([x, y], i) => {               // a whiff of its famous smell
          const up = (t * 8 + i * 9) % 18;
          c.beginPath(); c.moveTo(x, y - up);
          for (let k = 1; k <= 4; k++) c.lineTo(x + (k % 2 ? 3 : -3), y - up - k * 4);
          c.stroke();
        });
        c.restore();
        line(c, far, 14, [[-12, -36], [-13, -6]]); line(c, fur, 14, [[12, -36], [13, -6]]);
        oval(c, far, -14, -3, 10, 4.4); oval(c, fur, 14, -3, 10, 4.4);
        fuzz(c, fur, sway, -52, 30, 34, 36, 0.1);
        [-1, 1].forEach(side => {
          line(c, fur, 10, [[side * 26, -66], [side * 34, -48], [side * 32, -32]]);
          [-3, 0, 3].forEach(d => { c.beginPath(); c.moveTo(side * 32 + d, -30); c.quadraticCurveTo(side * 34 + d, -22, side * 29 + d, -19); c.strokeStyle = claw; c.lineWidth = 1.6; c.lineCap = 'round'; c.stroke(); });
        });
        fuzz(c, fur, sway, -86, 13, 11, 22, 0.14);
        if (!S) {
          c.strokeStyle = '#8a7558'; c.lineWidth = 1.2;
          [[-16, -60], [-6, -46], [8, -62], [16, -44], [0, -34], [-20, -40]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2, y + 6); c.stroke(); });
          oval(c, '#9c8466', sway, -84, 7.4, 6);
          eye(c, sway - 3, -86, 1.6, 0); eye(c, sway + 3, -86, 1.6, 0);
          oval(c, '#3a2c1f', sway, -82.6, 1.6, 1.1);
          line(c, '#3a2c1f', 0.9, [[sway - 3, -79.6], [sway + 3, -79.6]]);
        }
      },
    },
    ogopogo: {
      w: 150, bg: ['#d8eef6', '#3a7397'],
      draw(c, t, S, K) {
        const skin = K('#3f5a4a'), back = K('#334a3c'), crest = K('#7a9a5a'), roll = t * 1.6;
        for (let i = 0; i < 5; i++) {
          const x = -58 + i * 22, h = 13 + Math.sin(roll - i * 0.9) * 3.5;
          c.beginPath(); c.ellipse(x, 0, 10, Math.max(1, h), 0, Math.PI, TAU); c.closePath(); c.fillStyle = i % 2 ? back : skin; c.fill();
          poly(c, crest, [[x - 2, -h + 0.5], [x + 1, -h - 4], [x + 3, -h + 1]]);
        }
        c.beginPath(); c.moveTo(44, 0);
        c.bezierCurveTo(44, -22, 50, -40, 60, -48);
        c.lineTo(66, -42);
        c.bezierCurveTo(58, -34, 54, -16, 56, 0);
        c.closePath(); c.fillStyle = skin; c.fill();
        oval(c, skin, 66, -48, 11, 6.5, -0.12);
        [0, 1, 2].forEach(k => poly(c, crest, [[56 + k * 3, -52], [54 + k * 3, -60 + k], [60 + k * 3, -53]]));
        if (!S) {
          eye(c, 67, -50, 2, 1);
          oval(c, '#1f2d24', 75.5, -48, 0.8, 0.6);
          smile(c, '#1f2d24', 71, -45, 4, 1.2, 0.8);
        }
        c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.4;
        [-58, -36, -14, 8, 30, 50].forEach(x => { c.beginPath(); c.ellipse(x, 0.5, 10, 1.8, 0, 0, Math.PI); c.stroke(); });
      },
    },
    dover: {
      w: 62, bg: ['#dcd6c4', '#6b6a5c'],
      draw(c, t, S, K) {
        const skin = K('#e3b49a'), dark = K('#c9957a'), stone = K('#9a958a'), stone2 = K('#86817a'), peek = Math.sin(t * 1.5) * 1.2;
        [[-24, -6, 9, 6], [-8, -6, 8, 6], [8, -6, 9, 6], [24, -6, 7, 6], [-16, -17, 9, 5.5], [0, -17, 8, 5.5], [16, -17, 9, 5.5]].forEach(([x, y, rx, ry], i) => oval(c, i % 2 ? stone2 : stone, x, y, rx, ry));
        line(c, dark, 2.4, [[-3, -44], [-5, -32], [-6, -23]]); line(c, dark, 2.4, [[3, -44], [5, -32], [6, -23]]);
        [-1, 1].forEach(side => [0, 1, 2].forEach(k => line(c, dark, 1, [[side * 6, -23], [side * (5 + k * 2.4), -20]])));
        oval(c, skin, 0, -50, 6, 11);
        line(c, skin, 2, [[-5, -56], [-12, -46], [-14, -34]]); line(c, skin, 2, [[5, -56], [12, -46], [14, -34]]);
        [-1, 1].forEach(side => [-1, 0, 1].forEach(k => line(c, skin, 0.9, [[side * 14, -34], [side * 14 + k * 2, -29]])));
        c.translate(0, peek);
        c.beginPath(); c.moveTo(0, -60);
        c.bezierCurveTo(-9, -60, -16, -70, -15, -82);
        c.bezierCurveTo(-14, -96, 14, -96, 15, -82);
        c.bezierCurveTo(16, -70, 9, -60, 0, -60);
        c.closePath(); c.fillStyle = skin; c.fill();
        if (S) { glow(c, '#ff9d2e', -6, -79, 4, 3.4); glow(c, '#ff9d2e', 6, -79, 4, 3.4); }
        else {
          oval(c, '#ff8f1f', -6, -79, 4.4, 3.8); oval(c, '#ff8f1f', 6, -79, 4.4, 3.8);
          oval(c, '#ffd28a', -7.2, -80.5, 1.4, 1.1); oval(c, '#ffd28a', 4.8, -80.5, 1.4, 1.1);
          smile(c, '#a06a50', 0, -67, 3, 0.8, 0.8);
        }
      },
    },
    ahool: {
      w: 150, bg: ['#c8dfc8', '#2c5340'],
      draw(c, t, S, K) {
        const fur = K('#6e5a48'), wing = K('#4b3c31'), face = K('#a88a6e'), flap = Math.sin(t * 4.6);
        c.translate(0, -12 + Math.sin(t * 1.8) * 3);
        [-1, 1].forEach(side => {
          c.save(); c.scale(side, 1);
          const tip = -78 - flap * 10;
          c.beginPath(); c.moveTo(6, -56);
          c.quadraticCurveTo(30, tip - 4, 72, tip + 8);
          c.quadraticCurveTo(64, -44, 66, -32);
          c.quadraticCurveTo(54, -40, 46, -30);
          c.quadraticCurveTo(36, -40, 26, -30);
          c.quadraticCurveTo(16, -40, 8, -36);
          c.closePath(); c.fillStyle = wing; c.fill();
          if (!S) { c.strokeStyle = '#33281f'; c.lineWidth = 1.1; [[72, tip + 8], [66, -32], [46, -30], [26, -30]].forEach(([x, y]) => { c.beginPath(); c.moveTo(6, -56); c.lineTo(x, y); c.stroke(); }); }
          c.restore();
        });
        line(c, fur, 3, [[-4, -34], [-5, -24]]); line(c, fur, 3, [[4, -34], [5, -24]]);
        fuzz(c, fur, 0, -46, 10, 15, 20, 0.12);
        fuzz(c, fur, 0, -66, 10, 9, 18, 0.1);
        oval(c, fur, -9, -72, 4, 4.6); oval(c, fur, 9, -72, 4, 4.6);
        if (!S) {
          oval(c, '#c9a688', -9, -72, 2, 2.6); oval(c, '#c9a688', 9, -72, 2, 2.6);
          oval(c, face, 0, -64, 7, 5.6);
          eye(c, -3, -66, 2.1, 0); eye(c, 3, -66, 2.1, 0);
          oval(c, '#3a2b20', 0, -62.4, 1.2, 0.8);
          smile(c, '#3a2b20', 0, -60.4, 3.4, 1.2, 0.8);
        }
      },
    },
    kongamato: {
      w: 150, bg: ['#ecd6b8', '#7a5a3e'],
      draw(c, t, S, K) {
        const skin = K('#9a4a32'), wing = K('#7c3826'), beak = K('#c9a27a'), flap = Math.sin(t * 4.2);
        c.translate(0, -14 + Math.sin(t * 1.7) * 3);
        [-1, 1].forEach(side => {
          c.save(); c.scale(side, 1);
          const tip = -70 - flap * 12;
          c.beginPath(); c.moveTo(4, -50);
          c.lineTo(36, tip); c.lineTo(72, tip + 14);
          c.quadraticCurveTo(46, -46, 8, -40);
          c.closePath(); c.fillStyle = wing; c.fill();
          if (!S) { c.strokeStyle = '#5a271a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(4, -50); c.lineTo(36, tip); c.lineTo(72, tip + 14); c.stroke(); }
          c.restore();
        });
        oval(c, skin, 0, -44, 7, 12);
        line(c, skin, 2, [[0, -34], [-4, -22], [-2, -16]]);
        line(c, skin, 2, [[-2, -36], [-4, -30]]); line(c, skin, 2, [[2, -36], [4, -30]]);
        oval(c, skin, 4, -62, 6.5, 5.5);
        poly(c, skin, [[0, -64], [-14, -72], [1, -59]]);
        poly(c, beak, [[8, -64], [34, -60], [8, -59]]);
        if (!S) {
          c.fillStyle = '#ffffff';
          for (let i = 0; i < 6; i++) { const x = 12 + i * 3.6; c.beginPath(); c.moveTo(x, -59.6); c.lineTo(x + 0.9, -58); c.lineTo(x + 1.8, -59.4); c.closePath(); c.fill(); }
          eye(c, 4.5, -63.5, 1.7, 1);
          line(c, '#7a5a3e', 0.7, [[9, -61.4], [32, -60.2]]);
        }
      },
    },
    nandibear: {
      w: 116, bg: ['#f0e2ba', '#9b7b46'],
      draw(c, t, S, K) {
        const fur = K('#6a5642'), dark = K('#4a3b2e'), mane = K('#3b2f25'), sw = Math.sin(t * 2);
        line(c, dark, 8, [[-26, -36], [-28 - sw * 3, -4]]); line(c, dark, 9, [[20, -52], [22 + sw * 3, -4]]);
        line(c, fur, 8, [[-18, -38], [-17 + sw * 3, -4]]); line(c, fur, 9, [[28, -50], [29 - sw * 3, -4]]);
        [-28 - sw * 3, 22 + sw * 3, -17 + sw * 3, 29 - sw * 3].forEach(x => oval(c, dark, x, -3, 5, 2.6));
        c.beginPath(); c.moveTo(-34, -40);
        c.bezierCurveTo(-34, -54, -10, -60, 14, -70);
        c.bezierCurveTo(32, -76, 40, -62, 36, -48);
        c.bezierCurveTo(30, -38, -10, -30, -30, -32);
        c.closePath(); c.fillStyle = fur; c.fill();
        fuzz(c, mane, 18, -68, 14, 9, 18, 0.24, -0.3);
        line(c, dark, 4, [[-34, -40], [-40, -32]]);
        oval(c, fur, 40, -62, 11, 10);
        oval(c, fur, 49, -58, 8, 6.4);
        oval(c, dark, 35, -71, 3.6, 3.6); oval(c, dark, 44, -71.5, 3.4, 3.4);
        if (!S) {
          c.fillStyle = 'rgba(60,45,30,0.45)';
          [[-20, -44], [-8, -48], [4, -52], [-14, -38], [2, -42], [14, -46]].forEach(([x, y]) => { c.beginPath(); c.ellipse(x, y, 2.4, 1.8, 0, 0, TAU); c.fill(); });
          eye(c, 42, -64, 1.8, 1);
          oval(c, '#1e1712', 56, -59, 1.6, 1.3);
          line(c, '#2b2019', 0.9, [[48, -54.5], [55, -55]]);
        }
      },
    },
    tatzelwurm: {
      w: 100, bg: ['#e1eaf3', '#7c8fa3'],
      draw(c, t, S, K) {
        const hide = K('#8a7a4a'), belly = K('#c9b886'), rock = K('#8d8f94'), rock2 = K('#a3a5aa'), breathe = Math.sin(t * 1.4) * 0.8;
        c.beginPath(); c.moveTo(-46, 0); c.quadraticCurveTo(-40, -22, -10, -24); c.quadraticCurveTo(24, -26, 40, -14); c.quadraticCurveTo(48, -6, 46, 0); c.closePath(); c.fillStyle = rock; c.fill();
        oval(c, rock2, -18, -18, 10, 3, -0.1);
        oval(c, hide, -4, -34 - breathe, 26, 12 + breathe);
        c.beginPath(); c.moveTo(-26, -36); c.quadraticCurveTo(-40, -32, -44, -24); c.quadraticCurveTo(-36, -28, -24, -28); c.closePath(); c.fillStyle = hide; c.fill();
        if (!S) {
          c.strokeStyle = 'rgba(80,66,30,0.5)'; c.lineWidth = 1;
          for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-20 + i * 7, -40, 3.2, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
          oval(c, belly, -2, -27, 18, 4);
        }
        line(c, hide, 4.6, [[12, -30], [16, -22]]); line(c, hide, 4.6, [[20, -30], [26, -22]]);
        oval(c, hide, 16.5, -21.5, 3.6, 2.2); oval(c, hide, 26.5, -21.5, 3.6, 2.2);
        const y = -breathe;
        oval(c, hide, 26, -44 + y, 11, 10);
        poly(c, hide, [[17, -50 + y], [17, -61 + y], [23, -53 + y]]); poly(c, hide, [[29, -53 + y], [35, -61 + y], [35, -50 + y]]);
        if (!S) {
          poly(c, '#d4a7a0', [[18.8, -52 + y], [18.8, -58 + y], [22, -53.5 + y]]);
          oval(c, '#c9d65a', 22, -46 + y, 2.6, 2.2); oval(c, '#c9d65a', 30, -46 + y, 2.6, 2.2);
          oval(c, '#1d1a10', 22, -46 + y, 0.7, 1.9); oval(c, '#1d1a10', 30, -46 + y, 0.7, 1.9);
          oval(c, '#7a4a3a', 26, -41.5 + y, 1.4, 1);
          smile(c, '#4a3a20', 26, -38.6 + y, 4, -0.9, 0.8);
          c.strokeStyle = '#4a3a20'; c.lineWidth = 0.6;
          [-1, 1].forEach(side => [0, 1].forEach(k => { c.beginPath(); c.moveTo(26 + side * 3, -41 + y + k); c.lineTo(26 + side * 10, -42 + y + k * 2.4); c.stroke(); }));
        }
      },
    },
    thunderbird: {
      w: 160, bg: ['#9fadc8', '#2b3452'],
      draw(c, t, S, K) {
        const body = K('#3b2e26'), wing = K('#2e241e'), white = K('#e9e4da'), beak = K('#e0a33a'), beat = Math.sin(t * 1.6);
        if (Math.sin(t * 0.9) > 0.86) {                    // lightning far away, now and then (it gives off light)
          c.save(); c.strokeStyle = '#fff59d'; c.lineWidth = 2; c.lineJoin = 'round'; c.shadowColor = '#fff59d'; c.shadowBlur = 8 * SCALE;
          c.beginPath(); c.moveTo(-60, -98); c.lineTo(-54, -84); c.lineTo(-59, -82); c.lineTo(-50, -66); c.stroke();
          c.restore();
        }
        c.translate(0, -18 + Math.sin(t * 1.2) * 2);
        [-1, 1].forEach(side => {
          c.save(); c.scale(side, 1);
          const lift = beat * 7;
          c.beginPath(); c.moveTo(6, -56);
          c.quadraticCurveTo(30, -74 - lift, 58, -70 - lift);
          c.lineTo(78, -66 - lift);
          [[74, -58], [70, -52], [64, -48], [56, -46], [46, -44], [34, -44]].forEach(([x, y], i) => c.lineTo(x, y - lift * (1 - i / 6) + (i % 2 ? 2 : 0)));
          c.quadraticCurveTo(18, -42, 6, -46);
          c.closePath(); c.fillStyle = wing; c.fill();
          if (!S) {
            c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 1.2;
            [[60, -66], [66, -58], [56, -52], [44, -48]].forEach(([x, y]) => { c.beginPath(); c.moveTo(14, -52); c.lineTo(x, y - lift * 0.7); c.stroke(); });
          }
          c.restore();
        });
        oval(c, body, 0, -46, 11, 16);
        poly(c, body, [[-8, -34], [0, -22], [8, -34]]);
        [-6, -2, 2, 6].forEach(x => oval(c, body, x * 1.3, -24, 3, 6));
        line(c, beak, 1.6, [[-3, -32], [-4, -27]]); line(c, beak, 1.6, [[3, -32], [4, -27]]);
        oval(c, white, 0, -66, 8.5, 8);
        poly(c, beak, [[4, -68], [14, -66], [11, -61], [5, -62]]);
        if (!S) {
          oval(c, '#2b211c', 2.4, -68.5, 1.4, 1.4);
          oval(c, '#ffffff', 2, -69, 0.5, 0.5);
        }
      },
    },
    orangpendek: {
      w: 66, bg: ['#d6e8c4', '#4d7a3e'],
      draw(c, t, S, K) {
        const p = t * 3, sw = Math.sin(p), bob = Math.abs(Math.cos(p)) * 1.4;
        const fur = K('#4b3626'), mane = K('#6b4a2e'), skin = K('#a07856'), leaf = K('#5e8f4a');
        [[-28, -40, -0.8], [26, -30, 0.7], [-24, -18, -0.4]].forEach(([x, y, r]) => oval(c, leaf, x, y, 10, 4, r));
        c.translate(0, -bob);
        line(c, fur, 7, [[-5, -30], [-6 - sw * 3, -5]]); line(c, fur, 7, [[5, -30], [6 + sw * 3, -5]]);
        oval(c, fur, -7 - sw * 3, -3, 5.4, 2.8); oval(c, fur, 7 + sw * 3, -3, 5.4, 2.8);
        fuzz(c, fur, 0, -44, 14, 17, 22, 0.1);
        [-1, 1].forEach(side => line(c, fur, 5, [[side * 11, -54], [side * 15, -42 + sw * side * 3], [side * 14, -30 + sw * side * 4]]));
        fuzz(c, mane, 0, -66, 14, 12, 22, 0.2);
        oval(c, fur, 0, -70, 9, 9);
        if (!S) {
          oval(c, skin, 0, -68.5, 6.6, 6.4);
          eye(c, -2.6, -70.5, 1.6, 0.6); eye(c, 2.6, -70.5, 1.6, 0.6);
          oval(c, '#4a3020', 0, -67.4, 1.2, 0.8);
          smile(c, '#4a3020', 0, -65.4, 3.4, 1.4, 0.8);
        }
      },
    },
    almas: {
      w: 70, bg: ['#e2e7ee', '#7d8796'],
      draw(c, t, S, K) {
        const hair = K('#8a4f2e'), dark = K('#6e3d22'), skin = K('#c79a78'), rock = K('#8c8f96'), breeze = Math.sin(t * 1.7) * 1.5;
        c.beginPath(); c.moveTo(-30, 0); c.lineTo(-22, -12); c.lineTo(18, -14); c.lineTo(30, 0); c.closePath(); c.fillStyle = rock; c.fill();
        line(c, dark, 6, [[-5, -44], [-6, -14]]); line(c, hair, 6, [[5, -44], [6, -14]]);
        oval(c, skin, -7, -13, 4.6, 2.2); oval(c, skin, 7, -13, 4.6, 2.2);
        fuzz(c, hair, 0, -58, 13, 20, 24, 0.12);
        line(c, hair, 5, [[-11, -70], [-15, -56], [-14, -44]]); line(c, hair, 5, [[11, -70], [15, -56], [14, -44]]);
        oval(c, skin, -14, -42, 2.6, 3); oval(c, skin, 14, -42, 2.6, 3);
        c.beginPath(); c.moveTo(-9, -86); c.quadraticCurveTo(-16, -74, -14 + breeze, -62); c.lineTo(14 + breeze, -62); c.quadraticCurveTo(16, -74, 9, -86); c.closePath(); c.fillStyle = hair; c.fill();
        fuzz(c, hair, 0, -84, 10, 9, 18, 0.12);
        oval(c, skin, 0, -80, 6.4, 7);
        if (!S) {
          line(c, '#6e3d22', 1.6, [[-5, -83.5], [5, -83.5]]);
          eye(c, -2.4, -81.5, 1.5, 0); eye(c, 2.4, -81.5, 1.5, 0);
          oval(c, '#8a5a3e', 0, -78.4, 1.1, 0.9);
          smile(c, '#6e3d22', 0, -75.6, 3.2, 1.2, 0.8);
        }
      },
    },
    lizardman: {
      w: 76, bg: ['#cddcba', '#3c5a3a'],
      draw(c, t, S, K) {
        const hide = K('#4f8a4a'), dark = K('#3c6e38'), belly = K('#a9c98a'), p = t * 2.4, sw = Math.sin(p), bob = Math.abs(Math.cos(p)) * 1.2;
        c.translate(0, -bob);
        line(c, dark, 8, [[-6, -40], [-8 - sw * 2, -20], [-8 - sw * 3, -5]]); line(c, hide, 8, [[6, -40], [8 + sw * 2, -20], [8 + sw * 3, -5]]);
        oval(c, dark, -10 - sw * 3, -3, 7, 2.8); oval(c, hide, 10 + sw * 3, -3, 7, 2.8);
        c.beginPath(); c.moveTo(-6, -40); c.quadraticCurveTo(-20, -30, -26, -14); c.quadraticCurveTo(-16, -26, -2, -34); c.closePath(); c.fillStyle = dark; c.fill();
        oval(c, hide, 0, -58, 15, 22);
        if (!S) {
          oval(c, belly, 1, -54, 9, 15);
          c.strokeStyle = 'rgba(40,80,36,0.55)'; c.lineWidth = 0.9;
          [[-10, -66], [-6, -72], [8, -70], [12, -62], [-12, -54]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 2.2, Math.PI, TAU); c.stroke(); });
        }
        [-1, 1].forEach(side => {
          line(c, hide, 6, [[side * 13, -72], [side * 19, -58 + sw * side * 2], [side * 18, -46 + sw * side * 3]]);
          [-1, 0, 1].forEach(k => line(c, hide, 1.6, [[side * 18, -46 + sw * side * 3], [side * 18 + k * 2.6, -40 + sw * side * 3]]));
        });
        oval(c, hide, 0, -86, 10, 10);
        oval(c, hide, 4, -82, 9, 5.5, 0.1);
        [-4, 0, 4].forEach(x => poly(c, dark, [[x - 2, -95], [x, -100], [x + 2, -95]]));
        if (S) { glow(c, '#ff3b30', -3.6, -88, 2, 1.6); glow(c, '#ff3b30', 4.4, -88, 2, 1.6); }
        else {
          oval(c, '#e53935', -3.6, -88, 2.4, 2); oval(c, '#e53935', 4.4, -88, 2.4, 2);
          oval(c, '#1b1b1b', -3.4, -88, 0.6, 1.6); oval(c, '#1b1b1b', 4.6, -88, 0.6, 1.6);
          line(c, '#2a4a26', 0.9, [[-1, -80], [9, -80.6]]);
        }
      },
    },
    reptilians: {
      w: 74, bg: ['#2b2f5a', '#5b4a8a'],
      draw(c, t, S, K) {
        const tint = Math.round(150 + Math.sin(t * 0.8) * 50);          // it keeps changing colour
        const skin = S ? SIL : `hsl(${tint}, 45%, 45%)`, dark = S ? SIL : `hsl(${tint}, 45%, 33%)`;
        const suit = K('#3a3f6b'), shoe = K('#1f2240'), stick = K('#8d6e63'), mask = K('#f06292'), sw = Math.sin(t * 2) * 0.5;
        line(c, suit, 7, [[-5, -40], [-6, -5]]); line(c, suit, 7, [[5, -40], [6, -5]]);
        oval(c, shoe, -7, -3, 5.6, 2.6); oval(c, shoe, 7, -3, 5.6, 2.6);
        oval(c, suit, 0, -56, 13, 20);
        c.beginPath(); c.moveTo(-8, -40); c.quadraticCurveTo(-22, -34, -24, -18 + sw * 4); c.quadraticCurveTo(-16, -30, -4, -36); c.closePath(); c.fillStyle = dark; c.fill();
        line(c, skin, 4.4, [[-11, -66], [-18, -58], [-20, -70]]);
        line(c, stick, 1.2, [[-20, -70], [-21, -78]]);
        c.save(); c.translate(-21, -82); c.rotate(-0.2);
        oval(c, mask, 0, 0, 8, 4);
        if (!S) { oval(c, '#2b2f5a', -3.2, 0, 2, 1.4); oval(c, '#2b2f5a', 3.2, 0, 2, 1.4); }
        c.restore();
        c.save(); c.translate(11, -66); c.rotate(-2.6 + Math.sin(t * 3) * 0.3); line(c, skin, 4.4, [[0, 0], [0, 12], [1, 20]]); c.restore();
        oval(c, skin, 0, -84, 10, 11);
        oval(c, skin, 4, -79, 8, 5);
        [-6, -2, 2].forEach((x, i) => poly(c, dark, [[x - 2.4, -93 + i], [x, -100 + i], [x + 2.4, -93 + i]]));
        if (!S) {
          oval(c, '#ffeb3b', -3, -86, 2.6, 2.2); oval(c, '#ffeb3b', 5, -86, 2.6, 2.2);
          oval(c, '#1b1b1b', -3, -86, 0.6, 1.8); oval(c, '#1b1b1b', 5, -86, 0.6, 1.8);
          smile(c, '#1b3a2b', 4, -79, 7, 2.2, 1);
        }
      },
    },
    mantis: {
      w: 72, bg: ['#26304f', '#4f6a8f'],
      draw(c, t, S, K) {
        const green = K('#7cb342'), dark = K('#558b2f'), eyes = S ? SIL : '#2e3d14', tilt = Math.sin(t * 1.3) * 0.12;
        line(c, dark, 2.6, [[-4, -46], [-10, -24], [-8, -2]]); line(c, dark, 2.6, [[4, -46], [10, -24], [8, -2]]);
        line(c, dark, 2, [[-2, -48], [-16, -34], [-20, -4]]); line(c, dark, 2, [[2, -48], [16, -34], [20, -4]]);
        oval(c, green, 0, -44, 5, 14);
        oval(c, green, 0, -66, 4, 12);
        [-1, 1].forEach(side => {
          line(c, green, 3, [[side * 3, -72], [side * 12, -62], [side * 6, -60]]);
          line(c, green, 2.4, [[side * 6, -60], [side * 9, -70]]);
        });
        line(c, green, 2.4, [[0, -76], [0, -82]]);
        c.save(); c.translate(0, -86); c.rotate(tilt);
        poly(c, green, [[-11, -4], [11, -4], [0, 9]]);
        oval(c, eyes, -7, -3.4, 4.2, 3.2, -0.5); oval(c, eyes, 7, -3.4, 4.2, 3.2, 0.5);
        if (!S) { oval(c, '#ffffff', -8, -4.2, 1, 0.8); oval(c, '#ffffff', 6, -4.2, 1, 0.8); smile(c, '#33691e', 0, 4, 3, 0.6, 0.8); }
        line(c, dark, 1, [[-3, -6], [-8, -12], [-12, -13]]); line(c, dark, 1, [[3, -6], [8, -12], [12, -13]]);
        c.restore();
      },
    },
    pleiadians: {
      w: 74, bg: ['#1f2a5a', '#7a6fb8'],
      draw(c, t, S, K) {
        const robe = K('#e3e6f8'), fold = K('#c5cbef'), hair = K('#f4f1e6'), skin = K('#f2d8c4'), hover = Math.sin(t * 1.8) * 2.5;
        glow(c, 'rgba(255,255,230,0.6)', 0, -3, 16, 3);
        c.translate(0, -8 + hover);
        c.beginPath(); c.moveTo(-6, -72); c.bezierCurveTo(-20, -50, -22, -20, -18 + Math.sin(t * 2) * 2, 0); c.lineTo(18 + Math.sin(t * 2 + 1) * 2, 0); c.bezierCurveTo(22, -20, 20, -50, 6, -72); c.closePath(); c.fillStyle = robe; c.fill();
        if (!S) { line(c, '#c5cbef', 1.4, [[-4, -58], [-8, -6]]); line(c, '#c5cbef', 1.4, [[4, -58], [8, -6]]); }
        line(c, fold, 4, [[-7, -64], [-16, -54], [-22, -58]]); line(c, fold, 4, [[7, -64], [16, -54], [22, -58]]);
        oval(c, skin, -22, -58, 2.2, 2.2); oval(c, skin, 22, -58, 2.2, 2.2);
        c.beginPath(); c.moveTo(-8, -86); c.quadraticCurveTo(-12, -72, -9, -62); c.lineTo(9, -62); c.quadraticCurveTo(12, -72, 8, -86); c.closePath(); c.fillStyle = hair; c.fill();
        oval(c, hair, 0, -84, 8.6, 7.4);
        oval(c, skin, 0, -79, 6, 7);
        if (!S) {
          eye(c, -2.4, -80, 1.5, 0); eye(c, 2.4, -80, 1.5, 0);
          smile(c, '#b07a62', 0, -75, 3.2, 1.4, 0.8);
        }
        [[-26, -84, 0], [26, -74, 1.3], [-20, -30, 2.1], [24, -40, 3.4]].forEach(([x, y, ph]) => star(c, S ? 'rgba(255,255,230,0.85)' : '#fff6c8', x, y, 2.4 + Math.sin(t * 3 + ph) * 0.9));
      },
    },
    arcturians: {
      w: 64, bg: ['#1c3450', '#3f8aa0'],
      draw(c, t, S, K) {
        const skin = K('#7fc7c0'), dark = K('#5fa8a2'), hover = Math.sin(t * 2) * 2.2, hum = ((Math.sin(t * 3) + 1) / 2 * 0.45 + 0.45).toFixed(2);
        glow(c, 'rgba(160,240,255,0.55)', 0, -3, 12, 2.6);
        c.translate(0, -10 + hover);
        line(c, dark, 2.6, [[-3, -24], [-4, -2]]); line(c, dark, 2.6, [[3, -24], [4, -2]]);
        oval(c, skin, 0, -34, 7, 13);
        line(c, skin, 2.4, [[-5, -42], [-13, -36], [-16, -40]]); line(c, skin, 2.4, [[5, -42], [13, -36], [16, -40]]);
        glow(c, `rgba(150,255,240,${hum})`, -16, -41, 3.2, 3.2); glow(c, `rgba(150,255,240,${hum})`, 16, -41, 3.2, 3.2);
        line(c, skin, 3, [[0, -46], [0, -52]]);
        c.beginPath(); c.moveTo(0, -50); c.bezierCurveTo(-9, -51, -15, -62, -14, -72); c.bezierCurveTo(-13, -84, 13, -84, 14, -72); c.bezierCurveTo(15, -62, 9, -51, 0, -50); c.closePath(); c.fillStyle = skin; c.fill();
        const black = S ? 'rgba(0,0,0,0.7)' : '#10303a';
        c.save(); c.translate(-6, -68); c.rotate(0.35); oval(c, black, 0, 0, 5, 3.4); c.restore();
        c.save(); c.translate(6, -68); c.rotate(-0.35); oval(c, black, 0, 0, 5, 3.4); c.restore();
        if (!S) {
          oval(c, '#8ee9e0', -6, -67.4, 2, 1.4); oval(c, '#8ee9e0', 6, -67.4, 2, 1.4);
          oval(c, '#ffffff', -7, -69, 1.3, 1); oval(c, '#ffffff', 5, -69, 1.3, 1);
          smile(c, '#3f7f7a', 0, -57, 3.4, 1.4, 0.8);
        }
      },
    },
    sirians: {
      w: 96, bg: ['#c2e7f3', '#2a6f9a'],
      draw(c, t, S, K) {
        const skin = K('#3d8fd1'), deep = K('#2c6ea6'), fin = K('#7fd0f0'), bob = Math.sin(t * 1.6) * 2;
        c.save(); c.translate(-34, -2 + bob * 0.5); c.rotate(Math.sin(t * 2.2) * 0.25);
        poly(c, deep, [[0, 0], [-10, -14], [-2, -6], [6, -16], [4, 0]]);
        c.restore();
        c.beginPath(); c.ellipse(-6, 0, 26, Math.max(1, 12 + bob * 0.4), 0, Math.PI, TAU); c.closePath(); c.fillStyle = skin; c.fill();
        c.beginPath(); c.moveTo(8, 0); c.quadraticCurveTo(12, -26, 20, -40 + bob); c.lineTo(30, -38 + bob); c.quadraticCurveTo(24, -24, 24, 0); c.closePath(); c.fillStyle = skin; c.fill();
        oval(c, skin, 26, -46 + bob, 12, 10.5);
        poly(c, fin, [[16, -52 + bob], [14, -66 + bob], [23, -55 + bob]]); poly(c, fin, [[29, -55 + bob], [36, -66 + bob], [36, -50 + bob]]);
        if (!S) {
          [[-16, -6], [-6, -9], [4, -6]].forEach(([x, y]) => oval(c, 'rgba(255,255,255,0.35)', x, y, 2.2, 1.2));
          oval(c, '#c8f4ff', 22, -48 + bob, 2.6, 2.3); oval(c, '#c8f4ff', 31, -48 + bob, 2.6, 2.3);
          oval(c, '#103a5a', 22, -48 + bob, 0.8, 2); oval(c, '#103a5a', 31, -48 + bob, 0.8, 2);
          oval(c, '#1d5a8a', 26.5, -43 + bob, 1.3, 0.9);
          smile(c, '#174a74', 26.5, -41 + bob, 4, 1.3, 0.8);
          c.strokeStyle = '#d7f3ff'; c.lineWidth = 0.6;
          [-1, 1].forEach(side => [0, 1].forEach(k => { c.beginPath(); c.moveTo(26.5 + side * 3, -42.5 + bob + k); c.lineTo(26.5 + side * 10, -43.5 + bob + k * 2.4); c.stroke(); }));
        }
        c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1.4;
        [[-6, 28], [24, 10]].forEach(([x, r]) => { c.beginPath(); c.ellipse(x, 0.5, r, 2, 0, 0, Math.PI); c.stroke(); });
      },
    },
    andromedans: {
      w: 70, bg: ['#141838', '#3d2f6e'],
      draw(c, t, S, K) {
        const robe = K('#3b3a8a'), skin = K('#b9c8ee'), trim = K('#d7c8ff'), hover = Math.sin(t * 1.2) * 2;
        glow(c, 'rgba(200,190,255,0.5)', 0, -3, 14, 2.6);
        c.translate(0, -6 + hover);
        c.beginPath(); c.moveTo(-5, -76); c.bezierCurveTo(-16, -52, -20, -22, -16, 0); c.lineTo(16, 0); c.bezierCurveTo(20, -22, 16, -52, 5, -76); c.closePath(); c.fillStyle = robe; c.fill();
        if (!S) {
          c.save(); c.translate(0, -34); c.rotate(t * 0.3);
          for (let arm = 0; arm < 2; arm++) {
            c.beginPath();
            for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI * 1.6 + arm * Math.PI, r = 1 + k * 0.42; const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.8; if (k) c.lineTo(x, y); else c.moveTo(x, y); }
            c.strokeStyle = 'rgba(230,220,255,0.75)'; c.lineWidth = 1.4; c.stroke();
          }
          oval(c, '#fff8e1', 0, 0, 1.8, 1.4);
          c.restore();
          line(c, '#d7c8ff', 1.2, [[-15, -2], [15, -2]]);
        }
        line(c, robe, 5, [[-6, -70], [-10, -54], [-2, -48]]); line(c, robe, 5, [[6, -70], [10, -54], [2, -48]]);
        oval(c, skin, 0, -48, 3, 2.4);
        oval(c, skin, 0, -84, 6.4, 9.6);
        glow(c, S ? 'rgba(220,210,255,0.9)' : 'rgba(255,250,220,0.9)', 0, -96, 3, 3);
        if (!S) {
          oval(c, trim, 0, -91, 6, 1.4);
          eye(c, -2.3, -84, 1.4, 0); eye(c, 2.3, -84, 1.4, 0);
          smile(c, '#7a6fae', 0, -79, 3, 1.2, 0.8);
        }
      },
    },
    anunnaki: {
      w: 74, bg: ['#f2dfb4', '#b3864a'],
      draw(c, t, S, K) {
        const robe = K('#8a5a8a'), gold = K('#d4a640'), skin = K('#c68e62'), hair = K('#2e2018'), clay = K('#b98a5a'), sandal = K('#7a4a2a'), sw = Math.sin(t * 1.6) * 0.6;
        c.beginPath(); c.moveTo(-9, -70); c.lineTo(-16, -4); c.lineTo(16, -4); c.lineTo(9, -70); c.closePath(); c.fillStyle = robe; c.fill();
        for (let i = -15; i <= 15; i += 3) line(c, gold, 1.2, [[i, -4], [i, 0]]);
        line(c, gold, 2, [[-14, -20], [14, -18]]);
        oval(c, sandal, -6, -1, 4, 1.6); oval(c, sandal, 6, -1, 4, 1.6);
        line(c, skin, 4, [[-8, -64], [-12, -52], [-4, -46]]); line(c, skin, 4, [[8, -64], [12, -52], [4, -46]]);
        c.save(); c.translate(0, -50 + sw); c.rotate(-0.05);
        c.fillStyle = clay; c.fillRect(-9, -9, 18, 14);
        if (!S) {
          c.fillStyle = '#7a5434';                          // the wedge-shaped writing of Mesopotamia
          for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { const x = -6 + k * 4, y = -6 + r * 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2.4, y + 0.6); c.lineTo(x, y + 1.6); c.closePath(); c.fill(); }
        }
        c.restore();
        oval(c, skin, 0, -80, 7, 8);
        oval(c, hair, 0, -86, 7.6, 3.6);
        c.beginPath(); c.moveTo(-6, -79); c.quadraticCurveTo(-6, -66, 0, -64); c.quadraticCurveTo(6, -66, 6, -79); c.closePath(); c.fillStyle = hair; c.fill();
        oval(c, gold, 0, -89.5, 7.4, 2.6);
        if (!S) {
          eye(c, -2.4, -82, 1.4, 0); eye(c, 2.4, -82, 1.4, 0);
          oval(c, '#8a5a3e', 0, -79, 1.1, 0.9);
          smile(c, '#f2dfb4', 0, -75.6, 3.2, 1.2, 0.8);
          c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 0.6;
          for (let y = -73; y <= -67; y += 2.6) { c.beginPath(); c.moveTo(-4, y); c.lineTo(4, y); c.stroke(); }
        }
      },
    },
  };

  /** The drawing helpers, as a drawing from another file is handed them. */
  const KIT = { oval, line, poly, fuzz, smile, glow, eye, star, SIL, TAU };

  /** Friends from another file (window.CryptidFriendsMore = { list, art }, loaded before this one): each one not here yet
   *  is added, with its drawing ({ w, bg: [top, bottom], draw(c, t, S, K, kit) }, or a bare draw function). Returns how
   *  many were added. Called when this file loads, before anything is dealt; a friend without a drawing is never dealt. */
  function fold(more) {
    if (!more || typeof more !== 'object') return 0;
    let added = 0;
    (Array.isArray(more.list) ? more.list : []).forEach(f => {
      if (!f || typeof f !== 'object' || typeof f.id !== 'string' || !/^[a-z]+$/.test(f.id) || byId(f.id)) return;
      if (!Array.isArray(f.habitats) || !Array.isArray(f.history) || typeof f.name !== 'string') return;
      LIST.push(Object.assign({}, f, { about: aboutOf(f) }));        // (who, where and when as this file keeps them: a list of lines)
      added += 1;
    });
    const art = more.art && typeof more.art === 'object' ? more.art : {};
    Object.keys(art).forEach(id => {
      if (ART[id] || !byId(id)) return;
      const a = art[id], fn = typeof a === 'function' ? a : (a && typeof a.draw === 'function' ? a.draw : null);
      if (!fn) return;
      const bg = a && Array.isArray(a.bg) && a.bg.length === 2 ? a.bg : ['#e8eef3', '#8fa3b3'];
      ART[id] = { w: Math.max(30, Math.min(160, Number(a && a.w) || 80)), bg, draw: fn };
    });
    return added;
  }
  if (typeof window !== 'undefined' && window.CryptidFriendsMore) { try { fold(window.CryptidFriendsMore); } catch (e) { /* this file's own friends, all the same */ } }

  /** How wide its drawing is, for each unit of height. */
  const wide = id => (ART[id] ? ART[id].w / 100 : 1);

  /** Draw a friend: the middle of its feet (or its waterline) at x, y, its drawing h tall, alive at t. */
  function draw(c, id, x, y, h, t, look) {
    const art = ART[id];
    if (!art || !c || !(h > 0)) return null;
    const S = look !== 'portrait', k = h / 100;
    const K = S ? () => SIL : col => col;
    c.save();
    try {
      c.translate(x, y); c.scale(k, k);
      SCALE = k;
      if (S) { c.shadowColor = 'rgba(24,19,15,0.55)'; c.shadowBlur = Math.max(1, h * 0.025); }
      art.draw(c, Number(t) || 0, S, K, KIT);
    } finally { c.restore(); }
    const w = art.w * k;
    return { x: x - w / 2, y: y - h, w, h };
  }

  /** A card: its own background, and the friend in colour in the middle of it. */
  function portrait(canvas, id, t) {
    const art = ART[id];
    if (!art || !canvas || !canvas.getContext) return;
    const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    c.save();
    try {
      c.clearRect(0, 0, W, H);
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, art.bg[0]); g.addColorStop(1, art.bg[1]);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      oval(c, 'rgba(0,0,0,0.18)', W / 2, H * 0.93, W * 0.3, H * 0.03);
      const h = Math.min(H * 0.84, (W * 0.9) / (art.w / 100));
      draw(c, id, W / 2, H * 0.93, h, t, 'portrait');
    } finally { c.restore(); }
  }

  return {
    LIST, byId, pick, says, lines, card, draw, portrait, wide, ids: () => LIST.map(f => f.id),
    active, isActive: id => dealt(byId(id)), RETIRED, TRAITS, TEMPERS, OTHERS, fold, kit: KIT, oneWay,
  };
})();
if (typeof window !== 'undefined') window.CryptidFriends = CryptidFriends;
