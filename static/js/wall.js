/* OmniDex on the wall — a tablet in a frame that shows only this app, all day.
 *
 * Switched on by opening /wall (or any page with ?wall=1) once on that tablet. The choice is
 * kept in the tablet's own storage, so every later page load there is in wall mode; ?wall=0
 * switches it off again. No other screen is affected.
 *
 * What wall mode does:
 *   - the page is laid out at about the old kiosk's width and scaled to the glass, so text and
 *     buttons are a size a child can read and hit; the size is stepped up and down in Quick
 *     Settings on the tablet itself. Where the browser ignores the page's width setting (Chrome
 *     on a big tablet does), the same is done by zooming the page
 *   - the screen is kept awake, and the first touch hides the tablet's own bars
 *   - nothing leads out of OmniDex: no household app drawer, links to other sites do nothing,
 *     no long-press menu
 *   - it looks after itself: it says so when the server cannot be reached and carries on when
 *     it is back, loads the new page after the server was restarted, returns to the view its
 *     world opens on when nobody has touched it for a while, and reloads itself once a night
 *
 * One thing happens on every screen, wall or not: a few seconds after the page has loaded it
 * tells the server what it is drawing on (the screen's size in pixels, how the page is scaled,
 * which browser). The server keeps the newest of these in memory so the page can be fitted to
 * the screens this household really has; see GET /api/wall/screens.
 *
 * Loaded in <head>, before the page is drawn, so the size is right from the first frame.
 * This file must work on its own: it runs before every other script and on every page.
 */
(function () {
  'use strict';

  var KEY = 'omnidex_wall';
  var SIZE_KEY = 'omnidex_wall_size';
  var FIT_KEY = 'omnidex_wall_fit';      // 'zoom' when this browser ignored the page's width setting last time
  var ID_KEY = 'omnidex_screen_id';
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

  // ---- size --------------------------------------------------------------
  // How wide the page is laid out, in CSS pixels, with the tablet on its side. The browser then
  // scales the page to the glass, so a smaller number means bigger things. 1024 is the width the
  // screens were drawn for; the steps run from "more on the screen" to "bigger".
  var STEPS = [1440, 1280, 1152, 1024, 960, 900, 840, 780];
  var NORMAL = 1024;
  var UPRIGHT = 700 / 1024;      // a tablet hung upright gets the same steps, a little larger
  var OLD_NAMES = { small: 1280, medium: 1024, large: 900 };   // what the first version kept

  function size() {
    var kept = get(SIZE_KEY);
    if (OLD_NAMES[kept]) return OLD_NAMES[kept];
    var width = parseInt(kept, 10);
    return STEPS.indexOf(width) >= 0 ? width : NORMAL;
  }

  // Which way up the glass is. Three things can say, and none is right everywhere (some
  // browsers never swap the screen's width and height, some always claim to be on their side),
  // so the majority decides.
  function onItsSide() {
    var said = 0, sideways = 0;
    var w = screen.width, h = screen.height;
    if (w && h && w !== h) { said += 1; if (w > h) sideways += 1; }
    try {
      var type = screen.orientation && screen.orientation.type;
      if (type) { said += 1; if (type.indexOf('landscape') === 0) sideways += 1; }
    } catch (e) { /* not there */ }
    var iw = window.innerWidth, ih = window.innerHeight;
    if (iw && ih && iw !== ih) { said += 1; if (iw > ih) sideways += 1; }
    return said ? sideways * 2 >= said : true;
  }

  // The glass's own width in CSS pixels, the way up it is now.
  function glassWidth() {
    var w = screen.width, h = screen.height;
    if (!w || !h) return 0;
    return onItsSide() ? Math.max(w, h) : Math.min(w, h);
  }

  // Android's own line between a phone and a tablet: 600 on the short side.
  function isTablet() {
    var w = screen.width, h = screen.height;
    return !!w && !!h && Math.min(w, h) >= 600;
  }

  function wanted(width) { return onItsSide() ? width : Math.round(width * UPRIGHT); }

  function viewportFor(width) {
    var want = wanted(width);
    var have = glassWidth();
    // A tablet always gets the chosen width, whatever its own pixel count: the step then means
    // the same size on the glass on every tablet. A phone that opened /wall by mistake is only
    // ever scaled up, never down, or everything on it would shrink.
    var apply = isTablet() || (have && want < have);
    return (apply ? 'width=' + want : 'width=device-width, initial-scale=1.0') + ', user-scalable=no, viewport-fit=cover';
  }

  function applyViewport() {
    var meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return;
    var content = viewportFor(size());
    if (meta.getAttribute('content') !== content) meta.setAttribute('content', content);
  }

  // Fitting the page to the glass. Two ways lead there. A browser that honours the page's
  // width setting lays the page out at the chosen width and scales it by itself. One that
  // ignores the setting (Chrome on a big tablet asks every site for its "desktop" version and
  // lays it out at the window's own width) gets the same picture by zoom: the page is drawn
  // that much larger and told the screen is that much smaller (wall.css, html.wall-zoom).
  var zoom = 1;                 // 1 = the browser did the scaling itself
  var laidOut = 0;              // how wide the page is laid out, in its own pixels
  var NARROWEST_ZOOMED = 560;   // a zoomed page cannot switch to the phone layout; this is as narrow as the tablet one goes

  function setZoom(z) {
    var root = document.documentElement;
    zoom = z;
    if (z === 1) {
      root.style.zoom = '';
      root.style.removeProperty('--wall-zoom');
      root.classList.remove('wall-zoom');
    } else {
      root.style.zoom = String(z);
      root.style.setProperty('--wall-zoom', String(z));
      root.classList.add('wall-zoom');
    }
  }

  // The style sheet cannot ask how wide a zoomed page is laid out, so it is told here.
  function setTiers(width) {
    var list = document.documentElement.classList;
    // 640 and narrower is the phone layout's, which has its own sizes. A zoomed page never
    // gets that layout (the browser still reports the window's own width), so there the
    // tablet layout carries on below 640.
    var tablet = width > 640 || zoom !== 1;
    laidOut = width;
    list.toggle('wall-wide', tablet);
    list.toggle('wall-kiosk', tablet && width <= 1024);    // the old kiosk's width or less
    list.toggle('wall-narrow', tablet && width <= 880);    // less room across: the header is fitted to it
    list.toggle('wall-tight', tablet && width <= 720);
    list.toggle('wall-slim', tablet && width <= 630);
  }

  // `sure` = the browser has had time to act on the width setting, so what it reports can be
  // believed. Until then the page goes by what this browser did the last time.
  function fit(sure) {
    applyViewport();
    var want = wanted(size());
    var got = window.innerWidth || 0;
    var tablet = isTablet();
    var z = 1;
    if (tablet && got) {
      if (sure) {
        var honoured = Math.abs(got - want) <= want * 0.02;
        if (!honoured) z = got / Math.max(want, NARROWEST_ZOOMED);
        put(FIT_KEY, honoured ? null : 'zoom');
      } else if (get(FIT_KEY) === 'zoom') {
        z = (glassWidth() || got) / Math.max(want, NARROWEST_ZOOMED);
      }
    }
    z = Math.abs(z - 1) < 0.01 ? 1 : Math.round(z * 10000) / 10000;
    if (z !== zoom) setZoom(z);
    if (z !== 1) setTiers(Math.round((sure ? got : (glassWidth() || got)) / z));
    else setTiers((tablet && !sure ? want : got) || want);
  }

  // ---- what this screen is, for the server -------------------------------
  var lock = null;
  var screenId = get(ID_KEY);
  if (!/^[a-z0-9]{8}$/.test(screenId || '')) {
    screenId = '';
    while (screenId.length < 8) screenId += Math.floor(Math.random() * 36).toString(36);
    put(ID_KEY, screenId);
  }

  function describe() {
    var meta = document.querySelector('meta[name="viewport"]');
    var vv = window.visualViewport || {};
    var root = document.documentElement || {};
    var said = {
      id: screenId, wall: on, size: on ? size() : 0, want: on ? wanted(size()) : 0,
      sw: screen.width, sh: screen.height, dpr: window.devicePixelRatio,
      iw: window.innerWidth, ih: window.innerHeight, ow: window.outerWidth, oh: window.outerHeight,
      vvw: vv.width, vvh: vv.height, vvs: vv.scale, cw: root.clientWidth, ch: root.clientHeight,
      touch: navigator.maxTouchPoints, awake: !!lock, zoom: zoom, ew: laidOut,
      full: !!document.fullscreenElement,
      meta: meta ? meta.getAttribute('content') : '', path: location.pathname,
      ua: String(navigator.userAgent || '').slice(0, 300),
    };
    try { said.orient = screen.orientation.type; } catch (e) { said.orient = ''; }
    try {                                              // the screen's own English voices (the games' characters speak in them)
      said.voices = ((window.speechSynthesis && window.speechSynthesis.getVoices()) || [])
        .filter(function (v) { return /^en/i.test(v.lang || ''); })
        .map(function (v) { return (v.name || '') + '|' + (v.lang || ''); }).join(';').slice(0, 300);
    } catch (e) { said.voices = ''; }
    try {
      said.coarse = window.matchMedia('(pointer: coarse)').matches;
      said.standalone = window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches;
    } catch (e) { /* no matchMedia */ }
    return said;
  }

  function hello() {
    try {
      fetch('/api/wall/hello', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(describe()), keepalive: true, cache: 'no-store',
      }).catch(function () { /* the server will hear next time */ });
    } catch (e) { /* no fetch: an old browser */ }
  }

  setTimeout(hello, 4000);

  if (!on) { window.Wall = { on: false, _describe: describe }; return; }
  document.documentElement.classList.add('wall');

  fit(false);
  var refit = function () { fit(true); };
  document.addEventListener('DOMContentLoaded', function () {
    fit(true);
    setTimeout(refit, 400);       // and again once the first layout has settled
    setTimeout(refit, 1500);
  });
  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', function () { setTimeout(refit, 80); });
  try { if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', function () { setTimeout(refit, 80); }); } catch (e) { /* not there */ }
  setTimeout(hello, 40000);      // once more, when the size and the wake lock have settled

  function setSize(width) {
    width = OLD_NAMES[width] || parseInt(width, 10);
    if (STEPS.indexOf(width) < 0) return;
    put(SIZE_KEY, String(width));
    fit(false);                   // at once, by what this browser did last time
    setTimeout(refit, 250);       // then by what it really did
    if (typeof window.renderDrawer === 'function') window.renderDrawer();
    setTimeout(hello, 1500);
  }

  function step(by) {
    var at = STEPS.indexOf(size());
    setSize(STEPS[Math.max(0, Math.min(STEPS.length - 1, at + by))]);
  }

  // The row Quick Settings shows on a wall tablet (controls.js asks for it).
  function drawerRows() {
    var at = STEPS.indexOf(size());
    var button = function (by, sign, label) {
      var end = (by < 0 && at === 0) || (by > 0 && at === STEPS.length - 1);
      return '<button type="button" class="drawer-pill wall-step" aria-label="' + label + '"' + (end ? ' disabled' : '') +
        ' onclick="event.stopPropagation();Wall.step(' + by + ')">' + sign + '</button>';
    };
    return '<div class="drawer-row wall-size-row"><span>Size</span><span class="wall-size">' +
      button(-1, '&minus;', 'Smaller') +
      '<b class="wall-size-now">' + Math.round(NORMAL / size() * 100) + '%</b>' +
      button(1, '+', 'Bigger') + '</span></div>';
  }

  // ---- touch -------------------------------------------------------------
  var lastTouch = Date.now();
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (name) {
    document.addEventListener(name, function () { lastTouch = Date.now(); }, { passive: true, capture: true });
  });
  function idleFor() { return Date.now() - lastTouch; }

  // ---- stay awake --------------------------------------------------------
  var resting = false;      // the screen was put to sleep (lock.js): the tablet may turn its glass off
  function keepAwake() {
    if (resting || lock || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then(function (got) {
      lock = got;
      got.addEventListener('release', function () { lock = null; });
    }).catch(function () { /* refused (battery saver, no secure address): asked again later */ });
  }
  keepAwake();
  document.addEventListener('visibilitychange', keepAwake);
  document.addEventListener('pointerdown', keepAwake, { passive: true });
  setInterval(keepAwake, 60000);

  // ---- the whole glass ----------------------------------------------------
  // A page opened from the home screen still shares the glass with the tablet's status bar and
  // its buttons. The browser lets a page take the whole screen only when asked from a touch, so
  // the first touch asks. (Swiping in from the edge brings the bars back.)
  function fillTheGlass() {
    var root = document.documentElement;
    if (document.fullscreenElement || !document.fullscreenEnabled || !root.requestFullscreen) return;
    if (!(navigator.maxTouchPoints > 0)) return;                               // a touch screen on a wall, not somebody's laptop
    var windowHeight = window.outerHeight || 0;
    if (!windowHeight || (screen.height || 0) - windowHeight < 40) return;     // the bars are taking nothing
    try {
      var asked = root.requestFullscreen({ navigationUI: 'hide' });
      if (asked && asked.catch) asked.catch(function () { /* refused: the page works as it is */ });
    } catch (e) { /* an old browser */ }
  }
  document.addEventListener('click', fillTheGlass, true);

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

  // Nobody has touched it for five minutes: close what was left open and show the view the
  // world it is in opens on (the forecast for AtmoDex, the live map for Sky and Sea, and so
  // on). The world itself is left alone.
  function backToMainView() {
    if (location.pathname !== '/') { go(home()); return; }
    if (window.REPLAY_ACTIVE) return;                       // the day replay ends by itself
    var modal = document.getElementById('info-modal');
    if (modal && !modal.classList.contains('hidden') && typeof window.closeInfoModal === 'function') window.closeInfoModal();
    var drawer = document.getElementById('settings-drawer');
    if (drawer && !drawer.classList.contains('hidden')) drawer.classList.add('hidden');
    var state = null;
    try { state = SkyDex; } catch (e) { state = null; }      // declared by pokedex.js with const: not on window
    if (!state || typeof window.showView !== 'function' || typeof window.homeViewOf !== 'function') return;
    var opensOn = window.homeViewOf(state.mode);
    // The forecast view has a second pane (the live weather map); showing the view again puts
    // the forecast back and takes the map down, so it does not draw all day behind nobody.
    var forecast = document.getElementById('view-atmo-forecast');
    var onTheMap = !!(forecast && forecast.classList.contains('station-on'));
    if (state.currentView !== opensOn || onTheMap) window.showView(opensOn);
  }

  // Is anything playing in this page (a radio, the tower, a music service)? A page that loads
  // itself afresh would cut it off, so it waits until the music has stopped.
  function sounding() {
    try {
      var audio = document.querySelectorAll('audio');
      for (var i = 0; i < audio.length; i++) if (!audio[i].paused && audio[i].currentSrc) return true;
      var players = window.SkyDexPlayers || [];
      for (var j = 0; j < players.length; j++) if (players[j].playing && players[j].playing()) return true;
    } catch (e) { /* nothing to hear */ }
    return false;
  }

  var tidiedFor = 0;     // the touch after which the screen was last put back in order
  function tick() {
    if (leaving) return;
    var idle = idleFor();
    var quiet = !sounding();
    if (stale && misses === 0 && idle > 45000 && quiet) { go(home()); return; }
    // Once a night, between 3 and 4 by the tablet's clock, start from a fresh page.
    if (new Date().getHours() === 3 && Date.now() - loadedAt > 2 * 3600000 && idle > 5 * 60000 && misses === 0 && quiet) { go(home()); return; }
    // once for each time it is left alone, however long that lasts
    if (idle > 5 * 60000 && tidiedFor !== lastTouch) { tidiedFor = lastTouch; backToMainView(); }
  }

  setInterval(ping, 20000);
  setInterval(tick, 15000);

  /** Asleep: let go of the tablet's screen, so its own timeout can turn the glass off. Awake: hold it again. */
  function rest(on) {
    resting = !!on;
    if (!resting) { keepAwake(); return; }
    var held = lock;
    lock = null;
    if (held) { try { var let_go = held.release(); if (let_go && let_go.catch) let_go.catch(function () { /* gone already */ }); } catch (e) { /* gone already */ } }
  }

  window.Wall = {
    on: true, size: size, setSize: setSize, step: step, steps: STEPS.slice(), drawerRows: drawerRows, rest: rest,
    // for tests and for looking at it by hand
    _viewportFor: viewportFor, _tick: tick, _ping: ping, _describe: describe, _hello: hello, _fit: fit, _state: function () {
      return { misses: misses, stale: stale, idle: idleFor(), awake: !!lock, leaving: leaving, zoom: zoom, laidOut: laidOut };
    }, _idle: function (ms) { lastTouch = Date.now() - ms; },
  };
})();
