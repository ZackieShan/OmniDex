/* OmniDex QuizDex — the games' own world.
 *
 * Four views under the QuizDex tab: Play (the games, and the game being played), Players (who
 * is playing, how old they are, how hard each subject is for them), Trophies and Progress.
 *
 * Levels. A level is roughly an age: level 5 is made for a five-year-old. A player's level in
 * a subject is their age, moved by the steps chosen for that subject on the Players page; a
 * game adds the steps chosen for that game alone, with the − and + shown while it is played.
 * So nothing is harder than the player's age unless somebody asked, and anybody can always ask.
 *
 * Voice. Small players cannot read a prompt, so games speak. The screen's own voice is used
 * (it is the natural-sounding one on a phone or tablet); only a screen with no voice at all
 * falls back to the server's robot voice.
 *
 * Loaded after games.js (it shares that file's player, labels and avatars) and before the
 * learning games in quizgames.js, which register themselves here.
 */
/* global _player:writable, _profiles:writable, GAME_LABELS, AVATARS, _esc, showToast, getVolume, navTo, SkyDex, SkyDexAudio, setMode, pickAvatar */

// ============================================================================
// SPEAK — a game's words, out loud
// ============================================================================
const Speak = (function () {
  'use strict';
  const KEY = 'quiz_voice';
  const synth = (function () { try { return window.speechSynthesis || null; } catch (e) { return null; } })();
  let voices = [];
  let clip = null;           // the server-made clip that is playing, if any
  let turn = 0;              // each new thing to say takes over from the one before
  let pending = null;        // settles the promise of what is being said now
  let misses = 0;            // times in a row the screen's own voice stayed silent
  let unlocked = false;
  let held = null;           // what is being said: some browsers forget a sentence nothing holds on to
  let hushed = false;        // the screen is asleep: nothing is said at all

  // ---- a voice recorded on this box (the server makes each line once and keeps it) ----
  let house = '';            // the recorded voice the games speak in; '' = this screen's own
  let recorded = [];         // the recorded voices this box has
  let asked = 0;             // when the server was last asked which
  const clips = new Map();   // "voice\nline" -> a clip this page holds, newest last
  const player = (function () { try { return new Audio(); } catch (e) { return null; } })();

  function load() { try { voices = synth ? (synth.getVoices() || []) : []; } catch (e) { voices = []; } }
  load();
  try { if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', () => { load(); misses = 0; }); } catch (e) { /* no voices here */ }

  function on() { try { return localStorage.getItem(KEY) !== 'off'; } catch (e) { return true; } }
  function set(value) { try { localStorage.setItem(KEY, value ? 'on' : 'off'); } catch (e) { /* this time only */ } if (!value) stop(); }
  function volume() { try { return Math.max(0.05, typeof getVolume === 'function' ? getVolume() : 0.9); } catch (e) { return 0.9; } }

  /** Stop whatever is being said. What was being said resolves false: it was interrupted. */
  function stop() {
    turn += 1;
    let busy = false;
    try { if (synth) { busy = synth.speaking || synth.pending; synth.cancel(); } } catch (e) { /* nothing was speaking */ }
    if (clip) { try { clip.pause(); } catch (e) { /* gone already */ } clip = null; }
    if (pending) { const settle = pending; pending = null; settle(false); }
    return busy;
  }

  // The best voice this screen has for a language: one made for it, a natural-sounding one first.
  function voiceFor(lang) {
    const want = lang.toLowerCase(), two = want.slice(0, 2);
    const tag = v => (v.lang || '').toLowerCase().replace('_', '-');
    const mine = voices.filter(v => tag(v).slice(0, 2) === two);
    if (!mine.length) return null;
    const exact = mine.filter(v => tag(v) === want);
    const pool = exact.length ? exact : mine;
    return pool.find(v => /natural|neural|enhanced|premium|google/i.test(v.name || '')) || pool[0];
  }

  // The server's stand-in voice, for a screen that has none of its own for this language.
  function robot(text, lang, mine, done) {
    let audio;
    try {
      audio = new Audio('/api/tts?voice=' + encodeURIComponent(lang.slice(0, 2).toLowerCase()) + '&text=' + encodeURIComponent(text.slice(0, 160)));
      audio.volume = volume();
    } catch (e) { return done(true); }
    clip = audio;
    const over = () => { if (clip === audio) clip = null; if (mine === turn) done(true); };
    audio.onended = over;
    audio.onerror = over;
    try { const begun = audio.play(); if (begun && begun.catch) begun.catch(over); } catch (e) { over(); }
  }

  /** A browser lets a page speak only after a touch. Called from the first tap on a game. */
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    try { if (synth) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } } catch (e) { /* it will ask again */ }
    try {                                              // and the player of recorded lines: a moment of silence, inside the tap
      if (!player || clip === player) return;
      const quiet = new Uint8Array(44 + 800);          // a twentieth of a second of nothing, as a clip
      const view = new DataView(quiet.buffer);
      [[0, 0x52494646], [8, 0x57415645], [12, 0x666d7420], [36, 0x64617461]].forEach(([at, word]) => view.setUint32(at, word));
      view.setUint32(4, 36 + 800, true); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
      view.setUint32(24, 8000, true); view.setUint32(28, 16000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
      view.setUint32(40, 800, true);
      player.src = URL.createObjectURL(new Blob([quiet], { type: 'audio/wav' }));
      player.volume = 0;
      const begun = player.play();
      if (begun && begun.catch) begun.catch(() => { /* a later tap will do */ });
    } catch (e) { /* no player here */ }
  }

  /** Ask the server which recorded voice the games speak in. Asking also wakes the voice
   *  engine, so this is called when the games open. Resolves with the voice ('' = the screen's own). */
  function refresh(force, quietly) {
    if (!force && Date.now() - asked < 60000) return Promise.resolve(house);
    if (!quietly) asked = Date.now();
    return fetch('/api/voice' + (quietly ? '?wake=0' : '')).then(r => r.json()).then(d => {
      recorded = Array.isArray(d.voices) ? d.voices : [];
      house = recorded.includes(d.chosen) ? d.chosen : '';
      return house;
    }).catch(() => house);
  }

  /** Lines a game is about to say: the server makes them now, so they are ready when wanted. */
  function ahead(texts) {
    if (!house || !Array.isArray(texts)) return;
    const wanted = [...new Set(texts.filter(x => x && typeof x === 'string' && x.length <= 220 && !clips.has(house + '\n' + x)))];
    if (!wanted.length) return;
    try {
      fetch('/api/voice/ahead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voice: house, texts: wanted.slice(0, 200) }) }).catch(() => { /* next time */ });
    } catch (e) { /* next time */ }
  }

  // Say a line in the recorded voice. If the server has not made it yet (or cannot), the screen's
  // own voice says it this once, and the server has it ready for the next time. A `patient`
  // caller would rather wait for the recorded voice (the sample heard when a voice is chosen):
  // it asks again while the line is being made, for a quarter of a minute at most.
  // `deep` (below 1) plays the clip that much slower, its pitch going down with it: a bigger,
  // deeper voice made of the same recording (Cryptid Corner's professor speaks so).
  function recordedSay(text, mine, done, own, hold, deep) {
    const key = house + '\n' + text;
    const play = url => {
      if (mine !== turn) return;
      clip = player;
      player.onended = () => { if (clip === player) clip = null; if (mine === turn) done(true); };
      player.onerror = () => { if (clip === player) clip = null; if (mine === turn) own(); };
      try {
        player.src = url;
        player.volume = volume();
        const rate = deep > 0.5 && deep < 1 ? deep : 1;
        player.defaultPlaybackRate = rate;
        player.playbackRate = rate;
        ['preservesPitch', 'mozPreservesPitch', 'webkitPreservesPitch'].forEach(k => { try { if (k in player) player[k] = rate === 1; } catch (e) { /* as it is */ } });
        const begun = player.play();
        if (begun && begun.catch) begun.catch(() => { if (clip === player) clip = null; if (mine === turn) own(); });
      } catch (e) { clip = null; own(); }
    };
    if (clips.has(key)) return play(clips.get(key));
    let asks = 0;
    const ask = () => fetch('/api/voice/say?voice=' + encodeURIComponent(house) + '&wait=' + hold.wait + '&text=' + encodeURIComponent(text))
      .then(r => {
        asks += 1;
        if (r.status === 202 && asks < hold.asks && mine === turn) return ask();     // still being made: ask again
        return r.status === 200 ? r.blob() : null;
      });
    ask()
      .then(blob => {
        if (!blob) { if (mine === turn) own(); return; }
        const url = URL.createObjectURL(blob);
        clips.set(key, url);
        if (clips.size > 160) {                          // the oldest goes, unless it is the one playing
          const old = clips.keys().next().value;
          if (clips.get(old) !== player.src) { URL.revokeObjectURL(clips.get(old)); clips.delete(old); }
        }
        play(url);
      })
      .catch(() => { if (mine === turn) own(); });
  }

  /** Say something. Resolves true once it has been said (or at once when the voice is off),
   *  and false when something else was said, or the game left, before it had finished.
   *  opts: { lang, rate, pitch (the screen's own voice), deep (a recorded voice slowed and
   *  lowered), own (the screen's own voice even where a recorded one is chosen), voiceName (one of
   *  this screen's own voices by name, where it has it: a character of a game's own), patient, always,
   *  wait and asks (how long to wait for a recorded line that is still being made: seconds a time, up
   *  to 5, and how many times; a line not ready by then is said in the screen's own voice this once) }. */
  function say(text, opts) {
    opts = opts || {};
    const lang = opts.lang || 'en-US';
    const wasBusy = stop();
    const mine = turn;
    return new Promise(resolve => {
      let finished = false;
      const done = ok => { if (finished) return; finished = true; if (pending === done) pending = null; resolve(ok !== false); };
      if (hushed || !text || (!on() && !opts.always)) return done(true);
      text = String(text);
      pending = done;
      const hold = opts.patient ? { wait: 5, asks: 4 }
        : { wait: Math.max(0.5, Math.min(5, Number(opts.wait) || 2.5)), asks: Math.max(1, Math.min(4, Math.round(Number(opts.asks) || 1))) };
      setTimeout(() => done(true), opts.patient ? 30000 : 12000 + (hold.asks - 1) * hold.wait * 1000);  // never leave a game waiting on a voice

      // this screen's own voice (or, where it has none, the server's stand-in)
      const own = afterStop => {
        if (finished || mine !== turn) return;
        if (!synth || misses >= 2 || (voices.length && !voiceFor(lang))) return robot(text, lang, mine, done);
        const speak = () => {
          if (mine !== turn) return;
          let started = false;
          try {
            const u = new SpeechSynthesisUtterance(text);
            const named = opts.voiceName ? voices.find(v => v.name === opts.voiceName) : null;
            const voice = named || voiceFor(lang);
            if (voice) u.voice = voice;
            u.lang = named ? String(named.lang || lang).replace('_', '-') : lang;      // (a tablet may write en_GB)
            u.rate = opts.rate || 0.92;
            u.pitch = opts.pitch || 1.05;
            u.volume = volume();
            u.onstart = () => { started = true; misses = 0; };
            u.onend = () => { if (started) misses = 0; if (mine === turn) done(true); };
            u.onerror = () => { if (mine !== turn) return; if (started) done(true); else { misses += 1; robot(text, lang, mine, done); } };
            held = u;
            synth.speak(u);
            // A screen that claims a voice and stays silent: after a while the stand-in speaks.
            setTimeout(() => {
              if (mine !== turn || started || finished) return;
              misses += 1;
              try { synth.cancel(); } catch (e) { /* nothing to cancel */ }
              robot(text, lang, mine, done);
            }, misses ? 2500 : 4000);
          } catch (e) { robot(text, lang, mine, done); }
        };
        if (afterStop) setTimeout(speak, 70); else speak();      // some browsers drop what is said straight after a stop
      };

      // English lines are said in the recorded voice when one is chosen; another language keeps the screen's own
      if (house && player && !opts.own && /^en/i.test(lang) && text.length <= 220) return recordedSay(text, mine, done, () => own(false), hold, opts.deep);
      own(wasBusy);
    });
  }

  /** The screen is put to sleep, or woken: asleep, nothing is said. */
  function hush(quiet) { hushed = !!quiet; if (hushed) stop(); }

  refresh(true, true);                                             // which voice, without waking the engine for a page nobody plays on
  return {
    say, stop, on, set, unlock, ahead, refresh, hush,
    house: () => house, recorded: () => recorded.slice(), _voiceFor: voiceFor,
    /** This screen's own voices, as plain facts: { name, lang, local, main }. */
    screenVoices: () => { load(); return voices.map(v => ({ name: String(v.name || ''), lang: String(v.lang || ''), local: !!v.localService, main: !!v.default })); },
  };
})();

// ============================================================================
// QUIZDEX — players, levels, the games' shelf, the game screen
// ============================================================================
const QuizDex = (function () {
  'use strict';

  // subject: [icon, short name for a shelf, name in full]
  const SUBJECTS = {
    letters: ['🔤', 'Letters', 'Letters & words'],
    numbers: ['🔢', 'Numbers', 'Numbers & maths'],
    science: ['🔬', 'Science', 'Science'],
    world:   ['🌍', 'World', 'The world'],
    sky:     ['✈️', 'Sky', 'Sky & sea'],
  };
  // The ten colours a player can be, across the spectrum: [what the server keeps, its name, the colour]
  const COLOURS = [
    ['red', 'Red', '#FF5A5F'], ['orange', 'Orange', '#FF8A3D'], ['yellow', 'Yellow', '#FFD23F'], ['lime', 'Lime', '#A8E05F'], ['green', 'Green', '#3DDC84'],
    ['teal', 'Teal', '#2ED3C6'], ['blue', 'Blue', '#30A7D7'], ['indigo', 'Indigo', '#7C8CFF'], ['purple', 'Purple', '#B57BFF'], ['pink', 'Pink', '#FF6FB5'],
  ];
  const SKILL = 'quiz_skill', SKILL_MOST = 10;       // how well the tablet's own player plays against each player, 1 to 10, kept on this screen
  const games = [];                  // every game, in the order it is offered
  // Where the house lets learning games come first (gamelock.js), a game is one of three kinds.
  // PLAY: more play than lesson. It waits for game time, which the stars of a learning game are worth.
  // FREE: nothing to win and nothing to learn by heart (a guess, a gallery). Open, and worth no game time.
  // Every other game is a learning game: open to everybody, and its stars are game time.
  const PLAY = ['ttt', 'four', 'boxes', 'checkers', 'reversi', 'bridge', 'bug', 'paint', 'tunes'];
  const FREE = ['wx', 'gallery'];
  const kindOf = game => (PLAY.includes(game.id) ? 'play' : (FREE.includes(game.id) ? 'free' : 'learn'));
  let plays = 0;                     // how many games have been started on this page: each has its number
  let padWanted = false;             // a grown-up asked for the pad from the menu: it is drawn once the games are
  let aheadFor = 0;                  // the worth of a star for which the voice's lines about game time were last asked for
  let cards = [];                    // the players, as the server keeps them
  let levelRange = [3, 14], boostRange = [-11, 11], defaultLevel = 8;
  let shelf = 'you';                 // which shelf of games is open
  let now = null;                    // the game being played: { game, level, marks }
  const loose = {};                  // steps kept on this screen only, when there is no card to keep them on
  let watching = null;               // whose progress is being looked at
  let progressTab = 'letters';
  let inksOpen = false;              // the Players page: are the ten colours laid out to pick from

  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));
  const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  // ---- sounds: short, soft, and silent when the page's sound effects are off ----
  function tones(notes) {
    try {
      if (typeof SkyDexAudio === 'undefined' || !SkyDexAudio.init()) return;
      const ctx = SkyDexAudio.ctx, t0 = ctx.currentTime;
      const vol = typeof getVolume === 'function' ? getVolume() : 0.85;
      notes.forEach(([freq, at, len, type, level]) => {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(freq, t0 + at);
        gain.gain.setValueAtTime(0.0001, t0 + at);
        gain.gain.exponentialRampToValueAtTime((level || 0.16) * vol + 0.0001, t0 + at + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(t0 + at); osc.stop(t0 + at + len + 0.02);
      });
    } catch (e) { /* a game is never stopped by its sounds */ }
  }
  const Sfx = {
    right: () => tones([[659.25, 0, 0.16], [987.77, 0.11, 0.32]]),
    wrong: () => tones([[233.08, 0, 0.2, 'sine', 0.14], [196, 0.05, 0.28, 'sine', 0.1]]),
    pop:   () => tones([[880, 0, 0.07, 'sine', 0.09]]),
    tap:   () => tones([[660, 0, 0.06, 'sine', 0.06]]),
    win:   () => tones([[523.25, 0, 0.18], [659.25, 0.12, 0.18], [783.99, 0.24, 0.18], [1046.5, 0.36, 0.55]]),
  };
  /** The sound of an answer: called by every game, old and new. */
  function sound(right) { if (right) Sfx.right(); else Sfx.wrong(); }

  // ---- the games that were here before: who each is for, and where each changes ----
  // id, title, icon, subject, from level, to level, what it is, how it starts, the levels at
  // which it gets harder (none: it has one difficulty)
  const CLASSIC = [
    ['what',   'What Is This?',        '🚂', 'world',   3, 6,  'Planes, trains, boats and trucks. Tap the right one.',    'startWhatIsThis', [3, 4, 6]],
    ['match',  'Flag Match',           '🃏', 'world',   4, 14, 'Memory: find the matching pairs of flags.',               'startFlagMatch', [4, 5, 7, 10]],
    ['flags',  "Who's That Country?",  '🏳️', 'world',   5, 14, 'Whose flag is it?',                                       'startWhosCountry', [5, 7, 9]],
    ['lang',   'Guess the Language',   '🗣️', 'world',   6, 14, 'Hello, thank you, I love you. In which language?',        'startLang', [6, 8]],
    ['mapm',   'Map Master',           '🗺️', 'world',   7, 14, 'Tap where the country is. Closer is better.',             'startMapMaster', [7, 9]],
    ['tune',   'Name That Tune',       '🎵', 'world',   7, 14, "A mystery country's radio. The music is the clue.",       'startTune'],
    ['post',   'Postcard Detective',   '📮', 'world',   8, 14, 'Three photos, one mystery country.',                      'startPostcards'],
    ['morse',  'Morse Academy',        '📡', 'letters', 6, 14, 'Hear the beeps, pick the letter. Later: whole words.',    'startMorse', [6, 9, 12]],
    ['clouds', 'Cloud Spotter',        '☁️', 'science', 6, 14, 'Name the cloud and the weather it brings.',               'startClouds', [6, 8]],
    ['storm',  'Storm School',         '⛈️', 'science', 6, 14, 'How does thunder happen? Why is the sky blue?',           'startStormSchool'],
    ['wx',     'Weather Guess',        '🌡️', 'science', 5, 14, "Guess tomorrow's high. The winner is named every day.",    'openWxGame'],
    ['years',  'Weather Time Machine', '⏳', 'science', 7, 14, 'Two years, the same date, our own backyard.',             'startTimeMachine'],
    ['plane',  "Who's That Plane?",    '🛩️', 'sky',     7, 14, 'Photos of planes that flew over our house. Name them.',   'startWhosPlane'],
    ['quiz',   "Professor's Quiz",     '🎓', 'sky',     8, 14, 'Planes, boats and sky trivia.',                           'openQuiz'],
  ];
  CLASSIC.forEach(([id, title, icon, subject, min, max, blurb, fn, steps]) => {
    games.push({
      id, title, icon, subject, min, max, blurb, classic: true, steps: steps || [min],
      start() { if (typeof window[fn] === 'function') window[fn](); },
      stop() { if (id === 'tune') { if (window._tuneAbandon) window._tuneAbandon(); if (window._tuneStop) window._tuneStop(); } },
    });
    if (!GAME_LABELS[id]) GAME_LABELS[id] = title;
  });

  /** A learning game adds itself: { id, title, icon, subject, min, max, blurb, start(ctx), steps? }. */
  function register(game) {
    const at = games.findIndex(g => g.classic);
    games.splice(at < 0 ? games.length : at, 0, game);          // offered before the older ones
    GAME_LABELS[game.id] = game.title;
  }

  // ---- players and levels --------------------------------------------------
  function card(name) { return cards.find(c => c.name === (name || _player)) || null; }

  async function refresh() {
    try {
      const sent = await (await fetch('/api/profiles')).json();
      cards = sent.profiles || [];
      _profiles = cards;
      if (sent.level_range) levelRange = sent.level_range;
      if (sent.boost_range) boostRange = sent.boost_range;
      if (sent.default_level) defaultLevel = sent.default_level;
    } catch (e) { /* keep the cards we had */ }
    who();
    return cards;
  }

  function boostsOf(c) { if (!c) return loose; if (!c.boosts) c.boosts = {}; return c.boosts; }
  /** The level a player's age alone gives. */
  function ageLevel(c) { return c && c.age != null ? clamp(levelRange[0], levelRange[1], c.age) : defaultLevel; }
  /** A player's level in a subject: their age, with the steps chosen for that subject. */
  function level(subject, c) {
    if (c === undefined) c = card();
    return clamp(levelRange[0], levelRange[1], ageLevel(c) + (boostsOf(c)[subject] || 0));
  }
  /** A player's level in one game: the subject's level, with the steps chosen for that game. */
  function gameLevel(game, c) {
    if (c === undefined) c = card();
    return clamp(levelRange[0], levelRange[1], level(game.subject, c) + (boostsOf(c)['g:' + game.id] || 0));
  }
  function fits(game) { const l = gameLevel(game); return l >= game.min && l <= game.max; }

  /** Keep a chosen step, for a subject ("letters") or for one game ("g:math"); 0 forgets it. */
  async function saveBoost(key, value) {
    value = clamp(boostRange[0], boostRange[1], Math.round(value));
    const c = card(), kept = boostsOf(c);
    if (value) kept[key] = value; else delete kept[key];
    if (!c) return;
    const body = { name: c.name, boost: value };
    if (key.indexOf('g:') === 0) body.game = key.slice(2); else body.subject = key;
    try { await post('/api/profile/boost', body); } catch (e) { /* the screen keeps the choice for now */ }
  }

  // Where a game changes. A game without a list changes at every level it has.
  function tiers(game) {
    if (game.steps) return game.steps;
    const all = [];
    for (let l = game.min; l <= game.max; l++) all.push(l);
    return all;
  }
  /** The level one step harder (by > 0) or easier from here, or null when there is none. */
  function stepTo(game, from, by) {
    const t = tiers(game);
    if (by > 0) { const up = t.find(s => s > from); return up === undefined ? null : up; }
    let at = 0;
    t.forEach((s, i) => { if (s <= from) at = i; });
    return at > 0 ? t[at] - 1 : null;
  }

  function ageWords(c) { return c.age == null ? 'age?' : (c.age >= 18 ? 'grown-up' : 'age ' + c.age); }
  function levelNote(c, subject) {
    const boost = boostsOf(c)[subject] || 0;
    if (!c || c.age == null) return boost ? (boost > 0 ? boost + ' harder' : -boost + ' easier') : 'tell us your age';
    const whom = c.age >= 18 ? 'a grown-up' : 'age ' + c.age;
    if (!boost) return 'right for ' + whom;
    return (boost > 0 ? boost + ' above ' : -boost + ' below ') + whom;
  }
  function avatar(c) { return AVATARS[(c && c.avatar)] || AVATARS.star; }

  // ---- a player's colour -----------------------------------------------------
  /** The colour a player is: the one they picked, or one that goes with their place among the players (no two of the first ten start out alike). */
  function colourKey(c) {
    if (c && COLOURS.some(k => k[0] === c.color)) return c.color;
    return COLOURS[(Math.max(0, cards.indexOf(c)) * 3 + 6) % COLOURS.length][0];
  }
  const inkOf = key => (COLOURS.find(k => k[0] === key) || COLOURS[6])[2];
  const colour = c => inkOf(colourKey(c));
  async function saveColour(name, key) {
    const c = cards.find(k => k.name === name);
    if (!c || !COLOURS.some(k => k[0] === key)) return;
    c.color = key;
    try { await post('/api/profile/color', { name, color: key }); } catch (e) { /* the screen keeps the choice for now */ }
  }

  // ---- how well the tablet's own player plays (a game with `alone`) ----------------
  function keptSkills() {
    try { const kept = JSON.parse(localStorage.getItem(SKILL) || '{}'); return kept && typeof kept === 'object' ? kept : {}; } catch (e) { return {}; }
  }
  /** From 1 to 10: what this player last chose for this game on this screen, or what goes with the player's level. */
  function skillOf(game, name) {
    const chosen = (keptSkills()[name] || {})[game.id];
    if (Number.isInteger(chosen) && chosen >= 1 && chosen <= SKILL_MOST) return chosen;
    const steps = tiers(game), level = clamp(game.min, game.max, gameLevel(game, cards.find(c => c.name === name) || null));
    let at = 0;
    steps.forEach((step, i) => { if (step <= level) at = i; });
    return 1 + Math.round((SKILL_MOST - 1) * at / Math.max(1, steps.length - 1));
  }
  function setSkill(game, name, value) {
    value = clamp(1, SKILL_MOST, Math.round(Number(value) || 1));
    const kept = keptSkills();
    if (!kept[name] || typeof kept[name] !== 'object') kept[name] = {};
    kept[name][game.id] = value;
    try { localStorage.setItem(SKILL, JSON.stringify(kept)); } catch (e) { /* this time only */ }
    return value;
  }

  // the line under the Play title: whose games these are
  function who() {
    const c = card();
    const sub = document.getElementById('qd-sub');
    if (!sub) return;
    sub.textContent = !c ? 'Tap your name to start'
      : (c.age == null ? `${c.name}: tell us your age on the Players page` : (c.age >= 18 ? `Games for ${c.name}` : `Games for ${c.name}, age ${c.age}`));
  }

  // ---- marks: what was got right and wrong, thing by thing ---------------------
  function mark(skill, item, right) {
    if (!now) return;
    now.marks.push([skill, String(item), !!right]);
    if (now.marks.length >= 20) flush();
  }
  function flush() {
    if (!now || !now.marks.length) return;
    const marks = now.marks.splice(0);
    if (!card()) return;                                         // nobody to keep them for
    const bySkill = {};
    marks.forEach(([skill, item, right]) => { (bySkill[skill] = bySkill[skill] || []).push([item, right]); });
    Object.keys(bySkill).forEach(skill => {
      post('/api/skill', { name: _player, skill, marks: bySkill[skill] }).catch(() => {});
    });
  }

  // ---- learning games first (gamelock.js): who may play what, and what stars are worth ----
  const keeper = () => window.GameLock || null;
  /** The player whose games these are, where that is one of the players. */
  const hubNames = () => (card() ? [_player] : []);
  /** This game waits: it is play, the house lets learning games come first, no grown-up has opened this screen and one of these players has no game time. */
  function waits(game, names) { const g = keeper(); return !!g && kindOf(game) === 'play' && !g.may(names); }
  const starsOf = score => (score >= 90 ? 3 : (score >= 60 ? 2 : (score >= 30 ? 1 : 0)));
  /** Stars won in a learning game are game time: what each of these players got ([{ name, minutes, has }]; nothing where learning games do not come first). */
  function reward(game, names, stars) {
    const g = keeper();
    if (!g || !game || kindOf(game) !== 'learn') return [];
    try { return g.earn(names, stars) || []; } catch (e) { return []; }
  }
  const gained = minutes => (minutes === 1 ? '1 more minute' : minutes + ' more minutes') + ' of game time';

  // ---- the shelf of games ---------------------------------------------------------
  /** Every game, a subject at a time (in the order of the subjects), each subject's games in the order
   *  they are offered. The All games shelf keeps this order whoever plays: a game is always where it was. */
  function everyGame() {
    const order = Object.keys(SUBJECTS);
    return order.flatMap(s => games.filter(g => g.subject === s)).concat(games.filter(g => !order.includes(g.subject)));
  }
  function shelfGames() {
    // the games that are open come first; those that wait for game time after them
    const who = hubNames(), sorted = list => list.filter(g => !waits(g, who)).concat(list.filter(g => waits(g, who)));
    if (shelf === 'all') return everyGame();
    if (shelf === 'two') return sorted(games.filter(g => g.two || g.party));
    if (shelf !== 'you') return sorted(games.filter(g => g.subject === shelf && !g.two));
    const mine = games.filter(g => fits(g) && !g.two);          // the games for two have a shelf of their own
    return sorted((mine.length ? mine : games.filter(g => !g.two)).slice(0, 12));      // (the same twelve either way: a game that waits is still seen)
  }

  /** A game on the shelf. `small`: the All games shelf's tile, its picture, its name and a word or two. */
  function tile(game, small) {
    const l = gameLevel(game), right = game.two || fits(game), held = waits(game, hubNames());
    const note = held ? (small ? '🔒 game time' : '🔒 needs game time') : (game.show ? 'to look at' : (game.two ? (game.alone ? (small ? '1–2 players' : '1 or 2 players') : (small ? '2 players' : '2 players, in turns')) : (game.party ? (small ? '1–4 players' : '1 to 4 players') : (right ? 'Level ' + l : (l < game.min ? (small ? 'from ' : 'from level ') + game.min : (small ? 'up to ' : 'up to level ') + game.max)))));
    return `<button class="qd-tile ${small ? 'mini ' : ''}s-${game.subject} ${right ? 'fits' : 'off'} ${game.two || game.party ? 'two' : ''} ${held ? 'held' : ''}" data-game="${game.id}">
        <span class="qd-tile-icon" aria-hidden="true">${game.icon}</span>
        <b${small && game.title.length >= 16 ? ' class="long"' : ''}>${_esc(game.title)}</b>
        ${small ? '' : `<small>${_esc(game.blurb)}</small>`}
        <i class="qd-tile-level">${note}</i>
      </button>`;
  }

  async function showHub() {
    const el = document.getElementById('games-content');
    const view = document.getElementById('view-games');
    if (!el || !view) return;
    if (now) leave();
    view.classList.remove('in-game');
    await refresh();
    // the games may be waiting for a grown-up (gamelock.js): then the lock is shown where they would be
    const guard = window.GameLock || null;
    if (guard) await guard.fresh();
    if (guard && guard.locked()) {
      el.innerHTML = `
      <div class="qd-hub"><div class="qd-locked"></div></div>
      <div id="game-top" class="qd-top" hidden></div>
      <div id="game-stage"></div>`;
      guard.card(el.querySelector('.qd-locked'), showHub);
      view.scrollTop = 0;
      who();
      padWanted = false;                                         // the pad is what is on the screen
      return;
    }
    if (guard && guard.mode() === 'learn' && aheadFor !== guard.starMinutes()) {      // the lines the voice will need, asked for once
      aheadFor = guard.starMinutes();
      Speak.ahead([guard.SAYS.first, guard.SAYS.soon, guard.SAYS.over].concat([1, 2, 3].map(n => gained(n * aheadFor) + '.')));
    }
    const shelves = [['you', '⭐', 'For you'], ['all', '🎮', 'All games'], ['two', '🤝', 'Together']].concat(Object.keys(SUBJECTS).map(s => [s, SUBJECTS[s][0], SUBJECTS[s][1]]));
    const all = shelf === 'all';
    el.innerHTML = `
      <div class="qd-hub">${guard ? guard.line(hubNames()[0] || '') : ''}
        <div class="qd-whose"><span>Who is playing?</span>${cards.map(c =>
          `<button class="qd-chip ${c.name === _player ? 'on' : ''}" data-pick="${_esc(c.name)}" style="--mine:${colour(c)}"><span class="qd-av">${avatar(c)}</span>${_esc(c.name)}</button>`).join('')}</div>
        <div class="qd-shelves" role="tablist">${shelves.map(([key, icon, name]) =>
          `<button class="qd-shelf ${key === shelf ? 'on' : ''}" role="tab" aria-selected="${key === shelf}" data-shelf="${key}"><span aria-hidden="true">${icon}</span> ${_esc(name)}</button>`).join('')}</div>
        <div class="qd-tiles${all ? ' all' : ''}">${shelfGames().map(g => tile(g, all)).join('')}</div>
        <div class="qd-ticker-box"><div class="qd-ticker" role="marquee" aria-label="Best scores and news"><div class="qd-ticker-run"></div></div></div>
      </div>
      <div id="game-top" class="qd-top" hidden></div>
      <div id="game-stage"></div>`;
    el.querySelectorAll('[data-shelf]').forEach(b => b.addEventListener('click', () => { shelf = b.dataset.shelf; Sfx.tap(); showHub(); }));
    el.querySelectorAll('[data-game]').forEach(b => b.addEventListener('click', () => play(b.dataset.game)));
    el.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => pick(b.dataset.pick)));
    fitShelf(view, el.querySelector('.qd-tiles'));
    view.scrollTop = 0;
    who();
    ticker(el.querySelector('.qd-ticker'));
    if (padWanted) { padWanted = false; if (guard && guard.mode() === 'learn' && guard.shut()) drawPad(); }
  }

  /** On the wall a shelf of games is one screen: where it is taller, the tiles' small print is cut to four lines, then three, then two, then left out.
   *  All games has no small print: its tiles close up instead (smaller pictures, then the word or two under the name go).
   *  The ticker under the shelf gives way before the shelf would scroll. */
  function fitShelf(view, tiles) {
    if (!tiles || !document.documentElement.classList.contains('wall')) return;
    const all = tiles.classList.contains('all'), strip = view.querySelector('.qd-ticker-box');
    const fit = () => {
      for (const tight of all ? ['', 'snug1', 'snug2', 'snug3', 'snug4', 'snug5'] : ['', 'tight4', 'tight3', 'tight2', 'tight0']) {
        tiles.className = 'qd-tiles' + (all ? ' all' : '') + (tight ? ' ' + tight : '');
        if (view.scrollHeight <= view.clientHeight) return true;
      }
      return false;
    };
    if (strip) strip.classList.remove('gone');
    if (!fit() && strip) { strip.classList.add('gone'); fit(); }
  }

  // ---- the ticker under the games: the household's best in each game, and this week's news ----
  let tickerKept = null, tickerAt = 0;                           // what /api/game/top said, and when (a minute is fresh enough)
  function tickerNews() {
    if (tickerKept && Date.now() - tickerAt < 60000) return Promise.resolve(tickerKept);
    return fetch('/api/game/top').then(r => r.json())
      .then(d => { tickerKept = d && typeof d === 'object' && !d.error ? d : null; tickerAt = Date.now(); return tickerKept; })
      .catch(() => tickerKept);
  }
  /** What the ticker says, piece by piece: this week's new badges and new bests first, then the best in each game (in the order of All games). */
  function tickerLines(d) {
    const named = id => { const g = games.find(x => x.id === id); return g ? `${g.icon} ${g.title}` : (GAME_LABELS[id] || id); };
    const order = everyGame().map(g => g.id), at = id => (order.indexOf(id) < 0 ? order.length : order.indexOf(id));
    const out = [];
    (d.badges || []).forEach(b => out.push(`🏅 ${b.name} earned ${b.emoji} ${b.title}`));
    (d.bests || []).forEach(b => out.push(`🎉 ${b.name}: a new best in ${named(b.game)}, ${Math.round(b.score)}`));
    (d.best || []).slice().sort((a, b) => at(a.game) - at(b.game))
      .forEach(b => out.push(`🏆 ${named(b.game)}: ${b.name} ${'★'.repeat(starsOf(b.score))} ${Math.round(b.score)}`.replace(/  +/g, ' ')));
    return out;
  }
  async function ticker(box) {
    if (!box) return;
    const d = await tickerNews();
    if (!box.isConnected) return;
    const lines = d ? tickerLines(d) : [];
    const once = (lines.length ? lines : ['🏆 Finish a game, and your best score goes up here']).map(t => `<span>${_esc(t)}</span>`).join('');
    const run = box.querySelector('.qd-ticker-run');
    run.innerHTML = `<div>${once}</div><div aria-hidden="true">${once}</div>`;          // twice over, so that it runs round without a gap
    run.style.animationDuration = Math.max(20, Math.round(run.firstElementChild.scrollWidth / 45)) + 's';   // about 45 pixels a second, however long
    box.classList.add('on');
  }

  // ---- the game screen ------------------------------------------------------------------
  function top() {
    const bar = document.getElementById('game-top');
    if (!bar || !now) return;
    const g = now.game, c = card();
    const up = stepTo(g, now.level, 1), down = stepTo(g, now.level, -1);
    const stepper = !now.sides && !g.plain && !g.show && tiers(g).length > 1;        // (a thing to look at has no level; a game with sides has none in the bar)
    const base = ageLevel(c);
    const mark = !c || c.age == null || now.level === base ? '' : (now.level > base ? ' <i title="above your age">▲</i>' : ' <i title="below your age">▼</i>');
    bar.hidden = false;
    bar.innerHTML = `
      <button class="qd-back" data-do="hub" aria-label="Back to the games">&#8249; Games</button>
      <div class="qd-now"><span aria-hidden="true">${g.icon}</span><b>${_esc(g.title)}</b>${now.sides ? `<small>${now.sides.map(s => _esc(s.name)).join(' and ')}</small>` : (c ? `<small>${_esc(c.name)}</small>` : '')}</div>
      ${stepper ? `<div class="qd-level" role="group" aria-label="How hard">
        <button data-do="easier" aria-label="Easier" ${down == null ? 'disabled' : ''}>&minus;</button>
        <span>Level <b>${now.level}</b>${mark}</span>
        <button data-do="harder" aria-label="Harder" ${up == null ? 'disabled' : ''}>+</button>
      </div>` : ''}
      <button class="qd-voice ${Speak.on() ? 'on' : ''}" data-do="voice" aria-label="${Speak.on() ? 'Voice is on' : 'Voice is off'}">${Speak.on() ? '🔊' : '🔇'}</button>`;
    const act = { hub: showHub, easier: () => harder(-1), harder: () => harder(1), voice };
    bar.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => act[b.dataset.do]()));
  }

  function play(id, sides) {
    const game = games.find(g => g.id === id);
    const view = document.getElementById('view-games');
    const stage = document.getElementById('game-stage');
    if (!game || !view || !stage) return;
    if (window.GameLock && window.GameLock.locked()) { showHub(); return; }   // waiting for a grown-up: the lock is shown instead
    Speak.unlock();
    Sfx.tap();
    if (now) leave();
    if (waits(game, sides ? sides.map(s => s.name) : hubNames())) return showWait(game, sides);      // it waits for game time
    if (game.two && !sides) return versus(game);
    if (game.party && !sides) return party(game);
    // a game is played at the player's level, kept inside what the game has to offer
    now = { game, level: clamp(game.min, game.max, gameLevel(game)), marks: [], sides: sides || null, n: ++plays };
    view.classList.add('in-game');
    view.scrollTop = 0;
    stage.innerHTML = '';
    top();
    game.start(context());
  }

  // ---- a game that waits for game time, and the grown-ups' pad ---------------------------------
  /** The bar and the place for what the lock has to say, where a game would be played. */
  function lockStage(icon, title, small) {
    const view = document.getElementById('view-games');
    const stage = document.getElementById('game-stage');
    const bar = document.getElementById('game-top');
    if (!view || !stage || !bar) return null;
    now = null;
    view.classList.add('in-game');
    view.scrollTop = 0;
    bar.hidden = false;
    bar.innerHTML = `<button class="qd-back" data-do="hub" aria-label="Back to the games">&#8249; Games</button>
      <div class="qd-now"><span aria-hidden="true">${icon}</span><b>${_esc(title)}</b><small>${_esc(small)}</small></div>`;
    bar.querySelector('[data-do]').addEventListener('click', showHub);
    stage.innerHTML = '<div class="qd-locked"></div>';
    return stage.querySelector('.qd-locked');
  }
  /** A game that waits: why, the way to the learning games, and the grown-ups' way in. */
  function showWait(game, sides) {
    const g = keeper(), el = lockStage(game.icon, game.title, 'waits for game time');
    if (!g || !el) return;
    const names = sides ? sides.map(s => s.name) : hubNames();
    g.wait(el, {
      title: game.title, icon: game.icon, names,
      learn: () => { shelf = 'you'; showHub(); },
      then: () => play(game.id, sides ? sidesFor(game, names) : undefined),
    });
  }
  function drawPad() {
    const g = keeper(), el = lockStage('🔑', 'For grown-ups', 'the PIN opens all the games');
    if (g && el) g.pad(el, showHub);
  }
  /** The grown-ups' pad, asked for from the menu: on the games' page, once the games are drawn. */
  function showPad() {
    padWanted = true;
    try { if (SkyDex.currentView === 'games') showHub(); else setMode('quiz'); } catch (e) { padWanted = false; }
  }

  // ---- a game for two: who plays whom ------------------------------------------------------
  const PAIR = 'quiz_pair';
  /** One side of a game for two: the player's name, the level that player plays this game at,
   *  and how well they read (their Letters level), for a game that has names to be read. */
  function side(game, name) {
    const c = cards.find(k => k.name === name) || null;
    return { name, level: clamp(game.min, game.max, gameLevel(game, c)), reads: level('letters', c), avatar: avatar(c), card: !!c,
      colorKey: colourKey(c), color: colour(c), skill: game.alone ? skillOf(game, name) : 0 };
  }
  /** The sides of a game, each in a colour of its own: where two picked the same, the later one plays in the next colour that is free. */
  function sidesFor(game, names) {
    const taken = [];
    return names.map(name => {
      const s = side(game, name);
      if (taken.includes(s.colorKey)) { const free = COLOURS.find(k => !taken.includes(k[0])) || COLOURS[0]; s.colorKey = free[0]; s.color = free[2]; }
      taken.push(s.colorKey);
      return s;
    });
  }

  function versus(game) {
    const view = document.getElementById('view-games');
    const stage = document.getElementById('game-stage');
    const bar = document.getElementById('game-top');
    if (!view || !stage || !bar) return;
    const names = cards.map(c => c.name);
    let pair = [];
    try { pair = JSON.parse(localStorage.getItem(PAIR) || '[]'); } catch (e) { pair = []; }
    let first = names.includes(_player) ? _player : (names.includes(pair[0]) ? pair[0] : names[0]);
    let second = names.includes(pair[1]) && pair[1] !== first ? pair[1] : (names.includes(pair[0]) && pair[0] !== first ? pair[0] : names.find(n => n !== first));
    if (game.solo && pair[1] === '') second = '';
    now = null;
    view.classList.add('in-game');
    view.scrollTop = 0;
    bar.hidden = false;
    bar.innerHTML = `<button class="qd-back" data-do="hub" aria-label="Back to the games">&#8249; Games</button>
      <div class="qd-now"><span aria-hidden="true">${game.icon}</span><b>${_esc(game.title)}</b><small>${game.alone ? 'for one or two' : 'a game for two'}</small></div>`;
    bar.querySelector('[data-do]').addEventListener('click', showHub);

    const draw = () => {
      const cardOf = name => cards.find(c => c.name === name) || null;
      const chips = (chosen, n) => names.map(name =>
        `<button class="qd-chip ${name === chosen ? 'on' : ''}" data-side="${n}" data-name="${_esc(name)}" style="--mine:${colour(cardOf(name))}"><span class="qd-av">${avatar(cardOf(name))}</span>${_esc(name)}</button>`).join('');
      // each player's colour, to keep or to change (the one the other side has cannot be taken); and how well the tablet's own player plays
      const worn = second ? sidesFor(game, [first, second]).map(s => s.colorKey) : [colourKey(cardOf(first))];
      const inks = n => `<div class="qd-inks" role="group" aria-label="${_esc(n ? second : first)}'s colour">${COLOURS.map(([key, word, ink]) =>
        `<button class="qd-ink ${worn[n] === key ? 'on' : ''}" data-ink="${key}" data-of="${n}" style="--mine:${ink}" aria-label="${word}" ${worn[1 - n] === key ? 'disabled' : ''}></button>`).join('')}</div>`;
      const robot = second === '' && !!game.alone, skill = robot ? skillOf(game, first) : 0;
      stage.innerHTML = `
        <div class="qd-versus">
          <div class="qd-versus-icon" aria-hidden="true">${game.icon}</div>
          <div class="qd-versus-blurb">${_esc(game.blurb)}</div>
          ${second === '' ? '' : '<div class="qd-versus-turns">One at a time: the screen is handed from one player to the other. Who goes first changes every round.</div>'}
          <div class="qd-versus-side"><b>Player 1</b><div class="qd-versus-names">${chips(first, 0)}</div>${inks(0)}</div>
          <div class="qd-versus-vs" aria-hidden="true">${second === '' && !game.alone ? 'on my own' : 'against'}</div>
          <div class="qd-versus-side"><b>Player 2</b><div class="qd-versus-names">${chips(second, 1)}${game.solo ? `<button class="qd-chip ${second === '' ? 'on' : ''}" data-side="1" data-name="">${game.alone ? '<span class="qd-av">🤖</span>' + _esc(game.alone) : 'Just me'}</button>` : ''}</div>
            ${robot ? `<label class="qd-skill"><span>How well ${_esc(game.alone)} plays</span><input type="range" min="1" max="${SKILL_MOST}" step="1" value="${skill}"><b>${skill}</b></label>` : (second ? inks(1) : '')}</div>
          <button class="quiz-big" data-do="go" ${first && (second || second === '') && second !== undefined ? '' : 'disabled'}>Start!</button>
        </div>`;
      stage.querySelectorAll('[data-side]').forEach(b => b.addEventListener('click', () => {
        const name = b.dataset.name;
        Sfx.tap();
        if (b.dataset.side === '0') { if (name === second) second = first; first = name; }
        else { if (name === first) first = second || names.find(n => n !== name); second = name; }
        draw();
      }));
      stage.querySelectorAll('[data-ink]').forEach(b => b.addEventListener('click', async () => {
        Sfx.tap();
        await saveColour(b.dataset.of === '0' ? first : second, b.dataset.ink);
        draw();
      }));
      const slider = stage.querySelector('.qd-skill input');
      if (slider) slider.addEventListener('input', () => { stage.querySelector('.qd-skill b').textContent = String(setSkill(game, first, slider.value)); });
      stage.querySelector('[data-do="go"]').addEventListener('click', () => {
        if (!first || second === undefined) return;
        try { localStorage.setItem(PAIR, JSON.stringify([first, second])); } catch (e) { /* this time only */ }
        if (second === '' && first !== _player) {            // played alone: its score and marks are that player's
          _player = first;
          try { localStorage.setItem('skydex_player', first); } catch (e) { /* this time only */ }
          who();
        }
        play(game.id, sidesFor(game, second === '' ? [first] : [first, second]));
      });
    };
    draw();
  }

  // ---- a game for one to four, taking turns: who is in ---------------------------------------
  const PARTY = 'quiz_party';
  function party(game) {
    const view = document.getElementById('view-games');
    const stage = document.getElementById('game-stage');
    const bar = document.getElementById('game-top');
    if (!view || !stage || !bar) return;
    const names = cards.map(c => c.name);
    let last = [];
    try { last = JSON.parse(localStorage.getItem(PARTY) || '[]'); } catch (e) { last = []; }
    let chosen = last.filter(n => names.includes(n)).slice(0, 4);
    if (!chosen.length && names.includes(_player)) chosen = [_player];
    now = null;
    view.classList.add('in-game');
    view.scrollTop = 0;
    bar.hidden = false;
    bar.innerHTML = `<button class="qd-back" data-do="hub" aria-label="Back to the games">&#8249; Games</button>
      <div class="qd-now"><span aria-hidden="true">${game.icon}</span><b>${_esc(game.title)}</b><small>one to four players</small></div>`;
    bar.querySelector('[data-do]').addEventListener('click', showHub);
    const draw = () => {
      stage.innerHTML = `
        <div class="qd-versus">
          <div class="qd-versus-icon" aria-hidden="true">${game.icon}</div>
          <div class="qd-versus-blurb">${_esc(game.blurb)}</div>
          <div class="qd-versus-side"><b>Who is playing? Tap the names, in the order you will take turns</b>
            <div class="qd-versus-names">${names.map(name => {
              const at = chosen.indexOf(name);
              return `<button class="qd-chip ${at >= 0 ? 'on' : ''}" data-name="${_esc(name)}"><span class="qd-av">${at >= 0 ? at + 1 : avatar(cards.find(c => c.name === name))}</span>${_esc(name)}</button>`;
            }).join('')}</div></div>
          <button class="quiz-big" data-do="go" ${chosen.length ? '' : 'disabled'}>${chosen.length > 1 ? 'Start!' : 'Play on my own'}</button>
        </div>`;
      stage.querySelectorAll('[data-name]').forEach(b => b.addEventListener('click', () => {
        const name = b.dataset.name, at = chosen.indexOf(name);
        Sfx.tap();
        if (at >= 0) chosen.splice(at, 1); else if (chosen.length < 4) chosen.push(name);
        draw();
      }));
      stage.querySelector('[data-do="go"]').addEventListener('click', () => {
        if (!chosen.length) return;
        try { localStorage.setItem(PARTY, JSON.stringify(chosen)); } catch (e) { /* this time only */ }
        if (chosen.length === 1 && chosen[0] !== _player) {     // played alone: its score is that player's
          _player = chosen[0];
          try { localStorage.setItem('skydex_player', chosen[0]); } catch (e) { /* this time only */ }
          who();
        }
        play(game.id, sidesFor(game, chosen));
      });
    };
    draw();
  }

  /** The end of a game played in turns: everyone's points, best first; each kept as a score
   *  out of `most` (one number, or one for each player when they played for different stakes).
   *  `shown(el, i)` may draw something for each player (their best drawing). */
  async function endParty(game, totals, most, shown) {
    const stage = document.getElementById('game-stage');
    const mine = now;
    if (!now || !now.sides) return;
    const sides = now.sides, played = now.game;
    now.over = true;
    flush();
    const got = [], kept = [];                                    // game time, where this is a learning game; the scores, as they are kept
    sides.forEach((s, i) => {
      const top = Array.isArray(most) ? most[i] : most, score = clamp(0, 100, Math.round(100 * totals[i] / Math.max(1, top)));
      if (!s.card) return;
      kept.push(keepScore(s.name, game, score));
      got.push(...reward(played, [s.name], Math.max(sides.length > 1 ? 1 : 0, starsOf(score))));      // (whoever played a game to its end with others has a star at least)
    });
    if (!stage || now !== mine) return;
    const best = Math.max(...totals);
    const winners = sides.filter((s, i) => totals[i] === best).map(s => s.name);
    const cheer = winners.length > 1 ? `${winners.slice(0, -1).join(', ')} and ${winners[winners.length - 1]} tie!` : `${winners[0]} wins!`;
    const order = sides.map((s, i) => i).sort((a, b) => totals[b] - totals[a]);
    const bits = Array.from({ length: 16 }, (_, i) =>
      `<i style="--x:${(i * 37 + 11) % 100}%;--d:${(i % 5) * 0.12}s;--t:${1.5 + (i % 4) * 0.25}s">${['⭐', '✨', '🎈', '🎉'][i % 4]}</i>`).join('');
    stage.innerHTML = `
      <div class="qd-over duel">
        <div class="qd-confetti" aria-hidden="true">${bits}</div>
        <div class="qd-over-cheer">${winners.length > 1 ? '🤝' : '🏆'} ${_esc(cheer)}</div>
        <div class="qd-party-result">${order.map(i =>
          `<div class="${totals[i] === best ? 'won' : ''}"><div class="qd-party-show" data-show="${i}"></div><span class="qd-av">${sides[i].avatar}</span><span>${_esc(sides[i].name)}</span><b>${totals[i]}</b></div>`).join('')}</div>
        ${timeLine(got)}
        <div class="qd-over-next">
          <button class="quiz-big" data-do="again">Play again</button>
          <button class="quiz-big plain" data-do="pair">Change players</button>
          <button class="quiz-big plain" data-do="hub">Other games</button>
        </div>
      </div>`;
    if (shown) stage.querySelectorAll('[data-show]').forEach(el => { try { shown(el, Number(el.dataset.show)); } catch (e) { /* the points are there all the same */ } });
    const act = { again: () => play(played.id, sidesFor(played, sides.map(s => s.name))), pair: () => play(played.id), hub: showHub };
    stage.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => act[b.dataset.do]()));
    Sfx.win();
    announceBadges(kept, Promise.resolve(Speak.say(cheer)), mine);
    const view = document.getElementById('view-games');
    if (view) view.scrollTop = 0;
  }

  /** A player's score kept. What it earned comes back: { name, badges } (null where it could not be kept). */
  function keepScore(name, game, score) {
    return post('/api/game/score', { name, game, score }).then(r => r.json())
      .then(d => ({ name, badges: d && Array.isArray(d.badges) ? d.badges : [] })).catch(() => null);
  }
  /** The end of a game for several: once their scores are kept, the badges they earned are shown, and said after the cheer. */
  function announceBadges(kept, cheered, mine) {
    Promise.all(kept).then(all => {
      tickerKept = null;                                          // (the ticker has news)
      const stage = document.getElementById('game-stage'), html = badgesWon(all, true);
      if (!html || !stage || now !== mine) return;
      const next = stage.querySelector('.qd-over-next');
      if (next) next.insertAdjacentHTML('beforebegin', html);
      cheered.then(ok => { if (ok && now === mine) Speak.say(badgeWords(all, true)); });
    });
  }

  /** The end of a game for two: who won, and each player's share of the rounds kept as a score. */
  async function endDuel(game, wins, rounds) {
    const stage = document.getElementById('game-stage');
    const mine = now;
    if (!now || !now.sides || now.sides.length < 2) return;
    const sides = now.sides, played = now.game;
    now.over = true;
    flush();
    rounds = Math.max(1, rounds);
    const got = [], kept = [];                                    // game time, where this is a learning game; the scores, as they are kept
    sides.forEach((s, i) => {
      const score = clamp(0, 100, Math.round(100 * wins[i] / rounds));
      if (!s.card) return;
      kept.push(keepScore(s.name, game, score));
      got.push(...reward(played, [s.name], Math.max(1, starsOf(score))));      // (whoever played it to its end has a star at least)
    });
    if (!stage || now !== mine) return;
    const tie = wins[0] === wins[1], won = wins[0] > wins[1] ? 0 : 1;
    const cheer = tie ? 'It is a tie!' : `${sides[won].name} wins!`;
    const bits = Array.from({ length: 16 }, (_, i) =>
      `<i style="--x:${(i * 37 + 11) % 100}%;--d:${(i % 5) * 0.12}s;--t:${1.5 + (i % 4) * 0.25}s">${['⭐', '✨', '🎈', '🎉'][i % 4]}</i>`).join('');
    stage.innerHTML = `
      <div class="qd-over duel">
        <div class="qd-confetti" aria-hidden="true">${bits}</div>
        <div class="qd-over-cheer">${tie ? '🤝' : '🏆'} ${_esc(cheer)}</div>
        <div class="qd-duel-result">${sides.map((s, i) =>
          `<div class="${!tie && i === won ? 'won' : ''}"><span class="qd-av">${s.avatar}</span><span>${_esc(s.name)}</span><b>${wins[i]}</b></div>`).join('')}</div>
        ${timeLine(got)}
        <div class="qd-over-next">
          <button class="quiz-big" data-do="again">Play again</button>
          <button class="quiz-big plain" data-do="pair">Change players</button>
          <button class="quiz-big plain" data-do="hub">Other games</button>
        </div>
      </div>`;
    const act = { again: () => play(played.id, sidesFor(played, sides.map(s => s.name))), pair: () => play(played.id), hub: showHub };
    stage.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => act[b.dataset.do]()));
    Sfx.win();
    announceBadges(kept, Promise.resolve(Speak.say(cheer)), mine);
    const view = document.getElementById('view-games');
    if (view) view.scrollTop = 0;
  }

  function leave() {
    flush();
    if (now && now.game.stop) { try { now.game.stop(); } catch (e) { /* it had already stopped */ } }
    now = null;
    Speak.stop();
  }

  // What a learning game is handed when it starts.
  function context() {
    const mine = now;
    return {
      level: mine.level, player: _player,
      /** A game for two: its sides, [{ name, level, avatar }] (one side when played alone). */
      sides: mine.sides,
      finishDuel: (wins, rounds) => { if (now === mine) endDuel(mine.game.id, wins, rounds); },
      /** A game played in turns ends: everyone's points, the most there were to win, and (if wanted) something to draw for each. */
      finishParty: (totals, most, shown) => { if (now === mine) endParty(mine.game.id, totals, most, shown); },
      stage: document.getElementById('game-stage'),
      alive: () => now === mine && !mine.over,                   // false once the player has left, restarted or finished
      say: (text, opts) => (now === mine ? Speak.say(text, opts) : Promise.resolve(false)),
      /** Lines the game will say soon: a recorded voice gets them ready. */
      ahead: texts => Speak.ahead(texts),
      mark, sound, pop: Sfx.pop, head,
      /** What this player has got right and wrong before: { skill: { thing: { right, wrong, streak } } }. */
      learned: () => (card() ? fetch('/api/skills?name=' + encodeURIComponent(_player)).then(r => r.json()).then(d => d.skills || {}).catch(() => ({})) : Promise.resolve({})),
      finish: score => { if (now === mine) end(mine.game.id, score); },
      /** A game that has tasks and no rounds says when something worth stars was done: game time for the player, where
       *  the house lets learning games come first. Says how many minutes it was. */
      earn: stars => {
        if (now !== mine || !card()) return 0;
        const got = reward(mine.game, [_player], stars)[0];
        if (!got) return 0;
        showToast(got.minutes > 0 ? `🎮 ${gained(got.minutes)}` : '🎮 Your game time is full');
        return got.minutes;
      },
      /** How well the tablet's own player plays from now on (1 to 10): kept for this player and this game. */
      setSkill: value => (mine.sides && mine.sides[0] ? setSkill(mine.game, mine.sides[0].name, value) : value),
    };
  }

  /** What the players got in game time, as an end screen says it ('' where nobody got any). */
  function timeLine(got) {
    if (!got || !got.length) return '';
    if (got.length === 1) {
      const g = got[0];
      return `<div class="qd-over-time">🎮 ${g.minutes > 0 ? '+' + (g.minutes === 1 ? '1 minute' : g.minutes + ' minutes') + ' of game time' : 'Your game time is full'}<small>${_esc(g.name)} has ${g.has === 1 ? '1 minute' : g.has + ' minutes'}</small></div>`;
    }
    return `<div class="qd-over-time">🎮 Game time: ${got.map(g => `${_esc(g.name)} ${g.minutes > 0 ? '+' + g.minutes : 'full'}`).join(' · ')}<small>minutes</small></div>`;
  }

  /** The line across the top of a game: one dot for each round, filled as they are done. */
  function head(round, total, stars) {
    const dots = Array.from({ length: Math.max(1, total) }, (_, i) =>
      `<i class="${i < round ? 'done' : (i === round ? 'here' : '')}"></i>`).join('');
    return `<div class="qd-dots" aria-label="Round ${Math.min(round + 1, total)} of ${total}">${dots}<span class="qd-stars">⭐ ${stars}</span></div>`;
  }

  /** The − and + in a game: easier or harder, kept for this player and this game. */
  async function harder(by) {
    if (!now) return;
    const game = now.game;
    if (game.alone && now.sides && now.sides.length === 1) {       // against the tablet's own player: that one plays better, or less well
      const name = now.sides[0].name, to = setSkill(game, name, skillOf(game, name) + by);
      showToast(`${game.alone} plays at ${to} of ${SKILL_MOST}`);
      play(game.id, sidesFor(game, [name]));
      return;
    }
    const to = stepTo(game, now.level, by);
    if (to == null) return;
    await saveBoost('g:' + game.id, to - level(game.subject));
    showToast(by > 0 ? `Level ${to}: harder!` : `Level ${to}: a bit easier`);
    play(game.id);                                               // the game starts again at the new level
  }

  function voice() { Speak.set(!Speak.on()); top(); if (Speak.on()) Speak.say('Voice on'); }

  // ---- the end of a game ---------------------------------------------------------------------
  async function end(game, score) {
    const stage = document.getElementById('game-stage');
    const mine = now;
    const played = now && now.game.id === game ? now.game : games.find(g => g.id === game);
    if (now) now.over = true;
    flush();
    score = clamp(0, 100, Math.round(Number(score) || 0));
    const stars = starsOf(score);
    // the stars of a learning game are game time (a game that has tasks has said so itself, task by task)
    const pays = !!played && !played.tasks && kindOf(played) === 'learn' && !!card() && !!keeper() && keeper().mode() === 'learn';
    const got = pays ? reward(played, [_player], stars)[0] : null;
    let best = false, earned = [];
    if (card()) {
      try {
        const kept = await (await post('/api/game/score', { name: _player, game, score })).json();
        best = !!kept.personal_best;
        earned = Array.isArray(kept.badges) ? kept.badges : [];  // badges this game earned
      } catch (e) { /* the score is shown all the same */ }
      tickerKept = null;                                          // (the ticker has news)
    }
    if (!stage || now !== mine) return;                          // the player left while the score was being kept
    const cheer = stars === 3 ? 'Brilliant!' : (stars === 2 ? 'Well done!' : (stars === 1 ? 'Good try!' : 'Keep going!'));
    const alone = now && played && played.alone && now.sides && now.sides.length === 1 ? now.sides[0].name : null;      // one player against the tablet's own
    const skill = alone ? skillOf(played, alone) : 0;
    const up = alone ? (skill < SKILL_MOST ? skill + 1 : null) : (now && played ? stepTo(played, now.level, 1) : null);
    const down = alone ? (skill > 1 ? skill - 1 : null) : (now && played ? stepTo(played, now.level, -1) : null);
    const bits = stars >= 2 ? Array.from({ length: 16 }, (_, i) =>
      `<i style="--x:${(i * 37 + 11) % 100}%;--d:${(i % 5) * 0.12}s;--t:${1.5 + (i % 4) * 0.25}s">${['⭐', '✨', '🎈', '🎉'][i % 4]}</i>`).join('') : '';
    stage.innerHTML = `
      <div class="qd-over">
        <div class="qd-confetti" aria-hidden="true">${bits}</div>
        <div class="qd-over-stars" aria-label="${stars} of 3 stars">${[0, 1, 2].map(i => `<span class="${i < stars ? 'won' : ''}" style="--i:${i}">★</span>`).join('')}</div>
        <div class="qd-over-cheer">${cheer}</div>
        <div class="qd-over-score">${score}<small> / 100</small></div>
        <div class="qd-over-who">${_esc(_player)}${best ? ' · <b>a new best!</b>' : ''}</div>
        ${got ? timeLine([got]) : (pays ? '<div class="qd-over-time none">No star this time, so no game time. Have another go!</div>' : '')}
        ${badgesWon([{ name: _player, badges: earned }])}
        <div class="qd-over-next">
          ${played && now ? '<button class="quiz-big" data-do="again">Play again</button>' : ''}
          ${alone ? '<button class="quiz-big plain" data-do="pair">Change players</button>' : ''}
          ${up != null && stars === 3 ? '<button class="quiz-big up" data-do="harder">Make it harder ▲</button>' : ''}
          ${down != null && stars === 0 ? '<button class="quiz-big up" data-do="easier">Make it easier ▼</button>' : ''}
          <button class="quiz-big plain" data-do="hub">Other games</button>
        </div>
      </div>`;
    const act = { again: () => play(played.id, alone ? sidesFor(played, [alone]) : undefined), pair: () => play(played.id), harder: () => harder(1), easier: () => harder(-1), hub: showHub };
    stage.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => act[b.dataset.do]()));
    if (stars >= 2 || earned.length) Sfx.win(); else Sfx.tap();
    inTurn([cheer + (best ? ' A new best!' : ''), got && got.minutes > 0 ? gained(got.minutes) + '.' : '', badgeWords([{ name: _player, badges: earned }])], () => now === mine);
    const view = document.getElementById('view-games');
    if (view) view.scrollTop = 0;
  }

  /** Lines said one after another: each only once the one before has been said to its end, and while `still()`. */
  function inTurn(lines, still) {
    lines.filter(Boolean).reduce((before, line, i) => before.then(ok => (ok && (i === 0 || still()) ? Speak.say(line) : false)), Promise.resolve(true));
  }
  /** New badges on the screen at the end of a game: [{ name, badges }] (each player's name with them where `named`). '' where there are none. */
  function badgesWon(list, named) {
    const won = (list || []).filter(x => x && Array.isArray(x.badges) && x.badges.length);
    if (!won.length) return '';
    return `<div class="qd-over-badges"><b class="qd-over-badges-head">🏅 ${won.reduce((n, x) => n + x.badges.length, 0) > 1 ? 'New badges!' : 'A new badge!'}</b>${won.map(x => x.badges.map(b =>
      `<div class="qd-over-badge"><span aria-hidden="true">${_esc(b.emoji)}</span><b>${named ? _esc(x.name) + ': ' : ''}${_esc(b.title)}</b><small>${_esc(b.what)}</small></div>`).join('')).join('')}</div>`;
  }
  /** What is said about them: "A new badge: Three Stars!"; with names, "Kid 1 has a new badge: Explorer!". */
  function badgeWords(list, named) {
    const won = (list || []).filter(x => x && Array.isArray(x.badges) && x.badges.length);
    const titles = x => x.badges.map(b => String(b.title).replace(/!+$/, ''));
    const and = t => (t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t[t.length - 1] : t[0]);
    return won.map(x => (named ? `${x.name} has ${x.badges.length > 1 ? 'new badges' : 'a new badge'}` : (x.badges.length > 1 ? 'New badges' : 'A new badge')) + `: ${and(titles(x))}!`).join(' ');
  }

  // ---- Players ------------------------------------------------------------------------------
  async function showPlayers() {
    const el = document.getElementById('qd-players');
    if (!el) return;
    await refresh();
    const me = card();
    const own = me ? games.filter(g => boostsOf(me)['g:' + g.id]) : [];
    el.innerHTML = `
      <div class="qd-cards">${cards.map(c => `
        <button class="qd-card ${c.name === _player ? 'on' : ''}" data-pick="${_esc(c.name)}" style="--mine:${colour(c)}">
          <span class="qd-card-av">${avatar(c)}</span>
          <span class="qd-card-name">${_esc(c.name)}</span>
          <span class="qd-card-age">${ageWords(c)}${c.name === _player ? ' · <b>playing</b>' : ''}</span>
        </button>`).join('') || '<div class="atmo-sub">No players yet: add the family\'s names in the settings file.</div>'}</div>
      ${me ? `
      <div class="dex-section-title">${_esc(me.name)}, how old are you?</div>
      <div class="qd-ages">
        ${[3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(a => `<button class="qd-age ${me.age === a ? 'on' : ''}" data-age="${a}">${a}</button>`).join('')}
        <button class="qd-age wide ${me.age != null && me.age >= 18 ? 'on' : ''}" data-age="${me.age != null && me.age >= 18 ? me.age : 18}">Grown-up</button>
      </div>
      <div class="qd-age-fine">
        <button class="qd-step" data-age-by="-1" aria-label="A year younger" ${me.age == null || me.age <= 1 ? 'disabled' : ''}>&minus;</button>
        <b>${me.age != null ? me.age : '?'}</b>
        <button class="qd-step" data-age-by="1" aria-label="A year older" ${me.age != null && me.age >= 110 ? 'disabled' : ''}>+</button>
        <span>${me.age != null ? 'Games start at the level made for this age. Birthdays count themselves.' : 'Tap your age. Games are then made for it.'}</span>
        ${me.age != null ? '<button class="qd-link" data-age="">forget my age</button>' : ''}
        <button class="qd-link" data-avatar="${_esc(me.name)}">change my picture</button>
        <button class="qd-link qd-mine-dot" data-inks style="--mine:${colour(me)}" aria-expanded="${inksOpen}">my colour <i aria-hidden="true"></i></button>
      </div>
      ${inksOpen ? `<div class="qd-mine-ink"><span>${_esc(me.name)}'s colour</span><div class="qd-inks">${COLOURS.map(([key, word, ink]) =>
        `<button class="qd-ink ${colourKey(me) === key ? 'on' : ''}" data-colour="${key}" style="--mine:${ink}" aria-label="${word}"></button>`).join('')}</div></div>` : ''}
      <div class="dex-section-title">How hard is each subject for ${_esc(me.name)}?</div>
      <div class="qd-rows">${Object.keys(SUBJECTS).map(s => `
        <div class="qd-row">
          <span class="qd-row-name"><span aria-hidden="true">${SUBJECTS[s][0]}</span> ${SUBJECTS[s][2]}</span>
          <span class="qd-row-note">${_esc(levelNote(me, s))}</span>
          <span class="qd-stepper">
            <button class="qd-step" data-step="${s}" data-by="-1" aria-label="Easier" ${level(s, me) <= levelRange[0] ? 'disabled' : ''}>&minus;</button>
            <b>${level(s, me)}</b>
            <button class="qd-step" data-step="${s}" data-by="1" aria-label="Harder" ${level(s, me) >= levelRange[1] ? 'disabled' : ''}>+</button>
          </span>
        </div>`).join('')}</div>
      <div class="qd-note">A level is about an age: level 7 games are made for a seven-year-old. Every game also has its own &minus; and + while you play.</div>
      ${own.length ? `<div class="dex-section-title">Games ${_esc(me.name)} has changed</div>
      <div class="qd-own">${own.map(g => `<button class="qd-own-chip" data-reset="${g.id}"><span aria-hidden="true">${g.icon}</span> ${_esc(g.title)} · level ${clamp(g.min, g.max, gameLevel(g, me))} <b aria-label="back to the subject's level">×</b></button>`).join('')}</div>` : ''}` : ''}`;
    const each = (sel, fn) => el.querySelectorAll(sel).forEach(b => b.addEventListener('click', e => fn(b, e)));
    each('[data-pick]', b => pick(b.dataset.pick));
    each('[data-avatar]', b => pickAvatar(b.dataset.avatar));
    each('[data-inks]', () => { inksOpen = !inksOpen; Sfx.tap(); showPlayers(); });
    each('[data-colour]', async b => { await saveColour(me.name, b.dataset.colour); inksOpen = false; Sfx.tap(); showPlayers(); });
    each('[data-age]', b => setAge(b.dataset.age === '' ? null : Number(b.dataset.age)));
    each('[data-age-by]', b => setAge(clamp(1, 110, (me.age != null ? me.age : 5) + Number(b.dataset.ageBy))));
    each('[data-step]', async b => { await saveBoost(b.dataset.step, (boostsOf(me)[b.dataset.step] || 0) + Number(b.dataset.by)); Sfx.tap(); showPlayers(); });
    each('[data-reset]', async b => { await saveBoost('g:' + b.dataset.reset, 0); Sfx.tap(); showPlayers(); });
  }

  function pick(name) {
    Sfx.tap();
    _player = name;
    try { localStorage.setItem('skydex_player', name); } catch (e) { /* this time only */ }
    showToast(name + ' is playing!', 'success');
    if (SkyDex.currentView === 'qd-players') showPlayers();
    else if (SkyDex.currentView === 'games' && !now) showHub();          // the games on offer are that player's
    else who();
  }

  async function setAge(age) {
    const c = card();
    if (!c) return;
    try { await post('/api/profile/age', { name: c.name, age }); } catch (e) { showToast('Could not save the age'); }
    Sfx.tap();
    showPlayers();
  }

  // ---- Trophies: the best score of every player in every game played -------------------------
  async function showTrophies() {
    const el = document.getElementById('qd-trophies');
    if (!el) return;
    await refresh();
    trophyModes();
    if (trophyTab === 'badges') return showBadges(el);
    const starsOf = s => (s >= 90 ? 3 : (s >= 60 ? 2 : (s >= 30 ? 1 : 0)));
    const ids = [];
    games.forEach(g => { if (cards.some(c => (c.best || {})[g.id] != null)) ids.push(g.id); });
    cards.forEach(c => Object.keys(c.best || {}).forEach(id => { if (ids.indexOf(id) < 0) ids.push(id); }));
    if (!ids.length) {
      el.innerHTML = '<div class="qd-empty"><span aria-hidden="true">🏆</span><b>No trophies yet</b><small>Finish a game and its best score is kept here.</small></div>';
      return;
    }
    const row = id => {
      const g = games.find(x => x.id === id);
      const scores = cards.map(c => (c.best || {})[id]);
      const have = scores.filter(s => s != null);
      const topScore = have.length > 1 ? Math.max.apply(null, have) : null;
      return `<tr><th scope="row"><span aria-hidden="true">${g ? g.icon : '🎮'}</span> ${_esc(g ? g.title : (GAME_LABELS[id] || id))}</th>${scores.map(s =>
        s == null ? '<td class="none">·</td>'
          : `<td class="${s === topScore ? 'top' : ''}"><b>${Math.round(s)}</b><i>${'★'.repeat(starsOf(s))}</i></td>`).join('')}</tr>`;
    };
    const names = `<thead><tr><th></th>${cards.map(c => `<th scope="col" class="${c.name === _player ? 'me' : ''}">${_esc(c.name)}</th>`).join('')}</tr></thead>`;
    const table = rows => `<div class="qd-table-wrap"><table class="qd-table">${names}<tbody>${rows}</tbody></table></div>`;
    const foot = (label, key) => `<tr class="foot"><th scope="row">${label}</th>${cards.map(c => `<td>${c[key] || 0}</td>`).join('')}</tr>`;
    // one table for each subject, under its own title: on the wall, a long page is dealt into
    // tabs at those titles (static/js/pages.js) instead of scrolling
    const known = id => games.find(g => g.id === id);
    const parts = Object.keys(SUBJECTS).map(s => [SUBJECTS[s][0] + ' ' + SUBJECTS[s][2], ids.filter(id => known(id) && known(id).subject === s)]);
    parts.push(['🎮 Other games', ids.filter(id => !known(id))]);
    el.innerHTML = parts.filter(([, list]) => list.length).map(([title, list]) =>
      `<div class="dex-section-title">${title}</div>${table(list.map(row).join(''))}`).join('') +
      `<div class="dex-section-title">Altogether</div>${table(foot('Games played', 'plays') + foot('Spotter calls', 'credits') + foot('Weather wins', 'wx_wins'))}
       <div class="qd-note">Best score out of 100 in each game. A gold square is the family's best.</div>`;
  }

  // ---- Badges (on the Trophies page): every badge there is, the ones a player has earned in colour ----
  let trophyTab = 'scores';          // the Trophies page shows the best scores, or the badges
  let badgesOf = null;               // whose badges are being looked at
  let badgeTurn = 0;                 // the last badges asked for (an older answer that comes late is not drawn)
  /** The two buttons in the Trophies page's title bar, and the line under its title. */
  function trophyModes() {
    const box = document.getElementById('qd-trophy-modes'), sub = document.getElementById('qd-trophies-sub');
    if (sub) sub.textContent = trophyTab === 'badges' ? 'Badges to collect' : 'Best scores, game by game';
    if (!box) return;
    box.innerHTML = [['scores', '🏆', 'Scores'], ['badges', '🏅', 'Badges']].map(([key, icon, name]) =>
      `<button class="qd-tab ${key === trophyTab ? 'on' : ''}" role="tab" aria-selected="${key === trophyTab}" data-trophies="${key}"><span aria-hidden="true">${icon}</span> ${name}</button>`).join('');
    box.querySelectorAll('[data-trophies]').forEach(b => b.addEventListener('click', () => {
      if (trophyTab === b.dataset.trophies) return;
      trophyTab = b.dataset.trophies;
      Sfx.tap();
      showTrophies();
    }));
  }
  async function showBadges(el) {
    if (!badgesOf || !cards.some(c => c.name === badgesOf)) badgesOf = card() ? _player : ((cards[0] || {}).name || '');
    const mine = ++badgeTurn;
    let got = null;
    try { got = badgesOf ? await (await fetch('/api/game/badges?name=' + encodeURIComponent(badgesOf))).json() : null; } catch (e) { got = null; }
    if (mine !== badgeTurn || trophyTab !== 'badges') return;
    const list = got && Array.isArray(got.badges) ? got.badges : [];
    const earned = list.filter(b => b.earned).length;
    const line = list.length ? `${_esc(badgesOf)}: ${earned} of ${list.length} badges` : 'No badges to show yet';
    el.innerHTML = `
      <div class="qd-chips">${cards.map(c => `<button class="qd-chip ${c.name === badgesOf ? 'on' : ''}" data-badges-of="${_esc(c.name)}" style="--mine:${colour(c)}"><span class="qd-av">${avatar(c)}</span>${_esc(c.name)}</button>`).join('')}</div>
      <div class="qd-badge-line" aria-live="polite"><b>${line}</b><span>Tap a badge to hear what it is for.</span></div>
      <div class="qd-badges">${list.map((b, i) => `
        <button class="qd-badge g-${_esc(b.group)} ${b.earned ? 'got' : ''}" data-badge="${i}" aria-label="${_esc(b.title)}${b.earned ? ', earned' : ''}">
          <span class="qd-badge-icon" aria-hidden="true">${_esc(b.emoji)}</span><b${String(b.title).length >= 16 ? ' class="long"' : ''}>${_esc(b.title)}</b>
          ${b.earned ? '' : `<i class="qd-badge-bar" aria-hidden="true"><i style="width:${Math.round(100 * Math.min(1, (Number(b.have) || 0) / Math.max(1, Number(b.need) || 1)))}%"></i></i>`}
        </button>`).join('')}</div>`;
    el.querySelectorAll('[data-badges-of]').forEach(b => b.addEventListener('click', () => { badgesOf = b.dataset.badgesOf; Sfx.tap(); showTrophies(); }));
    const say = el.querySelector('.qd-badge-line');
    el.querySelectorAll('[data-badge]').forEach(b => b.addEventListener('click', () => {
      const one = list[Number(b.dataset.badge)];
      if (!one) return;
      el.querySelectorAll('.qd-badge.picked').forEach(x => x.classList.remove('picked'));
      b.classList.add('picked');
      const when = one.earned && one.at ? new Date(one.at * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '';
      const how = one.earned ? (when ? `Earned on ${when}.` : 'Earned!') : `${Math.min(one.have, one.need)} of ${one.need} so far.`;
      say.innerHTML = `<b>${_esc(one.emoji)} ${_esc(one.title)}</b><span>${_esc(one.what)} ${_esc(how)}</span>`;
      Speak.unlock();
      Speak.say(`${String(one.title).replace(/!+$/, '')}. ${one.what}${one.earned ? ' You have it!' : ''}`);
    }));
    requestAnimationFrame(() => fitBadges(el.querySelector('.qd-badges')));       // (after the page splitter has put the view back as it was)
  }
  /** On the wall the badges are one screen: where they would be taller, they close up, and at the last their names go (a tap still says them). */
  function fitBadges(grid) {
    const view = document.getElementById('view-qd-trophies');
    if (!grid || !view || !grid.isConnected || !document.documentElement.classList.contains('wall')) return;
    for (const tight of ['', 'snug1', 'snug2', 'snug3']) {
      grid.className = 'qd-badges' + (tight ? ' ' + tight : '');
      if (view.scrollHeight <= view.clientHeight) break;
    }
  }

  // ---- Progress: what a player has practised ---------------------------------------------------------
  function state(m) { return !m ? '' : (m.streak >= 2 ? 'known' : (m.wrong > m.right ? 'tricky' : 'learning')); }
  function grid(title, items, marks, label, cls) {
    const tried = items.filter(i => marks[i]).length, got = items.filter(i => state(marks[i]) === 'known').length;
    return `<div class="dex-section-title">${title} <small>${got} known · ${tried} tried of ${items.length}</small></div>
      <div class="qd-grid ${cls || ''}">${items.map(i => {
        const m = marks[i];
        return `<span class="qd-cell ${state(m)}" title="${m ? m.right + ' right, ' + m.wrong + ' wrong' : 'not tried yet'}">${label ? label(i) : _esc(i)}</span>`;
      }).join('')}</div>`;
  }
  function facts(title, marks) {
    const all = Object.keys(marks);
    if (!all.length) return `<div class="qd-facts"><b>${title}</b> nothing yet</div>`;
    const got = all.filter(k => state(marks[k]) === 'known').length;
    const tricky = all.filter(k => state(marks[k]) === 'tricky').slice(0, 10);
    return `<div class="qd-facts"><b>${title}</b> ${got} known of ${all.length} tried${tricky.length ? ` · still tricky: <i>${tricky.map(k => _esc(k.replace('x', ' × ').replace('/', ' ÷ ').replace('+', ' + ').replace('-', ' − '))).join(', ')}</i>` : ''}</div>`;
  }
  function timesTable(marks) {
    const n = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    return `<div class="dex-section-title">Times tables</div>
      <div class="qd-times"><span class="h">×</span>${n.map(b => `<span class="h">${b}</span>`).join('')}${n.map(a =>
        `<span class="h">${a}</span>` + n.map(b => `<span class="qd-cell ${state(marks[Math.min(a, b) + 'x' + Math.max(a, b)])}">${a * b}</span>`).join('')).join('')}</div>`;
  }

  async function showProgress() {
    const el = document.getElementById('qd-progress');
    if (!el) return;
    await refresh();
    if (!watching || !cards.some(c => c.name === watching)) watching = _player;     // nobody chosen yet, or a name that left
    const sub = document.getElementById('qd-progress-sub');
    if (sub) sub.textContent = 'What ' + watching + ' has practised';
    let skills = {};
    try { skills = (await (await fetch('/api/skills?name=' + encodeURIComponent(watching))).json()).skills || {}; } catch (e) { skills = {}; }
    const bank = window.QuizGames || {};
    const abc = 'abcdefghijklmnopqrstuvwxyz'.split('');
    const s = k => skills[k] || {};
    let body;
    if (progressTab === 'letters') {
      body = grid('First sounds', bank.BANK ? Object.keys(bank.BANK) : abc, s('sounds'), i => i.toUpperCase()) +
        grid('Letter names', abc, s('letters'), i => i.toUpperCase() + i, 'pairs') +
        grid('Tracing', '0123456789'.split('').concat(abc.map(i => i.toUpperCase()), abc), s('trace'));
    } else if (progressTab === 'numbers') {
      body = grid('Counting', Array.from({ length: 20 }, (_, i) => String(i + 1)), s('count')) +
        timesTable(s('mul')) +
        `<div class="dex-section-title">Sums</div>` + facts('Adding', s('add')) + facts('Taking away', s('sub')) + facts('Dividing', s('div'));
    } else {
      const count = (marks, total, name) => {
        const all = Object.keys(marks), right = all.filter(k => marks[k].right > 0).length;
        return `<div class="qd-facts"><b>${name}</b> ${all.length ? `${right} answered right of ${all.length} tried` : 'nothing yet'}${total ? ` · ${total} in all` : ''}</div>`;
      };
      const words = s('words'), trickyWords = Object.keys(words).filter(k => state(words[k]) === 'tricky').slice(0, 14);
      body = `<div class="dex-section-title">Science Lab</div>` + count(s('science'), (bank.SCIENCE || []).length, 'Questions') +
        `<div class="dex-section-title">Color Lab · Mutant Maker · Field Guide · Wellness</div>` +
        count(s('color'), 0, '🌈 Colors') + count(s('genes'), 0, '🧬 Gene puzzles') + count(s('nature'), 0, '🐾 Living things') +
        count(s('rocks'), 0, '💎 Rocks and metals') + count(s('calm'), 0, '🧚 Hard moments') +
        `<div class="dex-section-title">Word Lab</div>` + count(words, (bank.WORDS || []).length, 'Words') +
        (trickyWords.length ? `<div class="qd-facts"><b>Worth another look</b> <i>${trickyWords.map(_esc).join(', ')}</i></div>` : '');
    }
    el.innerHTML = `
      <div class="qd-chips">${cards.map(c => `<button class="qd-chip ${c.name === watching ? 'on' : ''}" data-watch="${_esc(c.name)}"><span class="qd-av">${avatar(c)}</span>${_esc(c.name)}</button>`).join('')}</div>
      <div class="qd-tabs" role="tablist">${[['letters', '🔤 Letters'], ['numbers', '🔢 Numbers'], ['more', '🔬 Science & words']].map(([key, name]) =>
        `<button class="qd-tab ${key === progressTab ? 'on' : ''}" role="tab" aria-selected="${key === progressTab}" data-tab="${key}">${name}</button>`).join('')}</div>
      <div class="qd-legend"><span class="qd-cell known">known</span><span class="qd-cell learning">learning</span><span class="qd-cell tricky">tricky</span><span class="qd-cell">not tried</span></div>
      ${body}`;
    el.querySelectorAll('[data-watch]').forEach(b => b.addEventListener('click', () => { watching = b.dataset.watch; Sfx.tap(); showProgress(); }));
    el.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { progressTab = b.dataset.tab; Sfx.tap(); showProgress(); }));
  }

  /** Called whenever a view is shown: draws the QuizDex ones, and leaves a game that was left. */
  function shown(view) {
    if (view !== 'games' && now) leave();
    if (/^(games|qd-)/.test(view)) Speak.refresh();              // which voice the games speak in (and wake it)
    if (view === 'games') showHub();
    else if (view === 'qd-players') showPlayers();
    else if (view === 'qd-trophies') showTrophies();
    else if (view === 'qd-progress') showProgress();
  }

  return {
    register, shown, showHub, showPad, play, harder, end, head, sound, pick, level, showPlayers, showTrophies, showProgress, refresh,
    /** What is being played, for the lock's clock: { n, kind, names }; null between games and at a game's end. */
    playing: () => (now && !now.over ? { n: now.n, kind: kindOf(now.game), names: now.sides ? now.sides.map(s => s.name) : hubNames() } : null),
    PLAY, FREE, _kindOf: kindOf, _waits: waits, _starsOf: starsOf, _timeLine: timeLine, _gained: gained,
    _endDuel: endDuel, _endParty: endParty,
    /** The level of the game being played, for a game that reads it itself. */
    levelNow: () => (now ? now.level : defaultLevel),
    COLOURS, SKILL_MOST,
    _games: games, _now: () => now, _stepTo: stepTo, _tiers: tiers, _gameLevel: gameLevel, _cards: () => cards,
    /** The games a shelf shows, by id (for the tests). */
    _shelf: key => { const was = shelf; shelf = key; try { return shelfGames().map(g => g.id); } finally { shelf = was; } },
    _tickerLines: tickerLines, _badgeWords: badgeWords, _badgesWon: badgesWon,
    _colourKey: colourKey, _sidesFor: sidesFor, _skillOf: skillOf, _setSkill: setSkill,
  };
})();

// A top-level const is not a property of window, and the page's older scripts look there.
window.QuizDex = QuizDex;
window.Speak = Speak;

// ---- what the older scripts call ---------------------------------------------------------------------
/* The games' own tab is where they live now: the old way in goes there. */
function openGames() { setMode('quiz'); }
function renderGamesHub() { return QuizDex.showHub(); }
function endGame(game, score) { return QuizDex.end(game, score); }
function pickPlayer(name) { QuizDex.pick(name); }
