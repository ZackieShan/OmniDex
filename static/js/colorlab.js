/* OmniDex colorlab.js — Color Lab on the games' screen: paint pots, a mixing bowl, droppers, and a light box;
 * and the same bench as a Cryptid Quest challenge (QuestMinis.color).
 *
 * What is mixed, asked and said comes from colormix.js (plain data, tested under Node); this file draws it
 * and takes the taps. A game is eight rounds dealt for the player's level; the first page also opens the
 * free mixing corner (paint and light, no score), where colors made can be kept on this screen. The Quest's
 * challenge plays one to three of the same rounds, for what a chapter asks (see questColor below).
 *
 * Small players (level 5 and under) never lose a round: a wrong tap is named and they try again; only a
 * first try earns the star. Bigger players have one go at a question, and a few at anything hands-on.
 */
/* global QuizDex, _esc */
(function () {
  'use strict';
  const M = () => window.ColorMix;
  const KEEP = 'quiz_colorlab', KEPT_MOST = 12;
  const esc = s => (typeof _esc === 'function' ? _esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]));
  const wait = t => new Promise(done => setTimeout(done, t));
  const f1 = v => Math.round(v * 10) / 10;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  /** For the browser check: how fast things move (1 is as made), and what is on the screen. */
  const Lab = { speed: 1, now: null };
  const ms = t => Math.max(1, Math.round(t * Lab.speed));

  // =========================================================================================================
  // Drawings (original vector art)
  // =========================================================================================================
  /** A tub of paint, seen from the side. */
  function potArt(hex) {
    return `<svg viewBox="0 0 100 104" aria-hidden="true">
      <ellipse cx="50" cy="97" rx="35" ry="5.5" fill="rgba(0,0,0,0.13)"/>
      <path d="M16 30 L22 87 Q50 99 78 87 L84 30 Z" fill="#fcfcfb" stroke="#8b8577" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M18.4 52 L81.6 52 L79.5 71 L20.5 71 Z" fill="${hex}"/>
      <path d="M18.4 52 L81.6 52 L79.5 71 L20.5 71 Z" fill="none" stroke="rgba(0,0,0,0.12)" stroke-width="1"/>
      <path d="M25 36 L29.5 82" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity="0.7"/>
      <ellipse cx="50" cy="30" rx="34" ry="10" fill="#f1efe9" stroke="#8b8577" stroke-width="2.5"/>
      <ellipse cx="50" cy="31" rx="28.5" ry="7.2" fill="${hex}" stroke="rgba(0,0,0,0.18)" stroke-width="1"/>
      <path d="M66 36 C66 42 67.5 47 70 47 C72.5 47 73.5 43 73 37 Z" fill="${hex}" stroke="rgba(0,0,0,0.16)" stroke-width="1"/>
      <ellipse cx="42" cy="29" rx="8" ry="2" fill="#fff" opacity="0.45"/>
    </svg>`;
  }
  /** A bottle of printer ink with a dropper top, and its letter. */
  function inkArt(hex, letter) {
    return `<svg viewBox="0 0 100 104" aria-hidden="true">
      <ellipse cx="50" cy="97" rx="30" ry="5" fill="rgba(0,0,0,0.13)"/>
      <rect x="41" y="4" width="18" height="17" rx="7" fill="#2b2f36"/>
      <rect x="35" y="19" width="30" height="13" rx="3" fill="#5a616c"/>
      <path d="M31 34 Q31 30 37 30 L63 30 Q69 30 69 34 L73 87 Q73 94 66 94 L34 94 Q27 94 27 87 Z" fill="#f4f6f8" stroke="#8b8577" stroke-width="2.5"/>
      <path d="M29.5 50 L70.5 50 L72.4 86.5 Q72.4 92.6 66 92.6 L34 92.6 Q27.6 92.6 27.6 86.5 Z" fill="${hex}"/>
      <path d="M33 38 L35 84" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.7"/>
      <text x="50" y="80" font-size="24" font-weight="800" font-family="sans-serif" text-anchor="middle" fill="rgba(0,0,0,0.55)">${esc(letter)}</text>
    </svg>`;
  }
  /** A splash of paint: the same shape for the same seed. */
  function splatArt(hex, seed) {
    const n = 11, pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + seed * 0.37;
      const r = 40 * (1 + 0.16 * Math.sin(seed * 1.7 + i * 2.3) + 0.08 * Math.cos(seed * 0.9 + i * 3.7));
      pts.push([60 + r * Math.cos(a), 60 + r * Math.sin(a)]);
    }
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const at = p => p.map(f1).join(' ');
    let d = `M${at(mid(pts[n - 1], pts[0]))}`;
    for (let i = 0; i < n; i++) d += ` Q${at(pts[i])} ${at(mid(pts[i], pts[(i + 1) % n]))}`;
    const drops = [0, 1, 2].map(k => {
      const a = seed * 1.3 + k * 2.2, r = 50 + (k % 2) * 4;
      return `<circle cx="${f1(60 + r * Math.cos(a))}" cy="${f1(60 + r * Math.sin(a))}" r="${4 + (k % 3)}" fill="${hex}" stroke="rgba(0,0,0,0.22)" stroke-width="1.5"/>`;
    }).join('');
    return `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="${d}Z" fill="${hex}" stroke="rgba(0,0,0,0.22)" stroke-width="2"/>${drops}</svg>`;
  }
  const BOWL_ART = `<svg viewBox="0 0 260 150" aria-hidden="true">
    <ellipse cx="130" cy="141" rx="92" ry="7" fill="rgba(0,0,0,0.13)"/>
    <path d="M14 46 Q22 136 130 136 Q238 136 246 46 Z" fill="#ffffff" stroke="#9a9384" stroke-width="3"/>
    <path d="M44 110 Q130 127 216 110" stroke="#ebe7de" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M30 70 Q40 108 70 120" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity="0.9"/>
    <ellipse cx="130" cy="46" rx="116" ry="30" fill="#e9e5dc" stroke="#9a9384" stroke-width="3"/>
  </svg>`;
  const bowlHtml = () => `<div class="qg-cl-bowl">${BOWL_ART}<div class="qg-cl-paint"><i class="now"></i><i class="swirl"></i></div></div>`;

  /** The color wheel: six or twelve, with a gap (?), a color marked, or a set lit (the rest faded). */
  function wheelArt(n, o) {
    o = o || {};
    const C = 110, R1 = 104, R0 = o.mini ? 0 : 40;
    const pt = (a, r) => `${f1(C + r * Math.cos(a))} ${f1(C + r * Math.sin(a))}`;
    let segs = '', over = '';
    M().ring(n).forEach((w, i) => {
      const a0 = ((-90 - 180 / n + (i * 360) / n) * Math.PI) / 180, a1 = a0 + (2 * Math.PI) / n, am = (a0 + a1) / 2;
      const d = R0 ? `M${pt(a0, R1)} A${R1} ${R1} 0 0 1 ${pt(a1, R1)} L${pt(a1, R0)} A${R0} ${R0} 0 0 0 ${pt(a0, R0)}Z`
        : `M${C} ${C} L${pt(a0, R1)} A${R1} ${R1} 0 0 1 ${pt(a1, R1)}Z`;
      const mid = (R1 + R0) / 2;
      if (o.gap === w.id) {
        segs += `<path d="${d}" fill="#fffdf8" stroke="#8a7f6b" stroke-width="3" stroke-dasharray="7 6"/>`;
        over += `<text x="${f1(C + mid * Math.cos(am))}" y="${f1(C + mid * Math.sin(am) + 9)}" font-size="${n === 6 ? 30 : 24}" font-weight="800" font-family="sans-serif" text-anchor="middle" fill="#6b6253">?</text>`;
      } else {
        const lit = !o.set || o.set.includes(w.at);
        segs += `<path d="${d}" fill="${w.hex}" stroke="#f6f1e6" stroke-width="${o.mini ? 2 : 3}" opacity="${lit ? 1 : 0.15}"/>`;
        if (o.set && lit) over += `<circle cx="${f1(C + R1 * 0.64 * Math.cos(am))}" cy="${f1(C + R1 * 0.64 * Math.sin(am))}" r="11" fill="#fff" stroke="#14171c" stroke-width="4"/>`;
      }
      if (o.mark === w.id) {
        over += `<path d="${d}" fill="none" stroke="#14171c" stroke-width="7" stroke-linejoin="round"/>`;
        over += `<path d="M${pt(am - 0.09, R1 + 16)} L${pt(am, R1 + 3)} L${pt(am + 0.09, R1 + 16)}Z" fill="#14171c"/>`;
      }
    });
    return `<svg viewBox="-12 -12 244 244" class="qg-cl-wheel" aria-hidden="true">${segs}${over}</svg>`;
  }

  const LIGHT_AT = { red: [118, 102], green: [182, 102], blue: [150, 157] };
  const lightFill = (k, v) => { const c = Math.round(255 * Math.max(0, Math.min(1, v || 0))); return k === 'red' ? `rgb(${c},0,0)` : (k === 'green' ? `rgb(0,${c},0)` : `rgb(0,0,${c})`); };
  /** Three lights on a dark wall, mixing where they overlap (`hide`: a ? where two meet). */
  function vennArt(on, o) {
    o = o || {};
    const circles = ['red', 'green', 'blue'].map(k => `<circle data-light="${k}" cx="${LIGHT_AT[k][0]}" cy="${LIGHT_AT[k][1]}" r="66" fill="${lightFill(k, on[k])}" style="mix-blend-mode:screen"/>`).join('');
    let hide = '';
    if (o.hide) {
      const lit = ['red', 'green', 'blue'].filter(k => on[k]);
      const x = f1(lit.reduce((s, k) => s + LIGHT_AT[k][0], 0) / lit.length), y = f1(lit.reduce((s, k) => s + LIGHT_AT[k][1], 0) / lit.length);
      hide = `<g class="qg-cl-hide"><circle cx="${x}" cy="${y}" r="27" fill="#3a3f48" stroke="#fff" stroke-width="3"/><text x="${x}" y="${f1(+y + 10)}" font-size="28" font-weight="800" font-family="sans-serif" text-anchor="middle" fill="#fff">?</text></g>`;
    }
    return `<svg viewBox="0 0 300 250" class="qg-cl-venn" aria-hidden="true"><rect width="300" height="250" rx="22" fill="#04060a"/><g style="isolation:isolate">${circles}</g>${hide}</svg>`;
  }
  /** The rainbow's six bands (outside in); those not yet found are gray and dashed (`ask`: a ? on the outside one). */
  function rainbowArt(filled, ask, ghost) {
    const order = M().SIX.map(id => M().wheelOf(id).hex);
    const bands = order.map((hex, i) => {
      const r = 132 - i * 16, on = i < filled;
      return `<path class="qg-cl-band" data-band="${i}" d="M${150 - r} 150 A${r} ${r} 0 0 1 ${150 + r} 150" fill="none" stroke="${on || ghost ? hex : '#e6dece'}" ${!on && ghost ? 'opacity="0.26"' : ''} stroke-width="13" stroke-linecap="butt"/>`;
    }).join('');
    const q = ask ? '<text x="150" y="16" font-size="22" font-weight="800" font-family="sans-serif" text-anchor="middle" fill="#6b6253">?</text>' : '';
    return `<svg viewBox="0 0 300 156" class="qg-cl-rainbow" aria-hidden="true">${bands}${q}</svg>`;
  }
  /** The white card for the afterimage: a colored shape, the dot to stare at, and the ring that counts down. */
  function stareArt(shape, hex) {
    const star = (() => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 46 : 112; d += `${i ? 'L' : 'M'}${f1(150 + r * Math.cos(a))} ${f1(158 + r * Math.sin(a))} `; } return d + 'Z'; })();
    const SHAPES = {
      heart: 'M150 246 C66 186 34 134 66 92 C92 60 134 68 150 102 C166 68 208 60 234 92 C266 134 234 186 150 246 Z',
      star,
      leaf: 'M150 46 C232 92 238 196 150 254 C62 196 68 92 150 46 Z',
      fish: 'M72 150 C110 84 208 84 238 150 C208 216 110 216 72 150 Z M76 150 L34 108 L34 192 Z',
    };
    return `<svg viewBox="0 0 300 300" class="qg-cl-card300" aria-hidden="true">
      <rect x="4" y="4" width="292" height="292" rx="26" fill="#ffffff" stroke="#d9d2c4" stroke-width="3"/>
      <path class="qg-cl-shape" d="${SHAPES[shape] || SHAPES.heart}" fill="${hex}"/>
      <circle cx="150" cy="150" r="5.5" fill="#111"/>
      <circle class="qg-cl-ring" cx="150" cy="150" r="14" fill="none" stroke="#333" stroke-width="3.5" stroke-dasharray="88" stroke-dashoffset="0" transform="rotate(-90 150 150)"/>
    </svg>`;
  }
  /** Pictures for the questions that have no colors to tap. */
  function quizArt(pic) {
    const W = (inner, vb) => `<svg viewBox="${vb || '0 0 300 140'}" class="qg-cl-quizart" aria-hidden="true">${inner}</svg>`;
    const sun = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFD23F"/>` + Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return `<line x1="${f1(x + (r + 5) * Math.cos(a))}" y1="${f1(y + (r + 5) * Math.sin(a))}" x2="${f1(x + (r + 13) * Math.cos(a))}" y2="${f1(y + (r + 13) * Math.sin(a))}" stroke="#FFD23F" stroke-width="4" stroke-linecap="round"/>`;
    }).join('');
    const eye = (x, y) => `<path d="M${x - 24} ${y} Q${x} ${y - 19} ${x + 24} ${y} Q${x} ${y + 19} ${x - 24} ${y} Z" fill="#fff" stroke="#3a3a3a" stroke-width="2.5"/><circle cx="${x}" cy="${y}" r="8" fill="#4a7bd1"/><circle cx="${x}" cy="${y}" r="3.5" fill="#111"/>`;
    const rainbowLines = (x1, y1, x2, y2) => M().SIX.map((id, i) => `<line x1="${x1}" y1="${y1 + i * 3 - 7}" x2="${x2}" y2="${y2 + i * 3 - 7}" stroke="${M().wheelOf(id).hex}" stroke-width="3"/>`).join('');
    const tee = (x, fill) => `<path d="M${x - 30} 70 L${x - 14} 60 Q${x} 68 ${x + 14} 60 L${x + 30} 70 L${x + 40} 88 L${x + 26} 94 L${x + 24} 130 L${x - 24} 130 L${x - 26} 94 L${x - 40} 88 Z" fill="${fill}" stroke="#555" stroke-width="2.5" stroke-linejoin="round"/>`;
    const apple = (x, fill) => `<path d="M${x} 62 C${x - 10} 52 ${x - 40} 54 ${x - 40} 88 C${x - 40} 118 ${x - 16} 132 ${x} 124 C${x + 16} 132 ${x + 40} 118 ${x + 40} 88 C${x + 40} 54 ${x + 10} 52 ${x} 62 Z" fill="${fill}" stroke="rgba(0,0,0,0.3)" stroke-width="2"/><path d="M${x} 62 Q${x + 2} 48 ${x + 9} 40" stroke="#6b4b2a" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    switch (pic && pic.type) {
      case 'leaf': return W(`${sun(40, 40, 18)}${rainbowLines(68, 52, 150, 86)}<path d="M150 86 l-10 -9 l2 14 Z" fill="#888"/>
        <path d="M144 114 C142 74 182 54 226 60 C224 100 192 122 144 114 Z" fill="#2FA84F" stroke="#1d6b31" stroke-width="2.5"/><path d="M148 111 L220 64" stroke="#1d6b31" stroke-width="2"/>
        <line x1="210" y1="96" x2="244" y2="108" stroke="#2FA84F" stroke-width="6" stroke-linecap="round"/><path d="M250 110 l-14 -10 l-3 13 Z" fill="#2FA84F"/>${eye(272, 112)}`);
      case 'prism': return W(`<line x1="0" y1="78" x2="124" y2="78" stroke="#ffffff" stroke-width="7"/><line x1="0" y1="78" x2="124" y2="78" stroke="#b9c3cf" stroke-width="1"/>
        <path d="M150 18 L104 120 L196 120 Z" fill="rgba(190,225,255,0.55)" stroke="#6f8aa6" stroke-width="3" stroke-linejoin="round"/>
        ${M().SIX.map((id, i) => `<line x1="177" y1="${74 + i * 3}" x2="298" y2="${44 + i * 16}" stroke="${M().wheelOf(id).hex}" stroke-width="7"/>`).join('')}`);
      case 'rainbow': return rainbowArt(0, pic.hide);
      case 'shirts': return W(`${sun(150, 26, 15)}${tee(80, '#1d1d1d')}${tee(220, '#ffffff')}`);
      case 'apple': return W(`<rect width="300" height="140" rx="16" fill="#152464"/><circle cx="150" cy="18" r="13" fill="#6f8cff"/><path d="M110 40 L150 26 L190 40 Z" fill="rgba(111,140,255,0.25)"/>${apple(150, '#4a4f5a')}<text x="150" y="104" font-size="30" font-weight="800" font-family="sans-serif" text-anchor="middle" fill="#fff">?</text>`);
      case 'bowl': return W(`<circle cx="52" cy="62" r="26" fill="#FF0000"/><text x="96" y="72" font-size="30" font-weight="800" font-family="sans-serif" text-anchor="middle" fill="#6b6253">+</text><circle cx="140" cy="62" r="26" fill="#2A5F99"/>
        <text x="184" y="72" font-size="30" font-weight="800" font-family="sans-serif" text-anchor="middle" fill="#6b6253">=</text><path d="M206 50 Q210 110 252 110 Q294 110 298 50 Z" fill="#fff" stroke="#9a9384" stroke-width="3"/><ellipse cx="252" cy="50" rx="46" ry="12" fill="#e9e5dc" stroke="#9a9384" stroke-width="3"/><text x="252" y="96" font-size="28" font-weight="800" font-family="sans-serif" text-anchor="middle" fill="#6b6253">?</text>`);
      case 'pots': return W(`<path d="M60 20 C150 -6 270 22 272 78 C274 120 220 128 196 112 C178 100 168 116 150 126 C100 150 20 130 26 80 C30 52 38 28 60 20 Z" fill="#e8c99a" stroke="#a8875a" stroke-width="3"/><circle cx="96" cy="104" r="12" fill="#f6f1e6" stroke="#a8875a" stroke-width="3"/>
        ${M().SIX.map((id, i) => `<circle cx="${70 + (i % 3) * 56 + (i > 2 ? 28 : 0)}" cy="${i > 2 ? 78 : 44}" r="15" fill="${M().wheelOf(id).hex}" stroke="rgba(0,0,0,0.2)" stroke-width="1.5"/>`).join('')}`);
      case 'screen': return W(`<rect x="40" y="10" width="170" height="104" rx="10" fill="#20242c" stroke="#555" stroke-width="3"/><rect x="50" y="20" width="150" height="84" rx="4" fill="url(#qg-cl-sky)"/>
        <defs><linearGradient id="qg-cl-sky" x1="0" x2="1"><stop offset="0" stop-color="#ff5f6d"/><stop offset="0.5" stop-color="#ffc371"/><stop offset="1" stop-color="#47b8ff"/></linearGradient></defs>
        <rect x="112" y="114" width="26" height="14" fill="#555"/><circle cx="240" cy="78" r="40" fill="#fff" stroke="#444" stroke-width="6"/><line x1="268" y1="106" x2="292" y2="132" stroke="#444" stroke-width="9" stroke-linecap="round"/><text x="240" y="90" font-size="34" font-weight="800" font-family="sans-serif" text-anchor="middle" fill="#6b6253">?</text>`);
      case 'eye': return W(`<path d="M50 70 Q150 -6 250 70 Q150 146 50 70 Z" fill="#fff" stroke="#3a3a3a" stroke-width="4"/><circle cx="150" cy="70" r="36" fill="#4a7bd1"/><circle cx="150" cy="70" r="16" fill="#111"/><circle cx="160" cy="60" r="7" fill="#fff" opacity="0.85"/>`);
      case 'night': return W(`<rect width="300" height="140" rx="16" fill="#101a33"/><circle cx="252" cy="30" r="15" fill="#e8e3c8"/><circle cx="258" cy="26" r="13" fill="#101a33"/>
        ${[50, 110, 170, 220].map((x, i) => `<line x1="${x}" y1="134" x2="${x}" y2="${92 - (i % 2) * 14}" stroke="#4d5566" stroke-width="4"/><circle cx="${x}" cy="${86 - (i % 2) * 14}" r="15" fill="#727b8c"/><circle cx="${x}" cy="${86 - (i % 2) * 14}" r="6" fill="#8d95a3"/>`).join('')}
        ${[[30, 22], [90, 14], [150, 30], [196, 12]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#fff"/>`).join('')}`);
      case 'apples': return W(`${apple(95, '#D8262E')}${apple(205, '#4CAF3A')}`);
      case 'chart': return W(`<line x1="30" y1="12" x2="30" y2="126" stroke="#6b6253" stroke-width="3"/><line x1="30" y1="126" x2="288" y2="126" stroke="#6b6253" stroke-width="3"/>
        <polyline points="34,104 90,84 146,94 202,52 280,36" fill="none" stroke="#D8262E" stroke-width="6" stroke-linejoin="round"/><polyline points="34,46 90,70 146,58 202,96 280,88" fill="none" stroke="#3E9C35" stroke-width="6" stroke-linejoin="round"/>`);
      case 'printer': return W(`<rect x="40" y="40" width="220" height="80" rx="14" fill="#e6e8eb" stroke="#7d8590" stroke-width="3"/><rect x="80" y="14" width="140" height="30" rx="4" fill="#fff" stroke="#7d8590" stroke-width="3"/>
        ${[['C', '#00FFFF'], ['M', '#FF00FF'], ['Y', '#FFFF00'], ['K', '#222']].map(([k, c], i) => `<rect x="${70 + i * 42}" y="62" width="34" height="42" rx="6" fill="${c}" stroke="rgba(0,0,0,0.3)" stroke-width="2"/><text x="${87 + i * 42}" y="90" font-size="20" font-weight="800" font-family="sans-serif" text-anchor="middle" fill="${k === 'K' ? '#fff' : 'rgba(0,0,0,0.6)'}">${k}</text>`).join('')}`);
      case 'venn': return vennArt(Object.fromEntries((pic.on || ['red', 'green', 'blue']).map(k => [k, 1])), { hide: pic.hide });
      case 'base': return `<div class="qg-cl-base"><span class="qg-cl-sw" style="--c:${pic.hex}"></span><b>${esc(pic.words)}</b></div>`;
      case 'pair': return `<div class="qg-cl-pair">${pic.hexes.map(h => `<span class="qg-cl-sw" style="--c:${h}"></span>`).join('')}</div>`;
      case 'wheel': return wheelArt(pic.n, pic);
      default: return '';
    }
  }
  /** The first page: three pots, a bowl that is always mixing, and a rainbow. */
  function helloArt() {
    return `<div class="qg-cl-hello">${rainbowArt(6)}
      <div class="qg-cl-hello-row">${['red', 'yellow', 'blue'].map(id => `<span class="qg-cl-hello-pot">${potArt(M().paint(M().POTS[id]))}</span>`).join('')}
        <div class="qg-cl-bowl qg-cl-hello-bowl">${BOWL_ART}<div class="qg-cl-paint"><i class="now"></i><i class="swirl twirl" style="background:conic-gradient(#FF0000 0 12.5%, #FFFF00 0 25%, #2A5F99 0 37.5%, #FF8000 0 50%, #00A833 0 62.5%, #800080 0 75%, #FF0000 0 87.5%, #FFFF00 0)"></i></div></div>
      </div></div>`;
  }
  const torchHtml = (k, on) => `<button type="button" class="qg-cl-torch${on ? ' on' : ''}" data-light="${k}" aria-pressed="${on ? 'true' : 'false'}" aria-label="${k} light" style="--c:${M().LIGHT_HEX[k]}">
      <svg viewBox="0 0 120 62" aria-hidden="true"><rect x="6" y="20" width="62" height="22" rx="9" fill="#5a616c"/><rect x="14" y="26" width="14" height="10" rx="3" fill="#2b2f36"/>
        <path d="M68 14 L96 5 L96 57 L68 48 Z" fill="#7d8590"/><ellipse class="qg-cl-lens" cx="96" cy="31" rx="7" ry="26"/></svg>
      <b>${cap(k)}</b><small>${on ? 'On' : 'Off'}</small></button>`;
  const dialHtml = (k, v) => `<div class="qg-cl-dial" data-light="${k}" style="--c:${M().LIGHT_HEX[k]}">
      <button type="button" data-step="-1" aria-label="Less ${k} light">&minus;</button>
      <div class="qg-cl-meter"><b>${cap(k)}</b><span>${[1, 2, 3, 4].map(i => `<i class="${v * 4 >= i - 0.01 ? 'on' : ''}"></i>`).join('')}</span></div>
      <button type="button" data-step="1" aria-label="More ${k} light">+</button></div>`;
  const cardHtml = (t, label, dark) => `<div class="qg-cl-card${dark ? ' dark' : ''}"><span class="qg-cl-card-sw" style="--c:${t.hex}"></span><b>${esc(t.words)}</b>${label ? `<small>${esc(label)}</small>` : ''}</div>`;
  const potButton = (p, names, ink) => `<button type="button" class="qg-cl-pot" data-pot="${p.id}" data-name="${esc(p.words)}" aria-label="${esc(p.words)}">${ink ? inkArt(p.hex, p.id.charAt(0).toUpperCase()) : potArt(p.hex)}${names ? `<span class="qg-cl-word">${esc(p.words)}</span>` : ''}</button>`;

  /** Swirl what was poured into the bowl, and settle on the new color (`quick`: a drop, not a pour). */
  function mixBowl(bowl, colors, result, quick) {
    const now = bowl.querySelector('.now'), sw = bowl.querySelector('.swirl');
    const stops = [];
    for (let i = 0; i < 8; i++) stops.push(`${colors[i % colors.length]} ${i * 12.5}% ${(i + 1) * 12.5}%`);
    sw.style.background = `conic-gradient(${stops.join(',')})`;
    sw.style.setProperty('--spin', ms(quick ? 600 : 1300) + 'ms');
    sw.classList.remove('spin');
    void sw.offsetWidth;                                // (so the spin starts again)
    sw.classList.add('spin');
    sw.style.opacity = '1';
    setTimeout(() => { now.style.background = result || 'transparent'; }, ms(quick ? 250 : 700));
    setTimeout(() => { sw.style.opacity = '0'; }, ms(quick ? 450 : 1100));
  }
  function setBowl(bowl, hex) { bowl.querySelector('.now').style.background = hex || 'transparent'; bowl.querySelector('.swirl').style.opacity = '0'; }
  /** A drop flies from the pot into the bowl; the pot tips. */
  function pourDrop(host, from, to, hex) {
    from.classList.remove('tip'); void from.offsetWidth; from.classList.add('tip');
    try {
      const hr = host.getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
      const d = document.createElement('i');
      d.className = 'qg-cl-drop';
      d.style.setProperty('--c', hex);
      const x0 = a.left + a.width / 2 - hr.left, y0 = a.top + a.height * 0.22 - hr.top;
      const x1 = b.left + b.width / 2 - hr.left, y1 = b.top + b.height * 0.33 - hr.top;
      d.style.left = x0 + 'px'; d.style.top = y0 + 'px';
      host.appendChild(d);
      const anim = d.animate([{ transform: 'translate(-50%, -50%) rotate(135deg) scale(1)' },
        { transform: `translate(calc(${f1(x1 - x0)}px - 50%), calc(${f1(y1 - y0)}px - 50%)) rotate(135deg) scale(0.75)` }],
      { duration: ms(430), easing: 'cubic-bezier(.45,0,.85,.55)' });
      anim.onfinish = () => d.remove();
      setTimeout(() => d.remove(), ms(900));
    } catch (e) { /* the drop is only for show */ }
  }

  // =========================================================================================================
  // The bench: what a round looks like, and how it is played. The game's screen and the Quest's challenge both
  // play their rounds on it, each with its own env:
  //   level, little           the player's level, and whether they are a small player (5 and under)
  //   once                    a bigger player has one go at a question (the game); otherwise wrong taps are named
  //                           and tried again (wrongs then go grey where disableWrong says so)
  //   helpAt                  after this many misses what is right glows, and env.helpLine(kind) is said (the Quest)
  //   endAt { pour, drops, torch }   after this many misses at the hands-on rounds the answer is shown, and it ends
  //   counting                drops are counted out loud as they go in
  //   pop(), sound(right), mark(item, first), later(fn, ms)
  // and each round its ctl: { R: { tries, done, busy, helped, made }, settle(right), talk(text, opts), live() }.
  // talk's opts: true (always said: the player asked), or { tone }: ask, good, bad, plain or help (the Quest says each
  // in its own way; the game says the line as it is).
  // =========================================================================================================
  function bench(env) {
    const later = env.later;
    const glow = els => els.forEach(el => { if (el) el.classList.add('glow'); });
    /** After env.helpAt misses: what is right glows, and the hint is said (once a round). */
    const helpNow = (ctl, els, kind) => {
      if (ctl.R.helped || !(ctl.R.tries >= env.helpAt) || !ctl.live()) return false;
      ctl.R.helped = true;
      glow(els);
      ctl.talk(env.helpLine(kind), { tone: 'help' });
      return true;
    };

    function body(spec) {
      switch (spec.view) {
        case 'choose': return (spec.pic ? `<div class="qg-cl-pic">${quizArt(spec.pic)}</div>` : '') + answersHtml(spec, spec.answers);
        case 'pour': return `<div class="qg-cl-top">${spec.target ? cardHtml(spec.target, 'Make this') : ''}${bowlHtml()}</div>
          <div class="qg-cl-pots n${spec.pots.length}">${spec.pots.map(p => potButton(p, spec.names, spec.ink)).join('')}</div>
          <div class="qg-cl-then" hidden></div>`;
        case 'drops': return `<div class="qg-cl-top">${cardHtml(spec.target, 'Match this')}${bowlHtml()}</div>
          <div class="qg-cl-tally" aria-live="polite"></div>
          <div class="qg-cl-pots n${spec.pots.length}">${spec.pots.map(id => potButton(M().pot(id), spec.names)).join('')}</div>
          <div class="qg-cl-tools"><button type="button" class="qg-again" data-do="undo">↶ Undo</button><button type="button" class="qg-again" data-do="empty">Empty the bowl</button>${spec.auto ? '' : '<button type="button" class="quiz-big qg-cl-done" data-do="done">Done</button>'}</div>`;
        case 'order': {
          const n = spec.swatches.length;
          return (spec.dir === 'rainbow' ? `<div class="qg-cl-pic">${rainbowArt(0, false, spec.ghost)}</div>`
            : `<div class="qg-cl-scale"><span>light</span><i></i><span>dark</span></div><div class="qg-cl-slots" style="--n:${n}">${Array.from({ length: n }, (_, i) => `<span class="qg-cl-slot" data-slot="${i}"></span>`).join('')}</div>`) +
            `<div class="qg-cl-row" style="--n:${n}">${spec.swatches.map(s => `<button type="button" class="qg-cl-chip" data-sw="${s.id}" data-name="${esc(s.words)}" aria-label="${esc(s.words)}"><span class="qg-cl-sw" style="--c:${s.hex}"></span>${spec.names ? `<span class="qg-cl-word">${esc(s.words)}</span>` : ''}</button>`).join('')}</div>`;
        }
        case 'sort': return `<div class="qg-cl-sortnow"></div>
          <div class="qg-cl-sides">${spec.sides.map(s => `<button type="button" class="qg-cl-side ${s.id}" data-side="${s.id}" aria-label="${esc(s.words)}"><span class="qg-cl-side-icon" aria-hidden="true">${s.icon}</span><b>${esc(s.words)}</b><span class="qg-cl-tray"></span></button>`).join('')}</div>`;
        case 'torch': return `<div class="qg-cl-lightrow"><div class="qg-cl-box">${vennArt({})}</div>
            <div class="qg-cl-cards">${cardHtml(spec.target, 'Make this light', true)}<div class="qg-cl-card dark yours"><span class="qg-cl-card-sw" style="--c:#000000"></span><b>Yours</b></div></div></div>
          <div class="qg-cl-torches">${M().LIGHTS.map(k => (spec.dims ? dialHtml(k, 0) : torchHtml(k, false))).join('')}</div>
          <button type="button" class="quiz-big qg-cl-this" data-do="this">This is it!</button>`;
        case 'stare': return `<div class="qg-cl-stare" style="--secs:${ms(spec.seconds * 1000)}ms">${stareArt(spec.shape, spec.hex)}</div><div class="qg-cl-then" hidden></div>`;
        default: return '';
      }
    }
    function answersHtml(spec, answers) {
      const splats = spec.splats || spec.view === 'pour' || spec.view === 'stare';
      const kind = spec.sets ? 'sets' : (answers.every(a => a.text) ? 'text' : (splats ? 'splats' : 'swatches'));
      return `<div class="qg-cl-answers ${kind}" style="--n:${answers.length}" role="group">${answers.map((a, i) => {
        const pic = a.text ? '' : (a.set ? wheelArt(12, { set: a.set, mini: true }) : (splats ? splatArt(a.hex, i + 1 + (spec.n || 0) * 3) : `<span class="qg-cl-sw" style="--c:${a.hex}"></span>`));
        const word = a.text ? `<span class="qg-cl-text">${esc(a.words)}</span>` : (spec.names && !a.set ? `<span class="qg-cl-word">${esc(a.words)}</span>` : '');
        return `<button type="button" class="qg-cl-ans" data-ans="${esc(a.id)}" data-name="${esc(a.words)}" aria-label="${esc(a.words)}">${pic}${word}</button>`;
      }).join('')}</div>`;
    }

    // ---- answers to tap ----
    function wireAnswers(box, spec, right, ctl, answers) {
      const all = [...box.querySelectorAll('[data-ans]')];
      const rightEl = all.find(o => o.dataset.ans === right);
      all.forEach(el => el.addEventListener('click', () => {
        if (ctl.R.done || el.disabled || !ctl.live()) return;
        const id = el.dataset.ans;
        if (id === right) {
          el.classList.add('right');
          el.classList.remove('glow');
          all.forEach(o => { o.disabled = true; if (o !== el) o.classList.add('dim'); });
          const a = (answers || []).find(x => x.id === id);
          if (a && a.hex) ctl.R.made = a.hex;
          ctl.settle(true);
          return;
        }
        if (env.once) {                                    // a bigger player has one go at a question
          el.classList.add('wrong');
          all.forEach(o => { o.disabled = true; if (o.dataset.ans === right) o.classList.add('right'); else if (o !== el) o.classList.add('dim'); });
          ctl.settle(false);
          return;
        }
        ctl.R.tries += 1;
        el.classList.add('wrong');
        if (env.disableWrong) el.disabled = true;
        env.sound(false);
        ctl.talk((spec.onWrong || {})[id] || 'Try again!', { tone: 'bad' });
        later(() => el.classList.remove('wrong'), 650);
        helpNow(ctl, [rightEl], 'answer');
      }));
    }

    // ---- pots poured into the bowl ----
    function wirePour(round, spec, ctl, setAsk) {
      const pots = [...round.querySelectorAll('[data-pot]')], bowl = round.querySelector('.qg-cl-bowl'), host = round;
      const hexOf = id => (spec.pots.find(p => p.id === id) || {}).hex;
      const mixOf = ids => (spec.ink ? M().ink(Object.fromEntries(ids.map(k => [k, 1]))) : M().paint(M().pourOf(ids)));
      let step = 0, picked = [];
      const showThen = () => {
        const then = round.querySelector('.qg-cl-then');
        round.querySelector('.qg-cl-pots').hidden = true;
        then.innerHTML = answersHtml(spec, spec.then.answers);
        then.hidden = false;
        setAsk(spec.then.ask);
        wireAnswers(then.querySelector('.qg-cl-answers'), spec, spec.then.right, ctl, spec.then.answers);
        ctl.talk(spec.then.ask, { tone: 'ask' });
      };
      pots.forEach(el => el.addEventListener('click', () => {
        if (ctl.R.done || ctl.R.busy || !ctl.live()) return;
        const id = el.dataset.pot;
        if (spec.scripted) {
          if (step >= spec.steps.length) return;
          if (id !== spec.steps[step]) { ctl.talk(M().lines.notThis(id, spec.steps[step]), { tone: 'bad' }); return; }
          ctl.R.busy = true;
          step += 1;
          el.classList.add('used');
          el.disabled = true;
          env.pop();
          pourDrop(host, el, bowl, hexOf(id));
          const poured = spec.steps.slice(0, step);
          later(() => {
            mixBowl(bowl, poured.map(hexOf), mixOf(poured), poured.length === 1);
            later(() => {
              ctl.R.busy = false;
              if (step < spec.steps.length) ctl.talk(spec.stepLines[step], { tone: 'plain' });
              else showThen();
            }, ms(step < spec.steps.length ? 650 : 1500));
          }, ms(380));
          return;
        }
        if (picked.includes(id) || picked.length >= 2) return;
        ctl.R.busy = true;
        picked.push(id);
        el.classList.add('picked');
        el.classList.remove('glow');
        env.pop();
        pourDrop(host, el, bowl, hexOf(id));
        later(() => {
          mixBowl(bowl, picked.map(hexOf), mixOf(picked), picked.length === 1);
          if (picked.length < 2) { ctl.R.busy = false; return; }
          later(() => {
            const key = picked.slice().sort().join('+');
            if (key === spec.recipe.join('+')) { ctl.R.busy = false; ctl.R.made = mixOf(picked); ctl.settle(true); return; }
            ctl.R.tries += 1;
            env.sound(false);
            ctl.talk((spec.tries || {})[key] || 'Try two other pots!', { tone: 'bad' });
            later(() => {
              if (ctl.R.tries >= env.endAt.pour) {        // shown the answer, after so many goes
                pots.forEach(p => p.classList.toggle('picked', spec.recipe.includes(p.dataset.pot)));
                mixBowl(bowl, spec.recipe.map(hexOf), mixOf(spec.recipe));
                ctl.R.busy = false;
                ctl.R.made = mixOf(spec.recipe);
                ctl.settle(false);
                return;
              }
              picked = [];
              setBowl(bowl, null);
              pots.forEach(p => p.classList.remove('picked'));
              ctl.R.busy = false;
              helpNow(ctl, pots.filter(p => spec.recipe.includes(p.dataset.pot)), 'pots');
            }, ms(2300));
          }, ms(1400));
        }, ms(380));
      }));
    }

    // ---- drops counted into the bowl ----
    function wireDrops(round, spec, ctl) {
      const pots = [...round.querySelectorAll('[data-pot]')], bowl = round.querySelector('.qg-cl-bowl'), tally = round.querySelector('.qg-cl-tally');
      const base = spec.base || {};
      let extra = {}, history = [], last = null;
      const now = () => M().plus(base, extra);
      const recipeHtml = () => Object.keys(spec.target.drops).map(p => `<span class="qg-cl-count">${Array.from({ length: spec.target.drops[p] }, () => `<i style="--c:${M().paint({ [p]: 1 })}"></i>`).join('')}<b>${spec.target.drops[p]} ${esc(p)}</b></span>`).join('');
      let shownRecipe = false;
      const show = () => {
        const parts = [];
        if (spec.auto) parts.push(`<span class="qg-cl-start"><i style="--c:${M().paint(base)}"></i>${esc(spec.baseWords || '')}</span>`);
        M().PAINTS.forEach(p => {
          const n = extra[p] || 0;
          if (n) parts.push(`<span class="qg-cl-count" data-count="${p}">${Array.from({ length: n }, () => `<i style="--c:${M().paint({ [p]: 1 })}"></i>`).join('')}<b>${n} ${esc(p)}</b></span>`);
        });
        tally.innerHTML = (parts.join(spec.auto ? '<span class="qg-cl-plus">+</span>' : '') || '<span class="qg-cl-empty">The bowl is empty</span>') +
          (shownRecipe ? `<span class="qg-cl-was">The recipe:</span>${recipeHtml()}` : '');
      };
      const reset = () => { extra = {}; history = []; setBowl(bowl, M().paint(base)); show(); };
      reset();
      const add = (el, p) => {
        const before = M().paint(now()) || '#e9e5dc';
        extra[p] = (extra[p] || 0) + 1;
        history.push(p);
        env.pop();
        pourDrop(round, el, bowl, M().paint({ [p]: 1 }));
        const after = M().paint(now());
        later(() => mixBowl(bowl, [before, M().paint({ [p]: 1 })], after, true), ms(330));
        show();
      };
      pots.forEach(el => el.addEventListener('click', () => {
        if (ctl.R.done || ctl.R.busy || !ctl.live()) return;
        const p = el.dataset.pot;
        add(el, p);
        if (!spec.auto) {
          clearTimeout(last);
          if (env.counting) last = later(() => ctl.talk(M().lines.counted(extra[p], p), { tone: 'plain' }), ms(500));
          return;
        }
        const need = spec.target.drops[spec.want] - (base[spec.want] || 0);
        if (p !== spec.want || extra[p] > need) {
          ctl.R.busy = true;
          ctl.R.tries += 1;
          later(() => { env.sound(false); ctl.talk(p !== spec.want ? M().lines.wrongPot(p, spec.want) : M().lines.tooFar(spec.want), { tone: 'bad' }); }, ms(700));
          later(() => {
            ctl.R.busy = false;
            reset();
            helpNow(ctl, pots.filter(x => x.dataset.pot === spec.want), 'pot');
          }, ms(3000));
          return;
        }
        if (extra[p] === need) {
          ctl.R.busy = true;
          ctl.R.made = M().paint(now());
          later(() => { ctl.R.busy = false; ctl.settle(true); }, ms(1000));
          return;
        }
        if (env.level <= 6) later(() => ctl.talk(M().lines.soFar(extra[p]), { tone: 'plain' }), ms(600));
      }));
      round.querySelector('[data-do="undo"]').addEventListener('click', () => {
        if (ctl.R.done || ctl.R.busy || !history.length) return;
        const p = history.pop();
        extra[p] -= 1;
        if (!extra[p]) delete extra[p];
        setBowl(bowl, M().paint(now()));
        show();
      });
      round.querySelector('[data-do="empty"]').addEventListener('click', () => { if (!ctl.R.done && !ctl.R.busy) { reset(); ctl.talk(M().SAY.emptied, { tone: 'plain' }); } });
      const done = round.querySelector('[data-do="done"]');
      if (done) done.addEventListener('click', () => {
        if (ctl.R.done || ctl.R.busy || !ctl.live()) return;
        if (!M().total(extra)) { ctl.talk(M().lines.addFirst, { tone: 'plain' }); return; }
        const gap = M().dE(M().paint(now()), spec.target.hex);
        if (gap < M().MATCH) { ctl.R.made = M().paint(now()); ctl.settle(true); return; }
        ctl.R.tries += 1;
        env.sound(false);
        if (ctl.R.tries >= env.endAt.drops) {
          shownRecipe = true;
          tally.innerHTML = `<span class="qg-cl-was">The recipe:</span>${recipeHtml()}`;
          ctl.R.made = spec.target.hex;
          ctl.settle(false);
          return;
        }
        if (ctl.R.tries >= env.helpAt && !ctl.R.helped) {     // the Quest: after two goes, the recipe is shown and said
          ctl.R.helped = true;
          shownRecipe = true;
          show();
          ctl.talk(M().lines.recipe(spec.target.drops).replace(/^The recipe was/, 'The recipe is'), { tone: 'plain' });
          return;
        }
        ctl.talk(M().hint(now(), spec.target.drops), { tone: 'bad' });
      });
    }

    // ---- colors tapped in order ----
    function wireOrder(round, spec, ctl) {
      const chips = [...round.querySelectorAll('[data-sw]')];
      let k = 0;
      chips.forEach(el => el.addEventListener('click', () => {
        if (ctl.R.done || el.disabled || !ctl.live()) return;
        if (el.dataset.sw !== spec.answer[k]) {
          ctl.R.tries += 1;
          el.classList.add('wrong');
          env.sound(false);
          ctl.talk(spec.wrong, { tone: 'bad' });
          later(() => el.classList.remove('wrong'), 650);
          helpNow(ctl, chips.filter(c => c.dataset.sw === spec.answer[k]), 'next');
          return;
        }
        const s = spec.swatches.find(x => x.id === el.dataset.sw);
        env.pop();
        el.disabled = true;
        el.classList.add('gone');
        chips.forEach(c => c.classList.remove('glow'));
        if (ctl.R.helped) { const nextOne = chips.find(c => c.dataset.sw === spec.answer[k + 1]); if (nextOne) nextOne.classList.add('glow'); }
        if (spec.dir === 'rainbow') {
          const band = round.querySelector(`.qg-cl-band[data-band="${k}"]`);
          if (band) { band.setAttribute('stroke', s.hex); band.removeAttribute('opacity'); }
        } else {
          const slot = round.querySelector(`.qg-cl-slot[data-slot="${k}"]`);
          if (slot) { slot.style.setProperty('--c', s.hex); slot.classList.add('full'); }
        }
        ctl.R.made = s.hex;
        k += 1;
        if (k >= spec.answer.length) later(() => ctl.settle(true), ms(350));
      }));
    }

    // ---- warm or cool, one color at a time ----
    function wireSort(round, spec, ctl) {
      const box = round.querySelector('.qg-cl-sortnow');
      const sides = [...round.querySelectorAll('[data-side]')];
      let i = 0, firstHere = true;
      const showItem = () => {
        const x = spec.items[i];
        box.innerHTML = `${splatArt(x.hex, i + 5)}${spec.names ? `<b class="qg-cl-word big">${esc(x.words)}</b>` : ''}<span class="qg-cl-sortcount">${i + 1} of ${spec.items.length}</span>`;
        firstHere = true;
        sides.forEach(s => s.classList.remove('glow'));
        ctl.talk(i === 0 && !spec.quiet ? `${spec.ask} ${spec.itemAsk[i]}` : spec.itemAsk[i], { tone: 'ask' });
      };
      sides.forEach(el => el.addEventListener('click', async () => {
        if (ctl.R.done || ctl.R.busy || !ctl.live()) return;
        const x = spec.items[i];
        if (el.dataset.side !== x.side) {
          if (firstHere) env.mark('warm:' + x.id, false);       // (marked once, however many goes it takes)
          firstHere = false;
          ctl.R.tries += 1;
          el.classList.add('wrong');
          env.sound(false);
          ctl.talk(spec.itemWrong[i], { tone: 'bad' });
          later(() => el.classList.remove('wrong'), 650);
          helpNow(ctl, sides.filter(s => s.dataset.side === x.side), 'side');
          return;
        }
        if (firstHere) env.mark('warm:' + x.id, true);
        ctl.R.busy = true;
        env.pop();
        el.querySelector('.qg-cl-tray').insertAdjacentHTML('beforeend', `<i style="--c:${x.hex}"></i>`);
        const began = Date.now();
        await ctl.talk(spec.itemRight[i], { tone: 'good' });
        const left = 900 - (Date.now() - began);
        if (left > 0) await wait(left);
        if (!ctl.live() || ctl.R.done) return;
        ctl.R.busy = false;
        ctl.R.made = x.hex;
        i += 1;
        if (i >= spec.items.length) { box.innerHTML = ''; ctl.settle(true); return; }
        showItem();
      }));
      showItem();
    }

    // ---- the light box ----
    function wireTorch(round, spec, ctl) {
      const on = { red: 0, green: 0, blue: 0 };
      const need = spec.target.need;
      const yours = round.querySelector('.qg-cl-card.yours .qg-cl-card-sw');
      const draw = () => {
        M().LIGHTS.forEach(k => {
          const c = round.querySelector(`.qg-cl-venn circle[data-light="${k}"]`);
          if (c) c.setAttribute('fill', lightFill(k, on[k]));
        });
        yours.style.setProperty('--c', M().light(on));
        if (spec.dims) {
          round.querySelectorAll('.qg-cl-dial').forEach(d => {
            const v = on[d.dataset.light];
            d.querySelectorAll('.qg-cl-meter i').forEach((m, j) => m.classList.toggle('on', v * 4 >= j + 1 - 0.01));
          });
        } else {
          round.querySelectorAll('.qg-cl-torch').forEach(t => {
            const v = !!on[t.dataset.light];
            t.classList.toggle('on', v);
            t.setAttribute('aria-pressed', v ? 'true' : 'false');
            t.querySelector('small').textContent = v ? 'On' : 'Off';
          });
        }
      };
      round.querySelectorAll('.qg-cl-torch').forEach(t => t.addEventListener('click', () => {
        if (ctl.R.done || !ctl.live()) return;
        on[t.dataset.light] = on[t.dataset.light] ? 0 : 1;
        env.pop();
        draw();
      }));
      round.querySelectorAll('.qg-cl-dial [data-step]').forEach(b => b.addEventListener('click', () => {
        if (ctl.R.done || !ctl.live()) return;
        const k = b.closest('.qg-cl-dial').dataset.light;
        on[k] = Math.max(0, Math.min(1, Math.round((on[k] + 0.25 * Number(b.dataset.step)) * 4) / 4));
        env.pop();
        draw();
      }));
      round.querySelector('[data-do="this"]').addEventListener('click', () => {
        if (ctl.R.done || !ctl.live()) return;
        const right = spec.dims ? M().dE(M().light(on), spec.target.hex) < 6 : M().lightKey(on) === M().lightKey(need);
        if (right) { ctl.R.made = M().light(on); ctl.settle(true); return; }
        ctl.R.tries += 1;
        env.sound(false);
        if (ctl.R.tries >= env.endAt.torch) {
          M().LIGHTS.forEach(k => { on[k] = need[k] || 0; });
          draw();
          ctl.R.made = M().light(on);
          ctl.settle(false);
          return;
        }
        ctl.talk(spec.dims ? M().lightHint(on, need) : ((spec.tries || {})[M().lightKey(on)] || 'Try again!'), { tone: 'bad' });
        const wanted = spec.dims
          ? [...round.querySelectorAll('.qg-cl-dial')].filter(d => Math.abs((need[d.dataset.light] || 0) - on[d.dataset.light]) > 0.01)
          : [...round.querySelectorAll('.qg-cl-torch')].filter(t => !!need[t.dataset.light]);
        helpNow(ctl, wanted, 'lights');
      });
      draw();
    }

    // ---- the afterimage ----
    function wireStare(round, spec, ctl, setAsk) {
      const card = round.querySelector('.qg-cl-stare');
      later(() => {
        card.classList.add('ghost');
        ctl.talk(M().SAY.ghost, { tone: 'plain' });
        later(() => {
          const then = round.querySelector('.qg-cl-then');
          card.hidden = true;
          then.innerHTML = answersHtml(spec, spec.then.answers);
          then.hidden = false;
          setAsk(spec.then.ask);
          wireAnswers(then.querySelector('.qg-cl-answers'), spec, spec.then.right, ctl, spec.then.answers);
          ctl.talk(spec.then.ask, { tone: 'ask' });
        }, ms(4200));
      }, ms(spec.seconds * 1000));
    }

    const wire = {
      choose: (round, spec, ctl) => wireAnswers(round.querySelector('.qg-cl-answers'), spec, spec.right, ctl, spec.answers),
      pour: wirePour, drops: wireDrops, order: wireOrder, sort: wireSort, torch: wireTorch, stare: wireStare,
    };
    return { body, answersHtml, wire };
  }

  // =========================================================================================================
  // The game
  // =========================================================================================================
  if (typeof QuizDex !== 'undefined' && QuizDex && QuizDex.register) QuizDex.register({
    id: 'colorlab', title: 'Color Lab', icon: '🌈', subject: 'science', min: 3, max: 14, steps: [3, 5, 7, 9, 11, 13],
    blurb: 'Mix paints and light. Tints and shades, the color wheel, and how your eyes see color.',
    start(ctx) {
      const L = ctx.level, little = L <= 5, quietAll = L >= 8, who = ctx.player || 'somebody';
      const SAY = M().SAY, LINES = M().lines;
      let gone = false, timers = [], rounds = [], at = 0, stars = 0, token = 0;
      const later = (fn, t) => { const id = setTimeout(() => { if (!gone && ctx.alive()) fn(); }, t); timers.push(id); return id; };
      const clear = () => {
        token += 1;
        timers.forEach(clearTimeout); timers = [];
        Lab.now = null;
        try { if (window.Speak) window.Speak.stop(); } catch (e) { /* nothing was being said */ }
        return token;
      };
      this.stop = () => { gone = true; clear(); };
      const B = bench({
        level: L, little, once: !little, disableWrong: false, helpAt: Infinity, endAt: { pour: little ? Infinity : 3, drops: 3, torch: 3 }, counting: L <= 8,
        pop: () => ctx.pop(), sound: right => ctx.sound(right), mark: (item, first) => ctx.mark('color', item, first), later, helpLine: () => '',
      });

      // what this player keeps on this screen: the colors made in the free corner
      let kept = {};
      try { kept = JSON.parse(localStorage.getItem(KEEP) || '{}') || {}; } catch (e) { kept = {}; }
      if (!kept || typeof kept !== 'object' || Array.isArray(kept)) kept = {};
      const mine = kept[who] = (kept[who] && typeof kept[who] === 'object') ? kept[who] : {};
      if (!Array.isArray(mine.colors)) mine.colors = [];
      const save = () => { try { localStorage.setItem(KEEP, JSON.stringify(kept)); } catch (e) { /* this time only */ } };

      /** Say it, and stay on it at least this long (with the voice off there must still be time to read it). */
      async function tell(text, least) {
        const began = Date.now();
        const said = await ctx.say(text);
        const left = (least || 0) - (Date.now() - began);
        if (said && left > 0) await wait(left);
        return said;
      }

      // ---- the first page ---------------------------------------------------------------------------------
      function intro() {
        const mineT = clear();
        const first = !mine.visits;
        mine.visits = (mine.visits || 0) + 1;
        save();
        Lab.now = { view: 'intro' };
        ctx.stage.innerHTML = `
          <div class="qg-round qg-cl qg-cl-intro">
            <div class="qg-cl-bench">${helloArt()}</div>
            <div class="qg-cl-introbtns">
              <button type="button" class="quiz-big qg-cl-go" data-do="go">▶ Start</button>
              <button type="button" class="quiz-big plain qg-cl-freebtn" data-do="free">🖌️ Free mixing</button>
            </div>
            <div class="qg-foot"><button type="button" class="qg-again" data-do="hear">🔊 Again</button><div class="qg-say" aria-live="polite"></div></div>
          </div>`;
        const words = first ? SAY.welcome : SAY.again;
        const line = ctx.stage.querySelector('.qg-say');
        line.textContent = words;
        ctx.stage.querySelector('[data-do="go"]').addEventListener('click', () => { ctx.pop(); begin(); });
        ctx.stage.querySelector('[data-do="free"]').addEventListener('click', () => { ctx.pop(); freeCorner('paint'); });
        ctx.stage.querySelector('[data-do="hear"]').addEventListener('click', () => ctx.say(words, { always: true }));
        if (!quietAll && token === mineT) ctx.say(words);
      }

      async function begin() {
        clear();
        let marks = {};
        try { marks = ((await ctx.learned()) || {}).color || {}; } catch (e) { marks = {}; }
        if (gone || !ctx.alive()) return;
        rounds = M().deal(L, Math.random, marks);
        at = 0; stars = 0;
        next();
      }
      function next() {
        if (gone || !ctx.alive()) return;
        if (at >= rounds.length) { clear(); ctx.finish(Math.round((100 * stars) / Math.max(1, rounds.length))); return; }
        play(rounds[at]);
      }

      // ---- one round ----------------------------------------------------------------------------------------
      function play(spec) {
        const mineT = clear();
        const live = () => !gone && ctx.alive() && token === mineT;
        const R = { tries: 0, done: false, busy: false, helped: false, made: null };
        let asked = spec.ask;
        Lab.now = spec;
        ctx.stage.innerHTML = ctx.head(at, rounds.length, stars) + `
          <div class="qg-round qg-cl qg-cl-v-${spec.view}${little ? ' little' : ''}" data-kind="${spec.kind}">
            <div class="qg-ask qg-cl-ask">${esc(spec.ask)}</div>
            <div class="qg-cl-bench${spec.view === 'torch' ? ' dark' : ''}">${B.body(spec)}</div>
            <div class="qg-foot"><button type="button" class="qg-again" data-do="hear">🔊 ${spec.quiet ? 'Read it to me' : 'Again'}</button><div class="qg-say" aria-live="polite"></div></div>
          </div>`;
        const round = ctx.stage.querySelector('.qg-round');
        const sayLine = round.querySelector('.qg-say'), foot = round.querySelector('.qg-foot'), askEl = round.querySelector('.qg-cl-ask');
        const talk = (text, opts) => {                 // (opts: true when the player asked to hear it; a tone is the Quest's)
          if (!live()) return Promise.resolve(false);
          const always = opts === true || !!(opts && opts.always);
          sayLine.textContent = text;
          return spec.quiet && !always ? Promise.resolve(true) : ctx.say(text, always ? { always: true } : undefined);
        };
        const setAsk = text => { asked = text; askEl.textContent = text; };
        round.querySelector('[data-do="hear"]').addEventListener('click', () => talk(asked, true));
        ctx.ahead([spec.praise, spec.miss].concat(spec.then ? [spec.then.ask] : [], spec.stepLines || []).filter(Boolean).slice(0, 6));

        async function settle(right) {
          if (R.done || !live()) return;
          R.done = true;
          const first = right && R.tries === 0;
          if (first) stars += 1;
          ctx.mark('color', spec.item, first);
          round.classList.add('answered');
          round.querySelectorAll('.qg-cl-hide').forEach(x => x.remove());          // (the ? over two lights: now it is told)
          ctx.sound(right);
          const words = right ? spec.praise : spec.miss;
          sayLine.textContent = words;
          at += 1;
          if (little) {
            await tell(words, 1700);
            if (live()) next();
            return;
          }
          const more = document.createElement('button');
          more.type = 'button';
          more.className = 'quiz-big qg-cl-next';
          more.textContent = at >= rounds.length ? 'Finish ▶' : 'Next ▶';
          more.addEventListener('click', () => { if (live()) next(); });
          foot.appendChild(more);
          if (!spec.quiet) ctx.say(words);
        }
        const ctl = { R, settle, talk, live };
        B.wire[spec.view](round, spec, ctl, setAsk);
        if (!spec.quiet && spec.view !== 'sort') talk(spec.ask);
      }

      // ---- the free corner: mix anything, keep what you like ---------------------------------------------------
      function freeCorner(tab) {
        const mineT = clear();
        const live = () => !gone && ctx.alive() && token === mineT;
        Lab.now = { view: 'free', tab };
        const paint = tab === 'paint';
        ctx.stage.innerHTML = `
          <div class="qg-round qg-cl qg-cl-free">
            <div class="qg-cl-tabs" role="tablist">
              <button type="button" class="qg-cl-tab${paint ? ' on' : ''}" role="tab" aria-selected="${paint}" data-tab="paint">🎨 Paint</button>
              <button type="button" class="qg-cl-tab${paint ? '' : ' on'}" role="tab" aria-selected="${!paint}" data-tab="light">🔦 Light</button>
              <button type="button" class="qg-again qg-cl-back" data-do="lab">‹ The lab</button>
            </div>
            <div class="qg-cl-bench${paint ? '' : ' dark'}">${paint ? `
              ${bowlHtml()}
              <div class="qg-cl-made" aria-live="polite">Tap a pot!</div>
              <div class="qg-cl-tally"></div>
              <div class="qg-cl-pots n5">${M().PAINTS.map(id => potButton(M().pot(id), true)).join('')}</div>
              <div class="qg-cl-tools"><button type="button" class="qg-again" data-do="undo">↶ Undo</button><button type="button" class="qg-again" data-do="empty">Empty the bowl</button><button type="button" class="quiz-big qg-cl-keep" data-do="keep">⭐ Keep it</button></div>
              <div class="qg-cl-kept" role="group" aria-label="Your colors"></div>` : `
              <div class="qg-cl-lightrow"><div class="qg-cl-box">${vennArt({})}</div>
                <div class="qg-cl-cards"><div class="qg-cl-card dark yours"><span class="qg-cl-card-sw" style="--c:#000000"></span><b class="qg-cl-lightname">darkness</b></div></div></div>
              <div class="qg-cl-torches dials">${M().LIGHTS.map(k => dialHtml(k, 0)).join('')}</div>`}
            </div>
            <div class="qg-foot"><div class="qg-say" aria-live="polite"></div></div>
          </div>`;
        const round = ctx.stage.querySelector('.qg-round'), sayLine = round.querySelector('.qg-say');
        const talk = text => { if (!live()) return; sayLine.textContent = text; if (!quietAll) ctx.say(text); };
        round.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { ctx.pop(); freeCorner(b.dataset.tab); }));
        round.querySelector('[data-do="lab"]').addEventListener('click', () => { ctx.pop(); intro(); });
        let named = null;
        if (paint) {
          const bowl = round.querySelector('.qg-cl-bowl'), made = round.querySelector('.qg-cl-made'), tally = round.querySelector('.qg-cl-tally'), shelf = round.querySelector('.qg-cl-kept');
          let drops = {}, history = [];
          const show = () => {
            const hex = M().paint(drops);
            made.textContent = hex ? cap(M().nameOf(hex)) : 'Tap a pot!';
            tally.innerHTML = M().PAINTS.filter(p => drops[p]).map(p => `<span class="qg-cl-count">${Array.from({ length: Math.min(drops[p], 12) }, () => `<i style="--c:${M().paint({ [p]: 1 })}"></i>`).join('')}<b>${drops[p]} ${p}</b></span>`).join('');
          };
          const shelfDraw = () => {
            shelf.innerHTML = mine.colors.length ? mine.colors.map((c, i) => `<button type="button" class="qg-cl-mine" data-kept="${i}" style="--c:${c.hex}" aria-label="${esc(c.words)}"></button>`).join('')
              : '<span class="qg-cl-empty">Your colors go here. Make one and tap Keep it!</span>';
            shelf.querySelectorAll('[data-kept]').forEach(b => b.addEventListener('click', () => {
              const c = mine.colors[Number(b.dataset.kept)];
              if (!c) return;
              drops = Object.assign({}, c.drops);
              history = [];
              setBowl(bowl, M().paint(drops));
              show();
              talk(LINES.keptColor(c.words, c.drops));
            }));
          };
          const speakSoon = () => { clearTimeout(named); named = later(() => { const hex = M().paint(drops); if (hex) talk(LINES.youMade(M().nameOf(hex))); }, ms(1100)); };
          round.querySelectorAll('[data-pot]').forEach(el => el.addEventListener('click', () => {
            if (!live()) return;
            const p = el.dataset.pot;
            if (M().total(drops) >= 60) return;
            const before = M().paint(drops) || '#e9e5dc';
            drops[p] = (drops[p] || 0) + 1;
            history.push(p);
            ctx.pop();
            pourDrop(round, el, bowl, M().paint({ [p]: 1 }));
            const after = M().paint(drops);
            later(() => mixBowl(bowl, [before, M().paint({ [p]: 1 })], after, true), ms(330));
            show();
            speakSoon();
          }));
          round.querySelector('[data-do="undo"]').addEventListener('click', () => {
            if (!history.length) return;
            const p = history.pop();
            drops[p] -= 1;
            if (!drops[p]) delete drops[p];
            setBowl(bowl, M().paint(drops));
            show();
          });
          round.querySelector('[data-do="empty"]').addEventListener('click', () => { drops = {}; history = []; setBowl(bowl, null); show(); talk(SAY.emptied); });
          round.querySelector('[data-do="keep"]').addEventListener('click', () => {
            const hex = M().paint(drops);
            if (!hex) { talk(LINES.tapFirst); return; }
            const low = M().lowest(drops);
            if (!mine.colors.some(c => c.hex === hex)) {
              mine.colors.push({ hex, words: M().nameOf(hex), drops: low });
              const full = mine.colors.length > KEPT_MOST;
              if (full) mine.colors.shift();
              save();
              shelfDraw();
              ctx.sound(true);
              talk(full ? SAY.full : SAY.kept);
            } else talk(SAY.kept);
          });
          show();
          shelfDraw();
          talk(SAY.free);
        } else {
          const on = { red: 0, green: 0, blue: 0 };
          const draw = () => {
            M().LIGHTS.forEach(k => {
              const c = round.querySelector(`.qg-cl-venn circle[data-light="${k}"]`);
              if (c) c.setAttribute('fill', lightFill(k, on[k]));
              const d = round.querySelector(`.qg-cl-dial[data-light="${k}"]`);
              if (d) d.querySelectorAll('.qg-cl-meter i').forEach((m, j) => m.classList.toggle('on', on[k] * 4 >= j + 1 - 0.01));
            });
            const hex = M().light(on), full = M().LIGHTS.every(k => on[k] === 0 || on[k] === 1);
            round.querySelector('.qg-cl-card.yours .qg-cl-card-sw').style.setProperty('--c', hex);
            round.querySelector('.qg-cl-lightname').textContent = full ? M().lightWords(on) : M().nameOf(hex);
          };
          round.querySelectorAll('.qg-cl-dial [data-step]').forEach(b => b.addEventListener('click', () => {
            const k = b.closest('.qg-cl-dial').dataset.light;
            on[k] = Math.max(0, Math.min(1, Math.round((on[k] + 0.25 * Number(b.dataset.step)) * 4) / 4));
            ctx.pop();
            draw();
            clearTimeout(named);
            named = later(() => talk(LINES.lightNamed(round.querySelector('.qg-cl-lightname').textContent)), ms(1100));
          }));
          draw();
          talk(SAY.freeLight);
        }
      }

      intro();
    },
  });

  // =========================================================================================================
  // The Cryptid Quest's challenge: QuestMinis.color(host, o). A chapter asks for a task (o.data.task: mix, shade,
  // wheel, light, rainbow or auto, and data.target, base, want, ask, theme); it is played as one to three of the
  // game's own rounds on the bench, inside a frame of the Quest's own: the round dots and what is asked, a little
  // picture of the story it is set in (data.theme: a faded signpost, the Dream World, the abandoned lab, the deep
  // woods) with the friend of this stop, and what the professor says. Every line is written with choices, and said
  // through o.vary where the Quest gives one. Nobody is ever stuck: after two misses what is right glows. Resolves
  // { done: true, first, tries, score (10 to 100), made (the color, as hex) }, or { done: false } once the player
  // has left (o.alive() false, or the box taken away).
  // =========================================================================================================
  /** A little picture of the story the challenge is set in; what is painted at the end has class qm-color-paintme. */
  function themeArt(theme) {
    const svg = inner => `<svg viewBox="0 0 640 100" class="qm-color-art" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inner}</svg>`;
    const sky = (a, b) => `<defs><linearGradient id="qm-color-sky-${theme}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="640" height="100" fill="url(#qm-color-sky-${theme})"/>`;
    const tree = (x, h, c) => `<path d="M${x} ${100 - h} L${x - 20} ${100 - h * 0.34} L${x + 20} ${100 - h * 0.34} Z" fill="${c}"/><rect x="${x - 4}" y="${100 - h * 0.35}" width="8" height="${h * 0.35}" fill="#5b3d22"/>`;
    switch (theme) {
      case 'sign': return svg(`${sky('#9fd3ef', '#d9f0e0')}${tree(40, 86, '#2f7d4a')}${tree(96, 64, '#3b8f55')}${tree(520, 80, '#2b6e40')}
        <rect y="88" width="640" height="12" fill="#6aa84f"/><rect x="292" y="30" width="10" height="64" rx="3" fill="#7a5230"/>
        <path class="qm-color-paintme" d="M226 20 L352 20 L372 36 L352 52 L226 52 Z" fill="#cfc8bb" stroke="#6b5a45" stroke-width="3" stroke-linejoin="round"/>
        <path d="M242 36 L320 36" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.7"/>`);
      case 'dream': return svg(`${sky('#2b2257', '#6f5aa8')}
        ${[[30, 14], [90, 30], [150, 10], [230, 24], [310, 12], [380, 28], [440, 14]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="#fff8d6"/>`).join('')}
        <circle cx="490" cy="24" r="11" fill="#fff3c4"/><path d="M0 84 Q120 66 240 82 T480 78 T640 80 L640 100 L0 100 Z" fill="#9a94a8"/>
        ${[60, 120, 180, 250, 320, 390, 450].map((x, i) => `<line x1="${x}" y1="98" x2="${x}" y2="${80 - (i % 2) * 8}" stroke="#7d788a" stroke-width="3"/><circle class="qm-color-paintme" cx="${x}" cy="${76 - (i % 2) * 8}" r="9" fill="#c9c5d1"/>`).join('')}`);
      case 'lab': return svg(`${sky('#3a4250', '#59606b')}<rect y="74" width="640" height="26" fill="#4b3a2a"/><rect y="70" width="640" height="6" fill="#6b5640"/>
        <rect x="40" y="40" width="150" height="5" fill="#2f3540"/>${[60, 96, 132, 168].map((x, i) => `<rect x="${x - 8}" y="${40 - (22 + (i % 2) * 6)}" width="16" height="${22 + (i % 2) * 6}" rx="4" fill="${['#8fa3b1', '#a9b4bf', '#94a0aa', '#b3bcc4'][i]}" opacity="0.85"/>`).join('')}
        <path d="M296 18 L316 18 L316 38 L344 68 L268 68 L296 38 Z" fill="rgba(220,235,245,0.35)" stroke="#d7e2ea" stroke-width="3" stroke-linejoin="round"/>
        <path class="qm-color-paintme" d="M287 48 L325 48 L342 66 L270 66 Z" fill="#8d949b"/><circle cx="304" cy="42" r="3" fill="#d7e2ea"/><circle cx="312" cy="32" r="2" fill="#d7e2ea"/>
        <rect x="400" y="46" width="70" height="24" rx="4" fill="#2f3540"/><circle cx="416" cy="58" r="5" fill="#5bd16b"/><circle cx="434" cy="58" r="5" fill="#e0b43a"/>`);
      case 'hike': return svg(`${sky('#bfe3c6', '#e9f3d8')}${tree(40, 90, '#2f6b3f')}${tree(100, 74, '#3a7a4a')}${tree(170, 84, '#2f6b3f')}${tree(470, 88, '#2b6139')}
        <path d="M200 100 Q300 74 420 100 Z" fill="#c8b28a"/><rect x="296" y="6" width="34" height="94" rx="6" fill="#6b4a2e"/>
        <rect class="qm-color-paintme" x="303" y="30" width="20" height="28" rx="2" fill="#bdb3a3" stroke="#4f3720" stroke-width="2"/>`);
      default: return svg(`${sky('#f6f1e6', '#efe6d4')}<rect y="80" width="640" height="20" fill="#d9c9a8"/>
        ${[['#FF0000', 80], ['#FFFF00', 126], ['#2A5F99', 172]].map(([c, x]) => `<path d="M${x - 16} 52 L${x - 13} 80 L${x + 13} 80 L${x + 16} 52 Z" fill="#fcfcfb" stroke="#8b8577" stroke-width="2"/><ellipse cx="${x}" cy="52" rx="16" ry="5" fill="${c}" stroke="#8b8577" stroke-width="2"/>`).join('')}
        ${M().SIX.map((id, i) => `<path d="M${270 - (46 - i * 6)} 80 A${46 - i * 6} ${46 - i * 6} 0 0 1 ${270 + (46 - i * 6)} 80" fill="none" stroke="${M().wheelOf(id).hex}" stroke-width="5"/>`).join('')}
        <circle class="qm-color-paintme" cx="400" cy="56" r="24" fill="#e9e5dc" stroke="#9a9384" stroke-width="3"/>`);
    }
  }

  function questColor(host, o) {
    o = o || {};
    const C = M();
    const rng = typeof o.rng === 'function' ? o.rng : Math.random;
    const L = Math.max(3, Math.min(14, Math.round(Number(o.level) || 7))), little = L <= 5;
    const data = o.data && typeof o.data === 'object' ? o.data : {};
    const theme = C.QUEST.themes.includes(data.theme) ? data.theme : 'none';
    const vary = text => {
      try { if (typeof o.vary === 'function') { const v = o.vary(text); if (typeof v === 'string' && v) return v; } } catch (e) { /* our own choosing, then */ }
      return C.varyPick(text, rng);
    };
    const timers = new Set();
    let over = false, settleAll = null, failAll = null, asked = '';
    const live = () => !over && host.isConnected && (typeof o.alive !== 'function' || !!o.alive());
    const later = (fn, t) => { const id = setTimeout(() => { timers.delete(id); if (live()) fn(); }, t); timers.add(id); return id; };
    let watch = 0;
    const finish = result => {
      if (over) return;
      over = true;
      clearInterval(watch);
      timers.forEach(id => clearTimeout(id));
      timers.clear();
      if (Lab.now && Lab.now.quest) Lab.now = null;
      settleAll(result);
    };
    const sound = right => { try { if (typeof o.sound === 'function') o.sound(right); } catch (e) { /* silent */ } };
    const pop = () => { try { if (typeof o.pop === 'function') o.pop(); } catch (e) { /* silent */ } };
    const ahead = list => { try { if (typeof o.ahead === 'function') o.ahead(list.filter(x => typeof x === 'string' && x)); } catch (e) { /* made when said */ } };
    const rounds = C.questRounds(data, L, rng);

    host.innerHTML = `
      <div class="qm-color qm-color-${theme}${little ? ' little' : ''}">
        <div class="qm-color-top">
          <div class="qm-color-dots" aria-hidden="true">${rounds.map(() => '<i></i>').join('')}</div>
          <div class="qm-color-ask"><span class="qm-color-chip" aria-hidden="true">🌈</span><b></b></div>
          <button type="button" class="qm-color-again" aria-label="Say it again">🔊</button>
        </div>
        <div class="qm-color-strip">${themeArt(theme)}<canvas class="qm-color-friend" aria-hidden="true"></canvas></div>
        <div class="qm-color-play"></div>
        <div class="qm-color-say" aria-live="polite"></div>
        <div class="qm-color-title">${esc(C.QUEST.title)}</div>
      </div>`;
    const root = host.querySelector('.qm-color'), play = root.querySelector('.qm-color-play'), line = root.querySelector('.qm-color-say');
    const say = text => {
      line.textContent = text;
      if (!text || typeof o.say !== 'function') return Promise.resolve(true);
      try { return Promise.resolve(o.say(text)).catch(() => false); } catch (e) { return Promise.resolve(false); }
    };
    /** Said and shown; with the voice off there is still time to read it. Never waits more than `most`. */
    const tell = async (text, least, most) => {
      if (!live()) return false;
      const began = Date.now();
      const said = await Promise.race([say(text), wait(most || 9000).then(() => false)]);
      const left = (least || 0) - (Date.now() - began);
      if (left > 0 && live()) await wait(left);
      return said;
    };
    const setAsk = text => { asked = text; root.querySelector('.qm-color-ask b').textContent = text; };
    const dots = at => root.querySelectorAll('.qm-color-dots i').forEach((d, j) => { d.className = j < at ? 'done' : (j === at ? 'here' : ''); });
    root.querySelector('.qm-color-again').addEventListener('click', () => { if (asked && live()) { pop(); say(asked); } });

    // the friend of this stop, beside the picture
    const friendCanvas = root.querySelector('.qm-color-friend');
    const drawFriend = () => {
      const F = window.CryptidFriends;
      if (!o.friend || !F || !F.byId || !F.byId(o.friend)) { friendCanvas.hidden = true; return; }
      const box = friendCanvas.getBoundingClientRect(), k = Math.min(2, window.devicePixelRatio || 1);
      if (!(box.width > 0 && box.height > 0)) return;
      friendCanvas.width = Math.round(box.width * k); friendCanvas.height = Math.round(box.height * k);
      const c = friendCanvas.getContext('2d');
      c.clearRect(0, 0, friendCanvas.width, friendCanvas.height);
      try { F.draw(c, o.friend, friendCanvas.width / 2, friendCanvas.height * 0.97, friendCanvas.height * 0.9, 0, 'portrait'); } catch (e) { friendCanvas.hidden = true; }
    };
    later(drawFriend, 30);

    const B = bench({
      level: L, little, once: false, disableWrong: true, helpAt: 2, endAt: { pour: 5, drops: 4, torch: 4 }, counting: false,
      pop, sound, mark: () => {}, later: (fn, t) => later(fn, t),
      helpLine: kind => ({ pots: C.QUEST.helpPots, lights: C.QUEST.helpLights, side: C.QUEST.helpSide, pot: C.QUEST.helpPot, next: C.QUEST.helpNext })[kind] || C.QUEST.help,
    });

    /** One round: resolves { first, helped, tries, made }, or null once the player has left. */
    const playRound = spec => new Promise(resolve => {
      const R = { tries: 0, done: false, busy: false, helped: false, made: null };
      const said = { ask: vary(C.questLine(spec.ask, 'ask')), praise: vary(C.questLine(spec.praise, 'praise')), miss: vary(C.questLine(spec.miss, 'miss')) };
      ahead([said.ask, said.praise, said.miss]);
      play.innerHTML = `<div class="qg-cl qg-cl-in-quest qg-cl-v-${spec.view}${little ? ' little' : ''}" data-kind="${spec.kind}">
        <div class="qg-cl-bench${spec.view === 'torch' ? ' dark' : ''}">${B.body(spec)}</div></div>`;
      const round = play.querySelector('.qg-cl');
      Lab.now = spec;
      setAsk(said.ask);
      const ctl = {
        R, live,
        talk: (text, opts) => {
          if (!live() || !text) return Promise.resolve(false);
          const tone = opts && typeof opts === 'object' ? opts.tone : null;
          const out = tone === 'help' ? vary(text) : vary(C.questLine(text, tone || 'plain'));
          if (tone === 'ask') setAsk(out);
          return say(out);
        },
        settle: async right => {
          if (R.done || !live()) return;
          R.done = true;
          sound(right);
          round.classList.add('answered');
          round.querySelectorAll('.qg-cl-hide').forEach(x => x.remove());
          await tell(right ? said.praise : said.miss, ms(1500));
          if (!live()) { resolve(null); return; }
          resolve({ first: right && R.tries === 0, helped: R.helped || !right, tries: R.tries, made: R.made || (spec.target && spec.target.hex) || null });
        },
      };
      try { B.wire[spec.view](round, spec, ctl, setAsk); } catch (e) { if (failAll) failAll(e); return; }
      if (spec.view !== 'sort') say(said.ask);
    });

    const run = async () => {
      const intro = vary(C.QUEST.intro[theme]), outro = vary(C.QUEST.done[theme]);
      ahead([intro, outro]);
      setAsk(intro);
      await tell(intro, ms(1400));
      let points = 0, first = true, tries = 0, made = null;
      for (let i = 0; i < rounds.length; i++) {
        if (!live()) return;
        dots(i);
        const got = await playRound(rounds[i]);
        if (!got || !live()) return;
        tries += 1 + got.tries;
        if (!got.first) first = false;
        points += got.first ? 1 : (got.helped ? 0.25 : 0.5);
        if (got.made) made = got.made;
        await wait(ms(250));
      }
      if (!live()) return;
      dots(rounds.length);
      made = made || '#FFFFFF';
      root.querySelectorAll('.qm-color-paintme').forEach(el => el.setAttribute('fill', made));
      root.classList.add('painted');
      if (o.friend && typeof o.voice === 'function') { try { o.voice(o.friend, vary(C.QUEST.cheer)); } catch (e) { /* the professor speaks for them */ } }
      setAsk(outro);
      await tell(outro, ms(1600));
      if (!live()) return;
      finish({ done: true, first, tries, score: Math.max(10, Math.min(100, Math.round(100 * points / rounds.length))), made });
    };
    return new Promise((resolve, reject) => {
      settleAll = resolve;
      failAll = err => { if (over) return; over = true; clearInterval(watch); timers.forEach(id => clearTimeout(id)); timers.clear(); reject(err); };
      watch = setInterval(() => { if (!over && !live()) finish({ done: false }); }, 300);
      run().catch(err => failAll(err));
    });
  }

  if (typeof window !== 'undefined') {
    window.QuestMinis = window.QuestMinis || {};
    window.QuestMinis.color = questColor;
    window.ColorLab = Object.assign(Lab, { bench, art: { potArt, inkArt, splatArt, wheelArt, vennArt, rainbowArt, stareArt, quizArt, themeArt } });
  }
})();
