/* OmniDex bridge.js — Bridge Builder, QuizDex's building game.
 *
 * There is a gap, with water under it. The player draws a bridge with a finger: ROAD to drive
 * on, WOOD to hold it up, fixed to the rock wherever a line ends on one of the bolts. Then
 * five things try to cross, one after another, each heavier than the last: a walker, a horse,
 * a car, a truck, a train. While something is on the bridge every piece shows how hard it is
 * working, green to red; a piece worked past its strength snaps. A star for each crossing.
 *
 * How the bridge behaves is in bridgephys.js. This file is the sheet, the tools and the show.
 */
const Bridge = (function () {
  'use strict';

  const P = BridgePhys;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const W = 640, H = 400;                              // the site, in its own units
  const INK = { road: '#aeb6bf', wood: '#c08552' };
  const KEEP = 'quiz_bridge';

  // how hard a piece is working, as a colour: at ease, working, near its limit
  function strain(part) {
    if (part < 0.45) return '#4ade80';
    if (part < 0.75) return '#FFCB05';
    if (part < 0.92) return '#ff9f43';
    return '#ff5d5d';
  }

  /** Draw a site, and on it either a bridge being built (`design`) or one being crossed (`world`). */
  function paint(c, S, site, o) {
    const k = S / W, t = o.t || 0;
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
    [[70, site.deck - 46], [150, site.deck - 18], [250, site.deck - 60], [360, site.deck - 24], [470, site.deck - 54], [570, site.deck - 20], [640, site.deck - 40]].forEach(p => c.lineTo(p[0], p[1]));
    c.lineTo(W, site.deck); c.closePath(); c.fill();
    // the water, moving a little
    c.fillStyle = '#17507a';
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) c.lineTo(x, site.water - 12 + 3 * Math.sin(x / 38 + t * 1.6));
    c.lineTo(W, H); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.10)';
    for (let x = 14; x < W; x += 58) c.fillRect(x + 10 * Math.sin(t + x), site.water + 6 + (x % 3) * 9, 22, 2);
    // the rock: both banks, and the one in the middle
    const rock = pts => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fillStyle = '#3a2f27'; c.fill(); };
    rock([[0, site.deck], [site.gap[0], site.deck], [site.gap[0] - 14, H], [0, H]]);
    rock([[W, site.deck], [site.gap[1], site.deck], [site.gap[1] + 14, H], [W, H]]);
    if (site.pier) rock([[site.pier[0], site.pier[2]], [site.pier[1], site.pier[2]], [site.pier[1] + 8, H], [site.pier[0] - 8, H]]);
    c.fillStyle = '#2f7a43';
    c.fillRect(0, site.deck - 3, site.gap[0], 6); c.fillRect(site.gap[1], site.deck - 3, W - site.gap[1], 6);
    c.lineCap = 'round'; c.lineJoin = 'round';

    const piece = (ax, ay, bx, by, kind, color) => {
      c.strokeStyle = color; c.lineWidth = kind === 'road' ? 7 : 4.5;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    };
    if (o.world) {                                     // being crossed: every piece shows how hard it is working
      const w = o.world;
      w.sticks.forEach(s => {
        if (s.broken || s.kind === 'edge') return;
        const a = w.nodes[s.a], b = w.nodes[s.b];
        piece(a.x, a.y, b.x, b.y, s.kind, o.plain ? INK[s.kind] : strain(s.felt / s.strength));
      });
      w.nodes.forEach(n => {
        if (n.unseen) return;
        c.beginPath(); c.arc(n.x, n.y, n.fixed ? 5 : 3, 0, 7);
        c.fillStyle = n.fixed ? '#FFCB05' : '#e9edf3'; c.fill();
      });
      // what is crossing: its wheels, and its picture riding on them
      const wheels = w.wheels, load = w.load;
      // its picture stands on the road where its wheels are (a picture has its own wheels, or feet)
      const ride = (x, y, turn, picture, tall) => {
        c.save();
        c.translate(x, y); c.rotate(turn); c.scale(-1, 1);          // the pictures face left as they come: turned to face the way they go
        c.font = `${tall}px system-ui, "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
        c.textAlign = 'center'; c.textBaseline = 'bottom';
        c.fillText(picture, 0, tall * 0.16);
        c.restore();
      };
      const first = wheels[0], last = wheels[wheels.length - 1], r = first.r;
      const turn = wheels.length > 1 ? Math.atan2(last.y - first.y, last.x - first.x) : 0;
      if (load.cars) {
        load.cars.forEach(([at, picture]) => {
          const f = at / load.wheels[load.wheels.length - 1][0];
          ride(first.x + (last.x - first.x) * f, first.y + (last.y - first.y) * f + r, turn, picture, load.tall);
        });
      } else {
        const bob = load.wheels.length === 1 ? 2 * Math.abs(Math.sin(t * 9)) : 0;
        ride((first.x + last.x) / 2, (first.y + last.y) / 2 + r - bob, turn, load.picture, load.tall);
      }
    } else {                                           // being built
      const d = o.design;
      d.pieces.forEach(p => { const a = d.joints[p.a], b = d.joints[p.b]; piece(a.x, a.y, b.x, b.y, p.kind, INK[p.kind]); });
      (o.broke || []).forEach(q => {                   // where it gave way last time, for a moment
        c.strokeStyle = 'rgba(255,93,93,0.9)'; c.lineWidth = 3; c.setLineDash([5, 5]);
        c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.stroke(); c.setLineDash([]);
      });
      (o.ghost || []).forEach(([kind, pts]) => {       // an idea, shown faintly
        c.strokeStyle = kind === 'road' ? 'rgba(174,182,191,0.55)' : 'rgba(192,133,82,0.6)'; c.lineWidth = 4; c.setLineDash([8, 8]);
        c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); c.lineTo(pts[1][0], pts[1][1]); c.stroke(); c.setLineDash([]);
      });
      if (o.line && o.line.length > 1) {               // the line being drawn
        c.strokeStyle = INK[o.kind] || '#fff'; c.lineWidth = o.kind === 'road' ? 7 : 4.5; c.globalAlpha = 0.8;
        c.beginPath(); o.line.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); c.globalAlpha = 1;
      }
      d.joints.forEach(j => {
        const near = o.at && Math.hypot(o.at[0] - j.x, o.at[1] - j.y) < 18;
        if (j.fixed) {                                 // a bolt in the rock: a line that ends here is held
          c.beginPath(); c.arc(j.x, j.y, near ? 11 : 8 + 1.5 * Math.sin(t * 3), 0, 7); c.strokeStyle = 'rgba(255,203,5,0.55)'; c.lineWidth = 2; c.stroke();
          c.beginPath(); c.arc(j.x, j.y, 5, 0, 7); c.fillStyle = '#FFCB05'; c.fill();
        } else {
          c.beginPath(); c.arc(j.x, j.y, near ? 6 : 3, 0, 7); c.fillStyle = near ? '#fff' : '#e9edf3'; c.fill();
        }
      });
    }
    (o.splash || []).forEach(s => {
      c.font = '30px system-ui, "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; c.textAlign = 'center';
      c.fillText('💦', s[0], site.water - 14 - 20 * s[1]);
    });
    c.restore();
  }

  const copy = d => ({ joints: d.joints.map(j => ({ x: j.x, y: j.y, fixed: j.fixed })), pieces: d.pieces.map(p => ({ a: p.a, b: p.b, kind: p.kind, row: p.row })) });
  // joints that hold nothing are dropped (the bolts stay); the pieces are told their joints' new numbers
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

  /** What a level is asked to get across, and how much help it is given. */
  function asked(L) {
    if (L <= 4) return { loads: 3, idea: true, more: 1.5 };          // the walker, the horse and the car; an idea is shown; half as much wood again
    if (L <= 6) return { loads: 4, idea: false, more: 1.25 };
    if (L <= 9) return { loads: 5, idea: false, more: 1.1 };
    return { loads: 5, idea: false, more: 1 };
  }

  QuizDex.register({
    id: 'bridge', title: 'Bridge Builder', icon: '🌉', subject: 'science', min: 4, max: 14, steps: [4, 5, 7, 10],
    blurb: 'Draw a bridge. Then a walker, a horse, a car, a truck and a train try to cross it.',
    start(ctx) {
      const help = asked(ctx.level);
      const who = ctx.player || 'somebody';             // whose bridges and stars these are, on this screen
      let kept = {};
      try { kept = JSON.parse(localStorage.getItem(KEEP) || '{}'); } catch (e) { kept = {}; }
      const mine = kept[who] = kept[who] || { stars: {}, bridges: {} };
      const save = () => { try { localStorage.setItem(KEEP, JSON.stringify(kept)); } catch (e) { /* this time only */ } };
      let at = Math.max(0, P.SITES.findIndex(s => (mine.stars[s.id] || 0) < help.loads));
      let site = null, design = null, undo = [], tool = 'road', mode = 'build', world = null, line = null, finger = null, hover = null;
      let ghost = null, broke = [], splash = [], frame = 0, gone = false, best = 0, runId = 0;
      const began = Date.now();
      this.stop = () => { gone = true; cancelAnimationFrame(frame); };
      ctx.ahead(['Draw a bridge. Then press Go!', 'Road is for driving on. Wood holds it up.', 'The bridge held!', 'Oh no! The bridge broke.', 'It is stuck. Make the road smoother.',
        'Every one of them got across!'].concat(P.ORDER.map(l => `Here comes ${P.LOADS[l].name}.`)));

      ctx.stage.innerHTML = `
        <div class="qg-round qg-bridge">
          <div class="qg-bridge-top">
            <button type="button" class="qg-again" data-do="back" aria-label="The site before">‹</button>
            <div class="qg-bridge-name"><b></b><span class="qg-bridge-stars" aria-label="Stars won here"></span></div>
            <button type="button" class="qg-again" data-do="on" aria-label="The next site">›</button>
          </div>
          <div class="qg-bridge-sheet"><canvas class="qg-canvas" width="1280" height="800" aria-label="The place to build: draw the bridge here"></canvas></div>
          <div class="qg-bridge-line" aria-label="What will try to cross"></div>
          <div class="qg-bridge-left"><span data-left="road"><i></i><b>Road</b></span><span data-left="wood"><i></i><b>Wood</b></span></div>
          <div class="qg-bridge-tools">
            <button type="button" class="qg-tool on" data-tool="road"><i style="--ink:${INK.road}"></i>Road</button>
            <button type="button" class="qg-tool" data-tool="wood"><i style="--ink:${INK.wood}"></i>Wood</button>
            <button type="button" class="qg-tool" data-tool="rub">✖ Rub out</button>
            <button type="button" class="qg-again" data-do="undo">↶ Undo</button>
            <button type="button" class="qg-clear" data-do="clear">Start over</button>
            <button type="button" class="qg-watch" data-do="idea">💡 Idea</button>
            <button type="button" class="quiz-big" data-do="go">Go!</button>
          </div>
          <div class="qg-foot"><div class="qg-say" aria-live="polite"></div><button type="button" class="qg-skip" data-do="done">I am done</button></div>
        </div>`;
      const root = ctx.stage.querySelector('.qg-bridge');
      const canvas = root.querySelector('canvas'), pen = canvas.getContext('2d');
      const say = root.querySelector('.qg-say');
      const $ = sel => root.querySelector(sel);

      const amounts = () => ({ road: site.road * help.more, wood: site.wood * help.more });
      const budget = () => Object.assign({}, site, amounts());
      const refresh = () => {
        $('.qg-bridge-name b').textContent = site.name;
        const won = mine.stars[site.id] || 0;
        $('.qg-bridge-stars').innerHTML = P.ORDER.map((l, i) => `<span class="${i < won ? 'won' : ''}">★</span>`).join('');
        $('.qg-bridge-line').innerHTML = P.ORDER.map((l, i) => `<span class="${i < best ? 'over' : ''} ${i >= help.loads ? 'extra' : ''}" data-load="${l}">${P.LOADS[l].picture}</span>`).join('<i>›</i>');
        const have = amounts();
        ['road', 'wood'].forEach(kind => {
          const left = Math.max(0, 1 - P.length(design, kind) / have[kind]);
          root.querySelector(`[data-left="${kind}"] i`).style.width = Math.round(left * 100) + '%';
        });
        $('[data-do="back"]').disabled = at === 0;
        $('[data-do="on"]').disabled = at === P.SITES.length - 1;
        root.querySelectorAll('.qg-bridge-tools button').forEach(b => { if (b.dataset.do !== 'go') b.disabled = mode !== 'build'; });
        $('[data-do="go"]').textContent = mode === 'build' ? 'Go!' : 'Stop';
      };
      const open = index => {
        at = index;
        site = P.SITES[at];
        design = P.blank(site);
        const was = mine.bridges[site.id];
        if (was && Array.isArray(was.joints) && was.joints.length >= site.anchors.length) design = copy(was);   // the bridge left here last time
        undo = []; broke = []; ghost = null; best = 0; mode = 'build'; world = null;
        refresh();
        if (help.idea && !design.pieces.length) ghost = P.idea(site);
        say.textContent = design.pieces.length ? 'Your bridge is as you left it. Press Go!' : 'Draw a bridge from bolt to bolt. Then press Go!';
      };
      const changed = () => { mine.bridges[site.id] = copy(design); save(); refresh(); };

      // ---- drawing on the sheet ----
      const place = event => { const b = canvas.getBoundingClientRect(); return [(event.clientX - b.left) / b.width * W, (event.clientY - b.top) / b.height * H]; };
      const down = event => {
        if (mode !== 'build' || finger !== null) return;
        event.preventDefault();
        finger = event.pointerId;
        try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not held */ }
        const p = place(event);
        hover = p; ghost = null; broke = [];
        if (tool === 'rub') { undo.push(copy(design)); if (P.rubOut(design, p[0], p[1], 12)) changed(); line = null; return; }
        line = [p];
      };
      const move = event => {
        if (finger !== event.pointerId) return;
        event.preventDefault();
        const p = place(event);
        hover = p;
        if (tool === 'rub') { if (P.rubOut(design, p[0], p[1], 12)) changed(); return; }
        if (line && Math.hypot(p[0] - line[line.length - 1][0], p[1] - line[line.length - 1][1]) > 2) line.push(p);
      };
      const up = event => {
        if (finger !== event.pointerId) return;
        finger = null; hover = null;
        if (tool === 'rub') { tidy(design); changed(); return; }
        const drawn = line;
        line = null;
        if (!drawn || drawn.length < 2) return;
        const before = copy(design);
        const added = P.addLine(budget(), design, drawn, tool);
        if (added > 0) { undo.push(before); if (undo.length > 40) undo.shift(); ctx.pop(); changed(); say.textContent = ''; return; }
        const long = drawn.slice(1).reduce((sum, q, i) => sum + Math.hypot(q[0] - drawn[i][0], q[1] - drawn[i][1]), 0);
        if (long >= 14) {                               // a real line that was not taken: there is not that much left
          say.textContent = tool === 'road' ? 'No more road! Rub some out, or use wood.' : 'No more wood! Rub some out.';
          const bar = root.querySelector(`[data-left="${tool}"]`);
          bar.classList.remove('out'); void bar.offsetWidth; bar.classList.add('out');
        }
      };
      canvas.addEventListener('pointerdown', down);
      canvas.addEventListener('pointermove', move);
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);

      // ---- the crossing ----
      const run = async () => {
        const my = ++runId;
        mode = 'run'; broke = []; ghost = null; best = 0;
        refresh();
        for (let i = 0; i < P.ORDER.length; i++) {
          const name = P.ORDER[i], load = P.LOADS[name];
          world = P.world(site, design, name);
          root.querySelectorAll('.qg-bridge-line span').forEach(el => el.classList.toggle('now', el.dataset.load === name));
          say.textContent = `Here comes ${load.name}…`;
          ctx.say(`Here comes ${load.name}.`);
          let cracked = false;
          while (world.state === 'crossing') {
            await new Promise(resolve => requestAnimationFrame(resolve));
            if (gone || my !== runId) return;
            const snapped = P.step(world);
            if (snapped.length && !cracked) { cracked = true; ctx.sound(false); }
            world.wheels.forEach(b => { if (b.y > site.water - 6 && !b.wet) { b.wet = true; splash.push([b.x, 0]); } });
          }
          if (world.state !== 'crossed') {
            // where it gave way is shown on the bridge as it was built
            broke = world.sticks.filter(s => s.broken && s.kind !== 'edge').map(s => { const a = design.joints[s.a], b = design.joints[s.b]; return a && b ? [a.x, a.y, b.x, b.y] : null; }).filter(Boolean);
            const words = world.state === 'stuck' ? `${load.name[0].toUpperCase() + load.name.slice(1)} is stuck. Make the road smoother.` :
              (world.snapped.length ? `Oh no! The bridge broke under ${load.name}. Make it stronger where it turned red.` : `Oh no! ${load.name[0].toUpperCase() + load.name.slice(1)} fell in. Does the road reach all the way?`);
            say.textContent = words;
            ctx.say(world.state === 'stuck' ? 'It is stuck. Make the road smoother.' : 'Oh no! The bridge broke.');
            await wait(1700);
            if (gone || my !== runId) return;
            break;
          }
          best = i + 1;
          ctx.sound(true);
          refresh();
          root.querySelectorAll('.qg-bridge-line span').forEach(el => el.classList.remove('now'));
          await wait(500);
          if (gone || my !== runId) return;
        }
        if (best > (mine.stars[site.id] || 0)) { mine.stars[site.id] = best; save(); }
        mode = 'build'; world = null;
        refresh();
        if (best >= P.ORDER.length) { say.textContent = 'Every one of them got across! Five stars.'; ctx.say('Every one of them got across!'); }
        else if (best >= help.loads) { say.textContent = `${best} stars! The bridge held. Can it carry ${P.LOADS[P.ORDER[best]].name}?`; ctx.say('The bridge held!'); }
      };
      const stopRun = () => { runId += 1; mode = 'build'; world = null; refresh(); say.textContent = 'Stopped. Change the bridge, then press Go!'; };

      // ---- the buttons ----
      root.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => {
        tool = b.dataset.tool;
        root.querySelectorAll('[data-tool]').forEach(o => o.classList.toggle('on', o === b));
      }));
      const act = {
        back: () => { if (mode === 'build' && at > 0) open(at - 1); },
        on: () => { if (mode === 'build' && at < P.SITES.length - 1) open(at + 1); },
        undo: () => { if (undo.length) { design = undo.pop(); changed(); } },
        clear: () => { undo.push(copy(design)); design = P.blank(site); broke = []; changed(); },
        idea: () => { ghost = ghost ? null : P.idea(site); say.textContent = ghost ? 'One idea: a road across, and a prop under each end. Draw over the dashes.' : ''; },
        go: () => {
          if (mode !== 'build') return stopRun();
          if (!design.pieces.some(p => p.kind === 'road')) { say.textContent = 'There is no road yet. Pick Road and draw across the gap.'; return; }
          run();
        },
        done: () => {
          runId += 1;
          const stars = P.SITES.reduce((sum, s) => sum + (mine.stars[s.id] || 0), 0);
          ctx.finish(Math.round(100 * stars / (P.SITES.length * P.ORDER.length)));
        },
      };
      root.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => act[b.dataset.do]()));

      const loop = () => {
        if (gone || !document.body.contains(canvas)) return;
        const t = (Date.now() - began) / 1000;
        splash = splash.map(s => [s[0], s[1] + 0.03]).filter(s => s[1] < 1);
        paint(pen, canvas.width, site, world ? { world, t, splash } : { design, t, line, kind: tool, at: hover, ghost, broke, splash });
        frame = requestAnimationFrame(loop);
      };
      open(at);
      loop();
      ctx.say(help.idea ? 'Draw a bridge. Then press Go!' : 'Road is for driving on. Wood holds it up.');
    },
  });

  return { paint, asked, strain, tidy };
})();
window.Bridge = Bridge;
