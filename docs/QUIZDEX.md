# QuizDex

The games have a world of their own: the sixth tab. Its four buttons are **Play** (the games,
and the game being played), **Players**, **Trophies** and **Progress**.

## Who is playing, and how hard

The games page asks first who is playing: a row of names, one tap. Nobody is made the player
without tapping their name, because the screen is shared.

On **Players** each person says how old they are (tap the number). A level is about an age:
level 5 games are made for a five-year-old, level 10 for a ten-year-old. So a game starts
at the player's age and is never harder than that unless somebody asks. Anybody can always ask:

- **One subject** (Letters & words, Numbers & maths, Science, The world, Sky & sea) can be moved
  up or down on the Players page. A child of eight who reads well ahead can have Letters & words
  at 11 and everything else at 8.
- **One game** has its own − and + in the bar above it while it is played. That step is kept
  for that player and that game only. A game that only changes at some levels jumps straight to
  the next level where it does.

The age is kept with the day it was said, so it counts birthdays by itself.

Ages, levels and what each player has practised are kept in the app's own database on the
machine it runs on (`profiles`, `skill_marks`), beside the names from `SKYDEX_FAMILY`. They are
not in this repository and are sent nowhere.

## The shelves

Under the names the games are on shelves: **For you** (up to twelve games made for the
player's level), **All games**, **Together** (the games for two, and for one to four), and one
shelf for each subject. **All games** is every game on one page, a subject after another (its
colour along the top of each tile), in the same order whoever plays, so a game is always where
it was. Each tile is the game's picture, its name and a word or two: its level for this player,
or who it is for. A game that waits for game time shows its lock on every shelf. On the wall a
shelf is one screen: the other shelves cut their small print shorter where they would be taller
than the glass; All games closes its tiles up instead, a step at a time (smaller pictures, one
more tile across, then the word under the name goes and a waiting game keeps only its lock),
until every game fits.

## Badges, and the ticker

Along the bottom of the games runs a ticker: this week's new badges and new personal bests, then
the household's best score in each game, who holds it and its stars. It scrolls slowly (not at
all on a screen that asks for less motion), and on the wall it gives way before a shelf would
have to scroll.

**Badges** are on the Trophies page: its title bar has **Scores** and **Badges**. There are 39,
in six groups, each with its own colour round the picture:

| Group | Badges for |
|---|---|
| Getting going | games finished (1, 10, 50, 100), different games played (5, 15, 25) |
| Stars | a first star, three stars, 50 and 200 stars, a hundred (once, ten times), three stars in a game that once gave none, one game played ten times |
| Subjects | fifteen stars in each subject; a star in every subject |
| Day by day | three and seven days in a row, eight games in one day, twenty days |
| Game by game | a board game won every round, bridges in the hall of fame (1, 8), five doodles kept, a tune kept, the weather guess won, half of Circuit Builder's tasks, three stars in Name That! and in Trace It |
| Cryptid Corner | case files filed (1, 10), the professor's friends met (1, 5, 12) |

The earned ones are in colour with a tick; the others are grey, with a bar for how far along. A
tap on one says what it is for. On the wall the page is one screen: the badges close up where it
would be taller, and at the last only their pictures are left (a tap still says them).

They are worked out on the server (`badges.py`) from what it keeps already: every game finished
(`game_plays`), the bridges in the hall of fame, the doodles and tunes kept, the weather guesses
won. So a badge added later counts everything played before it. A star is what the end of a game
shows (30 is one, 60 two, 90 three), and a game counts for the subject it is shelved under. Once
earned a badge stays earned (`game_badges`, stamped with the time). The end of a game shows and
says the badges that game earned (in a game for several, each player's, by name), and so the
next game says one earned elsewhere (a doodle kept, a weather guess won). The first time a
player's badges are looked at, what they had done before is stamped quietly: it is not
announced, and the ticker does not list it. Cryptid Corner's two counts start once the server
keeps its case files; until then those badges wait.

## The games

Eight are made for learning, and get harder level by level:

| Game | Subject | Levels | What it is |
|---|---|---|---|
| First Sounds | Letters | 3–7 | which picture starts like this one; later which letter; later ending sounds |
| Letter Hunt | Letters | 3–6 | find the letter you hear: capitals, then small letters and lookalikes |
| Trace It | Letters | 3–6 | write the letter or number the way it is written: stroke by stroke, each from its start |
| Word Lab | Letters | 6–14 | what words mean, then the Greek and Latin roots they are built from |
| Count It | Numbers | 3–7 | tap each one to count aloud; later add two groups, later take away |
| What Comes Next? | Numbers | 3–14 | patterns of things, then number rules |
| Number Flight | Numbers | 5–14 | sums from 2 + 3 to algebra |
| Science Lab | Science | 4–14 | a question, then the reason |

The fourteen older games (flags, languages, Morse, clouds, maps and the rest) are played on the
same screen. Seven of them now change with the level.

Small players never lose a round: a wrong tap says what was tapped and lets them try again, and
only a first-try answer earns the star. Every letter, sum, word and question is marked right or
wrong, so **Progress** can show what is known, and so a game brings back what was missed more
often than what is known.

### Writing a letter (Trace It)

A letter is not a picture from a font here. `static/js/strokes.js` holds the strokes a hand
makes for every digit and letter, in the order and direction they are taught (plain print: start
at the top, pull down, circles go back and round). On the pad:

- a numbered dot marks where each stroke starts, and the one that is next is green and beats;
- arrows run along the stroke that is next;
- up to level 4 a ball writes the whole letter first ("Show me" does it again at any level);
- the finger is followed **along** the stroke: it has to start at the stroke's start, go the
  right way, and take the strokes in order. A wobble is let pass. Wandering far off the line
  makes that stroke begin again, so scribbling over the letter does not write it.

Each level is a little stricter (`tracing()` in `quizgames.js`): the line gets narrower, the
room to wander smaller, and from level 6 the arrows show only when the finger is lost. A school
that teaches a letter another way: its strokes are one line of data in `strokes.js`.

### Games for two

The **Together** shelf has three games drawn with a finger for two people at one screen
(`static/js/duelgames.js`). They are played **one player at a time**: two people at one screen
at once get in each other's way. A round is two turns. The whole screen is the first player's;
then a card in the second player's colour says whose turn it is and what there is to beat, and
waits for a tap; then the screen is the second player's; then the two turns are shown side by
side and the better one takes the round. Three rounds make a game. Who goes first changes with
every round, and a game played straight after another is started by the other player.

Each player plays at their own level, so a small child and a grown-up can play each other:

| Game | What it is | How the level shows |
|---|---|---|
| Trace Race | a letter each; whoever writes theirs faster takes the round | big easy letters with arrows, or small ones without |
| Dot Dash | join the dots in order and a picture appears; the faster one takes the round | counting 1, 2, 3 with the next dot shown, or in 2s, 5s, 10s, or a times table |
| Paint Battle | a sheet each, seven seconds each, one finger, a smaller brush every round: who covers more of theirs? | the younger hand holds the wider brush |

What keeps the turns fair:

- The button of the card that hands the screen over stays asleep for a moment after the card
  appears, so a finger still busy with the turn before cannot start the next one.
- A turn starts with "3, 2, 1, Go!", and nothing can be written or painted before "Go!".
- The second player of a round sees what there is to beat: the time, with a bar that runs out as
  that time goes by, or the share of the sheet, as a mark on a meter. When the time has run out
  the player is told to finish all the same.
- In Dot Dash each player gets a picture of their own with the same number of dots, so neither
  has further to go and the second has not just watched theirs being drawn.
- In Trace Race the two letters are about the same length.
- A turn of writing ends after 40 seconds at the latest and a turn of dots after 90; a turn that
  was not finished loses to one that was.
- While something of the house covers the game (a weather warning, a rare catch on its stage),
  a turn's clock stands still.

Dot Dash can be played alone ("Just me"). A game for two is registered with `two: true`, is
handed `ctx.sides` (`[{ name, level, avatar }]`) and ends with `ctx.finishDuel(wins, rounds)`;
each player's share of the rounds is kept as that player's score. `turns()` in `duelgames.js`
runs the rounds: a game gives it what a round is played with, how one turn is played, and which
of two turns is the better.

### Doodle Bug

A shape is on the sheet (one of twenty: a circle, a squiggle, a heart, some steps) and the
player is asked to make a thing of it: "turn this circle into a pig". There are about 190 such
askings; the youngest get ten plain shapes and the six easiest things of each. They draw with a
finger in nine crayons and stick on what a living thing wants, from a row under the crayons:
**eyes, a mouth, a nose, arms and legs**. A tap sticks one on; an arm or a leg can be pulled out
from the body to where its hand or foot should be. Then the drawing comes alive: it trots,
swims, waddles, spins or dances about the sheet (seventeen ways of moving), its eyes look about
and blink, its mouth opens and shuts (fastest while it says its line), its arms wave and its
legs walk. A drawing with no eyes is asked where they go, with two taps, as before. Then it is
judged, with stars, a score out of ten and a sentence. One to four players take turns at the
same thing (`party: true`; the end screen shows each player's best drawing alive again); alone
it is three doodles and a score. `static/js/doodle.js` keeps a drawing as the lines that were
drawn and the parts that were stuck on, which is what lets it move.

**The gallery.** Every doodle that came alive is kept (`POST /api/doodle/keep`, table
`doodles`: who drew it, what it is, the lines it is made of; the newest three hundred), and the
**Doodle Gallery** tile on the shelf of games shows them all, small and still alive, newest
first; a tap shows one big, saying its line. What the page sends is made plain before it is kept
(`doodle.drawing()`: lines, eyes and parts and nothing else, within what a finger draws), and
what the gallery is sent back is looked at again before it is drawn.

**The judge** (`doodle.py`). When the box that runs OmniDex also runs a small model that can
look at pictures, it judges the drawing; name that model in the `doodle_judge_model` setting
(Fun, on the admin page). It is asked in two steps, because a small model agrees with whatever
it is told. First it is shown the drawing and a list of things (what was asked for among six
others, "a scribble" and the bare shape, in the order of the alphabet) and picks the one the
drawing looks most like, without being told which was asked for. Then the score is worked out
in code (the thing asked for: 8 to 10; something else: 5 or 6; a scribble: 3 or 4; nothing
drawn: 1), and the model writes one kind sentence, having been told plainly whether the drawing
showed the thing. A sheet nobody drew on is never shown to it: the page's own count settles
that. Without a judge the game uses its own meter (lines, colours, eyes), which is never mean
and never gives full marks.

A model of three billion parameters, on the processor alone, answers in about three seconds,
which the drawing spends being alive. It must not be one that puts the box's main chat model out
of memory: on a llama-swap server, give it an entry of its own in a group that swaps nothing.

### Cryptid Corner

Professor Sasquatch (no relation: he says so every time his name comes up; he is definitely not
Bigfoot, simply big-boned) studies creatures nobody has ever proved are real. A child draws one
they have just discovered, with the crayons, eyes, mouths, arms and legs of Doodle Bug, and he
asks about it, each question aloud and on picture cards: **where** it was spotted (twelve
places dealt from twenty-four, from a forest or the cereal aisle of the grocery store to the
bottom of the sea, a castle with a moat or a spaceship), **when** (nine dealt from nineteen times
of day and kinds of weather, from sunrise to fog, autumn leaves, an eclipse or the northern
lights), **what it was doing** (twelve dealt from twenty-four, from dancing to surfing or doing
magic tricks): a fresh hand every round, in a new order. Then words for his report, as in a game of fill-in-the-blanks: a **describing word**, a **doing
word** and a **thing word** (one of each below level 7, two of each from 7). Among the cards
there are words of the wrong kind; a wrong one is not taken, and he says why ("Balloon is a
thing word, a noun. I need a describing word. What is it like?"). That is the lesson, and the
score: the words of the right kind at the first try. From level 8 a child may also type a word of
their own, and from level 10 the words are harder. The cards are drawn from about ninety
describing words, sixty-odd doing words and eighty thing words, each with a picture of its own:
no picture means two words, nor do two that look alike (one star, one musical note), and none
is newer than the emoji an older tablet can draw. A doing word that changes in the past ("swam")
is left out: the check finds a child's word in a story by its regular forms. Then the creature gets a name: four at a
time, two made of the child's words and two from his lists of posh names, titles and silly
surnames, with **🎲 Other names** for four more as often as wanted (there are many thousands);
**🎤 Say a name**, where the screen can hear (the tablet's own speech recognition, the same as
its keyboard's microphone, so what is said goes to that service; the first time, the tablet asks
to allow the microphone); or, from level 8, one typed. A name said or typed is looked at by the
box first, and he asks whether he heard it right.

He develops the photographs in his darkroom and shows them one by one, his evidence, with a
word of his on each, the child's drawing alive in every one and doing what it was doing: a trail
camera at night, a blurry one, a shaky one, an instant photo, one from very far away, one in the
newspaper, one with his thumb over the lens, a selfie with a face in it that is not his, and his
field sketch. Then his **case file**: the name in Latin, where and when it was spotted, its
favourite food, its special talent, its size, what it smells of, its call, and its danger level
(never any: "Low. It may tidy your socks into a tower"), all picked at random from his lists.
Every place has a picture of its own and every time its own sky: wind with leaves blown along,
fog drifting over everything, falling leaves or blossom, the air wobbling on a hot day, a
rainbow, a black sun in an eclipse, the northern lights, a star falling now and then; on the
moon, under the sea and in a spaceship no weather falls.

The case file leads to **story time**: he reads the child the story of the creature, written
from the case file (its favourite food and its special talent are in it), page by page from a
storybook, a picture of the creature on every page and the line he is reading lit. A tap on the
book starts it; nobody tapping, he begins by himself after a few seconds. Finish comes at The
End. Every discovery is filed in his **cabinet** on the box (the newest thousand), in a drawer for
whoever discovered it, and every case opens at its case file, to be read again on any screen: a
drawer shows eight folders at a time. A case that could not be sent waits on the screen and is
sent the next time the professor is visited (the casebook each screen kept before there was a
cabinet is sent the same way); one the box will not take is put aside on that screen, never lost.

The story (`cryptid.py`) is written by a small language model when the box runs one (the setting
`cryptid_model`, on the model server at `voice_engine_url`; empty: no model). It fills in the case
file first and then writes the story from it; where the story leaves out the food or the talent,
a line with it is added in code. It is told what kind of story it may write, and what it writes is looked at in code before anybody hears it: too long,
too short, the creature's name or the child's words missing, a word on the list of what is not
for this game, or not a story at all, and he reads from his own book of stories instead (fourteen of
them, with the child's words in; forty-odd favourite foods and as many special talents for its
case file, none of them a food whose last word a story could use for something else, so that the
food is always said whole). So does a box without a model, or one that does not answer in
40 seconds. The running joke is in lines made in code around the story, so it never depends on
the model. The model is woken while the child draws (it can take half a minute to start).

He speaks deeper than the other games: the house's recorded voice played slower, so that it goes
down as it slows, or this screen's own British voice, made low. His first page has the switch
(🎩 Deep, 🇬🇧 British), kept on that screen. He has many ways of saying each thing (posh ones:
capital, top hole, spiffing, by Jove, fiddlesticks) and a game takes them in a new order, never
the same one twice running.

**His friends.** Every so often (about one discovery in five, and never more than six in a row
without one) a real cryptid walks into one of his photographs, in the background, getting about
its own way: Bigfoot strolling past, Nessie at the waterline, Mothman flying, a hoop snake
rolling, a drop bear hanging from its branch. He gasps, knows it personally (Bigfoot is a friend
of his cousin's, no relation; Nessie was head girl at his school; the Melon Heads beat him at
chess) and reads its card: how he knows it, its true legend told kindly for small children
(where and when it was first reported, and who saw it), and one more fact; a friend this player
has met before gets a shorter hello. It waves in the story too, and the case file says who else
was spotted. Twenty-five friends are in `static/js/cryptidfriends.js`, each drawn twice (the
famous blurry-photo shape, and in colour), each at home in some of the places. Left out on
purpose: beings sacred to the people whose stories they are, legends that are mainly
frightening, aliens tied to ugly conspiracy theories, and names with a word on the list of what
is not for this game. The cabinet has a drawer of his friends once the first one has been met:
those met in colour, with who met them first; the rest a secret. Friends won over in Cryptid Quest
count here too (and in the badges' count of friends met), once each.

The word cards hold red herrings: two cards of the wrong kind for a small player, three from level 7,
the sneaky ones first: a word that looks like the kind asked for ("muddy", with a thing inside it, when a
thing word is asked for; "bouncy", with a doing word inside it, for a doing word; "wiggle" for a
describing word). The professor says what kind a wrong one is.

### Cryptid Quest

A role-playing game in the professor's world: the child draws and names a field agent of his
society, picks a hat, and walks the Society's map, winning his friends over with kindness, rolling
the dice of destiny, and solving a case from the clues they find. Every challenge on the way is one
of these games in miniature at the player's own level (a sign to read, a bridge Bigfoot can cross,
bubbles to count, Draw to the Rescue, a little science, a circuit, a whistle, and who did it), so it
is a learning game whose challenges pay stars once a day each, as Circuit Builder's tasks do. Each
player's agent is kept on the box, so a chapter can stop anywhere and go on another day. Chapter 1
is the case of the professor's missing muffins. How it is made, and how a chapter is written:
`docs/QUEST.md`.

### Bridge Builder

There is a gap with water under it, and bolts in the rock. The player draws a bridge; a line
that ends on a bolt, or on another line, is joined there. Then five things try to cross, each
harder to carry than the last. While something is on the bridge every piece shows how hard it
is working, green to red, and a piece worked past its strength snaps. A star for each crossing.
The bridge left at a place is still there next time (kept on the screen, as the stars are).

**Five things to build with**, each with a price for its length:

| | What it does | Price |
|---|---|---|
| Road | things drive on it | 2 |
| Wood | holds the road up; cheap, not very strong | 1 |
| Steel | as wood, nearly three times as strong, twice as heavy | 3 |
| Cable | only pulls: it holds what hangs from it and goes slack when pushed; light and strong (in the code its kind is `rope`) | 1.4 |
| Pillar | a column from the bottom of the water up to where it is put (on a bank or a rock: a tower); its top is a bolt, and a pillar put on the road holds the road there. Only where the water is shallow enough: six of the twelve places | 3 for its height |

**Fingers are not rulers.** A drawn line is laid straight unless it was plainly bent on purpose
(more than 20 units off straight); an end within 24 units of a joint is that joint, within 32 of
a bolt that bolt, within 18 of a piece it is joined onto the piece. While the finger is still
down the sheet shows the line as it would be laid, the joints it would join ringed, and what it
would cost; the same for a pillar. (`plan()` and `planPillar()` in `bridgephys.js` work that out
without laying anything.) On the family's tablet a unit is about a quarter of a millimetre.

A place has only so many **coins**, and a bridge costs coins by the length of its pieces. Each
place also has a **par**: a bridge that carries all five for no more than par wins a coin medal,
and the cheapest bridge that carried all five is kept as the player's best there.

**Twelve places**, each with its own rock to build from and its own trouble:

| | Place | What is new there |
|---|---|---|
| 1 to 3 | The Creek, The River, The Canyon | road and wood; wider each time; a rock in the middle |
| 4 | The Gorge | cable, and bolts up on two towers to hang the road from |
| 5 | The Towers | nothing to stand on below: road and cable only |
| 6 | The Step | the far bank is higher, the road has to climb |
| 7 | The Twin Rocks | a long way on little money |
| 8 | The Harbor | steel; a ship needs room in the middle, and nothing may be built in it |
| 9 | The Iron Works | hardly a bolt to stand on, and a goods train to carry |
| 10 | The Circus | heavy and slow: an elephant, then three of them at once |
| 11 | Rush Hour | they come three at a time; one mast in the middle |
| 12 | The Chasm | a climb, a ship, one rock, one tower and the goods train |

The first four ask for what they always did (a walker, a horse, a car, a truck, a train). The
later ones have their own five, from a list that also has a tractor, a bus, a fire engine, an
elephant, a big rig, a goods train, and three cars, trucks or elephants at a time.

For a player who wants to get a bridge just right: a tap on one of the five waiting things sends
that one alone, as a try that wins no star; the purse shows, while something crosses, how hard
the hardest-worked piece is working; ⏩ runs the crossing three times as fast; and a tap on the
place's name lists all twelve with the stars and medals won.

**The hall of fame** (🏆). Every run of all five gives the bridge a score (`worth()` in
`bridgephys.js`): 200 for each load carried; for thrift, 300 at par, more for less, up to 450;
for strength in hand, 300 for a bridge whose hardest-worked piece never worked at all down to
nothing for one at its limit. Thrift and strength count for as much as was carried, so a cheap
road that carries nothing is worth nothing. The server keeps each player's best bridge at each
place (`POST /api/bridge/fame`, table `bridge_fame`), and the hall of fame shows the best five at
the place with what each score is made of, who leads at the other places, and, at a tap, the
bridge itself. The score is worked out by the page and believed: it is a household's own board.

How a bridge behaves is in `static/js/bridgephys.js`, which draws nothing and can be run
without a browser: joints, pieces that keep their length, and wheels that roll on road. A drawn
line is a row of short pieces, and a row of road, wood or steel is a beam: it has an unseen
second edge laced to it, so bending it stretches one edge and squeezes the other, and it cracks
where that is too much. That is why a bare plank carries the walker and the horse and snaps
under the car, a prop under each end carries the car, and a train wants triangles. Cable has no
such edge and never pushes. The numbers (weights, strengths, prices, the places with their coins
and par) are at the top of that file. `tests/bridge_solutions.js` holds a bridge for every place
that carries all five at or under par, and `tests/quiz_harness.js` builds each of them (and a
bare road, and the place's own idea) and runs every load over it: a change to a number shows at
once what it does, and no place can be left without an answer.

A small builder (level 4) is shown an idea in dashes to draw over, is asked for three
crossings, and has half as many coins again; from level 7 all five are asked for. A child's
score is counted over the first four places, a grown-up's (level 10 and up) over all twelve.

### Circuit Builder

A board of pegs, eight across and five down. A part sits between two pegs that are next to each
other: wire, a battery, a bulb, a switch, a push button, a fan, a buzzer, and further on a
resistor, an LED, a diode and a capacitor. The board is alive all the time. The moment a loop is
whole, dots run round it (faster for more amps); a bulb glows by what flows through it; too much
pops it; and a wire straight across a battery makes the battery hot.

**With a finger.** Draw from peg to peg to lay wire, or the chosen part the way the finger went.
Tap a gap and the chosen part goes there (a battery with its plus end up or to the right, an
arrow pointing right or down). Tap a switch to work it, hold a push button down, tap a popped
bulb for a new one, tap anything else to choose it. The chosen part can be turned round, given
another value (a resistor's ohms, a capacitor's farads, an LED's colour) or taken away, and the
line under the board says what it is doing. What a task put on the board is grey and stays; what
the player laid is copper.

**Twenty-eight tasks** in five parts, of three kinds: build one that does what is asked (🔧),
mend one that does not work (🩹), and work one out by its numbers (🎓).

| | Part | What is in it |
|---|---|---|
| 1 to 10 | Bulbs and batteries | a loop, a gap to find, a switch, two bulbs in a row and side by side, a second battery, one the wrong way round, too many batteries, a short circuit |
| 11 to 15 | Switches, a bell and a fan | both switches, either switch, a switch each, a push button and a buzzer, which way the electricity goes |
| 16 to 20 | Volts, amps and ohms | twice the amps and half the amps, a resistor, Ohm's law, sharing the volts |
| 21 to 25 | LEDs and diodes | an LED wants a resistor and a direction, choosing its ohms, a diode, two LEDs that show the direction |
| 26 to 28 | Capacitors | one that keeps an LED alight, what farads do, a flash |

A task knows by itself when it has been done (`goal(board)` in `static/js/circuitsim.js`), and it
does not go by what happens to be on the screen: it builds the board again and tries it, with the
switches both ways, with the battery turned round, with time running. So a switch that is not in
the loop does not pass for one, and a bulb that is about to pop is not a bulb that glows. While a
task is not done the line under the tools says what is missing: the task's own remark where it
has one ("Still bright. Tap the resistor and give it more ohms."), or else what the board itself
is doing (`why()`): a gap, an open switch, two batteries pushing against each other, an LED the
wrong way round, a short circuit. Done, it says why it works.

**By level.** Up to level 5 the first ten tasks count for the score, and a task to build shows
its answer in dashes from the start (💡 Idea shows or hides it at any level). At 6 and 7 fifteen
count, at 8 and 9 twenty, and from 10 all of them. From level 8 the numbers are always written
beside the parts; below that 🔢 switches them on, and the tasks of the third part and after
show them anyway. Every task can be opened by anybody from the list (a tap on the task's name),
and the sandbox has every part at every level.
The score is the share of the tasks that count for the level which are done; the stars are kept
on the screen, for each player.

**The sandbox** (the 🧰 button) has no task. It is a board of 32 pegs by 20, sixteen times a
task's board, seen through a window: − and + on the board's corner show more of it or bring it
closer (out to all of it at once), ✋ Move lets a finger drag it, and two fingers drag it and
pinch it closer at any time. Every part is there for every player, and three kinds more, which
make a build run by itself:

| | |
|---|---|
| Clock | a switch that shuts and opens by itself: every quarter of a second, up to every two seconds |
| Relay coil, contact, opener | a relay in pieces (there are four relays, A to D). While a relay's coil has current, its contacts shut and its openers open, wherever on the board they are. So one loop switches another, holds itself in, or interrupts itself and buzzes |
| Counter | counts each time current starts to flow through it; a tap on it and **Back to 0** |

There a bulb can be given a colour, each buzzer a note of its own, and a battery made a pack of
cells. A player keeps **eight builds**, each shown as a small picture of itself (a tap on the
sandbox's name lists them); the build that is open is kept as it is left, on the screen, for that
player. A workbench from before the sandbox is carried into the first build. Because a clock
can make a buzzer beep for ever, buzzers in the sandbox are heard for twenty seconds after the
board was last touched, and after that only seen.

**The numbers.** A cell pushes with 1.5 volts and has a twentieth of an ohm inside it. A bulb has
5 ohms and is made for 0.3 amps; with more than 0.7 for a quarter of a second it pops. An LED
keeps 1.8 volts for itself (red; yellow 2.0, green 2.2, blue 3.0), is made for 20 milliamps and
pops above 40. A diode keeps 0.6 volts. Resistors go from 10 ohms to 10,000 in steps of 1, 2 and
5; capacitors from 1000 microfarads to 1 farad. One thing is kinder than life: a bulb's glow is
drawn by the square root of its power, so that a bulb on half its volts is plainly dimmer, not
all but dark as a real one would be.

How the electricity is worked out is in `circuitsim.js`, which draws nothing and can be run
without a browser. For one small step of time every part is a way through with a certain ease
and, for some, a push of its own (a battery is its volts behind its own small resistance, a
capacitor is what it would be if it had to change its volts within the step). Pegs joined by
wire, or by a switch that is shut, are one place as far as volts go; what flows into a place
must flow out of it; that is one line of sums for each place, and solving them all at once
gives the volts everywhere. (That is what keeps a board of a thousand parts quick: a long run of
wire is one place, not a hundred pegs.) What flows in each piece of wire, which the screen shows
moving, is worked out afterwards by following the wires out from a peg: each piece carries what
the pegs beyond it take or give, and a piece that only closes a ring of wire carries nothing. Which LEDs and diodes conduct is found by trying. Each task carries
its own answer, and `tests/quiz_harness.js` builds every one: a task must start undone, its own
answer must do it with nothing but what the task hands out, and every line it says must be
short enough for the voice. The same file checks what the electricity does on boards of its own
(two bulbs in a row take half the amps, 3 volts through 100 ohms is 30 milliamps, a capacitor
emptying through a resistor has 37 in 100 left after ohms times farads seconds).

To add a task, add its entry to `MISSIONS` (the board it starts from, what it hands out, its
answer, how it knows it is done) and run the tests.

### Name That!

A board of six categories (dinosaurs, animals, birds, cat breeds, dog breeds, fish) and three
rows of points. A tile gives a fact as its clue, which is also read aloud, and the answer is
tapped, never written. One to four players take turns: a turn is one tile, then the next
player's button wakes after a moment and the board is theirs. Nobody loses points: a wrong
answer shows the right one, with its picture.

What a tile asks depends on who picked it, so a small child, a reader and a grown-up can share
one board:

| Player | 100 | 200 | 300 |
|---|---|---|---|
| cannot read the names yet (Letters level 6 or less) | something everybody knows: tap the right one of three pictures | the same, of four pictures | something less known, of four pictures |
| reads, and plays Science up to level 9 | something everybody knows: its picture is shown, pick its name out of three | something less known, picture shown, four names | less known, four names, and the picture only comes with the answer |
| reads, and plays Science at level 10 and up | something less known, picture shown, four names | something few know, picture shown | something few know, no picture until the answer |

Pictures or names goes by how well a player reads (their Letters level on the Players page),
how hard by how much they know (their Science level): a five-year-old who reads well is given
names, and nobody is given names they cannot read. At Letters level 7 the names are read out as
well. Alone a game is eight tiles; two players have six
each, three have five, four have four. The score kept for a player is their share of the points
they played for, so a child who picks the 100s and gets them right has a full score.

The things to be named are in `static/data/namethat.json` (173 of them): a name, the Wikipedia
article it was checked against, how well known it is (1 to 3), a clue, and the name of a
picture on Wikimedia Commons that somebody has looked at. For a dinosaur that is a drawing of
the living animal, never a skeleton; no picture shows a hunt, and none is a collage. The rules
a clue and its answers keep are in `namethat.py` (`problems()` lists what is wrong with a bank,
and the tests ask it):

- a clue never says a word of the name;
- two things are never answers to the same question when their names end in the same word (two
  owls), when the clue of one speaks of the other, or when they are listed together under
  `kin` because the clue of one would fit the other (a Siamese and a Ragdoll).

`static/js/namethat.js` deals a board: nothing twice on one board, and what this screen asked
longest ago (it remembers, in `quiz_namethat_seen`) comes first.

The pictures are not part of the project. The running app fetches each one once from Wikimedia
(`/api/namethat/picture/<category>/<thing>`), one at a time and a second apart, and keeps it in
its photo folder (`~/.skydex/photos/namethat*`, about 65 MB when it has them all). Opening the
game fetches whatever is still missing behind it; after that the game needs no connection. A
thing whose picture cannot be had is asked by name. Each picture has its own licence, which its
page on Wikimedia Commons states.

To add a thing, add its line (with a picture you have looked at) and run the tests. The board is
six columns wide, so a seventh category needs the board changed too.

### Tune Builder

A sheet of squares: across is time, up is how high the note is. A tap on an empty square puts a
note there and plays it; a tap on a note takes it away; a finger drawn along a row puts a note
in every square it crosses. Several notes in one column sound together. **Play** sends a bar
across the sheet, every note sounds as the bar reaches it, and the tune goes round until it is
stopped (a tune nobody has touched for four minutes stops by itself).

- **The rows** are the white keys from middle C up, each note name in a colour of its own (C is
  always red, D orange, and so on, in every octave), with the letter at the row's edge; a tap on
  the letter plays the row. Under them lie the drum rows: a boom, a tick, a clap.
- **The instruments** are made on the page out of plain tones; nothing is recorded or fetched.
  Each has a mark, and a note is drawn as the mark of its instrument in the colour of its row:
  piano ●, music box ◆, robot ✚, marimba ■, flute ▲, strings ⬢.
- **A step** is half a beat, a bar is eight steps, and a longer tune is more pages of the same
  sheet; while it plays, the page follows the bar. A tap on a page while it plays sends the bar
  there.

| Level | The sheet |
|---|---|
| 3 and 4 | eight big steps to a page, two pages; five notes that never clash and the C above; three instruments shown as marks alone; two drums; the pace is a turtle, a rabbit or a rocket |
| 5 | the whole scale from C to C, four pages |
| 6 to 8 | sixteen steps to a page, two pages; ten notes; three drums; five instruments; the pace as a number with − and + |
| 9 to 11 | four pages, twelve notes (up to the G above), all six instruments |
| 12 and up | eight pages, and the ♯ key: with it on, a note goes into its square as the black key above it |

A small player is spoken to and never has to read. A tune is never cut to a sheet: when a tune
has notes a level's sheet does not show, the sheet is made bigger for it (`widen()`).

**Songs.** The songbook holds thirteen old tunes that everybody may play (the three-note bun
song for the smallest, up to two with sharps for the top), written out note by note in
`static/js/tunes.js`; a level is offered the ones its own sheet shows whole. One comes onto the
sheet to be heard and changed, and Undo brings the player's own tune back. **Keep** puts the
tune on the server under the player's name, wearing a picture tapped from a row of sixteen
(nothing is typed): `POST /api/tunes/keep`, table `tunes`, the newest three hundred; **Our
tunes** shows them to every screen, newest first (`GET /api/tunes`). What the page sends is made
plain before it is kept (`tunes.py`: steps, notes and drum hits within what the sheet has, and
nothing else), and what comes back is looked at again before it is drawn or played
(`Tunes.plain()`). The sheet a player left is also kept on the screen it was made on.

**Copy Cat** is the part with a score. A phrase is played, the player builds it, Listen again is
free, and five rounds make a game.

| Level | The phrase | How it is shown |
|---|---|---|
| 3 to 5 | three notes, then four, each next to the one before | as dotted outlines that stay; each square is marked the moment it is tapped, a wrong one is told kindly and costs nothing but the star |
| 6 to 8 | four, then five | lit only while it plays; then Check marks what was built, three times at most |
| 9 to 11 | five, then six, by ear | not at all; the first note is given |
| 12 and up | seven or eight over two bars, with a leap and a rest | not at all; the first note is given |

A round is worth 100 when it is right at the first Check, 70 at the second, 40 at the third;
after that the phrase is shown and what was found of it counts for a little. A small player gets
100, 70, then never less than 50. The game's score is the mean of the five rounds. **I am done**
in the builder ends the game too: a tune that was only built is not judged, it is measured
(`meter()`: for trying, for how much there is, for how many different notes, for a second
instrument or a drum, and for having listened to it), so an empty sheet is 0 and a full, busy
tune 100.

**In time.** The notes are handed to the browser's audio a little ahead (0.14 s), by the
audio's own clock, and a look at that clock every 25 ms hands over the steps that have come due
(`ticker()` says which, each once), so the beat does not depend on how busy the screen is. All
of a game's sound goes out through one tap that is shut the moment the game is left, finished or
stopped, notes still to come included. Behind the tap the loud is pressed down and room is left
above it, so a sheet with every square filled does not crackle (rendered and measured: nine
sounds on every step at the fastest pace peak at about three quarters of what the audio can
carry). The page's own sound switch and volume are obeyed; with
the sound off the bar still runs and the player is told why nothing is heard. If the house's
radio or music is playing, it is left alone and the player is told once.

### Color Lab

(Color Lab is being built.)

### Mutant Maker

(Mutant Maker is being built.)

### Field Guide

A field journal (`static/js/fieldbook.js` knows everything and deals the rounds; `fieldguide.js` draws
them; `fieldguide.css`): paper with ruled lines and a red margin, a ruler down the edge, every picture
taped in like a photograph. The cover offers **Living Things**, **Rocks & Metals**, or a bit of both
(a mixed game takes turns, an animal round, then a rock round); a game is eight rounds to a score, and
its stars are game time. A small player (level 5 and under) is told everything, every choice is a
picture, and a wrong one is named before trying again; from level 8 the question is read on asking
(**Read it to me**).

- **Living things.** Who eats what: animals into baskets (plants and meat; from level 5 both; from 7
  herbivore, carnivore and omnivore), by dragging or a tap and a tap; what does it eat?; which one eats
  only plants? Food chains laid card by card, the sun first (three cards at 5 and 6, four from 7, and
  from 9 a card from across the shore that does not belong). From 7: the producer, teeth and eyes as
  clues; from 9: decomposers, the first consumer, what if one link were gone; from 11: the second
  consumer and the top predator, the energy pyramid (about a tenth passes up each step) and the tricky
  eaters (a panda's bamboo, a fox's berries).
- **Rocks & metals.** Hands on: pan for gold (draw circles on the pan, or **Swirl it with me**: the sand
  washes over the rim, the gold flecks stay, then they are counted), crack a geode with three taps of the
  hammer, drop three rocks in the water (pumice floats), try the magnet, rub two nuggets on a white tile
  (real gold leaves a gold streak, fool's gold a greenish-black one). Then the three kinds of rock (fire,
  layer and changed rock for the smallest), how each rock is made, what each metamorphic rock was before,
  the rock cycle (a stage missing; from 11, what turns one stage into the next), the Mohs scale (its
  numbers from 9) and what a fingernail, a copper coin or a steel nail can scratch, and gold, silver,
  platinum, copper and iron.
- **The art** is drawn as SVG: thirteen rocks (each always the same: granite's speckles, sandstone's
  layers, pumice's bubbles, gneiss's bands), the ten minerals of the scale, nuggets, ingots and a copper
  coil, teeth, and the living things the tablet has no picture of (a polar bear, a seal, a hawk, a heron,
  a tadpole, algae, small and big fish, an acorn, grass, an earthworm). The rest are the tablet's own
  pictures, all from Unicode 12 or before.
- **The journal** (on the cover) has three pages, Animals, Food chains and Rocks & metals: everything met
  in a round is taped in, the rest stays a question mark; a tap says what it is. It counts the gold
  flecks panned and the geodes cracked. Kept per player on the screen (`quiz_fieldguide`).
- **Marks**: skill `nature` (an animal's diet `eat:rabbit`, a chain `chain:pond` ...) and `rocks`
  (`kind:granite`, `metal:rust`, `mohs:quartz` ...); what was missed is dealt again sooner.

`tests/test_fieldguide.py` holds the facts in a table of its own (every animal's diet and food, the
chains, every rock's kind and parent rock, the Mohs scale, what each metal does) and checks 11,520
rounds of 1,440 games at every level against it: exactly one right answer each, what each level can be
dealt, every line plain words and at most 160 characters, every picture from Unicode 12 or one it
draws. `omnidex-wall/fieldguidecheck.js` plays it in a browser.

**In Cryptid Quest** Field Guide is a challenge, `QuestMinis.field(host, o)` in the Quest's contract:
`fieldbook.js` plans and plays it (`questPlan`, `runQuest`), `fieldguide.js` draws it as a page of the
journal over the place the Quest is in, with the friend's picture, the title and a dot for each round.
One to three rounds; `o.data.task` picks what:

- `tracks`: a trail of footprints across the ground (soft ground, mud, snow or sand, by the place), and
  one print under a hand lens. Whose tracks are these: a deer, a bear, a raccoon, a rabbit, a fox, a
  songbird, a duck, a frog, a skunk, or a cryptid's own big ones (`animal: 'bigfoot'`, or `yeti`,
  `yowie`, `skunkape`, `yeren`, `mawas`). From level 6, which way it went (the toes point the way); from 9,
  whether it walked (prints close and even) or ran (bunches of four far apart; long strides on two feet).
  `animal`, `dir`, `gait` and `ground` (`soil`, `mud`, `snow`, `sand`) can be given; an `animal` it does
  not know is dealt at random. The smallest choose between prints that look nothing alike.
- `eats`: animals into baskets by what they eat; from 7, teeth or eyes as a clue.
- `chain` with `place` (`woods`, `pond`, `sea`, `arctic`, `desert`, or the like: `forest`, `lake`, `snow`,
  `dunes` ...): that place's food chain, card by card; from 7, a question about it.
- `rock`: rocks into their kinds; from 9, what a changed rock was before.
- `layers`: a cliff with a fossil in each layer (a trilobite, an ammonite, a dinosaur footprint, a mammoth
  tusk). Which is the oldest (the one at the bottom); from 7, or the youngest; from 9, all in order.
- `scratch`: rub two things together and see which gets scratched (to level 6); then the scratch test
  and the Mohs scale in words.
- `pan` and `geode`, hands on as in the game. With `find: 'key'` an old key is in the pan too (heavy, so
  it stays with the gold), for a lock in the story.
- `auto` with `half: 'living'|'rocks'`: one round of each kind (two to level 6, three after, one of them
  hands on).

`data.theme` (`sign`, `dream`, `lab`, `hike`) gives the storyteller a line first and stamps the page.
Every line is in the Vary grammar (`o.vary` when the Quest gives it) and settled before anything is
said, then all of it is handed to `o.ahead`. A wrong choice is named and put aside; after two, the right
one shines and is said. At the end the friend cheers in its own voice. It resolves `{ done, first,
tries, score }` and what was found: `animal`, `dir`, `gait`; `animals`; `chain`; `rocks`; `oldest`;
`gold` (and `key`); `quartz`; for a mix, `tasks` and `half`. A player who leaves ends it with `{ done:
false }`. `tests/fieldquest_harness.js` plans every form at every level, checked in
`tests/test_fieldguide.py` against the same tables, and plays the runner on a stand-in stage;
`omnidex-wall/fieldquestcheck.js` plays every form in a browser in the Quest's box, at both wall sizes
and in a smaller box.

### Wellness

(Wellness is being built.)

### The board games

Five old games of a board and two sides, on the **Together** shelf: **Tic-Tac-Toe**, **Four in
a Row**, **Checkers**, **Reversi** and **Dots and Boxes**. Each is played by two people at one
screen, a move at a time, or by one player against **RoboDad**, the tablet's own player (the
page that asks who is playing offers him as the second player). Every player plays in the colour
they picked (see *A colour for each player* below); RoboDad is steel grey.

One player at a time has the board. Whose turn it is stands lit above it in that player's
colour, and after a move by one of two people the board rests for a moment, so that the finger
which has just moved cannot make the other's move as well. Who moves first changes from game to
game: tic-tac-toe is five games, four in a row three, the others one.

| Game | The rules that might be asked about |
|---|---|
| Tic-Tac-Toe | three in a row; the first player's mark is a cross, the second's a ring |
| Four in a Row | seven columns, six high; four in a line wins, across, up or slanting; a full board is a draw |
| Checkers | men step and jump forward only, kings both ways, one square at a time; a jump must be taken, and a piece that can jump again goes on; a man that reaches the far row is crowned and its move ends there; who cannot move has lost; forty moves each with no jump and no man moved is a draw |
| Reversi | a disc must trap at least one of the other side's in a line; who cannot move passes; when neither can, the count decides |
| Dots and Boxes | a line between two dots at a time; the fourth side of a box takes it, and the taker moves again; three boxes a side up to level 5, four up to 9, five from 10 |

Checkers shows which pieces can move (only the jumping ones, when a jump must be taken); a tap
on a piece shows where it can go, and a chain of jumps is tapped square by square. Reversi
shows the squares that can be played.

**How well RoboDad plays** is set with a slider from 1 to 10 (green for easy, red for hard):
on the page where the players are chosen, and above the board, where it can be moved in the
middle of a game. It starts where the player's level puts it and is kept on the screen for that
player and that game. Each game has a few ways of playing, from any move at all (so that a small
child wins), through taking a win and stopping one, to looking ahead further and further; the
slider is laid along them, and between two of them RoboDad makes the better one's move as often
as the slider is nearer to it, so every step of the slider plays a little better than the one
before. Tic-tac-toe at 10 is looked through to the end: it can be held to a draw, not beaten.
After a match won nearly outright the end offers **Make it harder**, which moves the slider up
one; the same player plays on. A move can be taken back (the player's last, with RoboDad's
answer), and 💡 Idea shows the move RoboDad would make at his best. The score is 100 for a game
won, 75 for a draw and 25 for a game lost, taken over the games played; two people each keep
their share of the games as their score.

The rules and the tablet's play are in `static/js/boardrules.js` (tic-tac-toe, four in a row,
dots and boxes), `static/js/checkers.js` and `static/js/reversi.js`: no drawing, the same few
things in each (`start`, `moves`, `play`, `over`, `think`, `count`, `LEVELS`), so that the tests
play whole games without a browser. `static/js/boardgames.js` is the frame every one of them is
played in (`run`), and for each game how its board is drawn and what a tap on it means. A game
that one can also play against RoboDad is registered with `two: true, solo: true` and
`alone: 'RoboDad'`; it is handed how well he plays as `ctx.sides[0].skill` and each side's
colour as `ctx.sides[n].color`. To add another, write its rules with those few things and its
entry in `GAMES` and `LIST`.

### A colour for each player

Each player has a colour of their own, one of ten across the spectrum: red, orange, yellow, lime,
green, teal, blue, indigo, purple, pink. It is picked on the **Players** page, or on the page
where a game's players are chosen (a row of ten under each player's name), and kept with the
player's age (`POST /api/profile/color`, column `color` of `profiles`). A player who has not
picked has the colour that goes with their place among the players, so that no two start out
alike. The board games and the games for two are played in the players' colours, and the
players' names wear them. No two sides of a game are alike: on the page where the players are
chosen the other side's colour cannot be picked, and two who picked the same one elsewhere are
parted by giving the later one the next colour that is free, for that game.

## Locked until a grown-up says so

Where the house has switched it on, the games are locked on every screen until a grown-up types
the PIN, and they lock themselves again when the time is up. See
[WALL.md](WALL.md#the-games-wait-for-a-grown-up).

## Learning games first

The house can also let learning games come first: those are open to everybody, and the games
that are more play than lesson (the board games, Bridge Builder, Doodle Bug, Paint Battle, Tune
Builder) wait for game time, which a player wins as stars in a learning game: five minutes a
star, kept for that player and used up only while one of those games is played. A grown-up's
PIN opens them too. See [WALL.md](WALL.md#learning-games-first).

A new game is a learning game unless its id is put on one of the two lists at the top of
`quizdex.js`: `PLAY` (it waits for game time) or `FREE` (open, and worth none). A learning game
that ends through `ctx.finish(score)`, `ctx.finishDuel(...)` or `ctx.finishParty(...)` needs to
do nothing more: its stars are worth game time by themselves. A game with tasks and no rounds
registers with `tasks: true` and calls `ctx.earn(stars)` when something worth stars has been
done, as Circuit Builder does for a task solved.

## The voice

A player who cannot read is spoken to. The page uses the screen's own voice (the natural one a
phone or tablet has), in the language asked for, which is also what Guess the Language
speaks with. Only a screen with no voice for a language falls back to the server's `espeak-ng`
(`/api/tts`). The speaker button in a game's bar switches the voice off.

A box that also runs a voice engine with a recorded voice can have the games speak in that
voice instead: the menu (the gear) then has a **Voice** row. See [VOICE.md](VOICE.md).

## Adding a game

A game is one `QuizDex.register({...})` call (the learning games are in `static/js/quizgames.js`):

```js
QuizDex.register({
  id: 'shapes', title: 'Shape Shop', icon: '🔺', subject: 'numbers', min: 3, max: 8,
  blurb: 'One line for the tile.',
  start(ctx) { /* draw into ctx.stage; ctx.level is the level; call ctx.finish(score 0-100) */ },
});
```

`ctx` also gives `say(text)` (resolves when said), `ahead([texts])` (lines it will say soon,
so that a recorded voice has them ready), `mark(skill, item, right)`, `sound(right)`,
`head(round, total, stars)` for the line of dots, `alive()` (false once the player has left)
and `learned()` (what this player got right and wrong before). Add the id to `GAMES` in
`api.py` so its score can be kept, and a skill to `SKILLS` in `quizdex.py` if it marks one.
A game played in turns by one to four players is registered with `party: true`, is handed
`ctx.sides`, and ends with `ctx.finishParty(points, most, show)` (`most` is one number, or one
for each player when they played for different stakes).

## Checks

`tests/test_cryptid.py`: Cryptid Corner's lists, the words a child may type, the check every story
passes before it is heard, the professor's book (every story with every kind of word), the writer
with a model that answers, fails, is late or writes what is not allowed, and the routes. Its
word cards at every level, what the professor says, and the photographs are in
`tests/test_quizdex.py`.

`tests/test_quizdex.py`: the level rules, the database, the routes, the page, and (under Node)
every sum, pattern, picture and question the games can produce, 280 Name That! boards for
every mix of players, and every Circuit Builder task with its answer. `tests/test_namethat.py`: the bank of things and its rules, and the
routes that fetch and keep a picture (Wikimedia is stood in for). `tests/test_strokes.py` writes
every digit and letter with a made-up finger: the right way, backwards, out of order, with a
wobbly hand, and by scribbling. `tests/test_tunes.py`: every tune of the songbook in full bars
and on the sheet of each level it is offered at, what is and is not a tune (on the page and on
the server, which must agree), the clock, 200 Copy Cat phrases at every level and how they are
marked, and the routes that keep a tune.
