/* OmniDex questbuild.js — Cryptid Quest's building challenges: a bridge for Bigfoot over the
 * creek (QuestMinis.bridge), the fair's lights for Mothman (QuestMinis.circuit), and the
 * Society's secret whistle (QuestMinis.tune).
 *
 * Chapter 2 plays two of them again somewhere new: the circuit as the Greys' signal beacon on the Glowing
 * Mountain (o.data.lights 'beacon'), and the tune as the alien song that calls the mothership
 * (o.data.tune 'mothership'). Without those, each plays as Chapter 1 has it.
 *
 * Each is one short challenge of the expedition. quest.js hands it a box to fill and what it
 * needs to know (`o`: the player's level for its subject, the professor's voice, the scene, the
 * agent's own drawing), and it answers once, when it is over:
 *   { done: true, first, tries, score }   or   { done: false } when the player has left.
 *
 * Nothing here is new physics, new electricity or new music. The bridge is Bridge Builder's world
 * (bridgephys.js: how a bridge holds and breaks, and how a line a finger drew is laid), the board
 * is Circuit Builder's (circuitsim.js: the electricity and the tasks; circuit.js draws it and
 * knows which peg a finger is on), and the whistle is Copy Cat's (tunes.js makes a phrase for a
 * level; tunebuilder.js sounds it). What is new is the story round them, a picture of where it is
 * happening (the creek in Cryptid Corner's forest with Bigfoot waiting on the bank, the fair with
 * its string of lights and Mothman, the treehouse with the agent), and the help.
 *
 * However hard a child finds it, a challenge always ends: after a few goes a sparkly Show me
 * button (✨) offers to show one that works, and a child who was shown has still finished, with a
 * lower score. A challenge stops everything it set going (frames, timers, sound) the moment the
 * player leaves the game.
 */
'use strict';
window.QuestMinis = window.QuestMinis || {};

const QuestBuild = (function () {
  'use strict';

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));
  const levelOf = level => clamp(3, 14, Math.round(Number(level) || 8));
  let pace = 1;                     // how long the help waits, as a share of its usual time (a check makes it short)
  const setPace = k => { pace = clamp(0.01, 10, Number(k) || 1); return pace; };

  /** Lines said in turn from a shuffled pile, never the same one twice running. */
  function deck(lines, rng) {
    let pile = [], last = null;
    return () => {
      if (!pile.length) {
        pile = lines.slice();
        for (let i = pile.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pile[i], pile[j]] = [pile[j], pile[i]]; }
        if (pile.length > 1 && pile[0] === last) pile.push(pile.shift());
      }
      last = pile.shift();
      return last;
    };
  }

  // ---- what every challenge shares ---------------------------------------------------------------
  /** One challenge as it runs: its box, its timers and frames, the line it shows and says, and its
   *  one end. `end(result)` stops everything; the player leaving the game ends it with { done: false }. */
  function session(host, o, kind) {
    const rng = typeof o.rng === 'function' ? o.rng : Math.random;
    const timers = new Set(), stops = [];
    let over = false, settle = null, said = '', watch = null;
    const done = new Promise(resolve => { settle = resolve; });
    const live = () => !over && host.isConnected && (typeof o.alive !== 'function' || !!o.alive());
    function end(result) {
      if (over) return;
      over = true;
      clearInterval(watch);
      timers.forEach(id => clearTimeout(id));
      timers.clear();
      stops.splice(0).forEach(fn => { try { fn(); } catch (e) { /* it had stopped already */ } });
      settle(result);
    }
    watch = setInterval(() => { if (!over && !live()) end({ done: false }); }, 250);
    const later = (ms, fn) => {
      const id = setTimeout(() => { timers.delete(id); if (live()) fn(); }, ms);
      timers.add(id);
      return id;
    };
    const nap = ms => new Promise(resolve => later(ms, resolve));          // (never resolves once it is over: what waits on it stops there)
    host.innerHTML = '';
    const root = document.createElement('div');
    root.className = 'qm-build qm-build-' + kind;
    host.appendChild(root);
    /** A line written with its choices in it ({a|b}), as it is said now: the Quest's own way (o.vary, so it matches what
     *  the voice made ahead), else one picked here. A line without choices is itself. */
    const realize = text => {
      if (typeof text !== 'string' || text.indexOf('{') < 0) return text;
      try { if (typeof o.vary === 'function') return o.vary(text); } catch (e) { /* picked here */ }
      try { if (window.Vary && window.Vary.pick) return window.Vary.pick(text, rng); } catch (e) { /* the first way */ }
      return text.replace(/\{([^{}|]*)(?:\|[^{}]*)?\}/g, '$1');
    };
    const show = text => { said = realize(text) || ''; const el = root.querySelector('.qm-build-say span'); if (el) el.textContent = said; };
    /** Shown, and said in the professor's voice: resolves when it has been said, or after `most` ms at the latest. */
    const tell = (text, most) => {
      text = realize(text);
      show(text);
      if (!text || typeof o.say !== 'function') return Promise.resolve(true);
      let saying;
      try { saying = Promise.resolve(o.say(text)); } catch (e) { saying = Promise.resolve(false); }
      return Promise.race([saying.catch(() => false), wait(most || 9000).then(() => false)]);
    };
    const sound = right => { try { if (typeof o.sound === 'function') o.sound(right); } catch (e) { /* silent */ } };
    const pop = () => { try { if (typeof o.pop === 'function') o.pop(); } catch (e) { /* silent */ } };
    const ahead = lines => { try { if (typeof o.ahead === 'function') o.ahead(lines.filter(Boolean)); } catch (e) { /* they are made when said */ } };
    const SAY_BAR = '<div class="qm-build-say"><span aria-live="polite"></span><button type="button" class="qm-build-again" aria-label="Say it again">🔊</button></div>';
    const wireSay = () => {
      const again = root.querySelector('.qm-build-again');
      if (again) again.addEventListener('click', () => { if (said) tell(said); });
    };
    return { o, rng, root, live, later, nap, end, done, tell, show, sound, pop, ahead, SAY_BAR, wireSay, onStop: fn => stops.push(fn), over: () => over };
  }

  /** A frame a screen refresh, for as long as the challenge lasts: draw(seconds since it began, now). */
  function animate(s, draw) {
    let frame = 0;
    const began = performance.now();
    const loop = now => {
      if (!s.live()) return;
      frame = requestAnimationFrame(loop);
      try { draw((now - began) / 1000, now); } catch (e) { /* one bad frame is not the end of the challenge */ }
    };
    frame = requestAnimationFrame(loop);
    s.onStop(() => cancelAnimationFrame(frame));
  }

  /** fn now, and whenever the element changes size. */
  function observe(s, el, fn) {
    fn();
    if (typeof ResizeObserver !== 'undefined') {
      const watcher = new ResizeObserver(() => fn());
      watcher.observe(el);
      s.onStop(() => watcher.disconnect());
    } else {
      window.addEventListener('resize', fn);
      s.onStop(() => window.removeEventListener('resize', fn));
    }
  }

  /** A canvas as big as the column has room for, at its own shape (never stretched): the room is the
   *  column's height less everything else in it (a place's picture counted at its least, `reserve`).
   *  Returns the fitting, to be done again when something else in the column changes size. */
  function contain(s, canvas, box, aspect, reserve) {
    const root = s.root;
    const fit = () => {
      const w = root.clientWidth, h = root.clientHeight;
      if (!(w > 0 && h > 0)) return;
      const gap = parseFloat(getComputedStyle(root).rowGap) || 0;
      const others = [...root.children].filter(el => el !== box && el.offsetParent !== null);
      const used = others.reduce((sum, el) => sum + gap + (el.classList.contains('qm-build-strip') ? (reserve || 0) : el.offsetHeight), 0);
      const room = Math.max(100, h - used);
      let cw = w, ch = w / aspect;
      if (ch > room) { ch = room; cw = room * aspect; }
      canvas.style.width = Math.floor(cw) + 'px';
      canvas.style.height = Math.floor(ch) + 'px';
      box.style.height = Math.floor(ch) + 'px';
    };
    observe(s, root, fit);
    return fit;
  }

  /** A canvas that fills its box, its dots as many as the screen's: draw in the box's own pixels (size.k is dots a pixel). */
  function filled(s, canvas, box) {
    const size = { w: 0, h: 0, k: 1 };
    observe(s, box, () => {
      const k = Math.min(2, window.devicePixelRatio || 1), w = box.clientWidth, h = box.clientHeight;
      if (!(w > 0 && h > 0)) return;
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      canvas.width = Math.round(w * k);
      canvas.height = Math.round(h * k);
      Object.assign(size, { w, h, k });
    });
    return size;
  }

  // a place from Cryptid Corner, painted once and then only copied (null where there is none to borrow)
  const borrowed = new Map();
  function backdrop(place, when) {
    const key = place + '|' + when;
    if (borrowed.has(key)) return borrowed.get(key);
    let sheet = null;
    try {
      const S = window.Cryptid && window.Cryptid.scene;
      if (S && typeof document !== 'undefined') {
        sheet = document.createElement('canvas');
        sheet.width = S.W; sheet.height = S.H;
        S.back(sheet.getContext('2d'), place, when);
      }
    } catch (e) { sheet = null; }
    if (borrowed.size > 6) borrowed.delete(borrowed.keys().next().value);
    borrowed.set(key, sheet);
    return sheet;
  }
  /** The borrowed place over the whole of a w x h picture, cut to fit (as a photograph is cropped), its
   *  middle `focus` of the way down. A plain sky where there is nothing to borrow. */
  function cover(c, sheet, w, h, focus) {
    if (!sheet) {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#2b4c7e'); g.addColorStop(1, '#6d8fbf');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      return;
    }
    let sw = sheet.width, sh = sw * h / w;
    if (sh > sheet.height) { sh = sheet.height; sw = sh * w / h; }
    const sx = (sheet.width - sw) / 2, sy = clamp(0, sheet.height - sh, sheet.height * focus - sh / 2);
    c.drawImage(sheet, sx, sy, sw, sh, 0, 0, w, h);
  }
  /** One of the professor's friends: the middle of its feet at x, feet; h tall. */
  function friend(c, id, x, feet, h, t, look) {
    try { if (window.CryptidFriends) return window.CryptidFriends.draw(c, id, x, feet, h, t, look); } catch (e) { /* the picture without it */ }
    return null;
  }
  /** The agent, as the player drew it: the middle of its feet at x, feet; size across. */
  function agent(c, hero, x, feet, size, t, kind) {
    if (!hero || !hero.drawing || !window.Doodle) return false;
    try {
      const d = window.Cryptid && window.Cryptid.fitDrawing ? window.Cryptid.fitDrawing(hero.drawing) : hero.drawing;
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 4;
      window.Doodle.paint(c, d, { at: [x - size / 2, feet - size * 0.88, size], kind: kind || 'float', t, free: true });
      c.restore();
      return true;
    } catch (e) { return false; }
  }

  // =============================================================================================
  // THE BRIDGE: the one over the creek has washed away, and Bigfoot needs to cross.
  // =============================================================================================
  const BW = 640, BH = 400;                                  // the creek, in Bridge Builder's own units
  const INK = { road: '#aeb6bf', wood: '#c08552' };          // as Bridge Builder draws them
  const WIDE = { road: 7, wood: 4.5 };
  const creek = (left, right, low, coins) => ({
    id: 'quest-creek', name: 'The Creek', deck: 190, gap: [left, right], water: 330,
    anchors: [[left, 190], [right, 190], [left, low], [right, low]], kinds: ['road', 'wood'], coins, par: coins,
  });
  /** The creek at a level: how wide, the coins there are, whether the idea is drawn from the start, and
   *  after how many splashes Show me is offered. Bigfoot is the same at every level (bridgephys.js:
   *  LOADS.bigfoot): a road alone never holds him, a road with wood from the low bolts always does. */
  function bridgeFor(level) {
    const L = levelOf(level);
    if (L <= 4) return { level: L, site: creek(250, 390, 250, 999), dashes: true, purse: false, helpAfter: 2, tip: 'small' };
    if (L <= 7) return { level: L, site: creek(230, 410, 250, 999), dashes: false, purse: false, helpAfter: 3, tip: 'props' };
    if (L <= 10) return { level: L, site: creek(200, 440, 262, 110), dashes: false, purse: true, helpAfter: 3, tip: 'wide' };
    return { level: L, site: creek(180, 460, 270, 88), dashes: false, purse: true, helpAfter: 3, tip: 'thrift' };
  }
  /** The bridge Show me builds: the idea, laid as a finger would lay it. It holds Bigfoot at every level (the tests cross it). */
  function shownBridge(site) {
    const P = window.BridgePhys, d = P.blank(site);
    P.idea(site).forEach(([kind, pts]) => P.tryLine(site, d, pts, kind));
    return d;
  }
  const bridgeScore = (tries, showed) => (showed ? 30 : ([100, 80, 65][Math.max(1, tries) - 1] || 50));
  const BRIDGE = {
    small: 'The bridge over the creek has washed away, and Bigfoot cannot get across. Draw along the dashes, then press Go!',
    props: 'The bridge over the creek has washed away. Build Bigfoot a new one: a road across, and wood from the bolts below to hold it up. Then press Go!',
    wide: 'The creek is wide here, and Bigfoot is no feather. Build a bridge that holds him, then press Go!',
    thrift: 'A wide creek, a heavy Bigfoot, and only a few coins. Build a bridge that holds him without spending too much, then press Go!',
    noroad: 'There is no road yet. Pick Road, and draw it from one bank to the other.',
    here: 'Here comes Bigfoot!',
    crossed: ['Bravo! Bigfoot crossed without getting a single toe wet.', 'Marvellous! Bigfoot is safely across, and he looks terribly pleased.',
      'Good heavens, what a bridge! Bigfoot strolled right over it.'],
    broke: ['Splash! The bridge broke, and Bigfoot is soaked. He is laughing, though. Make it stronger where it turned red.',
      'Oh dear, a very soggy Bigfoot! Where the bridge turned red, it needs more holding up.'],
    short: 'Splash! The road does not reach all the way across. Draw it from one bank to the other.',
    stuck: 'Bigfoot is stuck. Make the road smoother.',
    offer: 'Shall I show you a bridge that works? Tap the sparkly button.',
    showing: 'Like this: a road across, and wood from the bolts below to hold it up.',
    idea: 'One idea, in dashes. Draw over them.',
    coins: 'Not enough coins for that. Rub something out, or build less.',
  };

  /** The creek, and on it either a bridge being built (`design`) or one being crossed (`world`). S: canvas dots across. */
  function paintCreek(c, S, site, o) {
    const P = window.BridgePhys, k = S / BW, t = o.t || 0, [left, right] = site.gap, deck = site.deck, high = P.rightOf(site);
    c.setTransform(k, 0, 0, k, 0, 0);
    c.globalAlpha = 1; c.setLineDash([]);
    // the forest behind: Cryptid Corner's own, its ground where the banks are
    if (o.back) {
      const h = BW * o.back.height / o.back.width, ground = h * (((window.Cryptid || {}).scene || {}).GROUND || 0.76);
      c.drawImage(o.back, 0, deck + 6 - ground, BW, h);
    } else {
      const g = c.createLinearGradient(0, 0, 0, BH);
      g.addColorStop(0, '#7ec8f2'); g.addColorStop(1, '#d8f0ff');
      c.fillStyle = g; c.fillRect(0, 0, BW, BH);
    }
    // the creek's bed, darker the deeper it goes
    const bed = c.createLinearGradient(0, deck, 0, site.water);
    bed.addColorStop(0, '#5b4a3a'); bed.addColorStop(1, '#2c241d');
    c.fillStyle = bed; c.fillRect(left - 24, deck - 2, right - left + 48, site.water - deck + 24);
    // the water, moving a little
    c.fillStyle = '#2a7bb0';
    c.beginPath(); c.moveTo(0, BH);
    for (let x = 0; x <= BW; x += 16) c.lineTo(x, site.water - 12 + 3 * Math.sin(x / 38 + t * 1.6));
    c.lineTo(BW, BH); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.2)';
    for (let x = 14; x < BW; x += 58) c.fillRect(x + 10 * Math.sin(t + x), site.water + 6 + (x % 3) * 9, 22, 2);
    // the banks: earth, a few stones, and grass along the top
    const bank = (pts, ink) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fillStyle = ink; c.fill(); };
    bank([[0, deck], [left, deck], [left - 14, BH], [0, BH]], '#6b4f36');
    bank([[BW, high], [right, high], [right + 14, BH], [BW, BH]], '#6b4f36');
    c.fillStyle = '#5a4330';
    [[left - 40, deck + 40, 12], [left - 90, deck + 95, 16], [left - 20, deck + 120, 10], [right + 50, high + 55, 14], [right + 110, high + 110, 11], [right + 26, high + 150, 15]]
      .forEach(([x, y, r]) => { c.beginPath(); c.ellipse(x, y, r, r * 0.7, 0, 0, 7); c.fill(); });
    c.fillStyle = '#4f9a3a';
    c.fillRect(0, deck - 4, left, 8); c.fillRect(right, high - 4, BW - right, 8);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const piece = (ax, ay, bx, by, kind, ink) => { c.strokeStyle = ink; c.lineWidth = WIDE[kind] || 4.5; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); };
    const strain = part => (window.Bridge && window.Bridge.strain ? window.Bridge.strain(part) : (part < 0.75 ? '#4ade80' : '#ff5d5d'));
    if (o.world) {                                   // being crossed: every piece shows how hard it is working
      const w = o.world;
      w.sticks.forEach(x => {
        if (x.broken || x.kind === 'edge') return;
        const a = w.nodes[x.a], b = w.nodes[x.b];
        piece(a.x, a.y, b.x, b.y, x.kind, strain(x.felt / x.strength));
      });
      w.nodes.forEach(n => { if (n.unseen) return; c.beginPath(); c.arc(n.x, n.y, n.fixed ? 5 : 3, 0, 7); c.fillStyle = n.fixed ? '#FFCB05' : '#e9edf3'; c.fill(); });
    } else {                                         // being built
      const d = o.design;
      d.pieces.forEach(p => { const a = d.joints[p.a], b = d.joints[p.b]; piece(a.x, a.y, b.x, b.y, p.kind, INK[p.kind]); });
      (o.broke || []).forEach(q => {                 // where it gave way last time
        c.strokeStyle = 'rgba(255,93,93,0.95)'; c.lineWidth = 3.5; c.setLineDash([5, 5]);
        c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.stroke(); c.setLineDash([]);
      });
      (o.ghost || []).forEach(([kind, pts]) => {     // the idea, in dashes
        c.strokeStyle = INK[kind] || '#fff'; c.globalAlpha = 0.85; c.lineWidth = 5; c.setLineDash([9, 8]);
        c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); c.lineTo(pts[1][0], pts[1][1]); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      });
      d.joints.forEach(j => {
        const near = o.at && Math.hypot(o.at[0] - j.x, o.at[1] - j.y) < 18;
        if (j.fixed) {                               // a bolt in the rock: a line that ends here is held
          c.beginPath(); c.arc(j.x, j.y, near ? 12 : 9 + 1.5 * Math.sin(t * 3), 0, 7); c.strokeStyle = 'rgba(255,203,5,0.75)'; c.lineWidth = 2.5; c.stroke();
          c.beginPath(); c.arc(j.x, j.y, 5.5, 0, 7); c.fillStyle = '#FFCB05'; c.fill();
        } else { c.beginPath(); c.arc(j.x, j.y, near ? 6 : 3, 0, 7); c.fillStyle = '#fff'; c.fill(); }
      });
      const plan = o.plan;                           // what the finger is drawing, as it would be laid
      if (plan && plan.runs && plan.runs.length) {
        const bad = !!plan.why;
        c.globalAlpha = 0.9;
        plan.runs.forEach(r => piece(r[0], r[1], r[2], r[3], o.kind, bad ? '#ff7b7b' : INK[o.kind]));
        c.globalAlpha = 1;
        const first = plan.runs[0], last = plan.runs[plan.runs.length - 1];
        [[first[0], first[1]], [last[2], last[3]]].forEach(e => { c.beginPath(); c.arc(e[0], e[1], 9, 0, 7); c.strokeStyle = bad ? '#ff7b7b' : '#fff'; c.lineWidth = 2.5; c.stroke(); });
        if (o.purse && plan.price !== undefined && o.at) {
          const x = clamp(34, BW - 34, o.at[0]), y = Math.max(22, o.at[1] - 34);
          c.font = 'bold 15px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillStyle = 'rgba(10,14,20,0.82)'; c.fillRect(x - 30, y - 12, 60, 24);
          c.fillStyle = plan.why === 'coins' ? '#ff7b7b' : '#FFCB05'; c.fillText('🪙 ' + Math.round(plan.price), x, y + 1);
        }
      } else if (o.line && o.line.length > 1) {
        c.strokeStyle = INK[o.kind] || '#fff'; c.lineWidth = WIDE[o.kind] || 4.5; c.globalAlpha = 0.6;
        c.beginPath(); o.line.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); c.globalAlpha = 1;
      }
    }
    // Bigfoot: waiting on the near bank, crossing, across, or in the water
    const h = 66;
    if (o.pose === 'cross' && o.world) {
      const w = o.world, body = w.bodies[0], a = w.wheels[body.first], b = w.wheels[body.first + body.count - 1];
      friend(c, o.walker, (a.x + b.x) / 2, Math.max(a.y, b.y) + a.r, h, t, 'portrait');
    } else if (o.pose === 'across') {
      friend(c, o.walker, Math.min(BW - 30, right + 48), high - 7 * Math.abs(Math.sin(t * 4.5)), h, t, 'portrait');
    } else if (o.pose === 'wet') {
      c.save(); c.beginPath(); c.rect(0, 0, BW, site.water - 9); c.clip();
      friend(c, o.walker, o.wetAt, site.water + 22 + 3 * Math.sin(t * 3), h, t, 'portrait');
      c.restore();
    } else friend(c, o.walker, Math.max(30, left - 40), deck, h, t, 'portrait');
    (o.splash || []).forEach(sp => {
      c.globalAlpha = 1 - sp[1]; c.font = '30px system-ui, "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.fillStyle = '#fff'; c.fillText('💦', sp[0], site.water - 14 - 26 * sp[1]);
      c.globalAlpha = 1;
    });
  }

  function bridge(host, o) {
    o = o || {};
    const s = session(host, o, 'bridge');
    const P = window.BridgePhys, how = bridgeFor(o.level), site = how.site, walker = (o.data && o.data.walker) || 'bigfoot';
    const praise = deck(BRIDGE.crossed, s.rng), oops = deck(BRIDGE.broke, s.rng);
    const back = backdrop(o.place || 'forest', o.when || 'afternoon');
    let design = P.blank(site), undo = [], tool = 'road', mode = 'build', world = null, line = null, hover = null, preview = null, finger = null;
    let ghost = how.dashes ? P.idea(site) : null, broke = [], splash = [], tries = 0, showed = false, offered = false, crossing = null;
    let pose = 'wait', wetAt = 0, cracked = false;
    s.ahead(linesFor('bridge', how.level));
    s.root.innerHTML = s.SAY_BAR + `
      <div class="qm-build-sheet"><canvas width="1280" height="800" aria-label="The creek: draw the bridge here"></canvas></div>
      ${how.purse ? '<div class="qm-build-purse"><i></i><b></b></div>' : ''}
      <div class="qm-build-tools">
        <button type="button" class="qg-tool on" data-tool="road"><i style="--ink:${INK.road}"></i>Road</button>
        <button type="button" class="qg-tool" data-tool="wood"><i style="--ink:${INK.wood}"></i>Wood</button>
        <button type="button" class="qg-tool" data-tool="rub">✖ Rub out</button>
        <button type="button" class="qg-again" data-do="undo">↶ Undo</button>
        <button type="button" class="qg-watch" data-do="idea">💡 Idea</button>
        <button type="button" class="quiz-big qm-build-wand" data-do="show" hidden>✨ Show me</button>
        <button type="button" class="quiz-big qm-build-go" data-do="go">Go!</button>
      </div>`;
    s.wireSay();
    const $ = sel => s.root.querySelector(sel);
    const canvas = $('canvas'), pen = canvas.getContext('2d'), purse = $('.qm-build-purse');
    const fit = contain(s, canvas, $('.qm-build-sheet'), BW / BH);
    const copy = d => P.copyOf(d);
    const tidy = d => (window.Bridge && window.Bridge.tidy ? window.Bridge.tidy(d) : d);
    const refresh = () => {
      s.root.querySelectorAll('[data-tool]').forEach(b => { b.classList.toggle('on', b.dataset.tool === tool); b.disabled = mode !== 'build'; });
      ['undo', 'idea', 'go', 'show'].forEach(k => { const b = $(`[data-do="${k}"]`); if (b) b.disabled = mode !== 'build'; });
      $('[data-do="show"]').hidden = !offered;
      $('[data-do="idea"]').hidden = offered;                 // (Show me takes its place)
      if (purse) {
        const left = Math.max(0, site.coins - P.cost(design));
        purse.querySelector('i').style.width = Math.round(100 * left / site.coins) + '%';
        purse.querySelector('b').textContent = mode === 'build' ? `🪙 ${Math.round(left)} left of ${site.coins}` : 'Bigfoot is crossing…';
      }
      s.root.dataset.state = JSON.stringify({ mode, tries, offered, showed, pieces: design.pieces.length, pose, level: how.level });
      fit();
    };
    const changed = () => { broke = []; refresh(); };
    const pick = kind => { tool = kind; s.pop(); refresh(); };

    // ---- a finger on the creek: a line becomes road or wood, laid straight and joined as Bridge Builder lays it ----
    const place = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * BW, (e.clientY - b.top) / b.height * BH]; };
    const down = e => {
      if (mode !== 'build' || finger !== null) return;
      e.preventDefault();
      finger = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not held */ }
      const p = place(e);
      hover = p; preview = null; broke = [];
      if (tool === 'rub') { undo.push(copy(design)); if (P.rubOut(design, p[0], p[1], 16)) changed(); line = null; return; }
      line = [p];
    };
    const move = e => {
      if (finger !== e.pointerId) return;
      e.preventDefault();
      const p = place(e);
      hover = p;
      if (tool === 'rub') { if (P.rubOut(design, p[0], p[1], 16)) changed(); return; }
      if (line && Math.hypot(p[0] - line[line.length - 1][0], p[1] - line[line.length - 1][1]) > 2) { line.push(p); preview = P.plan(site, design, line, tool); }
    };
    const up = e => {
      if (finger !== e.pointerId) return;
      finger = null; hover = null; preview = null;
      if (tool === 'rub') { tidy(design); changed(); return; }
      const drawn = line;
      line = null;
      if (!drawn || drawn.length < 2 || mode !== 'build') return;
      const before = copy(design), got = P.tryLine(site, design, drawn, tool);
      if (got.added > 0) { undo.push(before); if (undo.length > 30) undo.shift(); s.pop(); changed(); return; }
      if (got.why === 'coins') { s.tell(BRIDGE.coins, 5000); if (purse) { purse.classList.remove('out'); void purse.offsetWidth; purse.classList.add('out'); } }
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    // ---- Go: Bigfoot crosses (the crossing itself runs in the frames below) ----
    const finish = () => s.end({ done: true, first: tries === 1 && !showed, tries: Math.max(1, tries), score: bridgeScore(tries, showed) });
    const go = async auto => {
      if (mode !== 'build' || !s.live()) return;
      if (!design.pieces.some(p => p.kind === 'road')) { s.tell(BRIDGE.noroad); return; }
      mode = 'run'; broke = []; preview = null; cracked = false;
      if (!auto) tries += 1;
      if (!how.dashes) ghost = null;
      world = P.world(site, design, 'bigfoot');
      pose = 'cross';
      refresh();
      s.tell(BRIDGE.here, 2500);
      const state = await new Promise(resolve => { crossing = resolve; });
      if (!s.live()) return;
      if (state === 'crossed') {
        pose = 'across';
        s.sound(true);
        refresh();
        await s.tell(praise(), 7000);
        if (!s.live()) return;
        await s.nap(400);
        finish();
        return;
      }
      s.sound(false);
      broke = world.sticks.filter(x => x.broken && x.kind !== 'edge')
        .map(x => { const a = design.joints[x.a], b = design.joints[x.b]; return a && b ? [a.x, a.y, b.x, b.y] : null; }).filter(Boolean);
      const front = world.wheels.reduce((most, b) => Math.max(most, b.x), 0);
      wetAt = clamp(site.gap[0] + 20, site.gap[1] - 20, front);
      const words = state === 'stuck' ? BRIDGE.stuck : (world.snapped.length || world.cracks ? oops() : BRIDGE.short);
      pose = state === 'stuck' ? 'wait' : 'wet';
      if (showed) {                                     // (Show me's bridge always holds: the tests cross it. Should it ever not, the challenge still ends.)
        await s.tell(words, 6000);
        if (s.live()) finish();
        return;
      }
      const said = s.tell(words, 9000);
      await s.nap(2200);
      world = null; mode = 'build'; pose = 'wait';
      refresh();
      await said;
      if (!s.live()) return;
      if (!offered && tries >= how.helpAfter) {
        offered = true;
        refresh();
        s.tell(BRIDGE.offer);
      }
    };
    const showMe = async () => {
      if (mode !== 'build') return;
      showed = true; offered = false;
      undo.push(copy(design));
      design = shownBridge(site); ghost = null; broke = [];
      mode = 'show';
      refresh();
      await s.tell(BRIDGE.showing, 7000);
      if (!s.live()) return;
      mode = 'build';
      go(true);
    };
    const act = {
      undo: () => { if (mode === 'build' && undo.length) { design = undo.pop(); s.pop(); changed(); } },
      idea: () => { if (mode !== 'build') return; ghost = ghost ? null : P.idea(site); s.pop(); if (ghost) s.tell(BRIDGE.idea, 4000); },
      show: () => showMe(),
      go: () => go(false),
    };
    s.root.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => { if (mode === 'build') pick(b.dataset.tool); }));
    s.root.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => act[b.dataset.do]()));

    animate(s, t => {
      splash = splash.map(x => [x[0], x[1] + 0.03]).filter(x => x[1] < 1);
      if (world && world.state === 'crossing') {
        const snapped = P.step(world);
        if (snapped.length && !cracked) { cracked = true; s.sound(false); }
        world.wheels.forEach(b => { if (b.y > site.water - 6 && !b.wet) { b.wet = true; splash.push([b.x, 0]); } });
        if (world.state !== 'crossing' && crossing) { const r = crossing; crossing = null; r(world.state); }
      }
      paintCreek(pen, canvas.width, site, { t, back, design, world: pose === 'cross' ? world : null, line, kind: tool, at: hover, ghost, broke, splash,
        plan: preview, walker, pose, wetAt, purse: how.purse });
    });
    refresh();
    s.tell(BRIDGE[how.tip]);
    return s.done;
  }

  // =============================================================================================
  // THE CIRCUIT: the fair's lights are out, and Mothman (who loves a bright light) is sad.
  // =============================================================================================
  // Circuit Builder's own tasks, told as the fair's: one for each band of levels.
  const FAIR = {
    glow: { tell: 'The fair\'s lights are out, and Mothman is ever so sad: he loves a bright light. Draw a wire across the gap, along the dashes.' },
    switch: { tell: 'The fair\'s lights are out. Put a switch in the gap, then tap the switch to turn the lights on.' },
    side: { tell: 'The fair needs both of its lights, and both of them bright. Give the second light its own way to the battery and back.' },
    sneak: { tell: 'The lights are dark, and the battery is getting hot. A sneaky wire lets the electricity take the short way round. Find it, and rub it out.' },
  };
  const CIRCUIT = {
    lit: ['Hooray! The fair lights up, and Mothman is fluttering with joy.', 'Let there be light! Mothman is doing loop-the-loops round the lamps.',
      'Brilliant, in every sense! The fair is glowing again.'],
    clue: 'Here is a clue, in dashes.',
    offer: 'Shall I show you how? Tap the sparkly button.',
    showing: 'Watch: this is one way to do it.',
    fixed: 'That one is fixed to the board.',
    battery: 'That is the battery. It pushes the electricity round.',
  };
  // Chapter 2: the same tasks, told as the Greys' signal beacon on the Glowing Mountain, to call home to their star
  const BEACON = {
    glow: { tell: 'The Greys\' signal beacon on the Glowing Mountain has gone dark, so they cannot call home to their star. Draw a wire across the gap, along the dashes.' },
    switch: { tell: 'The Greys want to flash their beacon on and off. Put a switch in the gap, then tap the switch to turn the beacon on.' },
    side: { tell: 'The beacon has two lamps, and both must shine brightly to reach the Greys\' star. Give the second lamp its own way to the battery and back.' },
    sneak: { tell: 'The beacon is dark, and the battery is getting hot. A sneaky wire lets the electricity take the short way round. Find it, and rub it out.' },
    lit: ['Hooray! The beacon is shining, and the Greys are waving at their star.', 'Blink, blink! The beacon flashes, and the Greys can call home at last.',
      'What a glow! The whole mountain lights up, and the Greys are dancing.'],
  };
  // Chapter 2: the Little Green Men's saucer radio, at the crash site (a broken wire, a battery the wrong way round,
  // more push for two lamps, then too much push for one)
  const SAUCER = {
    gap: { tell: '{The saucer\'s radio has gone quiet|Not a crackle from the saucer\'s radio|The saucer\'s radio has stopped working}, so the Little Green Men cannot call home. A wire is broken somewhere. Find the gap and close it.' },
    against: { tell: '{The radio is still silent|Still not a crackle}. One of its batteries is in the wrong way round. Tap a battery to turn it round{| and see}.' },
    push: { tell: '{The radio has two lamps|Two lamps light the radio}, and they need more push to reach the mothership. Put a second battery in the gap.' },
    toomuch: { tell: '{Pop!|Oh dear, pop!} Three batteries were too much for the radio\'s lamp. Make it glow without popping it{| this time}.' },
    lit: ['Bleep bloop! The radio crackles, and the Little Green Men can hear their mothership again.', 'The saucer\'s lamps are blinking. The Little Green Men are dancing in the sand.',
      'Contact! The radio hums, and every little green ear wiggles with joy.'],
  };
  // Chapter 2: the rocket's ignition on the Moon, for the trip home (the key; then the key and the button, in a row)
  const IGNITION = {
    switch: { tell: '{The rocket will not start|The engine will not start}: its ignition has no key switch. Put a switch in the gap, then tap it to turn the key.' },
    both: { tell: '{For safety|To be safe}, the rocket only starts when the key and the button are both on. Join the two switches in a row, then turn both on.' },
    lit: ['Ignition! The rocket\'s engine lights glow, ready for the trip home.', 'Key on, button on, and the engine roars! What a sound.',
      'Both switches on, and the rocket rumbles awake. Mission Control is cheering.'],
  };
  // Chapter 2: the Mongolian Death Worm in the dunes, its zap wired to a lamp so that it has somewhere to go
  const WORM = {
    glow: { tell: '{A grumpy Mongolian Death Worm zaps|The Mongolian Death Worm zaps when it is grumpy}, and its zap has nowhere to go. Draw a wire across the gap, so its zap can light the lamp.' },
    loop: { tell: '{Help the worm share its zap|Let us give the worm\'s zap somewhere to go}. Join its battery to the lamp with wires: one way there, and one way back.' },
    row: { tell: '{The worm wants two lamps lit|Two lamps for the worm}. Put a second lamp in the gap, and see how they share its zap.' },
    side: { tell: '{The worm wants both lamps bright|Both lamps must be bright for the worm}. Give the second lamp its own way to the battery and back.' },
    lit: ['The lamp glows, and the worm wiggles happily in the sand.', 'Its zap lights the lamp! The worm has never been so pleased.',
      'Glow time! The worm curls up in the warm light and hums.'],
  };
  CIRCUIT.turned = 'Round it goes! That battery faces the other way now.';
  const PART_MARK = { wire: '〰️', switch: '🔘', bulb: '💡', cell: '🔋' };
  /** The task at a level, and when the help comes: the clue in dashes, then Show me (after so many ms, or
   *  so many changes that did not do it, whichever is sooner). Below level 6 the dashes are there from the start. */
  function circuitFor(level, lights) {
    const L = levelOf(level), board = BOARDS[lights];
    const id = board && board.tasks ? board.tasks(L) : (L <= 5 ? 'glow' : (L <= 7 ? 'switch' : (L <= 9 ? 'side' : 'sneak')));
    return { level: L, id, dashes: L <= 5, clueAfter: 30000, wandAfter: 60000, clueMoves: 4, wandMoves: 8 };
  }
  const circuitScore = help => [100, 75, 35][clamp(0, 2, help)];
  /** Every board a circuit challenge can be (`o.data.lights`): its tellings, its praise, its picture (painted over the
   *  borrowed place), its place and time, whose it is, and its task for each band of levels (the fair's when none).
   *  `turn`: a tap on a battery turns it round (the saucer's radio); `own`: always its own friend in the picture. */
  const BOARDS = {
    fair: { TELL: FAIR, lit: CIRCUIT.lit, paint: (c, size, back, o) => paintFair(c, size, back, o), place: 'fair', when: 'sunset', who: 'mothman', label: 'The fair\'s circuit' },
    beacon: { TELL: BEACON, lit: BEACON.lit, paint: (c, size, back, o) => paintBeacon(c, size, back, o), place: 'mountain', when: 'midnight', who: 'greys', label: 'The beacon\'s circuit' },
    saucer: { TELL: SAUCER, lit: SAUCER.lit, paint: (c, size, back, o) => paintSaucer(c, size, back, o), place: 'desert', when: 'sunset', who: 'littlemen', label: 'The saucer radio\'s circuit',
      tasks: L => (L <= 5 ? 'gap' : (L <= 7 ? 'against' : (L <= 9 ? 'push' : 'toomuch'))), turn: true },
    ignition: { TELL: IGNITION, lit: IGNITION.lit, paint: (c, size, back, o) => paintIgnition(c, size, back, o), place: 'moon', when: 'midnight', who: 'nordics', label: 'The rocket\'s ignition circuit',
      tasks: L => (L <= 5 ? 'switch' : 'both') },
    worm: { TELL: WORM, lit: WORM.lit, paint: (c, size, back, o) => paintWorm(c, size, back, o), place: 'desert', when: 'afternoon', who: 'deathworm', label: 'The worm\'s lamp',
      tasks: L => (L <= 5 ? 'glow' : (L <= 7 ? 'loop' : (L <= 9 ? 'row' : 'side'))), own: true },
  };
  const boardOf = data => BOARDS[data && data.lights] || BOARDS.fair;
  const missionOf = id => window.CircuitSim.MISSIONS.find(m => m.id === id);

  /** The fair, its string of lights as bright as the board's lamps are (`lights`, 0 to 1), and Mothman. */
  function paintFair(c, size, back, o) {
    const { w, h, k } = size, t = o.t || 0;
    if (!(w > 0 && h > 0)) return;
    c.setTransform(k, 0, 0, k, 0, 0);
    cover(c, back, w, h, 0.5);
    c.fillStyle = `rgba(6,10,28,${(0.45 * (1 - o.lights)).toFixed(3)})`;      // dark while the lights are out
    c.fillRect(0, 0, w, h);
    const n = Math.max(7, Math.round(w / 52)), sag = h * 0.12, top = h * 0.16;
    const at = i => { const f = (i + 0.5) / n; return [f * w, top + sag * Math.sin(Math.PI * f)]; };
    c.strokeStyle = 'rgba(30,30,30,0.85)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, top);
    for (let i = 0; i < n; i++) { const p = at(i); c.lineTo(p[0], p[1]); }
    c.lineTo(w, top); c.stroke();
    const inks = [[255, 90, 95], [255, 210, 63], [61, 220, 132], [48, 167, 215], [255, 111, 181], [181, 123, 255]];
    for (let i = 0; i < n; i++) {
      const [x, y] = at(i), ink = inks[i % inks.length];
      const on = o.won ? 0.75 + 0.25 * Math.sin(t * 6 + i * 1.3) : o.lights;
      if (on > 0.05) {
        const g = c.createRadialGradient(x, y + 7, 1, x, y + 7, 18 + 16 * on);
        g.addColorStop(0, `rgba(${ink[0]},${ink[1]},${ink[2]},${(0.75 * on).toFixed(3)})`);
        g.addColorStop(1, `rgba(${ink[0]},${ink[1]},${ink[2]},0)`);
        c.fillStyle = g; c.beginPath(); c.arc(x, y + 7, 18 + 16 * on, 0, 7); c.fill();
      }
      c.fillStyle = `rgba(${ink[0]},${ink[1]},${ink[2]},${(0.3 + 0.7 * Math.min(1, on)).toFixed(3)})`;
      c.beginPath(); c.ellipse(x, y + 7, 5, 7, 0, 0, 7); c.fill();
    }
    // Mothman: a dark shape, perched, while the lights are out; flying round the lamps once they are lit
    const tall = h * 0.5;
    if (o.lights > 0.2) friend(c, o.friend, w * (0.5 + 0.32 * Math.sin(t * 0.7)), h * (0.66 + 0.08 * Math.sin(t * 1.9)), tall, t, 'portrait');
    else friend(c, o.friend, w * 0.86, h * 0.9, tall * 0.9, t);
  }

  /** The Glowing Mountain at night, the Greys' signal beacon on its peak as bright as the board's lamps are (`lights`, 0 to 1),
   *  sweeping a beam across the sky once it is done, and the Greys. */
  function paintBeacon(c, size, back, o) {
    const { w, h, k } = size, t = o.t || 0, on = clamp(0, 1, o.lights);
    if (!(w > 0 && h > 0)) return;
    c.setTransform(k, 0, 0, k, 0, 0);
    cover(c, back, w, h, 0.3);
    c.fillStyle = `rgba(6,10,28,${(0.4 * (1 - on)).toFixed(3)})`;
    c.fillRect(0, 0, w, h);
    const px = w * 0.64, py = h * 0.4, mast = Math.min(h * 0.26, 60), top = py - mast;
    // the mountain the beacon stands on, glowing faintly green
    c.save();
    c.shadowColor = `rgba(120,255,170,${(0.25 + 0.5 * on).toFixed(3)})`; c.shadowBlur = 12 + 18 * on;
    c.fillStyle = '#3b4656';
    c.beginPath(); c.moveTo(w * 0.3, h); c.lineTo(px - 10, py + 4); c.lineTo(px + 10, py + 4); c.lineTo(w * 0.98, h); c.closePath(); c.fill();
    c.restore();
    c.fillStyle = 'rgba(160,255,200,0.18)';
    c.beginPath(); c.moveTo(px - 10, py + 4); c.lineTo(px + 10, py + 4); c.lineTo(px + 34, py + 40); c.lineTo(px - 30, py + 36); c.closePath(); c.fill();
    // the beam, sweeping the sky, once the beacon is going
    if (o.won) {
      const a = -Math.PI / 2 + 0.9 * Math.sin(t * 1.4), len = Math.max(w, h) * 1.2;
      const g = c.createLinearGradient(px, top, px + Math.cos(a) * len, top + Math.sin(a) * len);
      g.addColorStop(0, 'rgba(180,255,210,0.55)'); g.addColorStop(1, 'rgba(180,255,210,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(px, top); c.lineTo(px + Math.cos(a - 0.12) * len, top + Math.sin(a - 0.12) * len); c.lineTo(px + Math.cos(a + 0.12) * len, top + Math.sin(a + 0.12) * len); c.closePath(); c.fill();
    }
    // the mast, and its guy wires hung with little lamps
    c.strokeStyle = '#aab4c0'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(px - 7, py); c.lineTo(px, top); c.lineTo(px + 7, py); c.stroke();
    for (let y = py - 8; y > top + 6; y -= 9) { const f = (py - y) / mast, half = 7 * (1 - f); c.beginPath(); c.moveTo(px - half, y); c.lineTo(px + half, y - 9); c.stroke(); }
    const inks = [[124, 255, 170], [255, 214, 102], [124, 199, 255], [255, 122, 198]];
    [-1, 1].forEach(side => {
      const fx = px + side * mast * 1.6, fy = py + mast * 0.9;
      c.strokeStyle = 'rgba(200,210,220,0.6)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(px, top + mast * 0.3); c.lineTo(fx, fy); c.stroke();
      for (let i = 1; i <= 4; i++) {
        const f = i / 5, x = px + (fx - px) * f, y = top + mast * 0.3 + (fy - top - mast * 0.3) * f, ink = inks[(i + (side > 0 ? 1 : 0)) % inks.length];
        const glow = o.won ? 0.7 + 0.3 * Math.sin(t * 5 + i + side) : on;
        c.fillStyle = `rgba(${ink[0]},${ink[1]},${ink[2]},${(0.25 + 0.75 * glow).toFixed(3)})`;
        c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
      }
    });
    // the lamp at the top
    const lamp = o.won ? 0.75 + 0.25 * Math.sin(t * 6) : on;
    if (lamp > 0.05) {
      const g = c.createRadialGradient(px, top, 1, px, top, 10 + 34 * lamp);
      g.addColorStop(0, `rgba(210,255,225,${(0.9 * lamp).toFixed(3)})`); g.addColorStop(1, 'rgba(120,255,170,0)');
      c.fillStyle = g; c.beginPath(); c.arc(px, top, 10 + 34 * lamp, 0, 7); c.fill();
    }
    c.fillStyle = lamp > 0.05 ? '#eafff1' : '#5d6b62'; c.beginPath(); c.arc(px, top, 5, 0, 7); c.fill();
    // the Greys: waiting in the dark, and dancing about once their beacon shines
    const tall = h * 0.55;
    if (on > 0.2) friend(c, o.friend, w * (0.22 + 0.06 * Math.sin(t * 0.9)), h * (0.98 - 0.04 * Math.abs(Math.sin(t * 3))), tall, t, 'portrait');
    else friend(c, o.friend, w * 0.18, h * 0.98, tall * 0.92, t);
  }

  /** A soft round glow of light: [r, g, b] at strength `on` (0 to 1). */
  function glowAt(c, x, y, r, ink, on) {
    if (on <= 0.03) return;
    const g = c.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, `rgba(${ink[0]},${ink[1]},${ink[2]},${(0.8 * on).toFixed(3)})`);
    g.addColorStop(1, `rgba(${ink[0]},${ink[1]},${ink[2]},0)`);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  /** The crash site at sunset: the saucer nose first in the sand, its rim lamps as bright as the board's are, radio
   *  rings from its aerial once it is mended, and the Little Green Men waiting, then dancing. */
  function paintSaucer(c, size, back, o) {
    const { w, h, k } = size, t = o.t || 0, on = clamp(0, 1, o.lights);
    if (!(w > 0 && h > 0)) return;
    c.setTransform(k, 0, 0, k, 0, 0);
    cover(c, back, w, h, 0.55);
    c.fillStyle = `rgba(20,10,30,${(0.35 * (1 - on)).toFixed(3)})`;
    c.fillRect(0, 0, w, h);
    const cx = w * 0.64, cy = h * 0.72, rx = Math.min(w * 0.2, h * 0.62), ry = rx * 0.3;
    c.save(); c.translate(cx, cy); c.rotate(-0.28);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(0, ry * 0.9, rx * 1.05, ry * 0.5, 0, 0, 7); c.fill();
    c.fillStyle = '#b9c4cf'; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.fill();
    c.fillStyle = '#8e9aa6'; c.beginPath(); c.ellipse(0, ry * 0.25, rx * 0.92, ry * 0.55, 0, 0, Math.PI); c.fill();
    c.fillStyle = 'rgba(170,230,255,0.85)'; c.beginPath(); c.ellipse(0, -ry * 0.55, rx * 0.42, ry * 1.1, 0, Math.PI, 0); c.fill();
    c.strokeStyle = '#6d7782'; c.lineWidth = 2; c.beginPath(); c.moveTo(rx * 0.2, -ry * 1.5); c.lineTo(rx * 0.32, -ry * 2.6); c.stroke();
    const tip = [rx * 0.32, -ry * 2.6];
    const inks = [[124, 255, 140], [255, 214, 102], [124, 199, 255], [255, 122, 198], [181, 123, 255]];
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.12 + 0.76 * i / 6), x = -Math.cos(a) * rx * 0.86, y = Math.sin(a) * ry * 0.5;
      const lamp = o.won ? 0.7 + 0.3 * Math.sin(t * 5 + i) : on, ink = inks[i % inks.length];
      glowAt(c, x, y, 8 + 10 * lamp, ink, lamp);
      c.fillStyle = `rgba(${ink[0]},${ink[1]},${ink[2]},${(0.3 + 0.7 * lamp).toFixed(3)})`; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
    }
    if (o.won) {
      for (let n = 0; n < 3; n++) {
        const f = ((t * 0.8 + n / 3) % 1), r = 6 + f * rx * 0.9;
        c.strokeStyle = `rgba(160,255,190,${(0.7 * (1 - f)).toFixed(3)})`; c.lineWidth = 2;
        c.beginPath(); c.arc(tip[0], tip[1], r, -Math.PI * 0.9, -Math.PI * 0.1); c.stroke();
      }
    }
    c.fillStyle = on > 0.2 ? '#bfffc9' : '#55605a'; c.beginPath(); c.arc(tip[0], tip[1], 3, 0, 7); c.fill();
    c.restore();
    const tall = h * 0.5;
    if (on > 0.2) friend(c, o.friend, w * (0.22 + 0.05 * Math.sin(t * 1.1)), h * (0.98 - 0.05 * Math.abs(Math.sin(t * 3.2))), tall, t, 'portrait');
    else friend(c, o.friend, w * 0.2, h * 0.98, tall * 0.92, t);
  }
  /** The rocket on the Moon, ready for home: a control post at its foot with the key's lamp and the button's lamp, the
   *  engine glowing once both are on, and a friend waiting to wave it off. */
  function paintIgnition(c, size, back, o) {
    const { w, h, k } = size, t = o.t || 0, on = clamp(0, 1, o.lights);
    if (!(w > 0 && h > 0)) return;
    c.setTransform(k, 0, 0, k, 0, 0);
    cover(c, back, w, h, 0.6);
    c.fillStyle = `rgba(4,6,20,${(0.3 * (1 - on)).toFixed(3)})`;
    c.fillRect(0, 0, w, h);
    const bx = w * 0.66, base = h * 0.9, tall = Math.min(h * 0.78, w * 0.5), half = tall * 0.13;
    if (o.won || on > 0.5) {                                 // the engine: a flickering glow below it (it waits for the go)
      const f = o.won ? 0.75 + 0.25 * Math.sin(t * 22) : on * 0.5;
      glowAt(c, bx, base, half * 3.4, [255, 170, 60], f);
      c.fillStyle = `rgba(255,${Math.round(190 + 50 * Math.sin(t * 30))},90,${(0.85 * f).toFixed(3)})`;
      c.beginPath(); c.moveTo(bx - half * 0.6, base - 2); c.quadraticCurveTo(bx, base + half * (1.2 + 0.4 * Math.sin(t * 25)), bx + half * 0.6, base - 2); c.fill();
    }
    c.fillStyle = '#f3f4f7'; c.beginPath(); c.moveTo(bx - half, base - 4); c.lineTo(bx - half, base - tall * 0.72); c.quadraticCurveTo(bx, base - tall * 1.02, bx + half, base - tall * 0.72); c.lineTo(bx + half, base - 4); c.closePath(); c.fill();
    c.fillStyle = '#e2534b';
    c.beginPath(); c.moveTo(bx - half, base - tall * 0.25); c.lineTo(bx - half * 2, base); c.lineTo(bx - half, base - 4); c.fill();
    c.beginPath(); c.moveTo(bx + half, base - tall * 0.25); c.lineTo(bx + half * 2, base); c.lineTo(bx + half, base - 4); c.fill();
    c.fillStyle = '#6cc4ff'; c.beginPath(); c.arc(bx, base - tall * 0.55, half * 0.45, 0, 7); c.fill();
    const px = bx - half * 4, py = base - tall * 0.3;
    c.fillStyle = '#58606c'; c.fillRect(px - 3, py, 6, base - py);
    c.fillStyle = '#353b45'; c.fillRect(px - half * 1.1, py - half * 0.9, half * 2.2, half * 1.1);
    [[px - half * 0.5, [255, 214, 102]], [px + half * 0.5, [124, 255, 140]]].forEach(([x, ink], i) => {
      const lamp = o.won ? 0.8 + 0.2 * Math.sin(t * 4 + i) : on;
      glowAt(c, x, py - half * 0.35, half * 1.1, ink, lamp);
      c.fillStyle = `rgba(${ink[0]},${ink[1]},${ink[2]},${(0.3 + 0.7 * lamp).toFixed(3)})`; c.beginPath(); c.arc(x, py - half * 0.35, half * 0.22, 0, 7); c.fill();
    });
    friend(c, o.friend, w * (0.2 + (o.won ? 0.02 * Math.sin(t * 3) : 0)), h * 0.98, h * 0.55, t, on > 0.2 ? 'portrait' : undefined);
  }
  /** The dunes in the afternoon: a lamp on a post as bright as the board's lamps are, and the Death Worm risen out of
   *  the sand beside it, crackling while its zap has nowhere to go, and swaying happily once the lamp is lit. */
  function paintWorm(c, size, back, o) {
    const { w, h, k } = size, t = o.t || 0, on = clamp(0, 1, o.lights);
    if (!(w > 0 && h > 0)) return;
    c.setTransform(k, 0, 0, k, 0, 0);
    cover(c, back, w, h, 0.6);
    const lx = w * 0.7, ly = h * 0.42;
    c.strokeStyle = '#6b5b45'; c.lineWidth = 3; c.beginPath(); c.moveTo(lx, h * 0.95); c.lineTo(lx, ly + 6); c.stroke();
    const lamp = o.won ? 0.8 + 0.2 * Math.sin(t * 3) : on;
    glowAt(c, lx, ly, 14 + 30 * lamp, [255, 226, 120], lamp);
    c.fillStyle = lamp > 0.05 ? '#fff3c4' : '#8a8577'; c.beginPath(); c.arc(lx, ly, 7, 0, 7); c.fill();
    const wx = w * 0.32 + (o.won ? 6 * Math.sin(t * 2) : 0);
    friend(c, o.friend, wx, h * 0.98, h * 0.62, t, 'portrait');
    if (!o.won && on < 0.5) {                               // little sparks, while it is grumpy
      c.strokeStyle = 'rgba(255,240,120,0.9)'; c.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const a = t * 3 + i * 1.7, r = h * 0.28 + 8 * Math.sin(t * 9 + i), x = wx + Math.cos(a) * r * 0.6, y = h * 0.5 + Math.sin(a) * r * 0.4;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5, y + 4); c.lineTo(x + 1, y + 7); c.lineTo(x + 7, y + 12); c.stroke();
      }
    }
  }

  function circuit(host, o) {
    o = o || {};
    const s = session(host, o, 'circuit');
    const plate = boardOf(o.data), Sim = window.CircuitSim, V = window.Circuit, how = circuitFor(o.level, o.data && o.data.lights), mission = missionOf(how.id);
    const CW = V.W, CH = V.H;
    const TELL = plate.TELL;                                          // (the fair's; or Chapter 2's beacon, saucer radio, ignition or worm)
    const who = plate.own ? plate.who : (o.friend || plate.who), praise = deck(plate.lit, s.rng);
    const back = backdrop(plate.own ? plate.place : (o.place || plate.place), plate.own ? plate.when : (o.when || plate.when));
    const tools = (mission.have || []).slice();
    let board = Sim.startOf(mission), undo = [], tool = mission.tool || tools[0] || 'rub', ghost = how.dashes ? Sim.idea(mission) : null;
    let path = null, finger = null, downAt = null, lastAt = null, moved = false;
    let won = false, help = 0, offered = false, moves = 0, dirty = true, lastCheck = 0, lastTime = 0, lights = 0, shownWords = '';
    Sim.settle(board, 1);                               // (what pops at the start has popped before anybody can mend it)
    s.ahead(linesFor('circuit', how.level, o.data));
    s.root.innerHTML = s.SAY_BAR + `
      <div class="qm-build-strip"><canvas aria-hidden="true"></canvas></div>
      <div class="qm-build-sheet board"><canvas width="1280" height="784" aria-label="${plate.label}: build it here"></canvas></div>
      <div class="qm-build-tools">
        ${tools.map(kind => `<button type="button" class="qg-tool" data-tool="${kind}"><span aria-hidden="true">${PART_MARK[kind] || ''}</span>${Sim.KINDS[kind].name}</button>`).join('')}
        <button type="button" class="qg-tool" data-tool="rub">✖ Rub out</button>
        <button type="button" class="qg-again" data-do="undo">↶ Undo</button>
        <button type="button" class="qg-watch" data-do="idea">💡 Idea</button>
        <button type="button" class="quiz-big qm-build-wand" data-do="show" hidden>✨ Show me</button>
      </div>`;
    s.wireSay();
    const $ = sel => s.root.querySelector(sel);
    const canvas = $('.board canvas'), pen = canvas.getContext('2d');
    const strip = $('.qm-build-strip canvas'), stripPen = strip.getContext('2d');
    const fit = contain(s, canvas, $('.qm-build-sheet'), CW / CH, 80);
    const stripSize = filled(s, strip, $('.qm-build-strip'));
    const state = () => ({ id: how.id, won, help, offered, lights: Math.round(lights * 100) / 100, parts: board.parts.length, level: how.level });
    const refresh = () => {
      s.root.querySelectorAll('[data-tool]').forEach(b => { b.classList.toggle('on', b.dataset.tool === tool); b.disabled = won; });
      ['undo', 'idea', 'show'].forEach(k => { const b = $(`[data-do="${k}"]`); if (b) b.disabled = won; });
      $('[data-do="show"]').hidden = !offered || won;
      $('[data-do="idea"]').hidden = offered && !won;
      s.root.dataset.state = JSON.stringify(state());
      fit();
    };
    const giveClue = () => {
      if (won || ghost || help >= 1) return;
      help = 1; ghost = Sim.idea(mission);
      s.tell(CIRCUIT.clue, 4000);
      refresh();
    };
    const offerWand = () => {
      if (won || offered) return;
      offered = true;
      refresh();
      s.tell(CIRCUIT.offer);
    };
    const nudge = () => {                               // a child who keeps trying without it working is helped sooner
      if (won) return;
      if (!how.dashes && moves >= how.clueMoves) giveClue();
      if (moves >= how.wandMoves) offerWand();
    };
    const bump = () => { dirty = true; moves += 1; refresh(); nudge(); };
    const tried = () => { moves += 1; nudge(); };         // a tap that changed nothing: a try all the same
    const remember = () => { undo.push(Sim.copyOf(board)); if (undo.length > 30) undo.shift(); };
    if (!how.dashes) s.later(how.clueAfter * pace, giveClue);
    s.later(how.wandAfter * pace, offerWand);

    // ---- fingers on the board: as in Circuit Builder, a line from peg to peg, or a tap in a gap ----
    const place = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * CW, (e.clientY - b.top) / b.height * CH]; };
    const reach = p => {
      if (!path) { const first = V.pegAt(p[0], p[1], 26); if (first !== null) path = [first]; return; }
      const last = path[path.length - 1], next = V.pegAt(p[0], p[1], 30);
      if (next === null || next === last || !Sim.near(next, last)) return;
      if (path.length > 1 && path[path.length - 2] === next) path.pop(); else path.push(next);
    };
    const note = words => { shownWords = words; s.show(words); };
    let strokeTried = false;
    const refuse = words => { note(words); if (!strokeTried) { strokeTried = true; tried(); } };      // (one try a stroke)
    const lay = pegs => {
      if (tool === 'wire') {
        const before = Sim.copyOf(board);
        let laid = 0;
        for (let n = 1; n < pegs.length; n++) if (Sim.put(board, 'wire', pegs[n - 1], pegs[n]).ok) laid += 1;
        if (!laid) return;
        undo.push(before);
      } else if (Sim.KINDS[tool]) {
        remember();
        const got = Sim.put(board, tool, pegs[0], pegs[1]);
        if (!got.ok) { undo.pop(); if (got.why === 'fixed') refuse(CIRCUIT.fixed); return; }
      } else return;
      s.pop(); bump();
    };
    const rubAt = p => {
      const part = board.parts.map(q => [V.farFrom(p[0], p[1], q), q]).filter(f => f[0] < 20).sort((f, g) => f[0] - g[0]).map(f => f[1])[0];
      if (!part) return;
      if (part.fixed) { refuse(CIRCUIT.fixed); return; }
      remember();
      Sim.rub(board, part.a, part.b);
      s.pop(); bump();
    };
    const tap = p => {
      const gap = V.gapAt(p[0], p[1]);
      if (!gap || gap.far > 36) return;
      const part = Sim.at(board, gap.a, gap.b);
      if (part && part.blown) { remember(); Sim.mend(part); s.pop(); bump(); return; }          // a new bulb
      if (part && part.kind === 'switch') { part.on = !part.on; s.pop(); bump(); return; }
      if (part && part.kind === 'cell') {
        if (plate.turn) { remember(); Sim.turn(part); s.pop(); s.show(CIRCUIT.turned); bump(); return; }      // (the saucer's radio: a battery the wrong way round)
        refuse(CIRCUIT.battery); return;
      }
      if (part && !(part.kind === 'wire' && !part.fixed && Sim.KINDS[tool] && tool !== 'wire')) { if (part.fixed) refuse(CIRCUIT.fixed); return; }
      if (!Sim.KINDS[tool]) return;
      const ends = V.tapped(tool, gap);
      remember();
      if (Sim.put(board, tool, ends[0], ends[1]).ok) { s.pop(); bump(); } else undo.pop();
    };
    const down = e => {
      if (won || finger !== null) return;
      e.preventDefault();
      finger = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not held */ }
      const p = place(e);
      downAt = p; lastAt = p; moved = false; path = null; strokeTried = false;
      if (tool === 'rub') { rubAt(p); return; }
      if (Sim.KINDS[tool]) reach(p);
    };
    const move = e => {
      if (finger !== e.pointerId) return;
      e.preventDefault();
      const p = place(e);
      if (Math.hypot(p[0] - downAt[0], p[1] - downAt[1]) > 22) moved = true;
      if (tool === 'rub') { rubAt(p); lastAt = p; return; }
      if (!Sim.KINDS[tool]) return;
      const far = Math.hypot(p[0] - lastAt[0], p[1] - lastAt[1]), steps = Math.max(1, Math.ceil(far / 8));      // a fast finger skips no peg
      for (let n = 1; n <= steps; n++) reach([lastAt[0] + (p[0] - lastAt[0]) * n / steps, lastAt[1] + (p[1] - lastAt[1]) * n / steps]);
      lastAt = p;
    };
    const up = e => {
      if (finger !== e.pointerId) return;
      finger = null;
      const pegs = path;
      path = null;
      if (won || tool === 'rub') return;
      if (pegs && pegs.length > 1) { lay(pegs); return; }
      if (!moved) tap(downAt);
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    // ---- done: the fair lights up ----
    const win = async () => {
      won = true; ghost = null;
      s.sound(true);
      refresh();
      await s.tell(praise(), 7000);
      if (!s.live()) return;
      await s.tell(mission.why, 9000);                  // what the child has just found out, in Circuit Builder's words
      if (!s.live()) return;
      await s.nap(500);
      s.end({ done: true, first: help === 0, tries: 1 + help, score: circuitScore(help) });
    };
    const check = () => {
      if (won) return;
      const verdict = mission.goal(board);
      if (verdict === true) { win(); return; }
      const why = Sim.why(board);
      const words = typeof verdict === 'string' ? verdict : (['short', 'popped', 'switch'].includes(why) ? Sim.SAYS[why] : '');
      if (words && words !== shownWords) note(words);
      if (!words && shownWords) { shownWords = ''; s.show(TELL[how.id].tell); }
    };
    const act = {
      undo: () => { if (!won && undo.length) { board = undo.pop(); s.pop(); dirty = true; refresh(); } },
      idea: () => {
        if (won) return;
        ghost = ghost ? null : Sim.idea(mission);
        if (ghost && !how.dashes) help = Math.max(help, 1);
        s.pop(); refresh();
        if (ghost) s.tell(CIRCUIT.clue, 4000);
      },
      show: () => {
        if (won) return;
        help = 2; offered = false;
        remember();
        board = Sim.solved(mission);                    // its own answer, built on its starting board (as Circuit Builder's tests build it)
        Sim.settle(board, 0.5);
        Sim.perform(board, mission);
        ghost = null; dirty = true;
        refresh();
        s.tell(CIRCUIT.showing, 4000);
      },
    };
    s.root.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => { if (!won) { tool = b.dataset.tool; s.pop(); refresh(); } }));
    s.root.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => act[b.dataset.do]()));

    animate(s, (t, now) => {
      const dt = clamp(0.001, 0.05, lastTime ? (now - lastTime) / 1000 : 0.016);
      lastTime = now;
      Sim.step(board, dt);
      board.parts.forEach(p => { const i = p.i || 0; if (Math.abs(i) > 5e-5) p.ph = (p.ph || 0) + Math.sign(i) * Math.min(200, 110 * Math.sqrt(Math.abs(i))) * dt; });
      const glow = board.parts.reduce((most, p) => (p.kind === 'bulb' ? Math.max(most, Math.min(1, Sim.glow(p))) : most), 0);
      lights += (glow - lights) * Math.min(1, dt * 6);
      if (dirty || now - lastCheck > 250) { lastCheck = now; dirty = false; check(); s.root.dataset.state = JSON.stringify(state()); }
      V.paint(pen, canvas.width / CW, board, { t, ghost, path, tool });
      plate.paint(stripPen, stripSize, back, { t, lights: won ? 1 : lights, won, friend: who });
    });
    refresh();
    s.tell(TELL[how.id].tell);
    return s.done;
  }

  // =============================================================================================
  // THE WHISTLE: the Society's secret call, heard and played back on the pipes.
  // =============================================================================================
  const TUNE = {
    intro: 'Every field agent must know the Society\'s secret whistle. Listen carefully!',
    stay: 'Now you! Play the colours in order on the pipes.',
    while: 'Now you! Play it back on the pipes.',
    ear: 'Now you! The first note is played for you. Play the rest on the pipes.',
    miss: ['Not that one. Try another pipe.', 'Hmm, not quite. You can listen again if you like.'],
    hint: 'Try the glowing pipe.',
    done: ['That is the Society\'s whistle! Everyone will come running.', 'Perfect pitch! The whole Society heard that.',
      'What a whistle! The treehouse is ringing with it.'],
    quiet: 'The sound is switched off, so watch the pipes light up instead.',
  };
  // Chapter 2: the song that calls the mothership. Its notes are its own (a ladder that zig-zags upwards), laid on the
  // pipes Copy Cat has at the level, as many and as far apart as Copy Cat's would be, in a rhythm of its own.
  const SHIP = {
    intro: 'This is the song the Little Green Men sing to call their mothership. Listen carefully!',
    miss: ['Oops, that note floated off into space. Try another pipe.', 'Not quite. You can listen to the song again if you like.'],
    done: ['Look up! The mothership heard the song, and here it comes!', 'Beep boop! The mothership is flashing its lights back at us.',
      'What a song! The whole sky is twinkling, and the mothership is on its way.'],
  };
  const ALIEN = {        // for each length: where each note sits (which pipe, lowest first), and on which step
    3: { rows: [2, 3, 4], steps: [0, 2, 4] },
    4: { rows: [3, 4, 5, 4], steps: [0, 2, 3, 4] },
    '4w': { rows: [3, 5, 4, 6], steps: [0, 2, 3, 4] },
    5: { rows: [3, 5, 4, 6, 5], steps: [0, 2, 3, 4, 6] },
    6: { rows: [2, 5, 3, 6, 4, 7], steps: [0, 2, 3, 4, 6, 7] },
    7: { rows: [0, 4, 3, 6, 4, 7, 5], steps: [0, 2, 3, 4, 8, 10, 12] },
    8: { rows: [0, 4, 3, 6, 4, 7, 5, 8], steps: [0, 2, 3, 4, 8, 10, 11, 12] },
  };
  /** The mothership's song at a level, shaped as Copy Cat's phrases are (tunes.js: copying and shape). */
  function alienPhrase(level) {
    const T = window.Tunes, how = T.copying(level), rows = T.shape(how.level).rows.slice(0, 10);
    const pick = ALIEN[how.count === 4 && how.reach > 1 ? '4w' : how.count];
    const notes = pick.rows.map((r, i) => [pick.steps[i], rows[r]]);
    return { notes, rows, length: how.length, show: how.show, given: how.given ? notes[0].slice() : null, tempo: how.tempo, voice: 'box', small: how.small, count: how.count, alien: true };
  }

  // The tunes the tune challenge knows, by the name a chapter gives in data.tune (or ch.tune for its finale):
  //   { intro, miss: [...], done: [...], phrase(level, rng) | ladder (as ALIEN: for each length the pipes and steps),
  //     voice ('flute', 'box', 'piano'...), when, place, strip: 'treehouse' | 'mothership' | paint(pen, size, back, state) }
  // Lines are written in the Vary grammar where the chapter likes; the whistle is Chapter 1's, the mothership Chapter 2's.
  const TUNES = {
    whistle: { intro: TUNE.intro, miss: TUNE.miss, done: TUNE.done, voice: 'flute', when: 'afternoon', strip: 'treehouse' },
    mothership: { intro: SHIP.intro, miss: SHIP.miss, done: SHIP.done, voice: 'box', when: 'starry', strip: 'mothership', ladder: ALIEN, alien: true },
  };
  /** A chapter adds a tune of its own (from its own file). */
  function addTune(id, def) {
    if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,31}$/.test(id)) throw new Error('A tune needs an id of small letters, digits and dashes.');
    if (!def || !def.intro || !Array.isArray(def.done) || !def.done.length) throw new Error(`The tune ${id} needs an intro and its done lines.`);
    TUNES[id] = Object.assign({ miss: TUNE.miss, voice: 'flute', when: 'afternoon', strip: 'treehouse' }, def);
    return TUNES[id];
  }
  /** A tune's phrase at a level: its own maker, its own ladder of notes (laid on Copy Cat's pipes), or Copy Cat's own. */
  function tunePhrase(tn, level, rng) {
    if (typeof tn.phrase === 'function') return tn.phrase(level, rng);
    if (tn.ladder) {
      const T = window.Tunes, how = T.copying(level), rows = T.shape(how.level).rows.slice(0, 10);
      const pick = tn.ladder[how.count === 4 && how.reach > 1 && tn.ladder['4w'] ? '4w' : how.count] || tn.ladder[Object.keys(tn.ladder).filter(k => /^\d+$/.test(k)).sort((a, b) => a - b).pop()];
      const notes = pick.rows.map((r, i) => [pick.steps[i], rows[Math.min(r, rows.length - 1)]]);
      return { notes, rows, length: how.length, show: how.show, given: how.given ? notes[0].slice() : null, tempo: how.tempo, voice: tn.voice || 'box', small: how.small, count: notes.length, alien: !!tn.alien };
    }
    return window.Tunes.phrase(level, rng);
  }

  /** Playing a phrase back, note by note: { state, expect(), press(note) -> { right, done, hint } }.
   *  A wrong note is a miss and the same note is still wanted; two misses on one note light the pipe it wants. */
  function copier(ph) {
    const want = ph.notes.map(n => n[1]);
    const state = { at: ph.given ? 1 : 0, misses: 0, here: 0, hints: 0, want };
    return {
      state,
      expect: () => want[state.at],
      press(note) {
        if (state.at >= want.length) return { right: false, done: true, hint: false };
        if (note === want[state.at]) {
          state.at += 1; state.here = 0;
          return { right: true, done: state.at >= want.length, hint: false };
        }
        state.misses += 1; state.here += 1;
        if (state.here === 2) state.hints += 1;
        return { right: false, done: false, hint: state.here >= 2 };
      },
    };
  }
  /** 100 for no wrong note; less for each; no more than 60 where a pipe had to be lit for the player. */
  const tuneScore = st => (st.misses === 0 ? 100 : Math.max(st.hints ? 40 : 50, Math.min(st.hints ? 60 : 100, 100 - 12 * st.misses)));
  /** The pipes are the sheet's rows (lowest first), each as tall as its note is low, as pan pipes are. */
  const pipeHeights = rows => rows.map((m, i) => Math.round(100 - 45 * i / Math.max(1, rows.length - 1)));

  /** The treehouse, the agent in front of it, and the notes that rise while the whistle is played. */
  function paintTreehouse(c, size, back, o) {
    const { w, h, k } = size, t = o.t || 0;
    if (!(w > 0 && h > 0)) return;
    c.setTransform(k, 0, 0, k, 0, 0);
    cover(c, back, w, h, 0.58);
    const feet = h * 0.97, tall = Math.min(h * 0.62, w * 0.3), x = w * 0.2;
    if (!agent(c, o.hero, x, feet, tall, t, o.playing ? 'sway' : 'float')) {
      c.font = `${Math.round(tall * 0.6)}px system-ui, "Segoe UI Emoji", "Noto Color Emoji", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.fillText('🧭', x, feet - tall * 0.15);
    }
    // the notes, rising and fading, while the whistle sounds (many more, and everywhere, once it is done)
    const many = o.cheer ? 18 : (o.playing ? 6 : 0);
    if (!many) return;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < many; i++) {
      const life = (t * 0.55 + i / many) % 1;
      const nx = (o.cheer ? w * ((i * 37) % 100) / 100 : x + tall * 0.25 + 30 * Math.sin(i * 2.1 + t)) + 14 * Math.sin(t * 2 + i);
      const ny = (o.cheer ? h : feet - tall * 0.7) - life * h * 0.7;
      c.globalAlpha = 1 - life;
      c.font = `${Math.round(18 + (i % 3) * 6)}px system-ui, sans-serif`;
      c.fillStyle = o.inks[i % o.inks.length];
      c.fillText(i % 2 ? '♪' : '♫', nx, ny);
    }
    c.globalAlpha = 1;
  }

  /** The clubhouse under the stars, the agent in front, and the mothership: nearer and brighter with each note played back
   *  right (`got`, 0 to 1), beaming its light down once the song is done. */
  function paintMothership(c, size, back, o) {
    const { w, h, k } = size, t = o.t || 0;
    if (!(w > 0 && h > 0)) return;
    c.setTransform(k, 0, 0, k, 0, 0);
    cover(c, back, w, h, 0.45);
    const got = clamp(0, 1, o.got || 0), come = o.cheer ? 1 : got;
    const sx = w * (0.66 + 0.04 * Math.sin(t * 0.7)), sy = h * (0.12 + 0.2 * come), r = Math.min(w * 0.2, h * 0.32) * (0.55 + 0.45 * come);
    if (o.cheer) {                                  // its light, shining down
      const g = c.createLinearGradient(0, sy, 0, h);
      g.addColorStop(0, 'rgba(160,255,200,0.55)'); g.addColorStop(1, 'rgba(160,255,200,0.05)');
      c.fillStyle = g; c.beginPath(); c.moveTo(sx - r * 0.3, sy); c.lineTo(sx + r * 0.3, sy); c.lineTo(sx + r * 1.1, h); c.lineTo(sx - r * 1.1, h); c.closePath(); c.fill();
    }
    c.save();
    c.translate(sx, sy);
    c.fillStyle = 'rgba(170,230,255,0.6)'; c.beginPath(); c.ellipse(0, -r * 0.18, r * 0.42, r * 0.36, 0, Math.PI, 0); c.fill();
    const hull = c.createLinearGradient(0, -r * 0.3, 0, r * 0.3);
    hull.addColorStop(0, '#d9e1ea'); hull.addColorStop(1, '#7d8a99');
    c.fillStyle = hull; c.beginPath(); c.ellipse(0, 0, r, r * 0.26, 0, 0, 7); c.fill();
    c.fillStyle = '#5b6675'; c.beginPath(); c.ellipse(0, r * 0.08, r * 0.7, r * 0.12, 0, 0, Math.PI); c.fill();
    const n = 9, lit = o.cheer ? n : Math.round(got * n);
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.08 + 0.84 * i / (n - 1)), x = -Math.cos(a) * r * 0.82, y = Math.sin(a) * r * 0.1;
      const on = i < lit, ink = o.inks[i % o.inks.length];
      c.globalAlpha = on ? (o.cheer ? 0.6 + 0.4 * Math.sin(t * 7 + i) : 1) : 0.25;
      c.fillStyle = ink; c.beginPath(); c.arc(x, y, Math.max(2, r * 0.055), 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    c.restore();
    // the agent, singing; and the notes rising while the song is played
    const feet = h * 0.97, tall = Math.min(h * 0.6, w * 0.3), x = w * 0.2;
    if (!agent(c, o.hero, x, feet, tall, t, o.playing || o.cheer ? 'sway' : 'float')) {
      c.font = `${Math.round(tall * 0.6)}px system-ui, "Segoe UI Emoji", "Noto Color Emoji", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.fillText('🧭', x, feet - tall * 0.15);
    }
    if (o.friend) friend(c, o.friend, w * 0.38, feet, tall * 0.62, t, 'portrait');
    const many = o.cheer ? 14 : (o.playing ? 6 : 0);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < many; i++) {
      const life = (t * 0.55 + i / many) % 1;
      const nx = x + tall * 0.25 + (sx - x) * life + 14 * Math.sin(t * 2 + i), ny = feet - tall * 0.7 - (feet - tall * 0.7 - sy) * life;
      c.globalAlpha = 1 - life;
      c.font = `${Math.round(16 + (i % 3) * 5)}px system-ui, sans-serif`;
      c.fillStyle = o.inks[i % o.inks.length];
      c.fillText(i % 2 ? '♪' : '♫', nx, ny);
    }
    c.globalAlpha = 1;
  }

  function tune(host, o) {
    o = o || {};
    const s = session(host, o, 'tune');
    const T = window.Tunes, L = levelOf(o.level);
    const tn = TUNES[o.data && o.data.tune] || TUNES.whistle, ship = tn.strip === 'mothership';      // (the tune asked for, the whistle when none)
    const ph = tn === TUNES.mothership ? alienPhrase(L) : tunePhrase(tn, L, s.rng), track = copier(ph), pipes = ph.rows.slice(), tall = pipeHeights(pipes);
    const sound = window.TuneBuilder && window.TuneBuilder.sounds ? window.TuneBuilder.sounds() : null;
    const long = T.stepSeconds(ph.tempo), letters = L >= 8, voice = tn.voice || 'flute';
    const miss = deck(tn.miss || TUNE.miss, s.rng), cheerLine = deck(tn.done, s.rng);
    const back = backdrop(o.place || tn.place || 'treehouse', o.when || tn.when || 'afternoon');
    if (ship) s.root.classList.add('ship');
    let busy = false, finished = false, playingUntil = 0, cheerFrom = 0, missesSaid = 0;
    s.onStop(() => { try { if (sound) sound.hush(); } catch (e) { /* silent already */ } });
    const nowYou = ph.show === 'stay' ? TUNE.stay : (ph.given ? TUNE.ear : TUNE.while);
    s.ahead(linesFor('tune', L, o.data));
    s.root.innerHTML = s.SAY_BAR + `
      <div class="qm-build-strip"><canvas aria-hidden="true"></canvas></div>
      <div class="qm-build-slots ${ph.show === 'stay' ? 'show' : ''}" aria-label="The whistle, note by note">${ph.notes.map((n, i) =>
        `<i data-slot="${i}" style="--ink:${T.colorOf(n[1])}"></i>`).join('')}</div>
      <div class="qm-build-pipes" role="group" aria-label="The pipes">${pipes.map((m, i) =>
        `<button type="button" class="qm-build-pipe" data-note="${m}" style="--ink:${T.colorOf(m)};--tall:${tall[i]}%" aria-label="${T.nameOf(m)}"><b>${letters ? T.letter(m) : ''}</b></button>`).join('')}</div>
      <div class="qm-build-tools"><button type="button" class="quiz-big hear" data-do="hear">👂 Listen again</button></div>`;
    s.wireSay();
    const $ = sel => s.root.querySelector(sel);
    const strip = $('.qm-build-strip canvas'), stripPen = strip.getContext('2d'), stripSize = filled(s, strip, $('.qm-build-strip'));
    const pipeOf = note => s.root.querySelector(`.qm-build-pipe[data-note="${note}"]`);
    const refresh = () => {
      $('[data-do="hear"]').disabled = busy || finished;
      s.root.querySelectorAll('.qm-build-pipe').forEach(b => { b.disabled = finished; });
      s.root.querySelectorAll('[data-slot]').forEach((el, i) => el.classList.toggle('got', i < track.state.at));
      s.root.dataset.state = JSON.stringify({ want: track.state.want, at: track.state.at, misses: track.state.misses, hints: track.state.hints, busy, finished, show: ph.show, level: L });
    };
    const flash = (note, cls, ms) => {
      const pipe = pipeOf(note);
      if (!pipe) return;
      pipe.classList.remove(cls); void pipe.offsetWidth; pipe.classList.add(cls);
      s.later(ms, () => pipe.classList.remove(cls));
    };
    const unhint = () => { s.root.querySelectorAll('.qm-build-pipe.hint').forEach(b => b.classList.remove('hint')); };
    /** The whistle, played once on the sound's own clock; the pipes light as it plays where the level shows it (or there is no sound). */
    const play = async all => {
      if (busy) return true;
      busy = true;
      refresh();
      try { if (window.Speak) window.Speak.stop(); } catch (e) { /* no voice */ }
      const loud = !!sound && sound.ready();
      const from = loud ? sound.now() + 0.12 : 0, shown = all || ph.show !== 'ear' || !loud;
      ph.notes.forEach(([step, note]) => {
        if (loud) sound.note(voice, note, from + step * long, long * 1.8);
        if (shown) s.later((0.12 + step * long) * 1000, () => flash(note, 'lit', long * 1600));
      });
      const length = (0.12 + ph.length * long + 0.35) * 1000;
      playingUntil = performance.now() + length;
      await s.nap(length);
      busy = false;
      refresh();
      return loud;
    };
    const win = async () => {
      finished = true;
      unhint();
      s.sound(true);
      refresh();
      cheerFrom = performance.now();
      await s.nap(350);
      await play(true);
      await s.tell(cheerLine(), 7000);
      if (!s.live()) return;
      await s.nap(300);
      s.end({ done: true, first: track.state.misses === 0, tries: 1 + track.state.misses, score: tuneScore(track.state) });
    };
    const press = note => {
      if (finished) return;
      if (sound && sound.ready()) sound.note(voice, note, sound.now() + 0.005, long * 1.8);
      flash(note, 'down', 220);
      if (busy) return;                                  // (while the whistle plays, a pipe only sounds)
      const got = track.press(note);
      if (got.right) {
        unhint();
        refresh();
        if (got.done) win();
        return;
      }
      flash(note, 'miss', 500);
      refresh();
      if (got.hint) {
        unhint();
        const wanted = pipeOf(track.expect());
        if (wanted) wanted.classList.add('hint');
        if (track.state.here === 2) s.tell(TUNE.hint, 3000); else s.show(TUNE.hint);
      } else {
        missesSaid += 1;
        const words = miss();
        if (missesSaid % 2) s.tell(words, 4000); else s.show(words);
      }
    };
    s.root.querySelectorAll('.qm-build-pipe').forEach(b => {
      b.addEventListener('pointerdown', e => { e.preventDefault(); press(Number(b.dataset.note)); });
      b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(Number(b.dataset.note)); } });
    });
    $('[data-do="hear"]').addEventListener('click', () => { if (!busy && !finished) { s.pop(); play(false); } });

    const inks = pipes.map(m => T.colorOf(m));
    animate(s, (t, now) => {
      const state = { t, hero: o.hero, friend: o.friend || '', playing: now < playingUntil, cheer: !!cheerFrom && (ship || now - cheerFrom < 6000), got: track.state.at / track.state.want.length, inks };
      if (typeof tn.strip === 'function') { try { tn.strip(stripPen, stripSize, back, state); } catch (e) { paintTreehouse(stripPen, stripSize, back, state); } }
      else if (ship) paintMothership(stripPen, stripSize, back, state);
      else paintTreehouse(stripPen, stripSize, back, state);
    });
    refresh();
    (async () => {
      await s.tell(tn.intro, 7000);
      if (!s.live()) return;
      const loud = await play(false);
      if (!s.live()) return;
      s.tell(loud ? nowYou : TUNE.quiet, 8000);
    })();
    return s.done;
  }

  /** Every line a challenge can say at a level (for the voice to make ahead, and for the tests); `data` as the challenge has it. */
  function linesFor(kind, level, data) {
    if (kind === 'bridge') {
      const how = bridgeFor(level);
      return [BRIDGE[how.tip], BRIDGE.noroad, BRIDGE.here, BRIDGE.short, BRIDGE.stuck, BRIDGE.offer, BRIDGE.showing, BRIDGE.idea]
        .concat(BRIDGE.crossed, BRIDGE.broke, how.purse ? [BRIDGE.coins] : []);
    }
    if (kind === 'circuit') {
      const board = boardOf(data), how = circuitFor(level, data && data.lights), m = window.CircuitSim ? missionOf(how.id) : null;
      return [board.TELL[how.id].tell, CIRCUIT.clue, CIRCUIT.offer, CIRCUIT.showing, CIRCUIT.fixed, CIRCUIT.battery].concat(board.turn ? [CIRCUIT.turned] : [], board.lit, m ? [m.why] : []);
    }
    if (kind === 'tune') {
      const tn = TUNES[data && data.tune] || TUNES.whistle;
      return [tn.intro, TUNE.stay, TUNE.while, TUNE.ear, TUNE.hint, TUNE.quiet].concat(tn.miss || TUNE.miss, tn.done);
    }
    return [];
  }

  return { bridge, circuit, tune, bridgeFor, circuitFor, shownBridge, bridgeScore, circuitScore, copier, tuneScore, pipeHeights, linesFor, deck, setPace,
    alienPhrase, BRIDGE, CIRCUIT, FAIR, TUNE, BEACON, SAUCER, IGNITION, WORM, BOARDS, SHIP, ALIEN, TUNES, addTune, tunePhrase };
})();

window.QuestBuild = QuestBuild;
window.QuestMinis.bridge = QuestBuild.bridge;
window.QuestMinis.circuit = QuestBuild.circuit;
window.QuestMinis.tune = QuestBuild.tune;
if (typeof module !== 'undefined') module.exports = QuestBuild;
