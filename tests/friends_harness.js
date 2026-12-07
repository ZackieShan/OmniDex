// Runs static/js/cryptidfriends.js outside a browser and prints, as JSON, the professor's friends
// as the game is given them, what drawing each of them did on a pretend canvas, and who is picked
// for a discovery at each place. Used by tests/test_cryptid_friends.py.
// argv[2]: the places the game offers (cryptid.PLACES' keys), as JSON.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', 'cryptidfriends.js'), 'utf8'));
const F = globalThis.CryptidFriends;
const places = JSON.parse(process.argv[2] || '[]');
const out = { list: F.LIST, ids: F.ids(), errors: [], drawn: {}, picks: {}, says: {}, lines: {}, wide: {} };
const bad = (what, detail) => out.errors.push(what + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));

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
F.ids().forEach(id => {
  out.drawn[id] = {};
  out.wide[id] = F.wide(id);
  ['silhouette', 'portrait'].forEach(look => {
    const seen = { calls: null, bad: 0, unbalanced: 0, boxes: [] };
    TIMES.forEach(t => {
      const tally = { calls: 0, depth: 0, saves: 0, bad: [], under: false };
      const c = pretend(tally);
      let box = null;
      try { box = F.draw(c, id, 200, 300, 150, t, look); } catch (e) { bad('a drawing threw', [id, look, t, String(e)]); return; }
      seen.calls = seen.calls === null ? tally.calls : Math.min(seen.calls, tally.calls);     // the fewest things drawn at any moment
      if (tally.bad.length) { seen.bad += tally.bad.length; bad('a drawing asked for what a canvas cannot do', [id, look, t, tally.bad.slice(0, 2)]); }
      if (tally.depth !== 0 || tally.under) { seen.unbalanced += 1; bad('a drawing left the canvas changed', [id, look, t, tally.depth]); }
      seen.boxes.push(box);
    });
    out.drawn[id][look] = seen;
  });
  const tally = { calls: 0, depth: 0, saves: 0, bad: [], under: false };
  const c = pretend(tally);
  try { F.portrait({ width: 240, height: 200, getContext: () => c }, id, 1.5); } catch (e) { bad('a portrait threw', [id, String(e)]); }
  out.drawn[id].card = { calls: tally.calls, bad: tally.bad.length, depth: tally.depth };
  out.says[id] = { first: F.says(id, false), again: F.says(id, true) };
  out.lines[id] = F.lines(id);
});
if (F.draw(pretend({ calls: 0, depth: 0, saves: 0, bad: [], under: false }), 'nobody', 0, 0, 100, 0, 'portrait') !== null) bad('a friend nobody knows was drawn');

// who turns up where: a made-up roll that goes round, so every friend who can be picked is seen
function roller(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
places.concat(['nowhere-at-all']).forEach(place => {
  const roll = roller(11), found = new Set();
  for (let i = 0; i < 400; i++) { const f = F.pick(roll, place, []); if (f) found.add(f.id); }
  const every = F.ids();
  const allButOne = every.filter(id => id !== [...found][0]);
  const lastOne = F.pick(roller(5), place, allButOne);
  const metAll = F.pick(roller(5), place, new Set(every));
  out.picks[place] = { found: [...found].sort(), lastOne: lastOne && lastOne.id, metAll: metAll && metAll.id, kept: [...found][0] };
});
out.pickWithoutRoll = (F.pick(undefined, 'forest') || {}).id || null;

process.stdout.write(JSON.stringify(out));
