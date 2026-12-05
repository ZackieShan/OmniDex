// Runs static/js/wall.js outside a browser, against a made-up screen, and prints what it did.
//   node wall_harness.js '{"search": "?wall=1", "screen": [1280, 800], ...}'
// Used by tests/test_wall.py. Nothing here talks to a network.
'use strict';
const path = require('path');

const want = JSON.parse(process.argv[2] || '{}');
const kept = Object.assign({}, want.kept || {});
const calls = { replaced: null, shown: null, fetched: [], hellos: [], prevented: 0, intervals: 0, views: [] };
const handlers = {};
const later = [];                       // what the script asked to be run "in a while"
const reallyWait = setTimeout;          // the harness's own short waits

function define(name, value) {
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
}

define('window', globalThis);
define('localStorage', want.storageOff
  ? { getItem() { throw new Error('off'); }, setItem() { throw new Error('off'); }, removeItem() { throw new Error('off'); } }
  : { getItem: (k) => (k in kept ? kept[k] : null), setItem: (k, v) => { kept[k] = String(v); }, removeItem: (k) => { delete kept[k]; } });
define('location', {
  search: want.search || '', pathname: want.pathname || '/', hash: '', origin: 'https://dex.test',
  href: 'https://dex.test' + (want.pathname || '/') + (want.search || ''),
  replace(address) { calls.replaced = address; },
});
define('history', { replaceState(a, b, address) { calls.shown = address; } });
const [sw, sh] = want.screen || [1280, 800];
// want.claims: what the browser says about which way up it is, when that is not simply the screen's shape
define('screen', { width: sw, height: sh, orientation: { type: want.claims || (sw >= sh ? 'landscape-primary' : 'portrait-primary'), addEventListener() {} } });
const [ww, wh] = want.window || [sw, sh];     // the window, when it is not simply the screen
define('devicePixelRatio', 1.5);
define('navigator', { userAgent: 'MadeUpBrowser/1.0 (a test tablet)', maxTouchPoints: 5 });
define('matchMedia', () => ({ matches: false }));

const meta = {
  content: 'width=device-width, initial-scale=1.0, user-scalable=no, viewport-fit=cover',
  getAttribute() { return this.content; }, setAttribute(name, value) { this.content = value; },
};
// The window's width as the page sees it. A browser that honours the page's width setting lays
// the page out that wide; one that ignores it (want.ignoresWidth) keeps the window's own width.
Object.defineProperty(globalThis, 'innerWidth', { configurable: true, get() {
  const asked = /width=(\d+)/.exec(meta.content);
  return (!want.ignoresWidth && asked) ? Number(asked[1]) : ww;
} });
define('innerHeight', wh);
define('outerHeight', wh);
const classes = new Set();
const rootStyle = { zoom: '', props: {}, setProperty(k, v) { this.props[k] = v; }, removeProperty(k) { delete this.props[k]; } };
const windowHandlers = {};
const elements = want.elements || {};   // id -> list of class names, for the few the script looks at
define('document', {
  documentElement: {
    classList: {
      add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c),
      toggle: (c, on) => { if (on) classes.add(c); else classes.delete(c); return !!on; },
    },
    style: rootStyle, clientWidth: sw, clientHeight: sh,
  },
  fullscreenElement: null, fullscreenEnabled: false,
  querySelector: (selector) => (selector.indexOf('viewport') >= 0 ? meta : null),
  // want.playing: a radio is playing in the page
  querySelectorAll: (selector) => (selector === 'audio' && want.playing ? [{ paused: false, currentSrc: 'https://radio.test/stream' }] : []),
  addEventListener(name, fn) { (handlers[name] = handlers[name] || []).push(fn); },
  getElementById(id) {
    if (!(id in elements)) return null;
    const list = new Set(elements[id]);
    return { classList: { contains: (c) => list.has(c), add: (c) => list.add(c), remove: (c) => list.delete(c) }, hidden: false };
  },
  visibilityState: 'visible',
  body: null,
});
window.addEventListener = (name, fn) => { (windowHandlers[name] = windowHandlers[name] || []).push(fn); };
define('setInterval', () => { calls.intervals += 1; return 0; });
define('setTimeout', (fn, ms) => { later.push([fn, ms]); return later.length; });
define('clearTimeout', () => {});
define('fetch', (address, options) => {
  calls.fetched.push(address);
  if (address === '/api/wall/hello') {
    calls.hellos.push(JSON.parse(options.body));
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) });
  }
  if (want.serverDown) return Promise.reject(new Error('down'));
  return Promise.resolve({ ok: true, json: () => Promise.resolve({ v: want.serverV || 'A' }) });
});
if (want.pageV) window.SKYDEX_V = want.pageV;
if (want.sky) {
  // what the page's own script provides: the state, where each world opens, and the way to a view
  define('SkyDex', want.sky);
  window.homeViewOf = (mode) => (want.homes || {})[mode] || 'contacts';
  window.showView = (view) => { calls.views.push(view); want.sky.currentView = view; };
}

require(path.join(__dirname, '..', 'static', 'js', 'wall.js'));

function click(href) {
  const event = {
    target: { closest: () => ({ href }) },
    preventDefault() { calls.prevented += 1; }, stopPropagation() {},
  };
  (handlers.click || []).forEach((fn) => fn(event));
}
const pause = () => new Promise((r) => reallyWait(r, 5));

(async () => {
  const out = { on: !!(window.Wall && window.Wall.on), classes: [...classes], meta: meta.content };
  out.asked_later = later.map((x) => x[1]);
  for (const step of want.steps || []) {
    if (step[0] === 'later') { later.splice(0).forEach((x) => x[0]()); await pause(); }   // run what was put off
    else if (step[0] === 'ready') { (handlers.DOMContentLoaded || []).forEach((fn) => fn()); }   // the page has been read
    else if (step[0] === 'resize') { (windowHandlers.resize || []).forEach((fn) => fn()); }
    else if (!out.on) continue;
    else if (step[0] === 'size') window.Wall.setSize(step[1]);
    else if (step[0] === 'step') window.Wall.step(step[1]);
    else if (step[0] === 'click') click(step[1]);
    else if (step[0] === 'ping') { window.Wall._ping(); await pause(); }
    else if (step[0] === 'idle') window.Wall._idle(step[1]);
    else if (step[0] === 'tick') { window.Wall._tick(); await pause(); }
  }
  if (out.on) {
    out.meta = meta.content;
    out.size = window.Wall.size();
    out.rows = window.Wall.drawerRows();
    out.state = window.Wall._state();
    out.opened = window.open('https://elsewhere.test/');
  }
  out.classes = [...classes].sort();
  out.zoom = rootStyle.zoom;
  out.zoomVar = rootStyle.props['--wall-zoom'] || '';
  out.kept = kept;
  out.calls = calls;
  console.log(JSON.stringify(out));
})();
