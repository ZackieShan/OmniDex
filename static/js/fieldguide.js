/* OmniDex fieldguide.js: Field Guide on the games' screen, a field journal of living things, rocks and
 * metals. What it knows and asks is in fieldbook.js; this file draws it and runs the rounds.
 *
 * The art is drawn here, as SVG: every rock (each always looks the same: its own speckles, layers,
 * bubbles or bands), the minerals of the Mohs scale, the metals and nuggets, teeth, and the few living
 * things the tablet has no picture for (a polar bear, a seal, a hawk, a heron, a tadpole, algae ...).
 *
 * Hands on: pan for gold (draw circles on the pan), crack a geode (tap it with the hammer), drop rocks in
 * the water, try the magnet, rub nuggets on a streak tile, sort animals and rocks into baskets by dragging
 * (or a tap and a tap), and lay a food chain card by card. What has been found is taped into the
 * player's journal, kept on this screen (localStorage quiz_fieldguide).
 */
/* global QuizDex */
(function () {
  'use strict';
  const B = (typeof window !== 'undefined' && window.FieldBook) || null;
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const NUMBERS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

  // ==========================================================================================
  // The art
  // ==========================================================================================
  const Art = (function () {
    let uid = 0;
    const nid = p => 'fg' + p + (++uid).toString(36);
    const f = n => String(Math.round(n * 10) / 10);
    /** A little random that is always the same for the same name: a rock looks the same every time. */
    function seeded(text) {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      if (!h) h = 1;
      return () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return (h % 1000003) / 1000003; };
    }
    const svg = (w, h, body, label) => `<svg class="qg-fg-art" viewBox="0 0 ${w} ${h}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${body}</svg>`;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    function around(R, cx, cy, rx, ry, n, j) {
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (R() - 0.5) * (Math.PI / n), k = 1 - j / 2 + R() * j;
        pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
      }
      return pts;
    }
    function smooth(pts) {
      const n = pts.length, m0 = mid(pts[n - 1], pts[0]);
      let d = `M${f(m0[0])} ${f(m0[1])}`;
      for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); d += ` Q${f(pts[i][0])} ${f(pts[i][1])} ${f(m[0])} ${f(m[1])}`; }
      return d + 'Z';
    }
    const sharp = pts => 'M' + pts.map(p => f(p[0]) + ' ' + f(p[1])).join(' L') + 'Z';
    const shadow = (cx, cy, rx) => `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(rx * 0.13)}" fill="#000" opacity=".16"/>`;
    const star = (x, y, s, fill, cls) => `<path${cls ? ` class="${cls}"` : ''} d="M${f(x)} ${f(y - s)} L${f(x + s * 0.28)} ${f(y - s * 0.28)} L${f(x + s)} ${f(y)} L${f(x + s * 0.28)} ${f(y + s * 0.28)} L${f(x)} ${f(y + s)} L${f(x - s * 0.28)} ${f(y + s * 0.28)} L${f(x - s)} ${f(y)} L${f(x - s * 0.28)} ${f(y - s * 0.28)}Z" fill="${fill || '#fff'}"/>`;
    // a solid drawn as flat faces: [[points], fill], each with an edge
    const faces = (list, edge) => list.map(([pts, fill]) => `<path d="M${pts.map(p => p.join(' ')).join(' L')}Z" fill="${fill}" stroke="${edge}" stroke-width="1.2" stroke-linejoin="round"/>`).join('');

    // ---- rocks ----
    const ROCK_LOOK = {
      pumice: ['#dcd6c8', '#a39b8a', 'smooth'], obsidian: ['#17171c', '#000000', 'sharp'], granite: ['#cdb6aa', '#8b7a71', 'smooth'],
      basalt: ['#55585e', '#33363a', 'smooth'], sandstone: ['#d8ab72', '#a47a45', 'smooth'], limestone: ['#dbd5c3', '#a59d87', 'smooth'],
      chalk: ['#f6f4ec', '#cbc6b6', 'smooth'], shale: ['#5c5751', '#3a3732', 'flat'], coal: ['#1e1e22', '#000000', 'sharp'],
      marble: ['#f2f1ec', '#b5b8be', 'smooth'], slate: ['#4f5967', '#303742', 'flat'], quartzite: ['#ecdcd3', '#b5a093', 'smooth'],
      gneiss: ['#e7e1d9', '#8a827d', 'smooth'],
    };
    function rock(id) {
      const look = ROCK_LOOK[id] || ROCK_LOOK.granite, R = seeded('rock:' + id), clip = nid('c'), glow = nid('g');
      const pts = look[2] === 'flat' ? around(R, 60, 54, 52, 26, 8, 0.2) : (look[2] === 'sharp' ? around(R, 60, 50, 50, 36, 8, 0.34) : around(R, 60, 50, 50, 35, 11, 0.24));
      const outline = look[2] === 'smooth' ? smooth(pts) : sharp(pts);
      const low = Math.max.apply(null, pts.map(p => p[1]));
      const X = () => 6 + R() * 108, Y = () => 10 + R() * 82;
      const pickOf = list => list[Math.floor(R() * list.length)];
      const dots = (n, a, b, colors) => { let s = ''; for (let i = 0; i < n; i++) s += `<circle cx="${f(X())}" cy="${f(Y())}" r="${f(a + R() * (b - a))}" fill="${pickOf(colors)}"/>`; return s; };
      const chips = (n, a, b, colors) => {
        let s = '';
        for (let i = 0; i < n; i++) {
          const x = X(), y = Y(), k = 3 + Math.floor(R() * 2);
          let d = '';
          for (let j = 0; j < k; j++) { const t = (j / k) * Math.PI * 2 + R() * 0.8, r = a + R() * (b - a); d += (j ? ' L' : 'M') + f(x + Math.cos(t) * r) + ' ' + f(y + Math.sin(t) * r); }
          s += `<path d="${d}Z" fill="${pickOf(colors)}"/>`;
        }
        return s;
      };
      let tex = '';
      switch (id) {
        case 'granite': tex = chips(95, 1.4, 3.6, ['#2b2829', '#2b2829', '#3d3738', '#f5f1ea', '#f5f1ea', '#dca08f', '#9b928e']); break;
        case 'basalt': tex = dots(170, 0.45, 1.2, ['#3f4247', '#6d7076', '#4b4e53']); break;
        case 'obsidian':
          tex = '<path d="M20 40 Q44 16 84 24" stroke="#fff" stroke-opacity=".55" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
            '<path d="M30 50 Q50 36 72 40" stroke="#fff" stroke-opacity=".22" stroke-width="2" fill="none" stroke-linecap="round"/>' +
            [0, 1, 2, 3].map(i => `<path d="M${f(58 + i * 3)} ${f(74 - i * 5)} q${f(10 + i * 4)} ${f(-8 - i * 2)} ${f(22 + i * 6)} 0" stroke="#4d4d5c" stroke-width="1.1" fill="none"/>`).join('');
          break;
        case 'pumice':
          for (let i = 0; i < 66; i++) { const x = X(), y = Y(), r = 0.9 + R() * 2.8; tex += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="#a29b8c"/><circle cx="${f(x - r * 0.25)}" cy="${f(y - r * 0.3)}" r="${f(r * 0.55)}" fill="#7d7669" opacity=".75"/>`; }
          break;
        case 'sandstone':
          for (let i = 0; i < 7; i++) { const y = 8 + i * 13 + R() * 3, h = 6 + R() * 5; tex += `<path d="M-4 ${f(y)} C30 ${f(y - 5)} 70 ${f(y + 5)} 124 ${f(y - 3)} L124 ${f(y - 3 + h)} C70 ${f(y + 5 + h)} 30 ${f(y - 5 + h)} -4 ${f(y + h)}Z" fill="${['#c48f52', '#e8c38f', '#cf9c5f'][i % 3]}" opacity=".7"/>`; }
          tex += dots(110, 0.35, 0.85, ['#a5753f', '#f0d4a6']);
          break;
        case 'limestone': {
          tex = dots(60, 0.4, 1.1, ['#c3bba5', '#ece7da']);
          let d = '';
          for (let k = 0; k <= 64; k++) { const t = k / 64 * Math.PI * 4.2, r = 1.4 + t * 1.45; d += (k ? ' L' : 'M') + f(72 + Math.cos(t) * r) + ' ' + f(48 + Math.sin(t) * r * 0.9); }
          tex += `<path d="${d}" fill="none" stroke="#938b75" stroke-width="1.8" stroke-linecap="round"/>`;
          for (let k = 0; k < 14; k++) {
            const t = 1.6 * Math.PI + k / 14 * Math.PI * 2.6, r = 1.4 + t * 1.45;
            tex += `<path d="M${f(72 + Math.cos(t) * r)} ${f(48 + Math.sin(t) * r * 0.9)} L${f(72 + Math.cos(t) * (r - 3.6))} ${f(48 + Math.sin(t) * (r - 3.6) * 0.9)}" stroke="#a69e87" stroke-width=".9"/>`;
          }
          break;
        }
        case 'chalk': tex = dots(70, 0.4, 1.1, ['#e2ded2', '#ffffff', '#eae6db']) + '<path d="M18 64 Q40 72 62 66" stroke="#e3dfd2" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>'; break;
        case 'shale': for (let y = 10, i = 0; y < 98; y += 3.4, i++) tex += `<path d="M-4 ${f(y + 4)} L124 ${f(y - 4)}" stroke="${i % 2 ? '#4a4640' : '#736d65'}" stroke-width="${i % 2 ? 1 : 0.6}"/>`; break;
        case 'coal':
          for (let i = 0; i < 14; i++) { const x = X(), y = Y(); tex += `<path d="M${f(x)} ${f(y)} L${f(x + 6 + R() * 10)} ${f(y + R() * 8 - 4)} L${f(x + R() * 8)} ${f(y + 6 + R() * 8)}Z" fill="${['#2d2d34', '#393941', '#131316', '#26262c'][i % 4]}"/>`; }
          for (let i = 0; i < 9; i++) tex += star(X(), Y(), 1.3 + R() * 1.5, '#ffffff');
          break;
        case 'marble': for (let i = 0; i < 5; i++) { const y = 18 + R() * 64; tex += `<path d="M-4 ${f(y)} C30 ${f(y + R() * 24 - 12)} 70 ${f(y + R() * 24 - 12)} 124 ${f(y + R() * 18 - 9)}" stroke="${i % 2 ? '#c6c9ce' : '#979da6'}" stroke-width="${f(0.7 + R() * 1.2)}" fill="none" opacity=".85"/>`; } break;
        case 'slate': for (let y = 6; y < 112; y += 7) tex += `<path d="M-6 ${f(y + 10)} L126 ${f(y - 8)}" stroke="#3c434e" stroke-width="1.3"/><path d="M-6 ${f(y + 11.4)} L126 ${f(y - 6.6)}" stroke="#727d8b" stroke-width=".7"/>`; break;
        case 'quartzite': tex = dots(220, 0.35, 0.9, ['#ffffff', '#d7c2b5', '#f4e9e2', '#c8ae9f']); break;
        case 'gneiss':
          for (let i = 0; i < 7; i++) { const y = 10 + i * 12 + R() * 3; tex += `<path d="M-6 ${f(y)} C26 ${f(y - 12)} 58 ${f(y + 12)} 126 ${f(y - 5)}" stroke="${i % 2 ? '#c98f7c' : '#2e2a2d'}" stroke-width="${f(i % 2 ? 3 + R() * 2 : 3.5 + R() * 3)}" fill="none"/>`; }
          tex += dots(40, 0.4, 1, ['#2e2a2d', '#ffffff']);
          break;
        default: break;
      }
      const body = `<defs><clipPath id="${clip}"><path d="${outline}"/></clipPath><radialGradient id="${glow}" cx="36%" cy="28%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></radialGradient></defs>` +
        shadow(60, Math.min(96, low + 4), 46) + `<path d="${outline}" fill="${look[0]}"/><g clip-path="url(#${clip})">${tex}<path d="${outline}" fill="url(#${glow})"/></g>` +
        `<path d="${outline}" fill="none" stroke="${look[1]}" stroke-width="1.6" stroke-linejoin="round"/>`;
      return svg(120, 100, body, cap(id));
    }

    // ---- the minerals of the Mohs scale ----
    function mineral(id) {
      let body = '';
      switch (id) {
        case 'talc': {
          const o = smooth(around(seeded('talc'), 50, 56, 36, 24, 10, 0.25));
          body = `<path d="${o}" fill="#dbe7d3" stroke="#a6b69a" stroke-width="1.4"/><path d="M28 50 Q44 40 64 44" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".7"/><path d="M34 64 Q52 58 70 62" stroke="#c4d3b8" stroke-width="2" fill="none"/>`;
          break;
        }
        case 'gypsum': body = faces([[[[30, 84], [40, 22], [48, 20], [42, 86]], '#f4f2ec'], [[[44, 86], [52, 18], [60, 20], [54, 88]], '#e7e3d9'], [[[56, 86], [66, 30], [73, 32], [65, 88]], '#f8f7f2']], '#c3beb0'); break;
        case 'calcite': body = faces([[[[24, 44], [58, 34], [72, 70], [38, 80]], '#f3f0e8'], [[[24, 44], [44, 22], [78, 14], [58, 34]], '#fbfaf6'], [[[58, 34], [78, 14], [88, 52], [72, 70]], '#dcd7cc']], '#b3ad9f'); break;
        case 'fluorite': body = faces([[[[50, 18], [82, 32], [50, 46], [18, 32]], '#caa6ef'], [[[18, 32], [50, 46], [50, 84], [18, 70]], '#9b6fd0'], [[[50, 46], [82, 32], [82, 70], [50, 84]], '#7a50b2']], '#5b3c8a'); break;
        case 'apatite': body = faces([[[[30, 34], [50, 24], [70, 34], [50, 44]], '#93dbd2'], [[[30, 34], [50, 44], [50, 86], [30, 76]], '#58bdb2'], [[[50, 44], [70, 34], [70, 76], [50, 86]], '#3b9087']], '#2a6c65'); break;
        case 'feldspar':
          body = faces([[[[20, 38], [54, 26], [82, 36], [48, 48]], '#f3bba8'], [[[20, 38], [48, 48], [48, 82], [20, 72]], '#e09a84'], [[[48, 48], [82, 36], [82, 70], [48, 82]], '#c77f6a']], '#9b5c4a') +
            '<path d="M30 40 L62 29 M38 44 L70 33" stroke="#d6917c" stroke-width="1.2"/>';
          break;
        case 'quartz':
        case 'topaz': {
          const c = id === 'quartz' ? ['#f4f8fb', '#d9e4ec', '#dfe8ef', '#c6d3dd', '#93a8b8'] : ['#fde3a0', '#f2bf5a', '#f6c766', '#d99a35', '#a8701e'];
          body = faces([[[[36, 50], [50, 56], [50, 88], [36, 82]], c[2]], [[[50, 56], [64, 50], [64, 82], [50, 88]], c[3]], [[[36, 50], [50, 12], [50, 56]], c[0]], [[[50, 12], [64, 50], [50, 56]], c[1]]], c[4]);
          break;
        }
        case 'corundum': body = faces([[[[32, 30], [50, 18], [50, 90], [32, 78]], '#c0707a'], [[[50, 18], [68, 30], [68, 78], [50, 90]], '#94474f'], [[[32, 30], [50, 18], [68, 30], [50, 40]], '#d58d96']], '#6e3239'); break;
        case 'diamond':
          body = faces([[[[20, 40], [34, 24], [66, 24], [80, 40]], '#eaf6fc'], [[[20, 40], [80, 40], [50, 84]], '#cfe8f3']], '#7fa8bd') +
            '<path d="M34 24 L28 40 M50 24 L42 40 L50 84 M50 24 L58 40 L50 84 M66 24 L72 40 M28 40 L50 84 M72 40 L50 84" stroke="#9cc3d6" stroke-width="1" fill="none"/>' + star(70, 22, 6, '#ffffff');
          break;
        default: break;
      }
      return svg(100, 100, shadow(50, 93, 30) + body, cap(id));
    }

    // ---- metals ----
    function metal(id) {
      let body = '';
      if (id === 'gold') {
        const g = nid('n'), R = seeded('gold'), o = smooth(around(R, 50, 54, 34, 25, 9, 0.38));
        body = `<defs><radialGradient id="${g}" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#fff4b8"/><stop offset=".45" stop-color="#f2c43a"/><stop offset="1" stop-color="#ad7a0e"/></radialGradient></defs>` +
          shadow(50, 85, 36) + `<path d="${o}" fill="url(#${g})" stroke="#94680b" stroke-width="1.4"/>` +
          [[40, 62, 4], [60, 48, 3], [55, 66, 2.6], [33, 48, 2.4]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${f(r * 0.7)}" fill="#c48f0e" opacity=".55"/>`).join('') +
          star(40, 40, 6, '#fffbe6') + star(64, 58, 3.5, '#fffbe6');
      } else if (id === 'pyrite') {
        const cube = (x, y, s) => faces([[[[x, y], [x + s, y - s * 0.5], [x + 2 * s, y], [x + s, y + s * 0.5]], '#e9d56a'], [[[x, y], [x + s, y + s * 0.5], [x + s, y + s * 1.5], [x, y + s]], '#bfa535'],
          [[[x + s, y + s * 0.5], [x + 2 * s, y], [x + 2 * s, y + s], [x + s, y + s * 1.5]], '#957f22']], '#6f5e16');
        body = shadow(50, 90, 38) + cube(12, 56, 17) + cube(48, 60, 15) + cube(28, 34, 20) +
          '<path d="M34 34 L54 24 M38 36 L58 26 M42 38 L62 28" stroke="#cdb84c" stroke-width=".9"/>';
      } else if (id === 'copper') {
        let s = '';
        for (let i = 0; i < 6; i++) { const x = 24 + i * 10; s += `<ellipse cx="${x}" cy="52" rx="7" ry="24" fill="none" stroke="#b5612f" stroke-width="5"/><path d="M${x - 5} 36 Q${x - 7} 52 ${x - 5} 66" stroke="#f3aa76" stroke-width="1.5" fill="none"/>`; }
        body = shadow(50, 84, 40) + '<path d="M17 52 L6 70" stroke="#b5612f" stroke-width="5" stroke-linecap="round"/>' + s + '<path d="M81 52 L94 36" stroke="#b5612f" stroke-width="5" stroke-linecap="round"/>';
      } else {
        const t = { silver: ['#f2f4f7', '#cdd3da', '#a9b1bb', '#7e8792', 'Ag'], platinum: ['#f5f7f9', '#dde2e7', '#c3cad1', '#8b949c', 'Pt'], iron: ['#878c93', '#62676e', '#4b4f55', '#2f3237', 'Fe'] }[id] || ['#ccc', '#aaa', '#888', '#666', ''];
        body = shadow(52, 84, 40) + faces([[[[16, 48], [58, 32], [88, 44], [46, 60]], t[0]], [[[16, 48], [46, 60], [46, 80], [16, 68]], t[1]], [[[46, 60], [88, 44], [88, 64], [46, 80]], t[2]]], t[3]) +
          `<path d="M24 48 L56 36" stroke="#fff" stroke-opacity=".7" stroke-width="2.2" stroke-linecap="round"/><text x="50" y="50" text-anchor="middle" font-size="10" font-weight="700" font-family="system-ui, sans-serif" fill="${t[3]}" opacity=".7">${t[4]}</text>` +
          (id === 'iron' ? '<ellipse cx="30" cy="64" rx="5" ry="3.4" fill="#9b4f22" opacity=".85"/><ellipse cx="66" cy="64" rx="6" ry="3" fill="#a5582a" opacity=".8"/><ellipse cx="72" cy="46" rx="4" ry="2.2" fill="#9b4f22" opacity=".7"/>' : '');
      }
      return svg(100, 100, body, cap(id));
    }

    // ---- living things the tablet has no picture of, and the rest ----
    function draw(key) {
      switch (key) {
        case 'polarbear':
          return svg(100, 100, '<ellipse cx="50" cy="88" rx="44" ry="7" fill="#d7eef8"/>' +
            '<rect x="22" y="60" width="11" height="26" rx="5" fill="#e6e2d6"/><rect x="66" y="60" width="11" height="26" rx="5" fill="#e6e2d6"/>' +
            '<rect x="35" y="62" width="11" height="24" rx="5" fill="#f4f1ea" stroke="#c4bfb1"/><rect x="56" y="62" width="11" height="24" rx="5" fill="#f4f1ea" stroke="#c4bfb1"/>' +
            '<ellipse cx="48" cy="56" rx="32" ry="17" fill="#f6f3ec" stroke="#c4bfb1" stroke-width="1.5"/>' +
            '<circle cx="78" cy="38" r="3.6" fill="#f6f3ec" stroke="#c4bfb1" stroke-width="1.2"/><ellipse cx="82" cy="46" rx="12" ry="10" fill="#f6f3ec" stroke="#c4bfb1" stroke-width="1.5"/>' +
            '<ellipse cx="92" cy="49" rx="6" ry="5" fill="#f6f3ec" stroke="#c4bfb1" stroke-width="1.2"/><circle cx="96.5" cy="48" r="2.2" fill="#1d1d1f"/><circle cx="84" cy="43" r="1.7" fill="#1d1d1f"/>', 'Polar bear');
        case 'seal':
          return svg(100, 100, '<ellipse cx="52" cy="80" rx="44" ry="6" fill="#d7eef8"/>' +
            '<path d="M16 58 C16 44 34 40 50 44 C66 47 78 54 86 62 L96 56 L94 72 L84 68 C74 76 58 78 42 76 C26 74 16 70 16 58Z" fill="#8f9ba5" stroke="#66717a" stroke-width="1.5"/>' +
            '<circle cx="22" cy="54" r="12" fill="#8f9ba5" stroke="#66717a" stroke-width="1.5"/><circle cx="18" cy="51" r="2.8" fill="#18191b"/><circle cx="17.2" cy="50.2" r=".9" fill="#fff"/>' +
            '<ellipse cx="11" cy="58" rx="3" ry="2.2" fill="#3e4348"/><path d="M12 60 L2 58 M12 61 L3 63 M13 62 L5 67" stroke="#55606a" stroke-width=".8"/>' +
            '<path d="M40 70 Q44 82 54 78" stroke="#66717a" stroke-width="5" stroke-linecap="round" fill="none"/>' +
            '<ellipse cx="48" cy="54" rx="3" ry="2" fill="#76828c"/><ellipse cx="62" cy="60" rx="2.6" ry="1.8" fill="#76828c"/><ellipse cx="34" cy="60" rx="2.2" ry="1.6" fill="#76828c"/>', 'Seal');
        case 'hawk':
          return svg(100, 100, '<rect x="8" y="82" width="84" height="6" rx="3" fill="#6d4c2f"/>' +
            '<path d="M60 60 L80 86 L66 88 L54 66Z" fill="#b5532a" stroke="#7a3a1d" stroke-width="1.2"/>' +
            '<ellipse cx="54" cy="54" rx="17" ry="25" fill="#8b5e3c" stroke="#5c3d26" stroke-width="1.2"/>' +
            '<ellipse cx="49" cy="58" rx="10" ry="17" fill="#f1e3cf"/><path d="M44 52 q2 2 4 0 M50 58 q2 2 4 0 M44 64 q2 2 4 0 M50 70 q2 2 4 0" stroke="#9a6a44" stroke-width="1.2" fill="none"/>' +
            '<path d="M58 38 Q76 52 66 80 Q60 60 56 44Z" fill="#6b4529"/>' +
            '<circle cx="46" cy="27" r="11" fill="#8b5e3c" stroke="#5c3d26" stroke-width="1.2"/><path d="M40 30 Q44 36 50 34" fill="#f1e3cf"/>' +
            '<path d="M36 26 L28 30 Q30 35 35 33 L37 31Z" fill="#3a3a3a"/><path d="M36 25 L39 24 L39 30 L36 31Z" fill="#f0c419"/>' +
            '<circle cx="43" cy="25" r="2.6" fill="#f5d76e"/><circle cx="43" cy="25" r="1.5" fill="#2b1a0c"/>' +
            '<path d="M47 78 L45 84 M52 78 L52 84" stroke="#e8b923" stroke-width="2.6" stroke-linecap="round"/>', 'Hawk');
        case 'heron':
          return svg(100, 100, '<ellipse cx="54" cy="90" rx="40" ry="6" fill="#bfe3f2"/>' +
            '<path d="M56 60 L52 90 M64 60 L66 90" stroke="#b59e52" stroke-width="2.6" stroke-linecap="round"/>' +
            '<ellipse cx="62" cy="52" rx="19" ry="11" fill="#9fb1c0" stroke="#6f8292" stroke-width="1.2" transform="rotate(-18 62 52)"/>' +
            '<path d="M76 46 L90 54 L76 52Z" fill="#8fa1b1"/>' +
            '<path d="M50 46 C42 40 50 30 42 22" stroke="#d6dde4" stroke-width="7" stroke-linecap="round" fill="none"/>' +
            '<ellipse cx="40" cy="20" rx="7" ry="5.5" fill="#eef2f5" stroke="#9fb1c0"/><path d="M42 16 L56 14 L44 19Z" fill="#26282b"/>' +
            '<path d="M34 19 L12 22 L34 23Z" fill="#e3b23c" stroke="#b38a24" stroke-width=".8"/><circle cx="38.5" cy="19" r="1.3" fill="#1d1d1f"/>', 'Heron');
        case 'tadpole': {
          const one = (x, y, s) => `<path d="M${x + 8 * s} ${y} C${x + 18 * s} ${y - 6 * s} ${x + 26 * s} ${y + 6 * s} ${x + 38 * s} ${y - 2 * s} C${x + 26 * s} ${y + 10 * s} ${x + 18 * s} ${y + 4 * s} ${x + 8 * s} ${y + 6 * s}Z" fill="#55634a"/>` +
            `<ellipse cx="${x}" cy="${y + 2 * s}" rx="${10 * s}" ry="${8 * s}" fill="#3d4a33"/><circle cx="${x - 4 * s}" cy="${y}" r="${1.8 * s}" fill="#fff"/><circle cx="${x - 4.4 * s}" cy="${y}" r="${0.9 * s}" fill="#111"/>`;
          return svg(100, 100, '<circle cx="50" cy="50" r="44" fill="#d9eef3"/>' + one(26, 38, 1.1) + one(46, 66, 0.9), 'Tadpole');
        }
        case 'algae': {
          let s = '<circle cx="50" cy="50" r="44" fill="#d9eef3"/>';
          [[26, '#4f9a4a'], [42, '#62ad55'], [58, '#4f9a4a'], [74, '#3f8a3d']].forEach(([x, c], i) => { s += `<path d="M${x} 90 C${x - 8} 74 ${x + 8} 62 ${x} 48 C${x - 6} 38 ${x + 6} 28 ${x + (i % 2 ? 4 : -4)} 18" stroke="${c}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`; });
          [[20, 40], [34, 26], [66, 30], [80, 46], [30, 62], [70, 66], [52, 20], [84, 62]].forEach(([x, y]) => { s += `<circle cx="${x}" cy="${y}" r="3" fill="#6dbb63" stroke="#4f9a4a" stroke-width=".8"/>`; });
          return svg(100, 100, s, 'Algae');
        }
        case 'grass': {
          let s = '';
          [[30, 20, '#3d9446'], [38, 10, '#4caf50'], [46, 18, '#66bb6a'], [52, 6, '#43a047'], [58, 14, '#388e3c'], [66, 8, '#5cb860'], [72, 22, '#4caf50'], [44, 30, '#2e7d32']].forEach(([x, top, c], i) => {
            const lean = (i % 2 ? 1 : -1) * (6 + i);
            s += `<path d="M${x - 4} 90 Q${x + lean / 2} 55 ${x + lean} ${top + 8} Q${x + lean / 2 + 2} 56 ${x + 4} 90Z" fill="${c}"/>`;
          });
          return svg(100, 100, shadow(52, 90, 30) + s, 'Grass');
        }
        case 'acorn':
          return svg(100, 100, shadow(50, 92, 22) + '<path d="M50 14 L52 24" stroke="#6b4a2a" stroke-width="4" stroke-linecap="round"/>' +
            '<ellipse cx="50" cy="62" rx="21" ry="26" fill="#c08a46" stroke="#8d6030" stroke-width="1.4"/><ellipse cx="44" cy="58" rx="5" ry="12" fill="#e0b273" opacity=".7"/>' +
            '<path d="M26 42 Q50 14 74 42 Q50 50 26 42Z" fill="#7b5531" stroke="#5e3f22" stroke-width="1.4"/>' +
            '<path d="M34 36 l4 4 M42 30 l4 4 M50 28 l4 4 M58 30 l4 4 M38 42 l4 -4 M46 38 l4 -4 M54 36 l4 -4 M62 38 l4 -4" stroke="#5e3f22" stroke-width="1.2"/>', 'Acorn');
        case 'worm':
          return svg(100, 100, '<rect x="4" y="60" width="92" height="34" rx="8" fill="#8a6545"/><circle cx="20" cy="76" r="2" fill="#6e4f35"/><circle cx="70" cy="84" r="2.6" fill="#6e4f35"/><circle cx="48" cy="88" r="1.6" fill="#6e4f35"/>' +
            '<path d="M14 58 C26 38 40 66 54 50 C66 36 78 52 88 40" stroke="#e59aa6" stroke-width="10" stroke-linecap="round" fill="none"/>' +
            '<path d="M24 48 l2 6 M34 50 l1 6 M44 56 l2 -6 M60 44 l1 6 M70 42 l-1 6 M80 46 l2 -6" stroke="#c77a88" stroke-width="1.4"/>' +
            '<path d="M50 52 C52 50 56 48 58 47" stroke="#d26f80" stroke-width="10" stroke-linecap="round" fill="none"/><circle cx="86" cy="40" r="1.4" fill="#5a2c34"/>', 'Earthworms');
        case 'smallfish': {
          const fish = (x, y, s) => `<path d="M${x + 14 * s} ${y} L${x + 22 * s} ${y - 6 * s} L${x + 22 * s} ${y + 6 * s}Z" fill="#8fa6ba"/><ellipse cx="${x}" cy="${y}" rx="${15 * s}" ry="${7 * s}" fill="#a9bccd" stroke="#6f879c" stroke-width="1"/><circle cx="${x - 8 * s}" cy="${y - 1.5 * s}" r="${1.6 * s}" fill="#1d1d1f"/>`;
          return svg(100, 100, '<circle cx="50" cy="50" r="44" fill="#d9eef3"/>' + fish(32, 36, 1) + fish(62, 50, 0.9) + fish(36, 66, 0.85), 'Small fish');
        }
        case 'bigfish':
          return svg(100, 100, '<circle cx="50" cy="50" r="44" fill="#d9eef3"/>' +
            '<path d="M76 50 L94 34 L90 50 L94 66Z" fill="#2f4f7f"/><path d="M44 30 L56 22 L60 33Z M48 70 L58 78 L60 67Z" fill="#2f4f7f"/>' +
            '<path d="M10 50 C22 32 58 30 78 50 C58 70 22 68 10 50Z" fill="#c9d5e2" stroke="#4f6a8f" stroke-width="1.2"/>' +
            '<path d="M10 50 C22 32 58 30 78 50 C58 46 26 44 10 50Z" fill="#2f4f7f"/>' +
            '<circle cx="66" cy="40" r="1.6" fill="#e8c547"/><circle cx="70" cy="43" r="1.6" fill="#e8c547"/><circle cx="66" cy="58" r="1.6" fill="#e8c547"/><circle cx="70" cy="56" r="1.6" fill="#e8c547"/>' +
            '<circle cx="20" cy="47" r="2.6" fill="#111"/><circle cx="19.3" cy="46.2" r=".8" fill="#fff"/>', 'Big fish');
        case 'layers': {
          let s = '';
          ['#e6d3b0', '#c99a63', '#8d8173', '#d9b07a', '#a8754a', '#e9dcc0'].forEach((c, i) => { s += `<path d="M8 ${20 + i * 12} Q50 ${16 + i * 12} 92 ${21 + i * 12} L92 ${33 + i * 12} Q50 ${28 + i * 12} 8 ${32 + i * 12}Z" fill="${c}"/>`; });
          return svg(100, 100, shadow(50, 94, 42) + '<path d="M8 20 L8 92 L92 92 L92 21 Q76 12 60 18 Q40 10 24 16Z" fill="#cdb48e"/>' + s +
            '<circle cx="66" cy="63" r="5" fill="none" stroke="#6e5b45" stroke-width="1.4"/><circle cx="66" cy="63" r="2.2" fill="none" stroke="#6e5b45" stroke-width="1"/>', 'Layers of rock');
        }
        case 'squeeze':
          return svg(100, 100, '<rect x="32" y="30" width="36" height="36" rx="8" fill="#e7e1d9" stroke="#8a827d" stroke-width="1.4"/>' +
            '<path d="M32 40 C42 34 56 46 68 38 M32 50 C44 44 56 56 68 48 M32 60 C44 54 56 64 68 58" stroke="#2e2a2d" stroke-width="3" fill="none"/>' +
            '<path d="M4 48 L22 48 L22 40 L30 48 L22 56 L22 48" fill="#e0532f" stroke="#e0532f" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M96 48 L78 48 L78 40 L70 48 L78 56 L78 48" fill="#e0532f" stroke="#e0532f" stroke-width="4" stroke-linejoin="round"/>' +
            '<path d="M50 94 C40 88 42 80 48 74 C48 80 54 82 54 76 C60 82 62 90 50 94Z" fill="#ff8a1f"/><path d="M50 92 C46 88 47 84 50 80 C52 84 55 86 50 92Z" fill="#ffd24a"/>', 'Heat and squeezing');
        case 'magma': {
          const g = nid('m');
          return svg(100, 100, `<defs><radialGradient id="${g}" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#fff08a"/><stop offset=".45" stop-color="#ff8a1f"/><stop offset="1" stop-color="#b8260f"/></radialGradient></defs>` +
            `<path d="${smooth(around(seeded('magma'), 50, 52, 40, 34, 10, 0.2))}" fill="url(#${g})"/>` +
            '<path d="M24 44 L36 50 L44 40 M58 66 L66 58 L78 62 M40 70 L48 62" stroke="#5a1a0c" stroke-width="2.4" fill="none" stroke-linecap="round"/>', 'Magma');
        }
        case 'sediment': {
          const R = seeded('sediment');
          let s = '<path d="M6 90 Q50 30 94 90Z" fill="#d6b88f"/>';
          for (let i = 0; i < 80; i++) { const x = 14 + R() * 72, y = 58 + R() * 30; if (Math.abs(x - 50) > (y - 40) * 0.95) continue; s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(R() < 0.15 ? 2.6 : 0.9)}" fill="${['#b8935f', '#8a8580', '#f0dcb8', '#9c7a52'][i % 4]}"/>`; }
          return svg(100, 100, shadow(50, 92, 44) + s, 'Sediment');
        }
        case 'quartz': {
          let s = '<ellipse cx="50" cy="80" rx="40" ry="12" fill="#8c8075"/>';
          [[30, 76, -20, 30], [44, 74, -6, 44], [56, 74, 8, 50], [68, 76, 22, 34], [50, 80, 0, 28]].forEach(([x, y, lean, h]) => {
            const tipX = x + lean * 0.5, tipY = y - h;
            s += `<path d="M${x - 7} ${y} L${f(tipX - 6)} ${f(tipY + 10)} L${f(tipX)} ${f(tipY)} L${f(tipX + 6)} ${f(tipY + 10)} L${x + 7} ${y}Z" fill="#f3eff9" stroke="#b9add0" stroke-width="1.2"/>` +
              `<path d="M${f(tipX)} ${f(tipY)} L${x} ${y}" stroke="#d9d0ea" stroke-width="1"/>`;
          });
          return svg(100, 100, s + star(36, 40, 5) + star(64, 32, 4) + star(52, 56, 3), 'Sparkling quartz');
        }
        case 'nail':
          return svg(100, 100, shadow(50, 88, 34) + '<g transform="rotate(-30 50 50)"><rect x="46" y="16" width="8" height="58" fill="#7d838a" stroke="#4d5258" stroke-width="1.2"/><path d="M46 74 L50 90 L54 74Z" fill="#7d838a" stroke="#4d5258" stroke-width="1.2"/>' +
            '<ellipse cx="50" cy="16" rx="12" ry="4" fill="#959ba2" stroke="#4d5258" stroke-width="1.2"/><path d="M48.5 22 L48.5 70" stroke="#c2c7cd" stroke-width="1.6"/></g>', 'Iron nail');
        default: return '';
      }
    }

    // ---- teeth: a clue to what an animal eats ----
    function jaw(kind) {
      let s = '<rect x="6" y="8" width="108" height="16" rx="8" fill="#e98c9b" stroke="#c96b7b" stroke-width="1.2"/><rect x="6" y="56" width="108" height="16" rx="8" fill="#e98c9b" stroke="#c96b7b" stroke-width="1.2"/>';
      const tooth = d => `<path d="${d}" fill="#fbfaf4" stroke="#b9b5a7" stroke-width="1.1" stroke-linejoin="round"/>`;
      const pointDown = (x, w, h) => tooth(`M${x} 22 L${x + w} 22 L${x + w / 2} ${22 + h}Z`);
      const pointUp = (x, w, h) => tooth(`M${x} 58 L${x + w} 58 L${x + w / 2} ${58 - h}Z`);
      const flatDown = (x, w) => tooth(`M${x} 22 L${x + w} 22 L${x + w} 33 Q${x + w / 2} 36 ${x} 33Z`) + `<path d="M${x + w / 2} 24 L${x + w / 2} 32" stroke="#d4d0c4" stroke-width="1"/>`;
      const flatUp = (x, w) => tooth(`M${x} 58 L${x + w} 58 L${x + w} 47 Q${x + w / 2} 44 ${x} 47Z`) + `<path d="M${x + w / 2} 56 L${x + w / 2} 48" stroke="#d4d0c4" stroke-width="1"/>`;
      if (kind === 'sharp') {
        for (let i = 0; i < 7; i++) s += pointDown(12 + i * 14, 13, i === 1 || i === 5 ? 22 : 13);
        for (let i = 0; i < 6; i++) s += pointUp(19 + i * 14, 13, i === 0 || i === 5 ? 20 : 12);
      } else if (kind === 'flat') {
        s += flatDown(12, 8) + flatDown(21, 8);
        for (let i = 0; i < 5; i++) s += flatDown(32 + i * 16, 15);
        s += flatUp(12, 8) + flatUp(21, 8);
        for (let i = 0; i < 5; i++) s += flatUp(32 + i * 16, 15);
      } else {
        s += flatDown(12, 8) + flatDown(21, 8) + pointDown(30, 12, 18);
        for (let i = 0; i < 4; i++) s += flatDown(44 + i * 17, 16);
        s += flatUp(12, 8) + flatUp(21, 8) + pointUp(30, 12, 16);
        for (let i = 0; i < 4; i++) s += flatUp(44 + i * 17, 16);
      }
      return svg(120, 80, s, { sharp: 'Pointed teeth', flat: 'Flat teeth', mixed: 'Pointed and flat teeth' }[kind]);
    }

    // ---- tracks: one print, pointing up (the way its maker was going), drawn round 0,0 ----
    const toes = (pts, rx, ry) => pts.map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`).join('');
    const claws = (pts, len, ink, w) => pts.map(([x, y]) => { const a = Math.atan2(y + 2, x), dx = Math.cos(a) * len, dy = Math.sin(a) * len; return `<path d="M${f(x + dx * 0.55)} ${f(y + dy * 0.55)} L${f(x + dx * 1.5)} ${f(y + dy * 1.5)}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="round"/>`; }).join('');
    const FRONT = 'front', HIND = 'hind';
    /** The inside of one print: [shape markup, how far it reaches (for the close-up)]. */
    function printOf(animal, part, ink, flags) {
      const run = !!(flags && flags.run);
      switch (animal) {
        case 'deer':
          return '<path d="M-2 -22 C-9 -18 -15 0 -15 10 C-15 19 -9 22 -2 20Z"/><path d="M2 -22 C9 -18 15 0 15 10 C15 19 9 22 2 20Z"/>' +
            (run ? '<ellipse cx="-8" cy="31" rx="3.2" ry="2.6"/><ellipse cx="8" cy="31" rx="3.2" ry="2.6"/>' : '');
        case 'bear': {
          if (part === HIND) {
            const t = [[-15, -22], [-7.5, -26], [0, -27], [7.5, -26], [15, -22]];
            return '<path d="M-14 -8 C-15 -16 15 -16 14 -8 L12 22 C10 31 -10 31 -12 22Z"/>' + toes(t, 3.8, 4.4) + claws(t, 7, ink, 2);
          }
          const t = [[-20, -15], [-10, -21], [0, -23], [10, -21], [20, -15]];
          return '<path d="M-21 -2 C-21 -10 21 -10 21 -2 C22 9 12 16 0 16 C-12 16 -22 9 -21 -2Z"/>' + toes(t, 4.6, 5) + claws(t, 8, ink, 2.2);
        }
        case 'raccoon': {
          const palm = part === HIND ? '<path d="M-8 -2 C-10 -9 10 -9 8 -2 L6 18 C5 23 -5 23 -6 18Z"/>' : '<path d="M-9 2 C-11 -6 11 -6 9 2 C8 9 -8 9 -9 2Z"/>';
          return palm + [-64, -32, 0, 32, 64].map(a => `<ellipse cx="0" cy="-16" rx="2.9" ry="7.2" transform="rotate(${a} 0 -3)"/>`).join('');
        }
        case 'rabbit':
          return part === HIND ? '<path d="M-7.5 -14 C-8.5 -25 8.5 -25 7.5 -14 L4.5 13 C4 19.5 -4 19.5 -4.5 13Z"/>' : '<ellipse cx="0" cy="0" rx="5" ry="6.5"/>';
        case 'fox':
          return toes([[-5.5, -14], [5.5, -14]], 3.6, 4.8) + toes([[-12, -3], [12, -3]], 3.2, 4.2) + '<path d="M-8 6 L0 2.5 L8 6 L7 13 L0 15.5 L-7 13Z"/>' +
            '<circle cx="-5.5" cy="-21.5" r="1.3"/><circle cx="5.5" cy="-21.5" r="1.3"/>';
        case 'bird':
          return `<path d="M0 6 L-9 -14 M0 6 L0 -18 M0 6 L9 -14 M0 6 L0 17" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`;
        case 'duck':
          return '<path d="M0 10 L-15 -12 Q-7.5 -7 0 -17 Q7.5 -7 15 -12Z" opacity=".75"/>' +
            `<path d="M0 10 L-15 -12 M0 10 L0 -17 M0 10 L15 -12 M0 10 L-1.5 16" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>`;
        case 'frog': {
          const tips = part === HIND ? [[-14, -10], [-8, -18], [0, -22], [8, -18], [14, -10]] : [[-7, -6], [-2.5, -9], [2.5, -9], [7, -6]];
          const from = part === HIND ? [0, 12] : [0, 4];
          return (part === HIND ? '<ellipse cx="0" cy="12" rx="4" ry="5"/>' : '<ellipse cx="0" cy="4" rx="3" ry="3.4"/>') +
            `<path d="${tips.map(([x, y]) => `M${from[0]} ${from[1]} L${x} ${y}`).join(' ')}" fill="none" stroke="${ink}" stroke-width="${part === HIND ? 2.4 : 2}" stroke-linecap="round"/>` +
            tips.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${part === HIND ? 1.9 : 1.5}"/>`).join('');
        }
        case 'skunk': {
          if (part === HIND) {
            const t = [[-9, -16], [-4.5, -18.5], [0, -19.5], [4.5, -18.5], [9, -16]];
            return '<path d="M-8 -6 C-9 -12 9 -12 8 -6 L7 14 C6 19 -6 19 -7 14Z"/>' + toes(t, 2.2, 2.8) + claws(t, 4, ink, 1.4);
          }
          const t = [[-11, -10], [-5.5, -13], [0, -14], [5.5, -13], [11, -10]];
          return '<path d="M-10 0 C-11 -6 11 -6 10 0 C10 7 -10 7 -10 0Z"/>' + toes(t, 2.4, 3) + claws(t, 9, ink, 1.6);
        }
        default: {                                                  // a giant's: a foot much like a person's, very big (a right foot; a left is mirrored)
          return '<path d="M-11 -12 C-15 -2 -13 12 -10 22 C-8 30 7 30 9 22 C12 10 13 -4 10 -12 C7 -20 -8 -20 -11 -12Z"/>' +
            '<ellipse cx="-6" cy="-25" rx="4.6" ry="5.6"/><ellipse cx="1.5" cy="-27" rx="3.2" ry="3.8"/><ellipse cx="6.5" cy="-25" rx="2.8" ry="3.3"/><ellipse cx="10.5" cy="-21.5" rx="2.4" ry="2.9"/><ellipse cx="13" cy="-17" rx="2.1" ry="2.5"/>';
        }
      }
    }
    const GROUND_INK = { soil: ['#4f3a28', '#a3835f', '#8a6b4c'], mud: ['#3b2b1d', '#8d6d4f', '#6f5a45'], snow: ['#8fa6bd', '#ffffff', '#eef3f8'], sand: ['#8f6c40', '#efd9ad', '#dfc496'] };
    /** One print alone, upright, as a picture (the close-up through the hand lens). */
    const LENS = { bear: [1.25, 10], raccoon: [1.7, 7], fox: [1.7, 4], frog: [1.7, 3.5], skunk: [1.7, 10], giant: [1.25, 0], rabbit: [1.7, 2.5], deer: [1.7, 1] };
    function track(id) {
      const [animal, part] = String(id).split('.');
      const ink = GROUND_INK.soil, [k, down] = LENS[animal] || [1.7, 0];
      const body = printOf(animal, part === 'hind' || (!part && ['rabbit', 'frog'].includes(animal)) ? HIND : FRONT, ink[0]);
      return svg(100, 100, `<circle cx="50" cy="50" r="46" fill="${ink[2]}"/>` +
        `<g transform="translate(50 ${f(50 + down * k)}) scale(${k})" fill="${ink[0]}" stroke="${ink[1]}" stroke-width="${f(1.4 / k)}">${body}</g>`, 'A footprint');
    }
    // How each maker's trail is laid, going to the right: how big its prints are drawn, and one stretch of its trail,
    // walking (and running, for those that do), repeated along the ground. A stretch: [its length, then each print as
    // [how far along, how far to the side, which print, turned by, mirrored]]. Walking, the prints come close and
    // even; running, in bunches of four far apart (a giant on two feet takes long strides instead). A rabbit's big
    // hind feet land ahead of its front ones; a frog's land behind. A duck's toes turn in.
    const GAITS = {
      deer: { s: 1.1, walk: [116, [0, -19], [58, 19]], run: [270, [0, -19], [10, 19], [66, -19], [76, 19]] },
      bear: { s: 0.75, walk: [200, [0, -20], [46, -20, HIND], [100, 20], [146, 20, HIND]], run: [300, [0, -20], [32, 20], [72, -20, HIND], [104, 20, HIND]] },
      raccoon: { s: 1.2, walk: [84, [0, -19], [6, 19, HIND]], run: [290, [0, -19], [36, 19], [80, -19, HIND], [116, 19, HIND]] },
      fox: { s: 1.15, walk: [108, [0, -4], [54, 4]], run: [300, [0, -18], [40, 18], [84, -18], [124, 18]] },
      skunk: { s: 1.1, walk: [180, [0, -16], [44, -16, HIND], [90, 16], [134, 16, HIND]], run: [260, [0, -16], [32, 16], [70, -16, HIND], [102, 16, HIND]] },
      giant: { s: 1.15, walk: [180, [0, -22, FRONT, 0, true], [90, 22]], run: [340, [0, -18, FRONT, 0, true], [170, 18]] },
      rabbit: { s: 1.25, hop: true, walk: [150, [0, 2], [20, -3], [56, -12, HIND], [56, 12, HIND]] },
      frog: { s: 1.2, hop: true, walk: [140, [0, -21, HIND, -12], [0, 21, HIND, 12], [40, -11], [40, 11]] },
      bird: { s: 1.25, walk: [88, [0, -14, FRONT, -6], [3, 14, FRONT, 6]] },
      duck: { s: 1.2, walk: [100, [0, -16, FRONT, 12], [50, 16, FRONT, -12]] },
    };
    /** Where each print of a trail goes, going to the right: [x, y, which print, turn, mirrored, running]. A bunch (a
     *  run, a hop) is laid whole or not at all; the trail sits in the middle of the ground. */
    function trailMarks(animal, gait, W, Y) {
      const g = GAITS[animal] || GAITS.deer, run = gait === 'run' && !!g.run, [period, ...prints] = run ? g.run : g.walk;
      const from = 50, to = W - 50, whole = (run && prints.length >= 4) || !!g.hop, out = [];
      for (let k = 0; from + k * period <= to; k++) {
        const bunch = prints.map(([dx, dy, part, turn, mirror]) => [from + k * period + dx, Y + dy, part || FRONT, turn || 0, !!mirror, run]);
        if (!whole) out.push(...bunch.filter(m => m[0] <= to));
        else if (bunch.every(m => m[0] <= to)) out.push(...bunch);
      }
      const xs = out.map(m => m[0]), shift = (from + to - Math.min(...xs) - Math.max(...xs)) / 2;
      out.forEach(m => { m[0] += shift; });
      return out;
    }
    /** A strip of ground with a trail across it: { animal, dir: 'left'|'right', gait, ground }. */
    function trail(t) {
      const W = 600, H = 200, Y = 100, ground = GROUND_INK[t.ground] ? t.ground : 'soil', [ink, rim, base] = GROUND_INK[ground];
      const R = seeded('ground' + ground);
      let bits = '';
      for (let i = 0; i < 70; i++) {
        const x = R() * W, y = R() * H;
        if (Math.abs(y - Y) < 46 && R() < 0.85) continue;           // (the trail's own strip stays clear)
        bits += ground === 'snow' ? `<circle cx="${f(x)}" cy="${f(y)}" r="${f(0.8 + R())}" fill="#ffffff"/>`
          : (ground === 'sand' ? `<path d="M${f(x)} ${f(y)} q8 -3 16 0" stroke="#c9a874" stroke-width="1.2" fill="none"/>` : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(1 + R() * 2.4)}" fill="${['#6b5440', '#9c7c5c', '#7d654c'][i % 3]}" opacity=".8"/>`);
      }
      const tufts = ground === 'snow' ? '' : [[22, 20], [560, 182], [300, 12]].map(([x, y]) => `<path d="M${x} ${y} l-4 -12 M${x} ${y} l0 -14 M${x} ${y} l5 -11" stroke="#4e8a43" stroke-width="2.4" stroke-linecap="round"/>`).join('');
      const g = GAITS[t.animal] || GAITS.deer;
      const prints = trailMarks(t.animal, t.gait, W, Y).map(([x, y, part, turn, mirror, run]) =>
        `<g transform="translate(${f(x)} ${f(y)}) rotate(${90 + turn}) scale(${mirror ? -g.s : g.s} ${g.s})">${printOf(t.animal, part, ink, { run })}</g>`).join('');
      const flip = t.dir === 'left' ? ` transform="translate(${W} 0) scale(-1 1)"` : '';
      return `<svg class="qg-fg-art qm-field-trailart" viewBox="0 0 ${W} ${H}" role="img" aria-label="A trail of footprints">` +
        `<rect width="${W}" height="${H}" rx="14" fill="${base}"/>${bits}${tufts}<g fill="${ink}" stroke="${rim}" stroke-width="1.2" opacity=".92"${flip}>${prints}</g></svg>`;
    }
    /** Walked or ran, as a little picture: even steps close together; bunches of four far apart; or, on two feet,
     *  long strides. */
    function gaitPic(kind) {
      let s = '';
      if (kind === 'run') [9, 50, 91].forEach(x => { s += [[0, -7], [7, 7], [14, -8], [21, 6]].map(([dx, dy]) => `<circle cx="${x + dx}" cy="${25 + dy}" r="4" fill="#6b5440"/>`).join(''); });
      else if (kind === 'stride') for (let i = 0; i < 4; i++) s += `<ellipse cx="${12 + i * 32}" cy="${25 + (i % 2 ? 7 : -7)}" rx="7" ry="4.5" fill="#6b5440"/>`;
      else for (let i = 0; i < 7; i++) s += `<ellipse cx="${12 + i * 16}" cy="${25 + (i % 2 ? 7 : -7)}" rx="5.5" ry="4.2" fill="#6b5440"/>`;
      return svg(120, 50, s, kind === 'walk' ? 'Prints close together' : 'Prints far apart');
    }

    // ---- fossils ----
    function fossil(id, bare) {
      const stone = bare ? '' : '<circle cx="50" cy="50" r="44" fill="#b9a98c"/><circle cx="50" cy="50" r="44" fill="none" stroke="#8f7f63" stroke-width="2"/>';
      let body = '';
      switch (id) {
        case 'trilobite':
          body = '<path d="M50 20 C34 20 26 30 26 38 L74 38 C74 30 66 20 50 20Z" fill="#7a6c55"/><ellipse cx="50" cy="56" rx="21" ry="24" fill="#8c7d63"/>' +
            [44, 50, 56, 62, 68].map(y => `<path d="M31 ${y} Q50 ${y + 3} 69 ${y}" stroke="#5f533f" stroke-width="1.6" fill="none"/>`).join('') +
            '<path d="M43 38 L43 76 M57 38 L57 76" stroke="#5f533f" stroke-width="1.8"/><path d="M38 78 Q50 86 62 78" stroke="#5f533f" stroke-width="1.8" fill="none"/><circle cx="41" cy="30" r="2.6" fill="#4f4434"/><circle cx="59" cy="30" r="2.6" fill="#4f4434"/>';
          break;
        case 'ammonite': {
          let d = '';
          for (let k = 0; k <= 70; k++) { const t = k / 70 * Math.PI * 4.4, r = 2 + t * 2.35; d += (k ? ' L' : 'M') + f(50 + Math.cos(t) * r) + ' ' + f(50 + Math.sin(t) * r); }
          let ribs = '';
          for (let k = 0; k < 26; k++) { const t = 1.4 * Math.PI + k / 26 * Math.PI * 3, r = 2 + t * 2.35; ribs += `<path d="M${f(50 + Math.cos(t) * r)} ${f(50 + Math.sin(t) * r)} L${f(50 + Math.cos(t) * (r - 6))} ${f(50 + Math.sin(t) * (r - 6))}" stroke="#6a5d47" stroke-width="1.3"/>`; }
          body = `<circle cx="50" cy="50" r="34" fill="#9d8d70"/>${ribs}<path d="${d}" fill="none" stroke="#5a4e3b" stroke-width="3" stroke-linecap="round"/>`;
          break;
        }
        case 'dinosaur':
        {
          const toe = (x0, y0, x1, y1, w) => {
            const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a) * w / 2, ny = Math.cos(a) * w / 2;
            return `<path d="M${f(x0 + nx)} ${f(y0 + ny)} L${f(x1)} ${f(y1)} L${f(x0 - nx)} ${f(y0 - ny)}Z" fill="#5f513e" stroke="#5f513e" stroke-width="5" stroke-linejoin="round"/>`;
          };
          body = '<ellipse cx="50" cy="66" rx="13" ry="12" fill="#5f513e"/>' + toe(50, 62, 50, 18, 14) + toe(45, 64, 25, 29, 12) + toe(55, 64, 75, 29, 12);
          break;
        }
        default:                                                     // a mammoth's tusk, with its growth lines
          body = '<path d="M22 74 C26 36 56 16 84 22 C82 26 80 28 78 28 C58 26 40 42 34 76 C30 80 24 80 22 74Z" fill="#eadcc0" stroke="#a89474" stroke-width="2"/>' +
            [[34, 56, 44, 50], [44, 42, 54, 38], [56, 32, 64, 30], [68, 26, 74, 26]].map(([x1, y1, x2, y2]) => `<path d="M${x1} ${y1} Q${(x1 + x2) / 2 + 2} ${(y1 + y2) / 2 + 4} ${x2} ${y2 + 8}" stroke="#c4b08c" stroke-width="1.4" fill="none"/>`).join('');
      }
      return svg(100, 100, stone + body, cap(id));
    }
    /** A cliff of layers, the oldest at the bottom (given bottom first): the bands only; the fossils sit on top. */
    function cliff(n) {
      const W = 600, H = 300, top = 26, h = (H - top) / n;
      const colors = ['#7a6550', '#9c805f', '#bf9e74', '#d8bd92', '#e6d3ae'];
      const R = seeded('cliff' + n);
      let bands = '';
      for (let i = 0; i < n; i++) {
        const y0 = H - (i + 1) * h, wave = (x, k) => f(y0 + Math.sin(x / 60 + k) * 3.4);
        let d = `M0 ${wave(0, i)}`;
        for (let x = 30; x <= W; x += 30) d += ` L${x} ${wave(x, i)}`;
        d += ` L${W} ${H - i * h} L0 ${H - i * h}Z`;
        bands += `<path d="${d}" fill="${colors[i % colors.length]}"/>`;
        for (let j = 0; j < 22; j++) bands += `<circle cx="${f(R() * W)}" cy="${f(y0 + 6 + R() * (h - 10))}" r="${f(0.8 + R() * 1.6)}" fill="#000" opacity=".12"/>`;
      }
      const grass = `<path d="M0 ${top} Q150 ${top - 10} 300 ${top} T600 ${top} L600 ${top + 8} L0 ${top + 8}Z" fill="#5f9e4f"/>`;
      return `<svg class="qg-fg-art qm-field-cliffart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><rect width="${W}" height="${H}" fill="#cfe3ef"/>${bands}${grass}</svg>`;
    }

    /** n gold dots, to count. */
    function dots(n) {
      const cols = n <= 3 ? n : (n <= 4 ? 2 : (n <= 6 ? 3 : (n <= 8 ? 4 : 5))), rows = Math.ceil(n / cols);
      let s = '';
      for (let i = 0; i < n; i++) {
        const c = i % cols, r = Math.floor(i / cols);
        s += `<circle cx="${f(50 + (c - (cols - 1) / 2) * 18)}" cy="${f(32 + (r - (rows - 1) / 2) * 18)}" r="6.5" fill="#f2c230" stroke="#a9780c" stroke-width="1.4"/>`;
      }
      return svg(100, 64, s, many(n, 'gold fleck'));
    }

    /** Whatever a picture key names: an emoji, or one of the drawings ('rock:granite', 'draw:seal', 'dots:4' ...). */
    function pic(key) {
      if (!key) return '';
      const at = key.indexOf(':');
      const kind = at > 0 ? key.slice(0, at) : '', id = at > 0 ? key.slice(at + 1) : key;
      switch (kind) {
        case 'rock': return rock(id);
        case 'mineral': return mineral(id);
        case 'metal': return metal(id);
        case 'draw': return draw(id);
        case 'jaw': return jaw(id);
        case 'dots': return dots(Number(id) || 0);
        case 'track': return track(id);
        case 'fossil': return fossil(id);
        case 'gait': return gaitPic(id);
        case 'friend': return `<canvas class="qg-fg-friendpic" data-friend="${esc(id)}" width="200" height="174" aria-label="${esc(cap(id))}"></canvas>`;
        default: return `<span class="qg-fg-emo${(key.match(/\p{Extended_Pictographic}/gu) || []).length > 1 ? ' two' : ''}" aria-hidden="true">${key}</span>`;
      }
    }
    return { pic, rock, mineral, metal, draw, jaw, dots, seeded, smooth, around, track, trail, trailMarks, printOf, GAITS, gaitPic, fossil, cliff };
  })();

  const pic = Art.pic;
  const RULER = '<i class="qg-fg-ruler" aria-hidden="true"></i>';
  const photo = (key, label, name, cls) => `<span class="qg-fg-snap ${cls || ''}"${name ? ` data-hear="${esc(name)}"` : ''}><span class="qg-fg-photo">${pic(key)}</span>${label ? `<b>${esc(label)}</b>` : ''}</span>`;

  if (typeof window !== 'undefined') window.FieldGuideArt = Art;

  // ==========================================================================================
  // What the game and the Quest's challenge share: choices, the chain strip, the rock cycle's ring,
  // the geode, the gold pan, and animals or rocks dragged into baskets
  // ==========================================================================================
  const choiceButton = c => (c.pic
    ? `<button type="button" class="qg-fg-choice" data-choice="${esc(c.id)}" data-name="${esc(c.name)}"><span class="qg-fg-photo">${pic(c.pic)}</span><b>${esc(c.label)}</b></button>`
    : `<button type="button" class="qg-fg-choice ${/^[0-9,]+$/.test(c.label) ? 'num' : 'text'}" data-choice="${esc(c.id)}" data-name="${esc(c.name)}">${esc(c.label)}</button>`);
  const choicesHtml = r => {
    const plain = r.choices.every(c => !c.pic), nums = plain && r.choices.every(c => /^[0-9,]+$/.test(c.label));
    return `<div class="qg-fg-choices ${plain ? (nums ? 'nums' : 'text') : 'pics'} n${r.choices.length}">${r.choices.map(choiceButton).join('')}</div>`;
  };
  const strip = chain => `<div class="qg-fg-strip n${chain.length}" aria-label="The food chain">${chain.map((c, i) =>
    (i ? '<span class="qg-fg-arrow" aria-hidden="true">→</span>' : '') + `<span class="qg-fg-mc" data-hear="${esc(c.label)}"><span class="qg-fg-p">${pic(c.pic)}</span><b>${esc(c.label)}</b></span>`).join('')}</div>`;

  /** The rock cycle, round in a ring: one stage missing, or one arrow asked about. */
  function ring(r) {
    const n = r.ring.length, W = 330, H = 262, cx = W / 2, cy = H / 2 + 4, rx = 118, ry = 92;
    const spot = i => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, a]; };
    let arrows = '';
    for (let i = 0; i < n; i++) {
      const a0 = -Math.PI / 2 + i * 2 * Math.PI / n + 0.36, a1 = -Math.PI / 2 + (i + 1) * 2 * Math.PI / n - 0.36;
      const p0 = [cx + Math.cos(a0) * rx, cy + Math.sin(a0) * ry], p1 = [cx + Math.cos(a1) * rx, cy + Math.sin(a1) * ry];
      const asked = r.arrow === i;
      arrows += `<path d="M${p0[0].toFixed(1)} ${p0[1].toFixed(1)} A${rx} ${ry} 0 0 1 ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}" fill="none" stroke="${asked ? '#e8a317' : '#8a7a62'}" stroke-width="${asked ? 5 : 3}" marker-end="url(#qg-fg-head${asked ? '-on' : ''})"/>`;
      if (asked) { const am = (a0 + a1) / 2; arrows += `<circle cx="${(cx + Math.cos(am) * (rx + 2)).toFixed(1)}" cy="${(cy + Math.sin(am) * (ry + 2)).toFixed(1)}" r="13" fill="#e8a317"/><text x="${(cx + Math.cos(am) * (rx + 2)).toFixed(1)}" y="${(cy + Math.sin(am) * (ry + 2) + 6).toFixed(1)}" text-anchor="middle" font-size="18" font-weight="900" fill="#fff" font-family="system-ui, sans-serif">?</text>`; }
    }
    const heads = '<defs><marker id="qg-fg-head" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10Z" fill="#8a7a62"/></marker>' +
      '<marker id="qg-fg-head-on" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0 L10 5 L0 10Z" fill="#e8a317"/></marker></defs>';
    const nodes = r.ring.map((s, i) => {
      const [x, y] = spot(i), hole = r.gap === i;
      return `<span class="qg-fg-node ${hole ? 'gap' : ''}" style="left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%"${hole ? '' : ` data-hear="${esc(s.label)}"`}>` +
        `<span class="qg-fg-p">${hole ? '?' : pic(s.pic)}</span><b>${hole ? '&nbsp;' : esc(s.label)}</b></span>`;
    }).join('');
    return `<div class="qg-fg-ring"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${heads}${arrows}</svg>${nodes}</div>`;
  }

  /** A geode as a picture: whole (it cracks as it is tapped: classes c1, c2, c3) and opened in two halves (class open). */
  function geodeMarkup(R) {
    const outline = Art.smooth(Art.around(R, 160, 118, 98, 86, 12, 0.12));
    let bumps = '';
    for (let i = 0; i < 34; i++) bumps += `<circle cx="${(70 + R() * 180).toFixed(1)}" cy="${(40 + R() * 160).toFixed(1)}" r="${(2 + R() * 5).toFixed(1)}" fill="${R() < 0.5 ? '#7c6e60' : '#a89888'}" opacity=".7"/>`;
    // a cut half: a rough crust, bands of agate, and a hollow lined with quartz points of every size, pointing in
    // from the walls (the right half is the left one seen in a mirror, as real halves are)
    const rind = Art.smooth(Art.around(R, 0, 0, 70, 82, 11, 0.14)), band1 = Art.smooth(Art.around(R, 0, 0, 60, 71, 11, 0.12));
    const hollow = Art.around(R, 0, 0, 46, 55, 9, 0.2), hollowPath = Art.smooth(hollow);
    let quartz = '';
    const edge = a => {                                  // the hollow's wall at this angle, about
      let best = hollow[0], bestD = 9;
      hollow.forEach(p => { const d = Math.abs(Math.atan2(p[1], p[0]) - a); const dd = Math.min(d, 2 * Math.PI - d); if (dd < bestD) { bestD = dd; best = p; } });
      return Math.hypot(best[0], best[1]) * 0.96;
    };
    for (let i = 0; i < 46; i++) {
      const a = R() * Math.PI * 2, wall = edge(a), len = 9 + R() * 20, wide = 3 + R() * 4;
      const x0 = Math.cos(a) * wall, y0 = Math.sin(a) * wall, x1 = Math.cos(a + (R() - 0.5) * 0.5) * (wall - len), y1 = Math.sin(a + (R() - 0.5) * 0.5) * (wall - len);
      const nx = -Math.sin(a) * wide, ny = Math.cos(a) * wide;
      quartz += `<path d="M${(x0 + nx).toFixed(1)} ${(y0 + ny).toFixed(1)} L${x1.toFixed(1)} ${y1.toFixed(1)} L${(x0 - nx).toFixed(1)} ${(y0 - ny).toFixed(1)}Z" fill="${['#fbf9fe', '#eee7f7', '#ddd2ee', '#ffffff', '#e6dcf3'][i % 5]}" stroke="#b5a7cf" stroke-width=".6"/>`;
    }
    for (let i = 0; i < 14; i++) {                       // small points on the floor of the hollow, too
      const x = (R() - 0.5) * 50, y = (R() - 0.5) * 62, s = 3 + R() * 4;
      quartz += `<path d="M${(x - s * 0.6).toFixed(1)} ${(y + s).toFixed(1)} L${x.toFixed(1)} ${(y - s).toFixed(1)} L${(x + s * 0.6).toFixed(1)} ${(y + s).toFixed(1)}Z" fill="#f4effa" stroke="#bcaed6" stroke-width=".5"/>`;
    }
    const tw = [[-14, -18], [12, 6], [-4, 24], [18, -16], [-20, 10]].map(([x, y], i) => `<path class="tw" style="animation-delay:${(i * 0.37).toFixed(2)}s" d="M${x} ${y - 6} L${x + 1.6} ${y - 1.6} L${x + 6} ${y} L${x + 1.6} ${y + 1.6} L${x} ${y + 6} L${x - 1.6} ${y + 1.6} L${x - 6} ${y} L${x - 1.6} ${y - 1.6}Z" fill="#fff"/>`).join('');
    const face = `<path d="${rind}" fill="#8a7c6e" stroke="#5f544a" stroke-width="2"/><path d="${band1}" fill="#ddd7cc"/><path d="${band1}" fill="none" stroke="#b3aa9c" stroke-width="5" transform="scale(.9)"/>` +
      `<path d="${hollowPath}" fill="#cbbde2" stroke="#efeae2" stroke-width="5"/>${quartz}${tw}`;
    const half = side => `<g class="h ${side}" transform="translate(${side === 'l' ? 90 : 230} 118) rotate(${side === 'l' ? -5 : 5})${side === 'r' ? ' scale(-1 1)' : ''}"><g class="hs">${face}</g></g>`;
    return `<svg class="qg-fg-geode" viewBox="0 0 320 236"><g class="whole"><ellipse cx="160" cy="214" rx="96" ry="10" fill="#000" opacity=".16"/><path d="${outline}" fill="#94867a" stroke="#5f544a" stroke-width="2"/>${bumps}
      <path class="cr cr1" d="M160 34 L150 66 L163 88 L152 118" stroke="#2f2923" stroke-width="3.4" fill="none" stroke-linejoin="round"/>
      <path class="cr cr2" d="M152 118 L166 146 L154 172" stroke="#2f2923" stroke-width="3.4" fill="none" stroke-linejoin="round"/>
      <path class="cr cr3" d="M154 172 L162 202 M150 66 L128 78 M163 88 L190 96" stroke="#2f2923" stroke-width="3" fill="none" stroke-linejoin="round"/></g>
      ${half('l')}${half('r')}</svg>`;
  }

  /** The gold pan on a canvas S pixels across: circles drawn on it (or help) wash the sand over the rim; the heavy
   *  gold flecks stay, spread out to be counted. live(): false stops it. Returns { help() }. */
  function panToy({ canvas, size: S, flecks, key, live, onWashed, onReady, onCount }) {
    const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    canvas.width = Math.round(S * dpr);
    canvas.height = Math.round(S * dpr);
    canvas.style.width = S + 'px';
    canvas.style.height = S + 'px';
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const C = S / 2, RIM = S / 2 - 4, IN = RIM - 20;
    const SANDS = ['#c8a27a', '#b38b62', '#d6b48c', '#9a8a76', '#c2a57f', '#a8916f'];
    const sand = [], gold = [];
    for (let i = 0; i < 170; i++) sand.push({ r: 18 + Math.random() * (IN - 24), t: Math.random() * 6.2832, s: 1.7 + Math.random() * 1.9, c: SANDS[i % SANDS.length], k: Math.random(), gone: 0 });
    // the flecks settle on two rings, spread out, so that every one can be seen, tapped and counted
    for (let i = 0; i < flecks; i++) {
      const shape = [];
      for (let j = 0; j < 7; j++) shape.push(0.72 + Math.random() * 0.45);
      const home = (flecks <= 4 || i % 2 === 0) ? IN * 0.58 : IN * 0.3;
      gold.push({ r: IN * (0.3 + Math.random() * 0.5), home, t: (i / flecks) * 6.2832, s: 7.5 + Math.random() * 2, shape, counted: 0 });
    }
    // (a story's old key, heavy like the gold, settles in the middle; it is under the sand until the sand is gone)
    const old = key ? { r: IN * 0.2, t: Math.random() * 6.2832 } : null;
    let omega = 0, acc = 0, lastAngle = null, down = false, helping = 0, washed = 0, done = false, phase = 0, counted = 0, frame = 0;
    const angleOf = e => { const k = canvas.getBoundingClientRect(); return Math.atan2(e.clientY - k.top - k.height / 2, e.clientX - k.left - k.width / 2); };
    function countAt(e) {
      const k = canvas.getBoundingClientRect(), x = (e.clientX - k.left) * S / k.width, y = (e.clientY - k.top) * S / k.height;
      let best = null, far = 26;
      gold.forEach(q => { const d = Math.hypot(C + Math.cos(q.t) * q.r - x, C + Math.sin(q.t) * q.r - y); if (d < far && !q.counted) { far = d; best = q; } });
      if (!best) return;
      counted += 1;
      best.counted = counted;
      if (onCount) onCount(counted);
    }
    canvas.addEventListener('pointerdown', e => {
      if (done) return countAt(e);
      down = true;
      lastAngle = angleOf(e);
      try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ }
    });
    canvas.addEventListener('pointermove', e => {
      if (!down || done) return;
      const a = angleOf(e);
      let d = a - lastAngle;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      acc += d;
      lastAngle = a;
    });
    const up = () => { down = false; lastAngle = null; };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    function paint() {
      g.clearRect(0, 0, S, S);
      const grad = g.createRadialGradient(C, C, IN * 0.2, C, C, RIM);
      grad.addColorStop(0, '#5f6772');
      grad.addColorStop(0.82, '#444b55');
      grad.addColorStop(0.9, '#2b2f35');
      grad.addColorStop(1, '#1d2024');
      g.fillStyle = grad;
      g.beginPath(); g.arc(C, C, RIM, 0, 6.2832); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.07)';
      g.lineWidth = 2;
      [0.35, 0.6, 0.85].forEach(k => { g.beginPath(); g.arc(C, C, IN * k, 0, 6.2832); g.stroke(); });
      if (old) {
        const k = S / 300;
        g.save();
        g.translate(C + Math.cos(old.t) * old.r, C + Math.sin(old.t) * old.r);
        g.rotate(old.t * 0.7);
        g.scale(k, k);
        g.fillStyle = '#b5833a';
        g.strokeStyle = '#6e4a17';
        g.lineWidth = 2;
        g.beginPath(); g.arc(-20, 0, 11, 0, 6.2832); g.arc(-20, 0, 5, 0, 6.2832, true); g.fill('evenodd'); g.stroke();
        g.beginPath(); g.rect(-9, -3.5, 34, 7); g.rect(16, 3.5, 4, 7); g.rect(23, 3.5, 3, 5); g.fill(); g.stroke();
        g.restore();
      }
      sand.forEach(q => {
        if (q.gone > 16) return;
        g.globalAlpha = q.gone ? 1 - q.gone / 16 : 1;
        g.fillStyle = q.c;
        g.beginPath(); g.arc(C + Math.cos(q.t) * q.r, C + Math.sin(q.t) * q.r, q.s, 0, 6.2832); g.fill();
      });
      g.globalAlpha = 1;
      gold.forEach((q, i) => {
        const x = C + Math.cos(q.t) * q.r, y = C + Math.sin(q.t) * q.r;
        g.beginPath();
        q.shape.forEach((k, j) => { const a = j / q.shape.length * 6.2832 + i; const px = x + Math.cos(a) * q.s * k, py = y + Math.sin(a) * q.s * k; if (j) g.lineTo(px, py); else g.moveTo(px, py); });
        g.closePath();
        g.fillStyle = '#f4c430'; g.fill();
        g.strokeStyle = '#9c6f08'; g.lineWidth = 1; g.stroke();
        if (done) {
          const tw = 0.5 + 0.5 * Math.sin(phase * 3 + i);
          g.fillStyle = `rgba(255,255,240,${(0.4 + 0.6 * tw).toFixed(2)})`;
          g.beginPath(); g.arc(x - q.s * 0.3, y - q.s * 0.35, 1.4, 0, 6.2832); g.fill();
        }
        if (q.counted) {
          g.fillStyle = 'rgba(255,255,255,0.92)';
          g.beginPath(); g.arc(x + 12, y - 12, 10, 0, 6.2832); g.fill();
          g.fillStyle = '#7a4d00';
          g.font = '700 13px system-ui, sans-serif';
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(String(q.counted), x + 12, y - 11);
        }
      });
      g.fillStyle = 'rgba(110,175,215,0.2)';
      g.beginPath(); g.arc(C, C, IN + 10, 0, 6.2832); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = 2;
      [0.45, 0.72].forEach((k, i) => { g.beginPath(); g.arc(C, C, IN * k, phase + i * 2, phase + i * 2 + 1.2); g.stroke(); });
    }
    function step() {
      if (!live()) return;
      if (helping > 0) { acc += 0.17; helping -= 1; }
      const want = acc;
      acc = 0;
      omega += (want - omega) * (down || helping ? 0.35 : 0.05);
      if (Math.abs(omega) < 0.0004) omega = 0;
      const w = Math.abs(omega);
      phase += omega;
      if (!done) {
        const last = washed > sand.length * 0.85 ? 3 : 1;     // the last few grains slosh out quicker
        sand.forEach(q => {
          if (q.gone) { q.gone += 1; return; }
          q.t += omega * (0.5 + 0.5 * q.r / IN);
          q.r += w * (3 + 5 * q.k) * last;
          if (q.r > IN + 6) { q.gone = 1; washed += 1; }
        });
        gold.forEach(q => { q.t += omega * 0.55; q.r += (q.home - q.r) * Math.min(1, w * 0.6); });
        if (old) { old.t += omega * 0.45; old.r += (IN * 0.08 - old.r) * Math.min(1, w * 0.4); }
        if (onWashed) onWashed(washed / sand.length);
        if (washed >= sand.length) {
          done = true;
          helping = 0;
          sand.forEach(q => { if (!q.gone) q.gone = 1; });
          gold.forEach(q => { q.r = q.home; });
          if (onReady) onReady();
        }
      } else {
        phase += 0.02;
        sand.forEach(q => { if (q.gone && q.gone <= 16) q.gone += 1; });
      }
      paint();
      frame = requestAnimationFrame(step);
    }
    paint();
    frame = requestAnimationFrame(step);
    return { help: () => { if (!done) helping = 600; }, helping: () => helping > 0, washed: () => washed / sand.length, done: () => done, stop: () => cancelAnimationFrame(frame) };
  }

  /** Animals or rocks into baskets: a finger drags one to a basket, or taps it and then the basket.
   *  tryPut(id, basket) decides; hear(text) says a name. Returns { select(id) }. */
  function wireSort(root, { tryPut, hear }) {
    let chosen = null, drag = null;
    const select = id => {
      chosen = id;
      root.querySelectorAll('[data-item]').forEach(el => el.classList.toggle('picked', el.dataset.item === id));
      root.classList.toggle('choosing', !!id);
    };
    const basketAt = (x, y) => [...root.querySelectorAll('[data-basket]')].find(b => { const k = b.getBoundingClientRect(); return x >= k.left - 8 && x <= k.right + 8 && y >= k.top - 14 && y <= k.bottom + 8; }) || null;
    const hover = b => root.querySelectorAll('[data-basket]').forEach(x => x.classList.toggle('hover', x === b));
    root.querySelectorAll('[data-item]').forEach(el => {
      el.addEventListener('pointerdown', e => {
        if (el.classList.contains('placed') || el.disabled) return;
        drag = { el, id: el.dataset.item, x0: e.clientX, y0: e.clientY, moved: false };
        try { el.setPointerCapture(e.pointerId); } catch (x) { /* a finger that is already gone */ }
      });
      el.addEventListener('pointermove', e => {
        if (!drag || drag.el !== el) return;
        const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
        if (!drag.moved && Math.hypot(dx, dy) > 12) { drag.moved = true; el.classList.add('dragging'); select(null); }
        if (drag.moved) { el.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`; hover(basketAt(e.clientX, e.clientY)); }
      });
      el.addEventListener('pointerup', e => {
        if (!drag || drag.el !== el) return;
        const d = drag;
        drag = null;
        el.classList.remove('dragging');
        el.style.transform = '';
        hover(null);
        if (d.moved) { const b = basketAt(e.clientX, e.clientY); if (b) { select(null); tryPut(d.id, b.dataset.basket); } return; }
        select(chosen === d.id ? null : d.id);
        if (chosen && hear) hear(el.dataset.name);
      });
      el.addEventListener('pointercancel', () => { if (drag && drag.el === el) { drag = null; el.classList.remove('dragging'); el.style.transform = ''; hover(null); } });
    });
    root.querySelectorAll('[data-basket]').forEach(b => b.addEventListener('click', () => {
      if (chosen) { const id = chosen; select(null); tryPut(id, b.dataset.basket); } else if (hear) hear(b.dataset.name);
    }));
    return { select };
  }

  /** The cast's own pictures where a choice is one of them ('friend:bigfoot'): drawn by Cryptid Corner's friends, or
   *  their footprint where those drawings are not on the page. */
  function paintFriends(root) {
    root.querySelectorAll('canvas[data-friend]').forEach(cv => {
      try {
        if (window.CryptidFriends && CryptidFriends.byId(cv.dataset.friend)) { CryptidFriends.portrait(cv, cv.dataset.friend, 0); return; }
      } catch (e) { /* the footprint, then */ }
      cv.insertAdjacentHTML('afterend', Art.track('giant'));
      cv.remove();
    });
  }

  // ==========================================================================================
  // Field Guide in the Quest: QuestMinis.field(host, o). fieldbook.js plans and runs it; this draws it.
  // ==========================================================================================
  const shown = text => String(text || '').replace(/⟦([^⟧|]*)\|([^⟧]*)⟧/g, '$2').replace(/⟦([^⟧]*)⟧/g, '🔊');
  // a stamp for the story a challenge sits in: a signpost, the Dream World's moon, the old lab's flask, the deep woods
  const STAMPS = {
    sign: '<path d="M22 14 L22 44" stroke="#7a5230" stroke-width="5" stroke-linecap="round"/><path d="M6 9 L34 9 L42 16.5 L34 24 L6 24Z" fill="#c8a06a" stroke="#7a5230" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M11 16.5 L30 16.5" stroke="#7a5230" stroke-width="2" stroke-linecap="round" opacity=".5"/><path d="M12 44 L32 44" stroke="#4e8a43" stroke-width="3" stroke-linecap="round"/>',
    dream: '<path d="M35.7 30.2 A15 15 0 1 1 20.6 9.1 A13 13 0 0 0 35.7 30.2Z" fill="#f4d35e" stroke="#c9a227" stroke-width="1"/>' +
      '<path d="M38 30 l1.6 3.6 3.6 1.6 -3.6 1.6 -1.6 3.6 -1.6 -3.6 -3.6 -1.6 3.6 -1.6Z" fill="#d0bfff"/><circle cx="40" cy="9" r="2" fill="#d0bfff"/><circle cx="9" cy="42" r="1.7" fill="#f4d35e"/>',
    lab: '<path d="M18 5 L30 5 M21 5 L21 18 L10 38 C8 42 10 44 14 44 L34 44 C38 44 40 42 38 38 L27 18 L27 5" fill="#e6f4ea" stroke="#3f5a4a" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M13.5 33 L34.5 33 L38 39 C39 42 37 43 34 43 L14 43 C11 43 9 42 10 39Z" fill="#69db7c"/><circle cx="20" cy="27" r="2" fill="#69db7c"/><circle cx="26" cy="22" r="1.5" fill="#69db7c"/>',
    hike: '<path d="M14 6 L24 22 L19 22 L27 34 L1 34 L9 22 L4 22Z" fill="#2f7a4b"/><path d="M34 12 L42 25 L38 25 L45 36 L23 36 L30 25 L26 25Z" fill="#3d8b57"/>' +
      '<path d="M14 34 L14 39 M34 36 L34 41" stroke="#7a5230" stroke-width="3"/><path d="M3 46 C14 41 22 46 30 43 S42 41 46 44" stroke="#c8a06a" stroke-width="3" fill="none" stroke-linecap="round"/>',
  };
  function questStage(host, o) {
    const timers = new Set();
    const alive = () => !!host.isConnected && (typeof o.alive !== 'function' || !!o.alive());
    const nap = ms => new Promise(done => { const id = setTimeout(() => { timers.delete(id); done(); }, ms); timers.add(id); });
    const level = Math.max(3, Math.min(14, Math.round(Number(o.level) || 8))), names = level <= 5;
    let root = null, play = null, askEl = null, lineEl = null, titleEl = null, title = '', lastLine = '', asked = '', toy = null, now = 0;
    const sound = right => { try { if (typeof o.sound === 'function') o.sound(right); } catch (e) { /* silent */ } };
    const pop = () => { try { if (typeof o.pop === 'function') o.pop(); } catch (e) { /* silent */ } };
    // (the line under the play is what was said last; the question is shown above it once, not twice)
    const show = text => { lastLine = text || ''; if (lineEl) lineEl.textContent = shown(lastLine) === askEl.textContent ? '' : shown(lastLine); };
    const setAsk = text => { asked = text; askEl.textContent = shown(text); };
    /** Shown, and said by the professor: resolves once it has been said (or after a while, at the latest); with the
     *  voice off there is still time to read it. */
    const tell = async (text, least) => {
      if (!text || !alive()) return false;
      show(text);
      const began = Date.now();
      try { if (typeof o.say === 'function') await Promise.race([Promise.resolve(o.say(text)).catch(() => false), nap(9000)]); } catch (e) { /* shown all the same */ }
      const left = (least || 0) - (Date.now() - began);
      if (left > 0 && alive()) await nap(left);
      return alive();
    };
    const hear = text => { try { if (typeof o.say === 'function') o.say(text); } catch (e) { /* silent */ } };
    /** A line the runner settled for this round (and made ready), or the same words as they stand. */
    const along = (r, key, text) => (r.along && r.along[key]) || text;
    /** The question, and for a player who cannot read yet, every choice by name, lit up as it is named. */
    async function ask(r, els) {
      const mine = now;
      setAsk(r.sayLine);
      if (!(await tell(r.sayLine)) || !names) return;
      for (const el of els) {
        if (!alive() || mine !== now || root.classList.contains('answered')) return;
        if (el.disabled) continue;
        el.classList.add('qg-saying');
        await tell(el.dataset.name || '');
        el.classList.remove('qg-saying');
      }
    }
    /** Choices that answer a round: a wrong one is named and put aside; after two, the right one shines and help is said. */
    function answerWith(r, buttons, opts) {
      opts = opts || {};
      return new Promise(resolve => {
        let misses = 0, helped = false, over = false, busy = false;
        const guard = setInterval(() => { if (!over && !alive()) { over = true; clearInterval(guard); resolve(null); } }, 300);
        buttons.forEach(b => b.addEventListener('click', async () => {
          if (over || busy || b.disabled || !alive()) return;
          const id = b.dataset.choice, right = id === r.answer;
          if (opts.before) { busy = true; await opts.before(b, right); busy = false; if (!alive()) return; }
          if (right) {
            over = true;
            clearInterval(guard);
            root.classList.add('answered');
            buttons.forEach(x => { x.disabled = true; if (x !== b) x.classList.add('dim'); });
            b.classList.add('right');
            b.classList.remove('glow');
            sound(true);
            await tell(r.praiseLine, 1500);
            resolve(alive() ? { misses, helped } : null);
            return;
          }
          misses += 1;
          sound(false);
          b.classList.add('wrong');
          b.disabled = true;
          await tell(r.wrongLines[id] || r.missLine || 'Try another one.', 800);
          b.classList.remove('wrong');
          if (misses >= 2 && !helped && !over) {
            helped = true;
            const good = buttons.find(x => x.dataset.choice === r.answer);
            if (good) good.classList.add('glow');
            await tell(r.helpLine);
          }
        }));
      });
    }

    // ---- the rounds ----
    const tracksHtml = r => `<div class="qm-field-tracks"><div class="qm-field-trail">${Art.trail(r.trail)}</div>` +
      `<div class="qm-field-lens" aria-hidden="true">${Art.track(r.trail.animal)}</div></div>`;
    function choiceRound(r) {
      const lead = r.trail ? tracksHtml(r) : ((r.chain ? strip(r.chain) : '') + (r.ring ? ring(r) : '') +
        (r.show ? `<div class="qg-fg-show"><span class="qg-fg-snap"><span class="qg-fg-photo">${pic(r.show.pic)}</span>${r.show.label ? `<b>${esc(r.show.label)}</b>` : ''}</span></div>` : ''));
      play.innerHTML = `<div class="qm-field-lead">${lead}</div>${choicesHtml(r)}`;
      paintFriends(play);
      const buttons = [...play.querySelectorAll('[data-choice]')];
      ask(r, buttons);
      return answerWith(r, buttons);
    }
    function sortRound(r) {
      play.innerHTML = `<div class="qg-fg-tray n${r.items.length}">${r.items.map(it => `<button type="button" class="qg-fg-item" data-item="${esc(it.id)}" data-name="${esc(it.name)}"><span class="qg-fg-photo">${pic(it.pic)}</span><b>${esc(it.label)}</b></button>`).join('')}</div>` +
        `<div class="qg-fg-baskets n${r.baskets.length}">${r.baskets.map(b => `<button type="button" class="qg-fg-basket" data-basket="${b.id}" data-name="${esc(b.name)}"><span class="qg-fg-bpic">${pic(b.pic)}</span><b>${esc(b.label)}</b>${b.small ? `<small>${esc(b.small)}</small>` : ''}<span class="qg-fg-in"></span></button>`).join('')}</div>`;
      return new Promise(resolve => {
        let misses = 0, helped = false, placed = 0, over = false;
        const guard = setInterval(() => { if (!over && !alive()) { over = true; clearInterval(guard); resolve(null); } }, 300);
        const put = (it, bid) => {
          const el = play.querySelector(`[data-item="${it.id}"]`);
          el.classList.add('placed');
          el.disabled = true;
          play.querySelector(`[data-basket="${bid}"] .qg-fg-in`).insertAdjacentHTML('beforeend', `<span class="qg-fg-mini" title="${esc(it.label)}">${pic(it.pic)}</span>`);
          play.querySelectorAll('.qg-fg-basket.glow').forEach(x => x.classList.remove('glow'));
          placed += 1;
        };
        wireSort(play, {
          hear,
          tryPut: async (id, bid) => {
            const it = r.items.find(x => x.id === id);
            if (!it || over || !alive() || play.querySelector(`[data-item="${id}"]`).classList.contains('placed')) return;
            if (it.answer === bid) {
              pop();
              put(it, bid);
              const why = along(r, 'why:' + it.id, it.why);
              show(why);
              if (placed < r.items.length) { hear(why); return; }
              over = true;
              clearInterval(guard);
              root.classList.add('answered');
              sound(true);
              await tell(r.praiseLine, 1500);
              resolve(alive() ? { misses, helped } : null);
              return;
            }
            misses += 1;
            sound(false);
            const el = play.querySelector(`[data-item="${id}"]`);
            el.classList.add('wrong');
            setTimeout(() => el.classList.remove('wrong'), 600);
            await tell(along(r, 'not:' + id, `Not that one. ${it.why}`), 700);
            if (misses >= 2 && !helped) {
              helped = true;
              const b = play.querySelector(`[data-basket="${it.answer}"]`);
              if (b) b.classList.add('glow');
            }
          },
        });
        ask(r, [...play.querySelectorAll('[data-item], [data-basket]')]);
      });
    }
    function chainRound(r) {
      const n = r.links.length;
      play.innerHTML = `<div class="qg-fg-chain n${n}">${r.links.map((c, i) => (i ? '<span class="qg-fg-arrow" aria-hidden="true">→</span>' : '') +
        `<span class="qg-fg-slot ${i ? '' : 'filled'}" data-slot="${i}">${i ? '<span class="qg-fg-p">?</span><b>&nbsp;</b>' : `<span class="qg-fg-p">${pic(c.pic)}</span><b>${esc(c.label)}</b>`}</span>`).join('')}</div>
        <div class="qg-fg-legend">${r.words ? 'The arrow means <b>is eaten by</b>.' : 'Each one is eaten by the next.'}</div>
        <div class="qg-fg-tray chain n${r.tray.length}">${r.tray.map(c => `<button type="button" class="qg-fg-card" data-card="${esc(c.id)}" data-name="${esc(c.name)}"><span class="qg-fg-p">${pic(c.pic)}</span><b>${esc(c.label)}</b></button>`).join('')}</div>`;
      return new Promise(resolve => {
        let next = 1, misses = 0, helped = false, over = false;
        const guard = setInterval(() => { if (!over && !alive()) { over = true; clearInterval(guard); resolve(null); } }, 300);
        const mark = () => play.querySelectorAll('[data-slot]').forEach(s => s.classList.toggle('next', Number(s.dataset.slot) === next));
        mark();
        play.querySelectorAll('[data-card]').forEach(el => el.addEventListener('click', async () => {
          if (over || el.disabled || !alive()) return;
          const id = el.dataset.card, want = r.links[next];
          if (id === want.id) {
            pop();
            el.disabled = true;
            el.classList.add('placed');
            el.classList.remove('glow');
            const slot = play.querySelector(`[data-slot="${next}"]`);
            slot.classList.add('filled');
            slot.innerHTML = `<span class="qg-fg-p">${pic(want.pic)}</span><b>${esc(want.label)}</b>`;
            next += 1;
            mark();
            if (next < n) { hear(want.label); return; }
            over = true;
            clearInterval(guard);
            root.classList.add('answered');
            play.querySelectorAll('[data-card]').forEach(c => { c.disabled = true; if (!c.classList.contains('placed')) c.classList.add('dim'); });
            sound(true);
            await tell(r.praiseLine, 1500);
            resolve(alive() ? { misses, helped } : null);
            return;
          }
          misses += 1;
          sound(false);
          el.classList.add('wrong');
          setTimeout(() => el.classList.remove('wrong'), 600);
          const prev = r.links[next - 1];
          await tell(id === r.stray ? along(r, 'stray', B.SAYS.stray) : along(r, 'next:' + next, next === 1 ? B.SAYS.notYetPlant : `Not yet. What eats ${prev.name.replace(/^(a|an) /, 'the ')}?`), 700);
          if (misses >= 2 && !helped) {
            helped = true;
            const good = play.querySelector(`[data-card="${r.links[next].id}"]`);
            if (good) good.classList.add('glow');
          }
        }));
        ask(r, [...play.querySelectorAll('[data-card]')]);
      });
    }
    function layersRound(r) {
      const n = r.layers.length, xs = [0.24, 0.66, 0.4, 0.76];
      play.innerHTML = `<div class="qm-field-cliff n${n}">${Art.cliff(n)}${r.layers.map((id, i) => {
        const c = r.choices.find(x => x.id === id);
        return `<button type="button" class="qm-field-fossil" data-choice="${esc(id)}" data-name="${esc(c.name)}" style="left:${(xs[i] * 100).toFixed(1)}%;top:${(100 - (i + 0.5) * (91.3 / n)).toFixed(1)}%">` +
          `<span class="qm-field-fossilpic">${pic(c.pic)}</span><b>${esc(c.label)}</b><i class="qm-field-n" aria-hidden="true"></i></button>`;
      }).join('')}</div>`;
      const buttons = [...play.querySelectorAll('[data-choice]')];
      if (r.form !== 'order') { ask(r, buttons); return answerWith(r, buttons); }
      return new Promise(resolve => {
        let k = 0, misses = 0, helped = false, over = false;
        const guard = setInterval(() => { if (!over && !alive()) { over = true; clearInterval(guard); resolve(null); } }, 300);
        buttons.forEach(b => b.addEventListener('click', async () => {
          if (over || b.disabled || !alive()) return;
          if (b.dataset.choice === r.layers[k]) {
            pop();
            b.disabled = true;
            b.classList.add('right');
            b.classList.remove('glow');
            b.querySelector('.qm-field-n').textContent = String(k + 1);
            k += 1;
            if (k < n) { hear(b.dataset.name); return; }
            over = true;
            clearInterval(guard);
            root.classList.add('answered');
            sound(true);
            await tell(r.praiseLine, 1500);
            resolve(alive() ? { misses, helped } : null);
            return;
          }
          misses += 1;
          sound(false);
          b.classList.add('wrong');
          setTimeout(() => b.classList.remove('wrong'), 600);
          await tell(k === 0 ? along(r, 'first', `Not yet. ${r.rule}`) : along(r, 'next', 'Not yet. Which one is the next oldest, just above?'), 700);
          if (misses >= 2 && !helped) {
            helped = true;
            const good = buttons.find(x => x.dataset.choice === r.layers[k]);
            if (good) good.classList.add('glow');
          }
        }));
        ask(r, buttons);
      });
    }
    function scratchRound(r) {
      const soft = r.soft;
      play.innerHTML = `<div class="qm-field-rub"><div class="qg-fg-choices pics n2">${r.choices.map(c => `<button type="button" class="qg-fg-choice" data-choice="${esc(c.id)}" data-name="${esc(c.name)}" disabled>` +
        `<span class="qg-fg-photo">${pic(c.pic)}<i class="qm-field-scratch" aria-hidden="true"></i></span><b>${esc(c.label)}</b></button>`).join('')}</div>
        <button type="button" class="quiz-big qm-field-rubgo">🔨 Rub them together</button></div>`;
      const go = play.querySelector('.qm-field-rubgo'), buttons = [...play.querySelectorAll('[data-choice]')];
      setAsk(along(r, 'rub', 'Rub them together, and see which one gets scratched.'));
      tell(asked);
      go.addEventListener('click', async () => {
        if (go.disabled || !alive()) return;
        go.disabled = true;
        pop();
        play.querySelector('.qm-field-rub').classList.add('rubbing');
        await nap(900);
        if (!alive()) return;
        play.querySelector(`[data-choice="${soft}"]`).classList.add('scratched');
        play.querySelector('.qm-field-rub').classList.remove('rubbing');
        buttons.forEach(b => { b.disabled = false; });
        go.hidden = true;
        ask(r, buttons);
      });
      return answerWith(r, buttons);
    }
    function panRound(r) {
      // the pan, and beside it the help to swirl; when the gold is found, the answers take the help's place
      play.innerHTML = `<div class="qm-field-panrow"><div class="qg-fg-panbox"><canvas class="qg-fg-pan" aria-label="The gold pan. Draw circles on it to swirl the water."></canvas>
          <div class="qg-fg-washed" aria-hidden="true"><i></i></div></div>
        <div class="qm-field-panside"><div class="qg-fg-pantools"><button type="button" class="qg-again qg-fg-swirl">🌀 Swirl it with me</button></div>
          <div class="qg-fg-later">${choicesHtml(r)}</div></div></div>`;
      setAsk(along(r, 'panStart', B.SAYS.panStart));
      const box = play.querySelector('.qg-fg-panbox'), side = play.querySelector('.qm-field-panside');
      const S = Math.max(140, Math.min(280, Math.floor(play.clientHeight - 24), Math.floor(play.clientWidth - side.getBoundingClientRect().width - 18)));
      box.style.width = box.style.height = S + 'px';
      const bar = play.querySelector('.qg-fg-washed i'), help = play.querySelector('.qg-fg-swirl');
      tell(asked);
      const pan = toy = panToy({
        canvas: play.querySelector('canvas'), size: S, flecks: r.flecks, key: !!r.key, live: () => alive() && toy === pan,
        onWashed: k => { bar.style.width = Math.round(100 * k) + '%'; },
        onCount: k => { pop(); tell(along(r, 'count:' + k, (NUMBERS[k] || String(k)) + '!')); },
        onReady: async () => {
          root.classList.add('ready');
          if (!(await tell(along(r, 'panDone', B.SAYS.panDone)))) return;
          if (r.key && !(await tell(along(r, 'key', 'And look: an old key!')))) return;
          if (names && r.item === 'pan:count') { if (!(await tell(along(r, 'panCount', B.SAYS.panCount)))) return; }
          ask(r, [...play.querySelectorAll('[data-choice]')]);
        },
      });
      help.addEventListener('click', () => { if (!pan.done()) { pop(); pan.help(); } });
      const nudge = setTimeout(() => { if (alive() && toy === pan && !pan.done() && pan.washed() < 0.15 && !pan.helping()) { help.classList.add('nudge'); tell(along(r, 'panHelp', B.SAYS.panHelp)); } }, 8000);
      timers.add(nudge);
      return answerWith(r, [...play.querySelectorAll('[data-choice]')]);
    }
    function geodeRound(r) {
      play.innerHTML = `<div class="qg-fg-geodebox" role="button" tabindex="0" aria-label="The geode. Tap it with the hammer.">${geodeMarkup(Art.seeded('geode' + Math.random()))}
          <span class="qg-fg-hammer" aria-hidden="true">🔨</span></div>
        <div class="qg-fg-later">${choicesHtml(r)}</div>`;
      const box = play.querySelector('.qg-fg-geodebox'), art = play.querySelector('.qg-fg-geode'), hammer = play.querySelector('.qg-fg-hammer');
      setAsk(along(r, 'geodeStart', B.SAYS.geodeStart));
      // the geode takes the room its answers leave it (they are there already, not yet shown)
      const gap = parseFloat(getComputedStyle(play).rowGap) || 0, under = play.querySelector('.qg-fg-later').getBoundingClientRect().height;
      box.style.height = Math.max(120, Math.min(236, Math.floor(play.clientHeight - under - gap - 8))) + 'px';
      tell(asked);
      let taps = 0, open = false;
      const hit = async () => {
        if (open || !alive()) return;
        taps += 1;
        hammer.classList.remove('swing');
        void hammer.offsetWidth;
        hammer.classList.add('swing');
        art.classList.add('c' + Math.min(3, taps));
        pop();
        if (taps < 3) { tell(along(r, 'geodeTap', B.SAYS.geodeTap)); return; }
        open = true;
        art.classList.add('open');
        root.classList.add('ready');
        sound(true);
        if (!(await tell(along(r, 'geodeOpen', B.SAYS.geodeOpen)))) return;
        ask(r, [...play.querySelectorAll('[data-choice]')]);
      };
      box.addEventListener('click', hit);
      box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit(); } });
      return answerWith(r, [...play.querySelectorAll('[data-choice]')]);
    }

    return {
      open(plan) {
        const theme = o.data && STAMPS[o.data.theme] ? o.data.theme : '';
        host.innerHTML = `<div class="qm-field t-${plan.task}${theme ? ' th-' + theme : ''}"><canvas class="qm-field-scene" aria-hidden="true"></canvas>
          <div class="qm-field-page qg-fg">
            <div class="qm-field-top">${o.friend ? '<canvas class="qm-field-friend" width="96" height="96" aria-hidden="true"></canvas>' : ''}
              <b class="qm-field-title">${esc(plan.title)}</b>
              ${theme ? `<span class="qm-field-stamp" aria-hidden="true"><svg viewBox="0 0 48 48">${STAMPS[theme]}</svg></span>` : ''}
              <span class="qm-field-dots" aria-hidden="true">${plan.rounds.map(() => '<i></i>').join('')}</span>
              <button type="button" class="qm-field-again" aria-label="Say it again">🔊</button></div>
            <div class="qm-field-ask"></div>
            <div class="qm-field-play"></div>
            <div class="qm-field-say" aria-live="polite"></div>
          </div></div>`;
        root = host.querySelector('.qm-field');
        play = root.querySelector('.qm-field-play');
        askEl = root.querySelector('.qm-field-ask');
        lineEl = root.querySelector('.qm-field-say');
        titleEl = root.querySelector('.qm-field-title');
        title = plan.title;
        root.querySelector('.qm-field-again').addEventListener('click', () => { pop(); if (asked || lastLine) tell(asked || lastLine); });
        const friendCv = root.querySelector('.qm-field-friend');
        if (friendCv) { try { if (window.CryptidFriends && CryptidFriends.byId(o.friend)) CryptidFriends.portrait(friendCv, o.friend, 0); else friendCv.remove(); } catch (e) { friendCv.remove(); } }
        // the place behind it all, as Cryptid Corner paints it
        const cv = root.querySelector('.qm-field-scene'), w = Math.max(200, root.clientWidth), h = Math.max(200, root.clientHeight);
        cv.width = w; cv.height = h;
        const c = cv.getContext('2d');
        try {
          const S = window.Cryptid && Cryptid.scene;
          if (!S) throw new Error('no places');
          const sheet = document.createElement('canvas');
          sheet.width = S.W; sheet.height = S.H;
          S.back(sheet.getContext('2d'), o.place || 'forest', o.when || 'afternoon');
          S.front(sheet.getContext('2d'), o.place || 'forest', o.when || 'afternoon', 0);
          const k = Math.max(w / S.W, h / S.H);
          c.drawImage(sheet, (w - S.W * k) / 2, (h - S.H * k) / 2, S.W * k, S.H * k);
        } catch (e) {
          const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2c3e50'); g.addColorStop(1, '#1b2028'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        }
        if (typeof window !== 'undefined') window.FieldQuestNow = plan;            // (for the checks: the challenge on the screen)
      },
      narrate: async text => {
        if (!alive()) return false;
        show(text);
        try { if (typeof o.narrate === 'function') { await Promise.race([Promise.resolve(o.narrate(text)).catch(() => false), nap(9000)]); return alive(); } } catch (e) { /* said by the professor, then */ }
        return tell(text, 1200);
      },
      tell: text => tell(text, 1200),
      round: (r, i) => {
        if (!alive()) return Promise.resolve(null);
        now += 1;
        root.classList.remove('answered', 'ready');
        root.querySelectorAll('.qm-field-dots i').forEach((d, j) => { d.className = j < i ? 'done' : (j === i ? 'here' : ''); });
        titleEl.textContent = (r.task && B.QUEST_TITLES[r.task]) || title;            // (a mix shows each one's own)
        asked = '';
        play.className = 'qm-field-play k-' + r.kind;
        if (toy) { toy.stop(); toy = null; }
        if (typeof window !== 'undefined') window.FieldQuestRound = r;
        switch (r.kind) {
          case 'sort': case 'kinds': return sortRound(r);
          case 'chain': return chainRound(r);
          case 'layers': return layersRound(r);
          case 'scratch': return scratchRound(r);
          case 'pan': return panRound(r);
          case 'geode': return geodeRound(r);
          default: return choiceRound(r);
        }
      },
      finish: async (text, cheer) => {
        root.querySelectorAll('.qm-field-dots i').forEach(d => { d.className = 'done'; });
        await tell(text, 1500);
        if (cheer && o.friend && typeof o.voice === 'function' && alive()) {
          try { await Promise.race([Promise.resolve(o.voice(o.friend, cheer)).catch(() => false), nap(6000)]); } catch (e) { /* a friend too shy to speak */ }
        }
        if (toy) { toy.stop(); toy = null; }
        timers.forEach(id => clearTimeout(id));
      },
    };
  }

  if (typeof window !== 'undefined') {
    window.QuestMinis = window.QuestMinis || {};
    /** Field Guide as a challenge of the Quest: { done, first, tries, score, ...what was found } (see fieldbook.js). */
    window.QuestMinis.field = (host, o) => (B ? B.runQuest(o || {}, questStage(host, o || {})) : Promise.resolve({ done: false }));
  }

  if (typeof QuizDex === 'undefined' || !QuizDex || !QuizDex.register || !B) return;

  QuizDex.register({
    id: 'fieldguide', title: 'Field Guide', icon: '🐾', subject: 'science', min: 3, max: 14, steps: [3, 5, 7, 9, 11],
    blurb: 'Plant-eaters, meat-eaters and food chains. Rocks, minerals and precious metals.',
    start(ctx) {
      const L = ctx.level, little = L <= 5, quiet = L >= 8, names = L <= 5;
      const stage = ctx.stage, who = ctx.player || '';
      const KEY = 'quiz_fieldguide';
      let kept = {};
      try { kept = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { kept = {}; }
      if (!kept || typeof kept !== 'object') kept = {};
      const mine = kept[who || 'somebody'] = (kept[who || 'somebody'] && typeof kept[who || 'somebody'] === 'object') ? kept[who || 'somebody'] : {};
      if (!mine.seen || typeof mine.seen !== 'object') mine.seen = {};
      ['gold', 'geodes', 'games'].forEach(k => { mine[k] = Math.max(0, Number(mine[k]) || 0); });
      const save = () => { try { localStorage.setItem(KEY, JSON.stringify(kept)); return true; } catch (e) { return false; } };

      let gone = false, page = 0, timers = [], raf = 0, rounds = [], at = 0, stars = 0, half = 'both', marks = {}, greeted = -1;
      const alive = () => !gone && ctx.alive();
      const clearAll = () => { page += 1; timers.forEach(clearTimeout); timers = []; if (raf) cancelAnimationFrame(raf); raf = 0; };
      const later = (fn, ms) => { const p = page; timers.push(setTimeout(() => { if (alive() && p === page) fn(); }, ms)); };
      this.stop = () => { gone = true; clearAll(); save(); };
      ctx.learned().then(m => { marks = m || {}; }).catch(() => { marks = {}; });

      // ---- the voice ----
      // (gneiss is said like nice: the voice is given the sound, and is not told twice)
      const spoken = t => String(t).replace(/, said like nice,/g, '').replace(/\bGneiss\b/g, 'Nice').replace(/\bgneiss\b/g, 'nice');
      const say = (text, always) => Promise.resolve(ctx.say(spoken(text), always ? { always: true } : undefined));
      async function tell(text, least) {
        const began = Date.now();
        const said = await say(text);
        const left = (least || 0) - (Date.now() - began);
        if (said && left > 0) await wait(left);
        return said;
      }
      /** The question, and for a player who cannot read yet, every choice by name, lit up as it is named. */
      async function askAloud(r, root, always, text) {
        const p = page;
        if (quiet && !always) return;
        if (at === 0 && !always && greeted !== p && !root.classList.contains('ready')) {      // (a hands-on first round has said what to do instead)
          greeted = p;
          if (!(await say(B.SAYS[half])) || p !== page) return;
        }
        if (!(await say(text || r.ask, always)) || p !== page || !names) return;
        for (const el of root.querySelectorAll('.qg-fg-act [data-name]')) {
          if (p !== page || root.classList.contains('answered')) return;
          if (el.disabled || (el.closest('.qg-fg-later') && !root.classList.contains('ready'))) continue;      // (not there yet, or already tried)
          el.classList.add('qg-saying');
          const ok = await say(el.dataset.name, always);
          el.classList.remove('qg-saying');
          if (!ok) return;
        }
      }
      const line = (root, words) => { const el = root.querySelector('.qg-say'); if (el) el.textContent = words; };

      // ---- the cover ----
      function cover() {
        clearAll();
        const J = B.journal(), have = list => list.filter(e => mine.seen[e.key]).length;
        const living = have(J.animals) + have(J.chains), stones = have(J.rocks);
        stage.innerHTML = `
          <div class="qg-round qg-fg qg-fg-home">
            <div class="qg-fg-page qg-fg-cover">${RULER}
              <div class="qg-fg-title"><span aria-hidden="true">🐾</span> Field Guide</div>
              <div class="qg-fg-who">${who ? `Explorer: <b>${esc(who)}</b>` : 'A field journal for an explorer'}</div>
              <div class="qg-fg-halves">
                <button type="button" class="qg-fg-half living" data-half="living" data-name="Living things">
                  <span class="qg-fg-collage">${pic('🦁')}${pic('🐇')}${pic('draw:grass')}</span><b>Living Things</b><small>Who eats what?</small></button>
                <button type="button" class="qg-fg-half rocks" data-half="rocks" data-name="Rocks and metals">
                  <span class="qg-fg-collage">${pic('rock:granite')}${pic('metal:gold')}${pic('rock:obsidian')}</span><b>Rocks &amp; Metals</b><small>Rocks, gold and more</small></button>
              </div>
              <button type="button" class="qg-fg-half both" data-half="both" data-name="A bit of both">
                <span class="qg-fg-collage">${pic('🦉')}${pic('rock:sandstone')}</span><b>A bit of both</b></button>
              <button type="button" class="qg-fg-journal" data-do="journal"><span><span aria-hidden="true">📔</span> <b>My journal</b></span><small>${living} living things · ${stones} rocks and metals${mine.gold ? ` · ${many(mine.gold, 'gold fleck')}` : ''}</small></button>
            </div>
            <div class="qg-foot"><button type="button" class="qg-again" data-do="hear">🔊 Again</button><div class="qg-say" aria-live="polite"></div></div>
          </div>`;
        const root = stage.querySelector('.qg-fg');
        const hello = mine.games ? B.SAYS.helloAgain : B.SAYS.hello;
        root.querySelectorAll('[data-half]').forEach(b => b.addEventListener('click', () => { ctx.pop(); begin(b.dataset.half); }));
        root.querySelector('[data-do="journal"]').addEventListener('click', () => { ctx.pop(); journalPage('animals'); });
        root.querySelector('[data-do="hear"]').addEventListener('click', () => say(hello, true));
        line(root, hello);
        say(hello);
      }

      function begin(h) {
        half = h;
        rounds = B.deal(L, h, { marks });
        at = 0;
        stars = 0;
        greeted = -1;
        showRound();
      }

      // ---- the journal: everything found so far, taped in ----
      function journalPage(tab) {
        clearAll();
        const J = B.journal(), list = J[tab] || J.animals;
        const tabs = [['animals', '🐾', 'Animals'], ['chains', '🌿', 'Food chains'], ['rocks', '⛰️', 'Rocks & metals']];
        const count = key => J[key].filter(e => mine.seen[e.key]).length;
        stage.innerHTML = `
          <div class="qg-round qg-fg qg-fg-book">
            <div class="qg-fg-page">${RULER}
              <div class="qg-fg-jhead"><b>📔 ${esc(who ? who + "'s field journal" : 'My field journal')}</b>
                <small>${many(mine.gold, 'gold fleck')} panned · ${many(mine.geodes, 'geode')} cracked</small></div>
              <div class="qg-fg-jtabs" role="tablist">${tabs.map(([key, icon, name]) =>
                `<button type="button" role="tab" class="qg-fg-jtab ${key === tab ? 'on' : ''}" aria-selected="${key === tab}" data-tab="${key}"><span aria-hidden="true">${icon}</span> ${esc(name)} <i>${count(key)}/${J[key].length}</i></button>`).join('')}</div>
              <div class="qg-fg-jgrid ${tab}">${list.map(e => (mine.seen[e.key]
                ? `<button type="button" class="qg-fg-jcard" data-fact="${esc(e.label + '. ' + e.fact)}"><span class="qg-fg-photo">${pic(e.pic)}</span><b>${esc(e.label)}</b></button>`
                : '<div class="qg-fg-jcard unknown" aria-label="Not found yet"><span class="qg-fg-photo">?</span><b>&nbsp;</b></div>')).join('')}</div>
            </div>
            <div class="qg-foot"><button type="button" class="quiz-big plain" data-do="back">‹ Back</button><div class="qg-say" aria-live="polite"></div></div>
          </div>`;
        const root = stage.querySelector('.qg-fg');
        root.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { ctx.pop(); journalPage(b.dataset.tab); }));
        root.querySelectorAll('[data-fact]').forEach(b => b.addEventListener('click', () => { line(root, b.dataset.fact); say(b.dataset.fact, true); }));
        root.querySelector('[data-do="back"]').addEventListener('click', () => { ctx.pop(); cover(); });
        if (tab === 'animals') say(B.SAYS.journal);
      }

      // ---- a round ----
      function showRound() {
        if (!alive()) return;
        if (at >= rounds.length) {
          mine.games += 1;
          save();
          return ctx.finish(Math.round(100 * stars / Math.max(1, rounds.length)));
        }
        clearAll();
        const r = rounds[at];
        ctx.ahead([r.ask, r.praise, r.miss].filter(Boolean).concat(at + 1 < rounds.length ? [rounds[at + 1].ask] : []));
        switch (r.kind) {
          case 'sort': case 'kinds': return sortRound(r);
          case 'chain': return chainRound(r);
          case 'pan': return panRound(r);
          case 'geode': return geodeRound(r);
          case 'float': return floatRound(r);
          case 'magnet': return magnetRound(r);
          case 'streak': return streakRound(r);
          default: return choiceRound(r);
        }
      }

      /** The page a round is played on: its tab, the question, what to do, and the line along the bottom. */
      function frame(r, inner, cls, ask) {
        const tab = r.half === 'living' ? '<span aria-hidden="true">🐾</span> Living Things' : '<span aria-hidden="true">⛰️</span> Rocks &amp; Metals';
        stage.innerHTML = ctx.head(at, rounds.length, stars) + `
          <div class="qg-round qg-fg ${r.half} k-${r.kind} ${cls || ''}">
            <div class="qg-fg-page">${RULER}<div class="qg-fg-tab">${tab}</div>
              <div class="qg-fg-ask">${esc(ask || r.ask)}</div>
              <div class="qg-fg-act">${inner}</div>
            </div>
            <div class="qg-foot"><button type="button" class="qg-again" data-do="hear">🔊 ${quiet ? 'Read it to me' : 'Again'}</button><div class="qg-say" aria-live="polite"></div></div>
          </div>`;
        const root = stage.querySelector('.qg-fg');
        root.querySelector('[data-do="hear"]').addEventListener('click', () => askAloud(r, root, true, root.querySelector('.qg-fg-ask').textContent));
        root.querySelectorAll('[data-hear]').forEach(el => el.addEventListener('click', () => say(el.dataset.hear, true)));
        if (typeof window !== 'undefined') window.FieldGuideNow = r;               // (for the checks: the round on the screen)
        return root;
      }

      /** Taped into the journal: what this round showed. */
      function noted(r) {
        B.sees(r).forEach(k => { mine.seen[k] = 1; });
        save();
      }

      /** After an answer: the reason, said; a small player is carried on, a bigger one taps Next. */
      async function after(r, root, words) {
        const p = page;
        line(root, words);
        at += 1;
        if (little) {
          await tell(words, 1800);
          if (alive() && p === page) showRound();
          return;
        }
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'quiz-big qg-fg-next';
        more.textContent = at >= rounds.length ? 'Finish ▶' : 'Next ▶';
        more.addEventListener('click', () => { if (p === page) { ctx.pop(); showRound(); } });
        root.querySelector('.qg-foot').appendChild(more);
        if (!quiet) say(words);
      }

      /** Choices that answer the round: one right, the first try is the star. A small player tries again.
       *  opts: { before(el, right, retry): an animation first; intercept(el): a tap used for something else; used: a wrong one is not tried twice } */
      function answerable(r, root, opts) {
        opts = opts || {};
        const buttons = [...root.querySelectorAll('[data-choice]')];
        let tries = 0, done = false, busy = false;
        const settle = (right, el) => {
          done = true;
          const first = right && tries === 0;
          if (first) stars += 1;
          ctx.mark(r.skill, r.item, first);
          buttons.forEach(b => { b.disabled = true; if (b.dataset.choice === r.answer) b.classList.add('right'); else if (b !== el) b.classList.add('dim'); });
          if (!right && el) el.classList.add('wrong');
          root.classList.add('answered');
          ctx.sound(right);
          noted(r);
          after(r, root, right ? r.praise : r.miss);
        };
        buttons.forEach(el => el.addEventListener('click', async () => {
          if (done || busy || el.disabled) return;
          if (opts.intercept && opts.intercept(el)) return;
          const right = el.dataset.choice === r.answer;
          if (opts.before) {
            busy = true;
            await opts.before(el, right);
            busy = false;
            if (!alive() || done) return;
          }
          if (right) return settle(true, el);
          if (!little) return settle(false, el);
          tries += 1;
          el.classList.add('wrong');
          ctx.sound(false);
          const words = opts.wrong ? opts.wrong(el) : `Not ${el.dataset.name}. Try another one.`;
          line(root, words);
          await tell(words, 900);
          el.classList.remove('wrong');
          if (opts.used) el.disabled = true;
        }));
      }

      function choiceRound(r) {
        const show = r.show ? `<div class="qg-fg-show">${photo(r.show.pic, r.show.label, r.show.name, r.kind === 'teeth' ? 'jaw' : '')}${r.also ? photo(r.also.pic, r.also.label, r.also.name) : ''}</div>` : '';
        const root = frame(r, (r.chain ? strip(r.chain) : '') + (r.ring ? ring(r) : '') + show + choicesHtml(r));
        answerable(r, root);
        askAloud(r, root, false);
      }

      // ---- animals into baskets, rocks into groups ----
      function sortRound(r) {
        const hint = r.kind === 'sort' ? B.SAYS.sortHint : B.SAYS.kindsHint;
        const items = r.items.map(it => `<button type="button" class="qg-fg-item" data-item="${esc(it.id)}" data-name="${esc(it.name)}"><span class="qg-fg-photo">${pic(it.pic)}</span><b>${esc(it.label)}</b></button>`).join('');
        const baskets = r.baskets.map(b => `<button type="button" class="qg-fg-basket" data-basket="${b.id}" data-name="${esc(b.name)}"><span class="qg-fg-bpic">${pic(b.pic)}</span><b>${esc(b.label)}</b>${b.small ? `<small>${esc(b.small)}</small>` : ''}<span class="qg-fg-in"></span></button>`).join('');
        const root = frame(r, `<div class="qg-fg-tray n${r.items.length}">${items}</div><div class="qg-fg-hint">${esc(hint)}</div><div class="qg-fg-baskets n${r.baskets.length}">${baskets}</div>`);
        const firstTry = {};
        r.items.forEach(it => { firstTry[it.id] = true; });
        let mistakes = 0, placed = 0, finished = false;
        const itemEl = id => root.querySelector(`[data-item="${id}"]`);
        function put(it, bid, fixed) {
          const el = itemEl(it.id);
          el.classList.add('placed');
          el.disabled = true;
          root.querySelector(`[data-basket="${bid}"] .qg-fg-in`).insertAdjacentHTML('beforeend', `<span class="qg-fg-mini${fixed ? ' fixed' : ''}" title="${esc(it.label)}">${pic(it.pic)}</span>`);
          placed += 1;
          ctx.mark(r.skill, it.item, firstTry[it.id]);
        }
        async function tryPut(id, bid) {
          const it = r.items.find(x => x.id === id), el = itemEl(id);
          if (!it || !el || el.classList.contains('placed') || finished) return;
          if (it.answer === bid) {
            ctx.pop();
            put(it, bid, false);
            line(root, it.why);
            if (placed === r.items.length) return finish();
            if (!quiet) say(it.why);
            return;
          }
          firstTry[id] = false;
          mistakes += 1;
          ctx.sound(false);
          el.classList.add('wrong');
          later(() => el.classList.remove('wrong'), 600);
          const words = `Not that one. ${it.why}`;
          line(root, words);
          if (!little) {                                    // a bigger player has had a try: it goes where it belongs
            put(it, it.answer, true);
            if (placed === r.items.length) return finish(words);
          }
          if (!quiet) say(words);
        }
        function finish(last) {
          finished = true;
          const first = mistakes === 0;
          if (first) stars += 1;
          root.classList.add('answered');
          ctx.sound(first);
          noted(r);
          after(r, root, (last ? last + ' ' : '') + (first ? r.praise : 'All sorted now.'));
        }
        wireSort(root, { tryPut, hear: text => say(text) });
        askAloud(r, root, false);
      }

      // ---- a food chain, card by card ----
      function chainRound(r) {
        const n = r.links.length;
        const slots = r.links.map((c, i) => (i ? '<span class="qg-fg-arrow" aria-hidden="true">→</span>' : '') +
          `<span class="qg-fg-slot ${i ? '' : 'filled'}" data-slot="${i}">${i ? '<span class="qg-fg-p">?</span><b>&nbsp;</b>' : `<span class="qg-fg-p">${pic(c.pic)}</span><b>${esc(c.label)}</b>`}</span>`).join('');
        const tray = r.tray.map(c => `<button type="button" class="qg-fg-card" data-card="${esc(c.id)}" data-name="${esc(c.name)}"><span class="qg-fg-p">${pic(c.pic)}</span><b>${esc(c.label)}</b></button>`).join('');
        const root = frame(r, `<div class="qg-fg-chain n${n}">${slots}</div>
          <div class="qg-fg-legend">${r.words ? 'The arrow means <b>is eaten by</b>.' : 'Each one is eaten by the next.'}</div>
          <div class="qg-fg-tray chain n${r.tray.length}">${tray}</div>`);
        let next = 1, mistakes = 0, finished = false;
        const mark = () => root.querySelectorAll('[data-slot]').forEach(s => s.classList.toggle('next', Number(s.dataset.slot) === next));
        mark();
        root.querySelectorAll('[data-card]').forEach(el => el.addEventListener('click', async () => {
          if (finished || el.disabled) return;
          const id = el.dataset.card, want = r.links[next];
          if (id === want.id) {
            ctx.pop();
            el.disabled = true;
            el.classList.add('placed');
            const slot = root.querySelector(`[data-slot="${next}"]`);
            slot.classList.add('filled');
            slot.innerHTML = `<span class="qg-fg-p">${pic(want.pic)}</span><b>${esc(want.label)}</b>`;
            next += 1;
            mark();
            if (next >= n) {
              finished = true;
              root.querySelectorAll('[data-card]').forEach(c => { c.disabled = true; if (!c.classList.contains('placed')) c.classList.add('dim'); });
              const first = mistakes === 0;
              if (first) stars += 1;
              ctx.mark(r.skill, r.item, first);
              root.classList.add('answered');
              ctx.sound(true);
              noted(r);
              return after(r, root, r.praise);
            }
            if (!quiet) say(want.label);
            return;
          }
          mistakes += 1;
          ctx.sound(false);
          el.classList.add('wrong');
          later(() => el.classList.remove('wrong'), 600);
          const prev = r.links[next - 1];
          const words = id === r.stray ? B.SAYS.stray : (next === 1 ? B.SAYS.notYetPlant : `Not yet. What eats ${prev.name.replace(/^(a|an) /, 'the ')}?`);
          line(root, words);
          if (!quiet || little) say(words);
        }));
        askAloud(r, root, false);
      }

      // ---- pan for gold ----
      function panRound(r) {
        const S = r.item === 'pan:why' ? 250 : 300;                 // (a question in words needs the room below)
        const root = frame(r, `<div class="qg-fg-panbox" style="width:${S}px;height:${S}px"><canvas class="qg-fg-pan" aria-label="The gold pan. Draw circles on it to swirl the water."></canvas>
            <div class="qg-fg-washed" aria-hidden="true"><i></i></div></div>
          <div class="qg-fg-pantools"><button type="button" class="qg-again qg-fg-swirl" data-do="swirl">🌀 Swirl it with me</button></div>
          <div class="qg-fg-later">${choicesHtml(r)}</div>`, '', B.SAYS.panStart);
        const p = page, bar = root.querySelector('.qg-fg-washed i'), help = root.querySelector('[data-do="swirl"]');
        const toy = panToy({
          canvas: root.querySelector('canvas'), size: S, flecks: r.flecks, live: () => alive() && p === page,
          onWashed: k => { bar.style.width = Math.round(100 * k) + '%'; },
          onCount: k => { ctx.pop(); say((NUMBERS[k] || String(k)) + '!', true); },
          onReady: async () => {
            mine.gold += r.flecks;
            save();
            root.classList.add('ready');
            root.querySelector('.qg-fg-ask').textContent = r.ask;
            if (!quiet) { if (!(await say(B.SAYS.panDone)) || p !== page) return; }
            if (little && r.item === 'pan:count') { line(root, B.SAYS.panCount); if (!(await say(B.SAYS.panCount)) || p !== page) return; }
            askAloud(r, root, false);
          },
        });
        help.addEventListener('click', () => { if (!toy.done()) { toy.help(); ctx.pop(); } });
        later(() => { if (!toy.done() && toy.washed() < 0.15 && !toy.helping()) { line(root, B.SAYS.panHelp); help.classList.add('nudge'); if (!quiet) say(B.SAYS.panHelp); } }, 8000);
        answerable(r, root);
        if (!quiet) say(B.SAYS.panStart);
      }

      // ---- crack a geode ----
      function geodeRound(r) {
        const root = frame(r, `<div class="qg-fg-geodebox" role="button" tabindex="0" aria-label="The geode. Tap it with the hammer.">${geodeMarkup(Art.seeded('geode' + Math.random()))}
            <span class="qg-fg-hammer" aria-hidden="true">🔨</span></div>
          <div class="qg-fg-later">${choicesHtml(r)}</div>`, '', B.SAYS.geodeStart);
        const p = page, box = root.querySelector('.qg-fg-geodebox'), art = root.querySelector('.qg-fg-geode'), hammer = root.querySelector('.qg-fg-hammer');
        let taps = 0, open = false;
        const hit = async () => {
          if (open) return;
          taps += 1;
          hammer.classList.remove('swing');
          void hammer.offsetWidth;
          hammer.classList.add('swing');
          art.classList.add('c' + Math.min(3, taps));
          ctx.pop();
          if (taps < 3) { if (!quiet) say(B.SAYS.geodeTap); return; }
          open = true;
          art.classList.add('open');
          root.classList.add('ready');
          mine.geodes += 1;
          save();
          root.querySelector('.qg-fg-ask').textContent = r.ask;
          ctx.sound(true);
          if (!quiet) { if (!(await say(B.SAYS.geodeOpen)) || p !== page) return; }
          askAloud(r, root, false);
        };
        box.addEventListener('click', hit);
        box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit(); } });
        answerable(r, root);
        if (!quiet) say(B.SAYS.geodeStart);
      }

      // ---- which rock floats? ----
      function floatRound(r) {
        const drops = r.choices.map((c, i) => `<span class="qg-fg-drop lane${i}" data-drop="${esc(c.id)}">${pic(c.pic)}</span>`).join('');
        const root = frame(r, `${choicesHtml(r)}<div class="qg-fg-tank"><i class="qg-fg-surface" aria-hidden="true"></i>${drops}</div>`);
        const drop = id => { const el = root.querySelector(`[data-drop="${id}"]`); if (el && !el.classList.contains('in')) el.classList.add('in', id === 'pumice' ? 'floats' : 'sinks'); };
        answerable(r, root, {
          used: true,
          before: async (el, right) => {
            if (little && !right) drop(el.dataset.choice); else r.choices.forEach(c => drop(c.id));
            ctx.pop();
            if (!quiet) say(B.SAYS.floatGo);
            await wait(1300);
          },
          wrong: el => `Plop! ${cap(el.dataset.choice)} sinks. Try another one.`,
        });
        askAloud(r, root, false);
      }

      // ---- which one will the magnet pick up? ----
      function magnetRound(r) {
        const root = frame(r, `<div class="qg-fg-magnetbox"><span class="qg-fg-magnet" aria-hidden="true">🧲</span>${choicesHtml(r)}</div>`);
        const box = root.querySelector('.qg-fg-magnetbox'), magnet = root.querySelector('.qg-fg-magnet');
        answerable(r, root, {
          used: true,
          before: async (el, right) => {
            const k = box.getBoundingClientRect(), e = el.querySelector('.qg-fg-photo').getBoundingClientRect();
            magnet.style.left = (e.left + e.width / 2 - k.left - 34) + 'px';
            magnet.style.top = Math.max(0, e.top - k.top - 64) + 'px';
            if (!quiet) say(B.SAYS.magnetGo);
            await wait(520);
            if (right) { el.classList.add('stuck'); ctx.pop(); } else el.classList.add('nopull');
            await wait(right ? 600 : 700);
            if (!right) { el.classList.remove('nopull'); magnet.style.top = ''; magnet.style.left = ''; }
          },
          wrong: el => `${cap(el.dataset.name)} does not stick to the magnet. Try another one.`,
        });
        askAloud(r, root, false);
      }

      // ---- the streak test ----
      function streakRound(r) {
        const lanes = r.choices.map(c => `<span class="qg-fg-lane" data-lane="${esc(c.id)}"><span>${esc(c.label.slice(-1))}</span><i style="background:${r.streaks[c.id]}"></i></span>`).join('');
        const root = frame(r, `${choicesHtml(r)}<div class="qg-fg-tile" aria-label="The white streak tile">${lanes}</div>`, 'rubbing', B.SAYS.streakRub);
        const p = page, rubbed = new Set();
        answerable(r, root, {
          intercept: el => {
            if (rubbed.size >= 2) return false;
            const id = el.dataset.choice;
            if (rubbed.has(id)) { say(B.SAYS.streakRub); return true; }
            rubbed.add(id);
            ctx.pop();
            el.classList.add('rub');
            root.querySelector(`[data-lane="${id}"]`).classList.add('rubbed');
            if (rubbed.size === 2) {
              later(async () => {
                root.classList.remove('rubbing');
                root.querySelector('.qg-fg-ask').textContent = B.SAYS.streakPick;
                if (!quiet || little) { if (!(await say(B.SAYS.streakPick)) || p !== page) return; }
              }, 1100);
            }
            return true;
          },
        });
        if (!quiet) say(B.SAYS.streakRub);
      }

      cover();
    },
  });
})();
