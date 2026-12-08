/* Cryptid Quest, Chapter 4: the abandoned lab in the woods. Long ago, before the Society, the professor had a little
 * lab deep in the woods, where he bred lab critters to learn how babies get their looks from their parents. Its lights
 * came on last night: somebody has been in it. The hike there is a field guide of its own (tracks, who eats whom, the
 * rocks of the pass, the stream's gold); in the lab, critters are bred with the trait each problem needs (claws for a
 * lock, a glow for the dark, webbed feet for the flooded basement, a long neck for the top shelf), and a big-eared one
 * hears the teleporter's code, a hum too high for people to hear, that takes everybody home to the clubhouse.
 * Added to the book (questbook.js) by itself, with its own crimes (whodunit.js), places, things, hat and critters;
 * the pin pad is in questlab.js. */
'use strict';
(function () {
  const Book = (typeof window !== 'undefined' && window.QuestBook) || (typeof QuestBook !== 'undefined' ? QuestBook : null);
  if (!Book || !Book.addChapter) return;
  const W = typeof window !== 'undefined' ? window : {};

  // =================================================================================================
  // Its places, painted 800 by 600 (the cast stand with their feet near the bottom, the hero at the left)
  // =================================================================================================
  /** Cryptid Corner's own picture of a place, at this time of day, as the bottom of one of ours. */
  function under(c, place, when, seed) {
    const s = W.Cryptid && W.Cryptid.scene;
    try { if (s && s.back) { s.back(c, place, when, seed); return; } } catch (e) { /* a plain one */ }
    const g = c.createLinearGradient(0, 0, 0, 600);
    g.addColorStop(0, '#9fd3ff'); g.addColorStop(0.75, '#cfe8c8'); g.addColorStop(0.76, '#5d8f4a'); g.addColorStop(1, '#3f6b33');
    c.fillStyle = g; c.fillRect(0, 0, 800, 600);
  }
  /** How much light there is at this time of day (as Cryptid Corner's skies have it). */
  const lightOf = when => ({ sunset: 0.84, bedtime: 0.64, midnight: 0.5, starry: 0.56, eclipse: 0.52, aurora: 0.52, rainy: 0.85, foggy: 0.9 }[when] || 1);
  function tone(hex, k) {
    const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k)));
    return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }
  function oval(c, x, y, rx, ry, fill) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); }
  function shape(c, pts, fill, stroke, width) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width || 2; c.stroke(); }
  }

  // ---- the stream: clear water across the middle, stepping stones, reeds, pebbles on the near bank ----
  const FAR = [[0, 428], [220, 410], [520, 448], [800, 420]], NEAR = [[0, 506], [260, 482], [540, 520], [800, 496]];
  const curve = (c, p) => { c.moveTo(p[0][0], p[0][1]); c.bezierCurveTo(p[1][0], p[1][1], p[2][0], p[2][1], p[3][0], p[3][1]); };
  function streamBack(c, w, h, when) {
    under(c, 'forest', when, 41);
    const k = lightOf(when);
    const water = c.createLinearGradient(0, 410, 0, 520);
    water.addColorStop(0, tone('#9ad8f2', k)); water.addColorStop(1, tone('#3a88bd', k));
    c.fillStyle = water;
    c.beginPath(); curve(c, FAR); c.lineTo(800, 496); c.bezierCurveTo(540, 520, 260, 482, 0, 506); c.closePath(); c.fill();
    const bank = c.createLinearGradient(0, 480, 0, 600);
    bank.addColorStop(0, tone('#74ad5d', k)); bank.addColorStop(1, tone('#4a7c3c', k));
    c.fillStyle = bank;
    c.beginPath(); curve(c, NEAR); c.lineTo(800, 600); c.lineTo(0, 600); c.closePath(); c.fill();
    c.strokeStyle = tone('#5b4630', k); c.lineWidth = 4;
    c.beginPath(); curve(c, FAR); c.stroke();
    c.beginPath(); curve(c, NEAR); c.stroke();
    [[110, 470, 30, 12], [240, 458, 26, 10], [372, 470, 28, 11], [512, 466, 26, 10], [652, 472, 30, 12]].forEach(([x, y, rx, ry]) => {
      oval(c, x, y + 4, rx, ry, 'rgba(0,0,0,0.18)'); oval(c, x, y, rx, ry, tone('#a9a39a', k)); oval(c, x - rx * 0.3, y - ry * 0.35, rx * 0.4, ry * 0.3, tone('#d8d3cb', k));
    });
    c.strokeStyle = tone('#4f7d3a', k); c.lineWidth = 3; c.lineCap = 'round';
    [[26, 512], [44, 514], [60, 510], [736, 502], [754, 500], [772, 504]].forEach(([x, y], i) => {
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (i % 2 ? 7 : -7), y - 32, x + (i % 2 ? 2 : -4), y - 58); c.stroke();
    });
    [[22, 456], [58, 454], [752, 444]].forEach(([x, y]) => oval(c, x, y, 4, 11, tone('#7a5232', k)));
    for (let i = 0; i < 28; i++) {
      const x = (i * 131 + 37) % 800, y = 530 + ((i * 47) % 62);
      oval(c, x, y, 7 + (i % 3) * 3, 4 + (i % 2) * 2, tone(['#bdb5a8', '#a39b90', '#d2cabd'][i % 3], k));
    }
  }
  function streamLive(c, w, h, t) {
    c.save(); c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2.5; c.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const x = ((i * 89 + t * 46) % 860) - 30, y = 436 + (i % 4) * 15;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 12, y - 4, x + 24, y); c.stroke();
    }
    c.restore();
  }

  // ---- the rocky pass: cliffs of layered rock either side (with fossils), a dusty path between ----
  const LAYERS = ['#dcbd90', '#bb855c', '#e8d4aa', '#9c704d', '#efdfbb', '#aa8c6b', '#cba274'];
  function cliff(c, pts, top, bottom, k) {
    c.save();
    shape(c, pts);
    c.clip();
    const band = (bottom - top) / LAYERS.length;
    LAYERS.forEach((col, i) => {
      const y0 = top + i * band;
      c.fillStyle = tone(col, k);
      c.beginPath(); c.moveTo(-10, y0);
      for (let x = 0; x <= 820; x += 40) c.lineTo(x, y0 + 5 * Math.sin(x / 60 + i));
      c.lineTo(820, y0 + band + 10); c.lineTo(-10, y0 + band + 10); c.closePath(); c.fill();
    });
    c.restore();
    shape(c, pts, null, tone('#6b4b2e', k), 3);
  }
  function shellFossil(c, x, y, r, k) {
    c.strokeStyle = tone('#5a4030', k); c.lineWidth = 2.2; c.beginPath();
    for (let a = 0, first = true; a < Math.PI * 5; a += 0.2, first = false) {
      const rr = r * (1 - a / (Math.PI * 5.4)), px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (first) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.stroke();
  }
  function fishFossil(c, x, y, k) {
    c.strokeStyle = tone('#5a4030', k); c.lineWidth = 2;
    c.beginPath(); c.ellipse(x, y, 18, 7, 0, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(x + 18, y); c.lineTo(x + 30, y - 8); c.lineTo(x + 30, y + 8); c.closePath(); c.stroke();
    for (let i = -10; i <= 10; i += 5) { c.beginPath(); c.moveTo(x + i, y - 6); c.lineTo(x + i, y + 6); c.stroke(); }
  }
  function passBack(c, w, h, when) {
    under(c, 'mountain', when, 53);
    const k = lightOf(when);
    const path = c.createLinearGradient(0, 440, 0, 600);                 // the dusty path first, the cliffs standing on it
    path.addColorStop(0, tone('#d2b98f', k)); path.addColorStop(1, tone('#a88c64', k));
    c.fillStyle = path; c.fillRect(0, 440, 800, 160);
    cliff(c, [[0, 110], [150, 130], [215, 250], [240, 470], [0, 470]], 110, 470, k);
    cliff(c, [[800, 130], [650, 150], [590, 262], [565, 470], [800, 470]], 130, 470, k);
    shellFossil(c, 100, 330, 15, k); shellFossil(c, 700, 384, 12, k); fishFossil(c, 640, 248, k);
    [[90, 522, 22], [702, 542, 26], [330, 584, 14], [520, 568, 12], [430, 500, 10]].forEach(([x, y, r]) => {
      oval(c, x, y + 4, r, r * 0.45, 'rgba(0,0,0,0.18)'); oval(c, x, y, r, r * 0.6, tone('#9b8f80', k));
    });
  }

  // ---- the ravine: a deep gap in the rocks between the hero and whoever is across; the old bridge fallen in ----
  function ravineBack(c, w, h, when) {
    under(c, 'mountain', when, 61);
    const k = lightOf(when);
    const rock = c.createLinearGradient(0, 440, 0, 600);                 // the rock all along, then the gap cut into it
    rock.addColorStop(0, tone('#bda57f', k)); rock.addColorStop(1, tone('#8c7656', k));
    c.fillStyle = rock; c.fillRect(0, 446, 800, 154);
    const gap = c.createLinearGradient(0, 450, 0, 600);
    gap.addColorStop(0, tone('#4a3a2a', k)); gap.addColorStop(1, '#120c08');
    shape(c, [[332, 452], [354, 482], [340, 522], [358, 562], [346, 600], [480, 600], [462, 562], [478, 522], [458, 484], [468, 450]], gap);
    c.fillStyle = tone('#6e4e2e', k);
    c.fillRect(312, 412, 10, 42); c.fillRect(478, 408, 10, 44);
    c.strokeStyle = tone('#7a5a36', k); c.lineWidth = 3;
    c.beginPath(); c.moveTo(318, 416); c.quadraticCurveTo(340, 470, 350, 526); c.stroke();
    c.beginPath(); c.moveTo(482, 412); c.quadraticCurveTo(462, 470, 454, 534); c.stroke();
    c.fillStyle = tone('#9b7448', k);
    [[348, 500], [352, 520], [456, 508], [452, 528]].forEach(([x, y]) => c.fillRect(x - 11, y - 3, 22, 6));
    [[60, 520, 18], [720, 540, 22], [210, 590, 12]].forEach(([x, y, r]) => oval(c, x, y, r, r * 0.55, tone('#9b8f80', k)));
  }

  // ---- the old lab from outside: brick and creepers among the trees, a dome with an antenna, a fence with its gate ----
  const LAB = { x: 440, y: 250, w: 300, h: 200 };
  function labBack(c, w, h, when) {
    under(c, 'forest', when, 71);
    const k = lightOf(when), { x, y } = LAB, bw = LAB.w, bh = LAB.h;
    c.fillStyle = tone('#9aa6ad', k); c.beginPath(); c.arc(x + 210, y, 62, Math.PI, 0); c.closePath(); c.fill();
    c.strokeStyle = tone('#6c777d', k); c.lineWidth = 2; c.stroke();
    c.fillStyle = tone('#5d676c', k); c.fillRect(x + 202, y - 58, 16, 30);
    c.strokeStyle = tone('#4c545a', k); c.lineWidth = 3; c.beginPath(); c.moveTo(x + 60, y); c.lineTo(x + 60, y - 74); c.stroke();
    c.fillStyle = tone('#a86f52', k); c.fillRect(x, y, bw, bh);
    c.strokeStyle = tone('#7d4f39', k); c.lineWidth = 1.5;
    for (let row = 1; row * 14 < bh; row++) {
      const yy = y + row * 14;
      c.beginPath(); c.moveTo(x, yy); c.lineTo(x + bw, yy); c.stroke();
      for (let xx = x + (row % 2 ? 0 : 14); xx < x + bw; xx += 28) { c.beginPath(); c.moveTo(xx, yy - 14); c.lineTo(xx, yy); c.stroke(); }
    }
    c.fillStyle = tone('#5e4a3e', k); c.fillRect(x - 10, y - 8, bw + 20, 12);
    [[x + 30, y + 40], [x + 110, y + 40], [x + 230, y + 40]].forEach(([wx, wy]) => {
      c.fillStyle = '#ffe9a6'; c.fillRect(wx, wy, 46, 40);
      c.strokeStyle = tone('#4a3a30', k); c.lineWidth = 3; c.strokeRect(wx, wy, 46, 40);
      c.beginPath(); c.moveTo(wx + 23, wy); c.lineTo(wx + 23, wy + 40); c.moveTo(wx, wy + 20); c.lineTo(wx + 46, wy + 20); c.stroke();
    });
    c.fillStyle = tone('#4d3b2e', k); c.fillRect(x + 160, y + 110, 50, 90);
    oval(c, x + 200, y + 158, 4, 4, '#d9b44a');
    for (let i = 0; i < 80; i++) {                   // creepers over the walls
      const lx = x + ((i * 53) % bw), ly = y + ((i * 37) % bh);
      if (lx > x + 150 && lx < x + 220 && ly > y + 100) continue;
      if (ly > y + 34 && ly < y + 86 && ((lx > x + 26 && lx < x + 80) || (lx > x + 106 && lx < x + 160) || (lx > x + 226 && lx < x + 280))) continue;
      oval(c, lx, ly, 6, 4, tone(i % 2 ? '#4f8f45' : '#3d7a37', k));
    }
    c.fillStyle = tone('#8b6b46', k);
    for (let px = 20; px < 800; px += 46) { if (px > 300 && px < 400) continue; c.fillRect(px, 410, 8, 56); }
    c.fillRect(0, 422, 300, 6); c.fillRect(0, 448, 300, 6); c.fillRect(400, 422, 400, 6); c.fillRect(400, 448, 400, 6);
    c.fillRect(300, 396, 10, 70); c.fillRect(392, 396, 10, 70);
    c.strokeStyle = tone('#8b6b46', k); c.lineWidth = 5; c.beginPath(); c.arc(351, 400, 46, Math.PI, 0); c.stroke();
  }
  function labLive(c, w, h, t) {
    const blink = Math.sin(t * 3) > 0;
    oval(c, LAB.x + 60, LAB.y - 78, 5, 5, blink ? '#ff6b6b' : '#ffd43b');
    c.save(); c.globalAlpha = 0.18 + 0.12 * Math.max(0, Math.sin(t * 2.3)); c.fillStyle = '#fff3c4';
    c.fillRect(LAB.x + 110, LAB.y + 40, 46, 40); c.restore();
  }

  // ---- inside the lab: walls, pipes, shelves of jars, a bench of flasks. `when` is the room's own state:
  //      'lit', 'dark' (pitch dark), 'glow' (lit only by a glowing critter), 'flooded', 'tele' (the teleporter) ----
  function jars(c, x, y, wide) {
    c.fillStyle = '#7a5a3e'; c.fillRect(x, y, wide, 10);
    const cols = ['#7ee0b5', '#ff9fbf', '#ffd166', '#9fd3ff', '#c6ff7a', '#ffa94d'];
    for (let i = 0; i < 6; i++) {
      const jx = x + 12 + i * (wide - 24) / 6, jh = 34 + (i % 3) * 8;
      c.fillStyle = 'rgba(220,240,255,0.55)'; c.fillRect(jx, y - jh, 26, jh);
      c.fillStyle = cols[i]; c.fillRect(jx + 3, y - jh * 0.62, 20, jh * 0.62 - 2);
      c.fillStyle = '#5a6b72'; c.fillRect(jx - 2, y - jh - 6, 30, 7);
    }
  }
  function flask(c, x, y, col) {
    shape(c, [[x - 6, y - 46], [x + 6, y - 46], [x + 6, y - 30], [x + 20, y], [x - 20, y], [x - 6, y - 30]], 'rgba(220,240,255,0.55)', '#9fb3bf', 2);
    shape(c, [[x - 12, y - 14], [x + 12, y - 14], [x + 20, y], [x - 20, y]], col);
  }
  const PAD = { x: 560, y: 548 };
  function labinBack(c, w, h, when) {
    const wall = c.createLinearGradient(0, 0, 0, 440);
    wall.addColorStop(0, '#4b5966'); wall.addColorStop(1, '#6d7c88');
    c.fillStyle = wall; c.fillRect(0, 0, 800, 440);
    const floor = c.createLinearGradient(0, 440, 0, 600);
    floor.addColorStop(0, '#6b5f54'); floor.addColorStop(1, '#463c35');
    c.fillStyle = floor; c.fillRect(0, 440, 800, 160);
    c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = 2;
    for (let x = -240; x <= 1040; x += 80) { c.beginPath(); c.moveTo(400 + (x - 400) * 0.55, 440); c.lineTo(x, 600); c.stroke(); }
    for (let y = 470; y < 600; y += 34) { c.beginPath(); c.moveTo(0, y); c.lineTo(800, y); c.stroke(); }
    c.fillStyle = '#3c4650'; c.fillRect(0, 432, 800, 10);
    c.strokeStyle = '#9aa3aa'; c.lineWidth = 12; c.beginPath(); c.moveTo(0, 40); c.lineTo(800, 40); c.stroke();
    c.lineWidth = 8; c.beginPath(); c.moveTo(0, 66); c.lineTo(520, 66); c.lineTo(520, 120); c.stroke();
    jars(c, 30, 170, 250); jars(c, 30, 290, 250);
    c.fillStyle = '#7a5a3e'; c.fillRect(560, 330, 220, 14); c.fillRect(570, 344, 10, 96); c.fillRect(760, 344, 10, 96);
    flask(c, 610, 330, '#7ee0b5'); flask(c, 664, 330, '#ff9fbf'); flask(c, 718, 330, '#ffd166');
    shape(c, [[380, 92], [420, 92], [438, 124], [362, 124]], '#dfe6ea');
    if (when === 'tele') {
      c.fillStyle = '#5d6970'; c.fillRect(690, 200, 90, 130);
      c.fillStyle = '#1f2a30'; c.fillRect(700, 210, 70, 34);
      for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) { c.fillStyle = '#c9d3d8'; c.fillRect(704 + q * 22, 254 + r * 22, 16, 16); }
      oval(c, PAD.x, PAD.y + 8, 140, 30, 'rgba(0,0,0,0.25)');
      oval(c, PAD.x, PAD.y, 136, 28, '#8a969c'); oval(c, PAD.x, PAD.y - 4, 120, 22, '#b5c1c6');
      c.strokeStyle = '#5e6a70'; c.lineWidth = 4; c.beginPath(); c.moveTo(700, 330); c.quadraticCurveTo(700, 470, PAD.x + 110, PAD.y - 6); c.stroke();
    }
    if (when === 'flooded') {
      for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#5b5047' : '#6b5f54'; c.fillRect(0, 300 + i * 28, 160 - i * 22, 28); }
      c.fillStyle = 'rgba(70,140,200,0.55)'; c.fillRect(0, 470, 800, 130);
      c.fillStyle = 'rgba(160,210,240,0.5)'; c.fillRect(0, 468, 800, 5);
      oval(c, 430, 560, 16, 8, 'rgba(255,240,160,0.65)');
    }
    if (when === 'dark') { c.fillStyle = 'rgba(4,7,12,0.86)'; c.fillRect(0, 0, 800, 600); }
    if (when === 'glow') {
      c.save();
      const g = c.createRadialGradient(560, 420, 40, 560, 420, 520);
      g.addColorStop(0, 'rgba(4,7,12,0)'); g.addColorStop(0.45, 'rgba(4,7,12,0.35)'); g.addColorStop(1, 'rgba(4,7,12,0.86)');
      c.fillStyle = g; c.fillRect(0, 0, 800, 600);
      c.globalCompositeOperation = 'lighter';
      const lime = c.createRadialGradient(560, 430, 10, 560, 430, 300);
      lime.addColorStop(0, 'rgba(150,255,120,0.28)'); lime.addColorStop(1, 'rgba(150,255,120,0)');
      c.fillStyle = lime; c.fillRect(0, 0, 800, 600);
      c.restore();
    }
  }
  function labinLive(c, w, h, t, when) {
    if (when === 'tele') {
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.6 + i / 3) % 1;
        c.strokeStyle = `rgba(120,230,255,${0.55 * (1 - p)})`; c.lineWidth = 4;
        c.beginPath(); c.ellipse(PAD.x, PAD.y - 6 - p * 160, 120 - p * 30, 22 - p * 5, 0, 0, Math.PI * 2); c.stroke();
      }
      c.restore();
    } else if (when === 'flooded') {
      c.save(); c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 2;
      for (let i = 0; i < 9; i++) { const x = ((i * 97 + t * 30) % 840) - 20, y = 490 + (i % 3) * 30; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 10, y - 3, x + 20, y); c.stroke(); }
      c.restore();
    } else if (when === 'dark') {
      c.save(); c.globalAlpha = 0.12 + 0.1 * Math.max(0, Math.sin(t * 7) * Math.sin(t * 2.3)); c.fillStyle = '#e8f0ff';
      c.beginPath(); c.moveTo(362, 124); c.lineTo(438, 124); c.lineTo(520, 300); c.lineTo(280, 300); c.closePath(); c.fill(); c.restore();
    } else {
      for (let i = 0; i < 4; i++) { const p = (t * 0.5 + i / 4) % 1; oval(c, 610 + (i % 2) * 4, 318 - p * 40, 2.5, 2.5, `rgba(255,255,255,${0.7 * (1 - p)})`); }
    }
  }

  // =================================================================================================
  // The lab critters, as figures for the scenes: each with the trait it was bred for (Mutant Maker draws them)
  // =================================================================================================
  const CRITTERS = {
    claws: { claws: 'DD', ears: 'DD', feet: 'DD', glow: 'DD', neck: 'rr' },
    glow: { glow: 'rr', ears: 'Dr', claws: 'rr', feet: 'DD', neck: 'rr' },
    webbed: { feet: 'rr', ears: 'DD', claws: 'rr', glow: 'DD', neck: 'rr' },
    neck: { neck: 'DD', ears: 'DD', claws: 'rr', feet: 'DD', glow: 'DD' },
    ears: { ears: 'rr', claws: 'rr', feet: 'DD', glow: 'DD', neck: 'rr' },
  };
  /** A critter's picture as a stand-alone SVG (an image needs its namespace and its size). */
  function critterSvg(kind) {
    const G = W.Genes, M = W.Mutants;
    if (!G || !M || !G.make || !M.draw) return '';
    const svg = String(M.draw(G.make('critter', CRITTERS[kind])));
    return svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" ');
  }
  const figure = (kind, name, short) => ({ name, short, size: 0.55, moves: 'walk', svg: () => critterSvg(kind) });

  // =================================================================================================
  // Its crimes: three mysteries in the old lab, told with the same evidence words
  // =================================================================================================
  const SUSPECTS = ['mawas', 'almas', 'raccoon', 'robodad'];
  const SOURCES = ['scene', 'orangpendek', 'mawas', 'almas', 'robodad'];
  // The Mawas: big, hairy, barefoot, clever hands, heavy, from the forest. The Almas: hairy, barefoot, from the snowy
  // mountains, tall. The cheeky raccoon: furry, small, clever fingers, from the woods, loves shiny things, a climber.
  // RoboDad: steel, beeps, wheels, heavy.
  const TRAITS = {
    mawas: ['hairy', 'bigfeet', 'latch', 'heavy', 'leaves'],
    almas: ['hairy', 'bigfeet', 'frost', 'reach'],
    raccoon: ['hairy', 'small', 'latch', 'leaves', 'shiny', 'climb'],
    robodad: ['metal', 'beep', 'tracks', 'heavy'],
  };
  const TAGS = {
    hairy: {
      icon: '🧶', short: 'A few hairs', file: 'Has hair or fur',
      scene: 'A few hairs are caught on the handle of the lab door.',
      seen: ['found', 'a few hairs caught on the lab door handle'],
      thief: 'The visitor left a few hairs behind', lacks: '{S} {has} no hair at all',
      not: { short: 'Not one hair', scene: 'There is not one single hair anywhere in the lab.', seen: 'there was not one single hair anywhere in the lab',
        thief: 'The visitor left no hair at all', has: '{S} {has} plenty of hair' },
    },
    bigfeet: {
      icon: '🦶', short: 'Big bare footprints', file: 'Big bare feet',
      scene: 'There are big bare footprints in the dust, all the way down the hall.',
      seen: ['found', 'big bare footprints in the dust of the hall'],
      thief: 'The visitor had big bare feet', lacks: '{S} {does} not have big bare feet',
      not: { short: 'No big footprints', scene: 'The dust in the hall has no big footprints in it at all.', seen: 'there were no big footprints anywhere in the dusty hall',
        thief: 'The visitor did not have big bare feet', has: '{S} {leaves} big bare footprints everywhere' },
    },
    small: {
      icon: '🐭', short: 'The cat flap', file: 'Very small',
      scene: 'The lab door was locked tight, so the visitor squeezed in through the little cat flap. Only somebody small could fit!',
      seen: ['knows', 'the lab door was locked all night, so the visitor must have squeezed in through the little cat flap'],
      thief: 'The visitor squeezed in through the cat flap', lacks: '{S} {is} far too big for the cat flap',
      not: { short: 'Too big for the flap', scene: 'A note on the lab door says: the visitor was far too big for the cat flap. Signed, the Owl.',
        seen: 'the visitor was far too big to fit through the little cat flap', thief: 'The visitor was far too big for the cat flap',
        has: '{S} could slip through the cat flap easily' },
    },
    latch: {
      icon: '🖐️', short: 'A tricky latch', file: 'Clever fingers',
      scene: 'The tricky latch on the cupboard was opened. Only clever fingers could do that!',
      seen: ['knows', 'the cupboard latch is so tricky that only clever fingers could open it'],
      thief: 'The visitor opened a tricky latch with clever fingers', lacks: '{S} {does} not have clever fingers for latches',
      not: { short: 'The latch was bashed', scene: 'The cupboard latch was not opened at all. It was bashed right off!',
        seen: 'the cupboard latch was bashed right off, not opened by clever fingers', thief: 'The visitor had no clever fingers for latches',
        has: '{S} {has} very clever fingers for latches' },
    },
    frost: {
      icon: '❄️', short: 'Frosty breath', file: 'From the snowy mountains',
      scene: 'There is frost on the lab window, as if somebody from the snowy mountains breathed on it.',
      seen: ['saw', 'frost on the lab window, as if somebody from the snowy mountains had breathed on it'],
      thief: 'The visitor came down from the snowy mountains', lacks: '{S} {does} not live up in the snowy mountains',
    },
    reach: {
      icon: '📚', short: 'The top shelf', file: 'Very tall',
      scene: 'A jar was taken from the very top shelf. Only somebody tall could reach it!',
      seen: ['knows', 'a jar was taken from the very top shelf, where only somebody tall could reach'],
      thief: 'The visitor was tall enough to reach the top shelf', lacks: '{S} {is} not tall enough to reach the top shelf',
    },
    heavy: {
      icon: '🕳️', short: 'A cracked floorboard', file: 'Big and heavy',
      scene: 'One of the old floorboards has cracked. The visitor was big and heavy!',
      seen: ['heard', 'the old floorboards creaking and cracking, as if somebody big and heavy were walking on them'],
      thief: 'The visitor was big and heavy', lacks: '{S} {is} far too light to crack a floorboard',
      not: { short: 'Not a creak', scene: 'The old floorboards did not creak once. The visitor was as light as a feather.',
        seen: 'the old floorboards did not creak once, so the visitor was very light', thief: 'The visitor was very light',
        has: '{S} {is} big and heavy' },
    },
    leaves: {
      icon: '🍂', short: 'Leaves and twigs', file: 'Lives in the forest',
      scene: 'There are forest leaves and twigs all over the lab floor.',
      seen: ['found', 'forest leaves and twigs all over the lab floor'],
      thief: 'The visitor came in from the forest, with leaves and twigs', lacks: '{S} {does} not live in the forest',
      not: { short: 'Not a leaf', scene: 'There is not one leaf or twig on the lab floor. The visitor was not from the forest.',
        seen: 'there was not one single leaf or twig on the lab floor', thief: 'The visitor brought no leaves from the forest',
        has: '{S} always {leaves} leaves and twigs about' },
    },
    shiny: {
      icon: '🥄', short: 'Shiny things gone', file: 'Loves shiny things',
      scene: 'Every shiny little thing in the lab has gone too: the spoons, the bottle tops, even the shiny lids of the jars!',
      seen: ['saw', 'somebody filling a sack with every shiny little thing in the lab'],
      thief: 'The visitor took every shiny thing in sight', lacks: '{S} {does} not collect shiny things',
      not: { short: 'Spoons still there', scene: 'Every shiny spoon and jar lid is still in its place.',
        seen: 'every shiny spoon and jar lid was still in its place in the morning', thief: 'The visitor left every shiny thing behind',
        has: '{S} could never leave a shiny thing behind' },
    },
    climb: {
      icon: '🧗', short: 'Scratch marks', file: 'A great climber',
      scene: 'There are little scratch marks all the way up the bookcase. The visitor climbed up!',
      seen: ['saw', 'somebody climbing up the bookcase, quick as a flash'],
      thief: 'The visitor climbed up the bookcase', lacks: '{S} cannot climb',
      not: { short: 'No scratch marks', scene: 'There is not one scratch on the bookcase. Nobody climbed it.', seen: 'nobody climbed the bookcase all night',
        thief: 'Nobody climbed the bookcase', has: '{S} {climbs} up everything' },
    },
    metal: {
      icon: '🔩', short: 'A little bolt', file: 'Made of steel',
      scene: 'A shiny little steel bolt is lying by the lab door.',
      seen: ['found', 'a shiny little steel bolt by the lab door'],
      thief: 'The visitor dropped a shiny little steel bolt', lacks: '{S} {is} not made of steel',
      not: { short: 'The compass', scene: 'The old compass in the lab never wobbled all night, so nothing made of steel came past.',
        seen: 'the old compass in the lab never wobbled all night, so nothing made of steel came past',
        thief: 'Nothing made of steel came past the compass', has: '{S} {is} made of steel' },
    },
    beep: {
      icon: '🔊', short: 'A beep-boop', file: 'Beeps',
      scene: 'A note on the lab door says: heard a loud beep-boop at midnight. Signed, the Owl.',
      seen: ['heard', 'a loud beep-boop in the lab at midnight'],
      thief: 'The visitor went beep-boop', lacks: '{S} {does} not beep',
      not: { short: 'No beeps', scene: 'A note on the lab door says: it was quiet all night, not one beep. Signed, the Owl.',
        seen: 'there was not one single beep in the lab all night', thief: 'Not one beep was heard all night', has: '{S} {beeps} all day long' },
    },
    tracks: {
      icon: '🛤️', short: 'Wheel tracks', file: 'Rolls on wheels',
      scene: 'There are two little wheel tracks in the dust, right through the lab.',
      seen: ['found', 'little wheel tracks in the dust of the lab'],
      thief: 'The visitor left wheel tracks', lacks: '{S} {has} no wheels',
      not: { short: 'No tracks', scene: 'There are no wheel tracks anywhere in the dust.', seen: 'there were no wheel tracks anywhere in the dusty lab',
        thief: 'The visitor left no wheel tracks', has: '{S} {rolls} about on wheels' },
    },
  };
  const ALIBI = {
    mawas: { icon: '🌿', short: 'Mawas: asleep', text: 'The Mawas was fast asleep in a nest of leaves by the stream all night. The fireflies saw him there.' },
    almas: { icon: '🔥', short: 'Almas: campfire', text: 'The Almas sat by their campfire up in the mountains all night, counting stars. The goats saw them there.' },
    raccoon: { icon: '📦', short: 'Raccoon: Lost and Found', text: 'The cheeky raccoon was at the Lost and Found all night, sorting odd socks. The owls watched him do it.' },
    robodad: { icon: '🔌', short: 'RoboDad: charging', text: 'RoboDad was plugged into his charger all night. His battery log shows he never moved.' },
  };
  const WITNESS = {
    found: ['{F} found something near the lab: {x}.', 'His sensors found something near the lab: {x}.'],
    saw: ['{F} saw something last night: {x}.', 'His camera saw something last night: {x}.'],
    heard: ['{F} heard something in the night: {x}.', 'His microphone heard something in the night: {x}.'],
    knows: ['{F} {knows} something important: {x}.', 'His memory chip says something important: {x}.'],
  };
  // how each owns up, in each case (what they do, said by the professor; then their own words, in their own voice)
  const DO = {
    mawas: 'The Mawas looks down at his big feet, and his ears go pink.',
    almas: 'The Almas look at each other, and their cheeks go pink.',
    raccoon: 'The cheeky raccoon covers his mask with his little hands.',
    robodad: "RoboDad's lights flash pink, then green, then pink again.",
  };
  const OWN_UP = {
    lablights: {
      mawas: 'It was raining, and the old lab looked so warm and dry. I only went in for a nap, and I forgot to switch the lights off.',
      almas: 'We saw the lab from our mountain and came down to look. We switched the lights on to see, and forgot all about them.',
      raccoon: 'There were so many shiny buttons! I pressed just one, and every light in the lab came on.',
      robodad: 'My battery was low, and that old lab has the best plugs in the woods. I only had a little sip of power. Beep.',
    },
    codepage: {
      mawas: 'I needed paper to fold a little boat for the stream. I did not know the page was important. Sorry!',
      almas: 'We borrowed it to draw a map of the stars. The page had such lovely numbers on it. We will give it back.',
      raccoon: 'The page had a shiny gold star stuck on the top. I could not help myself. It is in my shiny box.',
      robodad: 'I wanted to learn the code, so that I could teleport somewhere magnificent. Beep.',
    },
    cages: {
      mawas: 'The little critters looked lonely in their cages. I let them out to play by the stream.',
      almas: 'They were shivering in there. We only wanted to give them a warm walk in the sunshine.',
      raccoon: 'I wanted new friends! They have such clever little paws, just like mine.',
      robodad: 'I opened them to count the critters. Then they ran away, and I lost count. Beep.',
    },
  };
  const CASES = {
    lablights: { title: 'Who has been in the old lab?', stamp: '💡', sorry: "{S} looks terribly sorry. 'I only wanted a little look inside!'",
      hello: 'Who has been in the old lab', share: 'The lights are off, the lab is tidy, and the professor is ever so pleased.' },
    codepage: { title: 'Who took the code page?', stamp: '📄', sorry: "{S} looks terribly sorry. 'I did not know it was the teleporter code!'",
      hello: 'Who took the page with the teleporter code', share: "The code page goes back into the professor's notebook, safe and sound." },
    cages: { title: "Who opened the critters' cages?", stamp: '🔓', sorry: "{S} looks terribly sorry. 'They looked so lonely in there!'",
      hello: "Who opened the critters' cages", share: 'The critters are all safe and sound, and they get extra treats tonight.' },
  };
  const CRIMES = Object.keys(CASES);
  function addCrimes() {
    const Wd = W.Whodunit;
    if (!Wd || typeof Wd.addCrime !== 'function') return;
    CRIMES.forEach(id => {
      const k = CASES[id], said = {}, confess = {};
      SUSPECTS.forEach(s => { said[s] = [DO[s], OWN_UP[id][s]]; confess[s] = `${DO[s]} '${OWN_UP[id][s]}'`; });
      Wd.addCrime({
        id, title: k.title, stamp: k.stamp, tags: TAGS, traits: TRAITS, alibi: ALIBI, lacks: {}, has: {}, witness: WITNESS,
        confess, said, sorry: k.sorry, suspects: SUSPECTS.slice(), sources: SOURCES.slice(),
        says: {
          hello: `Here are all the clues you found, agent. ${k.hello}? When you know, tap them.`,
          helloRead: `Here are all the clues you found, agent. Listen carefully. ${k.hello}?`,
          right: 'Case closed! Top notch detective work, agent.',
          share: k.share,
        },
      });
    });
  }

  // =================================================================================================
  // The map: the deep woods, the stream, the rocky pass and the ravine, the old lab, the clubhouse
  // =================================================================================================
  const MAP_PATHS = ['treehouse>trail', 'trail>stream', 'trail>pass', 'stream>pass', 'pass>lab', 'lab>treehouse'];
  function mapArt(routes, kit) {
    const trees = [[60, 360], [96, 470], [40, 520], [200, 480], [230, 330], [196, 210], [60, 200], [96, 150], [260, 600], [380, 470], [420, 560],
      [560, 520], [540, 260], [570, 200], [440, 250], [400, 330], [520, 600], [210, 410], [86, 300]].map(([x, y], i) => kit.tree(x, y, 0.8 + (i % 3) * 0.2)).join('');
    const stream = '<path d="M30 120 C 110 160 90 230 160 262 C 230 296 190 360 250 420 C 300 470 250 540 300 600" stroke="#5aa9dd" stroke-width="14" fill="none" stroke-linecap="round" opacity="0.85"/>';
    const ravine = '<path d="M380 120 L 398 150 L 386 180 L 404 214 L 392 246 L 410 280" stroke="#3a2a1c" stroke-width="9" fill="none" stroke-linejoin="round"/>';
    const lab = `<g transform="translate(486 282)"><rect x="-44" y="-26" width="88" height="54" fill="#a86f52" stroke="#6b4b2e" stroke-width="3"/>
      <path d="M-6 -26 A 22 22 0 0 1 38 -26 Z" fill="#9aa6ad" stroke="#6c777d" stroke-width="2"/>
      <rect x="-34" y="-14" width="16" height="14" fill="#ffe9a6"/><rect x="-10" y="-14" width="16" height="14" fill="#ffe9a6"/><rect x="18" y="4" width="14" height="24" fill="#4d3b2e"/>
      <line x1="-30" y1="-26" x2="-30" y2="-50" stroke="#4c545a" stroke-width="3"/><circle cx="-30" cy="-52" r="4" fill="#ff6b6b"/></g>`;
    // the paths drawn are the hike's own (the other legs are walked on a curve, as the engine does)
    const drawn = {};
    MAP_PATHS.forEach(k => { if (routes && routes[k]) drawn[k] = routes[k]; });
    return kit.paper("The Society's Map of the Deep Woods")
      + kit.hill(300, 150, 90, 90) + kit.hill(400, 140, 70, 64) + kit.hill(220, 150, 60, 54)
      + stream + ravine + trees + lab + kit.paths(drawn) + kit.clubhouse(300, 520) + kit.compass(540, 590);
  }

  // =================================================================================================
  // The chapter
  // =================================================================================================
  const MEET_PEEK = '{How will you say hello?|How will you say hello, Agent?|What will you do to say hello?}';
  const CH = {
    id: 'c4', n: 4, title: 'The Abandoned Lab', icon: '🔬',
    home: 'treehouse',
    order: ['trail', 'stream', 'pass', 'lab'],
    suspects: SUSPECTS.slice(), sources: SOURCES.slice(), crimes: CRIMES.slice(),
    party: ['raccoon', 'robodad'],
    routes: {
      'treehouse>trail': 'M300 560 C 240 552 150 520 120 430',
      'trail>stream': 'M120 430 C 86 360 104 290 150 240',
      'trail>pass': 'M120 430 C 200 380 270 250 330 140',
      'stream>pass': 'M150 240 C 210 196 268 150 330 140',
      'pass>lab': 'M330 140 C 420 170 470 260 480 360',
      'stream>lab': 'M150 240 C 260 262 400 300 480 360',
      'trail>lab': 'M120 430 C 250 432 380 400 480 360',
      'lab>treehouse': 'M480 360 L 440 420 L 470 452 L 380 500 L 410 520 L 300 560',
      'treehouse>stream': 'M300 560 C 250 460 170 330 150 240',
      'treehouse>pass': 'M300 560 C 330 420 340 260 330 140',
    },
    stops: {
      treehouse: { name: 'The Clubhouse', icon: '🏡', place: 'treehouse', when: 'afternoon', x: 300, y: 560 },
      trail: { name: 'The Deep Woods', icon: '🌲', place: 'forest', when: 'afternoon', x: 120, y: 430, friend: 'orangpendek', token: 'wildbananas' },
      stream: { name: 'The Stream', icon: '🏞️', place: 'c4-stream', when: 'afternoon', x: 150, y: 240, friend: 'mawas', token: 'vinerope' },
      pass: { name: 'The Rocky Pass', icon: '⛰️', place: 'c4-pass', when: 'afternoon', x: 330, y: 140, friend: 'almas', token: 'woolscarf' },
      lab: { name: 'The Old Lab', icon: '🔬', place: 'c4-lab', when: 'sunset', x: 480, y: 360 },
    },
    mapArt,
    places: {
      'c4-stream': { back: streamBack, live: streamLive, water: 0.78 },
      'c4-pass': { back: passBack },
      'c4-ravine': { back: ravineBack },
      'c4-lab': { back: labBack, live: labLive },
      'c4-labin': { back: labinBack, live: labinLive, water: 0.86 },
    },
    figures: {
      'critter-claws': figure('claws', 'The critter with claws', 'the critter with claws'),
      'critter-glow': figure('glow', 'The glowing critter', 'the glowing critter'),
      'critter-webbed': figure('webbed', 'The webbed critter', 'the webbed critter'),
      'critter-neck': figure('neck', 'The long-necked critter', 'the long-necked critter'),
      'critter-ears': figure('ears', 'The big-eared critter', 'the big-eared critter'),
    },
    items: {
      wildbananas: { icon: '🍌', name: 'Wild bananas', use: 'Share with a hungry friend', say: '{A bunch of|Some} little wild bananas, {for a hungry friend|to share}{.|!}' },
      vinerope: { icon: '🌿', name: 'Vine rope', use: 'Swing across a gap', keep: true, say: '{A long, strong|A strong} vine rope, {for swinging across gaps|to swing across a gap}{.|!}' },
      woolscarf: { icon: '🧣', name: 'Wool scarf', use: 'Keep warm in the cold', keep: true, say: '{A warm|A soft, warm} wool scarf{.|, toasty!|, from the mountains.}' },
      waterbottle: { icon: '🥤', name: 'Water bottle', use: 'A drink for a thirsty friend', say: '{A bottle of|A full bottle of} fresh stream water{.|, cold and clear.|!}' },
      gatekey: { icon: '🔑', name: 'Old gate key', use: 'Opens an old gate', say: '{The old|An old} gate key, {rusty but strong|found in the stream}{.|!}' },
      quartzpoint: { icon: '💎', name: 'Quartz point', use: 'A sparkly treasure', say: '{A sparkling|A glittering} quartz point, from inside a geode{.|!}' },
      labcoat: { icon: '🥼', name: 'Lab coat', use: 'A pocket for everything', keep: true, say: "{The professor's own|A real} old lab coat, {with a pocket for everything|a little big, with lots of pockets}{.|!}" },
    },
    hats: {
      goggles: {
        name: 'Lab goggles',
        say: '{Lab goggles|A pair of lab goggles|Real lab goggles}, for an agent who has bred critters and teleported home{.|!}',
        draw(c, t) {
          c.fillStyle = '#5a4636'; c.fillRect(-19, -5, 38, 7);
          [[-8.5, -9], [8.5, -9]].forEach(([x, y]) => {
            c.beginPath(); c.arc(x, y, 7.5, 0, Math.PI * 2); c.fillStyle = '#c9a227'; c.fill();
            c.beginPath(); c.arc(x, y, 5.6, 0, Math.PI * 2); c.fillStyle = '#9fe3ff'; c.fill();
            c.beginPath(); c.arc(x - 1.8, y - 2, 1.6 + 0.4 * Math.sin((Number(t) || 0) * 3), 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.85)'; c.fill();
          });
          c.fillStyle = '#c9a227'; c.fillRect(-2, -10, 4, 3);
        },
      },
    },
    mapFirst: "{This is|Here is} the Society's map of the deep woods{, Agent|}. {Tap the deep woods to set off.|Start in the deep woods: tap them!|The deep woods first. Tap them!}",
    mapNext: {
      trail: '{The deep woods are waiting.|Off to the deep woods!|To the deep woods, Agent!} {Tap them.|Tap the trees.|Give them a tap.}{| Over.}',
      stream: '{The stream is next.|Now, the stream!|Next stop, the stream!} {Tap it.|Tap the water.|Give it a tap.}{| Over.}',
      pass: '{The rocky pass is next.|Now, the rocky pass!|Up to the rocky pass!} {Tap it.|Tap the rocks.|Give it a tap.}{| Over.}',
      lab: '{The old lab, at last!|Now, the old lab!|To my old lab!} {Tap it.|Tap the lab.|Give it a tap.}{| Over.}',
      treehouse: '{The teleporter has sent you home!|Zap! You are home again!|Back at the clubhouse in a flash!} {Tap the clubhouse.|Tap the treehouse.|Everybody is waiting. Tap the clubhouse.}{| Over.}',
    },
    prologue: {
      first: '{Agent {name}!|Ah, Agent {name}!|Agent {name}, there you are!} {Do you remember|You remember} that light in an old building, deep in the woods? {That was my old lab!|It was my old lab!|That is my old lab!}',
      again: '{Oh dear|Goodness me|Oh my}! Somebody has been in my old lab {again|once more|AGAIN}!',
      brief: [
        '{Long ago|Many years ago}, I had a little lab deep in the woods, where I bred {clever|curious} lab critters, to learn how babies get their looks from their parents.',
        [{ if: 'crime:codepage', say: '{Last night|In the night}, somebody crept in, and the page with the teleporter code has gone from my {old|} notebook!' },
          { if: 'crime:cages', say: "{Last night|In the night}, somebody crept in and opened all the critters' cages. They are scampering {everywhere|all over the lab}!" },
          { say: '{Last night|In the night}, the lights came on in my old lab, all by themselves. {Somebody has been in there!|Somebody has been inside!|Somebody has been visiting!}' }],
        'Four suspects were in the woods {last night|that night}: the Mawas, the Almas, a cheeky raccoon who loves shiny things, and RoboDad. {Of course.|Naturally.|As always.}',
      ],
      look: 'My old trail camera {snapped|took} a photograph at the lab door last night. {Out with your magnifying glass, and look closely.|Look closely, Agent.|Have a good, close look.}',
      off: '{Off you go|Away you go|Good luck}, Agent! The lab is {deep in the woods|far into the woods}, past the stream and the rocky pass. Keep your walkie-talkie on. Over!',
    },
    sites: {
      // ---- the deep woods: tracks, a choice of paths, the forest's guardian, and Orang Pendek ----
      trail: {
        visit: [{ if: 'guardian=befriend', say: '{The Mapinguari|The old guardian} nods at you from between the trees. {The forest is quiet.|All is well in the deep woods.|The woods are peaceful now.}{| Over.}' },
          { say: '{The deep woods are quiet now.|All is still in the deep woods.|Only the birds are singing now.} {Nothing new here.|Nothing more to find here.|On you go, Agent.}{| Over.}' }],
        stages: [
          {
            arrive: '{Here we are, the|So this is the|Welcome to the} deep woods{, Agent|}! The trees are taller than houses, and the path is {thick with old leaves|soft with old leaves}.',
            arriveLater: '{Back in the deep woods.|The deep woods again.|Here we are again, in the deep woods.} {Where were we?|On with the hike!|Let us carry on.}',
            steps: [
              { id: 'tracks', mini: 'field', subject: 'science', data: { task: 'tracks', ground: 'mud', theme: 'hike' },
                before: '{Look|Oh look|Look down}, tracks in the mud! A good field agent always {reads|studies} the tracks.',
                after: '{Well read, Agent!|Splendid tracking!|What a tracker you are!} {On we go.|Onward!|Now, which way?}' },
              { id: 'wrappers', choice: {
                ask: '{A trail of|A line of|Look, a trail of} shiny sweet wrappers leads off the path, into the bushes. {What shall we do?|Follow it, or stay on the path?|What now, Agent?}',
                options: [
                  { id: 'follow', icon: '🍬', label: 'Follow the wrappers', say: '{You follow the wrappers|Off you go after the wrappers}, one by one, {deep into the bushes|round a big old tree}{.|!}' },
                  { id: 'path', icon: '🥾', label: 'Stay on the path', say: '{You stay on the path, like a sensible agent.|Sensible! You stay on the path.|You keep to the path, nice and safe.}' },
                ] } },
              { id: 'stash', if: 'wrappers=follow', give: 'biscuit',
                narrate: 'At the end of the wrappers is a little stash: {shiny buttons, a spoon|bottle tops, a teaspoon}, and a biscuit. {Somebody here loves shiny things.|Somebody loves shiny things, it seems.|Hmm, who loves shiny things?}' },
              { id: 'arrows', if: 'wrappers=path', sets: 'arrows',
                say: '{Look at the trees!|Look closely at the trees.|See the tree trunks?} Little painted arrows! {I painted them myself, long ago, to mark the way to my lab.|I painted those long ago, to show the way to my lab.|Those are my own arrows, from long ago.}' },
              { id: 'guardian', encounter: {
                who: 'mapinguari',
                intro: '{Thump, thump.|Stomp, stomp.|Crunch, crunch.} Something huge and shaggy steps out of the trees. It is the Mapinguari, {the guardian of the forest|who guards the old forest}, and it {looks very cross|does not look pleased}.',
                says: '{Who walks in my forest?|Who comes stomping through my forest?|Who is that, in my forest?} This forest is {old and precious|very old}, and it must be looked after!',
                ways: [
                  { trait: 'calm', label: '{friend} speaks to it softly', say: '{friend} speaks to the Mapinguari, {softly and kindly|very gently}. {Its frown melts away.|Its shoulders drop, and it listens.|It sighs a long, calm sigh.}', then: 'befriend' },
                  { friend: 'bigfoot', label: 'Bigfoot knows the old forest manners', hint: 'If only a friend knew the old forest manners.', say: 'Bigfoot bows {low|very low}, the old way, the forest way. {The Mapinguari bows back.|The Mapinguari nods, slowly.|The Mapinguari grunts, pleased.}', then: 'befriend' },
                  { mini: 'field', subject: 'science', data: { task: 'chain', place: 'woods', theme: 'hike' }, label: 'Show how the forest feeds itself', then: 'outsmart' },
                  { kind: true, mini: 'calm', data: { tool: 'count', who: 'mapinguari', mood: 'grumpy', theme: 'hike' }, label: 'Promise to leave no trace',
                    say: '{You promise to leave no trace|You promise to take nothing and leave nothing}: no litter, no broken branches, {nothing at all|only footprints}.', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The Mapinguari smiles a big, slow smile.|The Mapinguari stops frowning, and smiles.|The Mapinguari looks very pleased.} {It lets you pass.|It steps aside to let you pass.|It waves you on, gently.}' },
                  outsmart: { say: '{You know how the forest works!|You understand the forest!|You know the forest well!} {The Mapinguari is impressed, and steps aside.|The Mapinguari nods, and lets you pass.|The Mapinguari grunts, impressed, and steps aside.}' },
                },
              } },
            ],
            meet: {
              peek: '{Somebody small|A little somebody} is peeking out from behind a tree, with big, shy eyes. ' + MEET_PEEK,
              favourite: 'snack',
              deeds: {
                wave: ['{You wave hello.|You give a friendly wave.|You wave, ever so gently.} Orang Pendek waves back with a tiny, hairy hand, {very shyly|ever so shyly}.', '{Hello.|Oh, hello.|Hello there.} {You are not scary at all.|You seem very kind.|I like your wave.}'],
                bow: ['{You bow politely.|You give a polite little bow.|You bow, very politely.} Orang Pendek bows so low that his long hair {touches his toes|brushes the ground}.', '{Such nice manners!|What lovely manners!|How polite!} {Nobody ever bows to me.|Nobody has ever bowed to me before.}'],
                sing: ['{You sing a song.|You sing a little song.|You start to sing.} Orang Pendek sways from side to side, humming {along|very quietly}.', '{That song sounds|Your song sounds} like the rain in my forest {at home|in Sumatra}{.|!}'],
                snack: ['{You share a biscuit.|You offer a biscuit.|You break a biscuit in two.} Orang Pendek nibbles it in tiny bites, and his eyes go wide with joy{.|!}', '{Mmm!|Yum!|Mmm, yum!} {It is even better than wild fruit.|Better than wild fruit. Well, almost.|What a treat!}'],
                dance: ['{You do a dance.|You dance a little jig.|You wiggle and dance.} Orang Pendek hops from foot to foot, then scampers up a tree {and back down|and down again}{.|!}', '{Hee hee!|Ha ha!|Hee!} Dancing is like climbing, {but on the ground|only on the ground}{.|!}'],
                joke: ['{You tell a joke.|You tell a silly joke.|You tell your best joke.} Orang Pendek giggles behind his hands{.|!}', 'Why do trees never get lost? {Because they stay rooted!|They always stay rooted!} {Hee hee.|Ha!|Hee!}'],
                other: ['Orang Pendek tilts his head, thinks about it, and then gives you a {shy little|small, shy} smile{.|!}', '{I like you, Agent.|You are kind, Agent.|I think we are friends now.}'],
              },
              again: '{You have met Orang Pendek before|Orang Pendek has seen you before}, in one of your photographs! {He remembers you.|He has not forgotten you.|He still remembers you.}',
              tell: '{Orang Pendek says|Orang Pendek whispers that} he saw something last night, {from up in his tree|from high in a tree|from the treetops}{.|!}',
              token: '{He gives you|Orang Pendek gives you|He hands you} a bunch of little wild bananas, for a hungry friend on the way{.|!}',
              bye: '{Orang Pendek knows every path in these woods.|Orang Pendek points out two paths.} {The stream and the rocky pass are open now.|Now the stream and the rocky pass are open.} {Back to the map!|To the map, Agent!|Back to the map, Agent!}',
            },
          },
          {
            id: 's2', needs: ['stream.s1', 'pass.s1'], optional: true,
            locked: '{The deep woods are quiet for now.|Nothing new in the deep woods yet.|The deep woods can wait.} {Visit the stream and the rocky pass first.|Come back after the stream and the pass.|First, the stream and the rocky pass.}{| Over.}',
            arrive: [{ if: 'guardian=befriend', say: '{The Mapinguari is waiting by the path.|By the path stands the Mapinguari.} It nods to you, {slowly|very slowly}{.|!}' },
              { say: '{Back in the deep woods.|Here we are again, in the deep woods.} {Something big has walked by here!|Look, something big came this way!|Huge footprints!}' }],
            steps: [
              { id: 'bigtracks', mini: 'field', subject: 'science', data: { task: 'tracks', animal: 'yowie', ground: 'soil', theme: 'hike' },
                before: '{Enormous footprints!|Look at these huge footprints!} {Whose could they be?|Who made them?|Who has feet that big?}',
                after: '{Good tracking!|Well spotted!|What a tracker!} {They lead behind that big tree.|They go round that big tree.}' },
              { id: 'yowie', encounter: {
                who: 'yowie',
                intro: '{Behind the big tree|Peeking round the big tree}, a tall, hairy, very shy giant is {hiding|trying to hide}. It is the Yowie{!|.}',
                says: '{Oh!|Oh dear!|Crikey!} You found my footprints. {Nobody ever finds my footprints.|I thought nobody could find them.}',
                ways: [
                  { trait: 'hide', label: '{friend} shows it is safe', say: '{friend} {waves from behind a bush|peeks out and waves}, to show it is safe. {The Yowie giggles.|The Yowie grins.}', then: 'befriend' },
                  { item: 'wildbananas', label: 'Share your {item}', say: '{You share your wild bananas.|The Yowie takes a banana.} {Munch, munch.|Yum!}', then: 'befriend' },
                  { mini: 'quiz', subject: 'numbers', data: { kind: 'math', n: 2 }, label: 'Count its footprints', then: 'outsmart' },
                  { kind: true, label: 'Wave gently, and wait', say: '{You wave gently, and wait.|You stand very still, and wave.} {Slowly, the Yowie comes out.|Out comes the Yowie, slowly.}', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The Yowie gives you a big, gentle grin.|The Yowie waves, and grins from ear to ear.} {It leaves you a gold star, and tiptoes away.|It hands you a gold star, then tiptoes away.}', give: 'star' },
                  outsmart: { say: '{You count every footprint!|Every footprint counted!} {The Yowie is so impressed that it laughs out loud.|The Yowie claps its big hands.}' },
                },
              } },
              { id: 'gift', if: 'guardian=befriend', give: 'clover',
                narrate: '{On a mossy stump|On an old stump}, the Mapinguari has left you a lucky clover, {for your good forest manners|to thank you for your forest manners}{.|!}' },
            ],
            bye: '{What a visit!|The deep woods have their secrets.|A fine detour, Agent.} {Back to the map.|To the map, Agent.|Back to the map, Agent!}',
          },
        ],
      },
      // ---- the stream: a wild animal, the lost key panned for, a little fish, who eats whom, and the Mawas ----
      stream: {
        visit: [{ if: 'bear=wait', say: '{The Nandi Bear is far away now,|The Nandi Bear has gone,} {having a nap|snoozing in the sun}. {The stream babbles on.|The water babbles by.}{| Over.}' },
          { say: '{The stream babbles on.|The water babbles by.|The stream sparkles.} {Nothing new here.|All is quiet.|All is well.}{| Over.}' }],
        stages: [{
          needs: ['trail.s1'],
          locked: '{The stream is past the deep woods.|First, the deep woods.|The deep woods come first.} {Start there, Agent.|Tap the deep woods first.}{| Over.}',
          arrive: '{The stream!|Here is the stream.|We have reached the stream.} Cold, clear water {bubbles|tumbles} over smooth stones{.|!}',
          arriveLater: '{Back at the stream.|The stream again.} {Where were we?|On we go.}',
          steps: [
            { id: 'bear', encounter: {
              who: 'nandibear',
              intro: "{Shh!|Hush!|Quiet!} A big, shaggy animal is drinking at the water's edge. It is the Nandi Bear, and it is {wild|a wild animal}{.|!}",
              ways: [
                { trait: 'hide', label: '{friend} shows a hidden way', say: '{friend} {shows you|leads you along} a hidden way, behind the bushes. {Not a twig snaps.|Quiet as mice.|Tiptoe, tiptoe.}', then: 'sneak' },
                { kind: true, label: 'Stay calm and wait', say: '{You keep very still, and breathe slowly.|You stay calm, breathe slowly, and wait.|Still as a statue, you breathe slowly and wait.}', then: 'wait' },
                { kind: true, label: 'Back away slowly', say: '{You back away slowly, never running.|Slowly, slowly, you back away.} {You give it lots of room.|Plenty of room for the bear.}', then: 'wait' },
              ],
              outcomes: {
                sneak: { say: '{You tiptoe all the way round.|Round you go, quiet as a whisper.} {The Nandi Bear never even looks up.|The Nandi Bear just keeps on drinking.} {With a wild animal, stay calm and give it lots of room.|Remember: a wild animal needs lots of room.}' },
                wait: { say: '{The Nandi Bear finishes its drink,|At last the Nandi Bear lifts its head,} gives a huge yawn, and lumbers off into the trees. {With a wild animal, stay calm, keep your distance, and never run.|Well done: with a wild animal, stay calm and never run.}' },
              },
            } },
            { id: 'pan', mini: 'field', subject: 'science', data: { task: 'pan', find: 'key', theme: 'hike' },
              before: "{Long ago|Years ago}, I dropped the key to my lab's gate in this very stream! {Gold is heavy, and so is an old iron key.|Heavy things sink to the bottom of the pan.} {Let us pan for it.|Pan for it, Agent!}",
              after: '{There it is!|You found it!|Got it!} {The old gate key!|My old gate key, after all these years!}' },
            { id: 'key', give: 'gatekey', say: '{Into the backpack it goes.|You put the old key in your backpack.|Safe in the backpack.} {Do not lose it!|Keep it safe.|Hold on to it.}' },
            { id: 'fish', choice: {
              ask: '{A tiny silver fish is flapping in your pan!|Oh! A tiny fish has landed in your pan!} {What will you do?|What now, Agent?|Quick, what will you do?}',
              options: [
                { id: 'back', icon: '🐟', label: 'Put it back in the stream', sets: 'kind', say: '{Plop!|Splash!|Plip!} {Back it goes. It swims off happily.|The little fish swims away, free.|Off it swims, waving its tail.}' },
                { id: 'jar', icon: '🏺', label: 'Keep it in a jar', say: '{You pop it in a jar of water.|Into a jar it goes.} {It looks rather sad.|It does not look very happy.}' },
              ] } },
            { id: 'free', if: 'fish=jar',
              narrate: '{The little fish swims round and round, looking for home.|The little fish presses its nose to the glass.} {You put it back after all.|In the end, you set it free.} {Plop!|Splash!|Plip!}' },
            { id: 'chain', mini: 'field', subject: 'science', data: { task: 'chain', place: 'river', theme: 'hike' },
              before: '{Tiny fish dart about,|Little fish flash by,} and a heron watches them {from the reeds|very closely}. {Who eats whom in the stream?|What eats what here?}',
              after: "{That is the stream's food chain!|A fine food chain, Agent!|Splendid!} {Everything in the stream is connected.|It all starts with the sun.}" },
            { id: 'bottle', choice: {
              ask: '{The water is so clear and cold.|What lovely, clear water!|Such cold, clear water!} {Fill your water bottle for the way?|Shall we fill a bottle for the way?}',
              options: [
                { id: 'fill', icon: '🥤', label: 'Fill a water bottle', give: 'waterbottle', say: '{Glug, glug, glug.|Glug, glug!|Gurgle, gurgle.} {A bottle full of fresh stream water.|Full to the very top!}' },
                { id: 'skip', icon: '👍', label: 'No, thank you', say: '{Off we go, then.|Right you are.|On we go.}' },
              ] } },
          ],
          meet: {
            peek: '{A big, shaggy, gentle creature|Somebody big and shaggy} is washing its hands in the stream, {very carefully|ever so carefully}. ' + MEET_PEEK,
            favourite: 'sing',
            deeds: {
              wave: ['{You wave hello.|You give a cheerful wave.|You wave both hands.} The Mawas waves back with a huge, dripping wet hand{.|!}', '{Oh, hello!|Hello, hello!|Why, hello!} {Sorry, I am all wet.|Excuse my wet hands.|Mind the drips!}'],
              bow: ['{You bow politely.|You give a polite bow.|You bow, very politely.} The Mawas bows back, so low that his nose {touches the water|dips in the stream}{.|!}', '{Such good manners!|How polite!|What fine manners!} {In my forest, we bow to the trees.|My forest would like you.}'],
              sing: ['{You sing a song.|You sing a cheerful song.|You sing your best song.} The Mawas closes his eyes and hums along, {deep and low|like a big friendly drum}{.|!}', '{Lovely!|Beautiful!|How lovely!} {My forest is full of songs, and now so is this stream.|You sing like the gibbons at home.}'],
              snack: ['{You share a biscuit.|You offer a biscuit.|You hold out a biscuit.} The Mawas sniffs it, takes it ever so gently, and {pops it in his mouth|crunches it happily}{.|!}', '{Crunchy!|Mmm, crunchy!|Yum!} {I usually eat fruit and leaves.|Not a fruit, but very nice.}'],
              dance: ['{You do a dance.|You dance about.|You do a stompy dance.} The Mawas stomps along, and the stream {splashes everywhere|goes splish splash}{.|!}', '{Ha ha!|Ho ho!|Hee hee!} {Splash dancing! My favourite!|Mind the splashes!}'],
              joke: ['{You tell a joke.|You tell a funny joke.|You tell your silliest joke.} The Mawas laughs so hard that he {sits down in the stream|falls in the water}{.|!}', "What is a river's favourite game? {Follow the leader!|Follow the leader, of course!} {Ho ho!|Ha!|Hee!}"],
              other: ['The Mawas scratches his head, thinks very hard, and then {gives you a thumbs up|smiles a big smile}{.|!}', '{I like that.|Very good.|Well, why not?}'],
            },
            again: '{You have met the Mawas before|The Mawas has seen you before}, in one of your photographs! {He remembers you.|He has not forgotten you.|He still remembers you.}',
            tell: '{The Mawas says|The Mawas rumbles that} he {heard|noticed} something last night, {down by the stream|by the water}{.|!}',
            token: '{He gives you|The Mawas gives you|He hands you} a long, strong vine rope. {It could swing you right across a gap!|Just the thing for swinging across a gap!}',
            bye: '{The Mawas waves goodbye|The Mawas waves} with his big wet hand. {Back to the map, Agent!|To the map!|Back to the map!}',
          },
        }],
      },
      // ---- the rocky pass: layers and fossils, a grumpy Tatzelwurm, a geode, the Almas; then the ravine ----
      pass: {
        visit: [{ if: 'wurm=befriend', say: '{The Tatzelwurm is sunning itself by its door.|The Tatzelwurm purrs from its sunny rock.} {It flicks its tail at you.|It gives you a lazy wave.|It winks at you.}{| Over.}' },
          { say: '{The rocky pass is quiet.|All is still in the pass.|Only the wind whistles in the pass.} {Nothing new here.|All is well.|On we go.}{| Over.}' }],
        stages: [
          {
            needs: ['trail.s1'],
            locked: '{The rocky pass is past the deep woods.|First, the deep woods.|The deep woods come first.} {Start there, Agent.|Tap the deep woods first.}{| Over.}',
            arrive: '{The rocky pass!|Here is the rocky pass.|Up we go, into the rocky pass.} Look at the cliffs: {stripes of rock|layers of rock}, one on top of another{.|!}',
            arriveLater: '{Back in the rocky pass.|The rocky pass again.} {On we go.|Where were we?}',
            steps: [
              { id: 'layers', mini: 'field', subject: 'science', data: { task: 'layers', theme: 'hike' },
                before: '{Each stripe is a layer of rock,|Every stripe is a layer of rock,} laid down over a very long time. {Let us find the oldest fossil!|Where is the oldest fossil?}',
                after: '{The oldest layers are at the bottom!|Old at the bottom, new on top!|The bottom layers are the oldest!} {Like a stack of pancakes.|Just like a pile of books.}' },
              { id: 'wurm', encounter: {
                who: 'tatzelwurm',
                intro: '{Hiss!|Hisss!|Sss!} A short, chubby lizard with a face like a cat pokes out of a pile of fallen rocks. It is the Tatzelwurm, and it is very {cross|grumpy}{.|!}',
                says: '{Hiss!|Sss!|Hisss!} Rocks fell on my front door! {Nobody gets through until it is open!|Nobody passes until my door is clear!}',
                ways: [
                  { trait: 'strong', label: '{friend} lifts the rocks away', say: '{friend} lifts the rocks away, {one by one|easy as anything}. {The front door is clear!|The burrow is open!}', then: 'befriend' },
                  { mini: 'field', subject: 'science', data: { task: 'scratch', theme: 'hike' }, label: 'Find a hard rock to dig with', then: 'outsmart' },
                  { kind: true, mini: 'calm', data: { tool: 'lemons', who: 'tatzelwurm', mood: 'grumpy', theme: 'hike' }, label: 'Help it calm down first',
                    say: '{Now that it is calm, you clear the rocks together.|Calm at last, it lets you help clear the rocks.|Calm now, it helps you clear the rocks away.}', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The Tatzelwurm purrs like a cat!|Purr, purr goes the Tatzelwurm.|The Tatzelwurm purrs happily.} {It lets you through.|It waves you through with its tail.}' },
                  outsmart: { say: '{With your hard rock, you dig the doorway clear.|Your hard rock digs the door clear.} {The Tatzelwurm is very impressed.|The Tatzelwurm blinks, impressed.}' },
                },
              } },
              { id: 'geode', mini: 'field', subject: 'science', data: { task: 'geode', theme: 'hike' },
                before: '{Look, a round, knobbly rock!|What a knobbly, round rock!} {It might be a geode.|Could it be a geode?} {Crack it open!|Give it a tap!}',
                after: '{Sparkling quartz points inside!|Ooh, it sparkles inside!|Look at it sparkle!}' },
              { id: 'quartz', choice: {
                ask: '{The quartz sparkles in your hand.|What a sparkly piece of quartz!} {Keep it, or give it away?|What shall we do with it?|What will you do?}',
                options: [
                  { id: 'keep', icon: '🎒', label: 'Keep it', give: 'quartzpoint', say: '{Into the backpack it goes.|You tuck it in your backpack.} {What a treasure!|How it sparkles!}' },
                  { id: 'give', icon: '🎁', label: 'Give it to the Tatzelwurm', sets: 'kind', say: '{The Tatzelwurm sets it by its door, like a little lamp.|The Tatzelwurm puts it by its front door.} {It purrs.|Purr, purr.|It looks delighted.}' },
                ] } },
            ],
            meet: {
              peek: '{Two shy, hairy mountain folk|Two shy, shaggy mountain people} are watching you from behind the rocks. ' + MEET_PEEK,
              favourite: 'bow',
              deeds: {
                wave: ['{You wave hello.|You give a friendly wave.|You wave, very slowly.} The Almas peek out, and wave back, {very shyly|ever so shyly}{.|!}', '{Hello, little one.|Oh! Hello, little one.|Hello, small traveller.} {You found us.|Not many people find us.}'],
                bow: ['{You bow politely.|You bow, low and polite.|You give a deep bow.} The Almas bow back, the old mountain way, with their {hands on their hearts|hands together}{.|!}', '{Such respect!|What good manners!|How kind!} {You are welcome in our mountains.|Our mountains welcome you.}'],
                sing: ['{You sing a song.|You sing a mountain song.|You sing out loud.} The Almas listen, and the {echo|mountain echo} sings it back to you{.|!}', '{The mountains like your song.|Even the mountains are singing.|Hear the echo? The mountains liked it.}'],
                snack: ['{You share a biscuit.|You offer a biscuit.|You break your biscuit to share.} The Almas share it out in tiny crumbs, {so everybody gets some|one for each of them}{.|!}', '{Thank you.|Mmm. Thank you.|Thank you, little one.} {Sharing makes it taste better.|Up here, we share everything.}'],
                dance: ['{You do a dance.|You dance a happy dance.|You hop and twirl.} The Almas clap along, {slowly at first|faster and faster}{.|!}', '{Ha!|Ho!|Hee!} {You dance like a mountain goat!|What leaping!}'],
                joke: ['{You tell a joke.|You tell a silly joke.|You tell your funniest joke.} The Almas look at each other, then burst out laughing{.|!}', 'Why did the mountain go to bed early? {It was peak tired!|Because it was peak tired!} {Ha!|Ho ho!|Hee!}'],
                other: ['{The Almas tilt their heads|The Almas blink|The Almas think for a moment}, look at each other, and nod{.|!}', '{That will do nicely.|Very well.|We like it.}'],
              },
              again: '{You have met the Almas before|The Almas have seen you before}, in one of your photographs! {They remember you.|They have not forgotten you.|They still remember you.}',
              tell: '{The Almas say|The Almas whisper that} they saw something last night, {from high up on the rocks|from the top of the pass}{.|!}',
              token: '{They give you|The Almas give you|They hand you} a warm wool scarf, {the cosiest in all the mountains|soft and toasty}{.|!}',
              bye: '{The Almas point the way to the ravine.|The Almas point to a path.} {My old lab is on the other side.|The old lab is beyond it.} {Tap the pass again, Agent.|Tap the pass again for the ravine.}',
            },
          },
          {
            id: 's2', needs: ['pass.s1'],
            locked: '{The ravine is past the rocky pass.|First, the rocky pass.|The rocky pass comes first.} {Climb the pass first.|Up the pass first, Agent.}{| Over.}',
            arriveScene: { place: 'c4-ravine', when: 'afternoon', friend: '' },
            arrive: [{ if: 'arrows', say: '{The ravine!|Here is the ravine.} {The old bridge has fallen down,|The old bridge is broken,} but my painted arrows point upstream, to a rope bridge{.|!}' },
              { say: '{The ravine!|Here is the ravine.|Look, the ravine!} A deep, wide gap in the rocks, and the old bridge has {fallen down|crashed into it}{.|!}' }],
            steps: [
              { id: 'cross', scene: { place: 'c4-ravine', when: 'afternoon' }, choice: {
                ask: '{How will you get across the ravine?|How shall we cross?|How do we get to the other side?}',
                options: [
                  { id: 'build', icon: '🌉', label: 'Build a bridge', say: '{Right!|Good idea!|Splendid!} Let us build a {strong|sturdy} bridge.' },
                  { id: 'swing', icon: '🌿', label: 'Swing on the vine rope', needs: 'item:vinerope', hint: 'If only you had a strong vine rope.', say: 'You tie the vine rope to a {strong|sturdy} branch, and swing right across. {Wheee!|Whoosh!|Hooray!}' },
                  { id: 'rope', icon: '➡️', label: 'Follow the painted arrows', needs: 'arrows', hint: 'Maybe there are signs to follow, back in the deep woods.', say: 'The arrows lead to an old rope bridge. It {wobbles|sways}, but it holds{.|!}' },
                  { id: 'ask', icon: '🙇', label: 'Ask the Thunderbird', needs: { any: ['kind', 'guardian=befriend', 'wurm=befriend'] }, hint: 'Perhaps a kind deed somewhere would help.',
                    say: '{You look up at the sky.|You look up, and wait.|You gaze up into the sky.} {High above, something enormous is circling.|Something enormous is circling, high above.}' },
                ] } },
              { id: 'bridge', if: 'cross=build', mini: 'bridge', subject: 'science', data: { walker: 'mawas' }, scene: { place: 'c4-ravine', when: 'afternoon' },
                before: 'Build a bridge that holds the Mawas. {He is very big, and very heavy!|He is big and heavy, so make it strong!|Make it strong: he is heavy!}',
                after: '{Across the ravine!|We are across!|Over we go!} {What a bridge!|Splendid engineering!|A fine bridge, Agent!}' },
              { id: 'bird', if: 'cross=ask', scene: { place: 'c4-ravine', when: 'afternoon' }, encounter: {
                who: 'thunderbird',
                intro: '{A great bird|An enormous bird} circles down, so big that its wings {shade the whole ravine|cover the sky}. It is the Thunderbird.',
                ways: [
                  { kind: true, label: 'Bow, and ask politely', say: '{You bow your head|You bow low}, and ask, {ever so politely|very politely}, for help across{.|!}', then: 'carry' },
                ],
                outcomes: {
                  carry: { say: '{The Thunderbird lowers its great wing.|The Thunderbird looks at you with wise golden eyes.} {It carries everybody gently across the ravine.|Gently, it carries you all across.} {What a ride!|How wonderful!|Thank you, Thunderbird!}' },
                },
              } },
            ],
            bye: '{Across the ravine at last!|We made it across!|The other side, at last!} {My old lab is just through the trees.|The old lab is just beyond the trees.} {Back to the map, Agent.|To the map, Agent!|Back to the map!}',
          },
        ],
      },
      // ---- the old lab: the gate, claws for the lock; the dark hall; the flooded basement and the top shelf; the teleporter ----
      lab: {
        visit: '{The old lab is quiet now.|All is quiet at the old lab.|The lab hums softly.} {The critters wave from the window.|The critters are snoozing.|Everything is tidy now.}{| Over.}',
        stages: [
          {
            needs: ['pass.s2', 'stream.s1'],
            locked: '{The lab is on the far side of the ravine.|You cannot reach the lab yet.|The ravine is in the way.} {Cross the ravine first, and visit the stream.|First the stream, and a way over the ravine.|Find a way over the ravine, and visit the stream.}{| Over.}',
            arrive: '{My old lab!|There it is, my old lab!|Here it is: my old lab!} Creepers {everywhere|all over the walls}, and a light is on inside. {Somebody has been here.|Somebody has been inside.|Somebody was here.}',
            arriveLater: '{Back at my old lab.|The old lab again.} {Where were we?|On we go.}',
            steps: [
              { id: 'gate', choice: {
                ask: '{The gate is locked with a rusty padlock.|A rusty padlock locks the gate.} {How will you get in?|How do we get in?|What now, Agent?}',
                options: [
                  { id: 'key', icon: '🔑', label: 'Use the old gate key', needs: 'item:gatekey', take: 'gatekey', hint: 'The key was lost in the stream long ago.', say: '{The old key turns with a creak.|Creak, goes the old key.} {Click! The gate swings open.|Click! The gate is open.|Clunk! Open it swings.}' },
                  { id: 'lift', icon: '💪', label: 'Ask the Mawas to lift it', needs: 'friend:mawas', hint: 'A very strong friend could lift it.', say: 'The Mawas lifts the old gate {gently|carefully} off its hinges, and sets it down. {Easy!|What strength!|Off it comes!}' },
                  { id: 'fence', icon: '🕳️', label: 'Squeeze through the fence', say: '{There is a gap in the old fence.|A plank is missing in the fence.} {You wriggle through.|You squeeze through.|Through you wriggle.} {Ooof!|Phew!|Made it!}' },
                ] } },
              { id: 'claws', mini: 'genes', subject: 'science', data: { task: 'breed', want: { claws: 'claws' }, theme: 'lab', why: 'to pick the old lock on the lab door' },
                before: '{Look through the window!|Peek in the window!} Lab critters, {scampering about|scurrying everywhere}. {I bred them here, long ago.|They are the critters I bred, long ago.|My critters, from long ago!}',
                after: "{Click, click, clunk!|Tick, tick, clunk!|Clickety click!} The critter's little claws pick the lock, and the door creaks open{.|!}" },
              { id: 'door', scene: { place: 'c4-lab', when: 'sunset', friend: 'critter-claws', look: 'portrait', peek: 1 },
                narrate: '{The critter with claws|The little critter with claws} {bows|waves} at you from the doorway. {Come in, it seems to say.|In you come, it seems to say.|It wants you to come in.}' },
            ],
            bye: '{The door is open!|We are in!|Open at last!} {Tap the lab again to go inside.|Tap the lab on the map to go in.|Back to the map, then tap the lab to go in.}',
          },
          {
            id: 's2',
            arriveScene: { place: 'c4-labin', when: 'dark', friend: '' },
            arrive: '{Inside, the hall is pitch dark.|It is pitch dark inside.|The hall is as dark as midnight.} {Something is howling down there!|Listen, something is howling!|Is that a howl?}',
            steps: [
              { id: 'glow', mini: 'genes', subject: 'science', scene: { place: 'c4-labin', when: 'dark' }, data: { task: 'auto', want: { glow: true }, theme: 'lab', why: 'to light up the dark hall' },
                before: '{We need a light.|We need some light in here.|It is too dark to see.} {A critter glows only with the glow gene from both its parents.|Some critters glow, if both parents hand down the glow gene.}',
                after: '{The baby critter glows a soft green!|A glowing critter!|Look, it glows!} {The whole hall lights up.|Now we can see the hall.|The hall is lit.}' },
              { id: 'howler', scene: { place: 'c4-labin', when: 'glow' }, encounter: {
                who: 'ozarkhowler',
                intro: "{In the green light|By the critter's glow}, you see a big, dark, shaggy shape with little horns. {It is howling.|Hear it howl!} It is the Ozark Howler, and it is {scared|frightened}{.|!}",
                says: '{Aroooo!|Ooo-ooo!|Aroo!} The dark hums and beeps so. {I cannot find my way out!|I am lost in here!|Where is the way out?}',
                ways: [
                  { trait: 'calm', label: '{friend} speaks softly to it', say: '{friend} speaks softly{ and kindly|}, and the Ozark Howler {stops howling|goes quiet}{.|!}', then: 'befriend' },
                  { item: 'glowbattery', label: 'Shine your {item}', say: '{You hold up your glow battery.|Your glow battery shines out.} {Its gentle green light fills the hall.|The whole hall glows green.}', then: 'befriend' },
                  { item: 'wildbananas', label: 'Share your {item}', say: '{You share your wild bananas.|You offer the Ozark Howler a banana.} {It munches happily.|Munch, munch, munch.}', then: 'befriend' },
                  { item: 'waterbottle', label: 'Share your {item}', say: '{You share your fresh stream water.|The Ozark Howler laps up your stream water.} {Slurp, slurp!|Ahh, lovely!|Gulp, gulp!}', then: 'befriend' },
                  { mini: 'quiz', subject: 'letters', data: { kind: 'read', place: 'forest', n: 2 }, label: 'Read the signs to the way out', then: 'outsmart' },
                  { kind: true, mini: 'calm', data: { tool: 'balloon', who: 'ozarkhowler', mood: 'scared', theme: 'lab' }, label: 'Breathe slowly together', then: 'befriend' },
                ],
                outcomes: {
                  befriend: { say: '{The Ozark Howler gives a happy little woof.|The Ozark Howler wags its shaggy tail.|The Ozark Howler is calm now.} {It is not scared any more.|It snuggles up to you.|It follows you, as gentle as a puppy.}' },
                  outsmart: { say: '{You read the signs, and show it the way out.|Following the signs, you lead it to the door.} {The Ozark Howler howls a happy thank you.|The Ozark Howler waves from the doorway.}' },
                },
              } },
            ],
            bye: '{The hall is lit, and the howling has stopped.|The hall is calm and bright now.} {Next, the basement. Tap the lab again.|Tap the lab again for the basement.}',
          },
          {
            id: 's3',
            arriveScene: { place: 'c4-labin', when: 'flooded', friend: '' },
            arrive: '{Down the stairs, the basement is flooded!|The basement is full of water!} {Something glints under the water.|Look, something glints down there.|What is that, glinting under the water?}',
            steps: [
              { id: 'feet', mini: 'genes', subject: 'science', scene: { place: 'c4-labin', when: 'flooded' }, data: { task: 'chance', want: { feet: 'webbed' }, theme: 'lab', why: 'to swim down for the power cell' },
                before: "{That is my teleporter's power cell!|It is the power cell for my teleporter!} {A critter with webbed feet could swim down for it.|Webbed feet would help a critter swim for it.}",
                after: "{Splish, splash!|Paddle, paddle!|Splosh!} {The webbed critter swims down, and brings up the power cell.|Up comes the power cell, in the webbed critter's paws.}" },
              { id: 'cell', scene: { place: 'c4-labin', when: 'flooded', friend: 'critter-webbed', look: 'portrait', peek: 1 },
                narrate: '{The webbed critter|The little swimmer} shakes itself dry. {Splash!|Shake, shake!|Brrr!} {The power cell is safe.|We have the power cell.|Now we have the power cell.}' },
              { id: 'neck', mini: 'genes', subject: 'science', scene: { place: 'c4-labin', when: 'lit' }, data: { task: 'breed', want: { neck: 'long' }, theme: 'lab', why: 'to reach the notebook on the top shelf' },
                before: '{My old lab notebook is on the very top shelf!|Up there, on the top shelf: my old notebook!} {A critter with a long neck could reach it.|A long neck would reach it.}',
                after: '{Stretch!|Reach!|Up, up, up!} {The long-necked critter fetches the notebook.|Down comes the notebook.}' },
              { id: 'book', scene: { place: 'c4-labin', when: 'lit', friend: 'critter-neck', look: 'portrait', peek: 1 },
                say: [{ if: 'crime:codepage', say: '{Oh no!|Goodness!} The page with the teleporter code has been torn out! {Luckily, the teleporter also hums its code, too high for people to hear.|But the teleporter hums its code too, far too high for people to hear.}' },
                  { say: '{My notes say|The notebook says} the teleporter code is a hum, far too high for people to hear. {Only big ears could catch it!|Only big ears would hear it!}' }] },
            ],
            bye: '{The power cell and the notebook!|Power cell, notebook: we have them both.} {Now, the teleporter. Tap the lab again.|Tap the lab once more, for the teleporter.}',
          },
          {
            id: 's4',
            arriveScene: { place: 'c4-labin', when: 'tele', friend: '' },
            arrive: '{The teleporter!|My teleporter!|There it is: my teleporter!} A round pad with {glowing rings|rings that glow}, humming softly. {In goes the power cell.|Click, in goes the power cell.}',
            steps: [
              { id: 'ears', mini: 'genes', subject: 'science', scene: { place: 'c4-labin', when: 'tele' }, data: { task: 'carrier', want: { ears: 'big' }, theme: 'lab', why: 'to hear the hum that is the teleporter code' },
                before: '{Listen!|Hush, listen.} {Can you hear the code?|Do you hear anything?} {No? It is too high for people to hear.|Nothing? It is far too high for us.} {A critter with big ears could hear it!|Big ears would hear it!}',
                after: "{Look at those ears!|What big ears!|Such enormous ears!} {The critter's ears twitch.|Twitch, twitch go the ears.} {It can hear the code!|It hears the hum!}" },
              { id: 'pin', mini: 'pinpad', subject: 'numbers', scene: { place: 'c4-labin', when: 'tele' }, data: { theme: 'lab' },
                before: '{The critter hears the hum, and beeps the code back for us.|The big-eared critter beeps the code for us to hear.} {Listen, and tap the numbers!|Listen carefully, then tap the numbers!}',
                after: '{Beep boop!|Ding!|Bleep!} {The code is right!|That is the code!|Right code!} {The teleporter is ready.|The rings are spinning!}' },
              { id: 'critter', scene: { place: 'c4-labin', when: 'tele', friend: 'critter-ears', look: 'portrait', peek: 1 }, choice: {
                ask: '{The lab critters crowd round, squeaking.|All the lab critters come to say goodbye.} {What shall we do with them?|Will one come with us?}',
                options: [
                  { id: 'home', icon: '🏡', label: 'Take one home', say: '{A little critter hops into your pocket,|One little critter jumps into your backpack pocket,} {very pleased with itself|squeaking happily}{.|!}' },
                  { id: 'stay', icon: '🔬', label: 'Leave them safe here', say: '{You fill their bowls, and tuck them in.|You give them fresh water and a cosy bed.} {The critters wave goodbye.|They squeak goodbye.}' },
                ] } },
              { id: 'lights', scene: { place: 'c4-labin', when: 'tele' }, choice: {
                ask: '{Before you go, what about the lights?|One more thing: the lab lights.} {Switch them off?|Shall we switch them off?}',
                options: [
                  { id: 'off', icon: '💡', label: 'Switch them off', say: '{Click.|Click, click.} {Saving energy, like a good scientist.|A good scientist never wastes energy.}' },
                  { id: 'night', icon: '🌙', label: 'Leave a night light on', say: '{You leave one little night light on,|One night light stays on,} so the critters are not scared of the dark{.|!}' },
                ] } },
            ],
            bye: '{Everybody onto the pad!|All aboard the teleporter!} Three, two, one{.|!} {ZAP!|FIZZ!|WHOOSH!} {You are home at the clubhouse!|Back at the clubhouse in a flash!}',
          },
        ],
      },
    },
    riddles: { legs: ['stream', 'pass'], who: '{A wise old owl|An old grey owl|A sleepy old owl} is sitting on a low branch. {She has a riddle for you!|She would like to ask you a riddle!|Riddle time!}', gift: 'clover' },
    robodad: {
      leg: 'lab',
      lines: [
        '{Beep boop!|Boop beep!|Bzzt, beep!} It is I, RoboDad, the {greatest|bravest|finest} explorer of the deep woods!',
        'I have {new night eyes|brand new night-vision eyes|super night eyes}. I can see in the dark, mostly. {Beep.|Boop.|Beep boop.}',
      ],
      prof: '{RoboDad, were you|RoboDad, my dear, were you|Tell me, RoboDad, were you} anywhere near my old lab last night?',
      slip: '{Me? I was charging.|Me? Charging, of course.|Who, me? I was charging.} Mostly. But my sensors did notice something. {Only because I am generous.|Because I am generous.|I am very generous.}',
      bye: '{Farewell!|Goodbye!|Toodle-oo!} I must go and be {magnificent|marvellous|splendid} in the woods. {Beep!|Boop!|Beep boop!}',
    },
    happen: {
      lose: [
        { id: 'squirrel', icon: '🐿️', say: '{A cheeky squirrel|A bouncy squirrel|A busy squirrel} scampers down a tree and peeks into your backpack.{| Oh my!| Goodness!}', took: '{Zip!|Whoosh!|Scamper!} It dashes back up the tree with your {thing}!{| Oh, bother.| Dear me.}' },
      ],
      block: [
        { id: 'log', icon: '🌲', say: '{A huge|An enormous|A great big} fallen log is lying right across the path.{| Hmm.| What now?}',
          ways: [{ item: 'vinerope', say: 'You loop your vine rope over a branch, and climb right over the log.{| Hooray!| Phew!}' },
            { friend: 'mawas', say: 'The Mawas rolls the log aside as if it were a twig.{| Hooray!| Phew!}' },
            { friend: 'bigfoot', say: 'Bigfoot lifts one end of the log, and you all walk underneath.{| Hooray!| Phew!}' }],
          other: { count: 'mushrooms', show: '🍄', say: 'Count the mushrooms on the log, and clamber over carefully!{| Ready?| Off we go.}' } },
        { id: 'bog', icon: '💧', say: '{Squelch!|Splodge!|Squish!} A muddy bog is right in the middle of the path.{| Hmm.| What now?}',
          ways: [{ item: 'umbrella', say: 'You hop from tussock to tussock, with your umbrella for balance.{| Hooray!| Phew!}' },
            { friend: 'almas', say: 'The Almas know a secret way round the bog, over the rocks.{| Hooray!| Phew!}' },
            { friend: 'mothman', say: 'Mothman flaps down, and carries you over the bog.{| Hooray!| Phew!}' }],
          other: { riddle: true, say: 'A frog sitting on a stone knows a dry way round. She will show you, if you answer her riddle.{| Ready?| Off we go.}' } },
      ],
      find: [
        { id: 'f-woodstar', item: 'star', icon: '⭐', say: 'Something glints in the moss. It is a gold star!{| Lucky you!| How splendid!}' },
        { id: 'f-woodclover', item: 'clover', icon: '🍀', say: 'A lucky clover, growing by the path!{| Lucky you!| How splendid!}' },
        { id: 'f-woodacorn', item: 'acorn', icon: '🌰', say: 'A shiny acorn drops right into your hand. A squirrel would love it!{| Lucky you!| How splendid!}' },
      ],
    },
    finale: {
      arrive: [{ if: 'critter=home', say: '{Zap!|Fizz!|Whoosh!} Home at the clubhouse, Agent {name}! {Your little lab critter peeks out of your pocket.|A little lab critter peeks out of your backpack pocket.|And your little critter has come too!}' },
        { say: '{Zap!|Fizz!|Whoosh!} Home at the clubhouse, Agent {name}! {Three new friends, and a notebook full of clues.|What a hike, and what a lab!|Three new friends, and lots of clues.}' }],
      whistle: '{Now|Right, now} blow the whistle, and call everybody to the clubhouse{!|, Agent!}',
      whistleDone: '{Here they all come|Here comes everybody|Look who is here}: Orang Pendek, the Mawas, the Almas, the raccoon, {and of course RoboDad|and RoboDad, of course}{.|!}',
      think: '{Now, Agent.|Right, Agent.|Now then, Agent.} Look at your clues. {Who did it?|Who was it?|Who was in my lab?}',
      solved: [{ if: 'lights=off', say: '{Agent {name}, my old lab is safe again, thanks to you.|Splendid work, Agent {name}!} {And you even switched off the lights, like a true scientist.|You saved energy too, like a true scientist.}' },
        { say: '{Agent {name}, my old lab is safe again, thanks to you.|Splendid work, Agent {name}! My old lab is safe again.|Agent {name}, you have saved my old lab.}' }],
      reward: 'For solving the case, the Society gives you {a pair of real|your very own} lab goggles{!|, Agent!}',
      party: [{ if: 'critter=home', say: '{Everybody has a slice of cake,|Cake for everybody,} and your little lab critter gets the very last crumb{.|!}' },
        { say: '{Everybody has a slice of cake|Cake for everybody} at the clubhouse, and {the critters are safe and sound|the lab critters are safe in the lab}{.|!}' }],
      tease: '{But what is that faraway glow in the sky tonight?|But look up: what is that glow in the night sky?|But what is that strange glow in the sky tonight?} {A new mystery is waiting.|A new mystery, for another day.|Another mystery is coming.} {Chapter five, one day!|Chapter five is coming one day!|Chapter five, some day soon!}',
    },
    end: { hat: 'goggles', item: 'labcoat' },
  };

  addCrimes();
  Book.addChapter(CH);
  if (typeof module !== 'undefined' && module.exports) module.exports = { CH, CRITTERS, TAGS, TRAITS, CASES, critterSvg };
})();
