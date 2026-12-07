# OmniDex on the wall

A tablet in a frame that shows OmniDex all day, for the family to walk up to and touch.

## Switch it on

Open this address once, on the tablet:

```
https://<your-server>/wall
```

That tablet's browser remembers the choice, so every later visit there is in wall mode. No
other screen is affected. To switch it off again, open the main page with `?wall=0` on the end.

## What wall mode does

- **Bigger.** The page is laid out at about the old kiosk's width (1024 across) and the browser
  scales it up to the glass, so text and buttons are a size a child can read and hit. The
  smallest buttons grow as well.
- **Size is chosen on the tablet.** Quick Settings (the gear) gets a `Size` row with a minus
  and a plus: eight steps from 71% to 131%, where 100% is the old kiosk's width. The choice is
  kept on that tablet. A step means the same size on the glass on any tablet, whatever its own
  pixel count; a tablet hung upright gets the same steps a little larger. A phone that opens the
  address is only ever scaled up, never down.
- **Works where the browser will not scale.** Chrome on a big tablet asks every site for its
  "desktop" version and then ignores the width a page asks for. Wall mode notices (the window
  is not the width it asked for) and zooms the page instead; the picture is the same, the steps
  are the same, and the choice is remembered so later loads start out right.
- **Uses the whole glass.** The first touch asks the browser for full screen, which hides the
  tablet's status bar and its buttons. Swiping in from the edge brings them back.
- **Pages, not scrolling.** A view that is a stack of titled sections and does not fit the
  screen is dealt out onto pages, as many sections to a page as fit, with a row of tabs named
  after the first section on each (`static/js/pages.js`). A view that fits is left as it is.
  A page that ends up with one map and bare screen under it gives the room to the map. Only
  single long lists still scroll: the collections, the storm log, the day's roster.
- **A shelf of games is one screen.** Where a shelf would be taller than the glass its tiles
  lose their small print a line at a time; **All games** (every game at once) closes its tiles
  up instead, step by step, until all of them fit (`fitShelf()` in `static/js/quizdex.js`). The
  ticker of best scores along the bottom is the first thing to go where even that is not enough.
  The badges on the Trophies page close up the same way (`fitBadges()`).
- **The live view is a frame** on a screen hung upright: the list is as tall as what is in it
  and the map has the rest (never less than 300 high). On a busy day the cards close up to
  two lines each, and only when even those do not fit does the list scroll inside itself.
- **No press-and-hold arrows.** They were for a panel without finger scrolling.
- **Stays awake.** The page asks the browser to keep the screen on. This needs an `https://`
  address (or the tablet's own setting for staying awake while charging).
- **Nothing leads out.** The household app drawer is not loaded, links to other sites do
  nothing, there is no long-press menu and no text selection.
- **Looks after itself.** It says "Looking for OmniDex…" while the server cannot be reached and
  carries on when it is back. After the server was restarted it loads the new page as soon as
  nobody is touching it. Left alone for five minutes it closes what was open and returns to the
  view the world it is in opens on (the live map for Sky and Sea, the ten-day forecast for
  AtmoDex, the Road for LandDex, the Radio for EtherDex). Once a night (between 3 and 4 by the tablet's clock) it starts
  from a fresh page.

## A page that is used, not read

Most long pages are dealt into tabs by their section titles. A page that is used step by step
(World Radio: pick a country, then a station) names its own tabs instead, so they stay where
they are while it is used: Places, Countries, Stations, Story, Saved. The map stays above every
tab and takes whatever room a tab leaves. Tapping a country turns to Stations by itself. (The
marks are `data-wall-page`, `data-wall-pin` and `data-wall-alone` on the page's blocks;
`static/js/pages.js` explains them.)

## What is playing

While a radio, the tower, the scanner or a music service plays, a bar takes the place of the
facts ticker at the foot of the screen: what is playing, the volume, and Stop. The header used
to gain those controls, and on a tablet hung upright they squeezed the world tabs away.

A page that is playing something does not load itself afresh (after a restart of the server, or
in the small hours): it waits until the music has stopped.

## What it does not do

Wall mode is a way of showing the page, not a lock. Keeping people inside the app is the job of
the tablet (a kiosk browser, or the system's own app pinning), and keeping the tablet away from
everything else on your network is the job of the network. The settings page is still behind the
grown-ups' PIN in Quick Settings (where one has been saved), which is a child lock and nothing
more: see [The grown-ups' PIN](#the-grown-ups-pin).

## What each screen tells the server

A few seconds after loading, every page (wall or not) tells the server what it is drawing on:
the screen's size in pixels, how the page is scaled (and by which of the two ways), the
browser's name, and whether wall mode, full screen and the wake lock are on. This is how the layout gets fitted to the screens a household really
has, without anybody reading numbers off a tablet. The server keeps the newest report from each
of the last 24 screens **in memory only**: nothing is written to disk and all of it is gone when
the server restarts. `GET /api/wall/screens` shows the list.

## For the curious

- `static/js/wall.js` runs in `<head>` before the page is drawn; `static/css/wall.css` applies
  only while `<html>` carries the class `wall`.
- `GET /wall` forwards to `/?wall=1`. `GET /api/wall/ping` answers with the server's start
  stamp; the tablet asks it every 20 seconds. `POST /api/wall/hello` takes a screen's report,
  `GET /api/wall/screens` lists them.
- Tests: `tests/test_wall.py` (the page's script runs against a made-up tablet under Node;
  those tests are skipped where Node is not installed).

## The grown-ups' PIN

One PIN opens the Admin Panel from a screen's menu, wakes a sleeping screen and opens the games.
It is not part of this project. It is saved on the machine OmniDex runs on, in its settings
(`~/.skydex/settings.json`, a file its owner alone can read), and it is sent to no screen.

- **To save or change it:** the Admin Panel, group **Grown-ups**, **The grown-ups' PIN**: four
  to eight digits. After that the page says only that one is saved. Typing a new one replaces
  it, and **Remove** takes it away.
- **With no PIN saved**, as on a fresh install, nothing is locked. The Admin Panel opens from
  the menu without a number pad (so that a PIN can be saved), a sleeping screen wakes at a
  touch, and the games' lock is off whatever its switch says: a lock that nobody can open
  would be worse than none.
- **A number pad asks the server** whether what was typed is right (`POST /api/pin/check`). A
  page can learn only whether there is a PIN and how many digits it has (`GET /api/pin`), so
  that a pad knows when enough have been typed. After three wrong answers in a row the server
  looks at nothing more from that screen for half a minute, right or wrong, and the pad rests
  for as long. Where the server cannot be reached the pad says so, and what waits for the PIN
  stays shut.
- **Updating from a copy that had the PIN in the page's own script:** that PIN is gone with
  the script. Save one on the admin page again, or nothing is locked.

It is a lock for children, not security. Anybody on the home network can still open `/admin`
in a browser and change any setting, the PIN included, without knowing it. Keeping strangers
away from the server is the network's job.
(`pin.py` on the server, `static/js/pin.js` in the page; the three number pads are in
`static/js/controls.js`, `lock.js` and `gamelock.js`; `tests/test_pin.py`.)

## Screen off

The first row of the menu (the gear) is **Screen off**. It puts this one screen to sleep: black
and silent. The radio, Spotify, the games' voice and every sound stop, and music sent to the
screen while it sleeps is stopped again. A touch brings up a dim number pad, and the grown-ups'
PIN (the one that opens the Admin Panel) wakes it. Three wrong tries and the pad rests for half
a minute. Where no PIN has been saved, the touch itself wakes it.

It is a child lock, not security. The sleep is kept on the screen itself, so it outlasts a
reload and a restart of the server.

A page cannot switch a tablet's backlight off. A sleeping page stops asking the tablet to stay
awake, so the tablet's own screen timeout turns the glass off after a while; set that timeout
in the tablet's settings. A tablet set never to sleep shows black and stays lit.
(`static/js/lock.js`, loaded in the page's head so that a sleeping screen shows no flash of the page.)

## The games wait for a grown-up

The Admin Panel has a group **Grown-ups**. With **Games need a grown-up** switched on there, the
games are locked on every screen: where the games would be there is a lock and a number pad, and
no game can be started. The grown-ups' PIN opens them on the screen it was typed on, and asks
for how long: 15 minutes, 30 minutes, an hour, or until they are locked again (which suits a
grown-up's own phone). Three wrong tries and the pad rests for half a minute; a PIN typed and
then left alone locks itself again. The switch does nothing until a PIN has been saved.

While the games are open a line above them says how long for, and the menu (the gear) has
**Lock now**, which needs no PIN. Two minutes before the time is up the screen says so, in
words and aloud. When it is up, the game on the screen is closed and the lock is back.

The opening is kept on the screen itself, so it outlasts a reload and a restart of the server.
Like Screen off, it is a child lock, not security. (`static/js/gamelock.js`)

### Learning games first

The same group has **Learning games first**, which is off. Switched on, it takes the place of
"Games need a grown-up": the learning games are open to everybody, and the other games wait for
**game time**.

| | |
|---|---|
| The games that wait | the five board games, Bridge Builder, Doodle Bug, Paint Battle, Tune Builder |
| Open, and worth nothing | Weather Guess (a guess a day) and the Doodle Gallery (to look at) |
| Learning games | every other game: letters, numbers, science, the world, the sky, Name That!, Circuit Builder, Trace Race, Dot Dash |

- **A star is game time.** A learning game ends with up to three stars, and each is worth five
  minutes (**Minutes of game time for a star**, 1 to 30) for the player who won it. No star, no
  game time. In a learning game for two, and in Name That! with more than one player, whoever
  played to the end has one star's worth at least. Circuit Builder has tasks and no rounds: a
  task solved for the first time is two stars' worth, solved again on another day one, and
  solving the same one over and over nothing. Its sandbox is open and worth nothing.
- **It is the player's own.** It is kept by the player's name, at most an hour of it, and does
  not run out by itself. A game for two needs both players to have some; RoboDad needs none.
- **It is used up only while one of the games that wait is on the screen**, by everyone playing
  it. Two minutes before somebody's is gone the screen says so; when it is gone the game is
  closed. A screen that slept does not pay for its sleep.
- **A game that waits says so**: on its tile, and where it would be played, in words and aloud,
  with the way to the learning games. The same card has "A grown-up opens it": the PIN opens all
  the games on that screen for 15, 30 or 60 minutes or until they are locked again, and nobody's
  game time is used meanwhile. The menu has the same pad, and **Lock now**. When a grown-up's
  time is up, or at Lock now, a learning game goes on, players with game time of their own play
  on, and a player without is sent back to the games.

Which game is which is one list in `static/js/quizdex.js` (`PLAY`, `FREE`; every game not on
them is a learning game), and `tests/test_quizdex.py` holds the split. Game time is kept on the
screen (`omnidex_game_time`), like the opening. With no PIN saved there is no lock of this kind
either.

### The PIN by date

The same group has **The PIN is today's date**, which is off. Switched on, the PIN is the day
and then the month (on the 6th of December: 0612), by the server's own clock, and the saved
PIN no longer works. It is the one PIN everywhere: it opens the Admin Panel, wakes a sleeping
screen and opens the games. (With this on there is always a PIN, saved or not.)
