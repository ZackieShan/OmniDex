/* OmniDex gamelock.js — the games wait for a grown-up.
 *
 * With "Games need a grown-up" switched on (Admin Panel), the games are locked on every screen.
 * The grown-ups' PIN, the same one that opens the Admin Panel and wakes a sleeping screen, opens
 * them on the screen it was typed on: for a quarter of an hour, half an hour, an hour, or until
 * somebody locks them again (the menu has Lock now). Two minutes before the time is up the
 * screen says so; when it is up, the game on the screen is closed and the lock is back.
 *
 * The PIN is the server's to know (pin.js, and pin.py on the server): the pad here asks it
 * whether what was typed is right. A page is told only whether a PIN is saved. With none saved
 * there is no lock, whatever the switch says: one that nobody can open would be worse than none.
 * Where the server cannot be reached the pad says so and the games stay locked.
 *
 * It is a child lock, not security: the time is kept on the screen itself (so it outlasts a
 * reload and a restart of the server), and a screen can be told to forget it.
 */
(function () {
  'use strict';

  const KEY = 'omnidex_games_open';                 // kept on this screen: { until: a time in ms, or 'ever' }
  // how long a grown-up may open the games for, in minutes (0: until they are locked again)
  const TIMES = [[15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], [0, 'Until they are locked again']];
  // nobody choosing a time locks it again; the warning before the end; how often the clock is looked
  // at; how old the house's switches may be before they are read again; how long between two sayings
  // (for how long the pad rests after three wrong tries is the server's to say)
  const waits = { choose: 25000, warn: 120000, tick: 5000, fresh: 20000, said: 60000 };
  const SAYS = {
    locked: 'The games are locked. Ask a grown-up to open them.',
    soon: 'Two minutes of game time left.',
    over: 'Game time is over.',
  };
  let buf = '', busy = false, restUntil = 0, warned = 0, read = 0, spoke = 0, chooseTimer = 0, restTimer = 0, memory = null, storeless = false;

  const setting = (key, fallback) => { try { return typeof getSetting === 'function' ? getSetting(key, fallback) : fallback; } catch (e) { return fallback; } };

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
  /** The house has the lock switched on. With no PIN to be had there is no lock: one that
   *  nobody can open would be worse than none. */
  function on() { return !!setting('games_locked', false) && hasPin(); }
  function left() { return on() ? leftAt(kept(), Date.now()) : Infinity; }
  function locked() { return on() && leftAt(kept(), Date.now()) <= 0; }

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

  /** Time left, in words. */
  function minutes(ms) { const m = Math.max(1, Math.ceil(ms / 60000)); return m === 1 ? '1 more minute' : m + ' more minutes'; }
  const inGames = () => { try { return SkyDex.currentView === 'games'; } catch (e) { return false; } };
  const say = text => { try { if (window.Speak) window.Speak.say(text); } catch (e) { /* no voice here */ } };
  const toast = text => { try { if (typeof showToast === 'function') showToast(text); } catch (e) { /* no toasts here */ } };
  const beep = () => { try { if (window.SkyDexAudio && SkyDexAudio.playBeep) SkyDexAudio.playBeep(); } catch (e) { /* no sound */ } };
  /** Show the games' screen again as it now is (locked, or open), if it is the one on show. */
  function redraw() { try { if (inGames() && window.QuizDex) window.QuizDex.showHub(); } catch (e) { /* not there */ } }

  /** The house's switches, read again if what this screen knows is old. */
  async function fresh() {
    if (Date.now() - read < waits.fresh || typeof loadSkySettings !== 'function') return;
    read = Date.now();
    try { await loadSkySettings(); } catch (e) { /* what it knew stands */ }
  }

  /** The line above the games while they are open on this screen ('' where there is no lock). */
  function line() {
    if (!on() || locked()) return '';
    const l = left();
    return `<div class="qd-open" id="qd-open"><b>${l === Infinity ? '🔓 The games are open on this screen' : '🔓 Games open: ' + minutes(l)}</b><small>To lock them now: the menu (the gear).</small></div>`;
  }

  // ---- the lock, drawn where the games would be -------------------------------------------
  function card(el, then) {
    if (!el) return;
    clearTimeout(chooseTimer);
    clearInterval(restTimer);
    buf = '';
    el.innerHTML = `
      <div class="qd-lock">
        <div class="qd-lock-icon" aria-hidden="true">🔒</div>
        <b class="qd-lock-title">The games are locked</b>
        <span class="qd-lock-line">A grown-up opens them with the PIN.</span>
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
        if (said && said.ok) { choose(el, then); return; }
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
    if (Date.now() - spoke > waits.said) { spoke = Date.now(); say(SAYS.locked); }
  }

  // the PIN was right: for how long? Nobody choosing locks it again, so that a PIN typed and
  // left does not hand the choice to whoever comes next.
  function choose(el, then) {
    clearTimeout(chooseTimer);
    clearInterval(restTimer);
    el.innerHTML = `
      <div class="qd-lock open">
        <div class="qd-lock-icon" aria-hidden="true">🔓</div>
        <b class="qd-lock-title">Open the games for…</b>
        <div class="qd-lock-times">${TIMES.map(([m, label]) => `<button type="button" class="quiz-big ${m ? '' : 'plain'}" data-minutes="${m}">${label}</button>`).join('')}</div>
        <span class="qd-lock-line">When the time is up the games lock themselves. To lock them sooner: the menu (the gear).</span>
      </div>`;
    el.querySelectorAll('[data-minutes]').forEach(b => b.addEventListener('click', () => {
      clearTimeout(chooseTimer);
      beep();
      open(Number(b.dataset.minutes));
      try { if (window.Speak) window.Speak.ahead([SAYS.soon, SAYS.over, SAYS.locked]); } catch (e) { /* no voice here */ }
      if (then) then();
    }));
    chooseTimer = setTimeout(() => { if (el.querySelector('.qd-lock.open')) card(el, then); }, waits.choose);
  }

  // ---- the clock: a warning two minutes before the end, and the lock when the time is up ----
  function tick() {
    if (!on()) return;
    const k = kept();
    if (!k || k.until === 'ever') return;
    const l = leftAt(k, Date.now()), playing = inGames();
    if (l <= 0) {
      lock();
      if (playing) { toast(SAYS.over); say(SAYS.over); redraw(); }
      return;
    }
    const shown = document.querySelector('#qd-open b');
    if (shown) shown.textContent = '🔓 Games open: ' + minutes(l);
    if (l <= waits.warn && warned !== k.until && playing) {
      warned = k.until;
      toast(SAYS.soon);
      say(SAYS.soon);
    }
  }
  let clock = 0;
  function watch() { clearInterval(clock); clock = setInterval(tick, waits.tick); }
  try { if (typeof document !== 'undefined' && document.addEventListener) watch(); } catch (e) { /* no page here */ }

  window.GameLock = { on, locked, left, open, lock, card, line, fresh, redraw, hasPin, leftAt, minutes, watch, waits, TIMES, SAYS, _tick: tick };
})();
