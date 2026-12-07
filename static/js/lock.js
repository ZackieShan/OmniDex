/* OmniDex lock.js — "Screen off".
 *
 * One tap in the menu (the gear) puts THIS screen to sleep: it goes black and silent. The radio,
 * Spotify, the games' voice and every sound stop, and nothing can start again while it sleeps.
 * A touch on the dark screen brings up a number pad; the grown-ups' PIN, the same one that opens
 * the Admin Panel, wakes it. Three wrong tries and the pad rests for half a minute.
 *
 * The PIN is the server's to know (pin.js): the pad asks it whether what was typed is right.
 * Where no PIN has been saved, a touch wakes the screen: a lock nobody can open would be worse
 * than no lock. Where the server cannot be reached the pad says so, and the screen stays asleep.
 *
 * It is a child lock, not security: it keeps small hands off, nothing more.
 *
 * What a page cannot do is switch a tablet's backlight off. A sleeping page stops asking the
 * tablet to stay awake, so the tablet's own screen timeout turns the glass off after a while;
 * a tablet set never to sleep shows black and stays lit. Touching it wakes the glass, not the page.
 *
 * The sleep is kept on the screen itself: it outlasts a reload and a restart of the server.
 * This file is loaded in the page's head so that a sleeping screen never shows a flash of the page.
 */
(function () {
  'use strict';

  var KEY = 'omnidex_asleep';
  var root = document.documentElement;
  var screenEl = null, buf = '', busy = false, restUntil = 0, hideTimer = 0, guard = 0, hadSound = null;

  function flagged() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function flag(on) { try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (e) { /* this time only */ } }
  function asleep() { return root.classList.contains('asleep'); }
  if (flagged()) root.classList.add('asleep');                     // before anything is drawn

  function sounding() {
    var playing = false;
    try {
      document.querySelectorAll('audio, video').forEach(function (m) { if (!m.paused && !m.ended) playing = true; });
      (window.SkyDexPlayers || []).forEach(function (p) { try { if (p.playing && p.playing()) playing = true; } catch (e) { /* away */ } });
    } catch (e) { /* nothing to ask */ }
    return playing;
  }

  /** Silence everything on this screen. Called when it goes to sleep, and again every little
   *  while as it sleeps: music sent to it from a phone is stopped too. */
  function quiet(first) {
    try { if (window.Speak) window.Speak.hush(true); } catch (e) { /* no games here */ }
    try {
      var state = SkyDex;                                            // pokedex.js: a const, not on window
      if (hadSound === null) hadSound = !!state.audioEnabled;
      state.audioEnabled = false;                                    // the page's own beeps and jingles
    } catch (e) { /* not loaded yet */ }
    if (first || sounding()) {
      try { if (typeof stopAllAudio === 'function') stopAllAudio(); } catch (e) { /* not loaded yet */ }
      document.querySelectorAll('audio, video').forEach(function (m) { try { if (!m.paused) m.pause(); } catch (e) { /* gone */ } });
    }
  }

  function keys() {
    return [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button type="button" data-key="' + n + '">' + n + '</button>'; }).join('') +
      '<button type="button" class="word" data-key="clear">clear</button><button type="button" data-key="0">0</button>' +
      '<button type="button" class="word" data-key="dark" aria-label="Back to dark">&#9790;</button>';
  }

  function build() {
    if (screenEl || !document.body) return;
    screenEl = document.createElement('div');
    screenEl.id = 'sleep-screen';
    screenEl.setAttribute('role', 'dialog');
    screenEl.setAttribute('aria-label', 'This screen is asleep. Touch it, then give the grown-ups\' PIN.');
    screenEl.innerHTML = '<div class="sleep-pad" hidden><div class="sleep-title">Grown-ups only</div>' +
      '<div class="sleep-dots" aria-live="polite"></div><div class="sleep-keys">' + keys() + '</div><div class="sleep-note"></div></div>';
    document.body.appendChild(screenEl);
    screenEl.addEventListener('click', function (event) {
      var key = event.target && event.target.closest ? event.target.closest('[data-key]') : null;
      if (key) press(key.getAttribute('data-key')); else show();
    });
    ['contextmenu', 'touchmove', 'wheel'].forEach(function (name) {
      screenEl.addEventListener(name, function (event) { event.preventDefault(); }, { passive: false });
    });
  }

  function pad() { return screenEl ? screenEl.querySelector('.sleep-pad') : null; }
  function dots(text) { var d = screenEl && screenEl.querySelector('.sleep-dots'); if (d) d.textContent = text !== undefined ? text : new Array(buf.length + 1).join('●'); }
  function say(text) { var n = screenEl && screenEl.querySelector('.sleep-note'); if (n) n.textContent = text || ''; }

  function dark() {
    clearTimeout(hideTimer);
    buf = '';
    var p = pad();
    if (p) p.hidden = true;
  }
  function show() {
    var p = pad();
    if (!p) return;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(dark, 12000);                             // left alone, it goes dark again
    var rest = Math.ceil((restUntil - Date.now()) / 1000);
    p.hidden = false;
    p.classList.toggle('resting', rest > 0);
    dots();
    say(rest > 0 ? 'Not now. Try again in ' + rest + ' seconds.' : '');
    if (rest <= 0) learn();
  }
  /** Ask the server whether there is a PIN at all; then look at what has been typed. */
  function learn() {
    if (!window.GrownUps) { say('This page is not whole. Load it again.'); return; }
    window.GrownUps.know().then(function (known) {
      if (!asleep() || !screenEl) return;
      if (!known) { buf = ''; dots(); say(window.GrownUps.AWAY); return; }      // it stays asleep: there is no way round the PIN
      if (!known.set) { wake(); return; }                                       // no PIN saved: a touch wakes it
      judge(known);
    });
  }
  /** Enough digits typed: is it the PIN? */
  function judge(known) {
    if (busy || !known.digits || buf.length < known.digits) return;
    var typed = buf;
    busy = true;
    window.GrownUps.ask(typed).then(function (said) {
      busy = false;
      if (!asleep() || !screenEl) return;
      if (said && said.ok) { wake(); return; }
      buf = '';
      if (!said) { dots(); say(window.GrownUps.AWAY); return; }
      dots('nope');
      if (said.wait > 0) { restUntil = Date.now() + said.wait * 1000; setTimeout(dark, 900); }       // three in a row: the pad rests
      else setTimeout(function () { dots(); }, 700);
    });
  }
  function press(key) {
    if (busy) return;
    if (Date.now() < restUntil) { show(); return; }
    clearTimeout(hideTimer);
    hideTimer = setTimeout(dark, 12000);
    if (key === 'dark') { dark(); return; }
    if (key === 'clear') { buf = ''; dots(); return; }
    buf += key;
    dots();
    say('');
    var known = window.GrownUps ? window.GrownUps.last() : null;
    if (known) judge(known); else learn();                         // (the server has not answered yet: ask, then look at what was typed)
  }

  function sleep() {
    flag(true);
    root.classList.add('asleep');
    build();
    dark();
    try { var drawer = document.getElementById('settings-drawer'); if (drawer) drawer.classList.add('hidden'); } catch (e) { /* no menu */ }
    try { if (typeof closeInfoModal === 'function') closeInfoModal(); } catch (e) { /* no window open */ }
    try { if (window.QuizDex && window.QuizDex._now()) window.QuizDex.showHub(); } catch (e) { /* no game on */ }
    quiet(true);
    try { if (window.Wall && window.Wall.rest) window.Wall.rest(true); } catch (e) { /* not a wall screen */ }
    clearInterval(guard);
    guard = setInterval(function () { if (asleep()) quiet(false); }, 2000);
  }

  function wake() {
    flag(false);
    clearInterval(guard);
    clearTimeout(hideTimer);
    root.classList.remove('asleep');
    if (screenEl) { screenEl.remove(); screenEl = null; }
    buf = ''; busy = false; restUntil = 0;
    try { if (window.Speak) window.Speak.hush(false); } catch (e) { /* no games here */ }
    try { SkyDex.audioEnabled = hadSound === null ? true : hadSound; hadSound = null; } catch (e) { /* not loaded */ }
    try { if (window.Wall && window.Wall.rest) window.Wall.rest(false); } catch (e) { /* not a wall screen */ }
  }

  // a screen that was asleep when the page was loaded: stay asleep, and silent
  function resume() {
    if (!asleep()) return;
    build();
    quiet(true);
    try { if (window.Wall && window.Wall.rest) window.Wall.rest(true); } catch (e) { /* not a wall screen */ }
    clearInterval(guard);
    guard = setInterval(function () { if (asleep()) quiet(false); }, 2000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', resume); else resume();
  window.addEventListener('load', function () { if (asleep()) quiet(false); });

  window.ScreenLock = { sleep: sleep, asleep: asleep, _wake: wake, _show: show, _press: press };
})();
