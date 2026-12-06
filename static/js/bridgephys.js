/* OmniDex bridgephys.js — the little world Bridge Builder is played in.
 *
 * No drawing and no page in here: only the bridge, the things that cross it, and how they move.
 * (That is what lets the tests build bridges and run trains over them without a browser.)
 *
 * A bridge is joints and the pieces between them. A piece is ROAD (things drive on it) or WOOD
 * (it holds the road up; things pass in front of it). A piece keeps its length as hard as it
 * can; how hard it has to pull or push to do so is its load, and a piece loaded past its
 * strength snaps. Joints on the rock are fixed.
 *
 * A line the player drew is a row of short pieces, and a row is a beam: it resists being bent,
 * up to a point. (That is what makes a plank sag and crack under a truck but carry a walker.)
 * Under the hood each row has a second, unseen line of joints a little to one side of it,
 * laced to it with struts, as the two edges of a plank are; bending the row stretches one edge
 * and squeezes the other, and those unseen pieces snap too. When one does, the row has cracked
 * there: it folds at that joint, and the pieces beside it are soon torn apart.
 *
 * Things that cross are wheels (a walker is a wheel too, a small one) tied into a body. They
 * roll to the right on road and on the ground, press down on what they roll on, and fall
 * where there is nothing.
 *
 * The method is the one games use for this (position-based dynamics in small steps): move
 * everything as if nothing held it, then put every piece back to its length a little at a
 * time, sharing the correction by weight. Lengths are in the sheet's own units: a site is 640
 * wide and 400 tall, y grows downwards.
 */
const BridgePhys = (function () {
  'use strict';

  const GRAVITY = 620;
  const STEPS = 12;                       // small steps in each sixtieth of a second
  const DT = 1 / 60 / STEPS;
  // weight of a piece for each unit of length; how far it gives (smaller is stiffer); the pull it takes before it snaps
  const KINDS = {
    road: { weight: 0.045, give: 1.5e-7, strength: 120000, edge: 36000 },
    wood: { weight: 0.030, give: 1.5e-7, strength: 90000, edge: 30000 },
  };
  const DEPTH = 8;                        // how far the unseen edge of a row is from the seen one
  const EDGE_GIVE = 4.0e-7;
  const SETTLE = 0.7;                     // seconds for a bridge to take its own weight before anything sets off
  // what crosses: its wheels along its length [offset, radius], its weight in all, how fast it goes, its picture
  const LOADS = {
    man: { name: 'a walker', picture: '🚶', weight: 3, speed: 46, wheels: [[0, 6]], tall: 30 },
    horse: { name: 'a horse', picture: '🐎', weight: 9, speed: 70, wheels: [[0, 7], [26, 7]], tall: 34 },
    car: { name: 'a car', picture: '🚗', weight: 18, speed: 84, wheels: [[0, 7], [30, 7]], tall: 30 },
    truck: { name: 'a truck', picture: '🚚', weight: 42, speed: 70, wheels: [[0, 8], [26, 8], [52, 8]], tall: 38 },
    train: { name: 'a train', picture: '🚂', weight: 110, speed: 60, wheels: [[0, 8], [26, 8], [44, 8], [70, 8], [88, 8], [114, 8]], tall: 40,
             cars: [[13, '🚃'], [57, '🚃'], [101, '🚂']] },
  };
  const ORDER = ['man', 'horse', 'car', 'truck', 'train'];

  // ---- the places a bridge is built: the two banks, the rock to fix things to ----------------
  // deck: the height of the ground on both banks · gap: [left edge, right edge] · water: where things are lost
  // anchors: joints on the rock, [x, y] · pier: a rock in the middle, [left, right, top] · wood/road: how much there is
  const SITES = [
    { id: 'creek', name: 'The Creek', deck: 190, gap: [230, 410], water: 330, anchors: [[230, 190], [410, 190], [230, 250], [410, 250]], road: 260, wood: 520 },
    { id: 'river', name: 'The River', deck: 190, gap: [190, 450], water: 340, anchors: [[190, 190], [450, 190], [190, 262], [450, 262]], road: 360, wood: 760 },
    { id: 'canyon', name: 'The Canyon', deck: 170, gap: [150, 490], water: 360, pier: [304, 336, 262], anchors: [[150, 170], [490, 170], [150, 250], [490, 250], [320, 262]], road: 460, wood: 1100 },
    { id: 'gorge', name: 'The Gorge', deck: 200, gap: [120, 520], water: 370, anchors: [[120, 200], [520, 200], [120, 280], [520, 280], [120, 110], [520, 110]], road: 540, wood: 1900 },
  ];

  const far = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  /** An idea for a first bridge at a site, as the lines to draw: a plank, and a prop from the
   *  rock under each end. It carries the car; the rest is for the builder to find. */
  function idea(site) {
    const [l, r] = site.gap, w = r - l, low = site.anchors[2][1];
    return [['road', [[l, site.deck], [r, site.deck]]], ['wood', [[l, low], [l + w / 3, site.deck]]], ['wood', [[r, low], [r - w / 3, site.deck]]]];
  }

  /** A bridge as it is drawn: joints [{x, y, fixed}], pieces [{a, b, kind, row}]. A row is one drawn line. */
  function blank(site) {
    return { joints: site.anchors.map(a => ({ x: a[0], y: a[1], fixed: true })), pieces: [] };
  }

  /** The world for one crossing: this bridge, at this site, with this thing waiting on the left bank. */
  function world(site, design, loadName) {
    const load = LOADS[loadName];
    const nodes = design.joints.map(j => ({ x: j.x, y: j.y, px: j.x, py: j.y, w: 0, m: 0.25, fixed: !!j.fixed }));
    const sticks = [];
    design.pieces.forEach(p => {
      const a = nodes[p.a], b = nodes[p.b], rest = far(a.x, a.y, b.x, b.y), kind = KINDS[p.kind];
      a.m += kind.weight * rest / 2; b.m += kind.weight * rest / 2;
      sticks.push({ a: p.a, b: p.b, rest, kind: p.kind, give: kind.give, strength: kind.strength, row: p.row, load: 0, felt: 0, broken: false });
    });
    // a row is a beam: an unseen second edge beside it, laced to it joint by joint
    const rows = {};
    sticks.forEach((s, i) => { if (s.row !== undefined) (rows[s.row] = rows[s.row] || []).push(i); });
    Object.values(rows).forEach(list => {
      const path = [sticks[list[0]].a];
      list.forEach(i => { const s = sticks[i]; path.push(s.a === path[path.length - 1] ? s.b : (s.b === path[path.length - 1] ? s.a : s.b)); });
      if (path.length < 3) return;                     // a single piece cannot bend
      const kind = KINDS[sticks[list[0]].kind];
      const shadow = path.map((id, k) => {
        const before = nodes[path[Math.max(0, k - 1)]], after = nodes[path[Math.min(path.length - 1, k + 1)]];
        let nx = -(after.y - before.y), ny = after.x - before.x;
        const len = Math.hypot(nx, ny) || 1;
        nx /= len; ny /= len;
        if (ny < 0 || (ny === 0 && nx < 0)) { nx = -nx; ny = -ny; }       // the unseen edge is the lower one
        nodes.push({ x: nodes[id].x + nx * DEPTH, y: nodes[id].y + ny * DEPTH, px: 0, py: 0, w: 0, m: 0.12, fixed: false, unseen: true });
        const made = nodes[nodes.length - 1];
        made.px = made.x; made.py = made.y;
        return nodes.length - 1;
      });
      const lace = (a, b, of) => sticks.push({ a, b, rest: far(nodes[a].x, nodes[a].y, nodes[b].x, nodes[b].y), kind: 'edge', give: EDGE_GIVE, strength: kind.edge, of, load: 0, felt: 0, broken: false });
      for (let k = 0; k < path.length; k++) {
        lace(path[k], shadow[k], [list[Math.max(0, k - 1)], list[Math.min(list.length - 1, k)]]);
        if (k + 1 < path.length) {
          lace(shadow[k], shadow[k + 1], [list[k]]);
          lace(path[k], shadow[k + 1], [list[k]]);
          lace(shadow[k], path[k + 1], [list[k]]);
        }
      }
    });
    nodes.forEach(n => { n.w = n.fixed ? 0 : 1 / n.m; });
    // the ground: the top of each bank, its face down to the water, and the rock in the middle if there is one
    const ground = [[-200, site.deck, site.gap[0], site.deck], [site.gap[0], site.deck, site.gap[0], 460], [site.gap[1], 460, site.gap[1], site.deck], [site.gap[1], site.deck, 900, site.deck]];
    if (site.pier) ground.push([site.pier[0], 460, site.pier[0], site.pier[2]], [site.pier[0], site.pier[2], site.pier[1], site.pier[2]], [site.pier[1], site.pier[2], site.pier[1], 460]);
    // what crosses: its wheels start on the left bank, the front one a little short of the edge
    const length = load.wheels[load.wheels.length - 1][0];
    const front = site.gap[0] - 26;
    const each = load.weight / load.wheels.length;
    const wheels = load.wheels.map(([off, r]) => {
      const x = front - (length - off), y = site.deck - r;
      return { x, y, px: x, py: y, r, w: 1 / each, on: false, tx: 1, ty: 0 };
    });
    const ties = [];
    for (let i = 0; i < wheels.length; i++) for (let j = i + 1; j < Math.min(wheels.length, i + 3); j++) ties.push({ a: i, b: j, rest: Math.abs(load.wheels[j][0] - load.wheels[i][0]) });
    return { site, nodes, sticks, ground, wheels, ties, load, loadName, time: -SETTLE, state: 'crossing', snapped: [], worst: 0 };
  }

  // one wheel against one line (a piece of road, or the ground): pushed out of it, and the line pushed back
  function touch(wheel, ax, ay, bx, by, na, nb, grip) {
    const ex = bx - ax, ey = by - ay, len2 = ex * ex + ey * ey;
    if (len2 < 1e-6) return;
    let t = ((wheel.x - ax) * ex + (wheel.y - ay) * ey) / len2;
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    const cx = ax + ex * t, cy = ay + ey * t;
    let dx = wheel.x - cx, dy = wheel.y - cy;
    const d = Math.hypot(dx, dy);
    if (d >= wheel.r || d < 1e-6) return;
    dx /= d; dy /= d;
    const deep = wheel.r - d;
    const wa = na ? na.w * (1 - t) * (1 - t) : 0, wb = nb ? nb.w * t * t : 0;
    const share = wheel.w + wa + wb;
    if (share <= 0) return;
    const push = deep / share;
    wheel.x += dx * push * wheel.w; wheel.y += dy * push * wheel.w;
    if (na && na.w) { na.x -= dx * push * na.w * (1 - t); na.y -= dy * push * na.w * (1 - t); }
    if (nb && nb.w) { nb.x -= dx * push * nb.w * t; nb.y -= dy * push * nb.w * t; }
    if (dy < -0.35) {                                   // it is standing on this, not leaning on a wall: it can drive along it
      const len = Math.sqrt(len2);
      let tx = ex / len, ty = ey / len;
      if (tx < 0) { tx = -tx; ty = -ty; }
      wheel.on = true; wheel.tx = tx; wheel.ty = ty; wheel.grip = grip;
    }
  }

  function small(w) {
    const { nodes, sticks, wheels, ties, ground, load } = w;
    // The bridge takes its own weight gently, over the first moments, and is nearly still by the
    // time anything sets off: a bridge dropped into place would shake itself to pieces.
    const settling = w.time < 0;
    const pull = GRAVITY * DT * DT * (settling ? Math.min(1, (w.time + SETTLE) / (SETTLE * 0.6)) : 1);
    const keep = settling ? 0.985 : 0.9992;
    // 1. everything moves as if nothing held it
    for (const n of nodes) {
      if (n.fixed) continue;
      const vx = (n.x - n.px) * keep, vy = (n.y - n.py) * keep;
      n.px = n.x; n.py = n.y;
      n.x += vx; n.y += vy + pull;
    }
    for (const b of wheels) {
      let vx = b.x - b.px, vy = b.y - b.py;
      if (b.on) {                                       // a wheel on something drives along it, at its own pace
        const along = vx * b.tx + vy * b.ty, want = settling ? 0 : load.speed * DT;
        const more = (want - along) * 0.22;
        vx += b.tx * more; vy += b.ty * more;
      }
      b.px = b.x; b.py = b.y;
      b.x += vx; b.y += vy + GRAVITY * DT * DT;
      b.on = false;
    }
    // 2. every piece is put back to its length, the correction shared by weight; what it took is its load
    const soft = 1 / (DT * DT);
    for (const s of sticks) s.sum = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (const s of sticks) {
        if (s.broken) continue;
        const a = nodes[s.a], b = nodes[s.b];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
        const share = a.w + b.w + s.give * soft;
        if (share <= 0) continue;
        const fix = (d - s.rest - s.give * soft * s.sum) / share;          // what it has already taken counts (it gives a little)
        const nx = dx / d, ny = dy / d;
        a.x += nx * fix * a.w; a.y += ny * fix * a.w;
        b.x -= nx * fix * b.w; b.y -= ny * fix * b.w;
        s.sum += fix;
      }
    }
    for (const s of sticks) if (!s.broken) s.load = Math.abs(s.sum) * soft;
    for (const t of ties) {
      const a = wheels[t.a], b = wheels[t.b];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
      const pull = (d - t.rest) / (a.w + b.w);
      a.x += dx / d * pull * a.w; a.y += dy / d * pull * a.w;
      b.x -= dx / d * pull * b.w; b.y -= dy / d * pull * b.w;
    }
    // 3. wheels rest on road and on the ground
    for (const b of wheels) {
      for (const s of sticks) {
        if (s.broken || s.kind !== 'road') continue;
        const na = nodes[s.a], nb = nodes[s.b];
        if (Math.min(na.x, nb.x) - b.r > b.x || Math.max(na.x, nb.x) + b.r < b.x) continue;
        touch(b, na.x, na.y, nb.x, nb.y, na, nb, 1);
      }
      for (const g of ground) {
        if (Math.min(g[0], g[2]) - b.r > b.x || Math.max(g[0], g[2]) + b.r < b.x) continue;
        touch(b, g[0], g[1], g[2], g[3], null, null, 1);
      }
    }
  }

  /** One sixtieth of a second. Returns the pieces that snapped in it (their numbers). */
  function step(w) {
    if (w.state !== 'crossing') return [];
    for (let i = 0; i < STEPS; i++) small(w);
    w.time += 1 / 60;
    const snapped = [], cracked = [];
    let worst = 0;
    w.sticks.forEach((s, i) => {
      if (s.broken) return;
      s.felt += (s.load - s.felt) * 0.25;              // what it has felt for the last few moments: one jolt does not snap it
      const part = s.felt / s.strength;
      if (part > worst) worst = part;
      if (part <= 1 || w.time < -0.1) return;
      s.broken = true;
      if (s.kind === 'edge') cracked.push(s); else snapped.push(i);
    });
    // a row that cracked folds there: all the lacing beside the crack lets go
    if (cracked.length || snapped.length) {
      const gone = new Set(snapped);
      cracked.forEach(c => c.of.forEach(i => gone.add('e' + i)));
      w.sticks.forEach(s => {
        if (s.kind !== 'edge' || s.broken) return;
        if (s.of.some(i => gone.has(i) || gone.has('e' + i))) s.broken = true;
      });
    }
    w.snapped.push(...snapped);
    w.cracks = (w.cracks || 0) + cracked.length;
    w.worst = Math.max(w.worst, worst);
    const site = w.site;
    const front = Math.max(...w.wheels.map(b => b.x));
    if (w.farthest === undefined || front > w.farthest + 2) { w.farthest = front; w.since = w.time; }
    if (w.wheels.some(b => b.y > site.water)) w.state = 'fell';
    else if (w.wheels.every(b => b.x > site.gap[1] + 24)) w.state = 'crossed';
    else if (w.time > 40 || (w.time > 1 && w.time - w.since > 4)) w.state = 'stuck';
    return snapped;
  }

  /** Run a crossing to its end (for the tests, and for trying a bridge without watching). */
  function cross(site, design, loadName) {
    const w = world(site, design, loadName);
    for (let i = 0; i < 60 * 45 && w.state === 'crossing'; i++) step(w);
    return { state: w.state, time: Math.round(w.time * 10) / 10, snapped: w.snapped.length, cracks: w.cracks || 0, worst: Math.round(w.worst * 100) / 100 };
  }

  // ---- drawing a bridge: a line a finger drew becomes joints and pieces -----------------------
  const SNAP = 16;                                      // an end this near a joint is that joint
  const PIECE = { road: 30, wood: 44 };                 // the longest a piece may be

  function length(design, kind) {
    return design.pieces.reduce((sum, p) => (p.kind === kind ? sum + far(design.joints[p.a].x, design.joints[p.a].y, design.joints[p.b].x, design.joints[p.b].y) : sum), 0);
  }

  // a drawn line made plain: the corners of it, leaving out what is nearly straight (Ramer, Douglas and Peucker)
  function corners(pts, slack) {
    if (pts.length < 3) return pts.slice();
    const a = pts[0], b = pts[pts.length - 1];
    let worst = 0, at = 0;
    const ex = b[0] - a[0], ey = b[1] - a[1], len = Math.hypot(ex, ey) || 1e-6;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = Math.abs((pts[i][0] - a[0]) * ey - (pts[i][1] - a[1]) * ex) / len;
      if (d > worst) { worst = d; at = i; }
    }
    if (worst <= slack) return [a, b];
    return corners(pts.slice(0, at + 1), slack).slice(0, -1).concat(corners(pts.slice(at), slack));
  }

  /** Add a drawn line to a bridge. `pts` are the places the finger went. Returns how much was
   *  added, or 0 when nothing could be (too short, or there is not that much left). */
  function addLine(site, design, pts, kind) {
    if (!pts || pts.length < 2) return 0;
    let line = corners(pts, 7);
    const span = line.slice(1).reduce((sum, p, i) => sum + far(p[0], p[1], line[i][0], line[i][1]), 0);
    if (span < 14) return 0;
    if (length(design, kind) + span > site[kind] + 1) return 0;
    // long stretches are cut into pieces of a length
    const cut = [line[0]];
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], d = far(a[0], a[1], b[0], b[1]), n = Math.max(1, Math.ceil(d / PIECE[kind]));
      for (let k = 1; k <= n; k++) cut.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    const row = design.pieces.reduce((most, p) => Math.max(most, p.row === undefined ? -1 : p.row), -1) + 1;
    const joint = (p, isEnd) => {
      // an existing joint close by is used; otherwise an existing piece close by is cut there; otherwise a new joint
      let best = -1, near = isEnd ? SNAP : SNAP * 0.6;
      design.joints.forEach((j, i) => { const d = far(j.x, j.y, p[0], p[1]); if (d < near) { near = d; best = i; } });
      if (best >= 0) return best;
      for (let i = 0; i < design.pieces.length; i++) {
        const piece = design.pieces[i];
        if (piece.row === row) continue;
        const a = design.joints[piece.a], b = design.joints[piece.b];
        const ex = b.x - a.x, ey = b.y - a.y, len2 = ex * ex + ey * ey;
        const t = ((p[0] - a.x) * ex + (p[1] - a.y) * ey) / len2;
        if (t <= 0.12 || t >= 0.88) continue;
        const cx = a.x + ex * t, cy = a.y + ey * t;
        if (far(cx, cy, p[0], p[1]) > (isEnd ? SNAP * 0.75 : SNAP * 0.45)) continue;
        design.joints.push({ x: cx, y: cy, fixed: false });
        const mid = design.joints.length - 1;
        design.pieces.splice(i, 1, { a: piece.a, b: mid, kind: piece.kind, row: piece.row }, { a: mid, b: piece.b, kind: piece.kind, row: piece.row });
        return mid;
      }
      design.joints.push({ x: p[0], y: p[1], fixed: false });
      return design.joints.length - 1;
    };
    let before = joint(cut[0], true), added = 0;
    for (let i = 1; i < cut.length; i++) {
      const here = joint(cut[i], i === cut.length - 1);
      if (here === before) continue;
      if (!design.pieces.some(p => (p.a === before && p.b === here) || (p.a === here && p.b === before))) {
        design.pieces.push({ a: before, b: here, kind, row });
        added += far(design.joints[before].x, design.joints[before].y, design.joints[here].x, design.joints[here].y);
      }
      before = here;
    }
    return added;
  }

  /** Take away the pieces a finger passed over (within `reach` of the place). Returns how many. */
  function rubOut(design, x, y, reach) {
    const before = design.pieces.length;
    design.pieces = design.pieces.filter(p => {
      const a = design.joints[p.a], b = design.joints[p.b];
      const ex = b.x - a.x, ey = b.y - a.y, len2 = ex * ex + ey * ey || 1e-6;
      let t = ((x - a.x) * ex + (y - a.y) * ey) / len2;
      t = t < 0 ? 0 : (t > 1 ? 1 : t);
      return far(a.x + ex * t, a.y + ey * t, x, y) > reach;
    });
    return before - design.pieces.length;
  }

  return { SITES, LOADS, ORDER, KINDS, SETTLE, blank, idea, world, step, cross, addLine, rubOut, length, corners, _far: far };
})();
if (typeof window !== 'undefined') window.BridgePhys = BridgePhys;
if (typeof module !== 'undefined') module.exports = BridgePhys;
