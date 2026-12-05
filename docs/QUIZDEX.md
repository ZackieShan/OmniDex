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

## The games

Eight are made for learning, and get harder level by level:

| Game | Subject | Levels | What it is |
|---|---|---|---|
| First Sounds | Letters | 3–7 | which picture starts like this one; later which letter; later ending sounds |
| Letter Hunt | Letters | 3–6 | find the letter you hear: capitals, then small letters and lookalikes |
| Trace It | Letters | 3–6 | draw the letter or number with a finger |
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

## The voice

A player who cannot read is spoken to. The page uses the screen's own voice (the natural one a
phone or tablet has), in the language asked for, which is also what Guess the Language now
speaks with. Only a screen with no voice for a language falls back to the server's `espeak-ng`
(`/api/tts`). The speaker button in a game's bar switches the voice off.

## Adding a game

A game is one `QuizDex.register({...})` call in `static/js/quizgames.js`:

```js
QuizDex.register({
  id: 'shapes', title: 'Shape Shop', icon: '🔺', subject: 'numbers', min: 3, max: 8,
  blurb: 'One line for the tile.',
  start(ctx) { /* draw into ctx.stage; ctx.level is the level; call ctx.finish(score 0-100) */ },
});
```

`ctx` also gives `say(text)` (resolves when said), `mark(skill, item, right)`, `sound(right)`,
`head(round, total, stars)` for the line of dots, `alive()` (false once the player has left)
and `learned()` (what this player got right and wrong before). Add the id to `GAMES` in
`api.py` so its score can be kept, and a skill to `SKILLS` in `quizdex.py` if it marks one.

## Checks

`tests/test_quizdex.py`: the level rules, the database, the routes, the page, and (under Node)
every sum, pattern, picture and question the games can produce.
