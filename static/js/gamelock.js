/* OmniDex gamelock.js — the games wait for a grown-up, or for a learning game.
 *
 * With "Games need a grown-up" switched on (Admin Panel), the games are locked on every screen.
 * The grown-ups' PIN, the same one that opens the Admin Panel and wakes a sleeping screen, opens
 * them on the screen it was typed on: for a quarter of an hour, half an hour, an hour, or until
 * somebody locks them again (the menu has Lock now). Two minutes before the time is up the
 * screen says so; when it is up, the game on the screen is closed and the lock is back.
 *
 * With "Learning games first" switched on, the learning games are open to everybody and the
 * other games wait for game time. Every star a learning game ends with is so many minutes of
 * game time for the player who won it. It is kept for each player, at most an hour of it, and
 * is used up only while one of the other games is being played; two minutes before it is gone
 * the screen says so, and when it is gone the game is closed. The PIN opens the other games as
 * well, for everybody on that screen, without anybody's game time being used. While this
 * switch is on it takes the place of "Games need a grown-up".
 *
 * The PIN is the server's to know (pin.js, and pin.py on the server): the pad here asks it
 * whether what was typed is right. A page is told only whether a PIN is saved. With none saved
 * there is no lock, whatever the switches say: one that nobody can open would be worse than none.
 * Where the server cannot be reached the pad says so and the games stay locked.
 *
 * It is a child lock, not security: the times are kept on the screen itself (so they outlast a
 * reload and a restart of the server), and a screen can be told to forget them.
 */
(function () {
  'use strict';

  const KEY = 'omnidex_games_open';                 // kept on this screen: { until: a time in ms, or 'ever' }
  const TIME = 'omnidex_game_time';                 // kept on this screen: { a player's name: the game time that player has left, in ms }
  const MOST = 60;                                  // the most game time a player can have saved up, in minutes
  const STAR = [5, 1, 30];                          // minutes of game time for a star: where the house has not said, the fewest, the most
  // how long a grown-up may open the games for, in minutes (0: until they are locked again)
  const TIMES = [[15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], [0, 'Until they are locked again']];
  // nobody choosing a time locks it again; the warning before the end; how often the clock is looked
  // at; how old the house's switches may be before they are read again; how long between two sayings
  // of "locked", and of why a game waits (for how long the pad rests after three wrong tries is the
  // server's to say)
  const waits = { choose: 25000, warn: 120000, tick: 5000, fresh: 20000, said: 60000, told: 15000 };
  const SAYS = {
    locked: 'The games are locked. Ask a grown-up to open them.',
    soon: 'Two minutes of game time left.',
    over: 'Game time is over.',
    first: 'Learning games first. Every star you win is game time.',
  };
  // what the pad says of itself where the learning games are open and it opens the rest
  const PAD = { title: 'A grown-up opens the games', line: 'With the PIN. The learning games need none.' };
  let buf = '', busy = false, restUntil = 0, warned = 0, read = 0, spoke = 0, told = 0, chooseTimer = 0, restTimer = 0, memory = null, storeless = false;
  let bank = null, bankOnly = false;                // the players' game time as this page remembers it, where the screen keeps nothing
  let spentAt = 0, warnedGame = 0;                  // when game time was last taken; the game its players were last warned in

  const setting = (key, fallback) => { try { return typeof getSetting === 'function' ? getSetting(key, fallback) : fallback; } catch (e) { return fallback; } };
  const esc = text => String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /** Is there a PIN at all? A page is told whether one is saved (never what it is); and where the
   *  house has made the day's date the PIN, there always is one. */
  function hasPin() { return !!setting('pin_by_date', false) || setting('grownups_pin', false) === true; }

  /** What is left of a kept opening at a moment: Infinity (until locked again), milliseconds, or 0. */
  function leftAt(kept, now) {
    if (!kept) return 0;
    if (kept.until === 'ever') return Infinity;
    const until = Number(kept.until);
    return until > now ? until - now : 0;
  }
  function kept() {
    if (storeless) return memory;
    let raw;
    try { raw = localStorage.getItem(KEY); } catch (e) { return memory; }    // a screen that keeps nothing: what this page remembers
    try { const k = JSON.parse(raw || 'null'); return k && typeof k === 'object' ? k : null; } catch (e) { return null; }
  }
  /** What the house has switched on: 'learn' (learning games first), 'all' (every game needs a
   *  grown-up) or '' (nothing is locked). With no PIN to be had there is no lock: one that
   *  nobody can open would be worse than none. */
  function mode() {
    if (!hasPin()) return '';
    if (setting('learning_first', false)) return 'learn';
    return setting('games_locked', false) ? 'all' : '';
  }
  /** The house has a lock switched on. */
  function on() { return mode() !== ''; }
  function left() { return on() ? leftAt(kept(), Date.now()) : Infinity; }
  /** No grown-up has opened the games on this screen (or the time they gave is up). */
  function shut() { return on() && leftAt(kept(), Date.now()) <= 0; }
  /** Every game is locked on this screen: the lock is shown where the games would be. */
  function locked() { return mode() === 'all' && shut(); }

  function open(minutes) {
    memory = { until: minutes > 0 ? Date.now() + minutes * 60000 : 'ever' };
    try { localStorage.setItem(KEY, JSON.stringify(memory)); storeless = false; } catch (e) { storeless = true; }   // kept by this page alone, then
    warned = 0;
  }
  function lock() {
    memory = null;
    try { localStorage.removeItem(KEY); } catch (e) { /* nothing was kept */ }
    warned = 0;
  }

  // ---- game time: what the stars of a learning game are worth --------------------------------
  /** Minutes of game time for a star, as the house has set it. */
  function starMinutes() {
    const m = Math.round(Number(setting('star_minutes', STAR[0])));
    return Number.isFinite(m) ? Math.max(STAR[1], Math.min(STAR[2], m)) : STAR[0];
  }
  function times() {
    if (bankOnly) return bank || {};
    let raw;
    try { raw = localStorage.getItem(TIME); } catch (e) { return bank || {}; }
    try { const t = JSON.parse(raw || '{}'); return t && typeof t === 'object' && !Array.isArray(t) ? t : {}; } catch (e) { return {}; }
  }
  function keepTimes(t) {
    bank = t;
    try { localStorage.setItem(TIME, JSON.stringify(t)); bankOnly = false; } catch (e) { bankOnly = true; }   // kept by this page alone, then
  }
  const has = (t, name) => { const ms = Object.prototype.hasOwnProperty.call(t, name) ? Number(t[name]) : 0; return Number.isFinite(ms) && ms > 0 ? ms : 0; };
  /** The game time a player has left, in milliseconds. */
  function timeOf(name) { return name ? has(times(), name) : 0; }
  /** Stars won in a learning game: each of these players gets so many minutes for every star,
   *  up to the most a player can have. Says what each got: [{ name, minutes, has }], in minutes
   *  (nothing where the house has not switched "Learning games first" on). */
  function earn(names, stars) {
    stars = Math.max(0, Math.min(3, Math.round(Number(stars) || 0)));
    if (mode() !== 'learn' || !stars) return [];
    const t = times(), got = [];
    [...new Set(names || [])].filter(name => name && typeof name === 'string').forEach(name => {
      const had = has(t, name), to = Math.min(MOST * 60000, had + stars * starMinutes() * 60000);
      t[name] = to;
      got.push({ name, minutes: Math.round((to - had) / 60000), has: Math.ceil(to / 60000) });
    });
    keepTimes(t);
    return got;
  }
  /** Each of these players has game time of their own. */
  function owns(names) { const who = (names || []).filter(Boolean), t = times(); return who.length > 0 && who.every(name => has(t, name) > 0); }
  /** May these players play one of the other games now? Yes where a grown-up has opened this
   *  screen, and where each of them has game time (and wherever learning games do not come first). */
  function may(names) { return mode() !== 'learn' || !shut() || owns(names); }
  /** Who of these players has no game time. */
  function lacking(names) { const t = times(); return (names || []).filter(name => name && has(t, name) <= 0); }

  /** Time left, in words. */
  function minutes(ms) { const m = Math.max(1, Math.ceil(ms / 60000)); return m === 1 ? '1 more minute' : m + ' more minutes'; }
  function span(ms) { const m = Math.max(1, Math.ceil(ms / 60000)); return m === 1 ? '1 minute' : m + ' minutes'; }
  const inGames = () => { try { return SkyDex.currentView === 'games'; } catch (e) { return false; } };
  const say = text => { try { if (window.Speak) window.Speak.say(text); } catch (e) { /* no voice here */ } };
  const toast = text => { try { if (typeof showToast === 'function') showToast(text); } catch (e) { /* no toasts here */ } };
  const beep = () => { try { if (window.SkyDexAudio && SkyDexAudio.playBeep) SkyDexAudio.playBeep(); } catch (e) { /* no sound */ } };
  /** The game being played, as the games' page tells it: { n, kind, names }, or null. */
  const current = () => { try { return window.QuizDex && window.QuizDex.playing ? window.QuizDex.playing() : null; } catch (e) { return null; } };
  /** Show the games' screen again as it now is (locked, or open), if it is the one on show.
   *  Where learning games come first, a game that may go on is left alone. */
  function redraw() {
    try {
      if (!inGames() || !window.QuizDex) return;
      const game = current();
      if (mode() === 'learn' && game && (game.kind !== 'play' || may(game.names))) return;
      window.QuizDex.showHub();
    } catch (e) { /* not there */ }
  }
  /** A grown-up asks for the pad from the menu: the games' page, with the pad on it. */
  function ask() { try { if (window.QuizDex && window.QuizDex.showPad) window.QuizDex.showPad(); } catch (e) { /* not there */ } }

  /** The house's switches, read again if what this screen knows is old. */
  async function fresh() {
    if (Date.now() - read < waits.fresh || typeof loadSkySettings !== 'function') return;
    read = Date.now();
    try { await loadSkySettings(); } catch (e) { /* what it knew stands */ }
  }

  /** What an opening by a grown-up is called, with so much of it left. */
  function openWords(l) {
    if (mode() === 'learn') return l === Infinity ? '🔓 All the games are open on this screen' : '🔓 All the games open: ' + minutes(l);
    return l === Infinity ? '🔓 The games are open on this screen' : '🔓 Games open: ' + minutes(l);
  }
  /** The line above the games ('' where there is no lock): how long a grown-up has opened them
   *  for on this screen; or, where learning games come first, the game time of the player
   *  whose games these are. */
  function line(name) {
    if (!on() || locked()) return '';
    if (!shut()) return `<div class="qd-open" id="qd-open"><b>${openWords(left())}</b><small>To lock them now: the menu (the gear).</small></div>`;
    const mine = timeOf(name), star = starMinutes();
    const what = !name ? '⭐ Learning games first' : (mine > 0 ? `🎮 ${esc(name)} has ${span(mine)} of game time` : `⭐ ${esc(name)}: learning games first`);
    return `<div class="qd-open learn" id="qd-open"><b>${what}</b><small>A star in a learning game is ${span(star * 60000)} of game time.</small></div>`;
  }

  // ---- a game that waits for game time, drawn where it would be played ----------------------
  /** `o`: { title, icon, names (who would play), learn() (the way to the learning games),
   *  then() (what follows once a grown-up has opened the games) }. */
  function wait(el, o) {
    if (!el) return;
    clearTimeout(chooseTimer);
    clearInterval(restTimer);
    const names = (o.names || []).filter(Boolean), without = lacking(names), star = starMinutes();
    const whom = !names.length ? 'First tap your name on the games page.'
      : (without.length <= 1 ? `${esc(without[0] || names[0])} has no game time.` : `${esc(without.slice(0, -1).join(', '))} and ${esc(without[without.length - 1])} have no game time.`);
    el.innerHTML = `
      <div class="qd-lock wait">
        <div class="qd-lock-icon" aria-hidden="true">${o.icon || '🎮'}<i>🔒</i></div>
        <b class="qd-lock-title">${esc(o.title || 'This game')} needs game time</b>
        <span class="qd-lock-line">${whom}</span>
        <span class="qd-lock-line star">⭐ Every star in a learning game is ${span(star * 60000)} of game time.</span>
        <button type="button" class="quiz-big" data-do="learn">📚 To the learning games</button>
        <button type="button" class="quiz-big plain" data-do="pin">🔑 A grown-up opens it</button>
      </div>`;
    el.querySelector('[data-do="learn"]').addEventListener('click', () => { beep(); if (o.learn) o.learn(); });
    el.querySelector('[data-do="pin"]').addEventListener('click', () => { beep(); card(el, o.then, PAD); });
    if (Date.now() - told > waits.told) { told = Date.now(); say(SAYS.first); }
  }

  // ---- the lock, drawn where the games would be -------------------------------------------
  /** `words`: what the pad says of itself ({ title, line }) where it is not the whole of the games that are locked. */
  function card(el, then, words) {
    if (!el) return;
    clearTimeout(chooseTimer);
    clearInterval(restTimer);
    buf = '';
    const w = words || { title: 'The games are locked', line: 'A grown-up opens them with the PIN.' };
    el.innerHTML = `
      <div class="qd-lock">
        <div class="qd-lock-icon" aria-hidden="true">🔒</div>
        <b class="qd-lock-title">${esc(w.title)}</b>
        <span class="qd-lock-line">${esc(w.line)}</span>
        <div class="qd-lock-pad" role="group" aria-label="The grown-ups' PIN">
          <div class="qd-lock-dots" aria-live="polite"></div>
          <div class="qd-lock-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-key="${n}">${n}</button>`).join('')}<button type="button" class="word" data-key="clear">clear</button><button type="button" data-key="0">0</button><span></span></div>
          <div class="qd-lock-note" aria-live="polite"></div>
        </div>
      </div>`;
    const box = el.querySelector('.qd-lock'), dots = el.querySelector('.qd-lock-dots'), note = el.querySelector('.qd-lock-note');
    const pins = window.GrownUps || null;               // pin.js: the way to ask the server about the PIN
    const show = text => { dots.textContent = text !== undefined ? text : '●'.repeat(buf.length); };
    const resting = () => {
      const rest = Math.ceil((restUntil - Date.now()) / 1000);
      box.classList.toggle('resting', rest > 0);
      note.textContent = rest > 0 ? `Not now. Try again in ${rest} seconds.` : '';
      return rest > 0;
    };
    const countDown = () => {
      clearInterval(restTimer);
      restTimer = setInterval(() => { if (!el.contains(box) || !resting()) clearInterval(restTimer); }, 1000);
    };
    // enough digits typed: is it the PIN? The server says, and after three wrong tries for how long it will not listen
    const judge = known => {
      if (busy || !known.digits || buf.length < known.digits) return;
      const typed = buf;
      busy = true;
      pins.ask(typed).then(said => {
        busy = false;
        if (!el.contains(box)) return;
        buf = '';
        if (said && said.ok) { choose(el, then, words); return; }
        if (!said) { show(); note.textContent = pins.AWAY; return; }        // it cannot be asked: the games stay locked
        show('nope');
        if (said.wait > 0) restUntil = Date.now() + said.wait * 1000;
        setTimeout(() => { if (el.contains(box)) { show(); if (resting()) countDown(); } }, 700);
      });
    };
    // what the server knows of the PIN (how many digits; whether there still is one), then what has been typed
    const learn = () => {
      if (!pins) { note.textContent = 'This page is not whole. Load it again.'; return; }
      pins.know().then(known => {
        if (!el.contains(box)) return;
        if (!known) { buf = ''; show(); note.textContent = pins.AWAY; return; }
        if (!known.set) { read = 0; fresh().then(() => { if (then && el.contains(box)) then(); }); return; }      // the PIN has been taken away: so has the lock
        judge(known);
      });
    };
    if (resting()) countDown(); else learn();
    el.querySelectorAll('[data-key]').forEach(b => b.addEventListener('click', () => {
      if (busy || resting()) return;
      beep();
      const key = b.dataset.key;
      if (key === 'clear') { buf = ''; show(); return; }
      buf += key;
      show();
      const known = pins ? pins.last() : null;
      if (known) judge(known); else learn();
    }));
    if (!words && Date.now() - spoke > waits.said) { spoke = Date.now(); say(SAYS.locked); }
  }

  /** The pad where the learning games are open and it opens the rest. */
  function pad(el, then) { card(el, then, PAD); }

  // the PIN was right: for how long? Nobody choosing locks it again, so that a PIN typed and
  // left does not hand the choice to whoever comes next.
  function choose(el, then, words) {
    clearTimeout(chooseTimer);
    clearInterval(restTimer);
    const all = mode() === 'learn';
    el.innerHTML = `
      <div class="qd-lock open">
        <div class="qd-lock-icon" aria-hidden="true">🔓</div>
        <b class="qd-lock-title">${all ? 'Open all the games for…' : 'Open the games for…'}</b>
        <div class="qd-lock-times">${TIMES.map(([m, label]) => `<button type="button" class="quiz-big ${m ? '' : 'plain'}" data-minutes="${m}">${label}</button>`).join('')}</div>
        <span class="qd-lock-line">${all ? 'When the time is up they wait for game time again.' : 'When the time is up the games lock themselves.'} To lock them sooner: the menu (the gear).</span>
      </div>`;
    el.querySelectorAll('[data-minutes]').forEach(b => b.addEventListener('click', () => {
      clearTimeout(chooseTimer);
      beep();
      open(Number(b.dataset.minutes));
      try { if (window.Speak) window.Speak.ahead([SAYS.soon, SAYS.over, SAYS.locked]); } catch (e) { /* no voice here */ }
      if (then) then();
    }));
    chooseTimer = setTimeout(() => { if (el.querySelector('.qd-lock.open')) card(el, then, words); }, waits.choose);
  }

  // ---- the clock: a warning two minutes before the end, and the lock when the time is up ----
  /** Game time is used up while one of the other games is being played on a screen that no
   *  grown-up has opened: by everyone playing it. When somebody's is gone, the game is closed. */
  function spend(now) {
    const game = current();
    if (mode() !== 'learn' || !shut() || !game || game.kind !== 'play' || !inGames()) { spentAt = 0; return; }
    const since = spentAt ? Math.max(0, Math.min(now - spentAt, 2 * waits.tick)) : 0;       // (a screen that slept does not pay for its sleep)
    spentAt = now;
    const t = times(), names = (game.names || []).filter(Boolean);
    let least = names.length ? Infinity : 0;
    names.forEach(name => {
      const to = Math.max(0, has(t, name) - since);
      if (to > 0) t[name] = to; else delete t[name];
      least = Math.min(least, to);
    });
    if (since > 0) keepTimes(t);
    if (least <= 0) {
      spentAt = 0;
      toast(SAYS.over); say(SAYS.over);
      try { window.QuizDex.showHub(); } catch (e) { /* not there */ }
      return;
    }
    if (least <= waits.warn && warnedGame !== game.n) { warnedGame = game.n; toast(SAYS.soon); say(SAYS.soon); }
  }
  function tick() {
    const m = mode();
    if (!m) { spentAt = 0; return; }
    const now = Date.now(), k = kept(), here = inGames();
    if (k && k.until !== 'ever') {
      const l = leftAt(k, now), game = current();
      // does the end of a grown-up's opening matter to what is on this screen? Where learning games come
      // first, a learning game goes on, and so do players who have game time of their own
      const matters = m === 'all' ? here : (here && !!game && game.kind === 'play' && !owns(game.names));
      if (l <= 0) {
        lock();
        if (matters) { toast(SAYS.over); say(SAYS.over); }
        if (here) redraw();
      } else {
        const shown = document.querySelector('#qd-open:not(.learn) b');
        if (shown) shown.textContent = openWords(l);
        if (l <= waits.warn && warned !== k.until && matters) { warned = k.until; toast(SAYS.soon); say(SAYS.soon); }
      }
    }
    spend(now);
  }
  let clock = 0;
  function watch() { clearInterval(clock); clock = setInterval(tick, waits.tick); }
  try { if (typeof document !== 'undefined' && document.addEventListener) watch(); } catch (e) { /* no page here */ }

  window.GameLock = {
    on, mode, locked, shut, left, open, lock, card, pad, wait, line, fresh, redraw, ask, hasPin, leftAt, minutes, span, watch, waits, TIMES, SAYS,
    earn, may, lacking, timeOf, starMinutes, MOST, TIME,
    _tick: tick,
  };
})();
