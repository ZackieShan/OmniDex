/* OmniDex on the wall — a tablet in a frame that shows only this app, all day.
 *
 * Switched on by opening /wall (or any page with ?wall=1) once on that tablet. The choice is
 * kept in the tablet's own storage, so every later page load there is in wall mode; ?wall=0
 * switches it off again. No other screen is affected.
 *
 * What wall mode does:
 *   - the page is laid out at about the old kiosk's width and the browser scales it up to the
 *     glass, so text and buttons are a size a child can read and hit; three steps, chosen in
 *     Quick Settings on the tablet itself
 *   - the screen is kept awake
 *   - nothing leads out of OmniDex: no household app drawer, links to other sites do nothing,
 *     no long-press menu
 *   - it looks after itself: it says so when the server cannot be reached and carries on when
 *     it is back, loads the new page after the server was restarted, returns to the main view
 *     when nobody has touched it for a while, and reloads itself once a night
 *
 * Loaded in <head>, before the page is drawn, so the size is right from the first frame.
 * This file must work on its own: it runs before every other script and on every page.
 */
(function () {
  'use strict';

  var KEY = 'omnidex_wall';
  var SIZE_KEY = 'omnidex_wall_size';
  var OFF = /^(0|off|no|false)$/i;

  function get(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function put(key, value) {
    try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch (e) { /* storage is off: the address decides */ }
  }

  // ---- on or off ---------------------------------------------------------
  var asked = null;
  try {
    var query = new URLSearchParams(location.search);
    if (query.has('wall')) {
      asked = query.get('wall') || '1';
      put(KEY, OFF.test(asked) ? null : '1');
      query.delete('wall');
      var rest = query.toString();
      history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    }
  } catch (e) { /* an old browser: wall mode simply stays as it was */ }

  var on = asked !== null ? !OFF.test(asked) : get(KEY) === '1';
  if (!on) { window.Wall = { on: false }; return; }
  document.documentElement.classList.add('wall');

  // ---- size --------------------------------------------------------------
  // The width the page is laid out at, in CSS pixels: [tablet on its side, tablet upright].
  // The browser then scales the page up to fill the glass, so a smaller number means bigger things.
  var SIZES = { small: [1280, 800], medium: [1024, 700], large: [900, 640] };
  var NAMES = ['small', 'medium', 'large'];

  function size() {
    var kept = get(SIZE_KEY);
    return SIZES[kept] ? kept : 'medium';
  }

  function onItsSide() {
    try {
      if (screen.orientation && screen.orientation.type) return screen.orientation.type.indexOf('landscape') === 0;
    } catch (e) { /* fall through */ }
    return (window.innerWidth || screen.width) >= (window.innerHeight || screen.height);
  }

  // The glass's own width in CSS pixels, the way up it is now.
  function glassWidth() {
    var w = screen.width, h = screen.height;
    if (!w || !h) return 0;
    return onItsSide() ? Math.max(w, h) : Math.min(w, h);
  }

  function viewportFor(name) {
    var want = SIZES[name][onItsSide() ? 0 : 1];
    var have = glassWidth();
    // Only ever scale up. A screen narrower than the layout (a phone that opened /wall by
    // mistake) keeps its own width, or everything would shrink.
    var width = (have && want < have) ? 'width=' + want : 'width=device-width, initial-scale=1.0';
    return width + ', user-scalable=no, viewport-fit=cover';
  }

  function applyViewport() {
    var meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return;
    var content = viewportFor(size());
    if (meta.getAttribute('content') !== content) meta.setAttribute('content', content);
  }

  applyViewport();
  window.addEventListener('orientationchange', function () { setTimeout(applyViewport, 60); });
  try { if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', applyViewport); } catch (e) { /* not there */ }

  function setSize(name) {
    if (!SIZES[name]) return;
    put(SIZE_KEY, name);
    applyViewport();
    if (typeof window.renderDrawer === 'function') window.renderDrawer();
  }

  // The row Quick Settings shows on a wall tablet (controls.js asks for it).
  function drawerRows() {
    var now = size();
    return '<div class="drawer-row wall-size-row"><span>Size</span><span class="wall-size">' +
      NAMES.map(function (name) {
        return '<button type="button" class="drawer-pill' + (name === now ? ' on' : '') +
          '" onclick="event.stopPropagation();Wall.setSize(\'' + name + '\')">' +
          name.charAt(0).toUpperCase() + name.slice(1) + '</button>';
      }).join('') + '</span></div>';
  }

  // ---- touch -------------------------------------------------------------
  var lastTouch = Date.now();
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (name) {
    document.addEventListener(name, function () { lastTouch = Date.now(); }, { passive: true, capture: true });
  });
  function idleFor() { return Date.now() - lastTouch; }

  // ---- stay awake --------------------------------------------------------
  var lock = null;
  function keepAwake() {
    if (lock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then(function (got) {
      lock = got;
      got.addEventListener('release', function () { lock = null; });
    }).catch(function () { /* refused (battery saver, no secure address): asked again later */ });
  }
  keepAwake();
  document.addEventListener('visibilitychange', keepAwake);
  document.addEventListener('pointerdown', keepAwake, { passive: true });
  setInterval(keepAwake, 60000);

  // ---- nothing leads out -------------------------------------------------
  function leavesOmniDex(link) {
    try { return new URL(link.href, location.href).origin !== location.origin; } catch (e) { return true; }
  }
  document.addEventListener('click', function (event) {
    var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (link && leavesOmniDex(link)) { event.preventDefault(); event.stopPropagation(); }
  }, true);
  document.addEventListener('auxclick', function (event) {
    var link = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (link && leavesOmniDex(link)) { event.preventDefault(); event.stopPropagation(); }
  }, true);
  document.addEventListener('contextmenu', function (event) {
    var tag = event.target && event.target.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA') event.preventDefault();
  }, true);
  window.open = function () { return null; };

  // ---- looking after itself ----------------------------------------------
  var loadedAt = Date.now();
  var misses = 0;        // pings in a row that got no answer
  var stale = false;     // the server was restarted since this page was loaded
  var leaving = false;

  function note(text) {
    var el = document.getElementById('wall-note');
    if (!text) { if (el) el.hidden = true; return; }
    if (!document.body) return;
    if (!el) {
      el = document.createElement('div');
      el.id = 'wall-note';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.hidden = false;
  }

  function ask() {
    var stop = window.AbortController ? new AbortController() : null;
    var timer = stop ? setTimeout(function () { stop.abort(); }, 8000) : null;
    return fetch('/api/wall/ping', { cache: 'no-store', signal: stop ? stop.signal : undefined })
      .then(function (reply) {
        if (!reply.ok) throw new Error('status ' + reply.status);
        return reply.json();
      })
      .then(function (body) { if (timer) clearTimeout(timer); return body || {}; },
            function (err) { if (timer) clearTimeout(timer); throw err; });
  }

  function ping() {
    ask().then(function (body) {
      var wasDown = misses >= 2;
      misses = 0;
      note('');
      if (body.v && window.SKYDEX_V && body.v !== window.SKYDEX_V) stale = true;
      // Back after a gap with the same server: pick the live feed up now, not in a minute.
      if (wasDown && !stale && typeof window.startSse === 'function' && !window.SSE_ACTIVE) window.startSse();
    }).catch(function () {
      misses += 1;
      if (misses >= 2) note('Looking for OmniDex…');
    });
  }

  // Go to an address only when the server answers, so the tablet never ends up on the
  // browser's own "cannot reach this page" screen, which has no way back.
  function go(address) {
    if (leaving) return;
    leaving = true;
    ask().then(function () { location.replace(address); })
      .catch(function () { leaving = false; });
  }

  // Where "home" is: with the tablet's storage switched off the address has to carry the mode.
  function home() { return get(KEY) === '1' ? '/' : '/?wall=1'; }

  function mainViewOf(mode) {
    return { atmo: 'atmo', land: 'land', ether: 'ether' }[mode] || 'contacts';
  }

  // Nobody has touched it for five minutes: close what was left open and show the main view
  // of the mode it is in (the mode itself is left alone).
  function backToMainView() {
    if (location.pathname !== '/') { go(home()); return; }
    if (window.REPLAY_ACTIVE) return;                       // the day replay ends by itself
    var modal = document.getElementById('info-modal');
    if (modal && !modal.classList.contains('hidden') && typeof window.closeInfoModal === 'function') window.closeInfoModal();
    var drawer = document.getElementById('settings-drawer');
    if (drawer && !drawer.classList.contains('hidden')) drawer.classList.add('hidden');
    var state = null;
    try { state = SkyDex; } catch (e) { state = null; }      // declared by pokedex.js with const: not on window
    if (state && typeof window.navTo === 'function' && state.currentView !== mainViewOf(state.mode)) window.navTo('contacts');
  }

  var tidiedFor = 0;     // the touch after which the screen was last put back in order
  function tick() {
    if (leaving) return;
    var idle = idleFor();
    if (stale && misses === 0 && idle > 45000) { go(home()); return; }
    // Once a night, between 3 and 4 by the tablet's clock, start from a fresh page.
    if (new Date().getHours() === 3 && Date.now() - loadedAt > 2 * 3600000 && idle > 5 * 60000 && misses === 0) { go(home()); return; }
    // once for each time it is left alone, however long that lasts
    if (idle > 5 * 60000 && tidiedFor !== lastTouch) { tidiedFor = lastTouch; backToMainView(); }
  }

  setInterval(ping, 20000);
  setInterval(tick, 15000);

  window.Wall = {
    on: true, size: size, setSize: setSize, sizes: NAMES.slice(), drawerRows: drawerRows,
    // for tests and for looking at it by hand
    _viewportFor: viewportFor, _tick: tick, _ping: ping, _state: function () {
      return { misses: misses, stale: stale, idle: idleFor(), awake: !!lock, leaving: leaving };
    }, _idle: function (ms) { lastTouch = Date.now() - ms; },
  };
})();
