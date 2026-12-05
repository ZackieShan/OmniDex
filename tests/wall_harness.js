// Runs static/js/wall.js outside a browser, against a made-up tablet, and prints what it did.
//   node wall_harness.js '{"search": "?wall=1", "screen": [1280, 800], ...}'
// Used by tests/test_wall.py. Nothing here talks to a network.
'use strict';
const path = require('path');

const want = JSON.parse(process.argv[2] || '{}');
const kept = Object.assign({}, want.kept || {});
const calls = { replaced: null, shown: null, fetched: [], prevented: 0, timers: 0 };
const handlers = {};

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
define('screen', { width: sw, height: sh, orientation: { type: sw >= sh ? 'landscape-primary' : 'portrait-primary', addEventListener() {} } });
define('innerWidth', sw);
define('innerHeight', sh);
define('navigator', {});

const meta = {
  content: 'width=device-width, initial-scale=1.0, user-scalable=no, viewport-fit=cover',
  getAttribute() { return this.content; }, setAttribute(name, value) { this.content = value; },
};
const classes = new Set();
define('document', {
  documentElement: { classList: { add: (c) => classes.add(c), contains: (c) => classes.has(c) } },
  querySelector: (selector) => (selector.indexOf('viewport') >= 0 ? meta : null),
  addEventListener(name, fn) { (handlers[name] = handlers[name] || []).push(fn); },
  getElementById() { return null; },
  visibilityState: 'visible',
  body: null,
});
window.addEventListener = () => {};
define('setInterval', () => { calls.timers += 1; return 0; });
define('fetch', (address) => {
  calls.fetched.push(address);
  if (want.serverDown) return Promise.reject(new Error('down'));
  return Promise.resolve({ ok: true, json: () => Promise.resolve({ v: want.serverV || 'A' }) });
});
if (want.pageV) window.SKYDEX_V = want.pageV;

require(path.join(__dirname, '..', 'static', 'js', 'wall.js'));

function click(href) {
  const event = {
    target: { closest: () => ({ href }) },
    preventDefault() { calls.prevented += 1; }, stopPropagation() {},
  };
  (handlers.click || []).forEach((fn) => fn(event));
}

(async () => {
  const out = { on: !!(window.Wall && window.Wall.on), classes: [...classes], meta: meta.content };
  if (out.on) {
    for (const step of want.steps || []) {
      if (step[0] === 'size') window.Wall.setSize(step[1]);
      else if (step[0] === 'click') click(step[1]);
      else if (step[0] === 'ping') { window.Wall._ping(); await new Promise((r) => setTimeout(r, 5)); }
      else if (step[0] === 'idle') window.Wall._idle(step[1]);
      else if (step[0] === 'tick') { window.Wall._tick(); await new Promise((r) => setTimeout(r, 5)); }
    }
    out.meta = meta.content;
    out.size = window.Wall.size();
    out.rows = window.Wall.drawerRows();
    out.state = window.Wall._state();
    out.opened = window.open('https://elsewhere.test/');
  }
  out.kept = kept;
  out.calls = calls;
  console.log(JSON.stringify(out));
})();
