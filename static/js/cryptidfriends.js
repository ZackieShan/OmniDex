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
      gasp: 'Great Scott! Something very big and very hairy is strolling along behind your creature!',
      relation: "That is Bigfoot, a dear friend of my cousin's. We are not related in the slightest. No relation!",
      history: [
        'In 1958, a man called Jerry Crew found enormous footprints near his work at Bluff Creek, in the forests of California.',
        'A newspaper wrote about them and called the creature Bigfoot, and the name stuck.',
        'In 1967, two men filmed something tall and hairy walking beside the same creek, and it looked back at the camera.',
        'People have been looking for Bigfoot in the forests of North America ever since.',
      ],
      fact: 'In 1969, one county in Washington State made a real law to keep Bigfoot safe.',
      cameo: 'Just then, Bigfoot strolled past behind us and gave a great big friendly wave.',
      again: 'Bigfoot again! Do give my regards to my cousin, old chap.',
    },
    {
      id: 'yeti', name: 'The Yeti', short: 'the Yeti', where: 'The Himalaya mountains of Nepal and Tibet', first: '1921',
      habitats: ['mountain', 'northpole'], size: 1.35, moves: 'walk',
      gasp: 'By Jove! A great white shaggy shape is waving at us from the snow!',
      relation: 'Why, that is the Yeti! Some call him abominable, but he is quite adorable. A pen pal of mine for forty years. No relation.',
      history: [
        'The Sherpa people of Nepal have told stories of the yeti, a shaggy creature of the high mountains, for hundreds of years.',
        'In 1921, climbers near Mount Everest saw great footprints in the snow, and a newspaper called the creature the Abominable Snowman.',
        'In 1951, a mountaineer called Eric Shipton took a famous photograph of one giant footprint in the snow.',
        'Nobody has ever photographed the Yeti himself. He is terribly shy, and very good at hiding in snow.',
      ],
      fact: 'In 1960, Sir Edmund Hillary, who climbed Mount Everest with Tenzing Norgay, went looking for the Yeti too.',
      cameo: 'Just then, the Yeti popped by to say hello, and left one very large footprint behind.',
      again: 'The Yeti! How lovely to see you again. Do mind the snow on my tweed, old fellow.',
    },
    {
      id: 'nessie', name: 'Nessie, the Loch Ness Monster', short: 'Nessie', where: 'Loch Ness, in Scotland', first: 'The year 565',
      habitats: ['lake', 'beach', 'bathtub', 'sea', 'ship'], size: 0.95, moves: 'swim',
      gasp: 'Goodness gracious! A long neck is popping up out of the water, right behind your creature!',
      relation: 'That is Nessie! We were at school together in Scotland. She was head girl, and a marvellous swimmer.',
      history: [
        'Nessie lives in Loch Ness, a long, deep lake in Scotland.',
        'An old story says that in the year 565, a monk called Saint Columba met a great water beast in the river beside it.',
        'In 1933, a new road was built along the loch, and lots of people began to spot something with humps in the water.',
        'Her most famous photograph, from 1934, was really a toy submarine with a little model head on top. Tut, tut.',
      ],
      fact: 'Loch Ness holds more water than all the lakes in England and Wales put together.',
      cameo: 'Just then, Nessie popped her head up out of the water, said how do you do, and popped back down again.',
      again: 'Nessie again! Do send my very best to your mother in the loch.',
    },
    {
      id: 'champ', name: 'Champ', short: 'Champ', where: 'Lake Champlain, between New York and Vermont', first: '1883',
      habitats: ['lake', 'beach', 'bathtub', 'sea', 'ship'], size: 0.9, moves: 'swim',
      gasp: 'I say! Look at those humps in the water! Three of them, all in a row!',
      relation: 'Why, it is Champ, the lake monster of Lake Champlain! He taught me to skip stones, though mine always sink. Big hands. I mean, sensible hands.',
      history: [
        'Champ lives in Lake Champlain, a long lake between New York and Vermont, with a little bit of it in Canada.',
        'In 1883, a sheriff called Nathan Mooney said he saw a great snake-like creature swimming in the lake.',
        'In 1977, a lady called Sandra Mansi took a famous photograph of something with a long neck rising out of the water.',
        'People around the lake have been telling stories about Champ for well over a hundred years.',
      ],
      fact: 'A baseball team in Vermont, the Lake Monsters, has Champ as its mascot.',
      cameo: 'Just then, Champ swam by with three humps in a row, and splashed us ever so gently.',
      again: 'Champ, old friend! Still skipping stones, I hope?',
    },
    {
      id: 'mothman', name: 'Mothman', short: 'Mothman', where: 'Point Pleasant, West Virginia', first: '1966',
      habitats: ['forest', 'backyard', 'school', 'library', 'fair', 'treehouse', 'airport'], size: 1.25, moves: 'fly',
      gasp: 'Gadzooks! Two glowing red eyes, and the biggest wings I have ever seen!',
      relation: 'That is Mothman, an old friend of mine. Like every moth, he simply adores a porch light. He borrowed my reading lamp once, and I never saw it again.',
      history: [
        'In November 1966, people in Point Pleasant, West Virginia, said they saw a very tall fellow with great big wings.',
        'They said his eyes glowed red, like the lights on the back of a car.',
        'The newspapers called him Mothman, and the name stuck.',
        'Today Point Pleasant has a shiny silver statue of him, and a Mothman festival every September.',
      ],
      fact: 'There is a whole museum about Mothman in Point Pleasant, just along from his statue.',
      cameo: 'Just then, Mothman fluttered past looking for a porch light, and gave us a polite little bow.',
      again: 'Mothman! Have you finished with my reading lamp yet, old chap?',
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
    },
    {
      id: 'greys', name: 'The Greys', short: 'the Greys', where: 'Outer space, and Roswell, New Mexico', first: '1947',
      habitats: ['backyard', 'moon', 'beach', 'mountain', 'forest', 'desert', 'farm', 'spaceship', 'airport'], size: 0.75, moves: 'walk',
      gasp: 'Heavens to Betsy! A flying saucer, and a little grey visitor with enormous black eyes!',
      relation: 'Those are the Greys, old friends from outer space. They borrowed my lawnmower to make a crop circle, and brought it back with a thank-you note.',
      history: [
        'In July 1947, something fell out of the sky onto a ranch near Roswell, in New Mexico.',
        'The army said it was a weather balloon, but lots of people believe it was a flying saucer.',
        'Visitors from space are often drawn as small grey people with big heads and big black eyes, and people call them the Greys.',
        'Roswell now has a UFO museum, and a UFO festival every summer.',
      ],
      fact: 'Many crop circles in England were made by two gentlemen with a plank and some rope, who owned up in 1991.',
      cameo: 'Just then, one of the Greys waved from a little flying saucer, and zoomed off into the sky.',
      again: 'The Greys, back again! I do hope you have not come for the lawnmower.',
    },
    {
      id: 'littlemen', name: 'The Little Green Men', short: 'the Little Green Men', where: 'Kelly, near Hopkinsville, Kentucky', first: '1955',
      habitats: ['backyard', 'forest', 'moon', 'farm', 'fair', 'spaceship'], size: 0.6, moves: 'hover',
      gasp: 'Bless my bow tie! Little silvery fellows, with great big pointed ears!',
      relation: 'Those are the Little Green Men. We had a picnic once, and their ears are even bigger than my feet. Not that my feet are big.',
      history: [
        'In the summer of 1955, a family on a farm near Hopkinsville, Kentucky, said some little visitors came to their farmhouse in the night.',
        'They were about as tall as a small child, with big pointed ears and round glowing eyes.',
        'The newspapers called them little green men, although the family said they were silver all over.',
        'Today the little town of Kelly holds a Little Green Men festival to remember them.',
      ],
      fact: 'The family said the little visitors seemed to float along, rather than walk.',
      cameo: 'Just then, one of the Little Green Men floated past, silver from head to toe, and wiggled his great big ears at us.',
      again: 'The Little Green Men again! Your ears are looking very well, I must say.',
    },
    {
      id: 'flatwoods', name: 'The Flatwoods Monster', short: 'the Flatwoods Monster', where: 'Flatwoods, West Virginia', first: '1952',
      habitats: ['forest', 'mountain', 'backyard', 'desert', 'spaceship'], size: 1.7, moves: 'hover',
      gasp: 'Good gracious! A tall visitor with a pointed hood, shaped like the ace of spades!',
      relation: 'That is the Flatwoods Monster, a very tall and very polite visitor. He floats instead of walking, which he says saves a fortune on shoes.',
      history: [
        'In September 1952, some boys in Flatwoods, West Virginia, saw a bright light come down on a hill.',
        'They climbed up with a grown-up and some friends, and said they saw a very tall visitor with a round red face and glowing eyes.',
        'Behind its head was a tall pointed hood, shaped just like the ace of spades.',
        'Today the county has giant chairs shaped like him, and a museum all about him.',
      ],
      fact: 'He is also called the Braxton County Monster, after the county where he was seen.',
      cameo: 'Just then, the Flatwoods Monster floated by in his tall pointed hood, and gave us a very polite nod.',
      again: 'The Flatwoods Monster! Still floating, I see. Very sensible.',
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
    },
    {
      id: 'skunkape', name: 'The Skunk Ape', short: 'the Skunk Ape', where: 'The swamps of Florida', first: 'The 1970s',
      habitats: ['swamp', 'forest', 'backyard', 'beach', 'store', 'jungle', 'kitchen'], size: 1.25, moves: 'walk',
      gasp: 'Goodness! What is that smell? And who is that large, hairy fellow behind your creature?',
      relation: "That is the Skunk Ape, Bigfoot's cousin from Florida. No relation to me. None at all. I smell of buttered crumpets, and he smells of old cheese.",
      history: [
        'In the warm, wet swamps of Florida, people tell of the Skunk Ape, a big hairy creature a lot like Bigfoot.',
        'It gets its name from its smell, which is said to be very strong indeed.',
        'In the year 2000, somebody sent the police in Sarasota, Florida, two photographs of a large hairy creature.',
        'The letter with them said the creature had been helping itself to apples left out in a backyard.',
      ],
      fact: 'Florida has a Skunk Ape Research Headquarters, where visitors can learn all about it.',
      cameo: 'Just then, the Skunk Ape ambled past, smelling ever so strongly of old cheese, and waved hello.',
      again: 'The Skunk Ape again! I knew you were coming by the smell, old chap. Only joking.',
    },
    {
      id: 'lovelandfrog', name: 'The Loveland Frog', short: 'the Loveland Frog', where: 'Loveland, Ohio', first: '1955',
      habitats: ['lake', 'swamp', 'backyard', 'jungle', 'fair'], size: 0.7, moves: 'hop',
      gasp: 'I say! A frog, standing up on two legs, as tall as a child!',
      relation: 'That is the Loveland Frog. We do our morning exercises together, hopping along the river. Very good for the knees, especially big-boned knees.',
      history: [
        'In 1955, a man driving near Loveland, Ohio, said he saw three little frog-like people by the side of the road.',
        'In one telling, one of them held up a stick that gave off sparks, like a magic wand.',
        'In 1972, two police officers said they saw a frog about as tall as a child, standing on two legs near the Little Miami River.',
        'Years later, one of them said it might have been a big pet lizard that had wandered away from home.',
      ],
      fact: 'Real frogs cannot walk about on two legs, which makes the Loveland Frog very special indeed.',
      cameo: 'Just then, the Loveland Frog hopped past on two legs, gave a cheerful croak, and waved its little wand.',
      again: 'The Loveland Frog! Shall we do our hopping exercises, old friend?',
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
    },
    {
      id: 'nightcrawlers', name: 'The Fresno Nightcrawlers', short: 'the Fresno Nightcrawlers', where: 'Fresno, California', first: '2007',
      habitats: ['backyard', 'forest', 'school', 'store', 'farm', 'airport'], size: 0.85, moves: 'walk',
      gasp: 'Well I never! Two little white figures, walking along like a pair of trousers out for a stroll!',
      relation: 'Those are the Fresno Nightcrawlers. We go for long walks at night. They do all the walking, and I do all the talking.',
      history: [
        'In 2007, a security camera in Fresno, California, filmed two small white figures walking across a lawn at night.',
        'They seemed to be all legs, with no arms and hardly any body at all.',
        'In 2011, another camera, in Yosemite National Park, filmed some more of them.',
        'Nobody knows what they are, but they do look like a pair of trousers out for a walk.',
      ],
      fact: 'They are called Nightcrawlers because they have only ever been seen at night.',
      cameo: 'Just then, two Fresno Nightcrawlers walked past on their long white legs, like a pair of trousers out for a stroll.',
      again: 'The Fresno Nightcrawlers again! Out for another stroll, I see.',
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
    },
    {
      id: 'tsuchinoko', name: 'The Tsuchinoko', short: 'the tsuchinoko', where: 'The hills and fields of Japan', first: 'Long ago',
      habitats: ['forest', 'mountain', 'backyard', 'jungle'], size: 0.3, moves: 'hop',
      gasp: 'Heavens! A little round snake, bouncing along like a ball!',
      relation: 'That is the tsuchinoko, from Japan. We play leapfrog together, and it always wins. It can jump much further than I can.',
      history: [
        'In Japan, people tell of the tsuchinoko, a short snake that is wide in the middle, like a bottle.',
        'It is said to jump a very long way, and some even say it can talk.',
        'Some towns in Japan have offered a big prize to anybody who can find a real one.',
        'Nobody has won the prize yet.',
      ],
      fact: 'Its name means child of the mallet, because it is shaped like a little wooden mallet.',
      cameo: 'Just then, a tsuchinoko bounced past, as round as a bottle, and hopped clean over a puddle.',
      again: 'The tsuchinoko! Shall we have another game of leapfrog? You will win, of course.',
    },
    {
      id: 'bodmin', name: 'The Beast of Bodmin Moor', short: 'the Beast of Bodmin', where: 'Bodmin Moor, in Cornwall, England', first: 'The 1970s',
      habitats: ['forest', 'mountain', 'zoo', 'backyard', 'farm', 'castle'], size: 0.55, moves: 'walk',
      gasp: 'By Jove! A great big black cat, with glowing green eyes!',
      relation: 'That is the Beast of Bodmin, though really she is a great big shy cat. We take tea on the moor. She likes her milk without the tea.',
      history: [
        'On Bodmin Moor, in Cornwall, England, people have said for many years that they have seen a big black cat, like a panther.',
        'Lots of people have taken photographs and films of a large dark cat walking across the moor.',
        'In 1995, the British government looked into it, and said there was no proof of a big cat at all.',
        'But people on the moor still keep a lookout for her.',
      ],
      fact: 'In Britain, a big cat seen where no big cats should live is sometimes called an alien big cat.',
      cameo: 'Just then, the Beast of Bodmin padded past, a great big shy black cat, and purred hello.',
      again: 'The Beast of Bodmin! More milk, my dear? No tea, I know.',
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
    },
    {
      id: 'nordics', name: 'The Nordics', short: 'the Nordics', where: 'Outer space, and the California desert', first: '1952',
      habitats: ['desert', 'moon', 'spaceship', 'mountain', 'backyard', 'beach'], size: 1.3, moves: 'walk',
      gasp: 'Great galaxies! A very tall visitor in a shiny silver suit, with long golden hair!',
      relation: 'Those are the Nordics, visitors from the stars. They are terribly polite, and they always wipe their space boots before coming in.',
      history: [
        'In 1952, a man called George Adamski said he met a visitor with long golden hair in the California desert.',
        'He said the visitor came from the planet Venus, and wanted everybody on Earth to live in peace.',
        'Later stories said visitors like him came from the Pleiades, a little cluster of stars also called the Seven Sisters.',
        'People call these tall, kind visitors from the stories the Nordics.',
      ],
      fact: 'Nobody could live on Venus: under its thick clouds it is hotter than any oven in a kitchen, hot enough to melt lead.',
      cameo: 'Just then, one of the Nordics strolled past in a shiny silver suit, and gave us a very polite wave.',
      again: 'The Nordics again! Do come in, and mind your heads on the door frame.',
    },
  ];

  const byId = id => LIST.find(f => f.id === id) || null;

  /** A friend for a discovery made at a place: one that lives there, one not met yet first. */
  function pick(rng, placeKey, met) {
    const roll = typeof rng === 'function' ? rng : Math.random;
    const seen = new Set(met instanceof Set ? [...met] : (Array.isArray(met) ? met : []));
    const here = LIST.filter(f => f.habitats.includes(placeKey));
    const pool = here.length ? here : LIST.filter(f => f.habitats.includes('backyard'));      // a place none of them lives: one that visits backyards
    const fresh = pool.filter(f => !seen.has(f.id));
    const from = fresh.length ? fresh : pool;
    return from[Math.min(from.length - 1, Math.floor(roll() * from.length))] || null;
  }

  /** His lines for a meeting, in order: the first time (who it is, its story), or again. */
  function says(id, again) {
    const f = byId(id);
    if (!f) return [];
    return again ? [f.gasp, f.again, f.fact] : [f.gasp, f.relation].concat(f.history, [f.fact]);
  }
  /** Every line a friend can be given. */
  function lines(id) {
    const f = byId(id);
    return f ? [f.gasp, f.relation].concat(f.history, [f.fact, f.cameo, f.again]) : [];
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
  };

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
      art.draw(c, Number(t) || 0, S, K);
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

  return { LIST, byId, pick, says, lines, draw, portrait, wide, ids: () => LIST.map(f => f.id) };
})();
if (typeof window !== 'undefined') window.CryptidFriends = CryptidFriends;
