/* OmniDex bridge.js — Bridge Builder, QuizDex's building game.
 *
 * There is a gap, with water under it. The player draws a bridge with a finger: ROAD to drive
 * on, and WOOD, STEEL or CABLE to hold it up, fixed to the rock wherever a line ends on one of
 * the bolts; where the water is shallow enough a PILLAR can be stood, and its top is a bolt
 * too. Everything costs coins, and a place has only so many. Then five things try to cross, one
 * after another, each harder to carry than the last. While something is on the bridge every
 * piece shows how hard it is working, green to red; a piece worked past its strength snaps. A
 * star for each crossing, a coin medal for a bridge that carries all five for no more than the
 * place's par, and a score for the hall of fame: for what was carried, for what it cost, and
 * for what the hardest-worked piece had in hand.
 *
 * Fingers are not rulers. While a line is being drawn the sheet shows it as it would be laid:
 * straightened, and joined to the bolt, the joint or the piece its ends are nearest to.
 *
 * There are twelve places. Each has its own rock to build from and its own trouble: a wider
 * gap, a far bank that is higher, towers to hang things from, a ship that needs room to pass,
 * loads that come three at a time.
 *
 * How the bridge behaves is in bridgephys.js. This file is the sheet, the tools and the show.
 */
const Bridge = (function () {
  'use strict';

  const P = BridgePhys;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const W = 640, H = 400;                              // the site, in its own units
  const INK = { road: '#aeb6bf', wood: '#c08552', steel: '#6fa8d6', rope: '#ead9a4', pillar: '#8f8779' };
  const WIDE = { road: 7, wood: 4.5, steel: 5.5, rope: 2.4 };
  const KEEP = 'quiz_bridge';
  const coins = n => String(Math.round(n));
  const named = kind => (kind === 'pillar' ? P.PILLAR : P.KINDS[kind]);
  const price = kind => String(named(kind).price).replace(/\.0$/, '');
  const cap = words => words[0].toUpperCase() + words.slice(1);
  const here = load => `Here ${load.convoy ? 'come' : 'comes'} ${load.name}`;       // one comes, three come
  const thousands = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  // how hard a piece is working, as a colour: at ease, working, near its limit
  function strain(part) {
    if (part < 0.45) return '#4ade80';
    if (part < 0.75) return '#FFCB05';
    if (part < 0.92) return '#ff9f43';
    return '#ff5d5d';
  }

  // the ground a bolt stands over: a bank, or a rock in the middle (null: it is on a rock face)
  function under(site, x) {
    if (x <= site.gap[0]) return site.deck;
    if (x >= site.gap[1]) return P.rightOf(site);
    const pier = (site.piers || []).find(p => x >= p[0] && x <= p[1]);
    return pier ? pier[2] : null;
  }

  /** Draw a site, and on it either a bridge being built (`design`) or one being crossed (`world`).
   *  `pillars`: the pillars of the bridge, [x, top, height]. `plan`: a line or a pillar as it would be laid. */
  function paint(c, S, site, o) {
    const k = S / W, t = o.t || 0, high = P.rightOf(site), top = Math.min(site.deck, high);
    c.save();
    c.scale(k, k);
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0d1826'); sky.addColorStop(1, '#1d3247');
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,255,255,0.75)';
    [[52, 38], [118, 76], [205, 30], [296, 62], [388, 24], [446, 84], [534, 46], [596, 96], [164, 112], [488, 128]].forEach(([x, y], i) => {
      c.globalAlpha = 0.35 + 0.3 * Math.abs(Math.sin(t * 0.7 + i)); c.fillRect(x, y, 2, 2);
    });
    c.globalAlpha = 1;
    c.beginPath(); c.arc(560, 58, 20, 0, 7); c.fillStyle = '#f3ecd2'; c.fill();
    c.beginPath(); c.arc(552, 52, 18, 0, 7); c.fillStyle = '#0f1c2c'; c.fill();
    c.fillStyle = '#15283a';                           // far hills
    c.beginPath(); c.moveTo(0, site.deck);
    [[70, top - 46], [150, top - 18], [250, top - 60], [360, top - 24], [470, top - 54], [570, top - 20], [640, top - 40]].forEach(p => c.lineTo(p[0], p[1]));
    c.lineTo(W, high); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fill();
    // a pillar: a column of stone from its top down to the ground it stands on
    const column = (x, y, tall, faint) => {
      c.globalAlpha = faint || 1;
      c.fillStyle = INK.pillar; c.fillRect(x - 7, y, 14, tall);
      c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(x + 2, y, 5, tall);
      c.fillStyle = '#a39b8c'; c.fillRect(x - 10, y - 3, 20, 6);
      c.globalAlpha = 1;
    };
    (o.pillars || []).forEach(p => column(p[0], p[1], p[2]));
    // the water, moving a little
    c.fillStyle = '#17507a';
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) c.lineTo(x, site.water - 12 + 3 * Math.sin(x / 38 + t * 1.6));
    c.lineTo(W, H); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.10)';
    for (let x = 14; x < W; x += 58) c.fillRect(x + 10 * Math.sin(t + x), site.water + 6 + (x % 3) * 9, 22, 2);
    (o.pillars || []).forEach(p => {                   // and what stands in the water is seen through it
      const wet = Math.max(p[1], site.water - 8);
      if (p[1] + p[2] > wet) column(p[0], wet, p[1] + p[2] - wet, 0.4);
    });
    // the ship, and (while building) the room it needs
    if (site.keep) {
      const [x0, x1, y0] = site.keep, mid = (x0 + x1) / 2, bob = 2.5 * Math.sin(t * 1.3);
      if (!o.world) {
        c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(x0, y0, x1 - x0, site.water - 12 - y0);
        c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1.5; c.setLineDash([6, 6]);
        c.strokeRect(x0, y0, x1 - x0, site.water - 12 - y0); c.setLineDash([]);
      }
      c.font = `${Math.min(110, (site.water - y0) * 0.72)}px system-ui, "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillStyle = '#fff';
      c.fillText('⛵', mid + 6 * Math.sin(t * 0.4), site.water - 2 + bob);
    }
    // the rock: both banks, the ones in the middle, and a tower under every bolt that is up in the air
    const rock = (pts, color) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fillStyle = color || '#3a2f27'; c.fill(); };
    site.anchors.forEach(([x, y]) => {
      const ground = under(site, x);
      if (ground === null || y > ground - 14) return;
      const mid = x <= site.gap[0] ? x - 9 : (x >= site.gap[1] ? x + 9 : x);
      rock([[mid - 13, ground], [mid - 8, y - 6], [mid + 8, y - 6], [mid + 13, ground]], '#4d4036');
      rock([[mid - 11, y - 6], [mid - 11, y - 11], [mid + 11, y - 11], [mid + 11, y - 6]], '#5d4e42');
    });
    rock([[0, site.deck], [site.gap[0], site.deck], [site.gap[0] - 14, H], [0, H]]);
    rock([[W, high], [site.gap[1], high], [site.gap[1] + 14, H], [W, H]]);
    (site.piers || []).forEach(p => rock([[p[0], p[2]], [p[1], p[2]], [p[1] + 8, H], [p[0] - 8, H]]));
    c.fillStyle = '#2f7a43';
    c.fillRect(0, site.deck - 3, site.gap[0], 6); c.fillRect(site.gap[1], high - 3, W - site.gap[1], 6);
    c.lineCap = 'round'; c.lineJoin = 'round';

    // one piece; `sag` bends it downwards (a cable that has gone slack)
    const piece = (ax, ay, bx, by, kind, color, sag) => {
      c.strokeStyle = color; c.lineWidth = WIDE[kind] || 4.5;
      c.beginPath(); c.moveTo(ax, ay);
      if (sag > 0.5) c.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag * 2, bx, by); else c.lineTo(bx, by);
      c.stroke();
    };
    if (o.world) {                                     // being crossed: every piece shows how hard it is working
      const w = o.world;
      w.sticks.forEach(s => {
        if (s.broken || s.kind === 'edge') return;
        const a = w.nodes[s.a], b = w.nodes[s.b];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const sag = s.pull && d < s.rest ? Math.min(40, Math.sqrt(s.rest * s.rest - d * d) / 2) : 0;
        piece(a.x, a.y, b.x, b.y, s.kind, o.plain ? INK[s.kind] : strain(s.felt / s.strength), sag);
      });
      w.nodes.forEach(n => {
        if (n.unseen) return;
        c.beginPath(); c.arc(n.x, n.y, n.fixed ? 5 : 3, 0, 7);
        c.fillStyle = n.fixed ? '#FFCB05' : '#e9edf3'; c.fill();
      });
      // what is crossing: each one's picture rides on its own wheels (a picture has its own wheels, or feet)
      const ride = (x, y, turn, picture, tall) => {
        c.save();
        c.translate(x, y); c.rotate(turn); c.scale(-1, 1);          // the pictures face left as they come: turned to face the way they go
        c.font = `${tall}px system-ui, "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
        c.textAlign = 'center'; c.textBaseline = 'bottom';
        c.fillText(picture, 0, tall * 0.16);
        c.restore();
      };
      w.bodies.forEach(body => {
        const load = body.load, first = w.wheels[body.first], last = w.wheels[body.first + body.count - 1], r = first.r;
        const turn = body.count > 1 ? Math.atan2(last.y - first.y, last.x - first.x) : 0;
        if (load.cars) {
          load.cars.forEach(([at, picture]) => {
            const f = at / load.wheels[load.wheels.length - 1][0];
            ride(first.x + (last.x - first.x) * f, first.y + (last.y - first.y) * f + r, turn, picture, load.tall);
          });
        } else {
          const bob = load.wheels.length === 1 ? 2 * Math.abs(Math.sin(t * 9)) : 0;
          ride((first.x + last.x) / 2, (first.y + last.y) / 2 + r - bob, turn, load.picture, load.tall);
        }
      });
    } else {                                           // being built (or somebody's bridge being looked at)
      const d = o.design;
      d.pieces.forEach(p => { const a = d.joints[p.a], b = d.joints[p.b]; piece(a.x, a.y, b.x, b.y, p.kind, INK[p.kind]); });
      (o.broke || []).forEach(q => {                   // where it gave way last time, for a moment
        c.strokeStyle = 'rgba(255,93,93,0.9)'; c.lineWidth = 3; c.setLineDash([5, 5]);
        c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.stroke(); c.setLineDash([]);
      });
      (o.ghost || []).forEach(([kind, pts]) => {       // an idea, shown faintly
        c.strokeStyle = INK[kind]; c.globalAlpha = 0.6; c.lineWidth = 4; c.setLineDash([8, 8]);
        c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); c.lineTo(pts[1][0], pts[1][1]); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      });
      d.joints.forEach(j => {
        const near = o.at && Math.hypot(o.at[0] - j.x, o.at[1] - j.y) < 18;
        if (j.fixed) {                                 // a bolt in the rock, or the top of a pillar: a line that ends here is held
          c.beginPath(); c.arc(j.x, j.y, near ? 11 : 8 + 1.5 * Math.sin(t * 3), 0, 7); c.strokeStyle = 'rgba(255,203,5,0.55)'; c.lineWidth = 2; c.stroke();
          c.beginPath(); c.arc(j.x, j.y, 5, 0, 7); c.fillStyle = '#FFCB05'; c.fill();
        } else {
          c.beginPath(); c.arc(j.x, j.y, near ? 6 : 3, 0, 7); c.fillStyle = near ? '#fff' : '#e9edf3'; c.fill();
        }
      });
      // what the finger is drawing, as it would be laid: straight, and joined where its ends would join
      const plan = o.plan;
      if (plan && plan.runs && plan.runs.length) {
        const bad = !!plan.why;
        c.globalAlpha = 0.85;
        plan.runs.forEach(r => piece(r[0], r[1], r[2], r[3], o.kind, bad ? '#ff7b7b' : INK[o.kind]));
        c.globalAlpha = 1;
        const first = plan.runs[0], last = plan.runs[plan.runs.length - 1];
        [[first[0], first[1]], [last[2], last[3]]].forEach(e => {
          c.beginPath(); c.arc(e[0], e[1], 9, 0, 7); c.strokeStyle = bad ? '#ff7b7b' : '#fff'; c.lineWidth = 2.5; c.stroke();
        });
      } else if (o.line && o.line.length > 1) {        // too short to be a line yet: as the finger went
        c.strokeStyle = INK[o.kind] || '#fff'; c.lineWidth = WIDE[o.kind] || 4.5; c.globalAlpha = 0.6;
        c.beginPath(); o.line.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); c.globalAlpha = 1;
      }
      if (plan && plan.top) {                          // a pillar as it would stand
        if (plan.tall) column(plan.top[0], plan.top[1], plan.tall, 0.55);
        c.beginPath(); c.arc(plan.top[0], plan.top[1], 9, 0, 7); c.strokeStyle = plan.why ? '#ff7b7b' : '#fff'; c.lineWidth = 2.5; c.stroke();
      }
      if (plan && plan.price !== undefined && o.at) {  // and what it would cost, beside the finger
        const words = `🪙 ${coins(plan.price)}`, x = Math.max(34, Math.min(W - 34, o.at[0])), y = Math.max(22, o.at[1] - 34);
        c.font = 'bold 15px system-ui, "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = 'rgba(10,14,20,0.82)'; c.fillRect(x - 30, y - 12, 60, 24);
        c.fillStyle = plan.why === 'coins' ? '#ff7b7b' : '#FFCB05'; c.fillText(words, x, y + 1);
      }
    }
    (o.splash || []).forEach(s => {
      c.font = '30px system-ui, "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; c.textAlign = 'center';
      c.fillText('💦', s[0], site.water - 14 - 20 * s[1]);
    });
    c.restore();
  }

  const copy = d => P.copyOf(d);
  const pillarsOf = d => d.joints.filter(j => j.pillar).map(j => [j.x, j.y, j.pillar]);
  // joints that hold nothing are dropped (the bolts and the pillars stay); the pieces are told their joints' new numbers
  function tidy(d) {
    const used = new Set();
    d.pieces.forEach(p => { used.add(p.a); used.add(p.b); });
    const to = [];
    const joints = [];
    d.joints.forEach((j, i) => { if (j.fixed || used.has(i)) { to[i] = joints.length; joints.push(j); } });
    d.joints = joints;
    d.pieces.forEach(p => { p.a = to[p.a]; p.b = to[p.b]; });
    return d;
  }
  /** Is a bridge that was kept still one for this place? (Its bolts are the place's bolts, and it is made of what the place has.) */
  function fits(site, d) {
    return !!d && Array.isArray(d.joints) && Array.isArray(d.pieces) && d.joints.length >= site.anchors.length &&
      site.anchors.every((a, i) => d.joints[i] && d.joints[i].fixed && d.joints[i].x === a[0] && d.joints[i].y === a[1]) &&
      d.joints.every((j, i) => i < site.anchors.length || !j.fixed || (j.pillar > 0 && site.kinds.includes('pillar'))) &&
      d.pieces.every(p => !!P.KINDS[p.kind] && site.kinds.includes(p.kind) && d.joints[p.a] && d.joints[p.b]);
  }

  /** What a level is asked to get across, how much help it is given, and how many of the places its score is counted over. */
  function asked(L) {
    if (L <= 4) return { loads: 3, idea: true, more: 1.5, sites: 4 };   // three of the five; an idea is shown; half as many coins again
    if (L <= 6) return { loads: 4, idea: false, more: 1.25, sites: 4 };
    if (L <= 9) return { loads: 5, idea: false, more: 1.1, sites: 4 };   // (a child's score is counted over the first four places, as it always was)
    return { loads: 5, idea: false, more: 1, sites: P.SITES.length };
  }
  /** The score for the stars won: all of them over the places counted for the level. */
  function score(stars, level) {
    return Math.min(100, Math.round(100 * stars / (asked(level).sites * 5)));
  }

  QuizDex.register({
    id: 'bridge', title: 'Bridge Builder', icon: '🌉', subject: 'science', min: 4, max: 14, steps: [4, 5, 7, 10],
    blurb: 'Draw a bridge of road, wood, steel and cable, on pillars if you like. Then five things try to cross it. Twelve places to build.',
    start(ctx) {
      const help = asked(ctx.level);
      const who = ctx.player || 'somebody';             // whose bridges and stars these are, on this screen
      let kept = {};
      try { kept = JSON.parse(localStorage.getItem(KEEP) || '{}'); } catch (e) { kept = {}; }
      const mine = kept[who] = kept[who] || {};
      ['stars', 'bridges', 'cheap', 'worth'].forEach(key => { if (!mine[key] || typeof mine[key] !== 'object') mine[key] = {}; });
      const save = () => { try { localStorage.setItem(KEEP, JSON.stringify(kept)); } catch (e) { /* this time only */ } };
      let at = P.SITES.findIndex(s => (mine.stars[s.id] || 0) < help.loads);
      if (at < 0) at = P.SITES.findIndex(s => !(mine.cheap[s.id] <= s.par));        // all crossed: the first place without its medal
      if (at < 0) at = 0;
      let site = null, loads = [], design = null, undo = [], tool = 'road', mode = 'build', world = null, line = null, finger = null, hover = null;
      let ghost = null, broke = [], splash = [], frame = 0, gone = false, best = 0, runId = 0, fast = !!mine.fast, listed = false;
      let preview = null, shown = null;                 // a line or pillar as it would be laid; somebody's bridge from the hall of fame
      const began = Date.now();
      this.stop = () => { gone = true; cancelAnimationFrame(frame); };
      ctx.ahead(['Draw a bridge. Then press Go!', 'Road is for driving on. Wood holds it up.', 'The bridge held!', 'Oh no! The bridge broke.', 'It is stuck. Make the road smoother.',
        'Every one of them got across!'].concat(P.ORDER.map(l => `${here(P.LOADS[l])}.`)));

      ctx.stage.innerHTML = `
        <div class="qg-round qg-bridge">
          <div class="qg-bridge-top">
            <button type="button" class="qg-again" data-do="back" aria-label="The place before">‹</button>
            <button type="button" class="qg-bridge-name" data-do="list" aria-label="All the places"><b></b><span class="qg-bridge-stars" aria-label="Stars won here"></span></button>
            <button type="button" class="qg-again" data-do="fame" aria-label="The hall of fame">🏆</button>
            <button type="button" class="qg-again" data-do="on" aria-label="The next place">›</button>
          </div>
          <div class="qg-bridge-sheet"><canvas class="qg-canvas" width="1280" height="800" aria-label="The place to build: draw the bridge here"></canvas>
            <div class="qg-bridge-list" hidden></div></div>
          <div class="qg-bridge-line" aria-label="What will try to cross. Tap one to try the bridge with that one alone."></div>
          <div class="qg-bridge-left" data-left="coins"><i></i><b></b></div>
          <div class="qg-bridge-tools">
            <span class="qg-bridge-kinds" role="group" aria-label="What to build with"></span>
            <button type="button" class="qg-tool" data-tool="rub">✖ Rub out</button>
            <button type="button" class="qg-again" data-do="undo">↶ Undo</button>
            <button type="button" class="qg-clear" data-do="clear">Start over</button>
            <button type="button" class="qg-watch" data-do="idea">💡 Idea</button>
            <button type="button" class="qg-again qg-bridge-fast" data-do="fast" aria-pressed="false" aria-label="Faster">⏩</button>
            <button type="button" class="quiz-big" data-do="go">Go!</button>
          </div>
          <div class="qg-foot"><div class="qg-say" aria-live="polite"></div><button type="button" class="qg-skip" data-do="done">I am done</button></div>
        </div>`;
      const root = ctx.stage.querySelector('.qg-bridge');
      const canvas = root.querySelector('canvas'), pen = canvas.getContext('2d');
      const say = root.querySelector('.qg-say'), list = root.querySelector('.qg-bridge-list');
      const purse = root.querySelector('.qg-bridge-left');
      const $ = sel => root.querySelector(sel);

      const have = () => site.coins * help.more;                 // the coins there are to spend here, at this level
      const budget = () => Object.assign({}, site, { coins: have() });
      const stars = id => Math.min(5, mine.stars[id] || 0);
      const thrifty = s => mine.cheap[s.id] !== undefined && mine.cheap[s.id] <= s.par + 0.05;
      const refresh = () => {
        $('.qg-bridge-name b').textContent = `${at + 1}. ${site.name}`;
        const won = stars(site.id);
        $('.qg-bridge-stars').innerHTML = loads.map((l, i) => `<span class="${i < won ? 'won' : ''}">★</span>`).join('') + (thrifty(site) ? '<span class="won coin" title="A thrifty bridge">🪙</span>' : '');
        $('.qg-bridge-line').innerHTML = loads.map((l, i) => `<button type="button" class="${i < best ? 'over' : ''} ${i >= help.loads ? 'extra' : ''}" data-load="${l}" aria-label="Try the bridge with ${_esc(P.LOADS[l].name)} alone">${P.LOADS[l].picture}${P.LOADS[l].convoy ? '<small>×' + P.LOADS[l].convoy.length + '</small>' : ''}</button>`).join('<i>›</i>');
        $('.qg-bridge-line').querySelectorAll('[data-load]').forEach(b => b.addEventListener('click', () => { if (mode === 'build') go(loads.indexOf(b.dataset.load)); }));
        if (mode === 'build') {
          const spent = P.cost(design), left = Math.max(0, have() - spent), record = mine.cheap[site.id];
          purse.classList.remove('work');
          purse.querySelector('i').style.width = Math.round(100 * left / have()) + '%';
          purse.querySelector('i').style.background = '';
          purse.querySelector('b').textContent = `🪙 ${coins(left)} left of ${coins(have())} · par ${site.par}${record !== undefined ? ' · your best ' + coins(record) : ''}`;
        }
        $('[data-do="back"]').disabled = at === 0 || mode !== 'build';
        $('[data-do="on"]').disabled = at === P.SITES.length - 1 || mode !== 'build';
        $('[data-do="list"]').disabled = mode !== 'build';
        $('[data-do="fame"]').disabled = mode !== 'build';
        root.querySelectorAll('.qg-bridge-tools button').forEach(b => { if (b.dataset.do !== 'go' && b.dataset.do !== 'fast') b.disabled = mode !== 'build'; });
        root.querySelectorAll('.qg-bridge-line button').forEach(b => { b.disabled = mode !== 'build'; });
        $('[data-do="go"]').textContent = mode === 'build' ? 'Go!' : 'Stop';
        $('[data-do="fast"]').classList.toggle('on', fast);
        $('[data-do="fast"]').setAttribute('aria-pressed', String(fast));
      };
      const pick = kind => {
        tool = kind;
        root.querySelectorAll('[data-tool]').forEach(o => o.classList.toggle('on', o.dataset.tool === kind));
      };
      const open = (index, quiet) => {
        at = index;
        site = P.SITES[at];
        loads = P.loadsOf(site);
        design = P.blank(site);
        const was = mine.bridges[site.id];
        if (fits(site, was)) design = copy(was);         // the bridge left here last time
        undo = []; broke = []; ghost = null; best = 0; mode = 'build'; world = null; preview = null; shown = null;
        $('.qg-bridge-kinds').innerHTML = site.kinds.map(kind =>
          `<button type="button" class="qg-tool" data-tool="${kind}"><i class="${kind === 'pillar' ? 'tall' : ''}" style="--ink:${INK[kind]}"></i>${named(kind).name}<small>${price(kind)}</small></button>`).join('');
        root.querySelectorAll('.qg-bridge-kinds [data-tool]').forEach(b => b.addEventListener('click', () => pick(b.dataset.tool)));
        pick(site.kinds.includes(tool) || tool === 'rub' ? tool : 'road');
        refresh();
        if (help.idea && !design.pieces.length) ghost = P.idea(site);
        say.textContent = design.pieces.length ? 'Your bridge is as you left it. Press Go!' : site.tip;
        ctx.ahead(loads.map(l => `${here(P.LOADS[l])}.`).concat([site.tip]));
        if (!quiet && !design.pieces.length) ctx.say(site.tip);
      };
      const changed = () => { mine.bridges[site.id] = copy(design); save(); refresh(); };

      // ---- all the places, to choose from ----
      const shut = () => { listed = false; list.hidden = true; };
      const showList = () => {
        listed = true;
        list.hidden = false;
        list.innerHTML = `<div class="qg-bridge-places">${P.SITES.map((s, i) => `
          <button type="button" class="${i === at ? 'on' : ''}" data-place="${i}">
            <b>${i + 1}. ${_esc(s.name)}</b>
            <span class="qg-bridge-stars">${[0, 1, 2, 3, 4].map(n => `<span class="${n < stars(s.id) ? 'won' : ''}">★</span>`).join('')}${thrifty(s) ? '<span class="won coin">🪙</span>' : ''}</span>
            <small>${s.kinds.map(kind => `<i class="${kind === 'pillar' ? 'tall' : ''}" style="--ink:${INK[kind]}"></i>`).join('')} ${P.loadsOf(s).map(l => P.LOADS[l].picture).join('')}</small>
          </button>`).join('')}</div>
          <button type="button" class="qg-again" data-place="">Back to ${_esc(site.name)}</button>`;
        list.querySelectorAll('[data-place]').forEach(b => b.addEventListener('click', () => {
          shut();
          if (b.dataset.place !== '' && Number(b.dataset.place) !== at) open(Number(b.dataset.place));
        }));
      };

      // ---- the hall of fame: the best bridges at this place, and who leads at the others ----
      const showFame = async () => {
        listed = true;
        list.hidden = false;
        list.innerHTML = '<div class="qg-bridge-fame"><b>🏆 The hall of fame</b><p>Looking…</p></div>';
        let fame = {};
        try { fame = (await (await fetch('/api/bridge/fame')).json()).fame || {}; } catch (e) { fame = null; }
        if (!listed || gone) return;
        const best_ = fame && fame[site.id] ? fame[site.id] : [];
        const rows = best_.map((r, i) => `
          <button type="button" class="qg-bridge-famed ${r.name === who ? 'me' : ''}" data-see="${_esc(r.name)}">
            <i>${i + 1}</i><b>${_esc(r.name)}</b><em>${thousands(r.score)}</em>
            <small>${r.loads} of 5 carried · 🪙 ${coins(r.cost)} · hardest-worked piece ${Math.round(Math.min(1, r.worst) * 100)}%</small>
          </button>`).join('');
        const leaders = P.SITES.map((s, i) => { const top = fame && fame[s.id] && fame[s.id][0]; return `<span class="${i === at ? 'on' : ''}">${i + 1}. ${_esc(s.name)}: ${top ? `<b>${_esc(top.name)}</b> ${thousands(top.score)}` : '—'}</span>`; }).join('');
        list.innerHTML = `<div class="qg-bridge-fame">
            <b>🏆 The hall of fame: ${_esc(site.name)}</b>
            <p>${fame === null ? 'The hall of fame cannot be reached just now.' : (rows ? 'A score is for what the bridge carried, for what it cost, and for what its hardest-worked piece had in hand. Tap a bridge to look at it.' : 'No bridge here yet. Build one, press Go!, and yours is the first.')}</p>
            ${rows}
            <div class="qg-bridge-leaders">${leaders}</div>
          </div>
          <button type="button" class="qg-again" data-shut="">Back to ${_esc(site.name)}</button>`;
        list.querySelector('[data-shut]').addEventListener('click', shut);
        list.querySelectorAll('[data-see]').forEach(b => b.addEventListener('click', async () => {
          let got = null;
          try { got = (await (await fetch(`/api/bridge/fame/bridge?site=${encodeURIComponent(site.id)}&name=${encodeURIComponent(b.dataset.see)}`)).json()).design; } catch (e) { got = null; }
          if (gone || !got || !Array.isArray(got.joints) || !Array.isArray(got.pieces)) return;
          shut();
          shown = { design: got, who: b.dataset.see };
          say.textContent = `${b.dataset.see}'s bridge. Tap the sheet to go back to yours.`;
        }));
      };

      // ---- drawing on the sheet ----
      const place = event => { const b = canvas.getBoundingClientRect(); return [(event.clientX - b.left) / b.width * W, (event.clientY - b.top) / b.height * H]; };
      const down = event => {
        if (mode !== 'build' || finger !== null) return;
        event.preventDefault();
        if (shown) { shown = null; say.textContent = ''; return; }          // somebody's bridge was being looked at: back to one's own
        finger = event.pointerId;
        try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not held */ }
        const p = place(event);
        hover = p; ghost = null; broke = []; preview = null;
        if (tool === 'rub') { undo.push(copy(design)); if (P.rubOut(design, p[0], p[1], 16)) changed(); line = null; return; }
        if (tool === 'pillar') { line = null; preview = P.planPillar(budget(), design, p[0], p[1]); return; }
        line = [p];
      };
      const move = event => {
        if (finger !== event.pointerId) return;
        event.preventDefault();
        const p = place(event);
        hover = p;
        if (tool === 'rub') { if (P.rubOut(design, p[0], p[1], 16)) changed(); return; }
        if (tool === 'pillar') { preview = P.planPillar(budget(), design, p[0], p[1]); return; }
        if (line && Math.hypot(p[0] - line[line.length - 1][0], p[1] - line[line.length - 1][1]) > 2) { line.push(p); preview = P.plan(budget(), design, line, tool); }
      };
      const refused = (why, what) => {
        if (why === 'room') say.textContent = 'The ship needs that room. Build over it, not through it.';
        if (why === 'there') say.textContent = 'There is a bolt there already.';
        if (why === 'low') say.textContent = 'A pillar stands up from the ground. Put its top higher.';
        if (why === 'coins') {
          say.textContent = `Not enough coins for that ${what}. Rub something out, or use something cheaper.`;
          purse.classList.remove('out'); void purse.offsetWidth; purse.classList.add('out');
        }
      };
      const up = event => {
        if (finger !== event.pointerId) return;
        const p = hover;
        finger = null; hover = null; preview = null;
        if (tool === 'rub') { tidy(design); changed(); return; }
        const before = copy(design);
        if (tool === 'pillar') {
          const got = p ? P.tryPillar(budget(), design, p[0], p[1]) : { added: 0, why: '' };
          if (got.added > 0) { undo.push(before); ctx.pop(); changed(); say.textContent = ''; } else refused(got.why, 'pillar');
          return;
        }
        const drawn = line;
        line = null;
        if (!drawn || drawn.length < 2) return;
        const got = P.tryLine(budget(), design, drawn, tool);
        if (got.added > 0) { undo.push(before); if (undo.length > 40) undo.shift(); ctx.pop(); changed(); say.textContent = ''; return; }
        refused(got.why, `much ${P.KINDS[tool].name.toLowerCase()}`);
      };
      canvas.addEventListener('pointerdown', down);
      canvas.addEventListener('pointermove', move);
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);

      // ---- the crossing: all five in turn, or (`only`) one of them alone, to try the bridge ----
      const run = async only => {
        const my = ++runId, trial = only !== undefined;
        mode = 'run'; broke = []; ghost = null; best = 0; preview = null; shown = null;
        refresh();
        purse.classList.add('work');
        let worst = 0;
        const order = trial ? [only] : loads.map((l, i) => i);
        for (const i of order) {
          const name = loads[i], load = P.LOADS[name];
          world = P.world(site, design, name);
          root.querySelectorAll('.qg-bridge-line [data-load]').forEach(el => el.classList.toggle('now', el.dataset.load === name));
          say.textContent = trial ? `A try with ${load.name} alone…` : `${here(load)}…`;
          ctx.say(`${here(load)}.`);
          let cracked = false;
          while (world.state === 'crossing') {
            await new Promise(resolve => requestAnimationFrame(resolve));
            if (gone || my !== runId) return;
            for (let n = fast ? 3 : 1; n > 0 && world.state === 'crossing'; n--) {
              const snapped = P.step(world);
              if (snapped.length && !cracked) { cracked = true; ctx.sound(false); }
            }
            world.wheels.forEach(b => { if (b.y > site.water - 6 && !b.wet) { b.wet = true; splash.push([b.x, 0]); } });
            // the purse shows how hard the hardest-worked piece is working
            const part = Math.min(1, world.now || 0);
            purse.querySelector('i').style.width = Math.round(part * 100) + '%';
            purse.querySelector('i').style.background = strain(part);
            purse.querySelector('b').textContent = `The hardest-worked piece: ${Math.round(part * 100)}%`;
          }
          worst = Math.max(worst, world.worst);
          if (world.state !== 'crossed') {
            // where it gave way is shown on the bridge as it was built
            broke = world.sticks.filter(s => s.broken && s.kind !== 'edge').map(s => { const a = design.joints[s.a], b = design.joints[s.b]; return a && b ? [a.x, a.y, b.x, b.y] : null; }).filter(Boolean);
            const words = world.state === 'stuck' ? `${cap(load.name)} ${load.convoy ? 'are' : 'is'} stuck. Make the road smoother.` :
              (world.snapped.length ? `Oh no! The bridge broke under ${load.name}. Make it stronger where it turned red.` : `Oh no! ${cap(load.name)} fell in. Does the road reach all the way?`);
            say.textContent = words;
            ctx.say(world.state === 'stuck' ? 'It is stuck. Make the road smoother.' : 'Oh no! The bridge broke.');
            await wait(1700);
            if (gone || my !== runId) return;
            break;
          }
          if (!trial) best = i + 1;
          ctx.sound(true);
          refresh();
          purse.classList.add('work');
          root.querySelectorAll('.qg-bridge-line [data-load]').forEach(el => el.classList.remove('now'));
          await wait(500);
          if (gone || my !== runId) return;
          if (trial) say.textContent = `${cap(load.name)} got across. The hardest-worked piece was at ${Math.round(Math.min(1, worst) * 100)}%.`;
        }
        const spent = P.cost(design);
        let medal = false, value = null, record = false;
        if (!trial) {
          if (best > (mine.stars[site.id] || 0)) mine.stars[site.id] = best;
          if (best >= loads.length) {
            medal = spent <= site.par + 0.05 && !thrifty(site);
            if (mine.cheap[site.id] === undefined || spent < mine.cheap[site.id]) mine.cheap[site.id] = Math.round(spent * 10) / 10;
          }
          if (best > 0) {                                // what the bridge is worth, for the hall of fame
            value = P.worth(site, best, spent, worst);
            record = value.total > (mine.worth[site.id] || 0);
            if (record) mine.worth[site.id] = value.total;
            if (ctx.player) {
              fetch('/api/bridge/fame', { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: ctx.player, site: site.id, score: value.total, loads: best, cost: Math.round(spent * 10) / 10, worst: Math.round(Math.min(9, worst) * 1000) / 1000, design: copy(design) }) }).catch(() => { /* kept on this screen all the same */ });
            }
          }
          save();
        }
        mode = 'build'; world = null;
        refresh();
        if (trial) return;
        const scored = value ? ` Score ${thousands(value.total)}${record ? ', your best here' : ''}: ${value.loads} for what it carried, ${value.thrift} for thrift, ${value.strength} for strength in hand.` : '';
        if (best >= loads.length) {
          const thrift = spent <= site.par + 0.05;
          say.textContent = `Every one of them got across! It cost ${coins(spent)} coins` + (thrift ? ` (par is ${site.par}): a thrifty bridge! 🪙` : `; par is ${site.par}.`) + scored;
          ctx.say(medal ? 'A thrifty bridge!' : 'Every one of them got across!');
        } else if (best >= help.loads) { say.textContent = `${best} stars! The bridge held. Can it carry ${P.LOADS[loads[best]].name}?` + scored; ctx.say('The bridge held!'); }
        else if (value) say.textContent += scored;
      };
      const stopRun = () => { runId += 1; mode = 'build'; world = null; refresh(); say.textContent = 'Stopped. Change the bridge, then press Go!'; };
      const go = only => {
        if (mode !== 'build') return stopRun();
        if (listed) return;
        if (!design.pieces.some(p => p.kind === 'road')) { say.textContent = 'There is no road yet. Pick Road and draw across the gap.'; return; }
        run(only);
      };

      // ---- the buttons ----
      $('[data-tool="rub"]').addEventListener('click', () => pick('rub'));
      const act = {
        back: () => { if (mode === 'build' && at > 0) open(at - 1); },
        on: () => { if (mode === 'build' && at < P.SITES.length - 1) open(at + 1); },
        list: () => { if (mode === 'build') showList(); },
        fame: () => { if (mode === 'build') showFame(); },
        undo: () => { if (undo.length) { design = undo.pop(); changed(); } },
        clear: () => { undo.push(copy(design)); design = P.blank(site); broke = []; changed(); },
        idea: () => { ghost = ghost ? null : P.idea(site); say.textContent = ghost ? 'One idea, in dashes. Draw over them, then make it better.' : ''; },
        fast: () => { fast = !fast; mine.fast = fast; save(); refresh(); if (mode !== 'build') purse.classList.add('work'); },
        go: () => go(),
        done: () => {
          runId += 1;
          ctx.finish(score(P.SITES.reduce((sum, s) => sum + stars(s.id), 0), ctx.level));
        },
      };
      root.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => act[b.dataset.do]()));

      const loop = () => {
        if (gone || !document.body.contains(canvas)) return;
        const t = (Date.now() - began) / 1000;
        splash = splash.map(s => [s[0], s[1] + 0.03]).filter(s => s[1] < 1);
        if (world) paint(pen, canvas.width, site, { world, t, splash, pillars: pillarsOf(design) });
        else if (shown) paint(pen, canvas.width, site, { design: shown.design, t, splash, pillars: pillarsOf(shown.design) });
        else paint(pen, canvas.width, site, { design, t, line, kind: tool, at: hover, ghost, broke, splash, plan: preview, pillars: pillarsOf(design) });
        frame = requestAnimationFrame(loop);
      };
      open(at, true);
      loop();
      ctx.say(help.idea ? 'Draw a bridge. Then press Go!' : (at === 0 ? 'Road is for driving on. Wood holds it up.' : site.tip));
    },
  });

  return { paint, asked, score, strain, tidy, fits };
})();
window.Bridge = Bridge;
