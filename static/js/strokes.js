/* OmniDex strokes.js — how each letter and number is written: which stroke first, and which way.
 *
 * A letter here is not a picture from a font. It is the strokes a hand makes, in the order and
 * the direction a child is taught to make them (the plain print forms used in most American
 * schools: start at the top, pull down, circles go back and round). A school may teach a few
 * letters a little differently; the strokes are data, below, and easy to change.
 *
 * Three things are built on that:
 *   - drawing: the letter as a wide track, with a numbered dot where each stroke starts and
 *     arrows along the stroke that is next;
 *   - showing: a ball that writes the letter, stroke by stroke;
 *   - following: a finger is followed ALONG the stroke that is next. It counts only from where
 *     the finger has got to, so the stroke has to be made from its start, the right way round,
 *     and the strokes have to be made in order.
 *
 * The page a letter is written on is 100 wide and 100 tall: the top line is at 12, the middle
 * line at 47, the base line at 82, and tails go down to 99. On the screen the page sits inside
 * its sheet with a little room around it (PAGE), so that the tail of a g is not cut off.
 *
 * A stroke is written as pieces:  M x,y  start here ·  L x,y  straight to ·
 *   A cx,cy,rx,ry,from,to  round the centre cx,cy from one angle to another, in degrees, where
 *   0 is to the right, 90 is DOWN, 180 to the left, 270 up (so a growing angle goes clockwise).
 */
const Strokes = (function () {
  'use strict';

  const GLYPHS = {
    '0': ['A50,47,20,35,270,-90'],
    '1': ['M50,12 L50,82'],
    '2': ['M32,27 A50,30,18,18,190,400 L30,82 L70,82'],
    '3': ['M34,23 A50,29,17,17,200,460 A50,64,19,18,260,520'],
    '4': ['M34,12 L34,56 L72,56', 'M62,12 L62,82'],
    '5': ['M36,12 L35,44 A48,61,21,21,232,510', 'M36,12 L68,12'],
    '6': ['A68,62,38,50,262,180 A50,62,20,20,180,-180'],
    '7': ['M30,12 L70,12 L44,82'],
    '8': ['M62,18 A50,29,16,17,320,90 A50,64,19,18,270,630 A50,29,16,17,90,-40'],
    '9': ['M70,32 A50,32,20,20,0,-360 L70,82'],

    A: ['M50,12 L26,82', 'M50,12 L74,82', 'M35,58 L65,58'],
    B: ['M30,12 L30,82', 'M30,12 L48,12 A48,29.5,17,17.5,270,450 L30,47 L50,47 A50,64.5,19,17.5,270,450 L30,82'],
    C: ['A52,47,24,35,315,45'],
    D: ['M30,12 L30,82', 'M30,12 L44,12 A44,47,28,35,270,450 L30,82'],
    E: ['M30,12 L30,82', 'M30,12 L68,12', 'M30,47 L62,47', 'M30,82 L68,82'],
    F: ['M30,12 L30,82', 'M30,12 L68,12', 'M30,47 L62,47'],
    G: ['A52,47,24,35,315,0 L54,47'],
    H: ['M30,12 L30,82', 'M70,12 L70,82', 'M30,47 L70,47'],
    I: ['M50,12 L50,82', 'M36,12 L64,12', 'M36,82 L64,82'],
    J: ['M60,12 L60,62 A44,62,16,20,0,150', 'M46,12 L74,12'],
    K: ['M30,12 L30,82', 'M68,12 L31,48 L70,82'],
    L: ['M30,12 L30,82 L68,82'],
    M: ['M26,12 L26,82', 'M26,12 L50,60 L74,12 L74,82'],
    N: ['M28,12 L28,82', 'M28,12 L72,82 L72,12'],
    O: ['A50,47,27,35,270,-90'],
    P: ['M30,12 L30,82', 'M30,12 L48,12 A48,30,18,18,270,450 L30,48'],
    Q: ['A50,47,27,35,270,-90', 'M56,62 L76,86'],
    R: ['M30,12 L30,82', 'M30,12 L48,12 A48,30,18,18,270,450 L30,48 L70,82'],
    S: ['M64,18 A50,29.5,18,17.5,320,135 A50,64.5,19,17.5,315,505'],
    T: ['M50,12 L50,82', 'M28,12 L72,12'],
    U: ['M28,12 L28,58 A50,58,22,24,180,0 L72,12'],
    V: ['M28,12 L50,82 L72,12'],
    W: ['M22,12 L36,82 L50,34 L64,82 L78,12'],
    X: ['M28,12 L72,82', 'M72,12 L28,82'],
    Y: ['M28,12 L50,48', 'M72,12 L50,48 L50,82'],
    Z: ['M28,12 L72,12 L28,82 L72,82'],

    a: ['M65.2,55.8 A50,64.5,17.5,17.5,330,0 L67.5,47 L67.5,82'],
    b: ['M32.5,12 L32.5,82 L32.5,64.5 A50,64.5,17.5,17.5,180,540'],
    c: ['A50,64.5,17.5,17.5,315,45'],
    d: ['M65.2,55.8 A50,64.5,17.5,17.5,330,0 L67.5,12 L67.5,82'],
    e: ['M33,64.5 L67.5,64.5 A50,64.5,17.5,17.5,0,-320'],
    f: ['A52,24,10,12,340,180 L42,82', 'M30,47 L56,47'],
    g: ['M65.2,55.8 A50,64.5,17.5,17.5,330,0 L67.5,47 L67.5,86 A52,86,15.5,13,0,150'],
    h: ['M32.5,12 L32.5,82 L32.5,63 A48.5,63,16,16,180,360 L64.5,82'],
    i: ['M50,47 L50,82', 'M50,33 L50,34'],
    j: ['M54,47 L54,86 A40,86,14,13,0,150', 'M54,33 L54,34'],
    k: ['M34,12 L34,82', 'M62,47 L35,65 L64,82'],
    l: ['M50,12 L50,82'],
    m: ['M26,47 L26,82 L26,60 A38,60,12,13,180,360 L50,82 L50,60 A62,60,12,13,180,360 L74,82'],
    n: ['M33,47 L33,82 L33,63 A49.5,63,16.5,16,180,360 L66,82'],
    o: ['A50,64.5,17.5,17.5,270,-90'],
    p: ['M32.5,47 L32.5,99 L32.5,64.5 A50,64.5,17.5,17.5,180,540'],
    q: ['M65.2,55.8 A50,64.5,17.5,17.5,330,0 L67.5,47 L67.5,99'],
    r: ['M36,47 L36,82 L36,62 A50,62,14,15,180,315'],
    s: ['M59.6,50.1 A50,55.75,12.5,8.75,320,135 A50,73.25,13.5,8.75,315,505'],
    t: ['M50,22 L50,82', 'M36,47 L64,47'],
    u: ['M33,47 L33,66 A49.5,66,16.5,16,180,0 L66,47 L66,82'],
    v: ['M34,47 L50,82 L66,47'],
    w: ['M26,47 L38,82 L50,56 L62,82 L74,47'],
    x: ['M35,47 L65,82', 'M65,47 L35,82'],
    y: ['M35,47 L50,80', 'M65,47 L40,99'],
    z: ['M35,47 L65,47 L35,82 L65,82'],
  };

  const STEP = 1.5;            // how far apart the points are that a stroke is followed along
  const TRACK = 13;            // how wide a stroke is drawn
  const LOOK = 16;             // how far ahead of the finger's place a touch may land and still count
  const START = 9;             // a stroke is begun within this much of its start
  const END = 3.5;             // and is finished within this much of its end, or a little more for a wide line
  const PAGE = { size: 108, dx: 4, dy: 1 };       // the sheet is 108 across; the page starts 4 in and 1 down
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /** Where a place on the page is on the screen, for a sheet drawn in this box. */
  const onScreen = (p, box) => [box.left + (p[0] + PAGE.dx) / PAGE.size * box.width, box.top + (p[1] + PAGE.dy) / PAGE.size * box.height];

  // ---- from the written pieces to points along the stroke ----------------------
  function pointsOf(written) {
    const raw = [];
    written.trim().split(/\s+/).forEach(piece => {
      const n = piece.slice(1).split(',').map(Number);
      if (piece[0] === 'M' || piece[0] === 'L') raw.push([n[0], n[1]]);
      else if (piece[0] === 'A') {
        const steps = Math.max(2, Math.ceil(Math.abs(n[5] - n[4]) / 5));
        for (let i = 0; i <= steps; i++) {
          const a = (n[4] + (n[5] - n[4]) * i / steps) * Math.PI / 180;
          raw.push([n[0] + n[2] * Math.cos(a), n[1] + n[3] * Math.sin(a)]);
        }
      }
    });
    // evenly spaced points, the last one kept
    const pts = [raw[0]];
    let left = STEP;
    for (let i = 1; i < raw.length; i++) {
      let a = raw[i - 1];
      const b = raw[i];
      let d = far(a, b);
      while (d >= left) {
        const t = left / d;
        a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        pts.push(a);
        d -= left;
        left = STEP;
      }
      left -= d;
    }
    const last = raw[raw.length - 1];
    if (far(pts[pts.length - 1], last) > 0.2) pts.push(last);
    return pts;
  }

  const made = {};
  /** A letter's strokes, ready to draw and to follow: { glyph, strokes: [{ pts, cum, len, dot }], total }. */
  function shape(glyph) {
    if (made[glyph]) return made[glyph];
    if (!GLYPHS[glyph]) return null;
    const strokes = GLYPHS[glyph].map(written => {
      const pts = pointsOf(written);
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + far(pts[i - 1], pts[i]));
      const len = cum[cum.length - 1];
      return { pts, cum, len, dot: len < 3 };              // a dot (on an i) is touched, not followed
    });
    made[glyph] = { glyph, strokes, total: strokes.reduce((sum, s) => sum + s.len, 0) };
    return made[glyph];
  }

  // ---- following a finger ------------------------------------------------------------
  /** Follows a finger over a letter's strokes, in order. `tol` is how far from the line counts. */
  function tracer(sh, tol) {
    let at = 0, reach = -1;
    const n = sh.strokes.length;
    const short = Math.max(END, tol * 0.6);              // a finger that stops just short of the end has still written the stroke
    function next() { at += 1; reach = -1; return { on: true, moved: true, strokeDone: true, done: at >= n }; }
    return {
      get at() { return at; }, get reach() { return reach; }, get done() { return at >= n; },
      reset() { at = 0; reach = -1; },
      /** Begin the stroke that is being written again (the finger left the line for too long). */
      back() { reach = -1; },
      /** A place the finger is at. Says whether it was on the stroke, moved it on, finished it. */
      touch(x, y) {
        if (at >= n) return { done: true };
        const s = sh.strokes[at];
        if (s.dot) return far([x, y], s.pts[0]) <= tol * 1.25 ? next() : { off: true };
        const from = Math.max(0, reach - 1);
        const span = reach < 0 ? START : LOOK;
        let best = -1, bestD = Infinity;
        for (let i = from; i < s.pts.length && s.cum[i] - s.cum[from] <= span; i++) {
          const d = far([x, y], s.pts[i]);
          if (d < bestD) { bestD = d; best = i; }           // the first of two equally near: a stroke that goes back over itself is not skipped
        }
        if (bestD > tol) return { off: true, started: reach >= 0 };
        const moved = best > reach;
        if (moved) reach = best;
        if (s.len - s.cum[reach] <= short) return next();
        return { on: true, moved };
      },
    };
  }

  // ---- drawing -----------------------------------------------------------------------
  const INK = { track: 'rgba(255,255,255,0.10)', next: 'rgba(255,203,5,0.22)', done: '#30A7D7', all: '#4ade80', show: '#FFCB05' };

  function line(c, k, pts, upto) {
    c.beginPath();
    c.moveTo(pts[0][0] * k, pts[0][1] * k);
    for (let i = 1; i <= upto; i++) c.lineTo(pts[i][0] * k, pts[i][1] * k);
    if (upto < 1) c.lineTo(pts[0][0] * k + 0.01, pts[0][1] * k);      // a dot
  }

  /** Draw a letter on a square canvas. `v`: { at, reach, arrows, numbers, lines, all, show: { at, reach }, ink, pulse }. */
  function draw(c, S, sh, v) {
    const k = S / PAGE.size;
    c.clearRect(0, 0, S, S);
    c.save();
    c.translate(PAGE.dx * k, PAGE.dy * k);
    try { drawPage(c, k, sh, v); } finally { c.restore(); }
  }
  function drawPage(c, k, sh, v) {
    c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash([]);
    if (v.lines !== false) {                                 // the ruled lines of a writing book
      [[12, 0.13, false], [47, 0.13, true], [82, 0.26, false]].forEach(([y, alpha, dashed]) => {
        c.beginPath(); c.setLineDash(dashed ? [2.2 * k, 2.6 * k] : []);
        c.moveTo(6 * k, y * k); c.lineTo(94 * k, y * k);
        c.strokeStyle = `rgba(255,255,255,${alpha})`; c.lineWidth = 0.7 * k; c.stroke();
      });
      c.setLineDash([]);
    }
    const n = sh.strokes.length;
    const at = v.all ? n : (v.at || 0);
    sh.strokes.forEach((s, i) => {                           // the whole letter, faint; the stroke that is next, lit
      line(c, k, s.pts, s.pts.length - 1);
      c.strokeStyle = (i === at && !v.show) ? INK.next : INK.track; c.lineWidth = TRACK * k; c.stroke();
    });
    sh.strokes.forEach((s, i) => {                           // what has been written
      const upto = i < at ? s.pts.length - 1 : (i === at ? v.reach : -1);
      if (upto < 0 || (upto < 1 && !s.dot && i === at)) return;
      line(c, k, s.pts, upto);
      c.strokeStyle = v.all ? INK.all : INK.done; c.lineWidth = TRACK * k; c.stroke();
    });
    if (v.ink) {                                             // the finger's own line, thin, on top
      c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 1.8 * k;
      v.ink.forEach(part => { if (part.length > 1) { line(c, k, part, part.length - 1); c.stroke(); } });
    }
    if (v.show) {                                            // the ball that shows how it is written
      sh.strokes.forEach((s, i) => {
        const upto = i < v.show.at ? s.pts.length - 1 : (i === v.show.at ? v.show.reach : -1);
        if (upto < 0) return;
        line(c, k, s.pts, upto);
        c.strokeStyle = INK.show; c.globalAlpha = 0.75; c.lineWidth = TRACK * k; c.stroke(); c.globalAlpha = 1;
      });
      const s = sh.strokes[Math.min(v.show.at, n - 1)];
      const head = s.pts[Math.max(0, Math.min(v.show.reach, s.pts.length - 1))];
      c.beginPath(); c.arc(head[0] * k, head[1] * k, 5.4 * k, 0, 7);
      c.fillStyle = '#fff'; c.shadowColor = INK.show; c.shadowBlur = 5 * k; c.fill(); c.shadowBlur = 0;
    }
    if (v.all || at >= n) return;
    const s = sh.strokes[at];
    if (!v.show && !s.dot) {                                 // the stroke that is next: a dashed middle, and arrows
      line(c, k, s.pts, s.pts.length - 1);
      c.setLineDash([1.6 * k, 3.4 * k]); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 0.9 * k; c.stroke(); c.setLineDash([]);
      if (v.arrows) {
        c.strokeStyle = '#fff'; c.lineWidth = 1.7 * k;
        for (let d = 10; d < s.len - 4; d += 17) {
          let i = 1;
          while (i < s.pts.length - 1 && s.cum[i] < d) i++;
          const a = s.pts[Math.max(0, i - 1)], b = s.pts[Math.min(s.pts.length - 1, i + 1)];
          const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), p = s.pts[i];
          c.beginPath();
          c.moveTo((p[0] - 3.4 * Math.cos(ang - 0.6)) * k, (p[1] - 3.4 * Math.sin(ang - 0.6)) * k);
          c.lineTo(p[0] * k, p[1] * k);
          c.lineTo((p[0] - 3.4 * Math.cos(ang + 0.6)) * k, (p[1] - 3.4 * Math.sin(ang + 0.6)) * k);
          c.stroke();
        }
      }
    }
    if (v.show) return;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = n - 1; i >= at; i--) {                      // where each stroke starts, numbered; the next one on top
      if (i > at && !v.numbers) continue;
      const p = sh.strokes[i].pts[0], now = i === at;
      if (now) {
        const beat = v.pulse || 0;
        c.beginPath(); c.arc(p[0] * k, p[1] * k, (7 + 3.2 * beat) * k, 0, 7);
        c.strokeStyle = `rgba(74,222,128,${0.75 * (1 - beat)})`; c.lineWidth = 1.2 * k; c.stroke();
      }
      c.beginPath(); c.arc(p[0] * k, p[1] * k, (now ? 6 : 4.4) * k, 0, 7);
      c.fillStyle = now ? '#4ade80' : '#46505e'; c.fill();
      if (n > 1 || v.numbers) {
        c.fillStyle = now ? '#0b1a10' : 'rgba(255,255,255,0.85)';
        c.font = `bold ${(now ? 7.6 : 5.6) * k}px system-ui, "Segoe UI", Roboto, Arial, sans-serif`;
        c.fillText(String(i + 1), p[0] * k, (p[1] + 0.4) * k);
      }
    }
  }

  // ---- a pad: a canvas that shows a letter, shows how it is written, and follows a finger ----
  /** opts: { tol, arrows, numbers, stray, onStroke(i), onDone(), onLost(started), onTouch() }
   *  `stray`: how far a finger may wander off the line before the stroke it was writing begins
   *  again (in the page's units, 100 across). A wobble is let pass; scribbling over the whole
   *  letter is not a way to write it. */
  function pad(canvas, opts) {
    const c = canvas.getContext('2d'), S = canvas.width;
    let sh = null, tr = null, ink = [], part = null, last = null, finger = null;
    let show = null, showTimer = 0, waitId = 0, frameId = 0, alive = true, shut = false, wasted = 0, astray = 0, hint = 0, finished = false;
    const stray = opts.stray || 26;

    function paint() {
      waitId = 0; frameId = 0;
      if (!alive || !sh) return;
      const helping = Date.now() < hint;
      draw(c, S, sh, {
        at: tr.at, reach: tr.reach, all: finished, ink, show,
        arrows: opts.arrows || helping, numbers: opts.numbers || helping,
        pulse: (Date.now() % 1100) / 1100,
      });
      // the dot where the next stroke starts beats: drawn again a few times a second, more often while it is being written
      if (!finished) waitId = setTimeout(() => { waitId = 0; frameId = requestAnimationFrame(paint); }, show || finger !== null ? 0 : 60);
    }
    function halt() { if (waitId) clearTimeout(waitId); if (frameId) cancelAnimationFrame(frameId); waitId = 0; frameId = 0; }
    function repaint() { halt(); paint(); }

    function place(event) {
      const box = canvas.getBoundingClientRect();
      return [(event.clientX - box.left) / box.width * PAGE.size - PAGE.dx, (event.clientY - box.top) / box.height * PAGE.size - PAGE.dy];
    }
    function follow(p) {
      const from = last || p;
      const steps = Math.max(1, Math.ceil(far(from, p) / 1.2));
      for (let i = 1; i <= steps && !tr.done; i++) {
        const got = tr.touch(from[0] + (p[0] - from[0]) * i / steps, from[1] + (p[1] - from[1]) * i / steps);
        if (got.strokeDone) { wasted = 0; astray = 0; if (opts.onStroke) opts.onStroke(tr.at - 1); }
        else if (got.moved) { wasted = 0; astray = 0; }
        else if (got.off) {
          const went = far(from, p) / steps;
          wasted += went;
          if (got.started) {
            astray += went;
            if (astray > stray) {                         // off the line for too long: that stroke begins again
              astray = 0; wasted = 0;
              tr.back();
              ink = part ? [part] : [];
              hint = Date.now() + 4500;
              if (opts.onLost) opts.onLost(true);
              continue;
            }
          }
          if (wasted > 34) { wasted = 0; hint = Date.now() + 4500; if (opts.onLost) opts.onLost(!!got.started); }
        }
      }
      last = p;
      if (tr.done && !finished) { finished = true; repaint(); if (opts.onDone) opts.onDone(); }
    }
    function down(event) {
      if (shut || finished || !sh) return;
      event.preventDefault();
      if (show) stopShow();
      if (opts.onTouch) opts.onTouch();
      finger = event.pointerId;
      try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not held */ }
      last = null;
      wasted = 0; astray = 0;
      part = [place(event)];
      ink.push(part);
      if (ink.length > 40) ink.shift();
      follow(part[0]);
    }
    function move(event) {
      if (finger !== event.pointerId || shut || finished) return;
      event.preventDefault();
      const p = place(event);
      part.push(p);
      follow(p);
    }
    function up(event) { if (finger === event.pointerId) { finger = null; last = null; } }
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    function stopShow() { clearInterval(showTimer); showTimer = 0; show = null; }
    /** Show how it is written: a ball writes each stroke in turn. A touch stops it. */
    function watch(then) {
      if (!sh || finished) return;
      stopShow();
      const took = Math.max(1100, Math.min(3200, sh.total * 13)) + sh.strokes.length * 160;
      const began = Date.now();
      show = { at: 0, reach: 0 };
      showTimer = setInterval(() => {
        const t = Math.min(1, (Date.now() - began) / took);
        let d = sh.total * (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)), i = 0;      // gently away, gently home
        while (i < sh.strokes.length - 1 && d > sh.strokes[i].len) { d -= sh.strokes[i].len; i++; }
        const s = sh.strokes[i];
        let r = 0;
        while (r < s.pts.length - 1 && s.cum[r] < d) r++;
        show = { at: i, reach: r };
        if (t >= 1) { stopShow(); repaint(); if (then) then(); }
      }, 30);
      repaint();
    }

    return {
      /** Put a letter on the pad. */
      set(glyph) {
        sh = shape(glyph); tr = tracer(sh, opts.tol || 11);
        canvas.dataset.glyph = glyph;
        ink = []; part = null; last = null; finger = null; wasted = 0; astray = 0; hint = 0; finished = false; shut = false;
        stopShow();
        repaint();
      },
      watch,
      /** Begin the letter again. */
      again() { if (sh && !finished) { tr.reset(); ink = []; wasted = 0; astray = 0; repaint(); } },
      /** Show the arrows and numbers for a while, whatever the level. */
      help() { hint = Date.now() + 4500; },
      /** No more touches (the other player won, the time is up); open() lets them in again. */
      shut() { shut = true; finger = null; },
      open() { shut = false; },
      get done() { return finished; },
      get at() { return tr ? tr.at : 0; },
      destroy() {
        alive = false; stopShow(); halt();
        canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
        canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
      },
    };
  }

  return { GLYPHS, PAGE, shape, tracer, draw, pad, onScreen, has: glyph => !!GLYPHS[glyph], _pointsOf: pointsOf };
})();
window.Strokes = Strokes;
