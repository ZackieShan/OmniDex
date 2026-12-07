# OmniDex (SkyDex)

A Pokédex for the invisible world around your house. A Raspberry Pi kiosk
that catches — and collects — the airplanes, ships, trains, satellites,
weather, and radio signals passing through your neighborhood, wrapped in a
game the whole family plays. A STEM project built to teach kids that the air
around them is full of real, findable things.

Born on the shoulder of Long Island Sound.

## The five Dexes

- **SkyDex** — aircraft overhead via ADS-B (local dongle) or a free internet
  feed. Catch them when they enter your "pokéball" radius. Add an ACARS
  decoder and each plane's Dex page grows a live **text-chat thread** of its
  datalink messages — green bubbles from the plane, blue from the ground
  (see `docs/ACARS.md`):

  <p align="center">
    <img src="docs/img/acars-dex-thread.png" width="340" alt="ACARS datalink chat thread on a plane's Dex page (sample messages)">
    <img src="docs/img/acars-map-bubbles.png" width="340" alt="ACARS word bubbles popping up next to planes on the live map (sample messages)">
  </p>
- **SeaDex** — vessels on the Sound via AIS (local receiver or AISStream).
- **AtmoDex** — a live weather station, 10-day forecast, animated wind map,
  the ISS and satellite passes, NASA's photo of the day, and StormDex history.
- **LandDex** — Metro-North & Amtrak boards, a live train map, and drive-time
  road trips. With a TomTom key the Road view opens on the household's own
  commutes (the drive right now against the usual one, the other ways, when to
  leave) and says whether this is a week to fill the tank or to wait.
- **EtherDex** — the invisible radio neighborhood: wireless sensors (rtl_433),
  Bluetooth & WiFi presence, a world-radio dart game, ham streams, local
  scanner feeds, and iSpy (guess-the-webcam). With a Spotify account the radio
  page also plays Spotify, and the screen becomes a speaker music can be sent
  to ([docs/SPOTIFY.md](docs/SPOTIFY.md)).

- **QuizDex** — the games' own world: 36 games that start at each player's
  age and can always be made harder, eight of them made for learning (first
  sounds, letters, writing them stroke by stroke, counting, patterns, sums,
  science, words), three drawn with a finger by two players taking turns,
  **Doodle Bug** (a shape to turn into a thing: the drawing comes alive and
  is judged), **Cryptid Corner** (draw a creature nobody has ever seen, give
  Professor Sasquatch, no relation, the words for his report, and he reads
  you its story while the blurry photographs come up), **Bridge Builder**
  (draw a bridge of road, wood, steel and
  cable, on pillars if you like, at twelve places; then five things try to
  cross it, and the best bridges go into a hall of fame), **Name That!**
  (a board of dinosaurs, animals, birds, cats, dogs and fish: a fact is the
  clue, the answer is tapped, one to four players in turns), **Circuit
  Builder** (a board of batteries, bulbs and switches, up to LEDs and
  capacitors, with the electricity worked out as it is built: twenty-eight
  circuits to build, mend and work out, and a big sandbox with clocks, relays
  and counters, where a build runs by itself) and **Tune Builder**
  (a sheet of squares to build a tune on, six instruments and drums, a
  songbook of old tunes, and a round of Copy Cat), and five old board
  games for two people in turns or one against RoboDad, the tablet's own
  player, who plays as well as a slider says (tic-tac-toe, four in a row,
  checkers, reversi, dots and boxes); each player in a colour of their own,
  picked from ten; with a voice for
  players who cannot read yet. See [docs/QUIZDEX.md](docs/QUIZDEX.md).
  On a box that also runs a voice engine, the games can speak in a voice
  somebody in the house recorded ([docs/VOICE.md](docs/VOICE.md)).

A screen can be put to sleep from its menu, black and silent, until a grown-up
gives the PIN, and the games can be kept locked until a grown-up opens them
for a while. Or the house lets learning games come first: those are open, and
the board games, the bridges, the doodles and the tunes wait for game time,
which a player wins as stars in a learning game
([docs/WALL.md](docs/WALL.md)).

Plus per-kid **trophies** and progress, 130+ **achievements**, and daily /
weekly **challenges**.

## Hardware

- Raspberry Pi 4/5 + a 1080p touchscreen
- A **powered** USB hub (non-negotiable for SDR dongles)
- 1–3 RTL-SDR dongles + antennas (start with zero — planes fall back to the
  cloud — and add as the hobby bites)
- Optional USB speaker for the radio's own voice

Full shopping + wiring list is in `skydex-gift-kit/NEIGHBOR_GUIDE.md`.

## Setup

```bash
sudo apt install -y python3-pip rtl-433 espeak-ng alsa-utils
pip3 install fastapi uvicorn jinja2 sgp4 websocket-client --break-system-packages

cp .env.example .env      # then paste your own free API keys
python3 main.py           # browse to http://<pi>:8000
```

Every key has a free tier; a blank key just disables that one feature. The
admin page at `/api-less http://<pi>:8000/admin` has every toggle.

> **Secrets:** `.env` is git-ignored on purpose — it holds real API keys.
> Never commit it. If you fork/clone, start from `.env.example`.

## Give one to a neighbor

`skydex-gift-kit/` turns your working copy into a scrubbed gift with a
friendly setup wizard (family names, kiosk title, location, their own keys) —
no code editing required. See that folder's README.

## House rules

- **Never port-forward the kiosk to the internet** — it has no auth. Use
  Tailscale to reach it remotely.
- EtherDex logs **devices & networks, never people** — broadcast names and
  signal only, forgotten after 90 days.
- Receive-only. Nothing here transmits.

## License

MIT — see `LICENSE`. Share it, remix it, hand it to a kid.
