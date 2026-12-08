// A stand-in for cryptidfriends.js's drawing kit, for the tests and the gallery of cryptidfriends2.js only.
// The page itself never loads this: there, cryptidfriends.js hands its own kit to each drawing. These are its
// helpers with the same signatures and the same work, and a draw() and portrait() that call a drawing the way
// cryptidfriends.js does: art.draw(c, t, S, K, kit) in a box 100 high, feet at 0, 0 (a bare function works too).
'use strict';
(function () {
  const TAU = Math.PI * 2;
  const SIL = 'rgba(24,19,15,0.94)';
  let SCALE = 1;

  function oval(c, fill, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, Math.abs(rx)), Math.max(0.1, Math.abs(ry)), rot || 0, 0, TAU); c.fillStyle = fill; c.fill(); }
  function line(c, stroke, w, pts) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.strokeStyle = stroke; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
  }
  function poly(c, fill, pts) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); c.fillStyle = fill; c.fill(); }
  function fuzz(c, fill, x, y, rx, ry, n, d, rot) {
    const r = rot || 0, cos = Math.cos(r), sin = Math.sin(r);
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = i / n * TAU, m = i % 2 ? 1 - d : 1 + d * 0.3;
      const px = Math.cos(a) * rx * m, py = Math.sin(a) * ry * m;
      const X = x + px * cos - py * sin, Y = y + px * sin + py * cos;
      if (i) c.lineTo(X, Y); else c.moveTo(X, Y);
    }
    c.closePath(); c.fillStyle = fill; c.fill();
  }
  function smile(c, stroke, x, y, w, deep, lw) { c.beginPath(); c.moveTo(x - w / 2, y); c.quadraticCurveTo(x, y + deep, x + w / 2, y); c.strokeStyle = stroke; c.lineWidth = lw || 1; c.lineCap = 'round'; c.stroke(); }
  function glow(c, color, x, y, rx, ry) {
    c.save(); c.shadowColor = color; c.shadowBlur = Math.max(2, Math.max(rx, ry || rx) * SCALE * 2.2); oval(c, color, x, y, rx, ry || rx); c.restore();
  }
  function eye(c, x, y, r, look) {
    const lx = (look || 0) * r * 0.3;
    oval(c, '#ffffff', x, y, r, r);
    oval(c, '#1d1510', x + lx, y + r * 0.08, r * 0.55, r * 0.6);
    oval(c, '#ffffff', x + lx - r * 0.2, y - r * 0.22, r * 0.2, r * 0.2);
  }
  function star(c, color, x, y, r) {
    c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, rr = i % 2 ? r * 0.38 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); c.fillStyle = color; c.fill();
  }
  const kit = { oval, line, poly, fuzz, smile, glow, eye, star, SIL, TAU };

  /** Draw one: the middle of its feet (or waterline) at x, y, h tall, alive at t; look 'silhouette' or 'portrait'. */
  function draw(c, art, x, y, h, t, look) {
    if (!art || !c || !(h > 0)) return null;
    const fn = typeof art === 'function' ? art : art.draw, w = typeof art === 'function' ? 100 : art.w;
    const S = look !== 'portrait', k = h / 100;
    const K = S ? () => SIL : col => col;
    c.save();
    try {
      c.translate(x, y); c.scale(k, k);
      SCALE = k;
      if (S) { c.shadowColor = 'rgba(24,19,15,0.55)'; c.shadowBlur = Math.max(1, h * 0.025); }
      fn(c, Number(t) || 0, S, K, kit);
    } finally { c.restore(); }
    return { x: x - w * k / 2, y: y - h, w: w * k, h };
  }
  /** A card: its own background, and the creature in colour in the middle of it. */
  function portrait(canvas, art, t) {
    if (!art || !canvas || !canvas.getContext) return;
    const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height, w = typeof art === 'function' ? 100 : art.w;
    const bg = (art && art.bg) || ['#dddddd', '#888888'];
    c.save();
    try {
      c.clearRect(0, 0, W, H);
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      oval(c, 'rgba(0,0,0,0.18)', W / 2, H * 0.93, W * 0.3, H * 0.03);
      const h = Math.min(H * 0.84, (W * 0.9) / (w / 100));
      draw(c, art, W / 2, H * 0.93, h, t, 'portrait');
    } finally { c.restore(); }
  }

  const Friends2Kit = { kit, draw, portrait };
  if (typeof window !== 'undefined') window.Friends2Kit = Friends2Kit;
  if (typeof module !== 'undefined' && module.exports) module.exports = Friends2Kit;
})();
