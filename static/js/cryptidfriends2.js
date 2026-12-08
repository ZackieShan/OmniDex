/* OmniDex cryptidfriends2.js: more of Professor Sasquatch's friends, the second list of real cryptids.
 *
 * Every one of them comes from a real legend or real reports: a lake, a river, a swamp, a mountain or a
 * sea where people say they have seen it, and when. Each is explained for a small child (`about`: who
 * it is, where it is said to be found, how old the story is) and told kindly, as a story ("people say"),
 * with a real fact beside it. Where a photograph or a story was a trick, or nobody has any evidence at
 * all, the professor says so.
 *
 * This file is loaded before cryptidfriends.js, which folds these in (an id it already has is skipped):
 *   window.CryptidFriendsMore = { list: [entries], art: { id: { w, bg: [top, bottom], draw(c, t, S, K, kit) } } }
 * An entry has the same fields as one of cryptidfriends.js: id, name, short, plural, where, first,
 * habitats (the Corner's places), size, moves, about (three short sentences), gasp, relation, history
 * (three or four sentences, the reader's more), fact, cameo, again, traits, temper and voice. A line
 * that is said can carry {a|b} choices (vary.js), so that it does not sound the same every time.
 *
 * A drawing is made in a box 100 high with the middle of its feet (or its waterline) at 0, 0, up being
 * minus, `w` wide. K(colour) is the colour, or the one dark of a silhouette; S is true in a silhouette,
 * where only what gives off light still shines. kit is cryptidfriends.js's own set of drawing helpers:
 * { oval, line, poly, fuzz, smile, glow, eye, star, SIL, TAU }.
 */
const CryptidFriendsMore = (function () {
  'use strict';

  // ---- who they are ----------------------------------------------------------------------------
  const list = [
    {
      id: 'kraken', name: 'The Kraken', short: 'the Kraken', plural: false,
      where: 'The cold seas off Norway, Iceland and Greenland', first: 'Hundreds of years ago',
      habitats: ['sea', 'ship', 'beach', 'bathtub'], size: 1.3, moves: 'swim',
      about: [
        'The Kraken is a giant sea creature with long curling arms, like an enormous squid or octopus.',
        'Sailors say it lives in the cold, deep seas near Norway, Iceland and Greenland.',
        'Sailors have told stories about it for hundreds of years.',
      ],
      gasp: '{Great barnacles|Shiver my timbers|Gracious me}! {Enormous|Gigantic} curly arms are waving out of the water behind your creature!',
      relation: 'That is the Kraken, an old friend from the cold seas of Norway. He is ever so grumpy if you wake him from his nap, so we always whisper.',
      history: [
        'Long ago, sailors from Norway and Iceland told of the kraken, a sea giant with arms longer than a ship.',
        'In 1752, a bishop in Norway called Erik Pontoppidan wrote that its back was so big that sailors took it for an island.',
        'People think the stories began with the giant squid, a real animal of the deep sea that can grow as long as a bus.',
        'In 2004, scientists in Japan took the very first photographs of a living giant squid, far down in the deep, dim sea.',
      ],
      fact: 'A giant squid has eyes as big as dinner plates, the better to see in the deep, dim sea.',
      cameo: 'Just then, the Kraken waved one long curly arm out of the waves, {ever so gently|very politely}, and sank back down.',
      again: '{The Kraken|Shh, it is the Kraken}! {Did we wake you from your nap, old chap?|Fancy a quiet game of cards, old chap?}',
      traits: ['swim', 'strong', 'dark'], temper: 'grumpy', voice: { who: 'he', pitch: 0.5, rate: 0.8 },
    },
    {
      id: 'caddy', name: 'Caddy, the Cadborosaurus', short: 'Caddy', plural: false,
      where: 'Cadboro Bay and the coast of British Columbia, Canada', first: '1933',
      habitats: ['sea', 'beach', 'ship', 'bathtub'], size: 1.0, moves: 'swim',
      about: [
        'Caddy is a long sea serpent with a head a little like a horse or a camel.',
        'People say Caddy swims in Cadboro Bay, near Victoria, and along the coast of British Columbia in Canada.',
        'Lots of people began telling of Caddy in 1933.',
      ],
      gasp: '{I say|Well I never}! A long neck with a head like a horse is popping out of the waves behind your creature!',
      relation: 'Why, that is Caddy, from the coast of British Columbia! We go kayaking together. Caddy does the swimming, and I hold on tight.',
      history: [
        'In 1933, people sailing near Victoria, in British Columbia, said they saw a long sea serpent with a head like a horse.',
        'A newspaper in Victoria named it Cadborosaurus, after Cadboro Bay, and people soon called it Caddy for short.',
        'Saurus means lizard in old Greek, the same word that ends the names of lots of dinosaurs.',
        'In 1995, two scientists even gave Caddy a proper scientific name: Cadborosaurus willsi.',
      ],
      fact: 'A real fish called the oarfish can grow longer than a giraffe is tall, and it might explain some sea serpent stories.',
      cameo: 'Just then, Caddy swam past with a long neck held high, and {bobbed a friendly hello|gave us a little bow}.',
      again: '{Caddy|Caddy, old friend}! {Ready for another paddle?|Shall we go kayaking again?}',
      traits: ['swim', 'tall', 'calm'], temper: 'kind', voice: { who: 'she', pitch: 1.05, rate: 0.92 },
    },
    {
      id: 'morgawr', name: 'Morgawr', short: 'Morgawr', plural: false,
      where: 'Falmouth Bay, in Cornwall, England', first: '1975',
      habitats: ['sea', 'beach', 'ship', 'castle'], size: 0.9, moves: 'swim',
      about: [
        'Morgawr is a big sea serpent with humps on its back and little stumpy horns on its head.',
        'People say it swims in Falmouth Bay, in Cornwall, at the far south-west tip of England.',
        'People first told of seeing it in 1975.',
      ],
      gasp: '{By Jove|Goodness gracious}! Humps in the water, and a head with two little stumpy horns!',
      relation: 'That is Morgawr, from Cornwall. We share a Cornish pasty every summer, though Morgawr always takes the bigger half. Sea giants have big tummies.',
      history: [
        'Its name, Morgawr, means sea giant in Cornish, the old language of Cornwall.',
        'In 1975, two people near Pendennis Point, by Falmouth, said they saw a humped creature with stumpy horns and a bristly neck.',
        'In 1976, a local newspaper was sent two blurry photographs of it, by somebody who never gave their full name.',
        'Most people now think those photographs were a trick, but the stories are still told in Cornwall.',
      ],
      fact: 'Basking sharks, the second biggest fish in the world, swim off Cornwall in summer, eating nothing but tiny plankton.',
      cameo: 'Just then, Morgawr swam by with its humps {all in a row|bobbing up and down}, and {tipped its stumpy horns at us|gave a cheerful splash}.',
      again: '{Morgawr|Morgawr, old friend}! {Have you saved me any pasty this time?|How is the sea in Cornwall?}',
      traits: ['swim', 'strong', 'hide'], temper: 'shy', voice: { who: 'he', pitch: 0.7, rate: 0.86 },
    },
    {
      id: 'bessie', name: 'Bessie, the Lake Erie Monster', short: 'Bessie', plural: false,
      where: 'Lake Erie, along the shore of Ohio', first: 'Over two hundred years ago',
      habitats: ['lake', 'beach', 'ship', 'bathtub'], size: 0.85, moves: 'swim',
      about: [
        'Bessie is a long, snake-like lake monster, grey or green, and about as long as a bus.',
        'People say she swims in Lake Erie, one of the Great Lakes, along the shore of Ohio near Sandusky.',
        'The oldest story about her is over two hundred years old.',
      ],
      gasp: '{Heavens|My stars}! A great long body is looping through the water behind your creature!',
      relation: 'That is Bessie, from Lake Erie! She lends me her sun hat on beach days. It is far too big for me, but she insists.',
      history: [
        'The oldest story says that in 1793, a ship\'s captain near Sandusky, in Ohio, surprised a great serpent in the shallow water.',
        'In the 1890s, newspapers began printing stories of fishermen seeing a huge snake-like creature in the lake.',
        'People call her South Bay Bessie, after a bay of Lake Erie, or Bessie for short.',
        'A hockey team in Cleveland was once even called the Lake Erie Monsters, after her.',
      ],
      fact: 'Lake Erie is the shallowest of the five Great Lakes, and in a cold winter it can freeze almost all the way across.',
      cameo: 'Just then, Bessie looped past in the water, {wearing her big sun hat|humming a little tune}, and waved hello with her tail.',
      again: '{Bessie|Bessie, my dear}! {Could I borrow that sun hat again?|What a lovely day for a swim.}',
      traits: ['swim', 'tall', 'calm'], temper: 'kind', voice: { who: 'she', pitch: 1.1, rate: 0.95 },
    },
    {
      id: 'altie', name: 'Altie, the Altamaha-ha', short: 'Altie', plural: false,
      where: 'The Altamaha River, near Darien, Georgia', first: '1830',
      habitats: ['lake', 'swamp', 'beach'], size: 0.75, moves: 'swim',
      about: [
        'Altie is a long river creature with flippers and a pointed snout, a little like a giant sturgeon or a dolphin.',
        'People say it swims in the Altamaha River and the salt marshes near the town of Darien, in Georgia.',
        'Stories of Altie are very old, and a ship\'s captain wrote about it in 1830.',
      ],
      gasp: '{Gracious|Well, bless my buttons}! Something long, with flippers, is arching out of the river behind your creature!',
      relation: 'That is Altie, from the Altamaha River in Georgia. We race paddle boats on Sundays. Altie wins every time, without even using a boat.',
      history: [
        'The Muscogee, or Creek, people who lived by the river long ago told of a great creature in its waters.',
        'In 1830, a newspaper in Savannah wrote that a ship\'s captain had seen a huge serpent near Darien.',
        'In 1981, a man boating on the river told of seeing it, and people all over America heard about Altie.',
        'People call the river creature the Altamaha-ha, and Altie for short.',
      ],
      fact: 'Atlantic sturgeon, real fish with rows of bony plates on their backs, swim in the Altamaha River and can leap right out of the water.',
      cameo: 'Just then, Altie arched out of the river, {flippers and all|with a great big splash}, and {dived back in|swam off downstream}.',
      again: '{Altie|Altie, old friend}! {Another paddle boat race, perhaps?|Still the fastest swimmer in Georgia, I see.}',
      traits: ['swim', 'dig', 'hide'], temper: 'shy', voice: { who: 'he', pitch: 0.85, rate: 0.92 },
    },
    {
      id: 'whitey', name: 'Whitey, the White River Monster', short: 'Whitey', plural: false,
      where: 'The White River, near Newport, Arkansas', first: '1915',
      habitats: ['lake', 'swamp', 'farm'], size: 0.8, moves: 'swim',
      about: [
        'Whitey is a huge grey river creature, with a big round body and wrinkly skin.',
        'People say Whitey lives in the White River, near the town of Newport, in Arkansas.',
        'People first told of Whitey in 1915.',
      ],
      gasp: '{Good heavens|By Jove}! Something big and grey is resting on the riverbank behind your creature!',
      relation: 'That is Whitey, from the White River in Arkansas. We nap on the riverbank together in the sunshine. Whitey snores louder than a foghorn.',
      history: [
        'People near Newport, Arkansas, first told of a huge grey creature in the White River in 1915.',
        'In 1937, a man who owned a farm by the river said he saw it, and that it looked as long as three cars.',
        'In 1971, people found giant three-toed footprints on an island in the river, each about fourteen inches long.',
        'In 1973, Arkansas made part of the river a refuge where nobody is allowed to bother the White River Monster.',
      ],
      fact: 'Elephant seals are named for the big floppy noses of the grown-up males, and some people think a lost one might have been Whitey.',
      cameo: 'Just then, Whitey {rolled over on the riverbank|bobbed up in the river} with a great grey splash, and gave a big, friendly bellow.',
      again: '{Whitey|Whitey, old friend}! {Another nap in the sunshine?|Have you been snoring again?}',
      traits: ['swim', 'strong', 'loud'], temper: 'kind', voice: { who: 'he', pitch: 0.55, rate: 0.82 },
    },
    {
      id: 'manipogo', name: 'Manipogo', short: 'Manipogo', plural: false,
      where: 'Lake Manitoba, in Manitoba, Canada', first: '1957',
      habitats: ['lake', 'beach', 'ship'], size: 0.85, moves: 'swim',
      about: [
        'Manipogo is a long lake creature with humps on its back, like a giant snake.',
        'People say it swims in Lake Manitoba, a huge lake on the prairies of Canada.',
        'People began telling of it in 1957.',
      ],
      gasp: '{I say|Goodness me}! A whole row of humps is gliding along the lake behind your creature!',
      relation: 'Why, that is Manipogo, from Lake Manitoba! Manipogo knitted us matching woolly hats, for the long Canadian winters.',
      history: [
        'In 1957, two men on Lake Manitoba said they saw a giant snake-like creature swimming in the water.',
        'Its name was made up to sound like Ogopogo, the famous lake creature of British Columbia.',
        'In 1962, two fishermen took a photograph of something long, with humps, swimming near their boat.',
        'People say Manipogo has cousins in other lakes of Manitoba, such as Winnipogo in Lake Winnipegosis.',
      ],
      fact: 'There is a park named after it, Manipogo Provincial Park, on the shore of Lake Manitoba.',
      cameo: 'Just then, Manipogo swam past with its humps all in a row, {wearing its woolly hat|and waved with the tip of its tail}.',
      again: '{Manipogo|Manipogo, old friend}! {Still wearing that woolly hat, I see.|How is the weather on the prairies?}',
      traits: ['swim', 'hide', 'cold'], temper: 'shy', voice: { who: 'he', pitch: 0.8, rate: 0.9 },
    },
    {
      id: 'memphre', name: 'Memphré', short: 'Memphre', plural: false,
      where: 'Lake Memphremagog, between Quebec and Vermont', first: '1816',
      habitats: ['lake', 'beach', 'ship'], size: 0.95, moves: 'swim',
      about: [
        'Memphre is a big lake creature: some say it is long like a serpent, and some say it has a long neck.',
        'People say it swims in Lake Memphremagog, a long lake shared by Quebec in Canada and Vermont in the United States.',
        'People wrote down the first stories about it in 1816.',
      ],
      gasp: '{Oh my word|Goodness gracious}! A long neck is rising out of the lake behind your creature!',
      relation: 'That is Memphre, from Lake Memphremagog! Memphre speaks French and English, and teaches me a new French word every summer. Bonjour, mon ami!',
      history: [
        'In 1816, people living by the lake told of seeing a great serpent in the water, and their stories were written down.',
        'The lake is so long that its top end is in Canada and its bottom end is in the United States.',
        'A diver called Jacques Boisvert, who explored the lake for many years, gave the creature its name, Memphre.',
        'He also started a club to collect every story of people seeing it.',
      ],
      fact: 'People who study lake monsters call it dracontology, from an old Greek word for dragon.',
      cameo: 'Just then, Memphre lifted its long neck out of the lake, said {bonjour|hello} {very politely|with a smile}, and slipped back under.',
      again: '{Memphre|Memphre, mon ami}! {What is the French word for today?|Bonjour, and hello!}',
      traits: ['swim', 'tall', 'talk'], temper: 'kind', voice: { who: 'she', pitch: 1.0, rate: 0.92 },
    },
    {
      id: 'iliamna', name: 'The Iliamna Lake Monster', short: 'the Iliamna Lake Monster', plural: false,
      where: 'Iliamna Lake, in Alaska', first: 'The 1940s',
      habitats: ['lake', 'northpole', 'mountain'], size: 0.65, moves: 'swim',
      about: [
        'The Iliamna Lake Monster is a huge, rarely seen animal, like a giant silvery fish.',
        'People say it lives in Iliamna Lake, the biggest lake in Alaska.',
        'The people of the lake have told of it for a very long time, and pilots began to report it in the 1940s.',
      ],
      gasp: '{Great glaciers|Brrr, my word}! A giant silvery fish is leaping out of the icy lake behind your creature!',
      relation: 'That is the Iliamna Lake Monster, from Alaska. It taught me to fish, though it always catches more than I do. Rather a lot more.',
      history: [
        'For a very long time, the Native people who live by Iliamna Lake have told of a great creature in its waters.',
        'In 1942, two bush pilots flying over the lake said they saw several huge silvery fish, as long as a rowing boat.',
        'Some think it could be a very big fish, such as a sturgeon or a sleeper shark.',
        'The lake is huge and deep, so there is plenty of room for something big to hide.',
      ],
      fact: 'Iliamna Lake is one of the very few lakes in the world where seals live in fresh water.',
      cameo: 'Just then, the Iliamna Lake Monster leapt {out of the icy water|clean out of the lake} with a {great silvery splash|flick of its tail}, and was gone.',
      again: '{The Iliamna Lake Monster|Ah, the Iliamna Lake Monster}! {Shall we go fishing again?|Still catching more fish than me, I suppose.}',
      traits: ['swim', 'cold', 'hide'], temper: 'shy', voice: { who: 'he', pitch: 0.7, rate: 0.86 },
    },
    {
      id: 'emelantouka', name: 'Emela-ntouka', short: 'the emela-ntouka', plural: false,
      where: 'The Likouala swamps, in the Republic of the Congo', first: '1954',
      habitats: ['swamp', 'jungle', 'lake'], size: 0.9, moves: 'walk',
      about: [
        'The emela-ntouka is a big, heavy animal like a rhinoceros, with one great horn on its nose and a thick tail.',
        'People say it lives in the rivers and swamps of the Likouala region, in the Republic of the Congo, in Africa.',
        'Its story was first written down in 1954.',
      ],
      gasp: '{Goodness gracious|Well I never}! A great horned head is rising out of the swamp behind your creature!',
      relation: 'That is the emela-ntouka, from the swamps of the Congo. We are on nodding terms only. One does not tickle a creature with a horn like that.',
      history: [
        'People of the Likouala swamps tell of the emela-ntouka, an animal as big as a buffalo, or bigger.',
        'Stories say it lives half in the water, eats leaves and plants, and that even elephants keep out of its way.',
        'In 1954, a game warden called Lucien Blancou first wrote about it, in a journal about animals.',
        'Some people wonder if it could be a rhinoceros that likes the water, but nobody knows.',
      ],
      fact: 'African forest elephants live in the same swamps: they are smaller than grassland elephants, with straighter tusks.',
      cameo: 'Just then, an emela-ntouka waded past in the swamp, {its great horn held high|munching a mouthful of leaves}, and {did not stop to say hello|gave us a slow nod}.',
      again: '{The emela-ntouka|Ah, the emela-ntouka}! {We shall keep a polite distance, as always.|A slow nod to you too.}',
      traits: ['strong', 'swim'], temper: 'wild', voice: { who: 'he', pitch: 0.5, rate: 0.8 },
    },
    {
      id: 'grootslang', name: 'The Grootslang', short: 'the Grootslang', plural: false,
      where: 'The Richtersveld, in South Africa', first: 'Long ago',
      habitats: ['desert', 'mountain'], size: 1.15, moves: 'walk',
      about: [
        'The Grootslang is a great snake with the head of an elephant, very old and very wise.',
        'People say it lives in a deep cave in the Richtersveld, a land of mountains and desert in South Africa.',
        'Its story is a very old legend of South Africa.',
      ],
      gasp: '{Bless my soul|By Jove}! A great long snake with an elephant\'s trunk is coiled up behind your creature!',
      relation: 'That is the Grootslang, from the Richtersveld. It is very old and very wise, and I always ask its advice. It thinks for a long time before it answers.',
      history: [
        'Its name means great snake, in Afrikaans, one of the languages of South Africa.',
        'One old story says that when the world was new, the Grootslang was made with an elephant\'s wisdom and a snake\'s strength.',
        'It is said to live in a deep cave called the Wonder Hole, full of glittering diamonds.',
        'Stories say the cave goes all the way under the land to the sea, many miles away.',
      ],
      fact: 'The Richtersveld has so many unusual plants that part of it is a World Heritage Site, looked after for the whole world.',
      cameo: 'Just then, the Grootslang uncoiled itself {slowly and grandly|in the sunshine}, raised its trunk to us, and slid away into its cave.',
      again: '{The Grootslang|Ah, the Grootslang}! {Have you a wise word for me today?|Do take your time, old friend. There is no hurry.}',
      traits: ['strong', 'dig', 'calm'], temper: 'shy', voice: { who: 'he', pitch: 0.55, rate: 0.8 },
    },
    {
      id: 'inkanyamba', name: 'The Inkanyamba', short: 'the Inkanyamba', plural: false,
      where: 'Howick Falls, in KwaZulu-Natal, South Africa', first: 'Long ago',
      habitats: ['lake', 'mountain'], size: 1.1, moves: 'swim',
      about: [
        'The Inkanyamba is a great serpent of the waters, with a long body like an eel and a head like a horse.',
        'People say it lives in the deep pool below Howick Falls, in KwaZulu-Natal, South Africa.',
        'It comes from the old traditions of the Zulu and Xhosa peoples.',
      ],
      gasp: '{Gracious|My word}! A great serpent with a head like a horse is rising from the pool behind your creature!',
      relation: 'That is the Inkanyamba, a great and powerful serpent of the waters. We bow to each other most respectfully, and I wipe my feet before visiting its pool.',
      history: [
        'In the traditions of the Zulu and Xhosa peoples of South Africa, the Inkanyamba is a powerful serpent of the waters.',
        'People say it lives in the deep pool at the foot of Howick Falls, and they treat its home with great respect.',
        'In the stories, the great summer storms come when the Inkanyamba travels across the sky.',
        'Some even say it flies between the falls and a lake nearby, called Midmar, to visit its mate.',
      ],
      fact: 'Howick Falls is about three hundred and ten feet tall, and its Zulu name means place of the tall one.',
      cameo: 'Just then, the Inkanyamba lifted itself from its pool in a {great shining arc|swirl of spray}, and thunder rumbled {far away|softly in the hills}.',
      again: '{The Inkanyamba|Greetings, Inkanyamba}! {We bow to you most respectfully.|I hope the storms have been gentle this year.}',
      traits: ['swim', 'fly', 'loud'], temper: 'shy', voice: { who: 'he', pitch: 0.6, rate: 0.84 },
    },
    {
      id: 'yeren', name: 'The Yeren', short: 'the Yeren', plural: false,
      where: 'The Shennongjia mountains, in Hubei, China', first: 'Hundreds of years ago',
      habitats: ['forest', 'mountain', 'jungle'], size: 1.35, moves: 'walk',
      about: [
        'The Yeren is a tall, hairy wild man that walks on two legs, with reddish-brown hair.',
        'People say it lives in the forested mountains of Shennongjia, in Hubei, China.',
        'Stories of the Yeren are hundreds of years old.',
      ],
      gasp: '{Great Scott|By Jove}! A tall fellow with long reddish hair is peeping out from the trees behind your creature!',
      relation: 'That is the Yeren, from the mountains of China. Bigfoot\'s cousin, they say. Not mine, I hasten to add. No relation whatsoever.',
      history: [
        'In China, people have told of the Yeren, which means wild man, for hundreds of years.',
        'In 1976, a group of forest officials driving at night in Shennongjia said they met a tall creature covered in reddish hair.',
        'The next year, Chinese scientists sent over a hundred people to search the mountains, and they brought back hairs and footprints.',
        'Nobody has found a Yeren yet, but people still keep a lookout in the misty mountains.',
      ],
      fact: 'Shennongjia is home to golden snub-nosed monkeys, which have golden fur and bright blue faces.',
      cameo: 'Just then, the Yeren strolled past {between the trees|with a bamboo stick}, and gave us a {shy little wave|gentle nod}.',
      again: '{The Yeren|Ah, the Yeren}! {Do send my regards to the golden monkeys.|Still no relation, I must say.}',
      traits: ['strong', 'hide', 'track'], temper: 'shy', voice: { who: 'he', pitch: 0.62, rate: 0.84 },
    },
    {
      id: 'hibagon', name: 'The Hibagon', short: 'the Hibagon', plural: false,
      where: 'Mount Hiba, in Hiroshima Prefecture, Japan', first: '1970',
      habitats: ['forest', 'mountain', 'farm', 'backyard'], size: 1.0, moves: 'walk',
      about: [
        'The Hibagon is a dark, hairy creature that walks on two legs, with a face a little like a gorilla\'s.',
        'People say it lives on Mount Hiba and in the Hiba mountains of Hiroshima Prefecture, in Japan.',
        'People first reported it in 1970.',
      ],
      gasp: '{Heavens|Goodness me}! A small, dark, hairy fellow is peeping out of the rice field behind your creature!',
      relation: 'That is the Hibagon, from the mountains of Japan. We share rice balls at picnics. It eats three to my one, and then it bows to say thank you.',
      history: [
        'In the summer of 1970, people near Mount Hiba said they saw a hairy creature walking on two legs.',
        'It was said to be a little shorter than a grown-up, with dark hair, a wide face and big bright eyes.',
        'The town of Saijo even opened a special desk at its town office for people to report seeing it.',
        'Sightings went on until 1974, and the next year the town said Hibagon fever was over.',
      ],
      fact: 'Japanese macaques, known as snow monkeys, live farther north than any other monkey in the world.',
      cameo: 'Just then, the Hibagon {peeped out from behind a tree|tiptoed across a rice field}, {bowed politely|held up a rice ball}, and hurried away.',
      again: '{The Hibagon|Ah, the Hibagon}! {Rice balls for two again, my friend?|Three for you and one for me, as usual?}',
      traits: ['strong', 'hide', 'cold'], temper: 'shy', voice: { who: 'he', pitch: 0.68, rate: 0.88 },
    },
    {
      id: 'mawas', name: 'The Mawas', short: 'the Mawas', plural: false,
      where: 'The rainforests of Johor, in Malaysia', first: 'Long ago',
      habitats: ['jungle', 'forest', 'farm'], size: 1.3, moves: 'walk',
      about: [
        'The Mawas is a big, hairy ape that walks on two legs, like a Bigfoot of the rainforest.',
        'People say it lives in the rainforests of Johor, at the southern tip of Malaysia.',
        'People in Malaysia have told of it for a long time, and many people reported it in 2005.',
      ],
      gasp: '{Good gracious|Well I never}! A great hairy arm is reaching down from the jungle trees behind your creature!',
      relation: 'That is the Mawas, from the rainforests of Malaysia. It taught me to swing on vines. I let go far too soon, and landed in a puddle.',
      history: [
        'People in Malaysia have long told stories of big hairy creatures that live deep in the forest.',
        'In 2005, three workers near Kota Tinggi, in Johor, said they saw big hairy creatures, and found footprints longer than a ruler.',
        'In 2006, the park rangers of Johor went into the forest to look for it, but they found no Mawas.',
        'Some think people saw a big macaque monkey, standing up on its back legs.',
      ],
      fact: 'Malayan tapirs live in the same forests: they are black and white, with a short, wiggly nose.',
      cameo: 'Just then, the Mawas swung past {on a long jungle vine|through the treetops}, and {waved with its foot|gave a hoot hello}.',
      again: '{The Mawas|Ah, the Mawas}! {No more vine swinging for me, thank you.|Do mind the puddles, old chap.}',
      traits: ['strong', 'hide', 'paws'], temper: 'shy', voice: { who: 'he', pitch: 0.64, rate: 0.86 },
    },
    {
      id: 'ningen', name: 'The Ningen', short: 'the Ningen', plural: false,
      where: 'The icy seas near Antarctica, in stories from Japan', first: 'The 2000s',
      habitats: ['sea', 'northpole', 'ship'], size: 1.15, moves: 'swim',
      about: [
        'The Ningen is a huge, smooth, pale white sea creature, shaped a little like a person.',
        'Stories say it swims in the icy seas near Antarctica, at the bottom of the world.',
        'It is a new legend, first told on the internet in Japan in the 2000s.',
      ],
      gasp: '{Brrr, goodness|Great icebergs}! Something big and pale white is floating up out of the icy sea behind your creature!',
      relation: 'That is the Ningen, from the icy seas near Antarctica. Between you and me, it is a made-up story from the internet. But a very polite one.',
      history: [
        'The Ningen story began in the 2000s, when people in Japan wrote about it on the internet.',
        'They said sailors on a ship near Antarctica saw a huge pale creature, shaped like a person, come up out of the sea.',
        'Its name means human in Japanese, because of its shape.',
        'There is no real evidence for it at all: it is a modern legend that people enjoyed telling and drawing.',
      ],
      fact: 'The seas near Antarctica are so cold that some fish there make their own antifreeze, to keep from freezing solid.',
      cameo: 'Just then, the Ningen floated up {out of the icy sea|beside an iceberg}, {blinked its big round eyes|waved a pale white hand}, and sank back down.',
      again: '{The Ningen|Ah, the Ningen}! {Still only a story, my friend?|Keeping cool, I see.}',
      traits: ['swim', 'cold', 'hide'], temper: 'shy', voice: { who: '', pitch: 0.8, rate: 0.8 },
    },
    {
      id: 'brayroad', name: 'The Beast of Bray Road', short: 'the Beast of Bray Road', plural: false,
      where: 'Bray Road, near Elkhorn, Wisconsin', first: 'The late 1980s',
      habitats: ['farm', 'forest', 'backyard', 'fair'], size: 1.0, moves: 'walk',
      about: [
        'The Beast of Bray Road is a big furry creature like a wolf, which can walk on four legs or stand up on two.',
        'People say it roams the quiet country roads near Elkhorn, in Wisconsin.',
        'People first reported it in the late 1980s.',
      ],
      gasp: '{By Jove|Gracious me}! A big furry fellow with pointy ears is standing up on two legs behind your creature!',
      relation: 'That is the Beast of Bray Road, from the farmland of Wisconsin. Terribly shy, and very fond of cheese. Wisconsin cheese, naturally.',
      history: [
        'In the late 1980s, people driving along Bray Road, near Elkhorn, said they saw a large furry creature like a wolf.',
        'Some said it ran on four legs like a dog, and others said it stood up on two legs and walked.',
        'In 1991, a newspaper reporter called Linda Godfrey wrote about it, and soon the whole country had heard of it.',
        'It is very shy, and every time someone sees it, it slips away into the cornfields.',
      ],
      fact: 'Wolves once lived all over Wisconsin, and today wild wolves live in its northern forests again.',
      cameo: 'Just then, the Beast of Bray Road trotted past {on all four legs|with its nose in the air}, {stood up for a moment|sniffed the breeze}, and slipped away into the corn.',
      again: '{The Beast of Bray Road|Ah, the Beast of Bray Road}! {I brought you some Wisconsin cheese.|Shy as ever, I see.}',
      traits: ['track', 'smell', 'hide'], temper: 'shy', voice: { who: 'he', pitch: 0.72, rate: 0.9 },
    },
    {
      id: 'ozarkhowler', name: 'The Ozark Howler', short: 'the Ozark Howler', plural: false,
      where: 'The Ozark Mountains of Arkansas, Missouri and Oklahoma', first: 'The 1990s',
      habitats: ['mountain', 'forest', 'backyard'], size: 0.85, moves: 'walk',
      about: [
        'The Ozark Howler is as big as a bear, with shaggy black fur, little horns and eyes that shine at night.',
        'People say it roams the hills and forests of the Ozark Mountains, in Arkansas, Missouri and Oklahoma.',
        'Its story spread in the 1990s, and some people say it is much older.',
      ],
      gasp: '{Goodness|My stars}! A shaggy black fellow with little horns is howling at the moon behind your creature!',
      relation: 'That is the Ozark Howler, from the Ozark Mountains. We sing together on moonlit nights. It does the howling, and I do the harmonies.',
      history: [
        'In the Ozark Mountains, people tell of the Ozark Howler, a shaggy black creature named after its long, strange howl.',
        'They say its howl sounds like a wolf and an elk calling at the same time.',
        'Some people think a college student made up much of the story in the 1990s, to see who would believe it.',
        'Others think people heard owls or bobcats calling in the night, which can sound very strange in the hills.',
      ],
      fact: 'Missouri has so many caves, over seven thousand of them, that it is called the Cave State.',
      cameo: 'Just then, the Ozark Howler sat on a hilltop, {lifted its horned head|looked up at the moon}, and let out a long, {wobbly|tuneful} howl.',
      again: '{The Ozark Howler|Ah, the Ozark Howler}! {Shall we sing a duet tonight?|Your howling has improved, old chap.}',
      traits: ['loud', 'dark', 'strong'], temper: 'shy', voice: { who: 'he', pitch: 0.58, rate: 0.84 },
    },
    {
      id: 'fouke', name: 'The Fouke Monster', short: 'the Fouke Monster', plural: false,
      where: 'Boggy Creek, near Fouke, Arkansas', first: 'Over fifty years ago',
      habitats: ['swamp', 'forest', 'farm', 'backyard'], size: 1.4, moves: 'walk',
      about: [
        'The Fouke Monster is a tall, hairy creature like an ape, with very long arms and a very strong smell.',
        'People say it lives in the woods and swamps around Boggy Creek, near the little town of Fouke, in Arkansas.',
        'People have told of it for over fifty years, and many reported it in 1971.',
      ],
      gasp: '{Good grief|Heavens above}! A tall, shaggy fellow with arms down to his knees is standing behind your creature!',
      relation: 'That is the Fouke Monster, from Boggy Creek in Arkansas. Very long arms. Very good at reaching the top shelf, which is handy in a library.',
      history: [
        'In 1971, a family near Fouke, in Arkansas, said a tall hairy creature came close to their house at night.',
        'Soon after, people found three-toed footprints in a field of soybeans nearby.',
        'A scientist pointed out that apes and monkeys have five toes, so he thought the footprints were made by a prankster.',
        'The story became famous all over America, and the town of Fouke is proud of its monster to this day.',
      ],
      fact: 'Arkansas has a park where anybody can search for real diamonds, the only place like it in the world.',
      cameo: 'Just then, the Fouke Monster {strode past|ambled along the creek}, {swinging its very long arms|scratching its head with a very long arm}, and waved from much too far away.',
      again: '{The Fouke Monster|Ah, the Fouke Monster}! {Could you reach that top shelf for me again?|Long arms and all, how lovely to see you.}',
      traits: ['strong', 'smell', 'loud'], temper: 'grumpy', voice: { who: 'he', pitch: 0.56, rate: 0.82 },
    },
    {
      id: 'honeyisland', name: 'The Honey Island Swamp Monster', short: 'the Honey Island Swamp Monster', plural: false,
      where: 'Honey Island Swamp, in Louisiana', first: '1963',
      habitats: ['swamp', 'forest', 'lake'], size: 1.4, moves: 'walk',
      about: [
        'The Honey Island Swamp Monster is a tall creature with long grey hair and big yellow eyes.',
        'People say it lives deep in the Honey Island Swamp, in Louisiana.',
        'People first reported it in 1963.',
      ],
      gasp: '{Mercy me|Goodness gracious}! A tall, grey, hairy fellow with big yellow eyes is wading through the swamp behind your creature!',
      relation: 'That is the Honey Island Swamp Monster, from the bayous of Louisiana. We go canoeing together, and it always spots the alligators before I do.',
      history: [
        'In 1963, a man who knew the swamp well said he saw a tall, grey, hairy creature in the Honey Island Swamp.',
        'Later, he and a friend found big footprints in the mud, with webbed toes like a duck\'s.',
        'It is said to smell very strongly, like a muddy swamp on a hot summer day.',
        'The swamp is a wild place of bayous and tall cypress trees, perfect for hiding in.',
      ],
      fact: 'The Honey Island Swamp got its name from the honeybees that once lived on a little island there.',
      cameo: 'Just then, the Honey Island Swamp Monster waded past {between the cypress trees|through the bayou}, {its yellow eyes twinkling|with a honeybee buzzing round its head}.',
      again: '{The Honey Island Swamp Monster|Ah, the Honey Island Swamp Monster}! {Any alligators about today?|Do mind the honeybees, old chap.}',
      traits: ['swim', 'smell', 'hide'], temper: 'grumpy', voice: { who: 'he', pitch: 0.6, rate: 0.84 },
    },
    {
      id: 'snallygaster', name: 'The Snallygaster', short: 'the Snallygaster', plural: false,
      where: 'Western Maryland, around Frederick County', first: 'The 1700s',
      habitats: ['farm', 'mountain', 'castle', 'fair', 'airport'], size: 1.0, moves: 'fly',
      about: [
        'The Snallygaster is a flying creature, part bird and part dragon, with a long shiny beak.',
        'People say it swoops over the hills and farms of western Maryland.',
        'Its story began with settlers from Germany in the 1700s.',
      ],
      gasp: '{Gadzooks|Great Scott}! Something with wings and a shiny silver beak is swooping down behind your creature!',
      relation: 'That is the Snallygaster, from the hills of Maryland. A dreadful show-off, always doing loop-the-loops. Lovely manners otherwise.',
      history: [
        'Settlers from Germany who came to Maryland in the 1700s told of a Schneller Geist, which means quick ghost.',
        'Over the years the name turned into Snallygaster, a flying creature with great wings and a long, pointed beak.',
        'In 1909, newspapers in the area were full of tall tales about it, with one big eye in the middle of its forehead.',
        'Some stories even say it had wriggly arms like an octopus.',
      ],
      fact: 'Farmers once painted seven-pointed stars on their barns to keep the Snallygaster away, and some barns still have them.',
      cameo: 'Just then, the Snallygaster {did a loop-the-loop|swooped across the sky}, its silver beak glinting in the sun, and zoomed away over the barns.',
      again: '{The Snallygaster|Ah, the Snallygaster}! {No loop-the-loops indoors, please.|Showing off again, I see.}',
      traits: ['fly', 'loud', 'strong'], temper: 'mischief', voice: { who: 'squeak', pitch: 1.25, rate: 1.05 },
    },
    {
      id: 'vanmeter', name: 'The Van Meter Visitor', short: 'the Van Meter Visitor', plural: false,
      where: 'Van Meter, Iowa', first: '1903',
      habitats: ['farm', 'backyard', 'school', 'store', 'airport'], size: 1.25, moves: 'fly',
      about: [
        'The Van Meter Visitor is a huge winged creature with a horn on its head that shines a bright beam of light.',
        'People say it flew over the little town of Van Meter, in Iowa.',
        'It was seen for a few nights in 1903, and then it was gone.',
      ],
      gasp: '{Good heavens|Bless my buttons}! A great winged creature is shining a light from its horn behind your creature!',
      relation: 'That is the Van Meter Visitor, from Iowa. It reads with me at bedtime, and it never needs a lamp. That horn is the best reading light in the world.',
      history: [
        'In 1903, people in the little town of Van Meter, in Iowa, said a huge creature with wings flew over the rooftops at night.',
        'They said a horn on its head shone a dazzling beam of light.',
        'After a few nights, it flew down into an old coal mine at the edge of town, and was never seen again.',
        'Some think a newspaper writer made the whole story up, but the town still loves its visitor.',
      ],
      fact: 'Today, Van Meter holds a festival every year to celebrate its winged visitor.',
      cameo: 'Just then, the Van Meter Visitor flew over the rooftops, {its horn shining like a lantern|sweeping its beam of light across the sky}, and {waved a wing|winked at us}.',
      again: '{The Van Meter Visitor|Ah, the Van Meter Visitor}! {Shall we read together at bedtime?|Do dim that horn a little, old chap.}',
      traits: ['fly', 'glow', 'dark'], temper: 'mischief', voice: { who: 'he', pitch: 0.78, rate: 0.9 },
    },
  ];

  // ---- how they are drawn ------------------------------------------------------------------------
  // A few shapes of our own, made with the kit's lines: a hump above the water, the ripples where the
  // water meets a body, a limb that gets thinner towards its tip, a band (a body of changing width
  // along a line of points), and the points along a curve.
  const TAU = Math.PI * 2;
  function hump(c, fill, x, r, h) {
    c.beginPath(); c.ellipse(x, 0, Math.max(0.5, Math.abs(r)), Math.max(1, Math.abs(h)), 0, Math.PI, TAU); c.closePath(); c.fillStyle = fill; c.fill();
  }
  function ripples(c, spots) {
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1.6;
    spots.forEach(([x, r]) => { c.beginPath(); c.ellipse(x, 0.5, Math.max(0.5, r), 2.2, 0, 0, Math.PI); c.stroke(); });
  }
  function taper(c, kit, color, pts, w0, w1) {
    for (let i = 1; i < pts.length; i++) {
      const k = (i - 1) / Math.max(1, pts.length - 2);
      kit.line(c, color, Math.max(0.6, w0 + (w1 - w0) * k), [pts[i - 1], pts[i]]);
    }
  }
  /** A body along a line of points, each point as wide as widths[i]: returns its two edges. */
  function band(c, fill, pts, widths) {
    const left = [], right = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const n = Math.hypot(dx, dy) || 1;
      dx /= n; dy /= n;
      const half = Math.max(0.3, widths[i]) / 2;
      left.push([pts[i][0] - dy * half, pts[i][1] + dx * half]);
      right.push([pts[i][0] + dy * half, pts[i][1] - dx * half]);
    }
    c.beginPath(); c.moveTo(left[0][0], left[0][1]);
    for (let i = 1; i < left.length; i++) c.lineTo(left[i][0], left[i][1]);
    for (let i = right.length - 1; i >= 0; i--) c.lineTo(right[i][0], right[i][1]);
    c.closePath(); c.fillStyle = fill; c.fill();
    return { left, right };
  }
  /** n + 1 points along a curve from p0 to p3 (two pulls between). */
  function curve(p0, p1, p2, p3, n) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const s = i / n, u = 1 - s;
      out.push([u * u * u * p0[0] + 3 * u * u * s * p1[0] + 3 * u * s * s * p2[0] + s * s * s * p3[0],
        u * u * u * p0[1] + 3 * u * u * s * p1[1] + 3 * u * s * s * p2[1] + s * s * s * p3[1]]);
    }
    return out;
  }
  const wave = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

  // id: { w: how wide, bg: [top, bottom] behind its portrait, draw(c, t, S, K, kit) }
  const art = {
    kraken: {
      w: 150, bg: ['#cde9f3', '#1d5d84'],
      draw(c, t, S, K, kit) {
        const { oval, poly, smile, eye } = kit;
        const skin = K('#d4643f'), deep = K('#b04e30');
        // five arms out of the water, each swaying and curling at its tip, with suckers along it
        [[-52, 48, -10, 0.0], [-36, 64, 9, 1.3], [-20, 42, -8, 2.4], [40, 58, 10, 3.1], [56, 40, -9, 4.2]].forEach(([bx, hgt, bend, ph], i) => {
          const b = bend + Math.sin(t * 1.5 + ph) * 4, dir = b >= 0 ? 1 : -1;
          const pts = wave(10, s => [bx + Math.sin(s * 2.4 + ph * 0.3) * b * s, -s * hgt]);
          const [tx, ty] = pts[pts.length - 1];
          for (let k = 1; k <= 7; k++) { const a = k / 7 * Math.PI * 1.3, r = 6.5 * (1 - k / 11); pts.push([tx + dir * (r - Math.cos(a) * r), ty - Math.sin(a) * r]); }
          taper(c, kit, i % 2 ? deep : skin, pts, 7.5, 1.8);
          if (!S) for (let k = 2; k < 10; k += 2) oval(c, '#f6c3a8', pts[k][0] + dir * 2.3, pts[k][1], 1.3, 1.1);
        });
        hump(c, deep, 8, 30, 26);
        oval(c, skin, 8, -44, 25, 28);
        if (!S) {
          oval(c, '#e88a62', -2, -58, 6, 9, -0.35);
          eye(c, 0, -44, 5.2, 0.4); eye(c, 17, -44, 5.2, 0.4);
          c.strokeStyle = '#7a2f1a'; c.lineWidth = 1.3; c.lineCap = 'round';
          c.beginPath(); c.moveTo(-5, -52); c.lineTo(4, -50.5); c.stroke();             // a grumpy brow, just woken
          c.beginPath(); c.moveTo(22, -52); c.lineTo(13, -50.5); c.stroke();
          smile(c, '#7a2f1a', 8.5, -32, 8, -1.6, 1.3);
          oval(c, '#f29a8c', -6, -36, 3, 1.8); oval(c, '#f29a8c', 23, -36, 3, 1.8);
        }
        // his nightcap, for he was having a nap
        c.save();
        c.translate(8, -68); c.rotate(Math.sin(t * 1.2) * 0.08);
        poly(c, K('#3f6fb5'), [[-20, 2], [20, 2], [18, -9], [30, -20], [12, -24], [-6, -16]]);
        if (!S) { kit.line(c, '#ffffff', 3.4, [[-19, 0], [19, 0]]); kit.line(c, '#e8eef8', 2, [[-8, -12], [14, -14]]); }
        oval(c, K('#ffffff'), 30, -21, 4.6, 4.6);
        c.restore();
        ripples(c, [[-52, 6], [-36, 6], [-20, 6], [8, 30], [40, 6], [56, 6]]);
      },
    },
    caddy: {
      w: 140, bg: ['#d9eef5', '#3c7d98'],
      draw(c, t, S, K, kit) {
        const { oval, poly, eye, smile } = kit;
        const skin = K('#7d6c47'), back = K('#66583a'), mane = K('#4a3e27'), bob = Math.sin(t * 1.4) * 2.4;
        [[12, 12, 13], [36, 11, 11], [58, 8, 8]].forEach(([x, r, h], i) => hump(c, i === 1 ? skin : back, x, r, h + bob * (i % 2 ? -0.6 : 0.6)));
        c.beginPath(); c.moveTo(64, 0); c.quadraticCurveTo(72, -6 + bob, 70, -13 + bob); c.quadraticCurveTo(66, -5, 60, 0); c.closePath(); c.fillStyle = back; c.fill();
        c.beginPath(); c.moveTo(-22, 0);
        c.bezierCurveTo(-20, -36, -24, -58, -40, -76 + bob);
        c.lineTo(-50, -70 + bob);
        c.bezierCurveTo(-36, -54, -34, -32, -40, 0);
        c.closePath(); c.fillStyle = skin; c.fill();
        c.strokeStyle = mane; c.lineWidth = 2.4; c.lineCap = 'round';
        for (let i = 0; i < 7; i++) { const y = -70 + i * 8 + bob * (1 - i / 7), x = -36 + i * 2.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5.5, y + 1.5); c.stroke(); }
        // a head like a horse's: a cheek, a long muzzle, two ears
        poly(c, skin, [[-45, -84 + bob], [-41, -95 + bob], [-38, -83 + bob]]);
        poly(c, skin, [[-52, -84 + bob], [-51, -95 + bob], [-46, -84 + bob]]);
        oval(c, skin, -47, -78 + bob, 11, 9, 0.2);
        oval(c, skin, -60, -73 + bob, 10, 6.5, 0.35);
        if (!S) {
          oval(c, '#a8966c', -63, -71 + bob, 6.5, 4.2, 0.35);
          oval(c, '#3b301d', -68, -73 + bob, 1, 0.75);
          eye(c, -48, -80 + bob, 2.5, -1);
          smile(c, '#3b301d', -61, -68 + bob, 5, 1.4, 0.9);
          c.strokeStyle = '#3f8f4a'; c.lineWidth = 1.7;
          c.beginPath(); c.moveTo(30, -10 - bob * 0.6); c.quadraticCurveTo(36, -17 - bob * 0.6, 40, -10 - bob * 0.6); c.quadraticCurveTo(43, -5, 47, -8); c.stroke();
        }
        ripples(c, [[-31, 11], [12, 14], [36, 13], [58, 10], [66, 6]]);
      },
    },
    morgawr: {
      w: 140, bg: ['#d6e6ee', '#3d6b86'],
      draw(c, t, S, K, kit) {
        const { oval, poly, eye, smile } = kit;
        const skin = K('#625c54'), back = K('#4b4741'), horn = K('#a0937f'), bob = Math.sin(t * 1.2 + 0.7) * 2.2;
        [[-58, 9, 9], [-38, 12, 14], [-16, 12, 13], [4, 9, 9]].forEach(([x, r, h], i) => hump(c, i % 2 ? skin : back, x, r, h + bob * (i % 2 ? 0.6 : -0.6)));
        c.beginPath(); c.moveTo(24, 0); c.bezierCurveTo(22, -30, 30, -52, 44, -66 + bob); c.lineTo(55, -61 + bob); c.bezierCurveTo(41, -48, 37, -28, 41, 0);
        c.closePath(); c.fillStyle = skin; c.fill();
        poly(c, horn, [[49, -73 + bob], [50, -82 + bob], [54, -74 + bob]]);
        poly(c, horn, [[57, -74 + bob], [60, -83 + bob], [62, -73 + bob]]);
        oval(c, skin, 55, -67 + bob, 13, 8.5, -0.15);
        c.strokeStyle = back; c.lineWidth = 1.8; c.lineCap = 'round';
        for (let i = 0; i < 6; i++) { const y = -60 + i * 8 + bob * (1 - i / 6), x = 44 - i * 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 4.5, y - 2.5); c.stroke(); }
        // a Cornish pasty, balanced on its biggest hump
        const py = -13.5 - bob * 0.6;
        c.beginPath(); c.ellipse(-38, py, 9, 6.5, 0, Math.PI, TAU); c.closePath(); c.fillStyle = K('#d9a441'); c.fill();
        if (!S) for (let k = 1; k < 8; k++) { const a = Math.PI + k / 8 * Math.PI; oval(c, '#b07d2a', -38 + Math.cos(a) * 8.2, py + Math.sin(a) * 5.8, 1.1, 1.1); }
        if (!S) {
          eye(c, 57, -70 + bob, 2.4, 1);
          oval(c, '#2a2622', 66, -66 + bob, 0.9, 0.7);
          smile(c, '#2a2622', 61, -63 + bob, 5, 1.5, 0.9);
        }
        ripples(c, [[-58, 10], [-38, 13], [-16, 13], [4, 10], [32, 11]]);
      },
    },
    bessie: {
      w: 145, bg: ['#dff0f7', '#4a87a8'],
      draw(c, t, S, K, kit) {
        const { oval, eye, smile } = kit;
        const skin = K('#6f8b68'), belly = '#a9c49a', hat = K('#e6c46a'), bob = Math.sin(t * 1.6) * 2.2;
        // three loops of a long body, through the water
        [[2, 13, 22], [30, 12, 18], [54, 10, 13]].forEach(([x, r, h], i) => {
          const hh = h + bob * (i % 2 ? -0.7 : 0.7);
          c.beginPath(); c.ellipse(x, 0, r, Math.max(2, hh), 0, Math.PI, TAU);
          c.strokeStyle = skin; c.lineWidth = 9; c.lineCap = 'butt'; c.stroke();
          if (!S) { c.beginPath(); c.ellipse(x, 0, Math.max(1, r - 3.4), Math.max(1, hh - 3.4), 0, Math.PI * 1.08, Math.PI * 1.92); c.strokeStyle = belly; c.lineWidth = 2; c.stroke(); }
        });
        c.beginPath(); c.moveTo(64, 0); c.quadraticCurveTo(70, -8 + bob, 74, -6 + bob); c.quadraticCurveTo(70, -4, 66, 0); c.closePath(); c.fillStyle = skin; c.fill();
        // her neck and head, and her sun hat
        const neck = curve([-30, 2], [-28, -22], [-44, -36], [-46, -56 + bob], 10);
        c.save(); c.beginPath(); c.rect(-90, -120, 180, 120); c.clip();             // (nothing below the waterline)
        taper(c, kit, skin, neck, 10, 8);
        c.restore();
        oval(c, skin, -50, -61 + bob, 12, 8, 0.15);
        if (!S) {
          eye(c, -51, -63 + bob, 2.5, -1);
          oval(c, '#3d4f39', -61, -60 + bob, 0.9, 0.7);
          smile(c, '#3d4f39', -55, -56 + bob, 6, 1.8, 1);
          oval(c, '#f2a7a0', -46, -58 + bob, 2.4, 1.4);
        }
        c.save();
        c.translate(-49, -69 + bob); c.rotate(-0.12);
        oval(c, hat, 0, 0, 16, 3.8);
        c.beginPath(); c.ellipse(0, -1, 8.5, 8, 0, Math.PI, TAU); c.closePath(); c.fillStyle = hat; c.fill();
        if (!S) { kit.line(c, '#d64d4d', 2.6, [[-8.2, -2], [8.2, -2]]); oval(c, '#f0d78f', -3, -5, 2.2, 1.4); }
        c.restore();
        ripples(c, [[-30, 7], [2, 15], [30, 14], [54, 12], [68, 5]]);
      },
    },
    altie: {
      w: 130, bg: ['#e1f0de', '#4d7f5e'],
      draw(c, t, S, K, kit) {
        const { oval, poly, eye, smile, line } = kit;
        const skin = K('#6e6a4e'), plate = K('#4f4b36'), bob = Math.sin(t * 1.3) * 2.2;
        c.save(); c.translate(0, -bob * 0.5);
        const spine = curve([46, 2], [24, -80], [-24, -78], [-50, -24], 16);
        const width = spine.map((_, i) => { const s = i / 16; return 3 + 15 * Math.sin(Math.PI * Math.min(1, s * 1.08)) + (s > 0.78 && s < 0.94 ? 3 : 0); });
        poly(c, skin, [[44, -2], [54, -12], [50, 1]]);                                // the tail fin, half under
        poly(c, skin, [[44, -2], [36, -12], [42, 2]]);
        // (edge.left runs along its back, the top of the arch; edge.right along its belly)
        [6, 10].forEach((k, j) => { const [x, y] = spine[k]; poly(c, plate, [[x, y + 4], [x + 7 - j * 3, y + 14], [x - 5, y + 8]]); });      // two flippers underneath
        const edge = band(c, skin, spine, width);
        if (!S) {
          band(c, '#cdc6a2', spine.slice(3, 15).map((p, i) => [(p[0] + edge.right[i + 3][0]) / 2, (p[1] + edge.right[i + 3][1]) / 2]), width.slice(3, 15).map(w => w * 0.36));
          for (let k = 2; k < 14; k += 1.5) { const i = Math.round(k), [x, y] = edge.left[i]; poly(c, '#4f4b36', [[x - 2, y], [x, y - 3], [x + 2, y], [x, y + 2]]); }
          const [hx, hy] = spine[14];
          eye(c, hx + 1, hy - 3, 2.3, -1);
          smile(c, '#3a3626', hx - 4, hy + 3, 4, 1.3, 0.9);
          line(c, '#3a3626', 0.8, [[spine[15][0], spine[15][1] + 2], [spine[15][0] + 1, spine[15][1] + 6]]);
          line(c, '#3a3626', 0.8, [[spine[15][0] + 3, spine[15][1] + 1], [spine[15][0] + 4, spine[15][1] + 5]]);
        } else {
          for (let k = 2; k < 14; k += 1.5) { const i = Math.round(k), [x, y] = edge.left[i]; poly(c, plate, [[x - 2, y], [x, y - 3], [x + 2, y], [x, y + 2]]); }
        }
        c.restore();
        // splashes where it left the river, and where it is going back in
        for (let k = 0; k < 5; k++) {
          const a = t * 2 + k * 1.3, up = ((t * 1.6 + k * 0.37) % 1);
          oval(c, 'rgba(225,245,255,0.8)', 46 + Math.cos(a) * 7, -2 - up * 10, 1.6 * (1 - up * 0.5), 1.6 * (1 - up * 0.5));
        }
        ripples(c, [[46, 12], [-40, 9]]);
      },
    },
    whitey: {
      w: 140, bg: ['#e6eef2', '#6b8a9c'],
      draw(c, t, S, K, kit) {
        const { oval, poly, smile, line } = kit;
        const skin = K('#9aa3a8'), dark = K('#7d868c'), breathe = Math.sin(t * 1.1) * 1.4;
        // the spiny ridge along its back
        for (let k = 0; k < 7; k++) { const a = Math.PI * (1.15 + k * 0.1), x = 8 + Math.cos(a) * 52, y = Math.sin(a) * (34 + breathe); poly(c, dark, [[x - 3, y + 1], [x, y - 5], [x + 3, y + 1]]); }
        c.beginPath(); c.ellipse(8, 0, 52, 34 + breathe, 0, Math.PI, TAU); c.closePath(); c.fillStyle = skin; c.fill();
        oval(c, dark, 30, -10, 13, 5, -0.35);                                    // a flipper, resting
        // its head, on the bank, with a droopy nose like an elephant seal's
        oval(c, skin, -42, -34, 17, 15);
        poly(c, dark, [[-44, -47], [-41, -55], [-38, -47]]);                      // a little horn on its forehead
        const droop = Math.sin(t * 1.1) * 1.2;
        taper(c, kit, skin, [[-50, -32], [-57, -28], [-60, -20 + droop], [-57, -13 + droop]], 9, 6);
        if (!S) {
          c.strokeStyle = '#c7ced2'; c.lineWidth = 1.2;
          [[-10, -20], [4, -26], [20, -24], [-4, -12]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 5, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); });
          smile(c, '#4d5559', -48, -38, 5, -1.8, 1.1);                                // sleeping eyes, shut tight
          smile(c, '#4d5559', -38, -38, 5, -1.8, 1.1);
          smile(c, '#4d5559', -45, -27, 6, 2, 1);
          oval(c, '#e3b3ad', -33, -30, 2.6, 1.5);
          [-1, 1].forEach(side => line(c, '#4d5559', 0.6, [[-54, -26], [-62, -27 + side * 3]]));
          // and it snores
          for (let k = 0; k < 3; k++) {
            const up = (t * 0.5 + k / 3) % 1, x = -30 + up * 16 + k * 2, y = -52 - up * 36, s = 3 + up * 3;
            line(c, `rgba(255,255,255,${(0.9 - up * 0.8).toFixed(2)})`, 1.2, [[x, y], [x + s, y], [x, y + s], [x + s, y + s]]);
          }
        }
        ripples(c, [[8, 52]]);
      },
    },
    manipogo: {
      w: 145, bg: ['#e3eef6', '#5b86a6'],
      draw(c, t, S, K, kit) {
        const { oval, eye, smile } = kit;
        const skin = K('#56483b'), back = K('#433830'), wool = K('#c8382f'), bob = Math.sin(t * 1.3 + 2) * 2.3;
        [[8, 12, 13], [32, 12, 12], [55, 9, 9]].forEach(([x, r, h], i) => hump(c, i === 1 ? skin : back, x, r, h + bob * (i % 2 ? 0.6 : -0.6)));
        c.beginPath(); c.moveTo(63, 0); c.quadraticCurveTo(70, -5 + bob, 72, -11 + bob); c.quadraticCurveTo(67, -5, 60, 0); c.closePath(); c.fillStyle = back; c.fill();
        const neck = curve([-26, 2], [-24, -26], [-40, -40], [-46, -58 + bob], 10);
        c.save(); c.beginPath(); c.rect(-90, -120, 180, 120); c.clip();             // (nothing below the waterline)
        taper(c, kit, skin, neck, 11, 8);
        c.restore();
        oval(c, skin, -51, -62 + bob, 13, 7, 0.1);
        if (!S) {
          eye(c, -52, -64 + bob, 2.4, -1);
          oval(c, '#2c241d', -62, -61 + bob, 0.9, 0.7);
          smile(c, '#2c241d', -56, -58 + bob, 6, 1.6, 1);
        }
        // its woolly hat, with a bobble
        c.save();
        c.translate(-49, -68 + bob); c.rotate(-0.1);
        c.beginPath(); c.ellipse(0, 0, 9.5, 9, 0, Math.PI, TAU); c.closePath(); c.fillStyle = wool; c.fill();
        if (!S) { kit.line(c, '#ffffff', 2.6, [[-9, -1.4], [9, -1.4]]); kit.line(c, '#ffffff', 1.5, [[-7, -5.6], [7, -5.6]]); }
        oval(c, K('#ffffff'), 0, -9.5, 3.6, 3.4);
        c.restore();
        ripples(c, [[-30, 9], [8, 14], [32, 14], [55, 11]]);
      },
    },
    memphre: {
      w: 140, bg: ['#e2f0ee', '#3f7a78'],
      draw(c, t, S, K, kit) {
        const { oval, poly, eye, smile } = kit;
        const skin = K('#3f8078'), back = K('#2f655e'), frill = K('#7cc0b0'), beret = K('#2c3e7a'), bob = Math.sin(t * 1.25 + 1) * 2.4;
        [[-56, 9, 9], [-32, 12, 14]].forEach(([x, r, h], i) => hump(c, i ? skin : back, x, r, h + bob * (i ? 0.6 : -0.6)));
        hump(c, back, 34, 15, 12);
        // a long neck, rising from the right, its head looking back
        const neck = curve([36, 2], [34, -40], [14, -54], [12, -76 + bob], 12);
        c.save(); c.beginPath(); c.rect(-90, -120, 180, 120); c.clip();             // (nothing below the waterline)
        taper(c, kit, skin, neck, 13, 8.5);
        c.restore();
        // a frilly crest down the back of its head
        [[18, -82], [22, -78], [24, -73]].forEach(([x, y], k) => poly(c, frill, [[x, y + bob], [x + 7, y - 4 + bob + Math.sin(t * 3 + k) * 0.8], [x + 2, y + 4 + bob]]));
        oval(c, skin, 8, -79 + bob, 12, 8, -0.1);
        oval(c, skin, -2, -76 + bob, 7, 5, 0.15);
        if (!S) {
          eye(c, 8, -81 + bob, 2.5, -1);
          oval(c, '#1f3e3a', -6, -77 + bob, 0.9, 0.7);
          smile(c, '#1f3e3a', 0, -73 + bob, 5, 1.5, 0.9);
          oval(c, '#f2a7a0', 13, -76 + bob, 2.2, 1.3);
        }
        // and a beret
        c.save();
        c.translate(9, -87 + bob); c.rotate(-0.25);
        oval(c, beret, 0, 0, 10, 3.6);
        kit.line(c, beret, 1.6, [[0, -3], [1, -6]]);
        c.restore();
        ripples(c, [[-56, 10], [-32, 13], [34, 16]]);
      },
    },
    iliamna: {
      w: 120, bg: ['#e8f2f8', '#5e7f99'],
      draw(c, t, S, K, kit) {
        const { oval, poly, eye, smile, line, star } = kit;
        const back = K('#7f909c'), silver = K('#b9c6ce'), fin = K('#6c7d89'), arc = Math.sin(t * 1.7) * 3;
        // a splash ring where it leapt from, and the snow that falls on the lake
        if (!S) for (let k = 0; k < 6; k++) { const x = -48 + ((k * 23 + t * 6) % 96), y = -96 + ((k * 37 + t * 14) % 90); star(c, 'rgba(255,255,255,0.85)', x, y, 1.5); }
        c.save();
        c.translate(0, -arc); c.rotate(0.3);
        poly(c, fin, [[34, -38], [52, -50], [46, -36], [52, -22]]);                // the tail
        oval(c, silver, 0, -38, 36, 12);
        c.beginPath(); c.ellipse(0, -38, 36, 12, 0, Math.PI * 1.05, Math.PI * 1.95); c.lineTo(30, -40); c.closePath(); c.fillStyle = back; c.fill();
        poly(c, fin, [[-4, -49], [8, -58], [12, -48]]);                            // the fin on its back
        poly(c, fin, [[-8, -28], [2, -20], [4, -29]]);
        for (let k = 0; k < 5; k++) poly(c, K('#5f6f7b'), [[-20 + k * 9, -49], [-17 + k * 9, -52], [-14 + k * 9, -49], [-17 + k * 9, -47]]);
        if (!S) {
          oval(c, '#e3e9ec', 0, -33, 26, 4.5);
          eye(c, -24, -40, 3, -1);
          smile(c, '#3e4a52', -30, -33, 5, 1.6, 1);
          line(c, '#3e4a52', 0.8, [[-33, -32], [-36, -27]]); line(c, '#3e4a52', 0.8, [[-30, -31], [-32, -26]]);
        }
        c.restore();
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI + t, up = (t * 1.4 + k * 0.29) % 1; oval(c, 'rgba(225,240,255,0.85)', Math.cos(a) * 14, -2 - up * 12, 1.5, 1.5); }
        ripples(c, [[0, 22], [0, 12]]);
      },
    },
    emelantouka: {
      w: 130, bg: ['#e3ecd3', '#5d7a45'],
      draw(c, t, S, K, kit) {
        const { oval, poly, eye, smile, line } = kit;
        const skin = K('#7a6b5d'), dark = K('#5e5246'), horn = K('#efe3c8'), reed = K('#4f7f3a'), sw = Math.sin(t * 1.4);
        [[-36, 1], [-48, 1.2], [50, 1.1], [58, 0.9]].forEach(([x, k]) => line(c, reed, 1.6, [[x, 0], [x + sw * 2 * k, -24 * k], [x + sw * 3 * k, -34 * k]]));
        taper(c, kit, dark, [[-36, -44], [-48, -40], [-56, -30 + sw * 2], [-60, -22 + sw * 3]], 9, 3.5);      // a heavy tail
        [[-26, dark], [18, dark], [-14, skin], [28, skin]].forEach(([x, col]) => { line(c, col, 11, [[x, -36], [x, -2]]); oval(c, col, x, -2, 6.5, 2.4); });
        oval(c, skin, -4, -42, 40, 21);
        oval(c, skin, 36, -46, 15, 12.5);
        oval(c, skin, 47, -41, 9.5, 7.5);
        // one great horn on its nose
        c.beginPath(); c.moveTo(44, -47); c.quadraticCurveTo(50, -60, 48, -72); c.quadraticCurveTo(54, -60, 52, -46); c.closePath(); c.fillStyle = horn; c.fill();
        oval(c, dark, 30, -58, 4.5, 3, -0.6);
        if (!S) {
          c.strokeStyle = '#6b5d50'; c.lineWidth = 1.2;
          [[-24, -38], [-6, -34], [12, -38]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 7, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); });
          eye(c, 39, -50, 2.2, 1);
          oval(c, '#3a3129', 54, -41, 1, 0.8);
          smile(c, '#3a3129', 50, -36.5, 5, 1.4, 0.9);
        }
        ripples(c, [[-26, 8], [-14, 8], [18, 8], [28, 8]]);
      },
    },
    grootslang: {
      w: 140, bg: ['#f3e2c7', '#a0714a'],
      draw(c, t, S, K, kit) {
        const { oval, poly, eye, line, glow, star } = kit;
        const scales = K('#7c7148'), under = K('#665c38'), grey = K('#8f8778'), ear = K('#9b9285'), tusk = K('#f2ead8'), sw = Math.sin(t * 1.2);
        // diamonds on the ground by its cave, glinting
        [[-50, -3], [-42, -2], [44, -3], [54, -2]].forEach(([x, y], k) => {
          poly(c, S ? 'rgba(200,235,255,0.8)' : '#d9f3ff', [[x - 3, y], [x, y - 4], [x + 3, y], [x, y + 2]]);
          if (Math.sin(t * 2.4 + k * 1.7) > 0.55) { glow(c, '#ffffff', x, y - 2, 0.8); star(c, '#ffffff', x + 1, y - 3, 3); }
        });
        // a great snake's body, in coils: the lowest first, each coil lying over the one below, then its neck
        const flick = Math.sin(t * 2) * 2;
        const coils = [
          [curve([58, -12 + flick], [46, 0], [-20, 2], [-40, -8], 12), 4, 15],
          [curve([-40, -8], [-56, -20], [14, -28], [32, -22], 12), 15, 14],
          [curve([32, -22], [48, -32], [2, -40], [-14, -36], 12), 14, 13],
          [curve([-14, -36], [-30, -42], [-14, -54], [-4, -60], 10), 13, 12],
        ];
        coils.forEach(([pts, w0, w1], n) => {
          const widths = pts.map((_, i) => w0 + (w1 - w0) * i / (pts.length - 1));
          band(c, n % 2 ? scales : under, pts, widths);
          if (!S) for (let i = 1; i < pts.length - 1; i += 2) { const [x, y] = pts[i]; poly(c, n % 2 ? '#655b37' : '#7c7148', [[x - 2.4, y], [x, y - 2.2], [x + 2.4, y], [x, y + 2.2]]); }
        });
        // an elephant's head on its neck: great ears, a wise face, two small tusks, a trunk that sways
        oval(c, ear, -20, -70, 11, 14, 0.25);
        oval(c, ear, 14, -70, 11, 14, -0.25);
        oval(c, grey, -3, -72, 15, 14);
        poly(c, tusk, [[-9, -61], [-13, -55], [-8, -58]]);
        poly(c, tusk, [[3, -61], [7, -55], [2, -58]]);
        taper(c, kit, grey, [[-3, -62], [-4, -54], [-7 + sw * 2, -47], [-5 + sw * 4, -41], [0 + sw * 4, -42]], 8, 3.4);
        if (!S) {
          oval(c, '#b4aa9b', -20, -70, 7, 9.5, 0.25); oval(c, '#b4aa9b', 14, -70, 7, 9.5, -0.25);
          eye(c, -9, -75, 2.3, 0); eye(c, 3, -75, 2.3, 0);
          c.strokeStyle = '#4f483f'; c.lineWidth = 1.1;
          c.beginPath(); c.arc(-9, -75.5, 2.6, Math.PI * 1.05, Math.PI * 1.95); c.stroke();     // eyes half shut, very wise
          c.beginPath(); c.arc(3, -75.5, 2.6, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
          [[-6, -66], [-5, -63], [-6, -57]].forEach(([x, y]) => line(c, '#7a7266', 0.7, [[x - 1.5, y], [x + 1.5, y]]));
        }
      },
    },
    inkanyamba: {
      w: 120, bg: ['#cfd9e6', '#3b5a78'],
      draw(c, t, S, K, kit) {
        const { oval, poly, eye, glow, line } = kit;
        const skin = K('#2f5d6b'), belly = '#7fb0b0', mane = K('#16323a'), cloud = K('#8693a3'), rise = Math.sin(t * 1.1) * 2;
        // the waterfall, pouring down behind
        c.strokeStyle = 'rgba(225,242,255,0.75)'; c.lineWidth = 1.4;
        for (let k = 0; k < 5; k++) { const x = 40 + k * 3.5, off = (t * 40 + k * 13) % 20; for (let y = -96 + off; y < 0; y += 20) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, Math.min(0, y + 12)); c.stroke(); } }
        // a storm cloud, and now and then a flash
        [[-38, -86, 8], [-28, -91, 10], [-16, -87, 8]].forEach(([x, y, r]) => oval(c, cloud, x, y, r, r * 0.85));
        oval(c, cloud, -27, -83, 19, 5.5);
        if (Math.sin(t * 2.7) > 0.72) { poly(c, '#ffe066', [[-26, -80], [-30, -70], [-25, -70], [-29, -60], [-20, -73], [-25, -73], [-21, -80]]); glow(c, '#fff2a8', -25, -70, 3, 6); }
        c.save(); c.translate(0, -rise);
        const body = curve([26, 2], [44, -34], [-24, -36], [-6, -64], 18);
        const w = body.map((_, i) => 18 - i * 0.4);
        // a mane down the back of its neck, flowing in the wind
        c.lineCap = 'round';
        for (let i = 10; i <= 18; i++) {
          const [x, y] = body[i], flow = Math.sin(t * 2.2 + i * 0.7) * 2.2, half = w[i] / 2;
          c.beginPath(); c.moveTo(x + half * 0.4, y - 1);
          c.quadraticCurveTo(x + half + 7, y - 3 + flow, x + half + 12 + flow, y + 5);
          c.strokeStyle = mane; c.lineWidth = 1.7; c.stroke();
        }
        const edge = band(c, skin, body, w);
        if (!S) band(c, belly, body.slice(1, 17).map((p, i) => [(p[0] * 2 + edge.right[i + 1][0]) / 3, (p[1] * 2 + edge.right[i + 1][1]) / 3]), w.slice(1, 17).map(x => x * 0.3));
        // a head like a horse's, with two pointed ears
        poly(c, skin, [[-6, -76], [-4, -86], [0, -77]]);
        poly(c, skin, [[-11, -77], [-10, -86], [-6, -78]]);
        oval(c, skin, -7, -70, 11, 9, -0.2);
        oval(c, skin, -18, -66, 9, 6, 0.3);
        if (!S) {
          eye(c, -9, -72, 2.3, -1);
          oval(c, '#16323a', -24, -66, 0.9, 0.7);
          c.strokeStyle = '#16323a'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-23, -62); c.quadraticCurveTo(-19, -60.5, -15, -62); c.stroke();
        }
        c.restore();
        ripples(c, [[26, 12], [8, 8]]);
      },
    },
    yeren: {
      w: 72, bg: ['#d9ead3', '#4e7a52'],
      draw(c, t, S, K, kit) {
        const { oval, line, fuzz, eye, smile } = kit;
        const p = t * 2.4, sw = Math.sin(p), bob = Math.abs(Math.cos(p)) * 1.4;
        const fur = K('#9c4f2a'), far = K('#7a3b1e'), cane = K('#6fae4f'), knot = K('#4f8a36');
        c.translate(0, -bob);
        line(c, far, 10, [[-7, -48], [-9 - sw * 2, -26], [-9 - sw * 4, -7]]); oval(c, far, -11 - sw * 4, -4, 7.5, 4);
        line(c, fur, 10, [[7, -48], [9 + sw * 2, -26], [9 + sw * 4, -7]]); oval(c, fur, 11 + sw * 4, -4, 7.5, 4);
        line(c, far, 8, [[-15, -80], [-22, -60], [-21 - sw * 4, -42]]);
        c.beginPath(); c.moveTo(-12, -46); c.bezierCurveTo(-18, -60, -22, -74, -19, -84); c.bezierCurveTo(-13, -91, 13, -91, 19, -84);
        c.bezierCurveTo(22, -74, 18, -60, 12, -46); c.closePath(); c.fillStyle = fur; c.fill();
        [[-15, -81, 7, 6], [15, -81, 7, 6], [-10, -48, 7, 4.5], [10, -48, 7, 4.5]].forEach(([x, y, rx, ry]) => fuzz(c, fur, x, y, rx, ry, 14, 0.32));
        // a bamboo stick, held in its right hand
        line(c, cane, 2.6, [[24, -94], [23, -2]]);
        for (let y = -84; y > -4; y -= 14) line(c, knot, 3.4, [[22.2, y], [24.8, y]]);
        c.beginPath(); c.moveTo(24, -94); c.quadraticCurveTo(30, -98, 34, -94); c.quadraticCurveTo(29, -93, 24, -94); c.fillStyle = cane; c.fill();
        line(c, fur, 8, [[15, -80], [21, -62], [23, -50]]); oval(c, fur, 23, -50, 4.6, 5);
        fuzz(c, fur, 0, -93, 10, 10.5, 18, 0.22);
        if (!S) {
          c.strokeStyle = '#c2703f'; c.lineWidth = 1.1;
          [[-12, -74], [-4, -66], [6, -76], [10, -62], [-8, -56], [2, -54]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 2, y + 4, x + 1, y + 8); c.stroke(); });
          oval(c, '#c99a74', 0, -91, 6.2, 6.6);
          eye(c, -2.5, -93, 1.7, 0); eye(c, 2.5, -93, 1.7, 0);
          oval(c, '#5a2c14', 0, -90, 1.3, 0.9);
          smile(c, '#5a2c14', 0, -87.6, 4.2, 1.8, 0.9);
        }
      },
    },
    hibagon: {
      w: 75, bg: ['#e6efe0', '#62806a'],
      draw(c, t, S, K, kit) {
        const { oval, line, fuzz, eye, smile, poly } = kit;
        const fur = K('#3d3632'), far = K('#2e2825'), face = '#8f7b6b', step = Math.sin(t * 2.2);
        line(c, far, 11, [[-8, -34], [-9 - step * 2, -6]]); oval(c, far, -10 - step * 2, -3, 8, 3.6);
        line(c, fur, 11, [[8, -34], [9 + step * 2, -6]]); oval(c, fur, 10 + step * 2, -3, 8, 3.6);
        fuzz(c, fur, 0, -44, 21, 22, 28, 0.12);
        fuzz(c, fur, 0, -74, 16, 15, 24, 0.14);
        // a rice ball, held up in both hands
        const lift = Math.max(0, Math.sin(t * 1.4)) * 3;
        line(c, fur, 8, [[-16, -56], [-12, -46 - lift]]); line(c, fur, 8, [[16, -56], [12, -46 - lift]]);
        poly(c, K('#fbfbf6'), [[-8, -40 - lift], [0, -54 - lift], [8, -40 - lift]]);
        if (!S) { poly(c, '#24302a', [[-6.5, -40 - lift], [6.5, -40 - lift], [5, -45 - lift], [-5, -45 - lift]]); }
        oval(c, fur, -11, -45 - lift, 4.4, 4); oval(c, fur, 11, -45 - lift, 4.4, 4);
        if (!S) {
          oval(c, face, 0, -72, 10.5, 9);
          c.strokeStyle = '#2a221f'; c.lineWidth = 2.2; c.lineCap = 'round';
          c.beginPath(); c.moveTo(-8.5, -78); c.quadraticCurveTo(0, -81.5, 8.5, -78); c.stroke();      // a heavy brow
          eye(c, -4, -75, 2.6, 0); eye(c, 4, -75, 2.6, 0);
          oval(c, '#3a2e29', -1.2, -70.5, 1, 0.8); oval(c, '#3a2e29', 1.2, -70.5, 1, 0.8);
          smile(c, '#3a2e29', 0, -67.5, 6, 2.4, 1);
          oval(c, '#e5a49b', -7, -69, 1.9, 1.1); oval(c, '#e5a49b', 7, -69, 1.9, 1.1);
        }
      },
    },
    mawas: {
      w: 80, bg: ['#d4ead0', '#3f6f45'],
      draw(c, t, S, K, kit) {
        const { oval, line, fuzz, eye, smile, poly } = kit;
        const fur = K('#4a3022'), far = K('#38231a'), vine = K('#3f7d36'), leaf = K('#5aa54a'), sway = Math.sin(t * 1.6);
        // a jungle vine from above, held in one long arm, ready to swing
        line(c, vine, 2, [[24 + sway * 2, -100], [26 + sway * 3, -82], [22 + sway * 2, -60]]);
        [[18, -98, -0.6], [30, -95, 0.5], [22, -86, -0.4]].forEach(([x, y, r]) => { c.save(); c.translate(x + sway * 2, y); c.rotate(r); oval(c, leaf, 0, 0, 6, 2.6); c.restore(); });
        line(c, far, 9, [[-8, -40], [-11, -22], [-9, -6]]); oval(c, far, -11, -3, 7.5, 3.4);
        line(c, fur, 9, [[8, -40], [11, -22], [9, -6]]); oval(c, fur, 11, -3, 7.5, 3.4);
        line(c, far, 8.5, [[-16, -64], [-25, -42], [-26 + sway, -16]]); oval(c, far, -26 + sway, -13, 5, 5.5);       // a long arm, down to its knees
        fuzz(c, fur, 0, -50, 19, 24, 28, 0.12);
        line(c, fur, 8.5, [[14, -64], [22, -76], [25 + sway * 2.6, -86]]); oval(c, fur, 25 + sway * 2.6, -86, 5, 5);
        fuzz(c, fur, 0, -80, 13, 12.5, 22, 0.14);
        if (!S) {
          oval(c, '#a8876b', 0, -78, 9.5, 8.4);
          oval(c, '#8f6f55', -9.5, -78, 3, 5); oval(c, '#8f6f55', 9.5, -78, 3, 5);       // its cheeks
          eye(c, -3.2, -81, 2, 0.4); eye(c, 3.2, -81, 2, 0.4);
          oval(c, '#3b2418', 0, -76.5, 1.5, 1);
          smile(c, '#3b2418', 0, -73.5, 5, 2, 1);
          poly(c, '#7a5038', [[-4, -90], [0, -95], [4, -90]]);
        }
      },
    },
    ningen: {
      w: 100, bg: ['#eef6fb', '#7aa3c2'],
      draw(c, t, S, K, kit) {
        const { oval, poly, smile, glow } = kit;
        const pale = S ? 'rgba(232,240,246,0.92)' : '#f3f7fb';          // its pale shape shows, even in the dark of a photograph
        const shade = S ? 'rgba(200,214,226,0.9)' : '#d7e3ec', ice = K('#dcefff'), rise = Math.sin(t * 1.1) * 3;
        poly(c, ice, [[22, 0], [30, -22], [40, -30], [50, -16], [48, 0]]);       // an iceberg behind
        if (!S) { poly(c, '#bcdaf2', [[40, -30], [50, -16], [48, 0], [42, 0], [44, -16]]); }
        c.save(); c.translate(0, -rise);
        if (S) glow(c, 'rgba(235,245,255,0.35)', 0, -40, 22, 34);
        const wave = Math.sin(t * 2.4) * 0.4;
        c.save(); c.translate(-22, -44); c.rotate(-0.5 + wave); oval(c, pale, 0, -10, 5.5, 14); c.restore();     // a hand, waving
        c.save(); c.translate(22, -40); c.rotate(0.45); oval(c, pale, 0, 10, 5.5, 13); c.restore();
        c.beginPath(); c.moveTo(-24, 2); c.bezierCurveTo(-30, -40, -22, -76, 0, -78); c.bezierCurveTo(22, -76, 30, -40, 24, 2); c.closePath(); c.fillStyle = pale; c.fill();
        c.beginPath(); c.moveTo(12, -70); c.bezierCurveTo(22, -60, 24, -30, 20, 2); c.lineTo(24, 2); c.bezierCurveTo(30, -40, 22, -74, 12, -70); c.fillStyle = shade; c.fill();
        oval(c, '#1c2730', -8, -54, 5, 6); oval(c, '#1c2730', 8, -54, 5, 6);
        if (!S) {
          oval(c, '#ffffff', -9.5, -56, 1.6, 1.8); oval(c, '#ffffff', 6.5, -56, 1.6, 1.8);
          smile(c, '#5f6f7b', 0, -42, 7, 2, 1.1);
          oval(c, '#f3c4c4', -14, -45, 2.6, 1.4); oval(c, '#f3c4c4', 14, -45, 2.6, 1.4);
        }
        c.restore();
        ripples(c, [[0, 26], [36, 14]]);
      },
    },
    brayroad: {
      w: 90, bg: ['#f0e6c8', '#8a7a4a'],
      draw(c, t, S, K, kit) {
        const { oval, poly, line, fuzz, eye, smile } = kit;
        const fur = K('#7a6a5a'), far = K('#62554a'), light = '#c7b6a0', wag = Math.sin(t * 5) * 0.25, pant = Math.sin(t * 6) > 0;
        c.save(); c.translate(-12, -42); c.rotate(-0.9 + wag); fuzz(c, fur, -10, 0, 14, 6.5, 22, 0.2); c.restore();         // a fluffy tail, wagging
        line(c, far, 9, [[-6, -40], [-11, -24], [-7, -5]]); oval(c, far, -8, -3, 6.5, 3);
        line(c, fur, 9, [[7, -40], [11, -24], [8, -5]]); oval(c, fur, 10, -3, 6.5, 3);
        fuzz(c, fur, 0, -52, 17, 22, 26, 0.12);
        if (!S) fuzz(c, light, 3, -54, 8, 13, 18, 0.15);
        // a wedge of Wisconsin cheese
        line(c, fur, 6.5, [[12, -64], [18, -54]]);
        poly(c, K('#f6c945'), [[12, -50], [30, -56], [30, -46], [12, -44]]);
        if (!S) { oval(c, '#d9a923', 19, -48.5, 1.6, 1.4); oval(c, '#d9a923', 25, -51, 1.2, 1.1); oval(c, '#d9a923', 26, -47, 1, 0.9); }
        oval(c, fur, 17, -52, 4.2, 3.8);
        line(c, far, 6.5, [[-12, -64], [-16, -50]]); oval(c, far, -16, -49, 3.8, 3.6);
        // a wolf's head with pointy ears and a long nose
        poly(c, fur, [[-9, -86], [-6, -100], [1, -88]]);
        poly(c, fur, [[3, -88], [9, -100], [12, -85]]);
        fuzz(c, fur, 2, -80, 12, 11, 22, 0.14);
        oval(c, fur, 13, -76, 10, 5.6, 0.1);
        oval(c, K('#2a211b'), 22, -77, 2.4, 2);
        if (!S) {
          poly(c, '#d9a5a0', [[-6, -88], [-5, -96], [-1, -88]]); poly(c, '#d9a5a0', [[4, -88], [8, -96], [10, -87]]);
          oval(c, light, 12, -73.5, 7, 3);
          eye(c, -1.5, -83, 2.1, 1); eye(c, 5.5, -83, 2.1, 1);
          smile(c, '#3b2f27', 15, -72, 6, 1.8, 1);
          if (pant) oval(c, '#ef8a95', 16, -69, 2.4, 3.2);
        }
      },
    },
    ozarkhowler: {
      w: 110, bg: ['#d6d3e8', '#4f4a78'],
      draw(c, t, S, K, kit) {
        const { oval, poly, line, fuzz, glow } = kit;
        const fur = K('#25232a'), far = K('#1b1a1f'), horn = K('#ddd2bc'), sw = Math.sin(t * 1.3);
        glow(c, '#fff6cc', -40, -86, 7, 7);                                        // the moon it howls at
        // the howl itself, rings going up into the night
        c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.3;
        for (let k = 0; k < 3; k++) {
          const up = (t * 0.7 + k / 3) % 1, r = 4 + up * 12;
          c.beginPath(); c.arc(42 + up * 8, -76 - up * 14, r, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
        }
        fuzz(c, fur, -38, -40, 9, 6, 14, 0.25);                                     // a shaggy tail
        [[-24, far], [16, far], [-14, fur], [26, fur]].forEach(([x, col]) => { line(c, col, 8.5, [[x, -32], [x, -3]]); oval(c, col, x + 1, -2, 5.5, 2.6); });
        fuzz(c, fur, -2, -38, 32, 15, 34, 0.16);
        // its head, lifted to howl, with two little horns
        c.save(); c.translate(30, -52); c.rotate(-0.55 + sw * 0.05);
        fuzz(c, fur, 0, 0, 11, 10, 20, 0.16);
        oval(c, fur, 10, -1, 9, 5.4);
        poly(c, horn, [[-6, -8], [-9, -19], [-2, -9]]);
        poly(c, horn, [[1, -9], [1, -20], [5, -8]]);
        oval(c, K('#141317'), 19, -1.5, 2, 1.6);
        oval(c, K('#3d1f2a'), 15, 3, 3, 2.4);                                        // its mouth, open in a long howl
        glow(c, '#ffd54a', 1, -3, 1.9, 1.4);                                         // eyes that shine at night
        c.restore();
      },
    },
    fouke: {
      w: 74, bg: ['#dfe6c8', '#5f6f3a'],
      draw(c, t, S, K, kit) {
        const { oval, line, fuzz, eye, smile } = kit;
        const fur = K('#5c3b25'), far = K('#462c1b'), reed = K('#6f8f3f'), p = t * 2, sw = Math.sin(p);
        [[-30, 1], [-24, 0.8], [30, 0.9]].forEach(([x, k]) => line(c, reed, 1.5, [[x, 0], [x + sw * k, -22 * k], [x + sw * 2 * k, -30 * k]]));
        line(c, far, 11, [[-7, -44], [-9 - sw * 2, -24], [-9 - sw * 3, -6]]); oval(c, far, -11 - sw * 3, -3, 8, 3.8);
        line(c, fur, 11, [[7, -44], [9 + sw * 2, -24], [9 + sw * 3, -6]]); oval(c, fur, 11 + sw * 3, -3, 8, 3.8);
        // very long arms, down past its knees
        line(c, far, 8.5, [[-16, -78], [-25, -52], [-25 + sw * 3, -20]]); oval(c, far, -25 + sw * 3, -17, 5, 6);
        c.beginPath(); c.moveTo(-12, -42); c.bezierCurveTo(-19, -58, -23, -74, -19, -84); c.bezierCurveTo(-12, -91, 12, -91, 19, -84);
        c.bezierCurveTo(23, -74, 19, -58, 12, -42); c.closePath(); c.fillStyle = fur; c.fill();
        line(c, fur, 8.5, [[16, -78], [25, -52], [25 - sw * 3, -20]]); oval(c, fur, 25 - sw * 3, -17, 5, 6);
        [[-15, -82, 7, 6], [15, -82, 7, 6], [-10, -44, 7, 4.5], [10, -44, 7, 4.5]].forEach(([x, y, rx, ry]) => fuzz(c, fur, x, y, rx, ry, 14, 0.32));
        fuzz(c, fur, 0, -92, 11, 10, 20, 0.3);                                       // a shaggy mop of hair
        if (!S) {
          c.strokeStyle = '#7d5638'; c.lineWidth = 1.1;
          [[-12, -72], [-4, -64], [6, -74], [10, -58], [-8, -54]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2, y + 5); c.stroke(); });
          oval(c, '#a5805f', 0, -88, 6.2, 6);
          eye(c, -2.6, -90, 1.7, 0); eye(c, 2.6, -90, 1.7, 0);
          oval(c, '#3a2112', 0, -87, 1.4, 0.9);
          smile(c, '#3a2112', 0, -84.5, 4.4, 1.9, 0.9);
        }
      },
    },
    honeyisland: {
      w: 72, bg: ['#dfe9d7', '#56704f'],
      draw(c, t, S, K, kit) {
        const { oval, line, fuzz, smile, glow, poly } = kit;
        const fur = K('#8f9491'), far = K('#737875'), web = K('#6d7d66'), sw = Math.sin(t * 1.8);
        // webbed feet in the shallow water
        [-10, 10].forEach(x => poly(c, web, [[x - 8, -1], [x - 2, -5], [x + 2, -5], [x + 8, -1], [x + 4, 0], [x, -1.5], [x - 4, 0]]));
        line(c, far, 11, [[-7, -46], [-9 + sw, -24], [-10, -4]]);
        line(c, fur, 11, [[7, -46], [9 - sw, -24], [10, -4]]);
        line(c, far, 8, [[-15, -78], [-22, -56], [-22 + sw * 2, -36]]);
        fuzz(c, fur, 0, -64, 18, 30, 36, 0.14);
        fuzz(c, fur, 0, -42, 16, 10, 26, 0.2);                                        // long shaggy fringe
        line(c, fur, 8, [[15, -78], [22, -56], [22 - sw * 2, -36]]);
        fuzz(c, fur, 0, -92, 10.5, 9.5, 20, 0.18);
        if (!S) {
          c.strokeStyle = '#b7bbb8'; c.lineWidth = 1.1;
          [[-10, -74], [-2, -66], [8, -76], [10, -58], [-8, -52], [0, -48]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 1.5, y + 4, x, y + 8); c.stroke(); });
          oval(c, '#b9b0a2', 0, -89, 6.4, 5.6);
          smile(c, '#3d3a36', 0, -85.4, 4.4, 1.7, 0.9);
        }
        glow(c, '#ffd54a', -2.6, -91, 1.7, 1.6); glow(c, '#ffd54a', 2.6, -91, 1.7, 1.6);    // big yellow eyes
        if (!S) { oval(c, '#3a3000', -2.6, -91, 0.6, 1.1); oval(c, '#3a3000', 2.6, -91, 0.6, 1.1); }
        // a honeybee, buzzing round its head
        const a = t * 2.6, bx = Math.cos(a) * 18, by = -96 + Math.sin(a) * 5;
        oval(c, S ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.85)', bx - 1, by - 2.6, 2.2, 1.4, -0.4);
        oval(c, K('#ffcd38'), bx, by, 3, 2);
        if (!S) { kit.line(c, '#2b2410', 0.8, [[bx - 0.6, by - 1.8], [bx - 0.6, by + 1.8]]); kit.line(c, '#2b2410', 0.8, [[bx + 1.2, by - 1.7], [bx + 1.2, by + 1.7]]); }
        ripples(c, [[-10, 9], [10, 9]]);
      },
    },
    snallygaster: {
      w: 140, bg: ['#dcecf8', '#6f8fb8'],
      draw(c, t, S, K, kit) {
        const { oval, poly, line, eye, smile } = kit;
        const scale = K('#4f8f5a'), wing = K('#7a5fa8'), tip = K('#5d4687'), beak = K('#c9d2d9'), tent = K('#8e5aa8');
        const flap = Math.sin(t * 5), hover = Math.sin(t * 2) * 2.4;
        c.translate(0, -4 + hover);
        // wings, part bird and part dragon
        [-1, 1].forEach(side => {
          c.save(); c.translate(side * 6, -50); c.rotate(side * (0.12 + flap * 0.2)); c.scale(side, 1);
          poly(c, wing, [[0, 0], [16, -21], [38, -25], [48, -15], [40, -12], [43, -5], [33, -3], [35, 3], [23, 2], [11, 7]]);
          if (!S) poly(c, '#9b85c9', [[3, -2], [18, -18], [33, -20], [25, -10], [13, 2]]);
          [[43, -8], [36, -1], [28, 3]].forEach(([x, y]) => oval(c, tip, x, y, 3.4, 2, 0.4));
          c.restore();
        });
        // a tail with a spade on its tip
        const tail = curve([-6, -30], [-18, -22], [-30, -20], [-38, -8], 8);
        taper(c, kit, scale, tail, 7.5, 3);
        poly(c, scale, [[-38, -8], [-44, -2], [-38, 2], [-34, -3]]);
        oval(c, scale, 0, -40, 15, 18);
        if (!S) { oval(c, '#a6d39a', 3, -37, 8.5, 12); [[-6, -47], [-2, -31], [-8, -37]].forEach(([x, y]) => oval(c, '#3f7748', x, y, 2, 1.4)); }
        line(c, K('#3b3b3b'), 1.6, [[-5, -23], [-6, -17]]); line(c, K('#3b3b3b'), 1.6, [[5, -23], [6, -17]]);
        // its head: one great eye in the middle of its forehead, a long shiny beak, and wriggly arms beneath
        oval(c, scale, 12, -64, 10.5, 9.5);
        poly(c, beak, [[19, -68], [52, -62], [19, -57]]);
        if (!S) line(c, '#ffffff', 1, [[23, -65], [44, -62]]);
        [0, 1, 2].forEach(k => { const x = 13 + k * 4, w = Math.sin(t * 4 + k) * 2; line(c, tent, 1.6, [[x, -56], [x + w, -50], [x - w * 0.6, -45]]); });
        if (!S) { eye(c, 11, -67, 4.4, 1); smile(c, '#2f5a36', 17, -59.5, 4, 1, 0.8); }
      },
    },
    vanmeter: {
      w: 140, bg: ['#2f3a63', '#141a33'],
      draw(c, t, S, K, kit) {
        const { oval, poly, line, eye, smile, glow } = kit;
        const skin = K('#6d5f55'), wing = K('#5a4a3f'), bone = K('#3f342c'), horn = K('#e8dfc8');
        const flap = Math.sin(t * 4.2), hover = Math.sin(t * 2.1) * 2.4, sweep = Math.sin(t * 0.9) * 0.12;
        c.translate(0, -6 + hover);
        // the beam from its horn
        c.save(); c.translate(10, -92); c.rotate(sweep);
        c.beginPath(); c.moveTo(0, 0); c.lineTo(52, -4); c.lineTo(52, 22); c.closePath(); c.fillStyle = 'rgba(255,242,170,0.32)'; c.fill();
        c.restore();
        // great leathery wings
        [-1, 1].forEach(side => {
          c.save(); c.translate(side * 8, -54); c.rotate(side * (0.08 + flap * 0.18)); c.scale(side, 1);
          poly(c, wing, [[0, 0], [20, -19], [52, -22], [47, -10], [39, -14], [37, -2], [27, -7], [22, 5], [10, 3]]);
          line(c, bone, 1.4, [[0, 0], [20, -19], [52, -22]]); line(c, bone, 1.1, [[20, -19], [39, -14]]); line(c, bone, 1.1, [[20, -19], [27, -7]]);
          c.restore();
        });
        oval(c, skin, 0, -46, 13, 18);
        line(c, K('#3b3b3b'), 1.8, [[-5, -30], [-6, -24]]); line(c, K('#3b3b3b'), 1.8, [[5, -30], [6, -24]]);
        oval(c, skin, 6, -74, 10.5, 9.5);
        poly(c, horn, [[2, -81], [10, -93], [10, -80]]);
        glow(c, '#fff2a8', 10, -91, 2.2, 2.2);                                       // the horn's light
        if (!S) {
          oval(c, '#8a7a6d', 2, -43, 7.5, 11.5);
          eye(c, 2, -76, 2.4, 1); eye(c, 10, -76, 2.4, 1);
          smile(c, '#2d241e', 6, -69, 6, 2, 1);
          oval(c, '#e4a7a0', -1, -71, 2, 1.2); oval(c, '#e4a7a0', 13, -71, 2, 1.2);
        }
      },
    },
  };

  return { list, art };
})();
if (typeof window !== 'undefined') window.CryptidFriendsMore = CryptidFriendsMore;
if (typeof module !== 'undefined' && module.exports) module.exports = CryptidFriendsMore;
