// Runs static/js/cryptidfriends2.js outside a browser and prints, as JSON, the second list of the
// professor's friends: their entries, every way each line can be said (vary.js), what each drawing did on a
// pretend canvas in both its looks at many moments, and the ids cryptidfriends.js already has.
// The drawing kit is the tests' stand-in (tests/friends2_kit.js). Used by tests/test_cryptid_friends2.py.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
const js = name => fs.readFileSync(path.join(__dirname, '..', 'static', 'js', name), 'utf8');
vm.runInThisContext(js('vary.js'));
vm.runInThisContext(js('cryptidfriends.js'));            // first, so that its own list is its own
vm.runInThisContext(js('cryptidfriends2.js'));
const V = globalThis.Vary, F = globalThis.CryptidFriends, M = globalThis.CryptidFriendsMore;
const Kit = require('./friends2_kit.js');
const out = { list: M.list, art: {}, said: {}, drawn: {}, errors: [], existing: F.ids().filter(id => !M.list.some(f => f.id === id)) };
const bad = (what, detail) => out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));

// every way each line can be said
const ONE = ['gasp', 'relation', 'fact', 'cameo', 'again'], MANY = ['about', 'history'];
M.list.forEach(f => {
  const said = {};
  ONE.forEach(key => { said[key] = typeof f[key] === 'string' ? V.expand(f[key]) : []; });
  MANY.forEach(key => { said[key] = Array.isArray(f[key]) ? f[key].map(line => V.expand(line)) : []; });
  out.said[f.id] = said;
});

/** A canvas that draws nothing: it counts what it is asked, and notes anything a real one would refuse
 *  (a negative radius throws in a browser) or anything that is not a number. */
function pretend(tally) {
  const grad = { addColorStop() {} };
  const numbers = (name, args) => args.forEach(a => { if (typeof a === 'number' && !Number.isFinite(a)) tally.bad.push([name].concat(args)); });
  const fixed = {
    createLinearGradient: (...a) => { numbers('createLinearGradient', a); return grad; },
    createRadialGradient: (...a) => { numbers('createRadialGradient', a); return grad; },
    measureText: s => ({ width: String(s).length * 6 }),
    save: () => { tally.depth += 1; tally.saves += 1; },
    restore: () => { tally.depth -= 1; if (tally.depth < 0) tally.under = true; },
    ellipse: (...a) => { tally.calls += 1; numbers('ellipse', a); if (!(a[2] >= 0 && a[3] >= 0)) tally.bad.push(['a negative radius'].concat(a)); },
    arc: (...a) => { tally.calls += 1; numbers('arc', a); if (!(a[2] >= 0)) tally.bad.push(['a negative radius'].concat(a)); },
  };
  return new Proxy({}, {
    get(kept, key) {
      if (key in fixed) return fixed[key];
      if (key in kept) return kept[key];
      return (...a) => { tally.calls += 1; numbers(String(key), a); };
    },
    set(kept, key, value) {
      kept[key] = value;
      if (typeof value === 'number' && !Number.isFinite(value)) tally.bad.push(['set ' + String(key), value]);
      return true;
    },
  });
}

const TIMES = [0, 0.13, 0.5, 1, 1.37, 2.71, 4.2, 9.4, 33.3, 120.05];
M.list.forEach(f => {
  const art = M.art[f.id];
  out.art[f.id] = art ? { w: typeof art === 'function' ? 100 : art.w, bg: art.bg || null, fn: typeof (typeof art === 'function' ? art : art.draw) } : null;
  out.drawn[f.id] = {};
  if (!art) return;
  ['silhouette', 'portrait'].forEach(look => {
    const seen = { calls: null, bad: 0, unbalanced: 0, boxes: [] };
    TIMES.forEach(t => {
      const tally = { calls: 0, depth: 0, saves: 0, bad: [], under: false };
      let box = null;
      try { box = Kit.draw(pretend(tally), art, 200, 300, 150, t, look); } catch (e) { bad('a drawing threw', [f.id, look, t, String(e)]); return; }
      seen.calls = seen.calls === null ? tally.calls : Math.min(seen.calls, tally.calls);
      if (tally.bad.length) { seen.bad += tally.bad.length; bad('a drawing asked for what a canvas cannot do', [f.id, look, t, tally.bad.slice(0, 2)]); }
      if (tally.depth !== 0 || tally.under) { seen.unbalanced += 1; bad('a drawing left the canvas changed', [f.id, look, t, tally.depth]); }
      seen.boxes.push(box);
    });
    out.drawn[f.id][look] = seen;
  });
  const tally = { calls: 0, depth: 0, saves: 0, bad: [], under: false };
  const c = pretend(tally);
  try { Kit.portrait({ width: 240, height: 200, getContext: () => c }, art, 1.5); } catch (e) { bad('a portrait threw', [f.id, String(e)]); }
  out.drawn[f.id].card = { calls: tally.calls, bad: tally.bad.length, depth: tally.depth };
});
Object.keys(M.art).forEach(id => { if (!M.list.some(f => f.id === id)) bad('a drawing of nobody on the list', id); });

process.stdout.write(JSON.stringify(out));
