/* OmniDex bridgephys.js — the little world Bridge Builder is played in.
 *
 * No drawing and no page in here: only the bridge, the things that cross it, and how they move.
 * (That is what lets the tests build bridges and run trains over them without a browser.)
 *
 * A bridge is joints and the pieces between them. There are five things to build with:
 *
 *   ROAD   things drive on it
 *   WOOD   holds the road up; cheap, and not very strong
 *   STEEL  as wood, but much stronger, heavier, and dear
 *   CABLE  only pulls: it holds what hangs from it and goes slack when pushed. Light and strong.
 *          (In the code its kind is 'rope', which is what it was first called.)
 *   PILLAR a column that stands on the bottom of the water (or on a bank or a rock, as a tower) and
 *          holds its top as a bolt in the rock does. It costs coins by its height.
 *
 * Things pass in front of everything but road. A piece keeps its length as hard as it can; how
 * hard it has to pull or push to do so is its load, and a piece loaded past its strength snaps.
 * Joints on the rock are fixed. Every piece costs coins by its length, and a place has only so
 * many coins to spend.
 *
 * A line the player drew is a row of short pieces, and a row of road, wood or steel is a beam:
 * it resists being bent, up to a point. (That is what makes a plank sag and crack under a truck
 * but carry a walker.) Under the hood each such row has a second, unseen line of joints a little
 * to one side of it, laced to it with struts, as the two edges of a plank are; bending the row
 * stretches one edge and squeezes the other, and those unseen pieces snap too. When one does,
 * the row has cracked there: it folds at that joint, and the pieces beside it are soon torn
 * apart. A row of rope is no beam at all: it bends wherever it is jointed.
 *
 * Things that cross are wheels (a walker is a wheel too, a small one) tied into a body; some
 * come several at a time. They roll to the right on road and on the ground, press down on what
 * they roll on, and fall where there is nothing.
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
  // For each thing to build with: the weight of a piece for each unit of length; how far it gives
  // (smaller is stiffer); the pull it takes before it snaps; what the unseen edge of a row of it
  // takes (none: no beam); the longest a piece may be; what ten units of it cost.
  const KINDS = {
    road: { name: 'Road', weight: 0.045, give: 1.5e-7, strength: 120000, edge: 36000, piece: 30, price: 2 },
    wood: { name: 'Wood', weight: 0.030, give: 1.5e-7, strength: 90000, edge: 30000, piece: 44, price: 1 },
    steel: { name: 'Steel', weight: 0.060, give: 1.0e-7, strength: 250000, edge: 85000, piece: 60, price: 3 },
    rope: { name: 'Cable', weight: 0.006, give: 2.0e-7, strength: 150000, edge: 0, piece: 260, price: 1.4, pull: true },
  };
  const DEPTH = 8;                        // how far the unseen edge of a row is from the seen one
  const EDGE_GIVE = 4.0e-7;
  const SETTLE = 0.7;                     // seconds for a bridge to take its own weight before anything sets off
  // what crosses: its wheels along its length [offset, radius], its weight in all, how fast it goes, its picture.
  // `convoy`: several of one kind, one behind the other, `apart` between them.
  const LOADS = {
    man: { name: 'a walker', picture: '🚶', weight: 3, speed: 46, wheels: [[0, 6]], tall: 30 },
    horse: { name: 'a horse', picture: '🐎', weight: 9, speed: 70, wheels: [[0, 7], [26, 7]], tall: 34 },
    car: { name: 'a car', picture: '🚗', weight: 18, speed: 84, wheels: [[0, 7], [30, 7]], tall: 30 },
    truck: { name: 'a truck', picture: '🚚', weight: 42, speed: 70, wheels: [[0, 8], [26, 8], [52, 8]], tall: 38 },
    train: { name: 'a train', picture: '🚂', weight: 110, speed: 60, wheels: [[0, 8], [26, 8], [44, 8], [70, 8], [88, 8], [114, 8]], tall: 40,
             cars: [[13, '🚃'], [57, '🚃'], [101, '🚂']] },
    tractor: { name: 'a tractor', picture: '🚜', weight: 30, speed: 44, wheels: [[0, 9], [28, 7]], tall: 36 },
    bus: { name: 'a bus', picture: '🚌', weight: 36, speed: 72, wheels: [[0, 8], [46, 8]], tall: 38 },
    engine: { name: 'a fire engine', picture: '🚒', weight: 50, speed: 88, wheels: [[0, 8], [28, 8], [54, 8]], tall: 38 },
    elephant: { name: 'an elephant', picture: '🐘', weight: 58, speed: 36, wheels: [[0, 9], [30, 9]], tall: 46 },
    rig: { name: 'a big rig', picture: '🚛', weight: 74, speed: 64, wheels: [[0, 8], [22, 8], [50, 8], [72, 8], [94, 8]], tall: 40 },
    goods: { name: 'a goods train', picture: '🚂', weight: 180, speed: 54, wheels: [[0, 8], [26, 8], [44, 8], [70, 8], [88, 8], [114, 8], [132, 8], [158, 8], [176, 8], [202, 8]], tall: 40,
             cars: [[13, '🚃'], [57, '🚃'], [101, '🚃'], [145, '🚃'], [189, '🚂']] },
    cars: { name: 'three cars', picture: '🚗', convoy: ['car', 'car', 'car'], apart: 26 },
    trucks: { name: 'three trucks', picture: '🚚', convoy: ['truck', 'truck', 'truck'], apart: 30 },
    herd: { name: 'three elephants', picture: '🐘', convoy: ['elephant', 'elephant', 'elephant'], apart: 34 },
    // Cryptid Quest's creek (questbuild.js, which draws him): big-boned, on two big feet. No place here has him cross.
    bigfoot: { name: 'Bigfoot', picture: '👣', weight: 20, speed: 40, wheels: [[0, 7], [16, 7]], tall: 46 },
  };
  const ORDER = ['man', 'horse', 'car', 'truck', 'train'];          // what crosses where a place does not say otherwise

  // ---- the places a bridge is built: the two banks, the rock to fix things to ----------------
  // deck: the height of the ground on the left bank (and on the right one, unless `right` says otherwise)
  // gap: [left edge, right edge] · water: where things are lost · anchors: bolts in the rock, [x, y]
  // piers: rocks in the middle, [left, right, top] · keep: room a ship needs, [left, right, top]: nothing is built in it
  // kinds: what there is to build with ('pillar': the water is shallow enough for pillars) · coins: how much may be spent · par: what a thrifty bridge for all five costs
  // loads: the five that cross, lightest first · idea: lines of a first bridge · tip: a word of advice
  const SITES = [
    { id: 'creek', name: 'The Creek', deck: 190, gap: [230, 410], water: 330, anchors: [[230, 190], [410, 190], [230, 250], [410, 250]],
      kinds: ['road', 'wood', 'pillar'], coins: 104, par: 58, tip: 'A road across, and wood from the bolts below to hold it up.' },
    { id: 'river', name: 'The River', deck: 190, gap: [190, 450], water: 340, anchors: [[190, 190], [450, 190], [190, 262], [450, 262]],
      kinds: ['road', 'wood', 'pillar'], coins: 148, par: 105, tip: 'Wider: the road wants holding up in more than two places.' },
    { id: 'canyon', name: 'The Canyon', deck: 170, gap: [150, 490], water: 360, piers: [[304, 336, 262]], anchors: [[150, 170], [490, 170], [150, 250], [490, 250], [320, 262]],
      kinds: ['road', 'wood', 'pillar'], coins: 202, par: 155, tip: 'There is a rock in the middle. Use its bolt.' },
    { id: 'gorge', name: 'The Gorge', deck: 200, gap: [120, 520], water: 370, anchors: [[120, 200], [520, 200], [120, 280], [520, 280], [120, 110], [520, 110]],
      kinds: ['road', 'wood', 'rope'], coins: 298, par: 215, tip: 'Cable only pulls. Hang the road from the bolts up on the towers. The water is too deep here for pillars.' },
    { id: 'towers', name: 'The Towers', deck: 230, gap: [140, 500], water: 372, anchors: [[140, 230], [500, 230], [140, 104], [500, 104]],
      kinds: ['road', 'rope'], coins: 235, par: 200, tip: 'Nothing to stand on below. Everything hangs from the two towers.',
      idea: [['road', [[140, 230], [500, 230]]], ['rope', [[140, 104], [230, 230]]], ['rope', [[500, 104], [410, 230]]], ['rope', [[140, 104], [320, 230]]], ['rope', [[500, 104], [320, 230]]]] },
    { id: 'step', name: 'The Step', deck: 236, right: 166, gap: [180, 460], water: 372, anchors: [[180, 236], [460, 166], [180, 306], [460, 250]],
      kinds: ['road', 'wood', 'pillar'], coins: 140, par: 112, loads: ['man', 'horse', 'car', 'tractor', 'truck'], tip: 'The far bank is higher. The road has to climb.',
      idea: [['road', [[180, 236], [460, 166]]], ['wood', [[180, 306], [281, 211]]], ['wood', [[460, 250], [359, 191]]]] },
    { id: 'twins', name: 'The Twin Rocks', deck: 180, gap: [80, 560], water: 366, piers: [[218, 250, 272], [390, 422, 272]],
      anchors: [[80, 180], [560, 180], [80, 250], [560, 250], [234, 272], [406, 272]],
      kinds: ['road', 'wood', 'pillar'], coins: 230, par: 198, tip: 'A long way, and little money. Two rocks will help.',
      idea: [['road', [[80, 180], [560, 180]]], ['wood', [[234, 272], [180, 180]]], ['wood', [[234, 272], [290, 180]]], ['wood', [[406, 272], [350, 180]]], ['wood', [[406, 272], [460, 180]]], ['wood', [[80, 250], [130, 180]]], ['wood', [[560, 250], [510, 180]]]] },
    { id: 'harbor', name: 'The Harbor', deck: 170, gap: [130, 510], water: 352, keep: [250, 390, 186], anchors: [[130, 170], [510, 170], [130, 256], [510, 256]],
      kinds: ['road', 'wood', 'steel', 'rope', 'pillar'], coins: 300, par: 255, loads: ['man', 'car', 'bus', 'truck', 'train'], tip: 'A ship sails through the middle. Nothing may be built in its way.',
      idea: [['road', [[130, 170], [510, 170]]], ['wood', [[130, 256], [240, 170]]], ['wood', [[510, 256], [400, 170]]], ['wood', [[240, 170], [320, 110]]], ['wood', [[400, 170], [320, 110]]], ['wood', [[320, 110], [320, 170]]]] },
    { id: 'works', name: 'The Iron Works', deck: 200, gap: [150, 490], water: 372, anchors: [[150, 200], [490, 200], [150, 240], [490, 240]],
      kinds: ['road', 'wood', 'steel'], coins: 330, par: 285, loads: ['car', 'truck', 'engine', 'train', 'goods'], tip: 'Hardly a bolt to stand on. Steel is dear: put it where the work is hardest.',
      idea: [['road', [[150, 200], [490, 200]]], ['steel', [[150, 240], [235, 250]]], ['steel', [[235, 250], [405, 250]]], ['steel', [[405, 250], [490, 240]]], ['wood', [[235, 250], [235, 200]]], ['wood', [[405, 250], [405, 200]]], ['wood', [[320, 250], [320, 200]]]] },
    { id: 'circus', name: 'The Circus', deck: 200, gap: [170, 470], water: 366, anchors: [[170, 200], [470, 200], [170, 240], [470, 240]],
      kinds: ['road', 'wood', 'steel', 'rope'], coins: 270, par: 235, loads: ['horse', 'truck', 'elephant', 'rig', 'herd'], tip: 'The circus is coming to town: heavy, slow, and the bolts are hardly lower than the road.',
      idea: [['road', [[170, 200], [470, 200]]], ['wood', [[170, 240], [230, 200]]], ['wood', [[170, 240], [290, 200]]], ['wood', [[470, 240], [350, 200]]], ['wood', [[470, 240], [410, 200]]]] },
    { id: 'rush', name: 'Rush Hour', deck: 190, gap: [110, 530], water: 368, piers: [[304, 336, 286]], anchors: [[110, 190], [530, 190], [320, 286], [320, 64]],
      kinds: ['road', 'wood', 'steel', 'rope'], coins: 250, par: 215, loads: ['cars', 'bus', 'trucks', 'rig', 'goods'], tip: 'They come three at a time, and there is one mast in the middle to hang it all from.',
      idea: [['road', [[110, 190], [530, 190]]], ['rope', [[320, 64], [215, 190]]], ['rope', [[320, 64], [425, 190]]], ['wood', [[320, 286], [270, 190]]], ['wood', [[320, 286], [370, 190]]]] },
    { id: 'chasm', name: 'The Chasm', deck: 216, right: 176, gap: [70, 570], water: 384, piers: [[196, 228, 300]], keep: [330, 470, 232],
      anchors: [[70, 216], [570, 176], [70, 290], [570, 262], [212, 300], [570, 76]],
      kinds: ['road', 'wood', 'steel', 'rope'], coins: 290, par: 250, loads: ['car', 'truck', 'rig', 'train', 'goods'], tip: 'Everything at once: a climb, a ship, one rock, one tower, and the goods train.',
      idea: [['road', [[70, 216], [570, 176]]], ['wood', [[70, 290], [110, 213]]], ['wood', [[212, 300], [160, 209]]], ['wood', [[212, 300], [210, 205]]], ['wood', [[212, 300], [270, 200]]], ['rope', [[570, 76], [345, 194]]], ['rope', [[570, 76], [420, 188]]], ['rope', [[570, 76], [495, 182]]]] },
  ];

  const far = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const loadsOf = site => site.loads || ORDER;
  const rightOf = site => (site.right === undefined ? site.deck : site.right);

  /** An idea for a first bridge at a site, as the lines to draw. Where the place has none of its
   *  own: a plank, and a prop from the rock under each end. It carries the first loads; the rest
   *  is for the builder to find. */
  function idea(site) {
    if (site.idea) return site.idea;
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
      sticks.push({ a: p.a, b: p.b, rest, kind: p.kind, give: kind.give, strength: kind.strength, pull: !!kind.pull, row: p.row, load: 0, felt: 0, broken: false });
    });
    // a row is a beam: an unseen second edge beside it, laced to it joint by joint (not rope: rope bends)
    const rows = {};
    sticks.forEach((s, i) => { if (s.row !== undefined) (rows[s.row] = rows[s.row] || []).push(i); });
    Object.values(rows).forEach(list => {
      const kind = KINDS[sticks[list[0]].kind];
      if (!kind.edge) return;
      const path = [sticks[list[0]].a];
      list.forEach(i => { const s = sticks[i]; path.push(s.a === path[path.length - 1] ? s.b : (s.b === path[path.length - 1] ? s.a : s.b)); });
      if (path.length < 3) return;                     // a single piece cannot bend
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
      const lace = (a, b, of) => sticks.push({ a, b, rest: far(nodes[a].x, nodes[a].y, nodes[b].x, nodes[b].y), kind: 'edge', give: EDGE_GIVE, strength: kind.edge, pull: false, of, load: 0, felt: 0, broken: false });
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
    // the ground: the top of each bank, its face down to the water, and the rocks in the middle
    const high = rightOf(site);
    const ground = [[-400, site.deck, site.gap[0], site.deck], [site.gap[0], site.deck, site.gap[0], 460], [site.gap[1], 460, site.gap[1], high], [site.gap[1], high, 1400, high]];
    (site.piers || []).forEach(p => ground.push([p[0], 460, p[0], p[2]], [p[0], p[2], p[1], p[2]], [p[1], p[2], p[1], 460]));
    // what crosses: its wheels start on the left bank, the front one a little short of the edge;
    // where several come, each one waits behind the one before
    const wheels = [], ties = [], bodies = [];
    let front = site.gap[0] - 26;
    (load.convoy ? load.convoy.map(name => LOADS[name]) : [load]).forEach(one => {
      const length = one.wheels[one.wheels.length - 1][0], each = one.weight / one.wheels.length, first = wheels.length;
      one.wheels.forEach(([off, r]) => {
        const x = front - (length - off), y = site.deck - r;
        wheels.push({ x, y, px: x, py: y, r, w: 1 / each, speed: one.speed, on: false, tx: 1, ty: 0 });
      });
      for (let i = 0; i < one.wheels.length; i++) for (let j = i + 1; j < Math.min(one.wheels.length, i + 3); j++) ties.push({ a: first + i, b: first + j, rest: Math.abs(one.wheels[j][0] - one.wheels[i][0]) });
      bodies.push({ load: one, first, count: one.wheels.length });
      front -= length + (load.apart || 30);
    });
    return { site, nodes, sticks, ground, wheels, ties, bodies, load, loadName, time: -SETTLE, state: 'crossing', snapped: [], worst: 0 };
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
    const { nodes, sticks, wheels, ties, ground } = w;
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
        const along = vx * b.tx + vy * b.ty, want = settling ? 0 : b.speed * DT;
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
        let fix = (d - s.rest - s.give * soft * s.sum) / share;            // what it has already taken counts (it gives a little)
        if (s.pull && s.sum + fix < 0) fix = -s.sum;                       // rope never pushes: shorter than itself, it is slack
        if (fix === 0) continue;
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
    w.now = worst;                                       // how hard the hardest-worked piece is working this moment
    w.worst = Math.max(w.worst, worst);
    const site = w.site;
    const front = Math.max(...w.wheels.map(b => b.x));
    if (w.farthest === undefined || front > w.farthest + 2) { w.farthest = front; w.since = w.time; }
    if (w.wheels.some(b => b.y > site.water)) w.state = 'fell';
    else if (w.wheels.every(b => b.x > site.gap[1] + 24)) w.state = 'crossed';
    else if (w.time > 60 || (w.time > 1 && w.time - w.since > 4)) w.state = 'stuck';
    return snapped;
  }

  /** Run a crossing to its end (for the tests, and for trying a bridge without watching). */
  function cross(site, design, loadName) {
    const w = world(site, design, loadName);
    for (let i = 0; i < 60 * 65 && w.state === 'crossing'; i++) step(w);
    return { state: w.state, time: Math.round(w.time * 10) / 10, snapped: w.snapped.length, cracks: w.cracks || 0, worst: Math.round(w.worst * 100) / 100 };
  }

  // ---- drawing a bridge: a line a finger drew becomes joints and pieces -----------------------
  // Fingers are not rulers, and small fingers least of all. So a drawn line is made straight
  // unless it was plainly bent on purpose; an end near a joint is that joint, and near a bolt
  // from a little further off still; an end near a piece is joined to the closest place on it.
  const SNAP = 24;                                      // an end this near a joint is that joint
  const BOLT = 32;                                      // and this near a bolt (or the top of a pillar) is that bolt
  const ONTO = 18;                                      // an end this near a piece is joined onto it
  const BENT = 20;                                      // a line strays this far from straight only on purpose
  const OVER = 7;                                       // a stretch joins the joints it passes this near
  const BED = 392;                                      // the bottom of the water, where a place does not say otherwise
  const PILLAR = { name: 'Pillar', price: 3 };          // what ten units of a pillar's height cost

  const long = (design, p) => far(design.joints[p.a].x, design.joints[p.a].y, design.joints[p.b].x, design.joints[p.b].y);
  const copyOf = d => ({ joints: d.joints.map(j => (j.pillar ? { x: j.x, y: j.y, fixed: j.fixed, pillar: j.pillar } : { x: j.x, y: j.y, fixed: j.fixed })),
    pieces: d.pieces.map(p => ({ a: p.a, b: p.b, kind: p.kind, row: p.row })) });
  function length(design, kind) {
    return design.pieces.reduce((sum, p) => (p.kind === kind ? sum + long(design, p) : sum), 0);
  }
  /** What a bridge has cost, in coins: every piece by its length, every pillar by its height. */
  function cost(design) {
    return (design.pieces.reduce((sum, p) => sum + KINDS[p.kind].price * long(design, p), 0) +
      design.joints.reduce((sum, j) => sum + (j.pillar ? PILLAR.price * j.pillar : 0), 0)) / 10;
  }
  /** The ground at a place across the site: a bank, a rock in the middle, or the bottom of the water. */
  function groundAt(site, x) {
    if (x <= site.gap[0]) return site.deck;
    if (x >= site.gap[1]) return rightOf(site);
    const pier = (site.piers || []).find(p => x >= p[0] && x <= p[1]);
    return pier ? pier[2] : (site.bed === undefined ? BED : site.bed);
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

  // does the line from a to b pass through the room a ship needs?
  function inTheWay(site, ax, ay, bx, by) {
    if (!site.keep) return false;
    const [x0, x1, y0] = site.keep, y1 = site.water + 40;
    // the part of the line that lies between the room's two sides, then between its top and bottom (Liang and Barsky)
    let t0 = 0, t1 = 1;
    const dx = bx - ax, dy = by - ay;
    const clip = (p, q) => {
      if (p === 0) return q > 0;
      const t = q / p;
      if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
      return true;
    };
    return clip(-dx, ax - x0) && clip(dx, x1 - ax) && clip(-dy, ay - y0) && clip(dy, y1 - ay) && t1 - t0 > 1e-3;
  }

  // The joint a finger meant: the nearest joint within reach (a bolt reaches further), else the
  // closest place on a piece within reach (the piece is cut there), else none (-1).
  function meant(design, p, reach) {
    let best = -1, near = 1;
    design.joints.forEach((j, i) => {
      const d = far(j.x, j.y, p[0], p[1]) / ((j.fixed ? BOLT : SNAP) * reach);      // how far, as a share of how far that joint reaches
      if (d < near) { near = d; best = i; }
    });
    if (best >= 0) return best;
    let piece = -1, where = null, close = ONTO * reach;
    design.pieces.forEach((q, i) => {
      const a = design.joints[q.a], b = design.joints[q.b];
      const ex = b.x - a.x, ey = b.y - a.y, len2 = ex * ex + ey * ey;
      const t = Math.max(0, Math.min(1, ((p[0] - a.x) * ex + (p[1] - a.y) * ey) / len2));
      const cx = a.x + ex * t, cy = a.y + ey * t, d = far(cx, cy, p[0], p[1]);
      if (d < close) { close = d; piece = i; where = [cx, cy]; }
    });
    if (piece < 0) return -1;
    const q = design.pieces[piece];
    design.joints.push({ x: where[0], y: where[1], fixed: false });
    const mid = design.joints.length - 1;
    design.pieces.splice(piece, 1, { a: q.a, b: mid, kind: q.kind, row: q.row }, { a: mid, b: q.b, kind: q.kind, row: q.row });
    return mid;
  }

  // The line is added to the bridge as joints and pieces. Where it joins what is there already:
  //   - an end, or a corner, near a joint is that joint; near a piece, the piece is cut there;
  //   - a straight stretch that passes right over a joint is joined to it on the way;
  //   - everywhere else it gets joints of its own, a piece's length apart.
  // (So two props drawn from one bolt stay two props, and a line drawn again over itself adds nothing.)
  function lay(design, line, kind) {
    const most = KINDS[kind].piece;
    let row = design.pieces.reduce((top, p) => Math.max(top, p.row === undefined ? -1 : p.row), -1) + 1;
    const fresh = (x, y) => { design.joints.push({ x, y, fixed: false }); return design.joints.length - 1; };
    const ids = line.map((p, i) => {
      const at = meant(design, p, i === 0 || i === line.length - 1 ? 1 : 0.5);
      return at >= 0 ? at : fresh(p[0], p[1]);
    });
    let added = 0;
    const made = [];
    const link = (a, b) => {
      if (a === b) return;
      if (design.pieces.some(p => (p.a === a && p.b === b) || (p.a === b && p.b === a))) { row += 1; return; }   // there already: what follows is a row of its own
      const piece = { a, b, kind, row };
      design.pieces.push(piece);
      made.push(piece);
      added += long(design, piece);
    };
    for (let i = 1; i < ids.length; i++) {
      const from = ids[i - 1], to = ids[i];
      if (from === to) continue;
      const A = design.joints[from], B = design.joints[to];
      const ex = B.x - A.x, ey = B.y - A.y, len = Math.hypot(ex, ey);
      // the joints this stretch passes over (one that is a piece away from either end only if the stretch goes straight through it)
      const beside = new Set();
      design.pieces.forEach(p => { if (p.a === from || p.a === to) beside.add(p.b); if (p.b === from || p.b === to) beside.add(p.a); });
      const over = [];
      design.joints.forEach((j, id) => {
        if (id === from || id === to) return;
        const along = ((j.x - A.x) * ex + (j.y - A.y) * ey) / len;
        if (along < 10 || len - along < 10) return;
        const off = Math.abs((j.x - A.x) * ey - (j.y - A.y) * ex) / len;
        if (off > (beside.has(id) ? 2.5 : OVER)) return;
        over.push([along, id]);
      });
      over.sort((p, q) => p[0] - q[0]);
      const stops = [from].concat(over.map(o => o[1]), [to]);
      for (let s = 1; s < stops.length; s++) {
        const a = design.joints[stops[s - 1]], b = design.joints[stops[s]];
        const n = Math.max(1, Math.ceil(far(a.x, a.y, b.x, b.y) / most - 1e-6));
        let before = stops[s - 1];
        for (let k = 1; k <= n; k++) {
          const here = k === n ? stops[s] : fresh(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n);
          link(before, here);
          before = here;
        }
      }
    }
    return { added, made };
  }

  /** What a drawn line would come to, without laying it: how much it adds, what it costs, where its
   *  pieces would run (`runs`, straightened and joined up: for showing under the finger), the bridge
   *  with it (`after`), or why it cannot be: 'short' (hardly a line), 'kind' (there is none of that
   *  here), 'room' (it would be in the ship's way), 'coins' (there is not that much money left). */
  function plan(site, design, pts, kind) {
    if (!pts || pts.length < 2) return { added: 0, why: 'short' };
    if (!KINDS[kind] || (site.kinds && !site.kinds.includes(kind))) return { added: 0, why: 'kind' };
    const line = corners(pts, BENT);
    const span = line.slice(1).reduce((sum, p, i) => sum + far(p[0], p[1], line[i][0], line[i][1]), 0);
    if (span < 14) return { added: 0, why: 'short' };
    const after = copyOf(design);
    const { added, made } = lay(after, line, kind);
    if (!(added > 0)) return { added: 0, why: 'short' };
    const runs = made.map(p => [after.joints[p.a].x, after.joints[p.a].y, after.joints[p.b].x, after.joints[p.b].y]);
    const price = cost(after) - cost(design);
    if (runs.some(r => inTheWay(site, r[0], r[1], r[2], r[3]))) return { added: 0, why: 'room', runs, price };
    if (site.coins !== undefined && cost(after) > site.coins + 0.05) return { added: 0, why: 'coins', runs, price };
    return { added, why: '', runs, price, after };
  }
  /** Add a drawn line to a bridge. `pts` are the places the finger went. Says how much was added and, when nothing was, why not. */
  function tryLine(site, design, pts, kind) {
    const planned = plan(site, design, pts, kind);
    if (planned.after) { design.joints = planned.after.joints; design.pieces = planned.after.pieces; }
    return { added: planned.added, why: planned.why };
  }
  /** As tryLine, for those who only want to know how much was added (0: nothing could be). */
  function addLine(site, design, pts, kind) { return tryLine(site, design, pts, kind).added; }

  /** What a pillar with its top at (or near) a place would come to: where its top is (`top`), how
   *  tall it is, what it costs, the bridge with it (`after`), or why it cannot be: 'kind' (no pillars
   *  here), 'there' (a bolt or a pillar is there already), 'low' (no higher than the ground it would
   *  stand on), 'room' (the ship's), 'coins'. Its top is a joint or a piece close by, which it then
   *  holds as a bolt does; otherwise it stands alone, to be built on. It reaches down to the bottom
   *  of the water; on a bank or a rock it stands on that, and is a tower. */
  function planPillar(site, design, x, y) {
    if (site.kinds && !site.kinds.includes('pillar')) return { added: 0, why: 'kind' };
    const after = copyOf(design);
    let id = meant(after, [x, y], 1);
    if (id < 0) { after.joints.push({ x, y, fixed: false }); id = after.joints.length - 1; }
    const top = after.joints[id];
    if (top.fixed) return { added: 0, why: 'there', top: [top.x, top.y] };
    const tall = Math.round((groundAt(site, top.x) - top.y) * 10) / 10;
    if (tall < 12) return { added: 0, why: 'low', top: [top.x, top.y] };
    top.fixed = true;
    top.pillar = tall;
    const price = PILLAR.price * tall / 10;
    if (inTheWay(site, top.x, top.y, top.x, top.y + tall)) return { added: 0, why: 'room', top: [top.x, top.y], tall, price };
    if (site.coins !== undefined && cost(after) > site.coins + 0.05) return { added: 0, why: 'coins', top: [top.x, top.y], tall, price };
    return { added: tall, why: '', top: [top.x, top.y], tall, price, after };
  }
  /** Stand a pillar. Says how tall it is and, when it could not be stood, why not. */
  function tryPillar(site, design, x, y) {
    const planned = planPillar(site, design, x, y);
    if (planned.after) { design.joints = planned.after.joints; design.pieces = planned.after.pieces; }
    return { added: planned.added, why: planned.why };
  }

  /** Take away the pieces a finger passed over (within `reach` of the place), and a pillar it passed over. Returns how many. */
  function rubOut(design, x, y, reach) {
    const before = design.pieces.length;
    design.pieces = design.pieces.filter(p => {
      const a = design.joints[p.a], b = design.joints[p.b];
      const ex = b.x - a.x, ey = b.y - a.y, len2 = ex * ex + ey * ey || 1e-6;
      let t = ((x - a.x) * ex + (y - a.y) * ey) / len2;
      t = t < 0 ? 0 : (t > 1 ? 1 : t);
      return far(a.x + ex * t, a.y + ey * t, x, y) > reach;
    });
    let pillars = 0;
    design.joints.forEach(j => {
      if (!j.pillar || Math.abs(x - j.x) > reach || y < j.y + reach || y > j.y + j.pillar + reach) return;    // (not at its very top: that is where pieces are rubbed out)
      j.fixed = false;
      delete j.pillar;
      pillars += 1;
    });
    return before - design.pieces.length + pillars;
  }

  /** What a bridge is worth at a place, for the hall of fame: for what it carried (200 a load), for
   *  what it cost against the place's par (300 at par, more for less, up to 450), and for what its
   *  hardest-worked piece had in hand (300 for a piece that never worked at all, nothing for one at
   *  its limit). Thrift and strength count for as much as was carried: a road that carries nothing
   *  is cheap and at ease, and worth nothing. */
  function worth(site, carried, spent, worst) {
    const share = Math.max(0, Math.min(5, carried)) / 5;
    const loads = Math.round(1000 * share);
    const thrift = spent > 0 ? Math.round(300 * Math.min(1.5, site.par / spent) * share) : 0;
    const strength = Math.round(300 * Math.max(0, 1 - Math.min(1, worst)) * share);
    return { loads, thrift, strength, total: loads + thrift + strength };
  }

  return { SITES, LOADS, ORDER, KINDS, PILLAR, SETTLE, blank, idea, world, step, cross, plan, tryLine, addLine, planPillar, tryPillar, rubOut, length, cost, worth, corners, loadsOf, rightOf, groundAt, inTheWay, copyOf, _far: far };
})();
if (typeof window !== 'undefined') window.BridgePhys = BridgePhys;
if (typeof module !== 'undefined') module.exports = BridgePhys;
