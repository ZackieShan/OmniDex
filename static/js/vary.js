/* OmniDex vary.js: lines that never sound quite the same twice.
 *
 * A line is written once, with its choices in it:
 *   "{Well|Oh|Goodness}, {look at that|would you look at that}{|, Agent}!"
 * {a|b|c} picks one of them (they may nest, and {|x} is an x that may or may not be there);
 * {name} with no bar in it is a blank, filled in afterwards (Vary.fill);
 * ⟦word⟧ and ⟦word|it⟧ are left alone: the word is said, and a caption hides it (quest.js).
 *
 * Vary.fresh(line, memory) gives one way of saying it that this player has not heard lately: the
 * memory is a plain list of short marks, kept in the player's save, newest last.
 * Runs in a browser and under Node (the tests count and check every way a line can be said).
 */
(function () {
  'use strict';

  /** The line as a tree: a list of pieces, each a piece of text or a list of choices (each a list of pieces). */
  function parse(text) {
    const s = String(text == null ? '' : text);
    let at = 0;
    function seq(inside) {
      const out = [];
      let buf = '';
      const flush = () => { if (buf) { out.push(buf); buf = ''; } };
      while (at < s.length) {
        const ch = s[at];
        if (ch === '⟦') {                                  // a hidden word: kept as it is, bar and all
          const end = s.indexOf('⟧', at);
          const stop = end < 0 ? s.length : end + 1;
          buf += s.slice(at, stop);
          at = stop;
          continue;
        }
        if (ch === '{') {
          const close = s.indexOf('}', at);
          const blank = close > at ? s.slice(at + 1, close) : '';
          if (/^[A-Za-z][A-Za-z0-9_]*$/.test(blank)) { buf += s.slice(at, close + 1); at = close + 1; continue; }   // {name}: a blank
          flush();
          at += 1;
          const choices = [seq(true)];
          while (at < s.length && s[at] === '|') { at += 1; choices.push(seq(true)); }
          if (s[at] === '}') at += 1;
          out.push(choices);
          continue;
        }
        if (inside && (ch === '|' || ch === '}')) break;
        buf += ch;
        at += 1;
      }
      flush();
      return out;
    }
    return seq(false);
  }

  const tidy = text => text.replace(/ {2,}/g, ' ').replace(/ ([,.!?;:])/g, '$1').replace(/^ +| +$/g, '');

  /** How many ways the line can be said (counted, not made; at most a million). */
  function count(text) {
    const ways = pieces => pieces.reduce((n, p) => Math.min(1e6, n * (typeof p === 'string' ? 1 : p.reduce((m, c) => Math.min(1e6, m + ways(c)), 0))), 1);
    return ways(parse(text));
  }

  /** Every way the line can be said (at most `most` of them, in order). */
  function expand(text, most) {
    const limit = most || 5000;
    const all = pieces => {
      let outs = [''];
      for (const p of pieces) {
        const next = [];
        const adds = typeof p === 'string' ? [p] : [].concat(...p.map(all));
        for (const a of outs) { for (const b of adds) { next.push(a + b); if (next.length >= limit) break; } if (next.length >= limit) break; }
        outs = next;
      }
      return outs;
    };
    return [...new Set(all(parse(text)).map(tidy))].slice(0, limit);
  }

  /** One way of saying it, by chance. */
  function pick(text, rng) {
    const r = typeof rng === 'function' ? rng : Math.random;
    const say = pieces => pieces.map(p => (typeof p === 'string' ? p : say(p[Math.floor(r() * p.length) % p.length]))).join('');
    return tidy(say(parse(text)));
  }

  /** A short mark for a line as said (FNV-1a), for the memory of what was heard. */
  function mark(text) {
    let h = 0x811c9dc5;
    const s = String(text);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36);
  }

  /** Fill the blanks: {name} from values.name (a blank with no value is left as it is). */
  function fill(text, values) {
    const v = values || {};
    return String(text).replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g, (all, key) => (v[key] == null ? all : String(v[key])));
  }

  /** A way of saying it that this memory has not heard lately (and it is remembered as heard).
   *  memory: a plain array of marks, newest last (kept to `most`); values: the blanks.
   *  A line with up to 2000 ways is said every way before any way comes round again (then the one heard
   *  longest ago); a line with more ways is picked by chance, trying a few times for one not heard. */
  function fresh(text, memory, rng, values, most) {
    const kept = Array.isArray(memory) ? memory : [];
    const cap = most || 400;
    const r = typeof rng === 'function' ? rng : Math.random;
    const heardAt = said => kept.lastIndexOf(mark(said));
    let best = null;
    if (count(text) <= 2000) {
      const all = expand(text, 2000).map(x => fill(x, values));
      const unheard = all.filter(x => heardAt(x) < 0);
      if (unheard.length) best = unheard[Math.floor(r() * unheard.length) % unheard.length];
      else { let oldest = Infinity; all.forEach(x => { const at = heardAt(x); if (at < oldest) { oldest = at; best = x; } }); }
    } else {
      let oldest = Infinity;
      for (let i = 0; i < 24; i++) {
        const said = fill(pick(text, r), values), at = heardAt(said);
        if (at < 0) { best = said; break; }
        if (at < oldest) { best = said; oldest = at; }
      }
    }
    const m = mark(best);
    const old = kept.indexOf(m);
    if (old >= 0) kept.splice(old, 1);
    kept.push(m);
    while (kept.length > cap) kept.shift();
    return best;
  }

  const Vary = { parse, count, expand, pick, mark, fill, fresh };
  if (typeof window !== 'undefined') window.Vary = Vary;
  if (typeof module !== 'undefined' && module.exports) module.exports = Vary;
})();
