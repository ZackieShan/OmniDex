// Runs static/js/cryptidfriends.js outside a browser and prints, as JSON, the professor's friends
// as the game is given them, what drawing each of them did on a pretend canvas, and who is picked
// for a discovery at each place. Used by tests/test_cryptid_friends.py.
// argv[2]: the places the game offers (cryptid.PLACES' keys), as JSON.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
const code = name => fs.readFileSync(path.join(__dirname, '..', 'static', 'js', name), 'utf8');
vm.runInThisContext(code('vary.js'));                    // (his lines have their choices in them)
vm.runInThisContext(code('cryptidfriends.js'));
const F = globalThis.CryptidFriends, V = globalThis.Vary;
const places = JSON.parse(process.argv[2] || '[]');
const out = { list: F.LIST, ids: F.ids(), errors: [], drawn: {}, picks: {}, says: {}, lines: {}, wide: {},
  active: F.active().map(f => f.id), retired: F.RETIRED, traits: Object.keys(F.TRAITS), tempers: F.TEMPERS, others: F.OTHERS, ways: {}, cards: {} };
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
  const asWritten = { say: text => text };
  out.says[id] = { first: F.says(id, false, asWritten), again: F.says(id, true, asWritten), child: F.says(id, false, { reader: false, say: asWritten.say }),
    picked: F.says(id, false), active: F.isActive(id) };
  out.lines[id] = F.lines(id);
  out.cards[id] = F.card(id);
  const f = F.byId(id);                                   // every way each of his lines about it can be said
  out.ways[id] = Object.fromEntries(['gasp', 'relation', 'fact', 'cameo', 'again'].map(k => [k, V.expand(f[k])])
    .concat([['history', f.history.flatMap(h => V.expand(h))], ['about', (f.about || []).flatMap(a => V.expand(a))]]));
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

// friends from a second file fold in when this one loads: a fresh page with a made-up second file
const page = { console };
page.window = page;
page.CryptidFriendsMore = {
  list: [
    Object.assign({}, F.byId('yeti'), { id: 'snowpal', name: 'The Snowpal', short: 'the Snowpal' }),        // a new one, with its drawing
    Object.assign({}, F.byId('yeti'), { id: 'barepal', name: 'The Barepal', short: 'the Barepal' }),        // a new one, drawn by a bare function
    Object.assign({}, F.byId('yeti'), { id: 'nopicture', name: 'Nobody Drawn', short: 'nobody drawn' }),   // no drawing: never dealt
    Object.assign({}, F.byId('yeti'), { id: 'stringpal', name: 'The Stringpal', short: 'the Stringpal',     // who, where and when as one string
      about: 'The Stringpal is said to be a made-up helper. People say it lives in a test. Its story is from today.' }),
    Object.assign({}, F.byId('nessie'), { name: 'Not Nessie' }),                                           // already here: left alone
    { id: 'Bad Id', name: 'x', habitats: [], history: [] }, null,
  ],
  art: {
    snowpal: { w: 66, bg: ['#ffffff', '#99aabb'], draw(c, t, S, K, kit) { kit.oval(c, K('#f4f7fb'), 0, -30, 20, 30); kit.fuzz(c, K('#eef2f7'), 0, -75, 14, 13, 20, 0.1); if (!S) kit.eye(c, -4, -78, 2, 0); kit.glow(c, '#ffeb3b', 6, -78, 2, 2); } },
    barepal: (c, t, S, K, kit) => { for (let i = 0; i < 10; i++) kit.oval(c, K('#ccc'), 0, -10 - i * 9, 9, 6); },
    stringpal: { w: 60, bg: ['#ffffff', '#99aabb'], draw(c, t, S, K, kit) { for (let i = 0; i < 9; i++) kit.poly(c, K('#bbb'), [[0, -i * 10], [8, -i * 10 - 8], [-8, -i * 10 - 8]]); } },
    nessie: { w: 10, bg: ['#000', '#000'], draw() {} },                                                     // an old one's drawing is never replaced
  },
};
vm.runInNewContext(code('vary.js') + '\n;\n' + code('cryptidfriends.js') + '\n;\nthis.Folded = CryptidFriends;', page);
const G = page.Folded;
const foldTally = { calls: 0, depth: 0, saves: 0, bad: [], under: false };
const foldBox = G.draw(pretend(foldTally), 'snowpal', 200, 300, 150, 1.2, 'portrait');
const bareTally = { calls: 0, depth: 0, saves: 0, bad: [], under: false };
G.draw(pretend(bareTally), 'barepal', 200, 300, 150, 1.2, 'silhouette');
out.folded = {
  ids: G.ids().filter(id => !F.ids().includes(id)), count: G.LIST.length, before: F.LIST.length,
  active: ['snowpal', 'barepal', 'nopicture', 'stringpal'].map(id => G.isActive(id)), nessie: G.byId('nessie').name, nessieWide: G.wide('nessie'),
  stringAbout: G.byId('stringpal').about, stringCard: G.card('stringpal').about, arrayAbout: G.byId('snowpal').about,
  snowpalWide: G.wide('snowpal'), barepalWide: G.wide('barepal'), drawn: { calls: foldTally.calls, bad: foldTally.bad.length, depth: foldTally.depth, box: foldBox },
  bare: { calls: bareTally.calls, bad: bareTally.bad.length }, again: G.fold(page.CryptidFriendsMore),
  dealtAt: (() => { const seen = new Set(); for (let i = 0; i < 800; i++) { const f = G.pick(Math.random, 'mountain', []); if (f) seen.add(f.id); } return [...seen].sort(); })(),
};

process.stdout.write(JSON.stringify(out));
