# A recorded voice for the games

QuizDex speaks to players who cannot read yet. By default each screen uses its own voice. When
the box that runs OmniDex also runs a voice engine that can speak in a voice somebody recorded,
the games can speak in that voice instead, on every screen.

## Turning it on

Open the menu (the gear) and tap **Voice**. The window lists "This screen's own voice" and each
recorded voice the engine has; tap one, and it says hello. The choice is one setting for the
whole house (`game_voice`, also on the admin page under Voice). The row is not shown on a box
that has no recorded voice to offer.

Lines in another language (Guess the Language) keep the screen's own voice for that language.

## How it works

`housevoice.py` asks the engine for a line the first time it is needed, and keeps the clip in
`~/.skydex/voice/`. The games say the same few hundred lines over and over, so after the first
time a line costs nothing and comes at once.

- A page asks `GET /api/voice/say?voice=…&text=…&wait=2.5`. A kept line comes back at once. A
  line the engine can make within the wait comes back a little later. Otherwise the answer is
  202 "being made": the screen's own voice says the line this once, and the clip is there the
  next time.
- A game names the lines it is about to say (`POST /api/voice/ahead`); those are made while
  nobody waits. One line is made at a time.
- `GET /api/voice` lists the voices and the one chosen. It also wakes the engine, which sleeps
  when idle and takes some seconds to start, so a page asks when the games are opened. A page
  that is only being loaded asks with `wake=0`.
- If the engine is away, or the chosen voice was deleted, the screens use their own voices and
  nothing else changes.

Two things the engine is not good at are worked around. A one-word line ("bee") often comes out
said twice: a very short line that lasts too long, or has a pause in the middle, is made again
(up to three times), and failing that only its first saying is kept. A letter on its own makes
it babble, so it is asked for "The letter B." instead.

## The engine

Any server that answers these two requests at the address in the `voice_engine_url` setting
(default `http://127.0.0.1:9090`, a llama-swap in front of a Chatterbox server):

    GET  {address}/upstream/chatterbox-tts/v1/voices   ->  {"voices": ["name", ...]}
    POST {address}/v1/audio/speech  {"model": "chatterbox-tts", "input": "...", "voice": "name"}  ->  a WAV clip

Empty the setting to switch the feature off.

## Things to know

- **The clips are a person's voice.** They live in the run folder (`~/.skydex/voice/`, readable
  by its owner only) and never belong in a repository or a backup that is shared.
- **Anybody who can open OmniDex can have a line spoken in that voice** (up to 220 characters at
  a time): the app has no sign-in. Keep it on the home network or the tailnet, as it is meant to be.
- A voice recorded again keeps its old clips until they are thrown away: delete the folder
  `~/.skydex/voice/` and they are made afresh.
- The folder is kept under 400 MB; the clips unused for longest go first.
- The announcer that speaks from the server's own loudspeaker (`voice.py`) is a different thing
  and is not changed by this.

## Checks

`tests/test_housevoice.py`, with a made-up engine that speaks tones: nothing in the tests is
anybody's voice.
