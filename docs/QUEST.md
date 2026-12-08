# Cryptid Quest

A role-playing game on the wall, in Professor Sasquatch's world (Cryptid Corner's professor, no
relation, and his friends). The child becomes a junior field agent of the Cryptid Society: they draw
their own hero and name it, pick a hat, and go on an expedition across a map, winning over the
professor's friends with kindness and solving a case with the clues they find. Every challenge on the
way is one of the house's other games in miniature, at that child's own level, so the game is a learning
game: its stars are game time where learning games come first.

One player at a time, each with their own agent kept on the box, so an adventure stops at any moment
and goes on another day, on this tablet or another.

## Chapter 1: The Case of the Missing Muffins

Somebody has eaten the professor's blueberry muffins at the clubhouse (the Society's treehouse).

| Where | Who | Challenges | Then |
|---|---|---|---|
| The clubhouse | the professor | (making an agent) | the case, and its first clue |
| Bigfoot's forest | Bigfoot | read the signposts; build a bridge he can cross | won over, a clue |
| The misty lake | Nessie | count her bubbles; draw something to fetch her hat | won over, a clue |
| The night fair | Mothman | a little science of light; finish the circuit | won over, a clue |
| On the way to the fair | RoboDad | (he boasts) | a clue all the same |
| The clubhouse | everybody | the secret whistle (a tune); who did it? | the case closed |

On every path walked for the first time the agent rolls the dice of destiny (a twenty-sided die, plus one
for each friend along). The roll picks a band, and the band one of its happenings (not one had lately):
over forty in all.

| Roll | Band | What can happen |
|---|---|---|
| 1-3 | a loss | the wind, a sneaky squirrel, a hole in the backpack, a cheeky monkey, a banana skin, a rain shower (an umbrella keeps it off): a thing goes to the Lost and Found |
| 4-8 | something in the way | a sleepy bison, a hungry hippo, a grumpy duck, a fallen tree, a dark tunnel, a locked gate, bees, fog, a washed-away bridge, sticky mud |
| 9-13 | a side quest | a lost duckling to count, a treasure chest with a riddle lock (a key opens it at once), RoboDad's dice duel, a fortune telling frog, a lost puppy, a wishing well, an ants' picnic, a squirrel's swap, RoboDad's lost sock, a treasure map |
| 14-19 | a find | a biscuit, an apple, honey, an old key, an umbrella, a balloon, a compass, a lucky clover, a gold star, a tunnel ticket |
| 20 | a hat | a hat not owned yet |

Something in the way is got past with a thing that helps (a biscuit, an apple or honey for an animal, the
key for the gate, the torch or compass in the dark and fog, a balloon over the river or the tree, the
umbrella's handle out of the mud), a friend who can (Bigfoot lifts, Nessie carries across water, Mothman
lights the dark), or always a riddle or a count. The things that help and are missing are shown too,
greyed, so a child sees what a thing is for. Every thing does something: a lucky clover rolls the dice again
(before anything happens), a gold star is fast travel on the map (straight there, nothing on the road; RoboDad
still turns up if he is waiting), a tunnel ticket skips a challenge (no stars for it), a biscuit is shared
with a friend for a bonus, an acorn and an odd sock can be swapped in a side quest. The fortune telling frog
tells which suspect it was not: it is written in the notebook, and that suspect is greyed out on the clue
board from the start. Experience comes from challenges (more for one done at the first try), friends, clues and the
case; every level brings a hat. Each friend gives a keepsake. The finished case brings the detective's
cap and a muffin, and the case can be solved again (a different culprit each time).

A level is earned (level 2 at 60 experience, 3 at 180, 4 at 360, 5 at 600), and worth a hat. A
challenge finished with too many misses (a score under 50) has a consequence: a cheeky raccoon pinches
something from the backpack (a thing found on the way first, then a hat; never the field kit, a friend's
keepsake, the hat being worn or the detective's cap). It waits in the Lost and Found on the map, and a
riddle answered wins it back. A wise old tortoise sits on two of the roads with a riddle of his own (a
little present for one answered at once); the riddles are for the player's level, a picture for each
answer, and the answer shines after two misses.

The agent is saved after every step (a green tick says so), and "Save and stop" on the map says so out
loud. An agent made as a visitor can be saved to one of the household's players from the first page.

A friend is won over by whatever kindness the child picks (wave, bow, sing, share a biscuit, dance,
tell a joke) or says out loud with the microphone; each friend has a favourite, worth a little more,
and nothing unkind is ever needed. Friends won over here are counted with those met in Cryptid Corner's
photographs (its cabinet's friends drawer and the badges).

## Who speaks

The professor speaks in the house's recorded voice. When a line of his is not ready yet he waits a few
seconds for it, and only then uses the screen's British voice (the one the house chose for him); his lines
for the chapter are asked for ahead when the game opens, so after the first time they are ready. Everybody
else speaks in the screen's own voices: a storyteller (a woman's voice) tells what happens (each kindness,
the clues, the dice, a friend joining, the riddles, the raccoon), Nessie speaks in a woman's voice too,
Bigfoot and Mothman lower, RoboDad as a robot, and on the clue board the culprit owns up in their own
voice. Where a voice's name says whether it is a woman's or a man's, that decides; the wall tablet's do
not, so hers is any voice but his British one, and a grown-up can choose hers by ear on the first page.

## How it is made

| File | What |
|---|---|
| `static/js/quest.js` | the expedition: pages, the map, scenes, the dice, meetings, the backpack, the clubhouse wall, saves |
| `static/js/questbook.js` | the chapters (`CHAPTERS`), what the professor says, hats, things, the dice's luck, names |
| `static/js/questbuild.js` | challenges: a bridge (Bridge Builder's physics), a circuit (Circuit Builder's), a tune (Copy Cat) |
| `static/js/questrescue.js` | challenge: Draw to the Rescue (a drawing judged as Doodle Bug's are) |
| `static/js/whodunit.js` | the case (made in code, exactly one culprit) and its clue board |
| `static/js/questlessons.js` | challenges: signposts to read, things to count, science |
| `static/css/quest*.css` | their looks |
| `quest.py` | an agent looked at before it is kept; what a child said, understood |

A new chapter is mostly a new entry in `QuestBook.CHAPTERS`: its stops (place, time of day, friend,
keepsake, where on the map), the order of the adventures, what is said at each step, the challenges
(`mini`, `subject`, `data`), each friend's meeting (their reaction to every kindness, their favourite),
RoboDad's leg, and the finale. The places are Cryptid Corner's own, painted by `Cryptid.scene`.

### A challenge

    QuestMinis.<kind>(host, o) -> Promise<{ done, first, tries, score }>

`host` is the whole stage under the agent's header; nothing in it may scroll. `o` carries the player's
level for the challenge's subject (`QuizDex.level`, moved by the game's own − and + in the bar), the
professor's voice (`say`, `ahead`), the sounds, `alive()` (false once the player has left), the friend,
the place and time, the hero's drawing, and the challenge's own `data`. A challenge always ends: after a
few misses it helps, and one finished with help is `first: false`. A challenge that is missing or stops
on an error is waved on by the professor ("this one is still being built"), never a dead end.

### The challenges, by level

- **Bridge** (Bigfoot's creek): Bridge Builder's physics, with Bigfoot himself as the load. The creek
  widens and the budget tightens with the level; a road alone never holds him, and after a few splashes
  the professor offers a bridge that does.
- **Circuit** (the fair's lights): Circuit Builder's own tasks on its own board, under a picture of the
  fair whose string of lights glows with the board's bulbs: one wire for the youngest, then a switch,
  bulbs side by side, the sneaky wire. A clue after a while, then "show me".
- **Whistle** (the finale): a Copy Cat phrase on pan pipes, 3 notes for the youngest up to 8; the
  smallest see the colours to play, and a pipe glows after two misses on one note.
- **Draw to the Rescue** (Nessie's hat): the child draws what will fetch the hat, and their own drawing
  plays the scene out (a boat sails, a bird flies, a rod casts). What was drawn is told by the box's
  judge of drawings when it is switched on (`POST /api/doodle/which`, the judge picking from the
  problem's list, the code deciding whether it helps); without it, or when it is slow, the child taps a
  picture of what they drew. Older players get rules (no boats; no swimming either). After a few misses
  a hint, then the professor lends his own boat or rod. The problems are a table, ready for more.

### What is kept, and where

- `GET /api/quest/save?who=` and `POST /api/quest/save` (`{who, save}`): each player's agent, sent
  after every step. `quest.kept_save` keeps only what an agent is made of, every value in its bounds:
  the drawing is checked as Doodle Bug checks one, the name as Cryptid Corner checks a creature's, the
  case as plain short JSON. A Guest plays as a young assistant (`''`). The page also keeps a copy on the
  screen and uses whichever is newer.
- `GET /api/quest/agents`: the clubhouse wall (each agent's picture, name, level, friends, cases).
- `POST /api/quest/hear` (`{said, choices}`): what a child said their hero does, as one of the game's
  choices: by its words first; only when they do not settle it, by the box's small model
  (`cryptid_model`, on the CPU), whose answer must be one of the choices. A word not for the game is
  never sent to the model. Nothing said is kept.
- Tables `quest_saves` (an agent per player) and `quest_friends` (who has won over whom).

### Checks

- `tests/test_quest.py` (and `tests/quest_harness.js`, which reads the page's own scripts): agents kept
  and refused, the routes, the friends counted once across both games, what was said understood, every
  line short enough and plain enough for the recorded voice, every friend's reaction to every kindness,
  every hat drawn cleanly, levels, stars once a day, the dice.
- Each part has its own tests (`tests/test_questbuild.py`, `tests/test_questrescue.py`,
  `tests/test_questclues.py`).
- In a browser, against the stand-in: a whole chapter played through at the wall's sizes, an agent picked
  up again after a reload, and every page fitting without scrolling.

## Later

Chapter 2 is teased at the end of Chapter 1 (a strange glow over the mountains, which already shimmers
on the map). A way for two children to play one adventure together is an idea for later.
