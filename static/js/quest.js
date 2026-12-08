/* Cryptid Quest: the expedition. A field agent of Professor Sasquatch's society (no relation) of the
 * player's own drawing and naming, a map, the professor's friends to win over, challenges that are the
 * house's other games in miniature (questbuild.js, questrescue.js, whodunit.js, questlessons.js), a
 * backpack, hats, the dice, and a case to solve. Each player's agent is kept on the box (quest.py), so
 * an adventure can stop at any moment and go on another day.
 *
 * What happens in a chapter is written in questbook.js; this file plays it. */
'use strict';
window.QuestMinis = window.QuestMinis || {};

const Quest = (function () {
  const Book = () => window.QuestBook;
  const Cry = () => window.Cryptid || null;
  const Friends = () => { try { const F = window.CryptidFriends; return F && Array.isArray(F.LIST) && F.LIST.length ? F : null; } catch (e) { return null; } };
  const KEEP = 'quest_save:';                        // a copy of each agent on this screen too, in case the box cannot be reached
  // A line may hide the answer to the question it asks: ⟦word⟧ is said but shown as 🔊, and ⟦word|it⟧ is
  // said as "word" and shown as "it". So a child who reads the caption still has to listen, or to read the signs.
  const spoken = text => String(text == null ? '' : text).replace(/⟦([^|⟧]*)(?:\|[^⟧]*)?⟧/g, '$1');
  const shown = text => String(text == null ? '' : text).replace(/⟦[^|⟧]*\|([^⟧]*)⟧/g, '$1').replace(/⟦[^⟧]*⟧/g, '🔊');
  const W = 800, H = 600;                            // a scene, as it is drawn
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));
  const esc = text => String(text == null ? '' : text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fill = (line, facts) => String(line || '').replace(/\{(\w+)\}/g, (m, k) => (facts && facts[k] != null ? String(facts[k]) : m));
  const shuffle = (list, rng) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor((rng || Math.random)() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const dayOf = date => { const d = date || new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  /** A deck of each of his lines: never the same one twice running, every one said before any again. */
  function deckOf(says, rng) {
    const decks = {}, last = {};
    return (key, facts) => {
      const all = says[key];
      if (!Array.isArray(all)) return fill(all, facts);
      if (!decks[key] || !decks[key].length) {
        decks[key] = shuffle(all, rng);
        if (all.length > 1 && decks[key][0] === last[key]) decks[key].push(decks[key].shift());
      }
      last[key] = decks[key].shift();
      return fill(last[key], facts);
    };
  }

  // ---- an agent, as kept ----------------------------------------------------------------------
  function newSave() {
    return { v: 2, hero: null, level: 1, xp: 0, items: [], hats: [], friends: [], chapter: 1, part: 'start', here: 'treehouse',
      done: {}, paid: {}, solved: 0, case: null, clues: [], lost: [], riddles: [], hints: [], events: [],
      heard: [], flags: {}, met: [], dealt: [], t: 0 };
  }
  const ID = /^[a-z0-9][a-z0-9_-]{0,31}$/;
  const ids = (list, most) => [...new Set((Array.isArray(list) ? list : []).filter(x => typeof x === 'string' && ID.test(x)))].slice(0, most);
  /** Whatever came back (from the box, or this screen), in the shape the game uses. */
  function fresh(raw) {
    const s = newSave();
    if (!raw || typeof raw !== 'object') return s;
    const hero = raw.hero && typeof raw.hero === 'object' ? raw.hero : null;
    s.hero = hero && typeof hero.name === 'string' && hero.name ? { name: hero.name.slice(0, 40), drawing: hero.drawing || null, hat: ID.test(hero.hat || '') ? hero.hat : '', made: Number(hero.made) || 0 } : null;
    s.xp = Math.max(0, Math.floor(Number(raw.xp) || 0));
    if ((Number(raw.v) || 1) < 2 && Book() && Book().xpFromFirst) s.xp = Book().xpFromFirst(s.xp);     // kept on the first, easier ladder
    s.level = Math.max(1, Book() ? Book().levelAt(s.xp) : 1);
    s.items = ids(raw.items, 80); s.hats = ids(raw.hats, 60); s.friends = ids(raw.friends, 60);
    s.chapter = clamp(1, 99, Math.floor(Number(raw.chapter) || 1));
    s.part = ID.test(raw.part || '') ? raw.part : (s.hero ? 'prologue' : 'start');
    s.here = ID.test(raw.here || '') ? raw.here : 'treehouse';
    s.done = {}; Object.keys(raw.done && typeof raw.done === 'object' ? raw.done : {}).slice(0, 900).forEach(k => { if (ID.test(k) && raw.done[k]) s.done[k] = true; });
    s.paid = {}; Object.keys(raw.paid && typeof raw.paid === 'object' ? raw.paid : {}).forEach(k => { if (ID.test(k) && /^\d{4}-\d\d-\d\d$/.test(String(raw.paid[k]))) s.paid[k] = String(raw.paid[k]); });
    s.solved = Math.max(0, Math.floor(Number(raw.solved) || 0));
    s.case = raw.case && typeof raw.case === 'object' && Array.isArray(raw.case.clues) ? raw.case : null;
    s.clues = ids(raw.clues, 12);
    s.lost = (Array.isArray(raw.lost) ? raw.lost : []).filter(x => x && (x.kind === 'item' || x.kind === 'hat') && ID.test(x.id || '')).slice(0, 12).map(x => ({ kind: x.kind, id: x.id }));
    s.riddles = ids(raw.riddles, 40);
    s.hints = ids(raw.hints, 4);
    s.events = ids(raw.events, 16);
    // what was heard lately (marks of lines, vary.js), the choices made and what came of them, the cast met, the crimes dealt
    s.heard = (Array.isArray(raw.heard) ? raw.heard : []).filter(m => typeof m === 'string' && /^[a-z0-9]{1,8}$/.test(m)).slice(-400);
    s.flags = {}; Object.keys(raw.flags && typeof raw.flags === 'object' ? raw.flags : {}).slice(0, 400).forEach(k => {
      const v = raw.flags[k];
      if (ID.test(k) && (v === true || (typeof v === 'string' && ID.test(v)))) s.flags[k] = v;
    });
    s.met = ids(raw.met, 120);
    s.dealt = ids(raw.dealt, 60);
    s.t = Number(raw.t) || 0;
    if (!s.hero) s.part = 'start';
    return s;
  }

  // ---- a chapter's sites, their stages, and what opens them ---------------------------------------
  // A site has stages, played one after another; a stage opens when its `needs` hold. In the save: a stage
  // done 'c1-forest-s1'; its steps 'c1-forest-read' (stage s1, as the first chapters always kept them) or
  // 'c1-forest-s2-gate'; its meeting 'c1-forest-meet' (s1) or 'c1-forest-s2-meet'; a flag 'c1-goats'.
  const KEYS = {
    stage: (ch, site, st) => `${ch.id}-${site}-${st.id}`,
    step: (ch, site, st, id) => (st.id === 's1' ? `${ch.id}-${site}-${id}` : `${ch.id}-${site}-${st.id}-${id}`),
    meet: (ch, site, st) => (st.id === 's1' ? `${ch.id}-${site}-meet` : `${ch.id}-${site}-${st.id}-meet`),
    flag: (ch, name) => `${ch.id}-${name}`,
  };
  const stagesOf = (ch, site) => (ch && ch.sites && ch.sites[site] ? ch.sites[site].stages : []);
  /** A stage is done (a stage that ends with a meeting is done once its friend has joined: the first saves kept only that). */
  function stageDone(S, ch, site, st) {
    return !!(S.done[KEYS.stage(ch, site, st)] || (st.meet && S.done[KEYS.meet(ch, site, st)]));
  }
  /** What a friend can do (fly, swim, paws...): its own list in the cast, or the book's (the raccoon, RoboDad). */
  function traitsOf(id) {
    const B = Book();
    if (B && B.TRAITS && Array.isArray(B.TRAITS[id])) return B.TRAITS[id].slice();
    const F = Friends(), f = F && F.byId ? F.byId(id) : null;
    return f && Array.isArray(f.traits) ? f.traits.slice() : [];
  }
  /** Who is with the agent: every friend won over, and the raccoon and RoboDad where the chapter has them. */
  function partyOf(S, ch) {
    const extra = (ch && Array.isArray(ch.party) ? ch.party : []).filter(id => id === 'raccoon' || id === 'robodad');
    return S.friends.concat(extra.filter(id => !S.friends.includes(id)));
  }
  /** The friends with the agent who can do it (a trait), best first: the chapter's own friends, then old ones. */
  function partyWith(S, ch, trait) {
    const own = new Set(Object.values((ch && ch.stops) || {}).map(x => x.friend).filter(Boolean));
    return partyOf(S, ch).filter(id => traitsOf(id).includes(trait)).sort((a, b) => (own.has(b) ? 1 : 0) - (own.has(a) ? 1 : 0));
  }
  /** Does a condition hold, for this agent in this chapter? '' or nothing: yes. 'forest.s2': that stage is done.
   *  'goats': that flag is set; 'goats=help': set to that. 'friend:bigfoot', 'item:apple', 'met:skunkape',
   *  'trait:fly' (a friend along can), 'clue:nessie' (that witness's clue is in the notebook), 'crime:map'
   *  (the case is that one). '!x': not x. A list: all of them. { any: [...] }, { all: [...] }, { not: x }. */
  function holds(cond, S, ch) {
    if (cond == null || cond === '' || cond === true) return true;
    if (cond === false) return false;
    if (Array.isArray(cond)) return cond.every(c => holds(c, S, ch));
    if (typeof cond === 'object') {
      if (Array.isArray(cond.any)) return cond.any.some(c => holds(c, S, ch));
      if (Array.isArray(cond.all)) return cond.all.every(c => holds(c, S, ch));
      if (cond.not !== undefined) return !holds(cond.not, S, ch);
      return false;
    }
    const c = String(cond).trim();
    if (!c) return true;
    if (c.charAt(0) === '!') return !holds(c.slice(1), S, ch);
    const colon = c.indexOf(':');
    if (colon > 0) {
      const kind = c.slice(0, colon), what = c.slice(colon + 1);
      if (kind === 'friend') return S.friends.includes(what);
      if (kind === 'item') return S.items.includes(what);
      if (kind === 'met') return S.met.includes(what);
      if (kind === 'trait') return partyWith(S, ch, what).length > 0;
      if (kind === 'clue') return !!(S.case && Array.isArray(S.case.clues) && S.case.clues.some(k => k.from === what && S.clues.includes(k.id)));
      if (kind === 'crime') return !!(S.case && S.case.crime === what);
      return false;
    }
    const dot = c.indexOf('.');
    if (dot > 0) {
      const site = c.slice(0, dot), id = c.slice(dot + 1);
      const st = stagesOf(ch, site).find(x => x.id === id);
      return !!st && stageDone(S, ch, site, st);
    }
    const eq = c.indexOf('=');
    if (eq > 0) return S.flags[KEYS.flag(ch, c.slice(0, eq))] === c.slice(eq + 1);
    return !!S.flags[KEYS.flag(ch, c)];
  }
  /** A line as written: a string (in the Vary grammar), a list of strings (any one of them), or a list of
   *  { if, say } (the first whose condition holds; one without `if` is the default). '' for none. */
  function pickText(value, S, ch) {
    if (value == null) return '';
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) {
      if (value.every(v => typeof v === 'string')) return value.length > 1 ? `{${value.join('|')}}` : (value[0] || '');
      for (const v of value) {
        if (typeof v === 'string') return v;
        if (v && typeof v === 'object' && holds(v.if, S, ch)) return pickText(v.say !== undefined ? v.say : v.text, S, ch);
      }
      return '';
    }
    if (typeof value === 'object') return holds(value.if, S, ch) ? pickText(value.say !== undefined ? value.say : value.text, S, ch) : '';
    return '';
  }
  /** A site, as the map shows it: 'open' (its next stage can be played), 'locked', or 'done'; its next stage;
   *  how many of its stages are done, of how many. */
  function siteState(S, ch, site) {
    const stages = stagesOf(ch, site);
    const done = stages.filter(st => stageDone(S, ch, site, st)).length;
    const next = stages.find(st => !stageDone(S, ch, site, st)) || null;
    return { state: !next ? 'done' : (holds(next.needs, S, ch) ? 'open' : 'locked'), stage: next, done, of: stages.length };
  }
  /** Everybody can meet at the clubhouse for the finale: what the chapter says it needs, or every stage that is
   *  not optional, done. */
  function finaleReady(S, ch) {
    if (ch.finaleNeeds !== undefined) return holds(ch.finaleNeeds, S, ch);
    return Object.keys(ch.sites || {}).every(site => stagesOf(ch, site).every(st => st.optional || stageDone(S, ch, site, st)));
  }
  /** Where an agent can go next in a chapter: the first open site (in the map's order), the clubhouse once the
   *  finale is ready, nothing once the case is closed. */
  function nextStop(S, ch) {
    if (!S.hero || S.part === 'done') return null;
    for (const site of ch.order || []) if (siteState(S, ch, site).state === 'open') return site;
    return finaleReady(S, ch) ? ch.home : null;
  }
  // ---- encounters: the ways out, in their order, and which the agent can take ------------------------
  const WAY_ORDER = { trait: 0, friend: 1, item: 2, learn: 3, kind: 4 };
  const wayKind = w => (w.trait ? 'trait' : (w.friend ? 'friend' : (w.item ? 'item' : (w.kind ? 'kind' : (w.mini ? 'learn' : 'kind')))));     // (a kind way may have a challenge of its own, the calm tools)
  /** An encounter's ways, in the order they are offered, each with whether it can be taken and by whom. */
  function waysOf(enc, S, ch) {
    return (enc && Array.isArray(enc.ways) ? enc.ways : []).map((w, i) => {
      const kind = wayKind(w);
      let ok = true, helper = '';
      if (kind === 'trait') { helper = partyWith(S, ch, w.trait)[0] || ''; ok = !!helper; }
      else if (kind === 'friend') { helper = w.friend; ok = S.friends.includes(w.friend); }
      else if (kind === 'item') ok = S.items.includes(w.item);
      if (ok && w.needs !== undefined) ok = holds(w.needs, S, ch);
      return { way: w, i, kind, ok, helper };
    }).sort((a, b) => WAY_ORDER[a.kind] - WAY_ORDER[b.kind] || a.i - b.i);
  }
  /** What is wrong with a chapter, as a writer would want to hear it (nothing: []). */
  function checkChapter(ch) {
    const bad = [];
    const say = (where, what) => bad.push(`${ch.id}: ${where}: ${what}`);
    const sites = Object.keys(ch.sites || {});
    if (!sites.length) say('sites', 'a chapter needs at least one site');
    const flags = new Set(), wanted = [];
    const want = (where, cond) => {
      (Array.isArray(cond) ? cond : [cond]).forEach(c => {
        if (c && typeof c === 'object') { ['any', 'all'].forEach(k => (c[k] || []).forEach(x => want(where, x))); if (c.not !== undefined) want(where, c.not); return; }
        if (typeof c !== 'string' || !c) return;
        const x = c.replace(/^!/, '');
        if (x.includes(':')) return;
        if (x.includes('.')) { const [site, id] = x.split('.'); if (!stagesOf(ch, site).some(st => st.id === id)) say(where, `needs a stage there is not: ${x}`); return; }
        wanted.push([where, x.split('=')[0]]);
      });
    };
    const sets = v => { if (!v) return; if (typeof v === 'string') flags.add(v); else if (Array.isArray(v)) v.forEach(sets); else Object.keys(v).forEach(k => flags.add(k)); };
    sites.forEach(site => {
      if (!ch.stops || !ch.stops[site]) say(site, 'every site needs a place on the map (stops)');
      const ids = new Set();
      stagesOf(ch, site).forEach(st => {
        if (ids.has(st.id)) say(site, `two stages called ${st.id}`);
        ids.add(st.id);
        want(`${site}.${st.id} needs`, st.needs);
        if (st.travel !== undefined && !(st.travel === 'home' || (ch.stops && ch.stops[st.travel] && (st.travel === ch.home || (ch.sites || {})[st.travel]))))
          say(`${site}.${st.id}`, `travels to a place there is not: ${st.travel} ('home', or a site)`);
        const steps = new Set();
        st.steps.forEach(step => {
          const where = `${site}.${st.id}.${step.id}`;
          if (!step.id) say(where, 'every step needs an id');
          if (steps.has(step.id)) say(where, 'two steps with the same id');
          steps.add(step.id);
          sets(step.sets);
          if (step.if !== undefined) want(where, step.if);
          if (step.choice) {
            flags.add(step.id);
            const opts = Array.isArray(step.choice.options) ? step.choice.options : [];
            if (opts.length < 2 || opts.length > 4) say(where, 'a choice has two to four options');
            if (!opts.some(o => o.needs === undefined)) say(where, 'a choice needs one option open to everybody');
            if (new Set(opts.map(o => o.id)).size !== opts.length || opts.some(o => !o.id || !o.label)) say(where, 'every option needs its own id and a label');
            opts.forEach(o => { sets(o.sets); if (o.needs !== undefined) want(where, o.needs); });
          }
          if (step.encounter) {
            flags.add(step.id);
            const e = step.encounter, outs = e.outcomes || {};
            if (!e.who) say(where, 'an encounter needs who');
            const ways = Array.isArray(e.ways) ? e.ways : [];
            if (!ways.some(w => (wayKind(w) === 'learn' || wayKind(w) === 'kind') && w.needs === undefined)) say(where, 'an encounter needs a way open to everybody (a challenge or a kind way)');
            ways.forEach(w => { if (!outs[w.then]) say(where, `a way leads to an outcome there is not: ${w.then}`); if (!w.label) say(where, 'every way needs a label'); });
            Object.keys(outs).forEach(k => sets(outs[k].sets));
          }
        });
      });
    });
    want('finaleNeeds', ch.finaleNeeds);
    wanted.forEach(([where, f]) => { if (!flags.has(f)) say(where, `needs a flag nothing sets: ${f}`); });
    // what it names must be there: its places, things, hat, tune, and whoever it meets (where those are known on this page)
    const B = Book(), F = Friends(), win = typeof window !== 'undefined' ? window : {};
    const Cy = win.Cryptid && Array.isArray(win.Cryptid.PLACES) ? win.Cryptid : null, QB = win.QuestBuild && win.QuestBuild.TUNES ? win.QuestBuild : null;
    const place = (where, id) => { if (id && Cy && !ownPlace(id) && !Cy.PLACES.includes(id)) say(where, `a place there is not: ${id}`); };
    const thing = (where, id) => { if (id && B && B.ITEMS && !B.ITEMS[id]) say(where, `a thing there is not: ${id}`); };
    const someone = (where, id) => { if (id && F && !F.byId(id) && !figureOf(id) && id !== 'raccoon' && id !== 'robodad') say(where, `nobody of that name: ${id}`); };
    const tune = (where, id) => { if (id && QB && !QB.TUNES[id]) say(where, `a tune there is not: ${id}`); };
    Object.keys(ch.stops || {}).forEach(id => { const x = ch.stops[id] || {}; place(`stops.${id}`, x.place); thing(`stops.${id}`, x.token); someone(`stops.${id}`, x.friend); });
    if (ch.end) { if (B && B.HATS && ch.end.hat && !B.HATS[ch.end.hat]) say('end', `a hat there is not: ${ch.end.hat}`); thing('end', ch.end.item); }
    tune('tune', ch.tune);
    Object.keys(ch.happen || {}).forEach(band => (ch.happen[band] || []).forEach(e => { thing(`happen.${e.id}`, e.item); thing(`happen.${e.id}`, e.protect); (e.ways || []).forEach(w => { thing(`happen.${e.id}`, w.item); someone(`happen.${e.id}`, w.friend); }); }));
    sites.forEach(site => stagesOf(ch, site).forEach(st => {
      someone(`${site}.${st.id}`, st.friend); thing(`${site}.${st.id}`, st.token);
      st.steps.forEach(step => {
        const where = `${site}.${st.id}.${step.id}`;
        if (step.scene) place(where, step.scene.place);
        thing(where, step.give);
        thing(where, step.take);
        if (step.who && step.who !== 'professor' && step.who !== 'storyteller') someone(where, step.who);
        if (step.mini === 'tune' && step.data) tune(where, step.data.tune);
        ((step.choice && step.choice.options) || []).forEach(o => { thing(where, o.give); thing(where, o.take); });
        if (step.encounter) {
          someone(where, step.encounter.who);
          (step.encounter.ways || []).forEach(w => { thing(where, w.item); someone(where, w.friend); });
          Object.values(step.encounter.outcomes || {}).forEach(o => thing(where, o && o.give));
        }
      });
    }));
    // every key the save will keep is one it can keep: small letters, digits and dashes, at most 32 characters
    const KEY = /^[a-z0-9][a-z0-9_-]{0,31}$/, keyOk = (where, k) => { if (!KEY.test(k)) say(where, `a name the save cannot keep (small letters, digits, dashes, 32 at most): ${k}`); };
    flags.forEach(f => keyOk('flags', KEYS.flag(ch, f)));
    sites.forEach(site => stagesOf(ch, site).forEach(st => {
      keyOk(`${site}.${st.id}`, KEYS.stage(ch, site, st));
      if (st.meet) keyOk(`${site}.${st.id}`, KEYS.meet(ch, site, st));
      st.steps.forEach(step => {
        keyOk(`${site}.${st.id}.${step.id}`, KEYS.step(ch, site, st, step.id || ''));
        ((step.choice && step.choice.options) || []).forEach(o => keyOk(`${site}.${st.id}.${step.id}`, String(o.id || '')));
        Object.keys((step.encounter && step.encounter.outcomes) || {}).forEach(k => keyOk(`${site}.${st.id}.${step.id}`, k));
        if (step.mini && step.encounter === undefined) return;
        ((step.encounter && step.encounter.ways) || []).forEach(w => { if (w.mini) keyOk(`${site}.${st.id}.${step.id}`, `${KEYS.step(ch, site, st, step.id || '')}-${w.mini}`); });
      });
    }));
    return bad;
  }
  /** A line written with choices in it (a bar outside a hidden word), as opposed to one only to be filled in. */
  const hasChoices = t => String(t == null ? '' : t).replace(/⟦[^⟧]*⟧/g, '').indexOf('|') >= 0;
  /** Names in a sentence: 'the forest', 'the forest and the lake', 'the forest, the lake and the fair'. */
  /** Places in a sentence: 'the Misty Lake and the Night Fair' (or, for a choice, 'the Misty Lake or the Night Fair'). */
  const listOf = (names, or) => {
    const n = names.map(t => String(t).replace(/^The /, 'the '));
    return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + (or ? ' or ' : ' and ') + n[n.length - 1];
  };
  /** A capital letter at the start of every sentence (a place's name may have begun one in small letters). */
  const sentences = t => String(t).replace(/(^|[.!?]\s+)([a-z])/g, (all, before, letter) => before + letter.toUpperCase());
  /** The crime this time, in a chapter of several: one this agent has not been dealt yet, by chance; once all have
   *  been, the one dealt longest ago. Remembered in the save (S.dealt, newest last). known: the crimes there are. */
  function dealCrime(S, ch, known, rng) {
    const list = (ch.crimes && ch.crimes.length ? ch.crimes : [ch.crime || 'muffins']).filter(c => !known || known[c]);
    const pool = list.length ? list : ['muffins'];
    const key = c => `${ch.id}-${c}`, newOnes = pool.filter(c => !S.dealt.includes(key(c)));
    const r = typeof rng === 'function' ? rng : Math.random;
    const crime = newOnes.length ? newOnes[Math.floor(r() * newOnes.length) % newOnes.length]
      : pool.slice().sort((a, b) => S.dealt.indexOf(key(a)) - S.dealt.indexOf(key(b)))[0];
    S.dealt = S.dealt.filter(x => x !== key(crime)).concat([key(crime)]).slice(-60);
    return crime;
  }
  /** Flags a step sets: 'name' (true), ['a', 'b'], or { name: value } (true, or an id). */
  function setFlags(S, ch, sets) {
    if (!sets) return;
    if (typeof sets === 'string') { S.flags[KEYS.flag(ch, sets)] = true; return; }
    if (Array.isArray(sets)) { sets.forEach(name => setFlags(S, ch, name)); return; }
    if (typeof sets === 'object') Object.keys(sets).forEach(name => { const v = sets[name]; if (v === false || v == null) delete S.flags[KEYS.flag(ch, name)]; else S.flags[KEYS.flag(ch, name)] = v === true ? true : String(v); });
  }
  /** Stars for a challenge (once a day each, as Circuit Builder pays its missions): 2 for one done well, 1 for one done with help. */
  function starsFor(S, key, result, day) {
    if (!result || !result.done || S.paid[key] === day) return 0;
    return result.first || (Number(result.score) || 0) >= 67 ? 2 : 1;
  }

  // ---- an agent, drawn: the child's own drawing with a hat on top --------------------------------
  /** The drawing made to fit (as Cryptid Corner fits one), where its head is (for the hat) and where its feet are. */
  function heroArt(drawing) {
    const C = Cry();
    const fitted = C && C.fitDrawing && drawing ? C.fitDrawing(drawing) : { start: [], lines: [], eyes: [], parts: [] };
    const pts = [];
    (fitted.start || []).concat(fitted.lines || []).forEach(l => (l.pts || []).forEach(p => pts.push(p)));
    (fitted.eyes || []).forEach(p => pts.push(p));
    let bottom = 0;
    (fitted.parts || []).forEach(p => {
      if (p.kind !== 'arm' && p.kind !== 'leg') pts.push(p.at);
      if (p.kind === 'leg') bottom = Math.max(bottom, p.to ? p.to[1] : p.at[1] + 17);
    });
    if (!pts.length) return { drawing: fitted, hat: [50, 30], size: 1, bottom: 85 };
    const ys = pts.map(p => p[1]), top = Math.min(...ys);
    bottom = Math.max(bottom, ...ys);
    const near = pts.filter(p => p[1] <= top + 10);
    const xs = near.map(p => p[0]), hx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const wide = Math.max(...xs) - Math.min(...xs);
    return { drawing: fitted, hat: [hx, top + 2], size: clamp(0.65, 1.25, (wide + 8) / 30), bottom };
  }
  const STILL = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, flip: false };
  /** Draw an agent (heroArt) with its feet at x, y, `size` being its whole box (a drawing is 100 units of it). */
  function paintHero(c, art, hat, x, feetY, size, t, kind) {
    if (!art || !window.Doodle) return;
    const k = size / 100, at = [x - size / 2, feetY - art.bottom * k, size];
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 4;
    Doodle.paint(c, art.drawing, { at, kind, t, free: true });
    c.restore();
    if (!hat || !Book()) return;
    const m = kind ? ((Doodle.MOVES && (Doodle.MOVES[kind] || Doodle.MOVES.float)) || (() => STILL))(t) : STILL;
    c.save();
    c.translate(at[0], at[1]);
    c.translate((50 + (m.dx || 0)) * k, (56 + (m.dy || 0)) * k);
    c.rotate(m.rot || 0);
    c.scale((m.sx || 1) * (m.flip ? -1 : 1), m.sy || 1);
    c.translate(-50 * k, -56 * k);
    c.translate(art.hat[0] * k, art.hat[1] * k);
    c.scale(k * art.size, k * art.size);
    Book().drawHat(c, hat, t);
    c.restore();
  }
  /** RoboDad: the board games' own player, as the clue board draws him; a plain robot until it can. */
  function drawRobo(c, x, y, h, t) {
    if (window.Whodunit && typeof window.Whodunit.drawRobo === 'function') { try { return window.Whodunit.drawRobo(c, x, y, h, t); } catch (e) { /* drawn plainly */ } }
    const k = h / 100, bob = Math.sin((t || 0) * 3) * 2;
    c.save(); c.translate(x, y + bob * k); c.scale(k, k);
    c.fillStyle = '#9aa5b1'; c.fillRect(-22, -62, 44, 40); c.fillRect(-16, -96, 32, 30);
    c.fillStyle = '#3b82f6'; c.beginPath(); c.arc(-7, -82, 5, 0, 7); c.arc(7, -82, 5, 0, 7); c.fill();
    c.fillStyle = '#6b7280'; c.fillRect(-18, -22, 10, 22); c.fillRect(8, -22, 10, 22);
    c.strokeStyle = '#6b7280'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -96); c.lineTo(0, -106); c.stroke();
    c.fillStyle = '#ef4444'; c.beginPath(); c.arc(0, -108, 4, 0, 7); c.fill();
    c.restore();
    return { x: x - 22 * k, y: y - h, w: 44 * k, h };
  }

  // ---- a scene: a place, the agent, and whoever else is there, alive --------------------------
  const WATER = { lake: 0.68, beach: 0.62, bathtub: 0.64, ship: 0.6 };
  /** A chapter's own place for its scenes (QuestBook.addPlace), or null for one of Cryptid Corner's. */
  const ownPlace = id => { const B = Book(); return B && B.PLACES && Object.prototype.hasOwnProperty.call(B.PLACES, id) ? B.PLACES[id] : null; };
  // Wherever a scene is painted (the expedition's, and every challenge's), a chapter's own place paints itself; Cryptid
  // Corner's painter is asked only for the places it has. Installed once, when this file is read.
  (function placesEverywhere() {
    const C = typeof window !== 'undefined' ? window.Cryptid : null;
    if (!C || !C.scene || C.scene.chapters) return;
    const back = C.scene.back, front = C.scene.front;
    const size = () => [C.scene.W || W, C.scene.H || H];
    C.scene.back = function (c, place, when, seed) {
      const own = ownPlace(place);
      if (!own) return back.apply(this, arguments);
      try { own.back(c, ...size(), when); } catch (e) { /* a plain background */ }
      return undefined;
    };
    C.scene.front = function (c, place, when, t) {
      const own = ownPlace(place);
      if (!own) return front.apply(this, arguments);
      if (typeof own.front === 'function') { try { own.front(c, ...size(), Number(t) || 0, when); } catch (e) { /* nothing in front */ } }
      return undefined;
    };
    /** What moves in a chapter's own place, every frame, behind whoever is there (nothing for Cryptid Corner's). */
    C.scene.live = function (c, place, when, t) {
      const own = ownPlace(place);
      if (own && typeof own.live === 'function') { try { own.live(c, ...size(), Number(t) || 0, when); } catch (e) { /* still */ } }
    };
    C.scene.chapters = true;
  })();
  /** A figure who is not of the cast (QuestBook.addFigure), or null. */
  const figureOf = id => { const B = Book(); return B && B.FIGURES && Object.prototype.hasOwnProperty.call(B.FIGURES, id) ? B.FIGURES[id] : null; };
  const figureArt = {};                                // a figure's SVG, made into a picture once
  /** Draw a figure with the middle of its feet at x, feetY, h tall: true when it is one (drawn now or as soon as its picture is ready). */
  /** An SVG as a picture can load it: with its namespace (and xlink's, when it uses it), which a page's own inline
   *  SVG can leave out but a picture cannot (Dewdrop's had none, and never showed). */
  function fullSvg(svg) {
    const s = String(svg == null ? '' : svg), open = s.match(/<svg\b[^>]*>/);
    if (!open) return s;
    let tag = open[0];
    if (!/\sxmlns\s*=/.test(tag)) tag = tag.replace(/^<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"');
    if (/\bxlink:/.test(s) && !/\sxmlns:xlink\s*=/.test(tag)) tag = tag.replace(/^<svg\b/, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
    return s.replace(open[0], tag);
  }
  function drawFigure(c, id, x, feetY, h, t, look) {
    const f = figureOf(id);
    if (!f) return false;
    if (typeof f.draw === 'function') { c.save(); try { f.draw(c, x, feetY, h, t, look); } catch (e) { /* not drawn */ } finally { c.restore(); } return true; }
    let art = figureArt[id];
    if (!art) {
      let svg = '';
      try { svg = typeof f.svg === 'function' ? f.svg(256) : f.svg; } catch (e) { svg = ''; }
      if (typeof svg !== 'string' || !svg || typeof Image === 'undefined') return true;
      art = figureArt[id] = new Image();
      art.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(fullSvg(svg));
    }
    if (!art.complete || !art.naturalWidth) return true;                     // (still on its way: the next frame)
    const w = h * (art.naturalWidth / Math.max(1, art.naturalHeight));
    c.save();
    try { if (look === 'silhouette') c.filter = 'brightness(0.12)'; c.drawImage(art, x - w / 2, feetY - h, w, h); } finally { c.restore(); }
    return true;
  }
  /** opts: { place, when, art, hat, heroMove, friend, look ('silhouette'|'portrait'), peek (0 hidden at the edge .. 1 in full view),
   *  party: [friend ids] (everybody at once), robo (RoboDad too), dance } -> { set(opts), stop() } */
  function sceneView(canvas, opts) {
    const C = Cry(), F = Friends();
    const back = document.createElement('canvas'); back.width = W; back.height = H;
    const own = ownPlace(opts.place);
    try { if (C && C.scene) C.scene.back(back.getContext('2d'), opts.place, opts.when); } catch (e) { /* a plain background */ }
    const c = canvas.getContext('2d');
    const state = Object.assign({ heroMove: 'float', look: 'silhouette', peek: 1 }, opts);
    let frame = 0, stopped = false, lastDraw = 0, peekNow = state.peek;
    const began = performance.now();
    const feetOf = (id, x) => {
      const one = F ? F.byId(id) : null, fig = one ? null : figureOf(id), how = (one && one.moves) || (fig && fig.moves) || 'walk';
      const water = own && own.water != null ? own.water : WATER[state.place];
      if (how === 'swim' && water) return H * water;
      if (how === 'fly') return H * 0.62;
      if (how === 'hover') return H * 0.84;
      return H * 0.9;
    };
    const tallOf = id => { const one = F ? F.byId(id) : null, fig = one ? null : figureOf(id); return clamp(0.5, 1.5, Number((one || fig || {}).size) || 1); };
    const moves = id => { const one = F ? F.byId(id) : null, fig = one ? null : figureOf(id); return (one || fig || {}).moves || 'walk'; };
    /** One of the cast, or a figure of the chapter's own, with the middle of its feet at x, y. */
    const drawOne = (id, x, y, h, t, look) => { if (F && F.byId(id)) F.draw(c, id, x, y, h, t, look); else drawFigure(c, id, x, y, h, t, look); };
    function frameAt(now) {
      if (stopped || !canvas.isConnected) { stopped = true; return; }
      frame = requestAnimationFrame(frameAt);
      if (now - lastDraw < 30) return;               // about 30 a second is plenty
      lastDraw = now;
      const t = (now - began) / 1000;
      peekNow += (state.peek - peekNow) * 0.08;
      c.clearRect(0, 0, W, H);
      c.drawImage(back, 0, 0);
      if (C && C.scene && C.scene.live) C.scene.live(c, state.place, state.when, t);      // (a chapter's own place: what moves in it)
      if (Array.isArray(state.party)) {
        const n = state.party.length;
        state.party.forEach((id, i) => {
          const x = W * (0.5 + 0.44 * (i + 0.5) / Math.max(1, n)), bob = state.dance ? Math.abs(Math.sin(t * 4 + i)) * 14 : 0;
          if (id === 'robodad') drawRobo(c, x, H * 0.92 - bob, H * 0.3, t);
          else if (id === 'raccoon') { const Wd = typeof window !== 'undefined' ? window.Whodunit : null; if (Wd && Wd.drawRaccoon) Wd.drawRaccoon(c, x, H * 0.92 - bob, H * 0.22, t); }
          else drawOne(id, x, Math.min(H * 0.92, feetOf(id) + H * 0.02) - bob - (moves(id) === 'fly' ? Math.sin(t * 2 + i) * 8 : 0), H * 0.34 * tallOf(id), t, 'portrait');
        });
      }
      if (state.friend && ((F && F.byId(state.friend)) || figureOf(state.friend))) {
        const x = W * (0.95 - 0.27 * peekNow), fly = moves(state.friend) === 'fly';
        const y = feetOf(state.friend) - (fly ? 10 * Math.sin(t * 1.6) : 0) - (state.dance ? Math.abs(Math.sin(t * 4)) * 16 : 0);
        drawOne(state.friend, x, y, H * 0.5 * tallOf(state.friend), t, state.look);
      }
      if (state.robo) drawRobo(c, W * 0.74, H * 0.92, H * 0.46, t);
      if (state.art) paintHero(c, state.art, state.hat, W * 0.26, H * 0.93, H * 0.56, t, state.dance ? 'bounce' : state.heroMove);
      try { if (C && C.scene) C.scene.front(c, state.place, state.when, t); } catch (e) { /* nothing in front */ }
    }
    frame = requestAnimationFrame(frameAt);
    return { set(o) { Object.assign(state, o); }, stop() { stopped = true; cancelAnimationFrame(frame); } };
  }

  // ---- the map: the Society's own, drawn on old paper ------------------------------------------
  const ROUTES = {                                   // the paths between the stops, as curves (the agent walks along them)
    'treehouse>forest': 'M300 548 C 230 540 150 470 128 366',
    'forest>lake': 'M128 366 C 120 280 200 190 300 160',
    'lake>fair': 'M300 160 C 400 190 470 270 472 366',
    'fair>treehouse': 'M472 366 C 460 460 380 540 300 548',
  };
  function routeOf(from, to, routes) {
    const R = routes || ROUTES;
    if (R[`${from}>${to}`]) return { d: R[`${from}>${to}`], back: false };
    if (R[`${to}>${from}`]) return { d: R[`${to}>${from}`], back: true };
    return null;
  }
  /** A chapter's map: its own (ch.mapArt), or Chapter 1's forest, lake and fair, or Chapter 2's desert, Glowing Mountain and launch pad. */
  function mapArt(kind, routes) { return kind === 'c2' ? mapArtStars(routes || ROUTES) : mapArtWoods(routes || ROUTES); }
  /** The pieces of the Society's maps, for a chapter that draws its own (ch.mapArt(routes, kit) -> SVG, 600 x 640):
   *  paper(title, ink) the old paper and its title; band(fill, y) a band of sky across the top; paths(routes) the dotted
   *  paths; compass(x, y); tree(x, y, size); hill(x, y, w, h, snow); lake(cx, cy, rx, ry); stars(list of [x, y, r]);
   *  moon(x, y, r); clubhouse(x, y); glow(x, y, r, color); title(text, ink); esc(text). */
  const MAP_KIT = {
    W: 600, H: 640,
    esc: text => String(text == null ? '' : text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])),
    title: (text, ink) => `<text x="300" y="50" text-anchor="middle" font-family="Georgia, serif" font-size="30" font-weight="800" fill="${ink || '#6b4f2a'}">${MAP_KIT.esc(text)}</text>`,
    paper: (title, ink) => `<defs><radialGradient id="qx-paper" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#f6e7c4"/><stop offset="0.75" stop-color="#ead39f"/><stop offset="1" stop-color="#d6b779"/></radialGradient></defs>
      <rect x="6" y="6" width="588" height="628" rx="22" fill="url(#qx-paper)" stroke="#8b6b3e" stroke-width="5"/>
      <rect x="18" y="18" width="564" height="604" rx="14" fill="none" stroke="#a8875a" stroke-width="1.5" stroke-dasharray="6 5"/>${title ? MAP_KIT.title(title, ink) : ''}`,
    band: (fill, y) => `<path d="M18 32 Q18 18 32 18 H568 Q582 18 582 32 V${y || 246} Q450 ${(y || 246) - 20} 300 ${(y || 246) - 8} Q150 ${(y || 246) + 4} 18 ${(y || 246) - 14} Z" fill="${fill || '#1d2b5e'}"/>`,
    paths: routes => Object.values(routes || {}).map(d => `<path d="${d}" stroke="#7a5230" stroke-width="5" fill="none" stroke-dasharray="2 12" stroke-linecap="round"/>`).join(''),
    compass: (x, y) => `<g transform="translate(${x || 64} ${y || 576})" opacity="0.75"><circle r="26" fill="none" stroke="#8b6b3e" stroke-width="2"/><path d="M0 -24 L 6 0 L 0 24 L -6 0 Z" fill="#8b6b3e"/><text y="-30" text-anchor="middle" font-size="16" font-weight="800" fill="#8b6b3e">N</text></g>`,
    tree: (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k || 1})"><rect x="-3" y="0" width="6" height="12" fill="#7a5230"/><path d="M0 -30 L 16 2 L -16 2 Z" fill="#3f7d4a"/><path d="M0 -42 L 12 -14 L -12 -14 Z" fill="#4f9a5a"/></g>`,
    hill: (x, y, w, h, snow) => `<path d="M${x - w} ${y} L ${x} ${y - h} L ${x + w} ${y} Z" fill="#b59a6a" stroke="#8b6b3e" stroke-width="2"/>${snow ? `<path d="M${x - w * 0.28} ${y - h * 0.72} L ${x} ${y - h} L ${x + w * 0.28} ${y - h * 0.72} Z" fill="#fff"/>` : ''}`,
    lake: (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#7cc0e8" stroke="#3f88b8" stroke-width="3"/>`,
    stars: list => (list || []).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r || 2}" fill="#fff3bf"/>`).join(''),
    moon: (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r || 36}" fill="#f1f3f5" stroke="#ced4da" stroke-width="2"/>`,
    clubhouse: (x, y) => `<g transform="translate(${x || 300} ${y || 520})"><rect x="-7" y="10" width="14" height="44" fill="#7a5230"/><circle cx="0" cy="0" r="40" fill="#4f9a5a"/><rect x="-22" y="-14" width="44" height="28" fill="#c08552" stroke="#7a5230" stroke-width="3"/><path d="M-28 -14 L 0 -36 L 28 -14 Z" fill="#a0522d"/></g>`,
    glow: (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r || 40}" fill="${color || '#b8f2ff'}" opacity="0.35"/>`,
  };
  /** Chapter 2's: the desert, the Glowing Mountain under the night sky, the Moon, the launch pad, the clubhouse. */
  function mapArtStars(routes) {
    const cactus = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-5" y="-36" width="10" height="40" rx="5" fill="#4f9a5a" stroke="#2f6b3a" stroke-width="1.5"/>`
      + '<path d="M-5 -16 h-9 v-13" stroke="#4f9a5a" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M5 -22 h9 v-11" stroke="#4f9a5a" stroke-width="7" fill="none" stroke-linecap="round"/></g>';
    const cacti = [[46, 318, 1], [226, 326, 0.8], [56, 474, 1.1], [214, 472, 0.9], [34, 404, 0.75], [244, 410, 0.7]].map(t => cactus(...t)).join('');
    const stars = [[44, 44, 2.4], [96, 72, 1.6], [146, 38, 2], [212, 62, 1.4], [250, 104, 2.2], [372, 40, 1.6], [404, 92, 2], [452, 34, 1.4],
      [574, 150, 2], [34, 148, 1.8], [118, 122, 2.4], [178, 176, 1.4], [430, 168, 1.6], [560, 210, 1.4], [70, 210, 1.6], [500, 186, 2.2]]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff3bf"/>`).join('');
    return `
      <defs>
        <radialGradient id="qx-paper" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#f6e7c4"/><stop offset="0.75" stop-color="#ead39f"/><stop offset="1" stop-color="#d6b779"/></radialGradient>
        <radialGradient id="qx-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#b8ffcf" stop-opacity="0.95"/><stop offset="1" stop-color="#b8ffcf" stop-opacity="0"/></radialGradient>
        <radialGradient id="qx-moonglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff9db" stop-opacity="0.85"/><stop offset="1" stop-color="#fff9db" stop-opacity="0"/></radialGradient>
      </defs>
      <rect x="6" y="6" width="588" height="628" rx="22" fill="url(#qx-paper)" stroke="#8b6b3e" stroke-width="5"/>
      <path d="M18 32 Q18 18 32 18 H568 Q582 18 582 32 V246 Q450 226 300 238 Q150 250 18 232 Z" fill="#1d2b5e"/>
      ${stars}
      <circle cx="520" cy="84" r="64" fill="url(#qx-moonglow)"/>
      <circle cx="520" cy="84" r="36" fill="#f1f3f5" stroke="#ced4da" stroke-width="2"/>
      <circle cx="508" cy="74" r="8" fill="#dee2e6"/><circle cx="530" cy="98" r="6" fill="#dee2e6"/><circle cx="534" cy="70" r="4" fill="#dee2e6"/>
      <rect x="18" y="18" width="564" height="604" rx="14" fill="none" stroke="#a8875a" stroke-width="1.5" stroke-dasharray="6 5"/>
      <path d="M150 268 L 262 120 L 300 92 L 338 120 L 450 268 Z" fill="#6c5a8e" stroke="#463a63" stroke-width="3"/>
      <path d="M262 120 L 300 92 L 338 120 L 318 132 L 300 118 L 282 134 Z" fill="#c3fae8"/>
      <g class="qx-map-glow"><circle cx="300" cy="90" r="40" fill="url(#qx-glow)"/></g>
      <path d="M18 300 Q 70 282 120 296 T 230 292 Q 300 296 306 352 Q 312 420 262 470 Q 228 512 150 520 Q 80 524 18 508 Z" fill="#f2c27b" opacity="0.7"/>
      <path d="M40 330 q 30 -10 60 0 M150 312 q 30 -10 60 0 M60 520 q 30 -10 60 0" stroke="#c98b3a" stroke-width="3" fill="none" stroke-linecap="round"/>
      ${cacti}
      <g transform="translate(196 448) rotate(-18)"><ellipse rx="34" ry="11" fill="#adb5bd" stroke="#495057" stroke-width="2.5"/><path d="M-15 -6 Q0 -28 15 -6 Z" fill="#a5d8ff" stroke="#495057" stroke-width="2"/>
        <circle cx="-20" cy="2" r="3" fill="#ffe066"/><circle cx="0" cy="5" r="3" fill="#ffe066"/><circle cx="20" cy="2" r="3" fill="#ffe066"/></g>
      <path d="M214 410 q 6 -12 0 -24 q -6 -12 2 -22" stroke="#868e96" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.7"/>
      <g transform="translate(300 520)"><rect x="-7" y="10" width="14" height="44" fill="#7a5230"/><circle cx="0" cy="0" r="40" fill="#4f9a5a"/><rect x="-22" y="-14" width="44" height="28" fill="#c08552" stroke="#7a5230" stroke-width="3"/><path d="M-28 -14 L 0 -34 L 28 -14 Z" fill="#b23a48"/></g>
      <g transform="translate(540 524)"><rect x="-22" y="0" width="44" height="8" rx="3" fill="#868e96"/><path d="M-9 0 L -9 -46 Q 0 -66 9 -46 L 9 0 Z" fill="#f8f9fa" stroke="#495057" stroke-width="2.5"/>
        <path d="M-9 -12 L -18 0 L -9 0 Z M9 -12 L 18 0 L 9 0 Z" fill="#e8505b" stroke="#8b3a3a" stroke-width="1.5"/><circle cx="0" cy="-34" r="4" fill="#74c0fc" stroke="#495057" stroke-width="1.5"/></g>
      <path d="M548 468 C 586 380 590 230 548 132" stroke="#fff3bf" stroke-width="3" fill="none" stroke-dasharray="2 10" stroke-linecap="round"/>
      ${Object.values(routes).map(d => `<path d="${d}" stroke="#7a5230" stroke-width="5" fill="none" stroke-dasharray="2 12" stroke-linecap="round"/>`).join('')}
      <g transform="translate(64 576)" opacity="0.75"><circle r="26" fill="none" stroke="#8b6b3e" stroke-width="2"/><path d="M0 -24 L 6 0 L 0 24 L -6 0 Z" fill="#8b6b3e"/><text y="-30" text-anchor="middle" font-size="16" font-weight="800" fill="#6b4f2a">N</text></g>
      <text x="300" y="52" text-anchor="middle" font-family="Georgia, serif" font-size="30" font-weight="800" fill="#ffe8a3">The Society's Star Map</text>`;
  }
  function mapArtWoods(routes) {
    const tree = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="0" width="6" height="12" fill="#7a5230"/><path d="M0 -30 L 16 2 L -16 2 Z" fill="#3f7d4a"/><path d="M0 -42 L 12 -14 L -12 -14 Z" fill="#4f9a5a"/></g>`;
    const trees = [[60, 300, 1.1], [92, 330, 0.9], [170, 318, 1.0], [70, 420, 1.2], [190, 410, 0.85], [50, 360, 0.8], [200, 360, 0.7], [104, 440, 0.9]].map(t => tree(...t)).join('');
    const hill = (x, y, w, h, snow) => `<path d="M${x - w} ${y} L ${x} ${y - h} L ${x + w} ${y} Z" fill="#b59a6a" stroke="#8b6b3e" stroke-width="2"/>${snow ? `<path d="M${x - w * 0.28} ${y - h * 0.72} L ${x} ${y - h} L ${x + w * 0.28} ${y - h * 0.72} L ${x + w * 0.1} ${y - h * 0.66} L ${x - w * 0.08} ${y - h * 0.74} Z" fill="#fffdf6"/>` : ''}`;
    return `
      <defs>
        <radialGradient id="qx-paper" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#f6e7c4"/><stop offset="0.75" stop-color="#ead39f"/><stop offset="1" stop-color="#d6b779"/></radialGradient>
        <radialGradient id="qx-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#b8f2ff" stop-opacity="0.9"/><stop offset="1" stop-color="#b8f2ff" stop-opacity="0"/></radialGradient>
      </defs>
      <rect x="6" y="6" width="588" height="628" rx="22" fill="url(#qx-paper)" stroke="#8b6b3e" stroke-width="5"/>
      <rect x="18" y="18" width="564" height="604" rx="14" fill="none" stroke="#a8875a" stroke-width="1.5" stroke-dasharray="6 5"/>
      <g class="qx-map-glow"><circle cx="520" cy="66" r="44" fill="url(#qx-glow)"/></g>
      ${hill(84, 128, 62, 74, true)}${hill(152, 128, 44, 50, false)}${hill(520, 128, 64, 82, true)}${hill(452, 128, 40, 46, false)}
      <path d="M300 160 m -118 0 c 0 -58 58 -84 118 -84 c 70 0 120 30 120 82 c 0 50 -56 72 -118 70 c -64 -2 -120 -16 -120 -68 Z" fill="#7cc0e8" stroke="#3f88b8" stroke-width="3"/>
      <path d="M240 150 q 14 -6 28 0 M300 190 q 14 -6 28 0 M330 128 q 14 -6 28 0" stroke="#e6f6ff" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M190 206 C 160 250 150 300 112 330 C 86 352 70 380 38 400" stroke="#7cc0e8" stroke-width="9" fill="none" stroke-linecap="round"/>
      ${trees}
      <g transform="translate(470 312)"><circle r="40" fill="none" stroke="#8b5e34" stroke-width="4"/>${[0, 1, 2, 3, 4, 5].map(i => `<line x1="0" y1="0" x2="${(40 * Math.cos(i * Math.PI / 3)).toFixed(1)}" y2="${(40 * Math.sin(i * Math.PI / 3)).toFixed(1)}" stroke="#8b5e34" stroke-width="2"/>`).join('')}<path d="M-12 48 L 0 0 L 12 48" stroke="#8b5e34" stroke-width="4" fill="none"/></g>
      <path d="M520 420 l 22 -34 l 22 34 z" fill="#e8505b" stroke="#8b3a3a" stroke-width="2"/><path d="M414 424 l 18 -28 l 18 28 z" fill="#f7c948" stroke="#a27b1a" stroke-width="2"/>
      <g transform="translate(300 520)"><rect x="-7" y="10" width="14" height="44" fill="#7a5230"/><circle cx="0" cy="0" r="40" fill="#4f9a5a"/><rect x="-22" y="-14" width="44" height="28" fill="#c08552" stroke="#7a5230" stroke-width="3"/><path d="M-28 -14 L 0 -34 L 28 -14 Z" fill="#b23a48"/></g>
      ${Object.values(routes || ROUTES).map(d => `<path d="${d}" stroke="#7a5230" stroke-width="5" fill="none" stroke-dasharray="2 12" stroke-linecap="round"/>`).join('')}
      <g transform="translate(64 576)" opacity="0.75"><circle r="26" fill="none" stroke="#8b6b3e" stroke-width="2"/><path d="M0 -24 L 6 0 L 0 24 L -6 0 Z" fill="#8b6b3e"/><text y="-30" text-anchor="middle" font-size="16" font-weight="800" fill="#6b4f2a">N</text></g>
      <text x="300" y="50" text-anchor="middle" font-family="Georgia, serif" font-size="30" font-weight="800" fill="#6b4f2a">The Society's Map</text>`;
  }

  // ---- the dice: a big twenty-sided one, rolled with a tap --------------------------------------
  const dieFace = n => `<svg class="qx-die-svg" viewBox="0 0 120 120" aria-hidden="true">
      <polygon points="60,4 110,32 110,88 60,116 10,88 10,32" fill="#7048e8" stroke="#3b1fa3" stroke-width="4"/>
      <polygon points="60,22 96,84 24,84" fill="#845ef7" stroke="#3b1fa3" stroke-width="3"/>
      <path d="M60 4 L60 22 M110 32 L96 84 M10 32 L24 84 M60 116 L24 84 M60 116 L96 84 M110 88 L96 84 M10 88 L24 84 M110 32 L60 22 M10 32 L60 22" stroke="#3b1fa3" stroke-width="2.5"/>
      <text class="qx-die-n" x="60" y="72" text-anchor="middle" font-size="${n >= 10 ? 30 : 34}" font-weight="900" fill="#fff">${n}</text></svg>`;

  // ---- the cast's voices, from the screen's own: a woman's for a she, a man's for a he ----------
  // A voice's name sometimes says which it is ("... Female", or the code of one of Android's own voices).
  const SHE = /female|woman|girl|-x-(sfg|tpf|tpc|iob|iog|gba|gbc|gbg|afa|aua|auc|ena|enc|ahp|cxx)-/i;
  const HE = /(^|[^e])male\b|\bman\b|-x-(iol|iom|tpd|gbb|gbd|rjs|aub|aud|end|ene)-/i;
  /** From a screen's voices ({ name, lang }), who speaks in which:
   *  - prof: the professor's, when his recorded voice is not ready (and in his British mode): the British
   *    voice, as the house chose for him, unless it is hers;
   *  - she: the storyteller's and Nessie's: the grown-ups' choice, else one whose name says she is a woman,
   *    else any not known to be a man's, never the professor's British one unless chosen;
   *  - he: Bigfoot's and Mothman's: only one known to be a man's ('' = this screen's usual voice, lower);
   *  whether hers and his are known to be a woman's and a man's, and every English voice, women's first. */
  function castVoices(list, chosen) {
    const english = (Array.isArray(list) ? list : []).filter(v => v && typeof v.name === 'string' && /^en/i.test(String(v.lang || '')));
    const women = english.filter(v => SHE.test(v.name));
    const men = english.filter(v => HE.test(v.name) && !SHE.test(v.name));
    const others = english.filter(v => !women.includes(v) && !men.includes(v));
    const tag = v => String(v.lang || '').toLowerCase().replace('_', '-');
    const byLang = (pool, lang) => pool.find(v => tag(v).startsWith(lang)) || pool[0] || null;
    const british = english.find(v => tag(v).startsWith('en-gb') && !SHE.test(v.name)) || english.find(v => tag(v).startsWith('en-gb')) || null;
    const notHis = v => !british || v.name !== british.name;
    const picked = chosen ? english.find(v => v.name === chosen) || null : null;
    const she = picked || byLang(women.filter(notHis), 'en-us') || byLang(others.filter(notHis), 'en-us') || byLang(women, 'en-us') || byLang(others, 'en-us');
    const he = byLang(men, 'en-us');
    const prof = british && (!she || british.name !== she.name) ? british : (men[0] || english.find(v => !she || v.name !== she.name) || null);
    return { she: she ? she.name : '', he: he ? he.name : '', prof: prof ? prof.name : '', knownShe: !!picked || women.length > 0, knownHe: men.length > 0,
      order: women.concat(others, men).map(v => v.name) };
  }

  // ---- understanding what a child said they do (the box looks: keywords first, then its model) ----
  const Hearing = (function () { try { return (typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)) || null; } catch (e) { return null; } })();

  // =========================================================================================
  // The game
  // =========================================================================================
  if (typeof QuizDex !== 'undefined' && QuizDex && QuizDex.register) QuizDex.register({
    id: 'quest', title: 'Cryptid Quest', icon: '🧭', subject: 'letters', min: 4, max: 14, steps: [4, 6, 8, 10], tasks: true,
    blurb: "Become a field agent of Professor Sasquatch's society. Draw your hero, explore the map, make friends and solve the case.",
    start(ctx) {
      const B = Book();
      let ch = B.CHAPTERS[1];                              // the chapter the agent is in (from the save, once it is here)
      const syncCh = () => { ch = B.CHAPTERS[S.chapter] || B.CHAPTERS[1]; };
      const player = ctx.player || '', who = player && player.toLowerCase() !== 'guest' ? player : '';
      // ---- every line said a way this player has not heard lately (vary.js) ----
      // A line is written once with its choices in it. On one page it is said (and shown) one way; on the next,
      // another. Lines the voice is asked to make ahead are settled then, and said in just that way later.
      let pageSaid = new Map();                            // this page: a line as written (and its blanks) -> as said
      const ready = new Map();                             // lines settled ahead of time, waiting their turn
      const keyFor = (t, facts) => (facts ? t + '\u0001' + JSON.stringify(facts) : t);
      const realize = (t, facts) => {
        const V = window.Vary;
        return V && hasChoices(t) ? V.fresh(t, S.heard, Math.random, facts || {}) : fill(t, facts);
      };
      /** A line as it is said now (one of its ways). */
      const vary = (template, facts) => {
        const t = String(template == null ? '' : template);
        if (!t || t.indexOf('{') < 0) return t;
        const k = keyFor(t, facts);
        if (pageSaid.has(k)) return pageSaid.get(k);
        const waiting = ready.get(k);
        const said = waiting && waiting.length ? waiting.shift() : realize(t, facts);
        pageSaid.set(k, said);
        return said;
      };
      /** A line settled now, to be said later in just this way: the voice makes it ahead. */
      const settle = (template, facts) => {
        const t = String(template == null ? '' : template);
        if (!t || t.indexOf('{') < 0) return t;
        const k = keyFor(t, facts), list = ready.get(k) || [];
        if (list.length >= 2) return list[list.length - 1];
        const said = realize(t, facts);
        list.push(said);
        ready.set(k, list);
        return said;
      };
      /** One of the professor's own lines, as said now. */
      /** One of the professor's lines as written for this chapter: its own way of saying it, else the book's. */
      const sayOf = key => (ch.says && ch.says[key] !== undefined ? ch.says[key] : B.SAYS[key]);
      const line = (key, facts) => vary(pickText(sayOf(key), S, ch), facts);      // (a chapter may say any of them its own way)
      /** The same line, to be made ahead: [line, blanks], settled now and said in just that way when line() asks for it. */
      const lineAhead = (key, facts) => [pickText(sayOf(key), S, ch), facts];
      /** What is said when one of the useful things is used (the book's USED), as said now. */
      const used = (key, facts) => vary(pickText(B.USED[key], S, ch), facts);
      let S = newSave(), art = null, gone = false, page = 0, scene = null, timers = [], talkN = 0, deaf = false, sheetTool = null;
      let metBefore = [], saving = null, saveAgain = false, levelUps = [];
      const boost = ctx.level - clamp(4, 14, QuizDex.level ? QuizDex.level('letters') : ctx.level);
      const levelFor = subject => clamp(3, 14, (QuizDex.level ? QuizDex.level(subject) : ctx.level) + boost);
      const live = mine => !gone && mine === page && ctx.alive();
      const later = (fn, ms) => { const id = setTimeout(() => { if (!gone && ctx.alive()) fn(); }, ms); timers.push(id); return id; };
      const clear = () => {
        page += 1;
        pageSaid = new Map();
        timers.forEach(clearTimeout); timers = [];
        if (scene) { scene.stop(); scene = null; }
        if (sheetTool) { try { sheetTool.destroy(); } catch (e) { /* gone already */ } sheetTool = null; }
        if (window.Speak) Speak.stop();
        return page;
      };
      this.stop = () => { gone = true; clear(); flush(); };
      const name = () => (S.hero ? S.hero.name : '');
      /** A friend's name in a sentence ('the Little Green Men'), or starting one ('The Little Green Men'). */
      const friendName = (id, start) => {
        if (id === 'robodad') return 'RoboDad';
        const fig = figureOf(id);
        if (fig) { const n = fig.short || fig.name; return start ? n.charAt(0).toUpperCase() + n.slice(1) : n; }
        const F = Friends(), one = F ? F.byId(id) : null;
        const n = id === 'raccoon' ? 'the raccoon' : (one ? (one.short || one.name.split(',')[0]) : id);
        return start ? n.charAt(0).toUpperCase() + n.slice(1) : n;
      };
      const many = id => (B.PLURAL || []).includes(id) || (() => { const f = castEntry(id); return !!(f && (f.plural === true || f.group === true)); })();      // (a group: the book's, or so the cast says)
      const whose = n => (/s$/.test(n) ? `${n}'` : `${n}'s`);
      const favLine = id => `That is ${whose(friendName(id))} favourite thing!`;
      const joinsLine = id => line(many(id) ? 'joinsMany' : 'joins', { friend: friendName(id, true) });
      // ---- chapters: the one after a closed case, and every one opened so far, to play again ----
      const nextCh = () => (S.part === 'done' ? B.CHAPTERS[ch.n + 1] || null : null);
      const openChapters = () => Object.keys(B.CHAPTERS).map(Number).filter(n => n === 1 || n === S.chapter || S.done[`open-${B.CHAPTERS[n].id}`]).sort((a, b) => a - b);
      const solvedHere = () => !!S.done[`solved-${ch.id}`] || (ch.n === 1 && S.solved > 0);
      const mapFirst = () => ch.mapFirst || sayOf('mapFirst');
      /** The chapter's map: its own art where it draws one (ch.mapArt(routes, kit)), else the Society's. */
      const chapterMap = () => {
        if (typeof ch.mapArt === 'function') {
          try { const own = ch.mapArt(ch.routes || ROUTES, MAP_KIT); if (typeof own === 'string' && own) return own; } catch (e) { if (window.console) console.error('Cryptid Quest: a chapter map', e); }
        }
        return mapArt(ch.map, ch.routes);
      };
      const mapNext = () => ch.mapNext || sayOf('mapNext');
      const voiceOf = extra => {
        let prof = '';
        try { prof = castVoices(window.Speak && Speak.screenVoices ? Speak.screenVoices() : [], (() => { try { return localStorage.getItem('quest_her_voice') || ''; } catch (e) { return ''; } })()).prof; } catch (e) { prof = ''; }
        return Object.assign({ lang: 'en-GB', deep: 0.84, pitch: 0.62, rate: 0.86, own: false, wait: 4, asks: 2 }, prof ? { voiceName: prof } : {}, extra || {});      // (always the house's voice, lowered)
      };
      const readTime = text => 700 + String(text || '').length * 38;
      /** Lines the voice will say soon, as they will be said. */
      /** Lines to be said soon (a line, or [line, blanks]): settled now, so that the voice makes exactly those. */
      const aheadSaid = texts => ctx.ahead((Array.isArray(texts) ? texts : [])
        .map(t => (Array.isArray(t) ? settle(t[0], t[1]) : (typeof t === 'string' ? settle(t) : ''))).filter(Boolean).map(spoken));

      /** He says it, his mouth going while he does (and with the voice off, there is time to read it). */
      const talk = async (text, extra) => {
        text = vary(text);
        const mine = ++talkN;
        const bubble = ctx.stage.querySelector('.qx-talk .qg-cc-bubble span');
        if (bubble && text) { bubble.textContent = shown(text); bubble.parentElement.classList.remove('told', 'quiet'); }
        const prof = ctx.stage.querySelector('.qx-talk .qg-cc-prof');
        if (prof) prof.classList.add('talking');
        const began = Date.now();
        const ok = await Promise.resolve(ctx.say(spoken(text), voiceOf(extra)));
        if (window.Speak && !Speak.on()) await wait(Math.max(0, readTime(text) - (Date.now() - began)));
        if (mine === talkN) { const p = ctx.stage.querySelector('.qx-talk .qg-cc-prof'); if (p) p.classList.remove('talking'); }
        return ok;
      };
      // the cast: the grown-ups may choose her voice by ear (kept on this screen)
      const HER = 'quest_her_voice';
      const herChoice = () => { try { return localStorage.getItem(HER) || ''; } catch (e) { return ''; } };
      const screenVoices = () => { try { return window.Speak && Speak.screenVoices ? Speak.screenVoices() : []; } catch (e) { return []; } };
      /** One of the cast says it, in this screen's own voice: a woman's for a she, a man's for a he. */
      /** A cast member's voice: the book's, or the one its own entry in the cast gives it, or the storyteller's. */
      const voiceFor = id => {
        if (B.VOICES[id]) return B.VOICES[id];
        try {
          const F = Friends(), f = F && F.byId ? F.byId(id) : null, v = f && f.voice;
          if (v && typeof v === 'object' && ['he', 'she', 'squeak', 'robot', ''].includes(v.who || ''))
            return { who: v.who || '', pitch: clamp(0.1, 2, Number(v.pitch) || 1), rate: clamp(0.5, 1.5, Number(v.rate) || 0.95) };
        } catch (e) { /* the storyteller's */ }
        return B.VOICES.storyteller;
      };
      const castSay = (id, text) => {
        text = vary(text);
        const v = voiceFor(id), cast = castVoices(screenVoices(), herChoice());
        const name = v.who === 'she' ? cast.she : (v.who === 'he' ? cast.he : '');
        let pitch = v.pitch;
        if (v.who === 'she' && !cast.knownShe) pitch += 0.08;          // a voice not known to be a woman's: a little higher
        if (v.who === 'he' && !cast.knownHe) pitch *= 0.85;            // and one not known to be a man's, a little lower
        return Promise.resolve(ctx.say(spoken(text), Object.assign({ own: true, lang: 'en-US', pitch, rate: v.rate }, name ? { voiceName: name } : {})));
      };
      /** A friend says it, in their own voice, in a bubble by the friend. */
      const friendTalk = async (id, text) => {
        text = vary(text);
        const bubble = ctx.stage.querySelector('.qx-says');
        if (bubble) { bubble.hidden = false; bubble.querySelector('span').textContent = shown(text); }
        const began = Date.now();
        await castSay(id, text);
        if (window.Speak && !Speak.on()) await wait(Math.max(0, readTime(text) - (Date.now() - began)));
      };
      /** The storyteller tells what happens (in her voice; the professor's bubble shows it, his mouth still). */
      const narrate = async text => {
        text = vary(text);
        ++talkN;
        const bubble = ctx.stage.querySelector('.qx-talk .qg-cc-bubble');
        if (bubble && text) { bubble.classList.add('told'); bubble.classList.remove('quiet'); bubble.querySelector('span').textContent = shown(text); }
        const prof = ctx.stage.querySelector('.qx-talk .qg-cc-prof');
        if (prof) prof.classList.remove('talking');
        const began = Date.now();
        const ok = await castSay('storyteller', text);
        if (window.Speak && !Speak.on()) await wait(Math.max(0, readTime(text) - (Date.now() - began)));
        return ok;
      };
      /** A card's lines read out while its button already listens: a tap moves on at once, cutting the reading short. */
      const readThenTap = (box, mine, list, speak) => {
        let done = false;
        const tap = tapped(box, mine).then(go => { done = true; if (window.Speak) Speak.stop(); return go; });
        (async () => { for (const t of list) { if (done || !live(mine)) break; await (speak || narrate)(t); } })();
        return tap;
      };
      const lines = async (list, mine) => { for (const text of list) { if (!live(mine)) return false; await talk(text); if (!live(mine)) return false; await wait(250); } return live(mine); };
      /** Wait for one of the page's buttons: resolves with its data-go. */
      const tapped = (root, mine) => new Promise(resolve => {
        root.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { if (!live(mine) || b.disabled) return; ctx.pop(); resolve(b.dataset.go); }, { once: false }));
      });

      // ---- keeping the agent: on the box, and a copy on this screen ----
      const localKey = KEEP + (who || '~');
      const readLocal = () => { try { const s = JSON.parse(localStorage.getItem(localKey) || 'null'); return s && typeof s === 'object' ? s : null; } catch (e) { return null; } };
      async function load() {
        let kept = null;
        try { const d = await (await fetch('/api/quest/save?who=' + encodeURIComponent(who))).json(); kept = d && d.save ? d.save : null; } catch (e) { kept = null; }
        const here = readLocal();
        if (here && (!kept || (Number(here.t) || 0) > (Number(kept.t) || 0))) kept = here;
        return fresh(kept);
      }
      function flush() {
        if (!S.hero) return;
        try { localStorage.setItem(localKey, JSON.stringify(S)); } catch (e) { /* the box has it */ }
        if (saving) { saveAgain = true; return; }
        saving = fetch('/api/quest/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ who, save: S }) })
          .then(r => r.json()).catch(() => null)
          .then(told => {
            saving = null;
            if (told && told.ok) savedTick();
            if (saveAgain) { saveAgain = false; flush(); }
          });
      }
      /** A tick by the agent's name: kept on the box. */
      function savedTick() {
        const head = ctx.stage.querySelector('.qx-head .qx-who b');
        if (!head || gone) return;
        let tick = ctx.stage.querySelector('.qx-saved');
        if (!tick) { tick = document.createElement('i'); tick.className = 'qx-saved'; tick.textContent = '✓ Saved'; head.after(tick); }
        tick.classList.remove('on'); void tick.offsetWidth; tick.classList.add('on');
      }
      const keep = () => { S.t = Date.now() / 1000; flush(); };

      /** Every line the professor will say in this chapter, for this agent, from where the agent is: the box
       *  makes them in his recorded voice while the game is played, so that he never has to borrow another. */
      function aheadChapter() {
        if (!S.hero) return;
        const facts = { name: name() }, P = ch.prologue, Fz = ch.finale, said = [];
        const F = Friends();
        const parts = {
          prologue: [fill(text(P.first), facts), text(P.again)].concat((Array.isArray(P.brief) ? P.brief : [P.brief]).map(t => text(t)), [text(P.look), text(P.off)]),
          finale: Object.values(Fz).map(t => fill(text(t), facts)).concat([ch.robodad.prof]),
        };
        ch.order.forEach(site => stagesOf(ch, site).forEach(st => {
          const M = st.meet, friend = st.friend || (ch.stops[site] || {}).friend;
          const own = [st.arrive, st.arriveLater, st.bye].concat(st.steps.flatMap(x => [x.before, x.after, x.say, x.narrate])).map(t => pickText(t, S, ch));
          parts[site] = (parts[site] || []).concat(own, M ? [text(M.peek), text(M.again), text(M.tell), text(M.bye)].concat(friend ? [favLine(friend)] : []) : []);
        }));
        const from = Math.max(0, ['prologue'].concat(ch.order, ['finale']).indexOf(S.part));
        ['prologue'].concat(ch.order, ['finale']).slice(from).concat(['prologue'].concat(ch.order).slice(0, from)).forEach(k => said.push(...(parts[k] || [])));
        ['map', 'roll', 'clue', 'hatOn'].forEach(k => said.push(lineAhead(k)));
        said.push(text(mapFirst()), lineAhead('mapDone'), lineAhead('locked'), ...Object.values(mapNext()).map(t => text(t)), lineAhead('saved'), lineAhead('lostFound'), lineAhead('lostNone'));
        if (B.CHAPTERS[ch.n + 1]) said.push(lineAhead('nextUp', { name: name(), n: ch.n + 1 }));
        [S.level + 1, S.level + 2].forEach(n => {
          const hat = B.LEVEL_HATS[n - 2] && !S.hats.includes(B.LEVEL_HATS[n - 2]) ? B.LEVEL_HATS[n - 2] : '';
          said.push(lineAhead('levelUp', { n }));
          if (hat) said.push(lineAhead('newHat', { hat: B.HATS[hat].name }));
        });
        aheadSaid(said.filter(Boolean));
      }

      // ---- experience, levels and stars ----
      function gain(xp) {
        S.xp += Math.max(0, Math.round(xp));
        const now = B.levelAt(S.xp);
        while (S.level < now) { S.level += 1; levelUps.push(S.level); }
        head();
      }
      function pay(key, result) {
        const day = dayOf(), stars = starsFor(S, key, result, day);
        if (!stars) return 0;
        S.paid[key] = day;
        try { return ctx.earn ? ctx.earn(stars) : 0; } catch (e) { return 0; }
      }
      const give = item => { if (item && !S.items.includes(item)) S.items.push(item); };
      const giveHat = hat => { if (hat && B.HATS[hat] && !S.hats.includes(hat)) { S.hats.push(hat); return true; } return false; };
      /** A level or two came: a cheer, and a hat for each. */
      async function celebrate(mine) {
        while (levelUps.length && live(mine)) {
          const n = levelUps.shift();
          const hat = B.LEVEL_HATS[n - 2] && !S.hats.includes(B.LEVEL_HATS[n - 2]) ? B.LEVEL_HATS[n - 2] : '';
          if (hat) giveHat(hat);
          keep();
          const box = overlay(`<div class="qx-card qx-level">
              <div class="qx-level-n">⭐ Level ${n}</div>
              ${hat ? `<canvas class="qx-hat-big" width="200" height="140"></canvas><div class="qx-level-hat">${esc(B.HATS[hat].name)}</div>` : ''}
              <div class="qx-row">${hat ? '<button type="button" class="quiz-big" data-go="wear">🎩 Wear it</button>' : ''}<button type="button" class="${hat ? 'qg-again' : 'quiz-big'}" data-go="ok">Onward ›</button></div>
            </div>`, 'qx-cheer');
          if (hat) drawHatOn(box.querySelector('canvas'), hat);
          ctx.sound(true);
          talk(line('levelUp', { n }) + (hat ? ' ' + line('newHat', { hat: B.HATS[hat].name }) : ''));
          const go = await tapped(box, mine);
          if (go === 'wear' && S.hero) { S.hero.hat = hat; keep(); }
          box.remove();
          head();
        }
      }

      // ---- too many misses: a cheeky raccoon pinches something; it waits in the Lost and Found ----
      const MISSED = 50;                                   // a challenge finished below this (much help, many misses) has a consequence
      const nameOfThing = x => (x.kind === 'hat' ? (B.HATS[x.id] || {}).name : (B.ITEMS[x.id] || {}).name) || x.id;
      /** What the raccoon can take: a thing found on the way first, then a hat (never the field kit, a friend's keepsake,
       *  the hat being worn, the detective's cap, or the muffin). */
      /** The things this chapter's story takes back later (a step's or an option's `take`): never the raccoon's. */
      const storyThings = () => Object.values(ch.sites || {}).flatMap(site => (site.stages || []).flatMap(st => (st.steps || [])
        .flatMap(x => [x.take].concat(((x.choice && x.choice.options) || []).map(o => o.take))))).filter(Boolean);
      function pinchable() {
        const kept = new Set(B.STARTER_ITEMS.concat(Object.values(ch.stops).map(x => x.token).filter(Boolean), [ch.end.item], storyThings()));
        const things = S.items.filter(i => !kept.has(i));
        const worn = S.hero ? S.hero.hat : '';
        const hats = S.hats.filter(h => h !== worn && h !== ch.end.hat);
        const pickOne = list => list[Math.floor(Math.random() * list.length)];
        if (things.length) return { kind: 'item', id: pickOne(things) };
        const levelHats = hats.filter(h => !B.STARTER_HATS.includes(h));
        if (levelHats.length) return { kind: 'hat', id: pickOne(levelHats) };
        if (hats.length) return { kind: 'hat', id: pickOne(hats) };
        return null;
      }
      const has = item => S.items.includes(item);
      const useUp = item => { S.items = S.items.filter(i => i !== item); keep(); };
      /** A thing is lost (to the Lost and Found), as `how` says ({ icon, took, where, nothing }). Resolves with what was lost, or null. */
      const loseThing = (mine, how) => raccoon(mine, how);
      async function raccoon(mine, how) {
        const H = how || { icon: '🦝', took: B.RACCOON.took, where: B.RACCOON.where, nothing: B.RACCOON.nothing };
        const gone2 = pinchable();
        if (gone2) {
          if (gone2.kind === 'item') S.items = S.items.filter(i => i !== gone2.id); else S.hats = S.hats.filter(h => h !== gone2.id);
          S.lost.push(gone2);
          keep();
        }
        const thing = gone2 ? nameOfThing(gone2).toLowerCase() : '';
        const lines2 = gone2 ? [vary(text(H.took), { thing }), vary(text(H.where))] : [vary(text(H.nothing))];
        const box = overlay(`<div class="qx-card qx-raccoon"><div class="qx-clue-icon" aria-hidden="true">${H.icon}</div>
            ${gone2 ? `<div class="qx-lost-thing">${gone2.kind === 'hat' ? '<canvas width="160" height="110"></canvas>' : `<span aria-hidden="true">${(B.ITEMS[gone2.id] || {}).icon || '❔'}</span>`}<b>${esc(nameOfThing(gone2))}</b></div>` : ''}
            <div class="qx-clue-text">${esc(lines2.join(' '))}</div>
            <div class="qx-row"><button type="button" class="quiz-big" data-go="ok">${gone2 ? 'Oh no! ›' : 'Phew! ›'}</button></div></div>`, 'qx-dim');
        if (gone2 && gone2.kind === 'hat') drawHatOn(box.querySelector('canvas'), gone2.id);
        ctx.sound(false);
        await readThenTap(box, mine, lines2);
        box.remove();
        return gone2;
      }

      // ---- a riddle (the tortoise's on the road; the raccoon's in the Lost and Found) ----
      /** Resolves true when it was answered right at the first try. Two misses: the answer shines. */
      async function riddle(mine, who, opener, given, title) {
        const R = given || B.riddleFor(levelFor('letters'), S.riddles, Math.random, ch.riddles && ch.riddles.bank);
        if (!given) S.riddles = S.riddles.filter(x => x !== R.id).concat([R.id]).slice(-40);
        const Rq = vary(text(R.q));                       // (a chapter's riddle may be written with choices too)
        const choices = shuffle([{ right: true, icon: R.a[0], word: R.a[1] }].concat(R.no.map(n => ({ right: false, icon: n[0], word: n[1] }))));
        const box = overlay(`<div class="qx-card qx-riddle"><div class="qx-riddle-who"><span aria-hidden="true">${who}</span><b>${esc(title || 'A riddle!')}</b></div>
            <div class="qx-riddle-q">${esc(shown(Rq))}</div>${R.show ? `<div class="qx-riddle-show" aria-hidden="true">${esc(R.show)}</div>` : ''}
            <div class="qx-riddle-choices">${choices.map((c, i) => `<button type="button" class="qx-riddle-choice" data-n="${i}"><span aria-hidden="true">${c.icon}</span><b>${esc(c.word)}</b></button>`).join('')}</div>
            <div class="qx-row"><button type="button" class="qg-again" data-again>🔊 Hear it again</button></div></div>`, 'qx-dim');
        let misses = 0;
        box.querySelector('[data-again]').addEventListener('click', () => { if (live(mine)) narrate(Rq); });
        aheadSaid([Rq]);
        if (opener) await narrate(opener);
        if (!live(mine)) return false;
        narrate(Rq);
        const first = await new Promise(resolve => {
          box.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', async () => {
            if (!live(mine) || b.disabled) return;
            const c = choices[Number(b.dataset.n)];
            if (c.right) {
              b.classList.add('right'); ctx.sound(true);
              box.querySelectorAll('[data-n]').forEach(o => { o.disabled = true; });
              await narrate(line('riddleRight'));
              resolve(misses === 0);
              return;
            }
            misses += 1; ctx.sound(false);
            b.classList.add('wrong'); b.disabled = true;
            if (misses >= 2) { box.querySelectorAll('[data-n]').forEach((o, i) => { if (choices[i].right) o.classList.add('glow'); }); narrate(line('riddleHint')); }
            else narrate(line('riddleWrong'));
          }));
        });
        box.remove();
        keep();
        return first;
      }
      /** The tortoise on the road: a riddle; answered at once, a little present. */
      async function roadRiddle(mine) {
        const T = ch.riddles;
        const first = await riddle(mine, '🐢', text(T.who));
        if (!live(mine)) return;
        gain(first ? 10 : 5);
        if (first && T.gift) give(T.gift);
        keep();
        await celebrate(mine);
      }
      /** The Lost and Found: the raccoon gives back the oldest thing he took, for a riddle answered. */
      async function lostAndFound(back) {
        const mine = clear();
        ctx.stage.innerHTML = `<div class="qg-round qg-cc qx qx-lost">${headHtml(false)}
            <div class="qg-cc-title"><span aria-hidden="true">🧺</span> Lost and Found</div>
            <div class="qx-lost-list">${S.lost.length ? S.lost.map(x => `<div class="qx-lost-thing">${x.kind === 'hat' ? `<canvas width="140" height="96" data-hat="${x.id}"></canvas>` : `<span aria-hidden="true">${(B.ITEMS[x.id] || {}).icon || '❔'}</span>`}<b>${esc(nameOfThing(x))}</b></div>`).join('') : '<p class="qx-empty">Nothing here!</p>'}</div>
            ${talkHtml(S.lost.length ? line('lostFound') : line('lostNone'), true)}
            <div class="qg-foot qx-foot">${S.lost.length ? '<button type="button" class="quiz-big" data-go="riddle">🦝 Answer his riddle</button>' : ''}<button type="button" class="qg-again" data-go="back">‹ Back</button></div></div>`;
        head();
        ctx.stage.querySelectorAll('canvas[data-hat]').forEach(c => drawHatOn(c, c.dataset.hat));
        talk(S.lost.length ? line('lostFound') : line('lostNone'));
        const go = await tapped(ctx.stage, mine);
        if (!live(mine)) return;
        if (go !== 'riddle') return (back || map)();
        await riddle(mine, '🦝', '');
        if (!live(mine)) return;
        const got = S.lost.shift();
        if (got) { if (got.kind === 'item') give(got.id); else giveHat(got.id); keep(); await narrate(vary(text(B.RACCOON.back), { thing: nameOfThing(got).toLowerCase() })); }
        if (live(mine)) lostAndFound(back);
      }

      // ---- what every page is made of ----
      function overlay(html, cls) {
        const box = document.createElement('div');
        box.className = 'qx-over ' + (cls || '');
        box.innerHTML = html;
        (ctx.stage.querySelector('.qx') || ctx.stage).appendChild(box);
        return box;
      }
      const headHtml = (nav) => `<div class="qx-head">
          <canvas class="qx-me" width="96" height="96" aria-hidden="true"></canvas>
          <div class="qx-who"><b>${esc(name())}</b><span><i class="qx-lv">Level ${S.level}</i><i class="qx-xp"><s></s></i></span></div>
          ${nav ? `<button type="button" class="qx-nav" data-nav="map" aria-label="The map">🗺️</button><button type="button" class="qx-nav" data-nav="pack" aria-label="The backpack">🎒</button>` : ''}
        </div>`;
      const talkHtml = (text, small) => `<div class="qx-talk ${small ? 'small' : ''}">${Cry() ? Cry().professor(small ? 'tiny' : 'small') : ''}<span class="qx-radio" aria-hidden="true">📻</span><div class="qg-cc-bubble${text ? '' : ' quiet'}"><span>${esc(shown(vary(text || '')))}</span></div></div>`;      // (nothing to say yet: no empty bubble)
      /** The agent's little picture and their progress, at the top of the page. */
      function head() {
        const box = ctx.stage.querySelector('.qx-head');
        if (!box) return;
        const lv = box.querySelector('.qx-lv'); if (lv) lv.textContent = `Level ${S.level}`;
        const low = B.xpFor(S.level), high = B.xpFor(S.level + 1);
        const bar = box.querySelector('.qx-xp s'); if (bar) bar.style.width = `${clamp(3, 100, 100 * (S.xp - low) / Math.max(1, high - low))}%`;
        const me = box.querySelector('.qx-me');
        if (me && art) { const c = me.getContext('2d'); c.clearRect(0, 0, 96, 96); paintHero(c, art, S.hero && S.hero.hat, 48, 92, 110, 0, ''); }
        box.querySelectorAll('[data-nav]').forEach(b => {
          if (b.dataset.wired) return;
          b.dataset.wired = '1';
          b.addEventListener('click', () => { if (gone) return; ctx.pop(); if (b.dataset.nav === 'map') map(); else backpack(map); });
        });
      }
      function drawHatOn(canvas, hat) {
        if (!canvas) return;
        const c = canvas.getContext('2d'), k = Math.min(canvas.width / 56, canvas.height / 40);
        c.clearRect(0, 0, canvas.width, canvas.height);
        c.save(); c.translate(canvas.width / 2, canvas.height * 0.82); c.scale(k, k); B.drawHat(c, hat, 0); c.restore();
      }
      function heroOn(canvas, hat, kind) {
        if (!canvas || !art) return null;
        const c = canvas.getContext('2d'), began = performance.now();
        let frame = 0;
        const loop = now => {
          if (!canvas.isConnected) return;
          c.clearRect(0, 0, canvas.width, canvas.height);
          paintHero(c, art, hat === undefined ? (S.hero && S.hero.hat) : hat, canvas.width / 2, canvas.height * 0.97, canvas.height * 1.12, (now - began) / 1000, kind);
          if (kind) frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(frame);
      }
      /** A page with the agent's head, a scene, the professor on the walkie-talkie and buttons. */
      function scenePage(o) {
        const mine = clear();
        const where = ch.stops[o.stop] || ch.stops[ch.home];
        ctx.stage.innerHTML = `<div class="qg-round qg-cc qx qx-scene-page">
            ${headHtml(o.nav !== false)}
            <div class="qx-scene"><canvas width="${W}" height="${H}" aria-label="${esc(where.name)}"></canvas>
              <div class="qx-says" hidden><span></span></div>${o.place ? `<div class="qx-place">${where.icon} ${esc(where.name)}</div>` : ''}</div>
            ${talkHtml(o.text || '')}
            <div class="qg-foot qx-foot">${o.foot || ''}</div>
          </div>`;
        head();
        scene = sceneView(ctx.stage.querySelector('.qx-scene canvas'), Object.assign({ place: where.place, when: where.when, art, hat: S.hero && S.hero.hat }, o.scene || {}));
        return mine;
      }
      const onward = (label, go) => `<button type="button" class="quiz-big" data-go="${go || 'on'}">${esc(label || 'Onward ›')}</button>`;

      // ---- the first page: hello, the agent, the professor's voice ----
      async function home(note) {
        const mine = clear();
        const up = S.hero ? nextCh() : null, more = !!S.hero && S.part === 'done' && openChapters().length > 1;
        const said = vary(note) || (!S.hero ? line('hello') : (S.part === 'done' ? (up ? line('nextUp', { name: name(), n: up.n }) : line('done', { name: name() })) : line('back', { name: name() })));
        ctx.stage.innerHTML = `<div class="qg-round qg-cc qx qx-home">
            <div class="qg-cc-title"><span aria-hidden="true">🧭</span> Cryptid Quest</div>
            <div class="qg-cc-hero">${Cry() ? Cry().professor('big') : ''}<div class="qg-cc-bubble big"><span>${esc(shown(said))}</span></div></div>
            ${S.hero ? `<div class="qx-agent"><canvas width="220" height="220" aria-hidden="true"></canvas><div><b>${esc(name())}</b>
                <span>Agent level ${S.level} · ${S.friends.length} ${S.friends.length === 1 ? 'friend' : 'friends'}${S.solved ? ` · ${S.solved} ${S.solved === 1 ? 'case' : 'cases'} solved` : ''}</span>
                <i class="qx-xp big"><s style="width:${clamp(3, 100, 100 * (S.xp - B.xpFor(S.level)) / Math.max(1, B.xpFor(S.level + 1) - B.xpFor(S.level)))}%"></s></i></div></div>` : ''}
            <div class="qg-foot">
              ${S.hero ? `${up ? `<button type="button" class="quiz-big" data-go="next">🚀 Chapter ${up.n}</button><button type="button" class="qg-again" data-go="on">🔁 Solve it again</button>`
                  : `<button type="button" class="quiz-big" data-go="on">▶ ${S.part === 'done' ? 'Solve it again' : 'Carry on'}</button>`}${more ? '<button type="button" class="qg-again" data-go="chapters">📖 Chapters</button>' : ''}
                <button type="button" class="qg-again" data-go="pack">🎒 Backpack</button>${who ? '' : '<button type="button" class="qg-again" data-go="file">💾 Save to a player</button>'}` : '<button type="button" class="quiz-big" data-go="new">🧭 Become a field agent</button>'}
              <button type="button" class="qg-again" data-go="club">🏡 Clubhouse</button>
            </div>
          </div>`;
        const prof = ctx.stage.querySelector('.qg-cc-prof');
        const speakHome = async text => { if (prof) prof.classList.add('talking'); await talk(text); if (prof) prof.classList.remove('talking'); };
        if (S.hero) heroOn(ctx.stage.querySelector('.qx-agent canvas'), undefined, 'float');
        speakHome(said);
        const go = await tapped(ctx.stage, mine);
        if (!live(mine)) return;
        if (go === 'new') return drawHero();
        if (go === 'club') return clubhouse(home);
        if (go === 'pack') return backpack(home);
        if (go === 'file') return fileTo();
        if (go === 'next' && up) return startChapter(up.n);
        if (go === 'chapters') return chapters();
        if (S.part === 'done') { againCase(); return prologue(); }
        return carryOn();
      }
      /** A chapter begun (or begun again): its own marks cleared; the agent keeps level, friends, hats and things. */
      function startChapter(n) {
        if (!B.CHAPTERS[n]) return home();
        ready.clear();
        S.chapter = n; syncCh();
        S.done[`open-${ch.id}`] = true;
        againCase();
        aheadChapter();
        return prologue();
      }
      /** Every chapter opened so far, to play again (offered once a case is closed, so nothing half done is lost). */
      async function chapters() {
        const mine = clear();
        const list = openChapters();
        ctx.stage.innerHTML = `<div class="qg-round qg-cc qx qx-file">${headHtml(false)}
            <div class="qg-cc-title"><span aria-hidden="true">📖</span> Chapters</div>
            <div class="qx-file-who">${list.map(n => { const c = B.CHAPTERS[n], solved = !!S.done[`solved-${c.id}`] || (n === 1 && S.solved > 0);
              return `<button type="button" class="qx-deed" data-go="${n}"><i aria-hidden="true">${c.icon || '📖'}</i><b>Chapter ${n}: ${esc(c.title)}${solved ? ' ✓' : ''}</b></button>`; }).join('')}</div>
            ${talkHtml(line('chapters'), true)}
            <div class="qg-foot qx-foot"><button type="button" class="qg-again" data-go="back">‹ Back</button></div></div>`;
        head();
        talk(line('chapters'));
        const go = await tapped(ctx.stage, mine);
        if (!live(mine)) return;
        const n = Number(go);
        if (n && B.CHAPTERS[n]) return startChapter(n);
        home();
      }
      /** A visitor's agent filed under one of the household's players: it is theirs from then on. */
      async function fileTo() {
        const mine = clear();
        let players = [];
        try { players = ((await (await fetch('/api/profiles')).json()).profiles || []).map(x => x.name).filter(n => n && n.toLowerCase() !== 'guest'); } catch (e) { players = []; }
        if (!live(mine)) return;
        ctx.stage.innerHTML = `<div class="qg-round qg-cc qx qx-file">${headHtml(false)}
            <div class="qg-cc-title"><span aria-hidden="true">💾</span> Save to a player</div>
            <div class="qx-file-who">${players.map(n => `<button type="button" class="qx-deed" data-to="${esc(n)}"><i aria-hidden="true">⭐</i><b>${esc(n)}</b></button>`).join('') || '<p class="qx-empty">No players yet.</p>'}</div>
            ${talkHtml(line('saveTo'), true)}
            <div class="qg-foot qx-foot"><button type="button" class="qg-again" data-go="back">‹ Back</button></div></div>`;
        head();
        talk(line('saveTo'));
        let asked = '';
        ctx.stage.querySelectorAll('[data-to]').forEach(b => b.addEventListener('click', async () => {
          if (!live(mine)) return;
          ctx.pop();
          const to = b.dataset.to;
          keep();
          if (saving) await saving;                        // (the newest of it first)
          let told = null;
          try {
            told = await (await fetch('/api/quest/move', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to, replace: asked === to }) })).json();
          } catch (e) { told = null; }
          if (!live(mine)) return;
          if (told && told.taken) { asked = to; talk(line('taken', { player: to })); return; }
          if (told && told.ok) {
            try { localStorage.removeItem(localKey); } catch (e) { /* the box has it */ }
            S = newSave(); art = null; syncCh();
            home(line('savedFor', { player: to }));
            return;
          }
          talk('Hmm, that did not work. Try again in a moment.');
        }));
        await tapped(ctx.stage, mine);
        if (live(mine)) home();
      }
      /** Wherever the agent was. */
      function carryOn() {
        if (!S.hero) return drawHero();
        if (S.part === 'start') return drawHero();
        if (!S.done[`${ch.id}-prologue`]) return prologue();
        return map();
      }

      // ---- making an agent: a drawing, a name, a hat ----
      async function drawHero() {
        const mine = clear();
        ctx.stage.innerHTML = `<div class="qg-round qg-cc qg-doodle qg-cc-draw qx">
            <div class="qg-cc-talk">${Cry() ? Cry().professor('small') : ''}<div class="qg-cc-bubble"><span>${esc(line('draw'))}</span></div></div>
            <div class="qg-doodle-sheet"><canvas class="qg-canvas" width="720" height="720" aria-label="The sheet to draw your hero on"></canvas></div>
            <div class="qg-doodle-tools">
              <div class="qg-crayons" role="group" aria-label="Crayons">${Doodle.CRAYONS.map((ink, i) => `<button type="button" class="${i ? '' : 'on'}" data-color="${ink}" style="--ink:${ink}" aria-label="Crayon ${i + 1}"></button>`).join('')}</div>
              <button type="button" class="qg-thick on" data-width="2.6" aria-label="A thin line"><i style="--w:6px"></i></button>
              <button type="button" class="qg-thick" data-width="5.4" aria-label="A thick line"><i style="--w:13px"></i></button>
              <div class="qg-stickers" role="group" aria-label="Stick on">${Object.keys(Doodle.PARTS).map(part => `<button type="button" data-part="${part}" aria-label="${Doodle.PARTS[part][1]}">${Doodle.PARTS[part][0]}</button>`).join('')}</div>
            </div>
            <div class="qg-foot"><button type="button" class="qg-again" data-do="undo">↶ Undo</button><button type="button" class="qg-clear" data-do="clear">Start over</button><button type="button" class="quiz-big" data-do="done">Done ✓</button></div>
          </div>`;
        const root = ctx.stage.querySelector('.qg-cc-draw');
        for (const tight of ['', 'tight', 'tighter']) {
          root.classList.remove('tight', 'tighter');
          if (tight) root.classList.add(tight);
          if (root.querySelector('canvas').getBoundingClientRect().width >= 300) break;
        }
        const tool = sheetTool = Doodle.sheet(root.querySelector('canvas'), { start: [] });
        const crayons = [...root.querySelectorAll('[data-color]')], stickers = [...root.querySelectorAll('[data-part]')], thick = [...root.querySelectorAll('[data-width]')];
        crayons.forEach(b => b.addEventListener('click', () => { crayons.forEach(o => o.classList.toggle('on', o === b)); stickers.forEach(o => o.classList.remove('on')); tool.setColor(b.dataset.color); tool.stick(''); }));
        stickers.forEach(b => b.addEventListener('click', () => { const off = b.classList.contains('on'); stickers.forEach(o => o.classList.toggle('on', o === b && !off)); tool.stick(off ? '' : b.dataset.part); }));
        thick.forEach(b => b.addEventListener('click', () => { thick.forEach(o => o.classList.toggle('on', o === b)); tool.setWidth(Number(b.dataset.width)); }));
        root.querySelector('[data-do="undo"]').addEventListener('click', () => tool.undo());
        root.querySelector('[data-do="clear"]').addEventListener('click', () => tool.clear());
        talk(root.querySelector('.qg-cc-bubble span').textContent);
        const bubble = text => { const b = root.querySelector('.qg-cc-bubble span'); if (b) b.textContent = shown(vary(text)); };
        await new Promise(resolve => root.querySelector('[data-do="done"]').addEventListener('click', () => {
          if (!live(mine)) return;
          const count = tool.count();
          if (!(count.lines + count.parts)) { bubble(line('empty')); talk(line('empty')); return; }
          resolve();
        }));
        if (!live(mine)) return;
        root.querySelector('.qg-foot').innerHTML = '';
        const drawing = Doodle.plain(tool.drawing());
        tool.alive('wiggle');
        ctx.sound(true);
        const said = line('drawn');
        bubble(said);
        await talk(said);
        if (!live(mine)) return;
        tool.destroy(); sheetTool = null;
        nameHero(drawing);
      }
      /** Listen for a few seconds with the screen's own ear: what was heard ('' for nothing), or null when the ear is not allowed. */
      const listen = partly => new Promise(resolve => {
        let ear = null, over = false, best = '';
        const end = text => { if (over) return; over = true; try { if (ear) ear.abort(); } catch (e) { /* it has stopped */ } resolve(text); };
        try {
          ear = new Hearing();
          ear.lang = (navigator.language || 'en-US');
          ear.interimResults = true; ear.maxAlternatives = 1; ear.continuous = false;
          ear.onresult = event => {
            const got = event.results[event.results.length - 1];
            best = (got && got[0] && got[0].transcript) || best;
            if (got && got.isFinal) end(best); else if (best) partly(best);
          };
          ear.onerror = event => end(event && /not-allowed|service-not-allowed|audio-capture/.test(event.error || '') ? null : best);
          ear.onend = () => end(best);
          ear.start();
          later(() => end(best), 9000);
        } catch (e) { end(null); }
      });
      const checkName = async given => {
        try {
          const said = await (await fetch('/api/cryptid/word', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: given }) })).json();
          return said && said.ok && said.name ? said.name : '';
        } catch (e) { return ''; }
      };
      async function nameHero(drawing) {
        const mine = clear();
        const ear = !!Hearing && !deaf;
        const ICONS = ['🧭', '🔭', '🎒', '🗺️'];
        ctx.stage.innerHTML = `<div class="qg-round qg-cc qg-cc-pick qg-cc-names qx qx-naming">
            <div class="qg-cc-talk">${Cry() ? Cry().professor('small') : ''}<div class="qg-cc-bubble"><span>${esc(line('name'))}</span></div></div>
            <div class="qx-naming-me"><canvas width="240" height="240" aria-hidden="true"></canvas></div>
            <div class="qg-cc-cards" style="--cols:1"></div>
            <div class="qg-cc-name-more">
              <button type="button" class="qg-cc-card more" data-do="more"><i aria-hidden="true">🎲</i><b>Other names</b></button>
              ${ear ? '<button type="button" class="qg-cc-card more mic" data-do="mic"><i aria-hidden="true">🎤</i><b>Say a name</b></button>' : ''}
            </div>
          </div>`;
        art = heroArt(drawing);
        heroOn(ctx.stage.querySelector('.qx-naming-me canvas'), '', 'float');
        const bubble = text => { const b = ctx.stage.querySelector('.qg-cc-bubble span'); if (b) b.textContent = shown(vary(text)); };
        const list = ctx.stage.querySelector('.qg-cc-cards');
        let taken = false, listening = false;
        let done = null;
        const chosen = new Promise(resolve => { done = resolve; });
        const named = n => { if (taken || !live(mine)) return; taken = true; done(n); };
        const young = levelFor('letters') < 7;           // a child who is not reading yet hears the names too
        const readOut = ideas => `How about ${ideas.slice(0, -1).join('? Or ')}? Or ${ideas[ideas.length - 1]}?`;
        let ideas = [];
        const deal = () => {
          ideas = B.nameIdeas();
          list.innerHTML = ideas.map((n, k) => `<button type="button" class="qg-cc-card name" data-name="${esc(n)}"><i aria-hidden="true">${ICONS[k % ICONS.length]}</i><b>${esc(n)}</b></button>`).join('');
          list.querySelectorAll('[data-name]').forEach(b => b.addEventListener('click', () => { b.classList.add('right'); named(b.dataset.name); }));
        };
        deal();
        ctx.stage.querySelector('[data-do="more"]').addEventListener('click', () => {
          if (taken || listening) return;
          ctx.pop(); deal();
          const s = line('moreNames');
          bubble(s);
          talk(young ? readOut(ideas) : s);
        });
        const mic = ctx.stage.querySelector('[data-do="mic"]');
        if (mic) mic.addEventListener('click', async () => {
          if (taken || listening) return;
          listening = true;
          if (window.Speak) Speak.stop();
          mic.classList.add('listening');
          bubble('🎤 ' + line('listening'));
          const heard = await listen(text => bubble('🎤 ' + text + '…'));
          mic.classList.remove('listening');
          listening = false;
          if (taken || !live(mine)) return;
          if (heard === null) { deaf = true; mic.remove(); bubble(line('micOff')); talk(line('micOff')); return; }
          const tidy = String(heard || '').replace(/[^\p{L}\s'’-]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 4).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
          const n = tidy ? await checkName(tidy) : '';
          if (taken || !live(mine)) return;
          if (!n) { const why = heard ? line('nameNo') : line('heardNone'); bubble(why); talk(why); return; }
          list.innerHTML = `<div class="qg-cc-heard"><b>${esc(n)}</b><span><button type="button" class="quiz-big" data-do="yes">✓ Yes!</button><button type="button" class="qg-again" data-do="again">🎤 Say it again</button></span></div>`;
          list.querySelector('[data-do="yes"]').addEventListener('click', () => named(n));
          list.querySelector('[data-do="again"]').addEventListener('click', () => { if (!taken) { deal(); mic.click(); } });
          const ask = line('heardName', { name: n }); bubble(ask); talk(ask);
        });
        talk(ctx.stage.querySelector('.qg-cc-bubble span').textContent).then(() => { if (young && !taken && !listening && live(mine)) talk(readOut(ideas)); });
        const n = await chosen;
        if (!live(mine)) return;
        S = Object.assign(newSave(), { hero: { name: n, drawing, hat: '', made: Date.now() / 1000 }, part: 'hat', t: Date.now() / 1000 });
        syncCh();
        const said = line('named', { name: n });
        bubble(said);
        ctx.sound(true);
        await talk(said);
        if (live(mine)) pickHat();
      }
      async function pickHat() {
        const mine = clear();
        ctx.stage.innerHTML = `<div class="qg-round qg-cc qx qx-hats-page">
            <div class="qg-cc-talk">${Cry() ? Cry().professor('small') : ''}<div class="qg-cc-bubble"><span>${esc(line('hat'))}</span></div></div>
            <div class="qx-naming-me"><canvas width="300" height="300" aria-hidden="true"></canvas></div>
            <div class="qx-hat-pick">${B.STARTER_HATS.map(h => `<button type="button" class="qx-hat" data-hat="${h}"><canvas width="140" height="100"></canvas><b>${esc(B.HATS[h].name)}</b></button>`).join('')}</div>
            <div class="qg-foot"><button type="button" class="quiz-big" data-go="on" disabled>Ready ✓</button></div>
          </div>`;
        ctx.stage.querySelectorAll('[data-hat]').forEach(b => drawHatOn(b.querySelector('canvas'), b.dataset.hat));
        let hat = '';
        let stopHero = heroOn(ctx.stage.querySelector('.qx-naming-me canvas'), '', 'float');
        const ready = ctx.stage.querySelector('[data-go="on"]');
        ctx.stage.querySelectorAll('[data-hat]').forEach(b => b.addEventListener('click', () => {
          if (!live(mine)) return;
          ctx.pop();
          hat = b.dataset.hat;
          ctx.stage.querySelectorAll('[data-hat]').forEach(o => o.classList.toggle('on', o === b));
          if (stopHero) stopHero();
          stopHero = heroOn(ctx.stage.querySelector('.qx-naming-me canvas'), hat, 'float');
          ready.disabled = false;
          const said = line('hatOn');
          const bub = ctx.stage.querySelector('.qg-cc-bubble span'); if (bub) bub.textContent = `${B.HATS[hat].name}. ${shown(said)}`;
          talk(`${B.HATS[hat].name}. ${said}`);
        }));
        talk(ctx.stage.querySelector('.qg-cc-bubble span').textContent);
        await tapped(ctx.stage, mine);
        if (!live(mine) || !hat) return;
        S.hero.hat = hat;
        B.STARTER_HATS.forEach(giveHat);
        B.STARTER_ITEMS.forEach(give);
        S.part = 'prologue';
        keep();
        aheadChapter();
        const bub = ctx.stage.querySelector('.qg-cc-bubble span');
        const said = line('kit');
        if (bub) bub.textContent = shown(said);
        ctx.stage.querySelector('.qg-foot').innerHTML = `<div class="qx-kit">${B.STARTER_ITEMS.map(i => `<span>${B.ITEMS[i].icon}<b>${esc(B.ITEMS[i].name)}</b></span>`).join('')}</div>`;
        ctx.sound(true);
        await talk(said);
        if (live(mine)) later(prologue, 400);
      }

      // ---- the case: the professor's muffins ----
      const crimeNow = () => dealCrime(S, ch, window.Whodunit && window.Whodunit.CRIMES, Math.random);
      function newCase() {
        let made = null;
        const crime = crimeNow(), def = window.Whodunit && window.Whodunit.CRIMES ? window.Whodunit.CRIMES[crime] : null;
        const own = def && Array.isArray(def.suspects) && def.suspects.length && (ch.crimes || []).length > 1;     // (a chapter of several crimes: each its own suspects)
        const how = { suspects: (own ? def.suspects : ch.suspects).slice(), level: levelFor('letters'), rng: Math.random, crime };
        const sources = own ? def.sources : ch.sources;
        if (sources) how.sources = sources.slice();                       // (Chapter 1's muffins: the suspects' own clues, as always)
        try { if (window.Whodunit && window.Whodunit.make) made = window.Whodunit.make(how); } catch (e) { made = null; }
        S.case = made && Array.isArray(made.clues) ? made : null;
        if (S.case && !S.case.crime) S.case.crime = crime;            // (the crime dealt, whoever made the case: 'crime:' lines turn on it)
        S.clues = [];
        S.hints = [];
      }
      const clueFrom = from => (S.case && Array.isArray(S.case.clues) ? S.case.clues.find(k => k.from === from) : null);
      /** The case kept is a sound one (exactly one culprit fits every clue), or a new one is made. */
      const soundCase = () => {
        let sound = !!S.case;
        try { if (sound && window.Whodunit && window.Whodunit.valid) sound = !!window.Whodunit.valid(S.case); } catch (e) { sound = false; }
        if (!sound) newCase();
      };
      /** A clue found: shown on its card, read out, and written in the notebook. */
      async function showClue(clue, mine) {
        if (!clue || !live(mine)) return;
        if (!S.clues.includes(clue.id)) { S.clues.push(clue.id); gain(B.XP.clue); keep(); }
        const box = overlay(`<div class="qx-card qx-clue"><div class="qx-clue-top">📓 A clue!</div>
            <div class="qx-clue-icon" aria-hidden="true">${esc(clue.icon || '🔎')}</div><div class="qx-clue-text">${esc(clue.text)}</div>
            <div class="qx-row"><button type="button" class="quiz-big" data-go="ok">Into the notebook ›</button></div></div>`, 'qx-dim');
        ctx.sound(true);
        await readThenTap(box, mine, [clue.text, line('clue')], text => (text === clue.text ? narrate(text) : talk(text)));
        box.remove();
      }
      function againCase() {
        Object.keys(S.done).forEach(k => { if (k.startsWith(ch.id + '-') && k !== `${ch.id}-hero`) delete S.done[k]; });
        S.part = 'prologue'; S.here = ch.home; S.case = null; S.clues = [];
        keep();
      }
      async function prologue() {
        const first = !solvedHere() && !S.done[`${ch.id}-briefed`];
        const mine = scenePage({ stop: ch.home, text: '', place: true, scene: { heroMove: 'float' } });
        soundCase();
        S.part = 'prologue'; S.here = ch.home; keep();
        const P = ch.prologue;
        const brief = (Array.isArray(P.brief) ? P.brief : [P.brief]).map(t => text(t)).filter(Boolean);
        const intro = (first ? [fill(text(P.first), { name: name() })].concat(brief) : [text(P.again)].concat(brief.slice(1, 3))).filter(Boolean);
        aheadSaid(intro.concat([text(P.look), text(P.off)]));
        if (!(await lines(intro, mine))) return;
        S.done[`${ch.id}-briefed`] = true;
        const sceneClue = clueFrom('scene');
        if (sceneClue) {
          await talk(text(P.look));
          if (!live(mine)) return;
          ctx.stage.querySelector('.qx-foot').innerHTML = `<button type="button" class="quiz-big" data-go="look">🔍 Look closely</button>`;
          await tapped(ctx.stage, mine);
          if (!live(mine)) return;
          await showClue(sceneClue, mine);
          if (!live(mine)) return;
        }
        S.done[`${ch.id}-prologue`] = true;
        S.part = 'map';
        keep();
        ctx.stage.querySelector('.qx-foot').innerHTML = onward('🗺️ To the map ›');
        talk(text(P.off));
        await tapped(ctx.stage, mine);
        if (live(mine)) map(true);
      }

      // ---- the map ----
      async function map(first) {
        const mine = clear();
        const at = ch.stops[S.here] ? S.here : ch.home;
        const stops = Object.keys(ch.stops).filter(id => id === ch.home || (ch.sites && ch.sites[id]));
        const ready = S.part !== 'done' && finaleReady(S, ch);
        const info = id => (id === ch.home ? null : siteState(S, ch, id));
        const state = id => {
          if (id === ch.home) return ready ? 'next' : 'home';
          const st = info(id).state;
          return st === 'open' ? 'next' : st;
        };
        const opens = (ch.order || []).filter(id => state(id) === 'next');
        const said = first ? text(mapFirst()) : (opens.length === 1 ? (text(mapNext()[opens[0]]) || line('map'))
          : (opens.length > 1 ? sentences(fill(line('mapChoose'), { places: listOf(opens.map(id => ch.stops[id].name)), placesOr: listOf(opens.map(id => ch.stops[id].name), true) }))
            : (ready ? (text(mapNext()[ch.home]) || line('map')) : line('mapDone'))));
        const pips = id => {                              // how far along a site of several stages is
          const n = info(id);
          if (!n || n.of < 2) return '';
          return n.of && Array.from({ length: n.of }, (_, k) => `<circle class="qx-pip ${k < n.done ? 'on' : ''}" cx="${(k - (n.of - 1) / 2) * 15}" cy="44" r="5.5"/>`).join('');
        };
        const up = nextCh();
        ctx.stage.innerHTML = `<div class="qg-round qg-cc qx qx-map-page">
            ${headHtml(false)}
            <div class="qx-map"><svg viewBox="0 0 600 640" preserveAspectRatio="xMidYMid meet" role="img" aria-label="The Society's map">
              ${chapterMap()}
              ${stops.map(id => { const s = ch.stops[id], st = state(id); return `<g class="qx-stop ${st}" data-stop="${id}" transform="translate(${s.x} ${s.y})" role="button" aria-label="${esc(s.name)}">
                  ${st === 'next' ? '<circle class="qx-ring" r="44"/>' : ''}<circle r="36" class="qx-dot"/><text y="13" text-anchor="middle" font-size="36">${st === 'locked' ? '🔒' : s.icon}</text>
                  ${st === 'done' ? '<circle cx="27" cy="-27" r="13" fill="#2f9e44" stroke="#fff" stroke-width="3"/><text x="27" y="-21" text-anchor="middle" font-size="16" font-weight="900" fill="#fff">✓</text>' : ''}
                  ${pips(id)}<text class="qx-stop-name" y="${info(id) && info(id).of > 1 ? 70 : 62}" text-anchor="middle">${esc(s.name)}</text></g>`; }).join('')}
              <image class="qx-token" width="96" height="96" x="${ch.stops[at].x - 48}" y="${ch.stops[at].y - 112}"/>
            </svg></div>
            ${talkHtml(said, true)}
            <div class="qg-foot qx-foot">${up ? `<button type="button" class="quiz-big" data-go="next">🚀 Chapter ${up.n}</button>` : ''}${S.part === 'done' ? `<button type="button" class="${up ? 'qg-again' : 'quiz-big'}" data-go="again">🔁 Solve it again</button>` : ''}
              ${S.lost.length ? `<button type="button" class="qg-again" data-go="lost">🧺 Lost and Found <small>${S.lost.length}</small></button>` : ''}
              ${has('star') ? '<button type="button" class="qg-again qx-fast" data-fast>⭐ Fast travel</button>' : ''}
              <button type="button" class="qg-again" data-go="pack">🎒 Backpack</button><button type="button" class="qg-again" data-go="home">💾 Save and stop</button></div>
          </div>`;
        head();
        const token = ctx.stage.querySelector('.qx-token');
        const tokenArt = document.createElement('canvas'); tokenArt.width = tokenArt.height = 192;
        if (art) paintHero(tokenArt.getContext('2d'), art, S.hero && S.hero.hat, 96, 186, 216, 0, '');
        try { token.setAttribute('href', tokenArt.toDataURL('image/png')); } catch (e) { /* no token */ }
        talk(said);
        let busy = false, fast = false;
        const fastBtn = ctx.stage.querySelector('[data-fast]');
        if (fastBtn) fastBtn.addEventListener('click', () => {
          if (!live(mine) || busy) return;
          ctx.pop();
          fast = !fast;
          fastBtn.classList.toggle('on', fast);
          talk(fast ? used('fast') : line('map'));
        });
        ctx.stage.querySelectorAll('[data-stop]').forEach(g => g.addEventListener('click', async () => {
          if (!live(mine) || busy) return;
          const id = g.dataset.stop, st = state(id);
          ctx.pop();
          if (st === 'locked') { const why = info(id) && info(id).stage ? pickText(info(id).stage.locked, S, ch) : ''; talk(why || line('locked')); return; }
          if (st === 'home' && id === at) { talk(line('map')); return; }
          busy = true;
          if (fast && has('star') && id !== at) await jump(token, at, id, mine);
          else await walk(token, at, id, mine);
          if (!live(mine)) return;
          S.here = id; keep();
          if (st === 'next' && id !== ch.home) return adventure(id);
          if (st === 'next' && id === ch.home) return finale();
          if (st === 'done') return visit(id);
          return map();
        }));
        const act = await tapped(ctx.stage, mine);
        if (!live(mine) || busy) return;
        if (act === 'pack') return backpack(map);
        if (act === 'lost') return lostAndFound(map);
        if (act === 'home') { keep(); return home(line('saved')); }
        if (act === 'again') { againCase(); return prologue(); }
        if (act === 'next' && up) return startChapter(up.n);
      }
      /** The agent walks the path on the map; on a path walked for the first time, the dice are rolled halfway. */
      async function walk(token, from, to, mine) {
        const svg = ctx.stage.querySelector('.qx-map svg');
        let route = routeOf(from, to, ch.routes);
        if (!route && ch.stops[from] && ch.stops[to] && from !== to) {     // a leg the chapter drew no path for: a gentle curve
          const a = ch.stops[from], b = ch.stops[to], mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.18, my = (a.y + b.y) / 2 - (b.x - a.x) * 0.18;
          route = { d: `M${a.x} ${a.y} Q ${Math.round(mx)} ${Math.round(my)} ${b.x} ${b.y}`, back: false };
        }
        const legKey = `${ch.id}-leg-${to}`;
        const firstTime = !S.done[legKey] && to !== from;
        let path = null;
        if (route && svg) { path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', route.d); path.setAttribute('fill', 'none'); svg.insertBefore(path, svg.firstChild); }
        const go = (a, b, ms) => new Promise(resolve => {
          if (!path) { resolve(); return; }
          const total = path.getTotalLength(), began = performance.now();
          const step = now => {
            if (!live(mine)) { resolve(); return; }
            const f = clamp(0, 1, (now - began) / ms), along = a + (b - a) * (0.5 - Math.cos(f * Math.PI) / 2);
            const p = path.getPointAtLength(total * (route.back ? 1 - along : along));
            token.setAttribute('x', (p.x - 48).toFixed(1));
            token.setAttribute('y', (p.y - 112 - Math.abs(Math.sin(f * 14)) * 6).toFixed(1));
            if (f < 1) requestAnimationFrame(step); else resolve();
          };
          requestAnimationFrame(step);
        });
        if (!firstTime) { await go(0, 1, 1400); return; }
        await go(0, 0.5, 1300);
        if (!live(mine)) return;
        await luck(mine);
        if (!live(mine)) return;
        S.done[legKey] = true; keep();
        if (ch.robodad && ch.robodad.leg === to && !S.done[`${ch.id}-robodad`]) {
          await robodad(mine);
          if (!live(mine)) return;
        }
        if (ch.riddles && ch.riddles.legs.includes(to) && !S.done[`${ch.id}-riddle-${to}`]) {
          await roadRiddle(mine);
          if (!live(mine)) return;
          S.done[`${ch.id}-riddle-${to}`] = true; keep();
        }
        await go(0.5, 1, 1300);
      }
      /** RoboDad's dice duel: the higher roll wins. He bets his tunnel ticket; a loss, he takes a thing. */
      async function duel(mine, Q) {
        const box = overlay(`<div class="qx-card qx-dice qx-duel">
            <div class="qx-dice-title">🎲 The dice duel</div>
            <div class="qx-duel-dice"><div><b>${esc(name())}</b><span class="qx-duel-die" data-me>${dieFace(20)}</span></div>
              <div class="qx-duel-vs">VS</div><div><b>RoboDad</b><span class="qx-duel-die" data-robo>${dieFace(20)}</span></div></div>
            <div class="qx-dice-said"><span>${esc(vary(Q.open))}</span></div>
            <div class="qx-row"><button type="button" class="quiz-big" data-go="roll">🎲 Roll!</button></div></div>`, 'qx-dim');
        await readThenTap(box, mine, ['I never lose at dice. Beep.', Q.open], text => (text === Q.open ? narrate(text) : friendTalk('robodad', text)));
        if (!live(mine)) { box.remove(); return; }
        box.querySelector('.qx-row').innerHTML = '';
        const me = 1 + Math.floor(Math.random() * 20), robo = 1 + Math.floor(Math.random() * 20);
        for (let i = 0; i < 12 && live(mine); i++) {
          box.querySelector('[data-me]').innerHTML = dieFace(1 + Math.floor(Math.random() * 20));
          box.querySelector('[data-robo]').innerHTML = dieFace(1 + Math.floor(Math.random() * 20));
          await wait(70 + i * 12);
        }
        box.querySelector('[data-me]').innerHTML = dieFace(me);
        box.querySelector('[data-robo]').innerHTML = dieFace(robo);
        const said = vary(me > robo ? Q.won : (me < robo ? Q.lost : Q.tie));
        box.querySelector('.qx-dice-said').innerHTML = `<b>${me} to ${robo}</b><span>${esc(shown(said))}</span>`;
        box.querySelector('.qx-row').innerHTML = '<button type="button" class="quiz-big" data-go="ok">Onward ›</button>';
        if (me > robo) { if (has(Q.reward)) gain(5); else give(Q.reward); gain(Q.xp); keep(); ctx.sound(true); }
        else if (me === robo) { gain(Q.xp); keep(); }
        else ctx.sound(false);
        await readThenTap(box, mine, [said]);
        box.remove();
        if (me < robo && live(mine)) await loseThing(mine, B.LOSE.robodad);
      }
      /** Fast travel with a gold star: straight there, nothing on the road (RoboDad, if he is waiting, still turns up). */
      async function jump(token, from, to, mine) {
        useUp('star');
        S.done[`${ch.id}-leg-${to}`] = true;
        const there = ch.stops[to];
        token.classList.add('qx-jump');
        await wait(250);
        token.setAttribute('x', String(there.x - 48));
        token.setAttribute('y', String(there.y - 112));
        ctx.sound(true);
        await narrate(used('star'));
        token.classList.remove('qx-jump');
        if (!live(mine)) return;
        keep();
        if (ch.robodad && ch.robodad.leg === to && !S.done[`${ch.id}-robodad`]) await robodad(mine);
      }
      /** The dice of destiny: a roll (plus one for each friend along) picks what happens on the road. A lucky clover
       *  may roll again, before anything happens. */
      async function luck(mine) {
        const friendsWith = (ch.order || []).reduce((n, site) => n + stagesOf(ch, site).filter(st => st.meet && S.done[KEYS.meet(ch, site, st)]).length, 0);
        const box = overlay(`<div class="qx-card qx-dice">
            <div class="qx-dice-title">🎲 The dice of destiny</div>
            <button type="button" class="qx-die" data-go="roll" aria-label="Roll the dice">${dieFace(20)}</button>
            <div class="qx-dice-said">${esc(line('roll'))}</div>
            <div class="qx-row"></div></div>`, 'qx-dim');
        talk(box.querySelector('.qx-dice-said').textContent);
        await tapped(box, mine);
        if (!live(mine)) { box.remove(); return; }
        const die = box.querySelector('.qx-die');
        const rollOnce = async () => {
          die.disabled = true;
          die.classList.add('rolling');
          const roll = 1 + Math.floor(Math.random() * 20);
          for (let i = 0; i < 12 && live(mine); i++) { die.innerHTML = dieFace(1 + Math.floor(Math.random() * 20)); await wait(70 + i * 12); }
          die.classList.remove('rolling');
          die.innerHTML = dieFace(roll);
          return roll;
        };
        let roll = await rollOnce(), rerolled = false, total = 0, band = '', ev = null;
        for (;;) {
          total = roll === 20 ? 20 : Math.min(19, roll + friendsWith);
          band = B.bandFor(total);
          ev = B.happening(band, S.events, Math.random, ch.happen && ch.happen[band]);
          const head = B.BAND_HEAD[band] || ['', ''];
          const sum = friendsWith && roll !== 20 ? `${roll} + ${friendsWith} for your friends = ${total}` : `${roll}`;
          box.className = 'qx-over qx-dim ' + band;
          const evSaid = vary(text(ev.say));
          box.querySelector('.qx-dice-said').innerHTML = `<b>${esc(sum)}</b><em>${esc(head[1])} ${esc(head[0])}</em><span>${esc(ev.icon)} ${esc(evSaid)}</span>`
            + (band === 'find' && B.ITEMS[ev.item] ? `<small>${esc(B.ITEMS[ev.item].icon)} ${esc(B.ITEMS[ev.item].use || '')}</small>` : '');
          const canReroll = !rerolled && has('clover') && roll !== 20;
          box.querySelector('.qx-row').innerHTML = `<button type="button" class="quiz-big" data-go="ok">${band === 'side' ? "Let's help! ›" : (band === 'lose' ? 'Oh no! ›' : (band === 'block' ? "Let's see ›" : 'Onward ›'))}</button>`
            + (canReroll ? '<button type="button" class="qg-again" data-go="reroll">🍀 Roll again</button>' : '');
          ctx.sound(band !== 'lose' && band !== 'block');
          const go = await readThenTap(box, mine, [`${roll === 20 ? 'Twenty!' : total + '!'} ${evSaid}`]);
          if (!live(mine)) { box.remove(); return; }
          if (go !== 'reroll' || !has('clover')) break;
          useUp('clover');
          rerolled = true;
          narrate(used('clover'));
          box.querySelector('.qx-row').innerHTML = '';
          roll = await rollOnce();
        }
        box.remove();
        S.events = S.events.filter(x => x !== ev.id).concat([ev.id]).slice(-16);
        keep();
        await happen(mine, band, ev);
        if (!live(mine)) return;
        await celebrate(mine);
      }
      /** What the dice brought, played out. */
      async function happen(mine, band, ev) {
        if (band === 'lose') {
          if (ev.protect && has(ev.protect)) { await card(mine, B.ITEMS[ev.protect].icon, text(ev.saved), 'Phew! ›'); gain(5); keep(); return; }
          await loseThing(mine, { icon: ev.icon, took: text(ev.took), where: B.LOST_WHERE, nothing: B.LOST_NONE });
          return;
        }
        if (band === 'block') { await blocker(mine, ev); return; }
        if (band === 'side') { await sideQuest(mine, ev.id); return; }
        if (band === 'find') {
          if (has(ev.item)) { gain(8); keep(); await card(mine, ev.icon, used('again'), 'Onward ›'); return; }
          give(ev.item); gain(5); keep();
          return;
        }
        if (band === 'hat') {
          const unowned = B.LEVEL_HATS.filter(h => !S.hats.includes(h));
          const hat = unowned[Math.floor(Math.random() * unowned.length)] || '';
          if (!hat) { gain(12); keep(); await card(mine, '🎉', used('again'), 'Onward ›'); return; }
          giveHat(hat); gain(12); keep();
          const box = overlay(`<div class="qx-card qx-level"><div class="qx-level-n">🎩 ${esc(B.HATS[hat].name)}</div><canvas class="qx-hat-big" width="200" height="140"></canvas>
              <div class="qx-row"><button type="button" class="quiz-big" data-go="wear">🎩 Wear it</button><button type="button" class="qg-again" data-go="ok">Later</button></div></div>`, 'qx-cheer');
          drawHatOn(box.querySelector('canvas'), hat);
          const go = await readThenTap(box, mine, [text(B.HATS[hat].say)]);
          if (go === 'wear' && S.hero) { S.hero.hat = hat; keep(); head(); }
          box.remove();
        }
      }
      /** A card that is read out, with one button. */
      async function card(mine, icon, text, button) {
        text = vary(text);
        const box = overlay(`<div class="qx-card qx-raccoon"><div class="qx-clue-icon" aria-hidden="true">${esc(icon)}</div>
            <div class="qx-clue-text">${esc(text)}</div><div class="qx-row"><button type="button" class="quiz-big" data-go="ok">${esc(button || 'Onward ›')}</button></div></div>`, 'qx-dim');
        await readThenTap(box, mine, [text]);
        box.remove();
      }
      /** A count for a player's numbers level, as a riddle: how many of these are there? */
      function countRiddle(things, show) {
        const d = B.ducklings(levelFor('numbers'));
        const wrong = [d.answer - 1, d.answer + 1, d.answer + 2, d.answer - 2].filter(x => x >= 1 && x !== d.answer).slice(0, 2);
        return { id: 'count', q: d.more ? `There are ${d.n} ${things}, and ${d.more} more. How many is that altogether?` : `How many ${things} can you count?`,
          show: show.repeat(d.n) + (d.more ? '  +  ' + show.repeat(d.more) : ''), a: [String(d.answer), things], no: wrong.map(x => [String(x), things]) };
      }
      /** Something in the way: a thing that helps, a friend who can, or a riddle or a count. Never stuck. */
      async function blocker(mine, ev) {
        const F = Friends();
        const friendName = id => { const one = F ? F.byId(id) : null; return one ? one.name.split(',')[0] : id; };
        const ways = ev.ways.map(w => (w.item
          ? { w, ok: has(w.item), label: `${(B.ITEMS[w.item] || {}).icon || ''} Use your ${((B.ITEMS[w.item] || {}).name || w.item).toLowerCase()}`, want: `${(B.ITEMS[w.item] || {}).icon || ''} A ${((B.ITEMS[w.item] || {}).name || w.item).toLowerCase()} would help` }
          : { w, ok: S.friends.includes(w.friend), label: `⭐ Ask ${friendName(w.friend)}`, want: `⭐ ${friendName(w.friend)} could help` }));
        const other = ev.other.riddle ? '❓ Answer a riddle' : `🔢 Count the ${ev.other.count}`;
        const box = overlay(`<div class="qx-card qx-block"><div class="qx-clue-icon" aria-hidden="true">${esc(ev.icon)}</div>
            <div class="qx-clue-text">${esc(vary(text(ev.say)))}</div>
            <div class="qx-ways">${ways.map((x, i) => (x.ok ? `<button type="button" class="qx-way" data-go="w${i}">${esc(x.label)}</button>` : `<span class="qx-way off">${esc(x.want)}</span>`)).join('')}
              <button type="button" class="qx-way other" data-go="other">${esc(other)}</button></div></div>`, 'qx-dim');
        ctx.sound(false);
        const go = await readThenTap(box, mine, [text(ev.say)]);
        box.remove();
        if (!live(mine)) return;
        if (go && go.startsWith('w')) {
          const x = ways[Number(go.slice(1))];
          if (x && x.ok) {
            if (x.w.item && !(B.ITEMS[x.w.item] || {}).keep) useUp(x.w.item);
            gain(x.w.xp || 8); keep();
            ctx.sound(true);
            await card(mine, x.w.item ? (B.ITEMS[x.w.item] || {}).icon || ev.icon : '⭐', text(x.w.say), 'Onward ›');
            return;
          }
        }
        // the other way: a riddle, or a count
        if (ev.other.riddle) await riddle(mine, ev.icon, text(ev.other.say), null, 'Something in the way!');
        else await riddle(mine, ev.icon, text(ev.other.say), countRiddle(ev.other.count, ev.other.show || '⚪'), 'Something in the way!');
        if (!live(mine)) return;
        gain(5); keep();
      }
      /** A side quest the dice brought: done well, a useful thing (or experience, for one already had). */
      async function sideQuest(mine, kind) {
        const Q = B.SIDE[kind];
        if (!Q) return;
        const reward = async (well, item, text) => {
          gain(Q.xp + (well ? 5 : 0));
          if (item) { if (has(item)) gain(5); else give(item); }
          keep();
          ctx.sound(true);
          if (text) await card(mine, item ? (B.ITEMS[item] || {}).icon || '🎁' : '🎁', text, 'Hooray! ›');
        };
        if (kind === 'duckling') {
          const d = B.ducklings(levelFor('numbers'));
          const wrong = [d.answer - 1, d.answer + 1, d.answer + 2, d.answer - 2].filter(x => x >= 1 && x !== d.answer).slice(0, 2);
          const R = { id: 'duckling', q: d.more ? `Mother duck has ${d.n} ducklings, and ${d.more} more come waddling up. How many is that altogether?` : 'How many ducklings can you count?',
            show: '🐥'.repeat(d.n) + (d.more ? '  +  ' + '🐥'.repeat(d.more) : ''), a: [String(d.answer), 'ducklings'], no: wrong.map(x => [String(x), 'ducklings']) };
          const well = await riddle(mine, '🦆', Q.open, R, 'A side quest!');
          if (live(mine)) await reward(well, well ? Q.reward : '', well ? Q.well : Q.fair);
          return;
        }
        if (kind === 'chest' || kind === 'map') {
          if (kind === 'chest' && has('key')) {                 // a key opens it at once
            useUp('key');
            await reward(true, Q.reward, 'Your old key fits the lock! Click. ' + Q.well);
            return;
          }
          const well = await riddle(mine, kind === 'chest' ? '📦' : '🗺️', Q.open, null, kind === 'chest' ? 'A riddle lock!' : 'A side quest!');
          if (live(mine)) await reward(well, well ? Q.reward : '', well ? Q.well : Q.fair);
          return;
        }
        if (kind === 'duel') { await duel(mine, Q); return; }
        if (kind === 'frog') {
          const innocent = S.case && Array.isArray(S.case.suspects) ? S.case.suspects.filter(x => x !== S.case.culprit && !S.hints.includes(x)) : [];
          if (S.hints.length >= 1 || !innocent.length) { await reward(false, 'biscuit', Q.done); return; }
          const well = await riddle(mine, '🐸', Q.open, null, 'A side quest!');
          if (!live(mine)) return;
          const not = innocent[Math.floor(Math.random() * innocent.length)];
          S.hints.push(not);
          keep();
          const who = not === 'robodad' ? 'RoboDad' : friendNameOf(not);
          await reward(well, '', fill(well ? Q.well : Q.fair, { suspect: who }));
          return;
        }
        if (kind === 'puppy') {
          const well = await riddle(mine, '🐶', Q.open, null, 'A side quest!');
          if (!live(mine)) return;
          const back = S.lost.shift();
          if (back) { if (back.kind === 'item') give(back.id); else giveHat(back.id); keep(); await reward(well, '', fill(Q.back, { thing: nameOfThing(back).toLowerCase() })); }
          else await reward(well, 'biscuit', Q.gift);
          return;
        }
        if (kind === 'well') {
          const finds = B.HAPPEN.find.filter(f => !has(f.item));
          const got = (finds.length ? finds : B.HAPPEN.find)[Math.floor(Math.random() * (finds.length || B.HAPPEN.find.length))];
          await reward(true, got.item, Q.open + ' ' + got.say);
          return;
        }
        if (kind === 'picnic') {
          if (has('biscuit')) { useUp('biscuit'); await reward(true, 'honey', Q.shared); return; }
          await riddle(mine, '🐜', Q.open, null, 'A side quest!');
          if (live(mine)) await reward(false, 'honey', Q.fair);
          return;
        }
        if (kind === 'swap') {
          if (has('acorn')) { useUp('acorn'); await reward(true, 'key', Q.swapped); return; }
          await riddle(mine, '🐿️', Q.open, countRiddle('acorns', '🌰'), 'A side quest!');
          if (live(mine)) await reward(false, 'biscuit', Q.fair);
          return;
        }
        if (kind === 'sock') {
          if (has('sock')) { useUp('sock'); await reward(true, 'ticket', Q.given); return; }
          await card(mine, '🤖', Q.open, 'Hmm ›');
          if (live(mine)) await reward(false, 'biscuit', Q.fair);
        }
      }
      const friendNameOf = id => friendName(id);
      /** RoboDad, boasting. He lets his clue slip all the same. */
      async function robodad(mine) {
        const R = ch.robodad;
        const box = overlay(`<div class="qx-card qx-robo"><canvas width="240" height="240" aria-hidden="true"></canvas>
            <div class="qx-robo-said"><b>RoboDad</b><span></span></div><div class="qx-row"></div></div>`, 'qx-dim');
        const pic = box.querySelector('canvas'), pen = pic.getContext('2d'), began = performance.now();
        const loop = now => { if (!pic.isConnected) return; pen.clearRect(0, 0, 240, 240); drawRobo(pen, 120, 232, 200, (now - began) / 1000); requestAnimationFrame(loop); };
        requestAnimationFrame(loop);
        const say = async (value, robot) => {                 // (a line as it stands now, shown on his card as it is said)
          const said = vary(typeof value === 'string' ? value : text(value));
          if (!said) return;
          box.querySelector('.qx-robo-said b').textContent = robot ? 'RoboDad' : 'Professor Sasquatch';
          box.querySelector('.qx-robo-said span').textContent = shown(said);
          if (robot) await friendTalk('robodad', said); else await talk(said);
        };
        aheadSaid([text(R.prof)]);
        for (const one of textsOf(R.lines)) { if (!live(mine)) return; await say(one, true); }
        if (!live(mine)) return;
        await say(text(R.prof), false);
        if (!live(mine)) return;
        await say(text(R.slip), true);
        if (!live(mine)) return;
        S.done[`${ch.id}-robodad`] = true; keep();
        const clue = clueFrom('robodad');
        if (clue) { box.hidden = true; await showClue(clue, mine); box.hidden = false; }
        if (!live(mine)) return;
        await say(text(R.bye), true);
        box.remove();
      }

      // ---- a stage at one of the sites: a little story of its own ----
      /** The text of a line in this chapter, as it stands for this agent now. */
      const text = value => pickText(value, S, ch);
      /** Lines said one after another (a prologue's brief, RoboDad's lines): each its own line, as it stands now. */
      const textsOf = list => (Array.isArray(list) ? list : (list == null ? [] : [list])).map(t => text(t)).filter(Boolean);
      async function adventure(siteId) {
        const info = siteState(S, ch, siteId);
        if (info.state !== 'open' || !info.stage) return map();
        const st = info.stage, where = ch.stops[siteId] || ch.stops[ch.home];
        const friend = st.friend !== undefined ? st.friend : (where.friend || '');
        S.part = siteId; keep();
        const keyOf = step => KEYS.step(ch, siteId, st, step.id);
        const open = st.steps.find(x => !S.done[keyOf(x)]);
        const begun = st.steps.some(x => S.done[keyOf(x)]);
        const elsewhere = st.arriveScene && open && open.scene ? st.arriveScene : null;
        const arrive = text(elsewhere || !begun || !st.arriveLater ? st.arrive : st.arriveLater) || line('arrive');
        const look = { friend, look: 'silhouette', peek: 0 };
        let mine = scenePage({ stop: siteId, place: true, text: arrive, scene: Object.assign({}, look, elsewhere || {}) });
        aheadSaid([arrive].concat(st.steps.flatMap(x => [text(x.before), text(x.after), x.who && x.who !== 'professor' ? '' : text(x.say), x.choice && (!x.choice.who || x.choice.who === 'professor') ? text(x.choice.ask) : '']),
          st.meet ? [text(st.meet.peek)] : []));       // (the professor's own lines: the recorded voice makes them while the stage begins)
        await talk(arrive);
        if (!live(mine)) return;
        const nextScene = step => { const nx = st.steps.slice(st.steps.indexOf(step) + 1).find(x => !S.done[keyOf(x)]); return nx && nx.scene ? nx.scene : {}; };
        for (const step of st.steps) {
          const key = keyOf(step);
          if (S.done[key]) continue;
          if (step.if !== undefined && !holds(step.if, S, ch)) { S.done[key] = true; keep(); continue; }      // (a step on another path)
          mine = await playStep(step, key, siteId, look, mine, nextScene);
          if (!mine) return;
        }
        if (st.meet) return meet(siteId, st);
        return stageEnd(siteId, st, mine);
      }
      /** A step's thing given (`give`) and thing taken away (`take`: gone, if the agent still has it). */
      const giveTake = step => {
        if (step.give && B.ITEMS[step.give]) give(step.give);
        if (step.take && has(step.take)) useUp(step.take);
      };
      /** One step of a stage. Resolves with the page it ends on, or null once the player has gone. */
      async function playStep(step, key, siteId, look, mine, nextScene) {
        const done = () => { S.done[key] = true; setFlags(S, ch, step.sets); keep(); };
        if (step.mini) return challengeStep(step, key, siteId, look, mine, nextScene);
        if (step.clue) {                                  // a clue of the case, from where the chapter says
          await showClue(clueFrom(step.clue), mine);
          if (!live(mine)) return null;
          giveTake(step);
          done();
          return mine;
        }
        const said = text(step.say) || text(step.narrate);
        const by = step.say && step.who && step.who !== 'professor' && step.who !== 'storyteller' ? step.who : '';     // (one of the cast, or a figure)
        if (said || step.give || step.take || step.sets) {     // a line, a thing given or taken, or a flag set
          const sayer = by ? { friend: by, look: 'portrait', peek: 1 } : {};
          mine = scenePage({ stop: siteId, place: true, text: by ? '' : said, scene: Object.assign({}, look, sayer, step.scene || {}) });
          giveTake(step);
          if (said) {
            ctx.stage.querySelector('.qx-foot').innerHTML = onward();
            if (by) await friendTalk(by, said);
            else if ((step.narrate && !step.say) || step.who === 'storyteller') await narrate(said); else await talk(said);
            if (!live(mine)) return null;
            done();
            await tapped(ctx.stage, mine);
            return live(mine) ? mine : null;
          }
          done();
          return mine;
        }
        const kind = step.choice ? 'choice' : (step.encounter ? 'encounter' : '');
        if (kind === 'choice' && typeof choose === 'function') return choose(step, key, siteId, look, mine);
        if (kind === 'encounter' && typeof encounter === 'function') return encounter(step, key, siteId, look, mine);
        done();                                           // a step this expedition does not know: never a dead end
        return mine;
      }
      /** A challenge step: its words before, the challenge, its words after. */
      async function challengeStep(step, key, siteId, look, mine, nextScene) {
        if (!ctx.stage.querySelector('.qx-scene-page')) mine = scenePage({ stop: siteId, place: true, text: text(step.before), scene: Object.assign({}, look, step.scene || {}) });
        ctx.stage.querySelector('.qx-foot').innerHTML = onward("Let's go! ›") + (has('ticket') ? '<button type="button" class="qg-again" data-go="skip">🎟️ Skip it with your ticket</button>' : '');
        talk(text(step.before));
        const how = await tapped(ctx.stage, mine);
        if (!live(mine)) return null;
        if (how === 'skip' && has('ticket')) {                       // the fast track: no stars, a little experience
          useUp('ticket');
          S.done[key] = true;
          setFlags(S, ch, step.sets);
          gain(B.XP.helped);
          keep();
          giveTake(step);
          const said = used('ticket');
          mine = scenePage({ stop: siteId, place: true, text: said, scene: Object.assign({}, look, { heroMove: 'hop' }, nextScene(step)) });
          ctx.sound(true);
          await narrate(said);
          return live(mine) ? mine : null;
        }
        const result = await challenge(step, siteId);
        if (!result || !result.done) return null;
        S.done[key] = true;
        setFlags(S, ch, step.sets);
        giveTake(step);
        gain(result.first ? B.XP.first : B.XP.helped);
        pay(key, result);
        keep();
        const after = text(step.after);
        mine = scenePage({ stop: siteId, place: true, text: after, scene: Object.assign({}, look, { heroMove: 'hop' }, nextScene(step)) });
        if ((Number(result.score) || 0) < MISSED) { await raccoon(mine); if (!live(mine)) return null; }   // too many misses: the raccoon, on the page that is up
        ctx.stage.querySelector('.qx-foot').innerHTML = onward();
        await talk(after);
        if (!live(mine)) return null;
        await celebrate(mine);
        if (!live(mine)) return null;
        await tapped(ctx.stage, mine);
        return live(mine) ? mine : null;
      }
      // ---- the cast: a card the first time each is met, a line afterwards ----
      const castEntry = id => { try { const F = Friends(); return F && F.byId ? F.byId(id) : null; } catch (e) { return null; } };
      const lowerThe = t => String(t || '').replace(/^The /, 'the ');
      /** A place in the middle of a sentence: 'The forests of North America' -> 'the forests of North America' (a name keeps its capital). */
      const placeIn = t => String(t || '').replace(/^(The|Outer|Deep|Dark|High|Remote|Rivers|Lakes|Forests|Swamps|Mountains|Woods|Caves|Wetlands|Rainforests|Jungles|Deserts|Islands)\b/, w => w.toLowerCase());
      /** Who it is, where it is said to be found, when it was first reported, and a fact: in a few short lines. */
      function cardLines(f) {
        if (Array.isArray(f.explain) && f.explain.length) return f.explain.slice(0, 4).map(t => vary(t));
        // the cast's own three lines (who, where, when), then a fact; each may be written with its choices in it
        const about = Array.isArray(f.about) ? f.about : (typeof f.about === 'string' ? f.about.split(/(?<=[.!?])\s+/) : []);
        if (about.length) return about.slice(0, 3).concat(f.fact ? [f.fact] : []).map(t => vary(t)).filter(Boolean);
        const out = [];
        const name = f.short ? f.short.charAt(0).toUpperCase() + f.short.slice(1) : (f.name || f.id);      // (a name with an accent is shown, never said)
        if (f.where) out.push(`${name} ${many(f.id) ? 'are' : 'is'} said to live in ${placeIn(f.where)}.`);
        if (Array.isArray(f.history) && f.history[0]) out.push(f.history[0]);
        if (f.fact) out.push(f.fact);
        return out.filter(Boolean).slice(0, 3);
      }
      /** The first time one of the cast is met: its card, shown and said. Later: a line to remind. Resolves once read. */
      async function meetCast(id, mine) {
        const f = castEntry(id);
        if (!f || !live(mine)) return;
        if (S.met.includes(id)) {
          await narrate(fill(line('castAgain'), { who: lowerThe(f.short || f.name), where: placeIn(f.where || 'far away') }));
          return;
        }
        S.met.push(id); keep();
        const lines = cardLines(f);
        const first = f.first ? `first reported ${/^[A-Z][a-z]/.test(f.first) ? f.first.charAt(0).toLowerCase() + f.first.slice(1) : f.first}` : '';
        const box = overlay(`<div class="qg-cc-visit-card qx-cast-card"><div class="qg-cc-visit-head"><canvas class="qg-cc-visit-pic" width="280" height="280" aria-hidden="true"></canvas>
            <div><small>${esc(f.temper && f.temper !== 'kind' ? 'Who is this?' : 'A friend of the professor\'s')}</small><b>${esc(f.name || f.short)}</b><span>${esc([f.where, first].filter(Boolean).join(' · '))}</span></div></div>
            <div class="qg-cc-visit-text">${lines.map((l, k) => `<span data-line="${k}">${esc(l)}</span>`).join(' ')}</div>
            <div class="qx-row"><button type="button" class="quiz-big" data-go="ok">Onward ›</button></div></div>`, 'qx-dim');
        const pic = box.querySelector('canvas'), began = Date.now();
        const loop = () => { if (!pic.isConnected) return; try { Friends().portrait(pic, id, (Date.now() - began) / 1000); } catch (e) { return; } requestAnimationFrame(loop); };
        loop();
        let k = 0;
        await readThenTap(box, mine, lines, async text => {
          box.querySelectorAll('[data-line]').forEach(el => el.classList.toggle('now', Number(el.dataset.line) === k));
          k += 1;
          return talk(text, { patient: true });
        });
        box.remove();
      }

      /** Big picture buttons in the page's foot; a child who does not read yet hears each one, lit as it is said.
       *  Resolves with the index tapped. `off` (a word of why) for one that cannot be taken. */
      function pickOne(items, mine, read) {
        const foot = ctx.stage.querySelector('.qx-foot');
        foot.innerHTML = `<div class="qx-picks n${items.length}">${items.map((x, i) => (x.off
          ? `<span class="qx-pick off" data-off="${i}"><i aria-hidden="true">${esc(x.icon || '🔒')}</i><b>${esc(x.label)}</b><small>${esc(x.off)}</small></span>`
          : `<button type="button" class="qx-pick" data-pick="${i}"><i aria-hidden="true">${esc(x.icon || '⭐')}</i><b>${esc(x.label)}</b></button>`)).join('')}</div>`;
        let picked = false;
        const chosen = new Promise(resolve => {
          foot.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
            if (picked || !live(mine)) return;
            picked = true; ctx.pop();
            if (window.Speak) Speak.stop();
            const it = items[Number(b.dataset.pick)];        // (chosen: nothing left to tap under what comes next, a new level's card or a line)
            foot.innerHTML = `<div class="qx-picked"><i aria-hidden="true">${esc(it.icon || '⭐')}</i><b>${esc(it.label)}</b></div>`;
            resolve(Number(b.dataset.pick));
          }));
        });
        if (read) (async () => {                          // each one read out, lit as it is said
          for (const el of foot.querySelectorAll('.qx-pick')) {
            if (picked || !live(mine)) return;
            el.classList.add('qg-saying');
            const said = await castSay('storyteller', items[Number(el.dataset.pick || el.dataset.off)].say || items[Number(el.dataset.pick || el.dataset.off)].label);      // (the question stays in the bubble)
            el.classList.remove('qg-saying');
            if (!said) return;
          }
        })();
        return chosen;
      }
      const reads = () => levelFor('letters') >= 7;      // (a reader reads the buttons; the others hear them)

      /** A choice: what was chosen is kept, and the story turns on it. */
      async function choose(step, key, siteId, look, mine) {
        const C = step.choice || {};
        const ask = vary(text(C.ask) || line('choose'));
        const asker = C.who && C.who !== 'professor' && C.who !== 'storyteller' ? C.who : '';      // (one of the cast, or a figure, asks: in the scene, in their own bubble)
        mine = scenePage({ stop: siteId, place: true, text: asker ? '' : ask, scene: Object.assign({}, look, asker ? { friend: asker, look: 'portrait', peek: 1 } : {}, step.scene || {}) });
        const opts = (C.options || []).map(o => {
          const open = o.needs === undefined || holds(o.needs, S, ch);
          const label = vary(text(o.label));
          return { o, icon: o.icon, label, say: label, off: open ? '' : vary(text(o.hint) || line('notYet')) };
        });
        const asking = asker ? friendTalk(asker, ask) : (C.who === 'storyteller' ? narrate(ask) : talk(ask));
        await asking;
        if (!live(mine)) return null;
        const at = await pickOne(opts, mine, !reads());
        if (!live(mine)) return null;
        const o = opts[at].o;
        S.flags[KEYS.flag(ch, step.id)] = o.id;
        setFlags(S, ch, o.sets);
        setFlags(S, ch, step.sets);
        if (o.give && B.ITEMS[o.give]) give(o.give);
        if (o.take) useUp(o.take);
        gain(o.gain || B.XP.choice);
        S.done[key] = true;
        keep();
        const reply = text(o.say);
        if (reply) {
          ctx.stage.querySelector('.qx-foot').innerHTML = onward();
          await narrate(reply);
          if (!live(mine)) return null;
          await tapped(ctx.stage, mine);
        }
        return live(mine) ? mine : null;
      }

      /** An encounter: one of the cast in the way, in trouble or up to mischief, and its ways out. */
      async function encounter(step, key, siteId, look, mine) {
        const E = step.encounter || {}, who = E.who;
        const f = castEntry(who), whoName = who === 'raccoon' ? 'the raccoon' : (who === 'robodad' ? 'RoboDad' : friendName(who, true));
        const intro = vary(text(E.intro) || fill(line('encounter'), { who: whoName }));
        mine = scenePage({ stop: siteId, place: true, text: intro, scene: Object.assign({}, look, { friend: who, look: 'portrait', peek: 1 }, step.scene || {}) });
        if (f) await meetCast(who, mine);
        if (!live(mine)) return null;
        await narrate(intro);
        if (!live(mine)) return null;
        if (E.says) { await friendTalk(who, text(E.says)); if (!live(mine)) return null; }
        const ways = waysOf(E, S, ch);
        const items = ways.map(x => {
          const w = x.way, it = w.item ? B.ITEMS[w.item] || {} : null;
          const helper = x.helper ? friendName(x.helper, true) : (x.kind === 'trait' ? 'A friend' : '');      // (greyed: nobody along can)
          const label = vary(fill(text(w.label), { friend: helper, item: it ? (it.name || '').toLowerCase() : '' }));
          const off = x.ok ? '' : vary(text(w.hint) || (x.kind === 'trait' ? (B.WANT[w.trait] || line('notYet'))
            : (x.kind === 'friend' ? fill(line('wantFriend'), { friend: friendName(w.friend, true) }) : (x.kind === 'item' ? fill(line('wantItem'), { item: (it.name || w.item).toLowerCase() }) : line('notYet')))));
          return { x, icon: w.icon || (it ? it.icon : { trait: '⭐', friend: '⭐', learn: '🧠', kind: '💗' }[x.kind]), label, say: label, off };
        });
        let outcome = null, way = null;
        while (!outcome) {
          const at = await pickOne(items, mine, !reads());
          if (!live(mine)) return null;
          way = items[at].x;
          const w = way.way, helper = way.helper ? friendName(way.helper, true) : '';
          if (way.kind === 'item' && !(B.ITEMS[w.item] || {}).keep) useUp(w.item);
          if (w.mini) {                                   // a learning challenge
            if (w.before) { await talk(text(w.before)); if (!live(mine)) return null; }
            const result = await challenge({ mini: w.mini, subject: w.subject || 'numbers', data: w.data || {}, scene: step.scene }, siteId);
            if (!result || !result.done) return null;
            gain(result.first ? B.XP.first : B.XP.helped);
            pay(`${key}-${w.mini}`, result);
            mine = scenePage({ stop: siteId, place: true, text: '', scene: Object.assign({}, look, { friend: who, look: 'portrait', peek: 1 }, step.scene || {}) });
          }
          const said = fill(text(w.say), { friend: helper });
          if (said) { await narrate(said); if (!live(mine)) return null; }
          outcome = (E.outcomes || {})[w.then] || {};
        }
        S.flags[KEYS.flag(ch, step.id)] = way.way.then || 'done';
        setFlags(S, ch, outcome.sets);
        setFlags(S, ch, step.sets);
        if (outcome.give && B.ITEMS[outcome.give]) give(outcome.give);
        if (outcome.joins && who && !S.friends.includes(who) && !(f && f.temper === 'wild')) S.friends.push(who);
        gain(outcome.gain || B.XP.encounter);
        S.done[key] = true;
        keep();
        const after = text(outcome.say);
        if (after) {
          if (scene && outcome.dance) scene.set({ dance: true });
          await narrate(after);
          if (!live(mine)) return null;
        }
        if (outcome.clue) { await showClue(clueFrom(outcome.clue), mine); if (!live(mine)) return null; }
        ctx.sound(true);
        await celebrate(mine);
        if (!live(mine)) return null;
        ctx.stage.querySelector('.qx-foot').innerHTML = onward();
        await tapped(ctx.stage, mine);
        return live(mine) ? mine : null;
      }

      /** A stage without a friend to meet is done: its last words, and back to the map. */
      async function stageEnd(siteId, st, mine) {
        S.done[KEYS.stage(ch, siteId, st)] = true;
        S.part = 'map';
        gain(B.XP.stage || B.XP.meet);
        keep();
        const bye = text(st.bye) || line('stageDone');
        if (!ctx.stage.querySelector('.qx-scene-page')) mine = scenePage({ stop: siteId, place: true, text: bye, scene: { heroMove: 'hop' } });
        await celebrate(mine);
        if (!live(mine)) return;
        const away = travelOf(st.travel);
        ctx.stage.querySelector('.qx-foot').innerHTML = onward(away ? away.button : '🗺️ To the map ›');
        talk(bye);
        await tapped(ctx.stage, mine);
        if (live(mine)) { if (away) travel(away.to); else map(); }
      }
      /** Where a stage's `travel` takes the agent when it ends (a teleporter, a ride home): 'home' (the clubhouse), or a site. */
      function travelOf(to) {
        if (!to) return null;
        const id = to === 'home' ? ch.home : to, s = ch.stops[id];
        return s && (id === ch.home || (ch.sites || {})[id]) ? { to: id, button: `${s.icon} To ${lowerThe(s.name)} ›` } : null;
      }
      /** Straight there, without the map or the dice: at the clubhouse, the finale once the case is ready; at a site,
       *  its stage that is open; otherwise the map, with the agent there. */
      async function travel(id) {
        S.here = id; keep();
        if (id === ch.home && S.part !== 'done' && finaleReady(S, ch)) return finale();
        if (id !== ch.home && siteState(S, ch, id).state === 'open') return adventure(id);
        return map();
      }
      /** A challenge: another game in miniature, in the box under the agent's head. */
      async function challenge(step, stop) {
        const mine = clear();
        const where = ch.stops[stop] || ch.stops[ch.home];
        ctx.stage.innerHTML = `<div class="qg-round qg-cc qx qx-mini-page">${headHtml(true)}<div class="qm-host"></div></div>`;
        head();
        const host = ctx.stage.querySelector('.qm-host');
        const fn = window.QuestMinis && window.QuestMinis[step.mini];
        const data = step.mini === 'whodunit' ? { case: S.case, hints: S.hints.slice() } : Object.assign({}, step.data || {});
        const o = {
          level: levelFor(step.subject || 'letters'), subject: step.subject || 'letters', player: who,
          say: text => talk(text), ahead: texts => aheadSaid(texts), sound: right => ctx.sound(right), pop: () => ctx.pop(),
          narrate: text => narrate(text), voice: (id, text) => castSay(id, text), vary: text => vary(text),
          alive: () => live(mine), rng: Math.random, levelOf: subject => levelFor(subject), friend: where.friend || '', hero: { name: name(), drawing: S.hero ? S.hero.drawing : null, hat: S.hero ? S.hero.hat : '' },
          place: (step.scene && step.scene.place) || where.place, when: (step.scene && step.scene.when) || where.when, data,
        };
        if (typeof fn !== 'function' || (step.mini === 'whodunit' && !S.case)) return stuck(host, mine);
        try {
          const result = await fn(host, o);
          if (!live(mine)) return { done: false };
          return result && result.done ? result : { done: false };
        } catch (e) {
          if (window.console) console.error('Cryptid Quest: a challenge stopped', step.mini, e);
          return live(mine) ? stuck(host, mine) : { done: false };
        }
      }
      /** A challenge that could not be played here: the professor waves the agent on (it is never a dead end). */
      async function stuck(host, mine) {
        const said = line('workshop');
        host.innerHTML = `<div class="qx-stuck"><div aria-hidden="true">🛠️</div><p>${esc(shown(said))}</p>
          <button type="button" class="quiz-big" data-go="on">Carry on ›</button></div>`;
        talk(said);
        await tapped(host, mine);
        return live(mine) ? { done: true, first: false, tries: 0, score: 50, skipped: true } : { done: false };
      }

      // ---- meeting a friend ----
      async function meet(stop, st) {
        const M = st.meet, where = ch.stops[stop] || ch.stops[ch.home];
        const friend = st.friend || where.friend, token = st.token !== undefined ? st.token : (st.id === 's1' ? where.token : '');
        const F = Friends(), fname = friendName(friend, true), joined = vary(joinsLine(friend));
        const peek = vary(text(M.peek));
        const mine = scenePage({ stop, place: true, text: peek, scene: { friend, look: 'silhouette', peek: 0.35 } });
        const deeds = shuffle(Object.keys(B.DEEDS)).filter(d => d !== M.favourite).slice(0, 3).concat([M.favourite]);
        const shown = shuffle(deeds);
        const mic = !!Hearing && !deaf;
        ctx.stage.querySelector('.qx-foot').innerHTML = `<div class="qx-deeds">${shown.map(d => `<button type="button" class="qx-deed" data-deed="${d}"><i aria-hidden="true">${B.DEEDS[d].icon}</i><b>${esc(B.DEEDS[d].label)}</b></button>`).join('')}
            ${mic ? '<button type="button" class="qx-deed mic" data-deed="mic"><i aria-hidden="true">🎤</i><b>Say what you do</b></button>' : ''}</div>`;
        if (mic) { try { fetch('/api/cryptid/warm', { method: 'POST' }).catch(() => null); } catch (e) { /* it answers by keywords */ } }
        aheadSaid([text(M.again), text(M.tell), text(M.token), text(st.bye) || text(M.bye), joined]);
        talk(peek + (mic ? ' ' + line('deed') : ''));
        const deed = await new Promise(resolve => {
          let listening = false;
          ctx.stage.querySelectorAll('[data-deed]').forEach(b => b.addEventListener('click', async () => {
            if (!live(mine) || listening) return;
            ctx.pop();
            if (b.dataset.deed !== 'mic') { b.classList.add('right'); resolve(b.dataset.deed); return; }
            listening = true;
            if (window.Speak) Speak.stop();
            b.classList.add('listening');
            const bub = ctx.stage.querySelector('.qx-talk .qg-cc-bubble span');
            if (bub) bub.textContent = '🎤 ' + line('listening');
            const heard = await listen(text => { if (bub) bub.textContent = '🎤 ' + text + '…'; });
            b.classList.remove('listening');
            listening = false;
            if (!live(mine)) return;
            if (heard === null) { deaf = true; b.remove(); talk(line('micOff')); return; }
            if (!heard) { talk(line('heardNone')); return; }
            if (bub) bub.textContent = '🎤 ' + heard;
            let pick = '';
            try {
              const said = await (await fetch('/api/quest/hear', { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ said: heard, choices: Object.keys(B.DEEDS).map(id => ({ id, label: B.DEEDS[id].label, words: B.DEEDS[id].words })) }) })).json();
              pick = said && B.DEEDS[said.pick] ? said.pick : '';
            } catch (e) { pick = ''; }
            if (live(mine)) resolve(pick || 'other');
          }));
        });
        if (!live(mine)) return;
        ctx.stage.querySelector('.qx-foot').innerHTML = '';
        if (scene) scene.set({ look: 'portrait', peek: 1 });
        const said = ((M.deeds && (M.deeds[deed] || M.deeds.other)) || []).map(t => text(t));      // [what you do, and what they say]
        await narrate(said[0]);
        if (!live(mine)) return;
        if (scene && (deed === 'dance' || deed === M.favourite)) scene.set({ dance: true });
        await friendTalk(friend, said[1]);
        if (!live(mine)) return;
        if (scene) scene.set({ dance: false });
        const bubble = ctx.stage.querySelector('.qx-says'); if (bubble) bubble.hidden = true;
        if (deed === M.favourite) { gain(B.XP.favourite); ctx.sound(true); await talk(favLine(friend)); }
        if (deed === 'snack' && has('biscuit')) { useUp('biscuit'); gain(B.XP.favourite); ctx.sound(true); await narrate(used(many(friend) ? 'biscuitMany' : 'biscuit', { friend: fname })); }
        if (castEntry(friend) && !S.met.includes(friend)) { await meetCast(friend, mine); if (!live(mine)) return; }      // (once it has shown itself: who it is)
        if (metBefore.includes(friend)) { await talk(text(M.again)); }
        if (!live(mine)) return;
        await talk(text(M.tell));
        if (!live(mine)) return;
        await showClue(clueFrom(friend), mine);
        if (!live(mine)) return;
        // the friend joins
        if (!S.friends.includes(friend)) S.friends.push(friend);
        give(token);
        S.done[KEYS.meet(ch, stop, st)] = true;
        S.done[KEYS.stage(ch, stop, st)] = true;
        S.part = 'map';
        gain(B.XP.meet);
        keep();
        const item = B.ITEMS[token];
        const box = overlay(`<div class="qx-card qx-joins"><canvas width="220" height="220" aria-hidden="true"></canvas>
            <div class="qx-joins-name">${esc(joined)}</div>
            ${item ? `<div class="qx-joins-gift"><span aria-hidden="true">${item.icon}</span>${esc(item.name)}</div>` : ''}
            <div class="qx-row"><button type="button" class="quiz-big" data-go="ok">Hooray! ›</button></div></div>`, 'qx-cheer');
        try { if (F) F.portrait(box.querySelector('canvas'), friend, 0.6); } catch (e) { /* no picture */ }
        if (window.QuizDex && QuizDex.sound) ctx.sound(true);
        await readThenTap(box, mine, [joined, text(M.token)].filter(Boolean));
        box.remove();
        if (!live(mine)) return;
        await celebrate(mine);
        if (!live(mine)) return;
        const away = travelOf(st.travel);
        ctx.stage.querySelector('.qx-foot').innerHTML = onward(away ? away.button : '🗺️ To the map ›');
        talk(text(st.bye) || text(M.bye));
        await tapped(ctx.stage, mine);
        if (live(mine)) { if (away) travel(away.to); else map(); }
      }
      /** A site whose stages are all done: it remembers what happened there (its own words, by what was chosen),
       *  or its friend says hello again. */
      async function visit(stop) {
        const where = ch.stops[stop] || {}, site = (ch.sites || {})[stop] || {};
        const hi = text(site.visit) || (where.friend ? line(many(where.friend) ? 'visitMany' : 'visit', { friend: friendName(where.friend, true) }) : line('visitQuiet'));
        const mine = scenePage({ stop, place: true, text: hi, scene: where.friend ? { friend: where.friend, look: 'portrait', peek: 1, dance: true } : {} });
        ctx.stage.querySelector('.qx-foot').innerHTML = onward('🗺️ To the map ›');
        narrate(hi);
        await tapped(ctx.stage, mine);
        if (live(mine)) map();
      }

      // ---- everybody back at the clubhouse: who did it? ----
      /** Everybody at the clubhouse: the chapter's party (friends won over, and the raccoon and RoboDad, who turn up anyway). */
      const partyOf = () => (ch.party ? ch.party.filter(f => f === 'robodad' || f === 'raccoon' || S.friends.includes(f))
        : S.friends.filter(f => ch.suspects.includes(f)).concat(['robodad']));
      async function finale() {
        const Fz = ch.finale;
        S.part = 'finale'; keep();
        let mine = scenePage({ stop: ch.home, place: true, text: fill(text(Fz.arrive), { name: name() }) });
        aheadSaid([fill(text(Fz.arrive), { name: name() }), text(Fz.whistle), text(Fz.whistleDone), text(Fz.think), fill(text(Fz.solved), { name: name() }), text(Fz.reward), text(Fz.party), text(Fz.tease)]);
        await talk(fill(text(Fz.arrive), { name: name() }));
        if (!live(mine)) return;
        const whistleKey = `${ch.id}-finale-whistle`, accuseKey = `${ch.id}-finale-accuse`;
        if (!S.done[whistleKey]) {
          ctx.stage.querySelector('.qx-foot').innerHTML = onward(ch.tuneButton || '🎵 The secret whistle ›') + (has('ticket') ? '<button type="button" class="qg-again" data-go="skip">🎟️ Skip it with your ticket</button>' : '');
          talk(text(Fz.whistle));
          const how = await tapped(ctx.stage, mine);
          if (!live(mine)) return;
          let result = null;
          if (how === 'skip' && has('ticket')) { useUp('ticket'); result = { done: true, first: false, tries: 0, score: 60, skipped: true }; ctx.sound(true); await narrate(used('ticket')); }
          else result = await challenge({ mini: 'tune', subject: 'world', data: { tune: ch.tune || 'whistle' } }, ch.home);
          if (!result || !result.done) return;
          S.done[whistleKey] = true;
          gain(result.first ? B.XP.first : B.XP.helped);
          if (!result.skipped) pay(whistleKey, result);
          keep();
          if ((Number(result.score) || 0) < MISSED) { mine = scenePage({ stop: ch.home, place: true, text: '' }); await raccoon(mine); if (!live(mine)) return; }
        }
        mine = scenePage({ stop: ch.home, place: true, text: text(Fz.whistleDone), scene: { party: partyOf() } });
        await talk(text(Fz.whistleDone));
        if (!live(mine)) return;
        await celebrate(mine);
        if (!live(mine)) return;
        ctx.stage.querySelector('.qx-foot').innerHTML = onward('🔎 Solve the case ›');
        talk(text(Fz.think));
        await tapped(ctx.stage, mine);
        if (!live(mine)) return;
        soundCase();
        const result = await challenge({ mini: 'whodunit', subject: 'letters' }, ch.home);
        if (!result || !result.done) return;
        S.done[accuseKey] = true;
        gain(result.first ? B.XP.solved : B.XP.solvedLater);
        pay(accuseKey, result);
        S.solved += 1;
        S.done[`solved-${ch.id}`] = true;
        S.part = 'done';
        const newHat = giveHat(ch.end.hat);
        give(ch.end.item);
        keep();
        theEnd(newHat);
      }
      async function theEnd(newHat) {
        const Fz = ch.finale;
        const mine = scenePage({ stop: ch.home, place: true, text: fill(text(Fz.solved), { name: name() }), scene: { party: partyOf(), dance: true, heroMove: 'hop' } });
        overlay('<div class="qx-stamp" aria-hidden="true">CASE CLOSED</div>', 'qx-stamp-box');
        ctx.sound(true);
        if (window.QuizDex) { try { QuizDex.sound(true); } catch (e) { /* the stamp is enough */ } }
        await talk(fill(text(Fz.solved), { name: name() }));
        if (!live(mine)) return;
        if (newHat) {
          const box = overlay(`<div class="qx-card qx-level"><div class="qx-level-n">🔎 ${esc(B.HATS[ch.end.hat].name)}</div><canvas class="qx-hat-big" width="200" height="140"></canvas>
              <div class="qx-row"><button type="button" class="quiz-big" data-go="wear">🎩 Wear it</button><button type="button" class="qg-again" data-go="ok">Later</button></div></div>`, 'qx-cheer');
          drawHatOn(box.querySelector('canvas'), ch.end.hat);
          talk(text(Fz.reward));
          const go = await tapped(box, mine);
          if (go === 'wear' && S.hero) { S.hero.hat = ch.end.hat; keep(); if (scene) scene.set({ hat: ch.end.hat }); head(); }
          box.remove();
        }
        if (!live(mine)) return;
        await celebrate(mine);
        if (!live(mine)) return;
        await talk(text(Fz.party));
        if (!live(mine)) return;
        const stamp = ctx.stage.querySelector('.qx-stamp-box'); if (stamp) stamp.remove();
        const up = nextCh();
        ctx.stage.querySelector('.qx-foot').innerHTML = `<div class="qx-end">
            <div class="qx-end-title">Chapter ${ch.n} complete</div><div class="qx-end-name">${esc(ch.title)}</div>
            <div class="qx-row">${up ? `<button type="button" class="quiz-big" data-go="next">🚀 Chapter ${up.n} ›</button><button type="button" class="qg-again" data-go="home">🏡 The start</button>`
              : '<button type="button" class="quiz-big" data-go="home">🏡 The start</button>'}<button type="button" class="qg-again" data-go="again">🔁 Solve it again</button></div></div>`;
        talk(text(Fz.tease));
        const go = await tapped(ctx.stage, mine);
        if (!live(mine)) return;
        if (go === 'next' && up) return startChapter(up.n);
        if (go === 'again') { againCase(); return prologue(); }
        home();
      }

      // ---- the backpack: hats, things, and the notebook ----
      async function backpack(back, tab) {
        const mine = clear();
        const open = tab || 'hats';
        const found = (S.case ? S.clues.map(id => S.case.clues.find(k => k.id === id)).filter(Boolean) : [])
          .concat(S.hints.map(h => ({ id: 'hint-' + h, icon: '🐸', text: `The fortune telling frog said it was not ${h === 'robodad' ? 'RoboDad' : friendNameOf(h)}.` })));
        ctx.stage.innerHTML = `<div class="qg-round qg-cc qx qx-pack">
            ${headHtml(false)}
            <div class="qx-tabs" role="tablist">
              <button type="button" role="tab" data-tab="hats" class="${open === 'hats' ? 'on' : ''}">🎩 Hats <small>${S.hats.length}</small></button>
              <button type="button" role="tab" data-tab="things" class="${open === 'things' ? 'on' : ''}">🎒 Things <small>${S.items.length}</small></button>
              <button type="button" role="tab" data-tab="notes" class="${open === 'notes' ? 'on' : ''}">📓 Clues <small>${found.length}</small></button>
            </div>
            <div class="qx-pack-body">
              ${open === 'hats' ? `<div class="qx-pack-me"><canvas width="260" height="260" aria-hidden="true"></canvas></div><div class="qx-hat-grid">${Object.keys(B.HATS).map(h => S.hats.includes(h)
                ? `<button type="button" class="qx-hat ${S.hero && S.hero.hat === h ? 'on' : ''}" data-hat="${h}"><canvas width="120" height="86"></canvas><b>${esc(B.HATS[h].name)}</b></button>`
                : '<div class="qx-hat secret" aria-hidden="true"><span>?</span></div>').join('')}</div>` : ''}
              ${open === 'things' ? `<div class="qx-thing-grid">${S.items.map(i => B.ITEMS[i] ? `<button type="button" class="qx-thing ${B.ITEMS[i].use ? 'useful' : ''}" data-item="${i}"><span aria-hidden="true">${B.ITEMS[i].icon}</span><b>${esc(B.ITEMS[i].name)}</b>${B.ITEMS[i].use ? `<small>${esc(B.ITEMS[i].use)}</small>` : ''}</button>` : '').join('') || '<p class="qx-empty">Nothing yet.</p>'}</div>` : ''}
              ${open === 'notes' ? `<div class="qx-notes">${found.map(k => `<button type="button" class="qx-note" data-clue="${esc(k.id)}"><span aria-hidden="true">${esc(k.icon || '🔎')}</span><b>${esc(k.text)}</b></button>`).join('') || '<p class="qx-empty">No clues yet. A good detective keeps their eyes open!</p>'}</div>` : ''}
            </div>
            ${talkHtml(open === 'notes' ? line('notebook') : line('backpack'), true)}
            <div class="qg-foot qx-foot"><button type="button" class="quiz-big" data-go="back">‹ Back</button></div>
          </div>`;
        head();
        ctx.stage.querySelectorAll('[data-hat]').forEach(b => drawHatOn(b.querySelector('canvas'), b.dataset.hat));
        let stopHero = heroOn(ctx.stage.querySelector('.qx-pack-me canvas'), undefined, 'float');
        ctx.stage.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { if (live(mine)) { ctx.pop(); backpack(back, b.dataset.tab); } }));
        ctx.stage.querySelectorAll('[data-hat]').forEach(b => b.addEventListener('click', () => {
          if (!live(mine) || !S.hero) return;
          ctx.pop();
          S.hero.hat = b.dataset.hat; keep();
          ctx.stage.querySelectorAll('[data-hat]').forEach(o => o.classList.toggle('on', o === b));
          if (stopHero) stopHero();
          stopHero = heroOn(ctx.stage.querySelector('.qx-pack-me canvas'), undefined, 'float');
          head();
          talk(text(B.HATS[b.dataset.hat].say));
        }));
        ctx.stage.querySelectorAll('[data-item]').forEach(b => b.addEventListener('click', () => { if (live(mine)) { ctx.pop(); talk(text(B.ITEMS[b.dataset.item].say)); } }));
        ctx.stage.querySelectorAll('[data-clue]').forEach(b => b.addEventListener('click', () => { if (live(mine)) { ctx.pop(); talk(b.querySelector('b').textContent); } }));
        talk(open === 'notes' ? line('notebook') : line('backpack'));
        await tapped(ctx.stage, mine);
        if (live(mine)) (back || map)();
      }

      // ---- the clubhouse wall: every agent of the Society on this box ----
      async function clubhouse(back) {
        const mine = clear();
        ctx.stage.innerHTML = `<div class="qg-round qg-cc qx qx-club">
            <div class="qg-cc-title"><span aria-hidden="true">🏡</span> The Clubhouse</div>
            <div class="qx-agents"><p class="qx-empty">Looking…</p></div>
            ${talkHtml(line('clubhouse'), true)}
            <div class="qg-foot qx-foot"><button type="button" class="quiz-big" data-go="back">‹ Back</button></div>
          </div>`;
        talk(line('clubhouse'));
        fetch('/api/quest/agents').then(r => r.json()).then(d => {
          if (!live(mine)) return;
          const agents = (d && Array.isArray(d.agents) ? d.agents : []).slice(0, 8);
          const box = ctx.stage.querySelector('.qx-agents');
          if (!agents.length) { box.innerHTML = '<p class="qx-empty">No field agents yet. Be the first!</p>'; return; }
          box.innerHTML = agents.map((a, i) => `<div class="qx-agent-card"><canvas width="160" height="160" data-n="${i}" aria-hidden="true"></canvas>
              <b>${esc(a.hero && a.hero.name)}</b><small>${esc(a.name || 'A young assistant')}</small>
              <span>Level ${Number(a.level) || 1}${a.solved ? ` · 🏆 ${Number(a.solved)}` : ''}</span>
              <span class="qx-agent-friends">${(a.friends || []).slice(0, 6).map(f => `<canvas width="56" height="56" data-friend="${esc(f)}" aria-hidden="true"></canvas>`).join('')}</span></div>`).join('');
          box.querySelectorAll('canvas[data-n]').forEach(cv => {
            const a = agents[Number(cv.dataset.n)];
            if (!a || !a.hero) return;
            const pic = heroArt(a.hero.drawing);
            const c = cv.getContext('2d');
            paintHero(c, pic, a.hero.hat, 80, 156, 180, 0, '');
          });
          const F = Friends();
          box.querySelectorAll('canvas[data-friend]').forEach(cv => { try { if (F) F.portrait(cv, cv.dataset.friend, 0.4); } catch (e) { /* no picture */ } });
        }).catch(() => { const box = ctx.stage.querySelector('.qx-agents'); if (box && live(mine)) box.innerHTML = '<p class="qx-empty">The clubhouse is locked just now. Try again soon.</p>'; });
        await tapped(ctx.stage, mine);
        if (live(mine)) (back || home)();
      }

      // ---- off we go ----
      (async () => {
        const mine = page;
        ctx.stage.innerHTML = '<div class="qg-round qg-cc qx"><div class="qx-empty">🧭</div></div>';
        const [kept, met] = await Promise.all([
          load(),
          Friends() ? fetch('/api/cryptid/friends?who=' + encodeURIComponent(who)).then(r => r.json()).then(d => (Array.isArray(d.met) ? d.met : [])).catch(() => []) : Promise.resolve([]),
        ]);
        if (gone || mine !== page || !ctx.alive()) return;
        S = kept; metBefore = met;
        syncCh();
        art = S.hero ? heroArt(S.hero.drawing) : null;
        aheadChapter();
        home();
      })();
    },
  });

  return { fullSvg, newSave, fresh, nextStop, starsFor, heroArt, deckOf, routeOf, ROUTES, dayOf, castVoices,
    KEYS, stageDone, holds, pickText, siteState, finaleReady, setFlags, traitsOf, partyOf, partyWith, waysOf, checkChapter, dealCrime, hasChoices,
    MAP_KIT, mapArt, ownPlace, figureOf };
})();
if (typeof window !== 'undefined') window.Quest = Quest;
