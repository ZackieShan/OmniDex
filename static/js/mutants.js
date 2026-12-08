/* OmniDex mutants.js — Mutant Maker, QuizDex's game of genes: the screen.
 *
 * Three ways in. The challenges: eight gene puzzles a game, dealt by genes.js for the player's
 * level (beads for the smallest players, letters and Punnett squares later, then family trees,
 * test crosses, mutations, the two real exceptions and natural selection), each with its
 * reason said after. The Monster Lab and the Animal Lab: pick two parents, make babies, and
 * watch a family tree grow over four generations; gene goggles show the genes everybody
 * carries, and the mutation ray changes one. The trees are kept on this screen, for each player.
 *
 * Every creature is drawn here from its genes, as original vector art: monsters, Mendel's pea
 * plants, guinea pigs, Labradors, fruit flies, snapdragons, cattle and mice.
 */
/* global QuizDex, Genes, _esc */
const Mutants = (function () {
  'use strict';
  const G = typeof Genes !== 'undefined' ? Genes : null;
  const KEEP = 'quiz_mutants';
  const esc = s => (typeof _esc === 'function' ? _esc(s)
    : String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'));
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // =========================================================================================
  // The art: every creature drawn from its genes, in a box 120 by 120
  // =========================================================================================
  const svg = (inner, cls) => `<svg class="qg-mm-art${cls ? ' ' + cls : ''}" viewBox="0 0 120 120" aria-hidden="true">${inner}</svg>`;
  const sparkle = (x, y, r, fill) => `<path d="M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28}L${x + r} ${y}L${x + r * 0.28} ${y + r * 0.28}L${x} ${y + r}L${x - r * 0.28} ${y + r * 0.28}L${x - r} ${y}L${x - r * 0.28} ${y - r * 0.28}Z" fill="${fill}"/>`;
  const f1 = n => Math.round(n * 10) / 10;

  function monster(L) {
    const blue = L.color !== 'r', glow = L.glow === 'r';
    const body = blue ? '#4ea3ff' : '#ff8fc8', edge = blue ? '#1f63b5' : '#c4428a', dark = blue ? '#2f78d6' : '#e2589f';
    let s = '';
    if (glow) s += '<circle cx="60" cy="66" r="57" fill="#c6ff7a" opacity="0.13"/><circle cx="60" cy="66" r="48" fill="#c6ff7a" opacity="0.2"/>';
    if (L.wings === 'D') {
      s += '<path d="M31 60C9 42 2 62 8 80C14 73 18 77 20 86C24 78 28 80 33 84Z" fill="#b49cff" stroke="#7a5fd1" stroke-width="2.5" stroke-linejoin="round"/>';
      s += '<path d="M89 60C111 42 118 62 112 80C106 73 102 77 100 86C96 78 92 80 87 84Z" fill="#b49cff" stroke="#7a5fd1" stroke-width="2.5" stroke-linejoin="round"/>';
    }
    const tail = L.tail === 'r' ? 'M86 94C102 104 117 90 108 81C101 75 93 84 100 89' : 'M86 94Q106 100 113 82';
    s += `<path d="${tail}" fill="none" stroke="${edge}" stroke-width="10" stroke-linecap="round"/><path d="${tail}" fill="none" stroke="${body}" stroke-width="5.5" stroke-linecap="round"/>`;
    if (L.tail !== 'r') s += `<circle cx="113" cy="81" r="5.5" fill="${dark}" stroke="${edge}" stroke-width="2"/>`;
    s += `<ellipse cx="44" cy="106" rx="11" ry="6.5" fill="${edge}"/><ellipse cx="76" cy="106" rx="11" ry="6.5" fill="${edge}"/>`;
    s += `<path d="M60 24C86 24 94 48 94 70C94 96 79 106 60 106C41 106 26 96 26 70C26 48 34 24 60 24Z" fill="${body}" stroke="${glow ? '#e4ffb0' : edge}" stroke-width="3.5"/>`;
    s += '<ellipse cx="60" cy="87" rx="21" ry="13" fill="#fff" opacity="0.22"/>';
    if (L.spots === 'D') s += [[37, 76, 5.5], [83, 74, 4.6], [48, 97, 4], [73, 97, 5], [60, 33, 3.6]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${dark}"/>`).join('');
    if (L.horns === 'D') {
      s += '<path d="M42 32Q36 18 33 5Q46 14 54 27Z" fill="#f1dfb8" stroke="#a58c58" stroke-width="2" stroke-linejoin="round"/>';
      s += '<path d="M78 32Q84 18 87 5Q74 14 66 27Z" fill="#f1dfb8" stroke="#a58c58" stroke-width="2" stroke-linejoin="round"/>';
    }
    if (L.eyes === 'r') s += '<circle cx="60" cy="53" r="15" fill="#fff" stroke="#1a1a2e" stroke-width="2.2"/><circle cx="62" cy="56" r="7.5" fill="#1a1a2e"/><circle cx="65.5" cy="52" r="2.5" fill="#fff"/>';
    else {
      s += '<circle cx="47" cy="54" r="10" fill="#fff" stroke="#1a1a2e" stroke-width="2"/><circle cx="73" cy="54" r="10" fill="#fff" stroke="#1a1a2e" stroke-width="2"/>';
      s += '<circle cx="49" cy="56" r="5" fill="#1a1a2e"/><circle cx="75" cy="56" r="5" fill="#1a1a2e"/><circle cx="51" cy="53" r="1.8" fill="#fff"/><circle cx="77" cy="53" r="1.8" fill="#fff"/>';
    }
    s += '<path d="M47 77Q60 88 73 77" fill="none" stroke="#1a1a2e" stroke-width="3" stroke-linecap="round"/><path d="M55.5 80.6L58.2 86L60.8 81.8Z" fill="#fff"/>';
    if (glow) s += sparkle(15, 26, 6, '#e9ffb8') + sparkle(105, 20, 5, '#e9ffb8') + sparkle(9, 98, 4.5, '#e9ffb8');
    return s;
  }

  function peaSeed(x, y, wrinkled, ink) {
    if (!wrinkled) return `<circle cx="${x}" cy="${y}" r="5.8" fill="${ink[0]}" stroke="${ink[1]}" stroke-width="1.4"/><circle cx="${x - 1.8}" cy="${y - 1.9}" r="1.5" fill="#fff" opacity="0.65"/>`;
    let d = '';
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? 4.4 : 6.2; d += `${i ? 'L' : 'M'}${f1(x + Math.cos(a) * r)} ${f1(y + Math.sin(a) * r)}`; }
    return `<path d="${d}Z" fill="${ink[0]}" stroke="${ink[1]}" stroke-width="1.3" stroke-linejoin="round"/><path d="M${x - 3} ${y - 1}q3 2.6 6 0" fill="none" stroke="${ink[1]}" stroke-width="1.1"/>`;
  }
  function pea(L) {
    const tall = L.height !== 'r', top = tall ? 14 : 48;
    const petal = L.flower === 'r' ? ['#f4f1ea', '#a9a294'] : ['#9b5de5', '#6a35b0'];
    const pod = L.pod === 'r' ? ['#e8d44d', '#a8962a'] : ['#57b856', '#2f7a2e'];
    const seed = L.seed === 'r' ? ['#7cc243', '#4c8a22'] : ['#f2d64b', '#a8902a'];
    let s = `<path d="M49 94C44 ${top + 54} 55 ${top + 30} 48 ${top + 8}" fill="none" stroke="#3f8f3a" stroke-width="4.5" stroke-linecap="round"/>`;
    (tall ? [80, 62, 44] : [82, 68]).forEach((y, i) => {
      const right = i % 2, x = right ? 60 : 38;
      s += `<ellipse cx="${x}" cy="${y}" rx="12" ry="5.5" transform="rotate(${right ? 22 : -22} ${x} ${y})" fill="#5fbf5a" stroke="#3f8f3a" stroke-width="1.5"/>`;
    });
    if (tall) s += '<path d="M51 52q10 -4 12 4q1 6 -5 5" fill="none" stroke="#3f8f3a" stroke-width="1.6" stroke-linecap="round"/>';
    const flower = (x, y) => [0, 72, 144, 216, 288].map(a => {
      const r = (a - 90) * Math.PI / 180;
      return `<circle cx="${f1(x + Math.cos(r) * 6)}" cy="${f1(y + Math.sin(r) * 6)}" r="5.6" fill="${petal[0]}" stroke="${petal[1]}" stroke-width="1.3"/>`;
    }).join('') + `<circle cx="${x}" cy="${y}" r="2.8" fill="#f6d35a"/>`;
    s += flower(38, top + 10) + flower(58, top + 4);
    s += '<path d="M28 96L70 96L66 116L32 116Z" fill="#c56a3d" stroke="#8a4423" stroke-width="2"/><rect x="25" y="90" width="48" height="8" rx="2.5" fill="#d9824f" stroke="#8a4423" stroke-width="2"/>';
    s += `<path d="M75 106C82 92 112 92 118 104C112 118 82 118 75 106Z" fill="${pod[0]}" stroke="${pod[1]}" stroke-width="2"/>`;
    [86, 97, 108].forEach(x => { s += peaSeed(x, 105, L.shape === 'r', seed); });
    return s;
  }

  function gpig(L) {
    const albino = L.albino === 'r', long = L.hair === 'r';
    const fur = albino ? ['#fbf7f2', '#bdb3a8', '#ffffff'] : (L.coat === 'r' ? ['#8a5a33', '#5e3a1f', '#b07c50'] : ['#2b2b30', '#8a8a98', '#4a4a54']);
    let s = '';
    if (long) s += `<path d="M20 72C16 92 24 108 30 110L40 104L48 113L57 104L66 113L75 104L84 113L93 104L101 110C110 98 110 82 105 72Z" fill="${fur[0]}" stroke="${fur[1]}" stroke-width="2" stroke-linejoin="round"/>`;
    else s += '<ellipse cx="40" cy="98" rx="8" ry="4.5" fill="#e9a3a0"/><ellipse cx="86" cy="98" rx="8" ry="4.5" fill="#e9a3a0"/>';
    s += `<path d="M22 70C20 50 42 40 64 42C90 44 106 56 104 76C102 92 84 98 62 98C40 98 24 90 22 70Z" fill="${fur[0]}" stroke="${fur[1]}" stroke-width="2.5"/>`;
    s += `<ellipse cx="74" cy="55" rx="18" ry="5.5" fill="${fur[2]}" opacity="0.5"/>`;
    if (long) {                                              // long hair: locks along the back, and strands down to the floor
      s += `<path d="M42 51q8 -8 16 -1q8 -8 16 -1q8 -8 16 -1q6 -5 12 2" fill="none" stroke="${fur[2]}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
      s += [34, 46, 58, 70, 82, 94].map(x => `<path d="M${x} 94q-3 8 0 15" fill="none" stroke="${fur[1]}" stroke-width="2.2" stroke-linecap="round" opacity="0.75"/>`).join('');
    }
    s += `<path d="M38 48C34 35 48 31 51 45Z" fill="${albino ? '#f2c4c4' : (L.coat === 'r' ? '#c98d74' : '#77686c')}" stroke="${fur[1]}" stroke-width="1.6"/>`;
    s += `<circle cx="34" cy="62" r="4.4" fill="${albino ? '#e0406a' : '#111'}"/><circle cx="35.5" cy="60.5" r="1.4" fill="#fff"/>`;
    s += '<ellipse cx="21.5" cy="73" rx="3.4" ry="2.7" fill="#d77a7a"/><path d="M23 78q3 3 7 1" fill="none" stroke="#5a3a2a" stroke-width="1.4" stroke-linecap="round"/>';
    return s;
  }

  function lab(L) {
    const fur = L.yellow === 'r' ? ['#e8c37a', '#a8823c', '#f6dca6'] : (L.coat === 'r' ? ['#6b3e26', '#40220f', '#8e5a3a'] : ['#26262b', '#8a8a96', '#40404a']);
    let s = `<path d="M100 58Q115 48 112 30" fill="none" stroke="${fur[1]}" stroke-width="9" stroke-linecap="round"/><path d="M100 58Q115 48 112 30" fill="none" stroke="${fur[0]}" stroke-width="5.5" stroke-linecap="round"/>`;
    [44, 58, 84, 97].forEach(x => { s += `<rect x="${x}" y="68" width="11" height="36" rx="4.5" fill="${fur[0]}" stroke="${fur[1]}" stroke-width="2"/>`; });
    s += `<path d="M38 60C38 49 46 46 57 46L93 46C104 46 109 54 109 63C109 73 103 81 93 81L55 81C44 81 38 71 38 60Z" fill="${fur[0]}" stroke="${fur[1]}" stroke-width="2.5"/>`;
    s += `<ellipse cx="76" cy="52" rx="20" ry="3.8" fill="${fur[2]}" opacity="0.55"/>`;
    s += `<path d="M24 30C38 22 52 30 50 46C48 58 36 62 26 58C18 52 16 38 24 30Z" fill="${fur[0]}" stroke="${fur[1]}" stroke-width="2.5"/>`;
    s += `<path d="M26 40C16 40 5 44 5 52C5 60 16 62 30 58Z" fill="${fur[0]}" stroke="${fur[1]}" stroke-width="2.5"/>`;
    s += '<ellipse cx="7.5" cy="49" rx="4" ry="3.4" fill="#111"/>';
    s += `<path d="M34 30C46 30 48 50 39 57C32 50 30 40 34 30Z" fill="${fur[1]}"/>`;
    s += '<circle cx="26" cy="40" r="3" fill="#111"/><circle cx="27" cy="39" r="1" fill="#fff"/>';
    s += '<path d="M33 58Q40 63 47 58" fill="none" stroke="#d63a2f" stroke-width="4.5" stroke-linecap="round"/>';
    return s;
  }

  function fly(L, c) {
    const black = L.body === 'r', brown = L.eyes === 'r', tiny = L.wings === 'r', male = !!(c && c.sex === 'm');
    const body = black ? ['#2e2a28', '#8a7a68', '#1c1715'] : ['#c9a46a', '#8a6a3a', '#7a5a2e'];
    const eye = brown ? ['#7a4a2a', '#3e2210'] : ['#d9332f', '#7e1512'];
    let s = [[53, 49, 33, 36], [52, 54, 28, 56], [54, 59, 33, 78], [67, 49, 87, 36], [68, 54, 92, 56], [66, 59, 87, 78]]
      .map(([a, b, x, y]) => `<path d="M${a} ${b}L${x} ${y}" stroke="${body[2]}" stroke-width="2.6" stroke-linecap="round"/>`).join('');
    const h = male ? 18 : 23, cy = 62 + h;
    s += `<ellipse cx="60" cy="${cy}" rx="${male ? 12.5 : 14.5}" ry="${h}" fill="${body[0]}" stroke="${body[1]}" stroke-width="2"/>`;
    [0.15, 0.45, 0.75].forEach(t => {
      const y = f1(cy - h + 2 * h * t + 4), w = male ? 11 : 13;
      s += `<path d="M${60 - w} ${y}Q60 ${f1(y + 5)} ${60 + w} ${y}" fill="none" stroke="${body[2]}" stroke-width="2.4" stroke-linecap="round"/>`;
    });
    if (male) s += `<path d="M48 ${cy + 6}Q60 ${cy + h + 8} 72 ${cy + 6}Q60 ${cy + h} 48 ${cy + 6}Z" fill="${body[2]}"/>`;
    s += `<ellipse cx="60" cy="52" rx="13" ry="12" fill="${body[0]}" stroke="${body[1]}" stroke-width="2"/>`;
    s += `<ellipse cx="60" cy="32" rx="12" ry="10" fill="${body[0]}" stroke="${body[1]}" stroke-width="2"/>`;
    s += `<path d="M56 24L50 12M64 24L70 12" stroke="${body[2]}" stroke-width="2.2" stroke-linecap="round"/>`;
    s += `<ellipse cx="50" cy="30" rx="6.5" ry="8" fill="${eye[0]}" stroke="${eye[1]}" stroke-width="1.6"/><ellipse cx="70" cy="30" rx="6.5" ry="8" fill="${eye[0]}" stroke="${eye[1]}" stroke-width="1.6"/>`;
    s += '<circle cx="48.5" cy="27" r="1.7" fill="#fff" opacity="0.8"/><circle cx="68.5" cy="27" r="1.7" fill="#fff" opacity="0.8"/>';
    if (tiny) {
      s += '<path d="M50 47C37 47 34 59 42 64C42 57 47 55 52 57Z" fill="#dcebfa" fill-opacity="0.85" stroke="#7fa6d1" stroke-width="1.8" stroke-linejoin="round"/>';
      s += '<path d="M70 47C83 47 86 59 78 64C78 57 73 55 68 57Z" fill="#dcebfa" fill-opacity="0.85" stroke="#7fa6d1" stroke-width="1.8" stroke-linejoin="round"/>';
    } else {
      s += '<ellipse cx="46" cy="77" rx="12" ry="32" transform="rotate(14 46 77)" fill="#e6f3ff" fill-opacity="0.5" stroke="#9cc0e6" stroke-width="1.8"/>';
      s += '<ellipse cx="74" cy="77" rx="12" ry="32" transform="rotate(-14 74 77)" fill="#e6f3ff" fill-opacity="0.5" stroke="#9cc0e6" stroke-width="1.8"/>';
      s += '<path d="M50 50L41 104M70 50L79 104" stroke="#9cc0e6" stroke-width="1.1" opacity="0.8"/>';
    }
    return s;
  }

  function snap(L) {
    const ink = L.color === 'D' ? ['#e5383b', '#9e1f22'] : (L.color === 'mid' ? ['#ff8fab', '#c4567a'] : ['#f4f1ea', '#a9a294']);
    let s = '<path d="M60 116L60 22" stroke="#3f8f3a" stroke-width="4.5" stroke-linecap="round"/>';
    s += '<path d="M60 104C44 100 38 88 40 80C50 84 58 94 60 104Z" fill="#5fbf5a"/><path d="M60 96C76 92 82 80 80 72C70 76 62 86 60 96Z" fill="#5fbf5a"/>';
    [[47, 70], [73, 61], [47, 50], [73, 41], [60, 25]].forEach(([x, y]) => {
      s += `<ellipse cx="${x}" cy="${y}" rx="12" ry="8.5" fill="${ink[0]}" stroke="${ink[1]}" stroke-width="1.7"/><ellipse cx="${x}" cy="${y + 7}" rx="7.5" ry="4.8" fill="${ink[0]}" stroke="${ink[1]}" stroke-width="1.5"/><circle cx="${x}" cy="${y + 2}" r="2.2" fill="#f6d35a"/>`;
    });
    return s;
  }

  function cow(L, c) {
    const roan = L.coat === 'mid', red = L.coat !== 'r';
    const fur = red ? ['#a0432a', '#5e2414'] : ['#f4f1ea', '#a9a294'];
    let s = `<path d="M106 54Q114 66 110 86" fill="none" stroke="${fur[1]}" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="110" cy="89" rx="4" ry="6" fill="${fur[1]}"/>`;
    [36, 50, 86, 99].forEach(x => { s += `<rect x="${x}" y="70" width="11" height="36" rx="3.5" fill="${fur[0]}" stroke="${fur[1]}" stroke-width="2"/><rect x="${x}" y="100" width="11" height="6" rx="2" fill="#3a2a20"/>`; });
    s += `<path d="M30 54C30 44 38 40 50 40L96 40C106 40 110 48 110 58C110 70 104 78 94 78L46 78C36 78 30 68 30 54Z" fill="${fur[0]}" stroke="${fur[1]}" stroke-width="2.5"/>`;
    if (roan) {
      let dots = '';
      for (let i = 0; i < 46; i++) { const x = 36 + (i * 37) % 70, y = 44 + (i * 23) % 32; dots += `<circle cx="${x}" cy="${y}" r="1.7" fill="#f4f1ea"/>`; }
      s += dots;
    }
    s += `<path d="M8 36C8 28 16 24 24 26L34 30C40 34 40 52 34 60C28 66 14 66 10 58Z" fill="${fur[0]}" stroke="${fur[1]}" stroke-width="2.5"/>`;
    if (roan) s += '<circle cx="22" cy="36" r="1.6" fill="#f4f1ea"/><circle cx="30" cy="44" r="1.6" fill="#f4f1ea"/><circle cx="18" cy="46" r="1.6" fill="#f4f1ea"/>';
    s += '<ellipse cx="14" cy="56" rx="9" ry="7" fill="#e6b8a8" stroke="#8a5a4a" stroke-width="1.5"/><circle cx="11" cy="56" r="1.3" fill="#5a3a2a"/><circle cx="17" cy="56" r="1.3" fill="#5a3a2a"/>';
    s += `<path d="M30 30C38 26 42 30 40 34" fill="${fur[0]}" stroke="${fur[1]}" stroke-width="2"/>`;
    s += `<path d="M14 26Q10 ${c && c.sex === 'm' ? 12 : 17} 18 ${c && c.sex === 'm' ? 14 : 19}M26 26Q30 ${c && c.sex === 'm' ? 12 : 17} 22 ${c && c.sex === 'm' ? 14 : 19}" fill="none" stroke="#e8dcc0" stroke-width="3.5" stroke-linecap="round"/>`;
    s += '<circle cx="20" cy="38" r="2.6" fill="#111"/>';
    return s;
  }

  function mouse(L) {
    const fur = L.fur === 'r' ? ['#f6f3ee', '#b9b0a6'] : ['#8a6a4a', '#5a4230'];
    let s = '<path d="M88 82C106 86 114 100 100 108" fill="none" stroke="#e0a3a0" stroke-width="3.2" stroke-linecap="round"/>';
    s += '<ellipse cx="46" cy="94" rx="7" ry="3.5" fill="#e0a3a0"/><ellipse cx="78" cy="94" rx="7" ry="3.5" fill="#e0a3a0"/>';
    s += `<ellipse cx="64" cy="76" rx="30" ry="19" fill="${fur[0]}" stroke="${fur[1]}" stroke-width="2.5"/>`;
    s += `<path d="M46 64C34 58 20 66 13 77C22 84 36 88 47 82Z" fill="${fur[0]}" stroke="${fur[1]}" stroke-width="2.5" stroke-linejoin="round"/>`;
    s += `<circle cx="44" cy="58" r="10" fill="${fur[0]}" stroke="${fur[1]}" stroke-width="2"/><circle cx="44" cy="58" r="5.5" fill="#e9a3a0"/>`;
    s += '<circle cx="29" cy="70" r="2.7" fill="#111"/><circle cx="13.5" cy="77" r="2.4" fill="#d77a7a"/>';
    return s;
  }

  /** One pea seed, big: round or wrinkled, yellow or green (Mendel's own two-gene cross was about seeds). */
  function seed(L) {
    const ink = L.seed === 'r' ? ['#7cc243', '#4c8a22'] : ['#f2d64b', '#a8902a'];
    if (L.shape !== 'r') return `<circle cx="60" cy="62" r="40" fill="${ink[0]}" stroke="${ink[1]}" stroke-width="4"/><circle cx="46" cy="47" r="10" fill="#fff" opacity="0.45"/>`;
    let d = '';
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, r = i % 2 ? 33 : 42; d += `${i ? 'L' : 'M'}${f1(60 + Math.cos(a) * r)} ${f1(62 + Math.sin(a) * r)}`; }
    return `<path d="${d}Z" fill="${ink[0]}" stroke="${ink[1]}" stroke-width="4" stroke-linejoin="round"/><path d="M40 56q10 8 20 0q10 -8 20 0M44 74q8 6 16 0" fill="none" stroke="${ink[1]}" stroke-width="3.5" stroke-linecap="round"/>`;
  }
  const DRAW = { monster, pea, gpig, lab, fly, snap, cattle: cow, mouse };
  /** A creature, drawn from its genes. */
  function draw(c, cls) { return svg(DRAW[c.kind](G.looks(c), c), cls); }

  /** What babies hide in before they arrive: an egg, a seed in the soil, or a blanket. */
  function cover(kind) {
    if (kind === 'monster') return svg('<path d="M60 14C84 14 98 52 98 76C98 100 82 112 60 112C38 112 22 100 22 76C22 52 36 14 60 14Z" fill="#fff4dc" stroke="#c9b48a" stroke-width="3"/><circle cx="46" cy="52" r="6" fill="#9fd3ff"/><circle cx="72" cy="70" r="8" fill="#ffc2e0"/><circle cx="52" cy="92" r="5" fill="#c6ff7a"/><circle cx="78" cy="40" r="4" fill="#ffd166"/>');
    if (kind === 'fly') return svg('<ellipse cx="60" cy="66" rx="17" ry="34" fill="#fbfbf6" stroke="#c9c1b0" stroke-width="2.5"/><path d="M56 32q-6 -14 -2 -22M64 32q6 -14 2 -22" fill="none" stroke="#c9c1b0" stroke-width="2.5" stroke-linecap="round"/>');
    if (kind === 'pea' || kind === 'snap') return svg('<path d="M10 108C24 84 96 84 110 108Z" fill="#7a5032" stroke="#4e321e" stroke-width="2.5"/><circle cx="60" cy="88" r="9" fill="#a8d672" stroke="#5f8a2e" stroke-width="2"/><path d="M60 80q2 -14 12 -18" fill="none" stroke="#5fbf5a" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="74" cy="60" rx="7" ry="4" transform="rotate(-28 74 60)" fill="#5fbf5a"/>');
    return svg('<path d="M14 94C14 66 30 44 60 44C90 44 106 66 106 94Z" fill="#7aa6d9" stroke="#4a6f9a" stroke-width="3"/><path d="M24 76H96M20 86H100" stroke="#e9f2fb" stroke-width="4" stroke-linecap="round" opacity="0.7"/><rect x="10" y="92" width="100" height="14" rx="6" fill="#4a6f9a"/>');
  }

  /** A DNA double helix: two strands and their rungs, in the colors of the beads. */
  function helix(w, h, turns) {
    const inks = ['#4ea3ff', '#ff8fc8', '#c6ff7a', '#ffd166', '#b49cff'];
    let a = '', b = '', rungs = '';
    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, x = f1(t * w), ph = t * Math.PI * 2 * turns;
      const y1 = f1(h / 2 + Math.sin(ph) * h * 0.38), y2 = f1(h / 2 - Math.sin(ph) * h * 0.38);
      a += `${i ? 'L' : 'M'}${x} ${y1}`; b += `${i ? 'L' : 'M'}${x} ${y2}`;
      if (i % 4 === 2) rungs += `<path d="M${x} ${y1}L${x} ${y2}" stroke="${inks[(i / 4 | 0) % inks.length]}" stroke-width="${f1(w / steps * 1.6)}" stroke-linecap="round"/>`;
    }
    return `<svg class="qg-mm-helix" viewBox="0 0 ${w} ${h}" aria-hidden="true">${rungs}<path d="${a}" fill="none" stroke="#e9f1fa" stroke-width="3"/><path d="${b}" fill="none" stroke="#2ed3c6" stroke-width="3"/></svg>`;
  }

  // ---- genes as beads: a big bead for a dominant copy, a small one for a recessive copy ------
  const isLight = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150; };
  /** A little sign inside a bead, for the genes that are not a color (beads without letters). */
  function glyph(gn, big, x, y) {
    const r = big ? 10.5 : 7, ink = '#1a1a2e', id = gn.id, dom = big;
    const k = r / 10;
    if (id === 'horns' && dom) return `<path d="M${x - 4 * k} ${y + 4 * k}Q${x - 2 * k} ${y - 2 * k} ${x + 1 * k} ${y - 6 * k}Q${x + 2 * k} ${y} ${x + 4 * k} ${y + 4 * k}Z" fill="#a58c58"/>`;
    if (id === 'eyes' && gn.D.l === 'E' && !gn.blend && gn.D.w === 'two eyes') return dom ? `<circle cx="${x - 3 * k}" cy="${y}" r="${2 * k}" fill="${ink}"/><circle cx="${x + 3 * k}" cy="${y}" r="${2 * k}" fill="${ink}"/>` : `<circle cx="${x}" cy="${y}" r="${2.6 * k}" fill="${ink}"/>`;
    if (id === 'spots' && dom) return `<circle cx="${x - 3 * k}" cy="${y - 2 * k}" r="${1.7 * k}" fill="#fff"/><circle cx="${x + 3 * k}" cy="${y + 1 * k}" r="${1.7 * k}" fill="#fff"/><circle cx="${x - 1 * k}" cy="${y + 4 * k}" r="${1.4 * k}" fill="#fff"/>`;
    if ((id === 'wings' && dom) || (id === 'wings' && gn.D.l === 'V')) return `<path d="M${x - 5 * k} ${y + 3 * k}Q${x} ${y - (dom ? 8 : 3) * k} ${x + 5 * k} ${y + 3 * k}" fill="none" stroke="${ink}" stroke-width="${1.6 * k}" stroke-linecap="round"/>`;
    if (id === 'tail') return dom ? `<path d="M${x - 5 * k} ${y + 2 * k}L${x + 5 * k} ${y - 3 * k}" stroke="${ink}" stroke-width="${1.8 * k}" stroke-linecap="round"/>` : `<path d="M${x - 4 * k} ${y + 3 * k}C${x + 5 * k} ${y + 4 * k} ${x + 4 * k} ${y - 5 * k} ${x} ${y - 2 * k}" fill="none" stroke="${ink}" stroke-width="${1.6 * k}" stroke-linecap="round"/>`;
    if (id === 'glow' && !dom) return sparkle(x, y, 5 * k, '#ffffff');
    if (id === 'shape' && !dom) return `<path d="M${x - 4 * k} ${y}q2 -3 4 0q2 3 4 0" fill="none" stroke="#5a4a14" stroke-width="${1.4 * k}"/>`;
    if (id === 'hair' && !dom) return `<path d="M${x - 5 * k} ${y}q2.5 -4 5 0q2.5 4 5 0" fill="none" stroke="#5e3a1f" stroke-width="${1.6 * k}"/>`;
    if (id === 'height') return `<path d="M${x} ${y + (dom ? 6 : 3) * k}L${x} ${y - (dom ? 6 : 2) * k}M${x - 3 * k} ${y - (dom ? 3 : 0) * k}L${x} ${y - (dom ? 6 : 3) * k}L${x + 3 * k} ${y - (dom ? 3 : 0) * k}" fill="none" stroke="#1d4d1a" stroke-width="${1.6 * k}" stroke-linecap="round"/>`;
    if (id === 'albino' && !dom) return `<circle cx="${x}" cy="${y}" r="${2.4 * k}" fill="#e0406a"/>`;
    return '';
  }
  /** One gene's two copies as beads (the dominant one first; a recessive copy that is hidden tucked behind it). */
  function beadPair(gn, pair, withLetters) {
    const key = G.keyOf(gn, pair), dl = gn.D.l, rl = gn.r.l;
    const bead = (big, x, y, l) => {
      const ink = big ? gn.D.ink : gn.r.ink, r = big ? 10.5 : 7;
      const dark = isLight(ink) ? '#1a1a2e' : '#ffffff';
      const letter = withLetters ? `<text x="${x}" y="${f1(y + (big ? 4.2 : 3))}" text-anchor="middle" font-size="${big ? 13 : 10}" font-weight="800" fill="${dark}">${l}</text>` : glyph(gn, big, x, y);
      return `<circle cx="${x}" cy="${y}" r="${r}" fill="${ink}" stroke="rgba(0,0,0,0.45)" stroke-width="1.4"/>${letter}`;
    };
    let s;
    if (key === 'DD') s = bead(true, 12, 12, dl) + bead(true, 35, 12, dl);
    else if (key === 'rr') s = bead(false, 14, 12, rl) + bead(false, 32, 12, rl);
    else s = bead(false, 29, 15, rl) + bead(true, 13, 12, dl);
    return `<svg class="qg-mm-bead k${key}" viewBox="0 0 47 24" aria-hidden="true">${s}</svg>`;
  }
  /** A creature's genes (only these), as beads, with or without letters. */
  function genesOf(c, ids, withLetters) {
    return `<span class="qg-mm-genes">${ids.map(id => {
      const gn = G.geneOf(c.kind, id);
      if (gn.blend) return `<span class="qg-mm-blend">${esc(G.letters(gn, c.genes[id]))}</span>`;
      return beadPair(gn, c.genes[id], withLetters);
    }).join('')}</span>`;
  }
  const sexMark = c => (c.sex ? `<i class="qg-mm-sex" aria-label="${c.sex === 'f' ? 'female' : 'male'}">${c.sex === 'f' ? '♀' : '♂'}</i>` : '');

  // =========================================================================================
  // The game
  // =========================================================================================
  let current = null;                      // the challenge on the screen (for the browser check)

  function register() {
    if (typeof QuizDex === 'undefined' || !QuizDex || !QuizDex.register || !G) return;
    QuizDex.register({
      id: 'mutants', title: 'Mutant Maker', icon: '🧬', subject: 'science', min: 4, max: 14, steps: [4, 6, 8, 10, 12],
      blurb: 'Breed monsters and animals and watch their traits pass down the family tree: dominant and recessive genes.',
      start(ctx) { game(ctx, this); },
    });
  }

  function game(ctx, self) {
    const L = ctx.level, little = L <= 5, quiet = L > 7, B = G.band(L);
    const who = ctx.player || 'somebody';
    let gone = false, page = 0, timers = [];
    const later = (fn, ms) => { const mine = page; timers.push(setTimeout(() => { if (!gone && mine === page && ctx.alive()) fn(); }, ms)); };
    const fresh = () => { page += 1; timers.forEach(clearTimeout); timers = []; return page; };
    const live = mine => !gone && mine === page && ctx.alive();
    self.stop = () => { gone = true; fresh(); current = null; };

    // ---- what is kept on this screen, for each player ----
    let all = {};
    try { all = JSON.parse(localStorage.getItem(KEEP) || '{}') || {}; } catch (e) { all = {}; }
    if (typeof all !== 'object' || Array.isArray(all)) all = {};
    const mine = all[who] = (all[who] && typeof all[who] === 'object') ? all[who] : {};
    if (!mine.trees || typeof mine.trees !== 'object') mine.trees = {};
    if (!mine.told || typeof mine.told !== 'object') mine.told = {};
    const save = () => { try { localStorage.setItem(KEEP, JSON.stringify(all)); return true; } catch (e) { return false; } };

    const say = (text, always) => ctx.say(text, always ? { always: true } : undefined);
    /** Say it, and stay on it at least this long (with the voice off there must still be time to read). */
    async function tell(text, least) {
      const began = Date.now();
      const said = await ctx.say(text);
      const left = (least || 0) - (Date.now() - began);
      if (left > 0) await wait(left);
      return said;
    }
    const line = text => { const el = ctx.stage.querySelector('.qg-say'); if (el) el.textContent = text; };

    // ---- the first page: the challenges, or a lab ----------------------------------------------
    function menu() {
      fresh();
      current = null;
      const hero = `<div class="qg-mm-hero">${draw(G.make('monster', { color: 'DD', horns: 'DD' }))}${helix(220, 96, 2)}${draw(G.make('monster', { color: 'rr', glow: 'rr', eyes: 'rr' }))}</div>`;
      ctx.stage.innerHTML = `
        <div class="qg-round qg-mm qg-mm-menu">
          ${hero}
          <button type="button" class="quiz-big qg-mm-go" data-go="play"><span>⭐ Challenges</span><small>Eight gene puzzles</small></button>
          <div class="qg-mm-labs">
            <button type="button" class="qg-mm-labgo" data-go="monster">${draw(G.make('monster', { color: 'rr', horns: 'DD', spots: 'DD' }))}<b>Monster Lab</b><small>Make your own monsters</small></button>
            <button type="button" class="qg-mm-labgo" data-go="animal"><span class="qg-mm-pair">${draw(G.make('pea', {}))}${draw(G.make('gpig', { coat: 'rr' }))}</span><b>Animal Lab</b><small>Peas, guinea pigs, dogs and flies</small></button>
          </div>
          <div class="qg-foot"><button type="button" class="qg-again" data-do="again">🔊 Again</button><div class="qg-say" aria-live="polite"></div></div>
        </div>`;
      const hello = little ? 'Welcome to the gene lab! Tap the star to play, or tap a lab to make your own monsters and animals.'
        : 'Welcome to the gene lab! Play the challenges to win stars, or make your own monsters and animals in a lab.';
      line(hello);
      say(hello);
      ctx.ahead(['Monster Lab', 'Animal Lab']);
      ctx.stage.querySelector('[data-do="again"]').addEventListener('click', () => say(hello, true));
      ctx.stage.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
        if (ctx.pop) ctx.pop();
        const go = b.dataset.go;
        if (go === 'play') play(); else openLab(go);
      }));
    }

    // ---- the challenges ------------------------------------------------------------------------
    let deck = [], at = 0, stars = 0;
    async function play() {
      fresh();
      ctx.stage.innerHTML = '<div class="qg-round qg-mm"><div class="qg-ask big">Getting the lab ready…</div></div>';
      let marks = {};
      try { marks = (await ctx.learned()).genes || {}; } catch (e) { marks = {}; }
      if (gone || !ctx.alive()) return;
      deck = G.deal(L, Math.random, marks);
      at = 0; stars = 0;
      next();
    }
    function next() {
      if (gone || !ctx.alive()) return;
      if (at >= deck.length) { current = null; ctx.finish(Math.round(100 * stars / Math.max(1, deck.length))); return; }
      round(deck[at]);
    }

    // how a creature is shown in a challenge: its picture, its name, its sex, and (when wanted) its genes
    function cardOf(c, o) {
      o = o || {};
      const genes = o.genes && o.genes.length ? `<span class="qg-mm-g${o.hide ? ' hide' : ''}">${genesOf(c, o.genes, o.letters)}</span>` : '';
      const tag = o.button ? 'button type="button"' : 'div';
      return `<${tag} class="qg-mm-card${o.cls ? ' ' + o.cls : ''}" data-id="${esc(c.id || '')}">${draw(c)}${c.name ? `<b>${esc(c.name)}</b>` : ''}${sexMark(c)}${genes}</${o.button ? 'button' : 'div'}>`;
    }

    function scene(c, letters) {
      const showing = c.show === 'beads' || c.show === 'letters';
      const hideFirst = c.show === 'reveal' || c.show === 'letters-after';
      const withLetters = letters || c.show === 'letters' || ((c.show === 'reveal' || c.show === 'letters-after') && c.band >= 2);
      const genes = c.genes && c.genes.length && (showing || hideFirst) ? c.genes : null;
      const o = { genes, letters: withLetters, hide: hideFirst };
      const plus = `<div class="qg-mm-plus">${helix(56, 40, 1.5)}</div>`;
      let s = '';
      if (c.type === 'tree') return familyChart(c);
      if (c.type === 'selection') return snowHill(c);
      if (c.type === 'fact') return `<div class="qg-mm-factpic">${factPicture(c)}</div>`;
      if (c.parents && c.parents.length) {
        s += `<div class="qg-mm-parents n${c.parents.length}">${c.parents.map(p => cardOf(p, Object.assign({ cls: c.parents.length === 1 ? 'one' : '' }, o))).join(c.parents.length === 2 ? plus : '')}</div>`;
      }
      if (c.square) s += punnettSquare(c);
      if (c.square16) s += square16(c);
      if (c.type === 'count') {
        s += `<div class="qg-mm-kids qg-mm-covers">${c.babies.map((k, i) => `<button type="button" class="qg-mm-cover" data-k="${i}" aria-label="Tap to see">${cover(c.kind)}</button>`).join('')}</div>`;
      } else if (c.babies && c.babies.length) {
        s += `<div class="qg-mm-kids">${c.babies.map(k => cardOf(k, Object.assign({ cls: 'kid' }, o))).join('')}</div>`;
      }
      if (c.hatch && c.pick !== 'pair') s += '<div class="qg-mm-kids qg-mm-hatch"></div>';
      return s;
    }

    function punnettSquare(c) {
      const sq = c.square;
      const head = l => `<span class="qg-mm-sqhead">${esc(l)}</span>`;
      let s = `<div class="qg-mm-square"><span class="qg-mm-sqcorner">${helix(40, 28, 1)}</span>${sq.cols.map(head).join('')}`;
      sq.rows.forEach((r, i) => {
        s += head(r);
        sq.cols.forEach((col, j) => { s += `<button type="button" class="qg-mm-cell2" data-r="${i}" data-c="${j}" aria-label="Fill in this square">?</button>`; });
      });
      return s + '</div>';
    }
    function square16(c) {
      const sq = c.square16, gs = sq.genes.map(id => G.geneOf(c.kind, id));
      const half = h => `<span class="qg-mm-sqhead small">${esc(h)}</span>`;
      let s = `<div class="qg-mm-square sixteen"><span class="qg-mm-sqcorner"></span>${sq.cols.map(half).join('')}`;
      sq.rows.forEach((r, i) => {
        s += half(r);
        sq.cells[i].forEach(cell => {
          const pic = G.make(c.kind, { [gs[0].id]: cell.looks[0] === 'D' ? 'DD' : 'rr', [gs[1].id]: cell.looks[1] === 'D' ? 'DD' : 'rr' });
          const art = c.kind === 'pea' ? svg(seed(G.looks(pic))) : draw(pic);
          s += `<span class="qg-mm-cell16 l${cell.looks.join('')}">${art}<i>${esc(cell.a + cell.b)}</i></span>`;
        });
      });
      return s + '</div>';
    }
    function familyChart(c) {
      const ps = c.family.people, rows = [0, 1, 2].map(g => ps.filter(p => p.gen === g));
      const doms = new Set(c.choices.map(x => x.id));
      // the second row: the couple of the second generation side by side, at the end
      const second = c.family.couples[1];
      rows[1].sort((a, b) => (second.indexOf(a.id) >= 0) - (second.indexOf(b.id) >= 0));
      const cell = p => cardOf(p, { button: doms.has(p.id), cls: 'fam' + (doms.has(p.id) ? ' pickable' : ' plain'), genes: c.genes, letters: true, hide: true });
      return `<div class="qg-mm-family">${rows.map((r, g) => `<div class="qg-mm-frow g${g}">${r.map(cell).join('')}</div>`).join('')}<svg class="qg-mm-lines" aria-hidden="true"></svg></div>`;
    }
    function snowHill(c) {
      const years = c.herd, first = years[0];
      return `<div class="qg-mm-snow">
        <div class="qg-mm-hill">${miceOn(first)}<span class="qg-mm-owl" aria-hidden="true">🦉</span></div>
        <div class="qg-mm-bars" aria-label="White and brown mice, year by year">${years.map((y, i) => `<span class="qg-mm-year${i ? '' : ' on'}" data-y="${i}"><i class="w" style="height:${y.white * 5}%"></i><i class="b" style="height:${y.brown * 5}%"></i><em>${i}</em></span>`).join('')}</div>
        <div class="qg-mm-key"><span><i class="w"></i>white</span><span><i class="b"></i>brown</span><button type="button" class="quiz-big qg-mm-watch" data-do="watch">▶ Watch ten winters</button></div>
      </div>`;
    }
    function miceOn(y) {
      const list = [];
      for (let i = 0; i < y.white; i++) list.push('rr');
      for (let i = 0; i < y.brown; i++) list.push('DD');
      return list.map((k, i) => `<span class="qg-mm-mouse" style="left:${7 + (i * 47) % 86}%;top:${40 + ((i * 29) % 5) * 9}%">${draw(G.make('mouse', { fur: k }))}</span>`).join('');
    }
    function factPicture(c) {
      const id = c.item.split(':')[1];
      if (id === 'mendel' || id === 'ratio') return draw(G.make('pea', { shape: 'Dr' })) + draw(G.make('pea', { shape: 'rr', flower: 'rr' }));
      if (id === 'flies') return draw(G.make('fly', {}, { sex: 'f' })) + draw(G.make('fly', { wings: 'rr' }, { sex: 'm' }));
      if (id === 'mutation') return draw(G.make('monster', { glow: 'rr' }));
      if (id === 'common') return draw(G.make('monster', { color: 'DD' })) + draw(G.make('monster', { color: 'rr' }));
      return helix(260, 110, 2.5);
    }

    function choicesOf(c) {
      if (c.pick === 'pair') return `<div class="qg-mm-cands">${c.candidates.map(k => cardOf(k, { button: true, cls: 'cand', genes: c.genes, letters: c.show === 'letters' })).join('')}</div><div class="qg-mm-kids qg-mm-hatch"></div>`;
      if (c.pick === 'many') return '<div class="qg-mm-done"><button type="button" class="quiz-big" data-do="done">Done</button></div>';
      const pics = c.choices.some(x => x.pic || x.pics), nums = c.choices.every(x => typeof x.num === 'number');
      const cls = pics ? `pics n${c.choices.length}` : (nums ? `nums n${c.choices.length}` : (c.choices.some(x => x.text.length > 34) ? 'long' : 'short'));
      return `<div class="qg-mm-answers ${cls}">${c.choices.map(x => {
        const art = x.pic ? draw(x.pic) : (x.pics ? `<span class="qg-mm-or">${x.pics.map(p => draw(p)).join('<i>or</i>')}</span>` : '');
        return `<button type="button" class="qg-answer qg-mm-choice${art ? ' pic' : ''}" data-choice="${esc(x.id)}" data-name="${esc(x.say)}">${art}<b class="qg-mm-label">${esc(x.text)}</b></button>`;
      }).join('')}</div>`;
    }

    function round(c) {
      const mine = fresh();
      current = c;
      const needs = c.type === 'count' ? 'count' : (c.fill ? 'fill' : (c.type === 'selection' ? 'watch' : ''));
      let ready = !needs, tries = 0, done = false, picked = [];
      ctx.stage.innerHTML = `
        <div class="qg-round qg-mm qg-mm-q t-${c.type}${ready ? '' : ' waiting'}">
          ${ctx.head(at, deck.length, stars)}
          <div class="qg-ask qg-mm-ask">${esc(ready ? c.ask : c.before)}</div>
          <div class="qg-mm-scene">${scene(c)}</div>
          <div class="qg-mm-choices">${choicesOf(c)}</div>
          <div class="qg-foot"><button type="button" class="qg-again" data-do="again">🔊 ${quiet ? 'Read it to me' : 'Again'}</button><div class="qg-say" aria-live="polite"></div></div>
        </div>`;
      const box = ctx.stage.querySelector('.qg-mm-q');
      const buttons = () => [...box.querySelectorAll('[data-choice]')];
      ctx.ahead([c.ask, c.praise, c.miss].concat(L <= 7 ? c.choices.map(x => x.say) : []).filter(Boolean));
      if (c.type === 'tree') later(() => linesFor(box.querySelector('.qg-mm-family'), c.family.people), 60);
      if (!ready) buttons().forEach(b => { b.disabled = true; });

      // the question, and for a player who does not read yet, each choice by name, lit as it is named
      async function ask(always) {
        if (!ready) { await say(c.before, always); return; }
        if (quiet && !always) return;
        if (!(await say(c.ask, always)) || L > 7) return;
        if (c.pick !== 'one' || c.choices.every(x => typeof x.num === 'number')) return;
        for (const el of buttons()) {
          if (done || !live(mine)) return;
          el.classList.add('qg-saying');
          const ok = await say(el.dataset.name, always);
          el.classList.remove('qg-saying');
          if (!ok) return;
        }
      }
      box.querySelector('[data-do="again"]').addEventListener('click', () => ask(true));
      const open = () => {
        ready = true;
        box.classList.remove('waiting');
        box.querySelector('.qg-mm-ask').textContent = c.ask;
        buttons().forEach(b => { b.disabled = false; });
        ask(false);
      };

      // ---- what has to be done before the question: babies to meet, a square to fill, winters to watch ----
      if (needs === 'count') {
        let seen = 0;
        box.querySelectorAll('.qg-mm-cover').forEach(b => b.addEventListener('click', () => {
          if (b.classList.contains('open')) return;
          b.classList.add('open');
          const k = c.babies[Number(b.dataset.k)];
          b.innerHTML = `${draw(k)}${c.show === 'beads' ? `<span class="qg-mm-g">${genesOf(k, c.genes, false)}</span>` : ''}`;
          b.disabled = true;
          if (ctx.pop) ctx.pop();
          seen += 1;
          if (seen === c.babies.length) later(open, 500);
        }));
      }
      if (needs === 'fill') {
        let filled = 0;
        box.querySelectorAll('.qg-mm-cell2').forEach(b => b.addEventListener('click', () => {
          if (b.classList.contains('full')) return;
          const sq = c.square, letters = sq.cells[Number(b.dataset.r)][Number(b.dataset.c)];
          const gn = G.geneOf(c.kind, sq.gene), look = G.lookOf(gn, letters.split(''));
          b.classList.add('full', 'l' + look);
          b.innerHTML = `${draw(G.make(c.kind, { [sq.gene]: letters.split('') }, { sex: 'f' }))}<i>${esc(letters)}</i>`;
          if (ctx.pop) ctx.pop();
          filled += 1;
          if (filled === 4) later(open, 450);
        }));
      }
      if (needs === 'watch') {
        const go = box.querySelector('[data-do="watch"]');
        go.addEventListener('click', () => {
          go.disabled = true;
          const years = c.herd;
          years.forEach((y, i) => later(() => {
            const hill = box.querySelector('.qg-mm-hill');
            if (hill) hill.innerHTML = miceOn(y) + '<span class="qg-mm-owl swoop" aria-hidden="true">🦉</span>';
            const bar = box.querySelector(`.qg-mm-year[data-y="${i}"]`);
            if (bar) bar.classList.add('on');
            line(i ? `Winter ${i}: ${y.white} white, ${y.brown} brown.` : `At the start: ${y.white} white, ${y.brown} brown.`);
            if (i === years.length - 1) later(() => { const w = box.querySelector('[data-do="watch"]'); if (w) w.remove(); open(); }, 900);
          }, 300 + i * 650));
        });
      }

      // ---- answering ----
      function settle(right, el, got) {
        done = true;
        const first = right && tries === 0;
        if (first) stars += 1;
        ctx.mark('genes', c.item, first);
        ctx.sound(right);
        box.classList.add('answered');
        // what is right, and what was tapped
        if (c.pick === 'one') {
          buttons().forEach(b => {
            b.disabled = true;
            if (c.right.indexOf(b.dataset.choice) >= 0) b.classList.add('right'); else if (b !== el) b.classList.add('dim');
          });
          if (!right && el) el.classList.add('wrong');
        } else if (c.pick === 'pair') {
          const good = right ? got : c.right[0];
          box.querySelectorAll('.qg-mm-card.cand').forEach(b => { b.disabled = true; b.classList.toggle('right', good.indexOf(b.dataset.id) >= 0); if (good.indexOf(b.dataset.id) < 0) b.classList.add('dim'); });
        } else if (c.pick === 'many') {
          box.querySelectorAll('.qg-mm-card.pickable').forEach(b => {
            b.disabled = true;
            const must = c.right.indexOf(b.dataset.id) >= 0, chose = picked.indexOf(b.dataset.id) >= 0;
            b.classList.toggle('right', must);
            if (chose && !must) b.classList.add('wrong');
            if (!must && !chose) b.classList.add('dim');
          });
          const doneBtn = box.querySelector('[data-do="done"]');
          if (doneBtn) doneBtn.remove();
        }
        box.querySelectorAll('.qg-mm-g.hide').forEach(g => g.classList.remove('hide'));
        const words = right ? c.praise : c.miss;
        line(words);
        // babies, where the answer has them
        let hatching = 0;
        if (c.hatch && (right || c.pick !== 'pair')) {
          const pair = c.pick === 'pair' ? got.map(id => c.candidates.find(k => k.id === id)) : c.parents;
          hatching = hatch(box.querySelector('.qg-mm-hatch'), pair[0], pair[1], c, mine);
        }
        if (little && right) {
          (async () => { await tell(words, 1600 + hatching); if (live(mine)) { at += 1; next(); } })();
          return;
        }
        const more = document.createElement('button');
        more.type = 'button'; more.className = 'quiz-big'; more.textContent = at + 1 < deck.length ? 'Next ▶' : 'Finish ▶';
        more.addEventListener('click', () => { at += 1; next(); });
        box.querySelector('.qg-foot').appendChild(more);
        if (!quiet || !right) say(words);
      }
      async function retry(words, el) {
        tries += 1;
        ctx.sound(false);
        line(words);
        if (el) el.classList.add('wrong');
        await tell(words, 900);
        if (el && live(mine)) el.classList.remove('wrong');
      }

      if (c.pick === 'one') {
        buttons().forEach(el => el.addEventListener('click', () => {
          if (done || !ready || el.disabled) return;
          const got = el.dataset.choice;
          if (G.isRight(c, got)) return settle(true, el, got);
          if (!little) return settle(false, el, got);
          retry(c.type === 'count' ? `Not ${el.dataset.name}. Look again, and count them one by one.` : `Not ${el.dataset.name}. Try another one!`, el);
          el.disabled = false;
        }));
      } else if (c.pick === 'pair') {
        const cands = [...box.querySelectorAll('.qg-mm-card.cand')];
        cands.forEach(el => el.addEventListener('click', () => {
          if (done) return;
          const id = el.dataset.id, i = picked.indexOf(id);
          if (i >= 0) { picked.splice(i, 1); el.classList.remove('picked'); return; }
          picked.push(id); el.classList.add('picked');
          if (ctx.pop) ctx.pop();
          if (picked.length < 2) return;
          const got = picked.slice();
          if (G.isRight(c, got)) return settle(true, null, got);
          if (!little) return settle(false, null, got);
          picked = [];
          cands.forEach(x => x.classList.remove('picked'));
          retry(`Those two can't make ${c.want === 'D' ? 'it' : 'that'} for sure. Look at their beads, and try two others!`);
        }));
      } else if (c.pick === 'many') {
        box.querySelectorAll('.qg-mm-card.pickable').forEach(el => el.addEventListener('click', () => {
          if (done) return;
          const id = el.dataset.id, i = picked.indexOf(id);
          if (i >= 0) { picked.splice(i, 1); el.classList.remove('picked'); } else { picked.push(id); el.classList.add('picked'); }
          if (ctx.pop) ctx.pop();
        }));
        box.querySelector('[data-do="done"]').addEventListener('click', () => {
          if (done) return;
          settle(G.isRight(c, picked), null, picked.slice());
        });
      }
      ask(false);
    }

    /** Babies arrive one after another from two parents (a real cross, at random). Where a look is
     *  wanted and none of them has it, more come, up to four times. Says how long it takes (ms). */
    function hatch(row, p, q, c, mine) {
      if (!row || !p || !q) return 0;
      const wantGene = c.genes && c.genes[0], wantLook = c.pick === 'pair' && c.want === 'r' ? 'r' : null;
      let goes = 0, took = 0;
      const once = () => {
        const kids = [0, 1, 2, 3].map(i => G.baby(p, q, Math.random, { id: 'h' + goes + i }));
        row.innerHTML = kids.map((k, i) => `<span class="qg-mm-born" style="--d:${i * 0.28}s">${cover(c.kind).replace('qg-mm-art', 'qg-mm-art shell')}${draw(k)}${c.show === 'beads' || c.show === 'letters' ? `<span class="qg-mm-g">${genesOf(k, c.genes, c.show === 'letters' || c.band >= 2)}</span>` : ''}</span>`).join('');
        if (ctx.pop) ctx.pop();
        goes += 1;
        const gn = wantGene ? G.geneOf(c.kind, wantGene) : null;
        if (wantLook && gn && !kids.some(k => G.lookOf(gn, k.genes[wantGene]) === wantLook) && goes < 4) {
          setTimeout(() => {
            if (!live(mine)) return;
            line(`None this time! It is up to chance. Here come some more...`);
            setTimeout(() => { if (live(mine)) once(); }, 900);
          }, 1500);
          took += 2400;
        }
      };
      once();
      return took + 1400;
    }

    /** The lines of a family: from between two parents down to each of their babies. */
    function linesFor(box, people) {
      if (!box) return;
      const lines = box.querySelector('.qg-mm-lines');
      if (!lines) return;
      const at0 = box.getBoundingClientRect();
      const spot = id => { const el = box.querySelector(`[data-id="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left - at0.left + r.width / 2, top: r.top - at0.top, bottom: r.bottom - at0.top }; };
      let d = '';
      const families = {};
      people.forEach(p => { if (p.p) (families[p.p.join('+')] = families[p.p.join('+')] || []).push(p.id); });
      Object.keys(families).forEach(key => {
        const [ia, ib] = key.split('+'), a = spot(ia), b = spot(ib), kids = families[key].map(spot).filter(Boolean);
        if (!a || !b || !kids.length) return;
        const yU = Math.max(a.bottom, b.bottom) + 5, top = Math.min(...kids.map(k => k.top)), mx = (a.x + b.x) / 2;
        const bar = Math.max(yU + 4, (yU + top) / 2);
        d += `M${f1(a.x)} ${f1(a.bottom)}V${f1(yU)}H${f1(b.x)}V${f1(b.bottom)}M${f1(mx)} ${f1(yU)}V${f1(bar)}`;
        const xs = kids.map(k => k.x).concat([mx]);
        d += `M${f1(Math.min(...xs))} ${f1(bar)}H${f1(Math.max(...xs))}`;
        kids.forEach(k => { d += `M${f1(k.x)} ${f1(bar)}V${f1(k.top)}`; });
      });
      lines.setAttribute('viewBox', `0 0 ${Math.round(at0.width)} ${Math.round(at0.height)}`);
      lines.innerHTML = `<path d="${d}" fill="none" stroke="rgba(233,241,250,0.42)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    }

    // ---- the labs ---------------------------------------------------------------------------------
    const RAY = {
      monster: ['glow', 'glows in the dark'], pea: ['pod color', 'has yellow pods'], gpig: ['albino', 'is albino'],
      lab: ['yellow', 'has yellow fur'], fly: ['eye color', 'has brown eyes'],
    };
    function openLab(which) {
      fresh();
      current = null;
      const kinds = G.LABS[which] || ['monster'];
      let kind = which === 'monster' ? 'monster' : (kinds.indexOf(mine.animal) >= 0 ? mine.animal : 'pea');
      let tree = null, slots = [null, null], sel = null, ray = false, asking = false, fresh2 = new Set();
      const treeOf = k => {
        let t = G.plainTree(mine.trees[k], k);
        if (!t) { t = G.newTree(k, L, Math.random); mine.trees[k] = t; save(); }
        return t;
      };
      tree = treeOf(kind);
      const K = () => G.KINDS[kind];
      const byId = id => tree.list.find(c => c.id === id) || null;
      const goggles = () => !!mine.goggles;
      const shownGenes = () => G.shown(kind, L, tree.list);
      const letters = L >= 8;
      const slotName = i => (K().sexes ? (i ? 'Dad' : 'Mom') : `Parent ${i + 1}`);
      const keep = () => { mine.trees[kind] = tree; if (which === 'animal') mine.animal = kind; save(); };
      const talk = (text, always) => { const el = ctx.stage.querySelector('.qg-mm-labsay'); if (el) el.textContent = text; if (always || little) say(text); };

      function info() {
        const c = sel ? byId(sel) : null;
        if (!c) return `<span class="qg-mm-hint">${little ? 'Tap two of them, then tap Make babies!' : `Tap two ${K().nouns} to be the parents, then Make babies.`}</span>`;
        const on = shownGenes(), mum = c.p ? byId(c.p[0]) : null, dad = c.p ? byId(c.p[1]) : null;
        const hid = goggles() ? G.hiddenWords(c, on) : '';
        return `${draw(c, 'small')}<div><b>${esc(c.name)}</b><span>: ${esc(G.describe(c, on))}.</span>${hid ? ` <em>It carries ${esc(hid)}.</em>` : ''}
          ${mum && dad ? `<small>Parents: ${esc(mum.name)} and ${esc(dad.name)}</small>` : ''}</div>`;
      }
      function cell(c) {
        const picked = slots.indexOf(c.id) >= 0;
        const on = shownGenes();
        const genes = !goggles() ? `<b>${esc(c.name)}</b>`
          : (on.length <= 2 ? genesOf(c, on, letters) : `<span class="qg-mm-lets">${on.map(id => esc(G.letters(G.geneOf(kind, id), c.genes[id]))).join(' ')}</span>`);
        return `<button type="button" class="qg-mm-cell${sel === c.id ? ' sel' : ''}${picked ? ' picked' : ''}${fresh2.has(c.id) ? ' new' : ''}${goggles() ? ' goggles' : ''}" data-id="${c.id}" aria-label="${esc(c.name)}" style="--d:${fresh2.has(c.id) ? (tree.list.indexOf(c) % 4) * 0.25 : 0}s">
          ${fresh2.has(c.id) ? cover(kind).replace('qg-mm-art', 'qg-mm-art shell') : ''}${draw(c)}${sexMark(c)}${genes}</button>`;
      }
      function slot(i) {
        const c = slots[i] ? byId(slots[i]) : null;
        return `<button type="button" class="qg-mm-slot${c ? ' full' : ''}" data-slot="${i}" aria-label="${slotName(i)}">${c ? draw(c) : '<i>?</i>'}<small>${c ? esc(c.name) : slotName(i)}</small></button>`;
      }
      function render() {
        const rows = [0, 1, 2, 3].map(g => {
          const r = G.rowOf(tree, g);
          return `<div class="qg-mm-row n${Math.max(4, r.length)}" data-gen="${g}">${r.map(cell).join('') || `<span class="qg-mm-empty">${g === 1 || (g > 1 && G.rowOf(tree, g - 1).length) ? 'Babies go here' : ''}</span>`}</div>`;
        }).join('');
        ctx.stage.innerHTML = `
          <div class="qg-round qg-mm qg-mm-lab${ray ? ' zapping' : ''}">
            <div class="qg-mm-labtop">
              <button type="button" class="qg-again" data-do="menu">‹ Back</button>
              ${which === 'animal' ? `<div class="qg-mm-kinds">${kinds.map(k => `<button type="button" class="qg-mm-kind${k === kind ? ' on' : ''}" data-kind="${k}" aria-label="${esc(G.KINDS[k].nouns)}">${draw(G.make(k, k === 'gpig' ? { coat: 'rr' } : {}, { sex: 'f' }))}<small>${esc(cap(G.KINDS[k].nouns))}</small></button>`).join('')}</div>`
                : '<span class="qg-mm-labname">Monster Lab</span>'}
            </div>
            <div class="qg-mm-bench">
              ${slot(0)}<div class="qg-mm-machine">${helix(70, 46, 1.5)}</div>${slot(1)}
              <button type="button" class="quiz-big qg-mm-make" data-do="make" ${slots[0] && slots[1] ? '' : 'disabled'}>Make babies!</button>
            </div>
            <div class="qg-mm-info">${info()}</div>
            <div class="qg-mm-tree">${rows}<svg class="qg-mm-lines" aria-hidden="true"></svg></div>
            <div class="qg-mm-tools">${asking
              ? '<span>Start a new tree? This one goes.</span><button type="button" class="qg-tool" data-do="yes">Yes, start again</button><button type="button" class="qg-tool" data-do="no">No, keep it</button>'
              : `<button type="button" class="qg-tool${goggles() ? ' on' : ''}" data-do="goggles">🥽 Gene goggles</button><button type="button" class="qg-tool${ray ? ' on' : ''}" data-do="ray">⚡ Mutation ray</button>
                 <button type="button" class="qg-tool" data-do="newcomer">＋ Newcomer</button><button type="button" class="qg-tool" data-do="reset">↺ New tree</button>`}</div>
            <div class="qg-say qg-mm-labsay" aria-live="polite"></div>
          </div>`;
        fresh2 = new Set();
        later(() => linesFor(ctx.stage.querySelector('.qg-mm-tree'), tree.list), 40);
        wire();
      }
      function choose(c) {
        sel = c.id;
        if (slots.indexOf(c.id) < 0) {
          if (K().sexes) slots[c.sex === 'm' ? 1 : 0] = c.id;
          else if (!slots[0]) slots[0] = c.id;
          else if (!slots[1]) slots[1] = c.id;
          else slots = [slots[1], c.id];
        }
        render();
        const hid = goggles() ? G.hiddenWords(c, shownGenes()) : '';
        talk(`${c.name}: ${G.describe(c, shownGenes())}.${hid ? ` It carries ${hid}.` : ''}`, false);
      }
      function zap(c) {
        ray = false;
        const what = G.zap(c, Math.random), [word, shows] = RAY[kind];
        keep();
        render();
        const el = ctx.stage.querySelector(`.qg-mm-cell[data-id="${c.id}"]`);
        if (el) el.classList.add('zapped');
        if (ctx.pop) ctx.pop();
        if (what === 'hidden') talk(`Zap! One copy of ${c.name}'s ${word} gene has changed. It is hidden: one normal copy is enough. But ${c.name}'s babies can get it.`, true);
        else if (what === 'shows') talk(`Zap! Now both copies are changed, so ${c.name} ${shows}!`, true);
        else talk(`${c.name} already has two changed ${word} genes.`, true);
      }
      function make() {
        if (!slots[0] || !slots[1]) return;
        const got = G.breed(tree, slots[0], slots[1], Math.random);
        if (!got.ok) {
          const why = { same: 'Pick two different ones.', sexes: `A ${K().noun} family needs a mom and a dad.`, tall: 'This tree is as tall as it can grow here. Pick parents higher up, or start a new tree.',
            full: 'That row is full. Pick parents from another row, or start a new tree.', missing: 'Pick two parents first.' }[got.why] || 'Not those two.';
          talk(why, true);
          return;
        }
        got.babies.forEach(k => fresh2.add(k.id));
        keep();
        slots = [null, null];
        sel = got.babies[0].id;
        const machine = ctx.stage.querySelector('.qg-mm-machine');
        if (machine) machine.classList.add('on');
        if (ctx.pop) ctx.pop();
        later(() => {
          render();
          talk(summary(got.babies), true);
        }, 450);
      }
      /** What came of it, in a few words: "4 babies! 3 blue and 1 pink. 1 of them glows in the dark!" */
      function summary(babies) {
        const K2 = K(), T = G.TALK[kind], gn = G.geneOf(kind, K2.main);
        const n = babies.length, word = n === 1 ? K2.baby : K2.babies;
        const phrase = (m, w) => (kind === 'pea' ? `${m} with ${w} flowers` : (kind === 'fly' ? `${m} with ${w} wings` : `${m} ${w}`));
        const nD = babies.filter(b => G.lookOf(gn, b.genes[K2.main]) === 'D').length, nr = n - nD;
        let parts = [nD ? phrase(nD, T.D) : '', nr ? phrase(nr, T.r) : ''].filter(Boolean);
        if (parts.length === 1) {                                   // all of them alike: "All 4 are black", "It has white flowers"
          const w = nD ? T.D : T.r, who = n === 1 ? 'It' : `All ${n}`;
          parts = [n === 1 ? `${who} ${T.is(w)}` : `${who} ${T.are(w)}`];
        }
        const ray = G.rayGene(kind), odd = ray ? babies.filter(b => G.lookOf(ray, b.genes[ray.id]) === 'r').length : 0;
        const verb = RAY[kind][1].replace(/^(glows|has|is)/, w => (odd === 1 ? w : { glows: 'glow', has: 'have', is: 'are' }[w]));
        const more = odd ? ` ${odd === n ? (n === 1 ? 'It' : 'All of them') : `${odd} of them`} ${odd === n && n === 1 ? RAY[kind][1] : verb}!` : '';
        return `${n} ${word}! ${parts.join(' and ')}.${more}`;
      }
      function wire() {
        const st = ctx.stage;
        st.querySelector('[data-do="menu"]').addEventListener('click', () => { keep(); menu(); });
        st.querySelectorAll('[data-kind]').forEach(b => b.addEventListener('click', () => {
          kind = b.dataset.kind; tree = treeOf(kind); slots = [null, null]; sel = null; ray = false; keep(); render();
          talk(`The ${G.KINDS[kind].nouns}.`, true);
        }));
        st.querySelectorAll('[data-slot]').forEach(b => b.addEventListener('click', () => { slots[Number(b.dataset.slot)] = null; render(); }));
        st.querySelectorAll('.qg-mm-cell').forEach(b => b.addEventListener('click', () => {
          const c = byId(b.dataset.id);
          if (!c) return;
          if (ray) zap(c); else choose(c);
        }));
        const act = {
          make,
          goggles: () => {
            mine.goggles = !mine.goggles; keep(); render();
            if (mine.goggles && L >= 6 && !mine.told.dominant) {
              mine.told.dominant = 1; save();
              talk('Gene goggles on! A big bead (a capital letter) is a dominant gene: one copy is enough to show. That does not make it better, or more common.', true);
            } else talk(mine.goggles ? 'Gene goggles on: now you can see the genes.' : 'Gene goggles off.', true);
          },
          ray: () => { ray = !ray; render(); talk(ray ? 'Mutation ray ready! Tap one to zap it.' : 'Ray off.', true); },
          newcomer: () => {
            const got = G.newcomer(tree, L, Math.random);
            if (!got.ok) { talk('The top row is full.', true); return; }
            fresh2.add(got.c.id); keep(); sel = got.c.id; render();
            talk(`${got.c.name} has come to live in the lab: ${G.describe(got.c, shownGenes())}.`, true);
          },
          reset: () => { asking = true; render(); },
          yes: () => { asking = false; tree = G.newTree(kind, L, Math.random); slots = [null, null]; sel = null; keep(); render(); talk(`A new tree, with four new ${K().nouns}.`, true); },
          no: () => { asking = false; render(); },
        };
        st.querySelectorAll('.qg-mm-tools [data-do], .qg-mm-bench [data-do]').forEach(b => b.addEventListener('click', () => { if (act[b.dataset.do]) act[b.dataset.do](); }));
      }
      render();
      const hello = which === 'monster'
        ? (little ? 'The Monster Lab! Tap two monsters, then tap Make babies.' : 'The Monster Lab. Pick two monsters as parents and make babies. Grow a family tree, four generations deep.')
        : (little ? 'The Animal Lab! Tap two of them, then tap Make babies.' : 'The Animal Lab: real genes from real science. Pick a mom and a dad, or two pea plants, and make babies.');
      talk(hello, true);
    }

    menu();
  }

  register();
  return { draw, genesOf, beadPair, cover, helix, _now: () => current };
})();
if (typeof window !== 'undefined') window.Mutants = Mutants;
