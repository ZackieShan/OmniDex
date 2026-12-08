/* OmniDex calm.js: Wellness on the games' screen. Dr. Sasquatch's office, the Calm Fairy (Dewdrop), the
 * stories drawn as little scenes with the cryptid friends, and every calm tool as a practice on the glass.
 * What is said and taught is in calmbook.js.
 *
 * A visit: the first time, Dr. Sasquatch says hello and Dewdrop teaches balloon breathing; then three or
 * four stories. In each: the story, "How might you feel?" (any face is fine), "What could help?" (a
 * not-so-helpful idea gets a soft "What else could you try?", never a buzzer), the helpful idea practised,
 * and a good ending. Two stars a story: a helpful idea picked first, and its practice done. "Calm now" goes
 * straight to the breathing and the calm jar, with no questions and no score. The calm kit keeps every
 * tool practised, to practise again.
 *
 * Kept on this screen, per player: localStorage 'quiz_calm' (see CalmBook.keptOf).
 * For the checks: window.CalmPace (0 < pace <= 1) makes every practice and pause shorter.
 *
 * Cryptid Quest uses it too: QuestMinis.calm(host, o) is the calm tools as a challenge (Dewdrop teaches a tool to calm
 * somebody grumpy, frightened, sad or worried, or the child works out how they feel and what would help), and
 * window.CalmArt = { fairy(size), doctor(size) } gives Dewdrop and Dr. Sasquatch as SVG to other screens.
 */
/* global QuizDex, CalmBook, Speak, _esc */
(function () {
  'use strict';
  const KEEP = 'quiz_calm';
  const TAU = Math.PI * 2;
  const never = new Promise(() => { /* a page that has gone never goes on */ });
  const esc = s => (typeof _esc === 'function' ? _esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]));
  const pace = () => { const p = Number(typeof window !== 'undefined' ? window.CalmPace : 1); return p > 0 && p <= 1 ? p : 1; };
  const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  let uid = 0;

  // ===========================================================================================
  // The two of them, drawn
  // ===========================================================================================
  /** Dr. Sasquatch: the professor's cousin in looks, in a doctor's white coat, a stethoscope and a head mirror.
   *  The shared classes (cc-eyes, cc-brow, cc-mouth) blink and talk as the professor's do. */
  function doctor(cls) {
    return `<svg class="qg-cc-prof qg-calm-doc ${cls || ''}" viewBox="0 0 120 160" aria-hidden="true">
      <path d="M14 150 C 8 116 12 88 28 72 L 22 66 L 31 66 L 27 58 L 37 62 C 40 64 80 64 83 62 L 93 58 L 89 66 L 98 66 L 92 72 C 108 88 112 116 106 150 Z" fill="#7a4828"/>
      <path d="M25 150 C 23 120 28 93 42 82 L 60 110 L 78 82 C 92 93 97 120 95 150 Z" fill="#f4f7fb" stroke="#c3cdd9" stroke-width="1"/>
      <path d="M42 82 L 53 106 L 47 109 L 38 88 Z M78 82 L 67 106 L 73 109 L 82 88 Z" fill="#dfe7f0"/>
      <path d="M46 84 L 60 107 L 74 84 L 66 80 L 60 92 L 54 80 Z" fill="#bfe3ff"/>
      <path d="M60 110 L 60 150" stroke="#c3cdd9" stroke-width="1"/>
      <circle cx="56" cy="122" r="1.6" fill="#c3cdd9"/><circle cx="56" cy="136" r="1.6" fill="#c3cdd9"/>
      <rect x="68" y="118" width="15" height="11" rx="2" fill="none" stroke="#c3cdd9" stroke-width="1.2"/>
      <path d="M72 118 v-7" stroke="#ff8fab" stroke-width="2.4" stroke-linecap="round"/><path d="M77 118 v-5" stroke="#7fd6c2" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M36.5 118 c -2.6 -3.1 -7.4 -0.6 -5 2.9 L 36.5 126 L 41.5 120.9 C 43.9 117.4 39.1 114.9 36.5 118 Z" fill="#ff7aa2"/>
      <path d="M47 84 C 40 98 43 110 53 113 M73 84 C 80 98 77 110 67 113 M53 113 C 57 115.5 63 115.5 67 113 M60 115 L 60 125" fill="none" stroke="#4f6072" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="60" cy="129" r="5.2" fill="#cfd8e2" stroke="#4f6072" stroke-width="2"/><circle cx="60" cy="129" r="2" fill="#8fa0b2"/>
      <g class="qg-calm-wave"><path d="M95 98 C 101 88 113 90 111 101 C 109 110 99 111 95 105 Z" fill="#6b3f22"/>
        <path d="M101 90 l -1 -8 M105 90 l 1 -8 M109 93 l 3 -6" stroke="#6b3f22" stroke-width="3.4" stroke-linecap="round"/></g>
      <path d="M30 46 L 27 40 L 33 40 L 32 32 L 39 35 L 41 27 L 47 31 L 51 24 L 56 29 L 60 23 L 64 29 L 69 24 L 73 31 L 79 27 L 81 35 L 88 32 L 87 40 L 93 40 L 90 46 C 96 58 92 72 80 78 L 76 82 L 60 84 L 44 82 L 40 78 C 28 72 24 58 30 46 Z" fill="#6b3f22"/>
      <ellipse cx="60" cy="56" rx="19" ry="17" fill="#c99a6b"/>
      <path class="cc-brow" d="M45 42.5 Q 51 39 57 42" stroke="#3d2412" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      <path class="cc-brow" d="M63 42 Q 69 39 75 42.5" stroke="#3d2412" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      <g class="cc-eyes"><circle cx="51" cy="49" r="4.4" fill="#fff"/><circle cx="69" cy="49" r="4.4" fill="#fff"/><circle cx="51.6" cy="49.7" r="2.4" fill="#24160c"/><circle cx="69.6" cy="49.7" r="2.4" fill="#24160c"/>
        <circle cx="52.4" cy="48.7" r="0.8" fill="#fff"/><circle cx="70.4" cy="48.7" r="0.8" fill="#fff"/></g>
      <ellipse cx="44" cy="60" rx="4.2" ry="2.4" fill="#e58b74" opacity="0.5"/><ellipse cx="76" cy="60" rx="4.2" ry="2.4" fill="#e58b74" opacity="0.5"/>
      <ellipse cx="60" cy="57" rx="5.4" ry="3.8" fill="#3a2214"/>
      <path d="M51.5 64 Q 60 70.5 68.5 64" stroke="#5a1d12" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <ellipse class="cc-mouth" cx="60" cy="66.4" rx="4.4" ry="2" fill="#5a1d12"/>
      <path d="M31 33 Q 60 17 89 33" stroke="#4f6072" stroke-width="2.4" fill="none"/>
      <circle cx="60" cy="21.5" r="7" fill="#e6edf5" stroke="#8a99a8" stroke-width="1.6"/><circle cx="60" cy="21.5" r="2.4" fill="#8a99a8"/><path d="M56 18 a 5 5 0 0 1 4 -2" stroke="#fff" stroke-width="1.2" fill="none"/>
      <ellipse cx="36" cy="153" rx="25" ry="7" fill="#5b3a1e"/><ellipse cx="84" cy="153" rx="25" ry="7" fill="#5b3a1e"/>
    </svg>`;
  }

  /** Dewdrop, the Calm Fairy: tiny, glowing, with four soft wings, a dewdrop of a dress and a star on her wand. */
  function fairy(cls) {
    const k = ++uid;
    const twinkle = [[16, 22, 2.4], [86, 30, 2], [80, 92, 2.6], [14, 84, 1.8], [50, 8, 1.6]]
      .map(([x, y, r], i) => `<path class="qg-calm-tw" style="animation-delay:${(i * 0.55).toFixed(2)}s" d="M${x} ${y - r * 2} L ${x + r * 0.6} ${y - r * 0.6} L ${x + r * 2} ${y} L ${x + r * 0.6} ${y + r * 0.6} L ${x} ${y + r * 2} L ${x - r * 0.6} ${y + r * 0.6} L ${x - r * 2} ${y} L ${x - r * 0.6} ${y - r * 0.6} Z" fill="#fff6c8"/>`).join('');
    return `<svg class="qg-calm-fairy ${cls || ''}" viewBox="0 0 100 120" aria-hidden="true">
      <defs><radialGradient id="calm-glow${k}"><stop offset="0" stop-color="#fff7cf" stop-opacity="0.95"/><stop offset="0.45" stop-color="#c5f6e9" stop-opacity="0.4"/><stop offset="1" stop-color="#c5f6e9" stop-opacity="0"/></radialGradient>
        <linearGradient id="calm-dress${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bff1ff"/><stop offset="1" stop-color="#6fd3c1"/></linearGradient></defs>
      <circle class="qg-calm-aura" cx="50" cy="58" r="47" fill="url(#calm-glow${k})"/>
      <g class="qg-calm-wings">
        <path d="M48 54 C 30 22 4 26 11 47 C 16 62 37 61 48 57 Z" fill="rgba(206,242,255,0.6)" stroke="#ffffff" stroke-width="1.1"/>
        <path d="M52 54 C 70 22 96 26 89 47 C 84 62 63 61 52 57 Z" fill="rgba(206,242,255,0.6)" stroke="#ffffff" stroke-width="1.1"/>
        <path d="M48 60 C 33 66 20 82 31 88 C 40 92 46 76 49 64 Z" fill="rgba(255,214,235,0.55)" stroke="#ffffff" stroke-width="1"/>
        <path d="M52 60 C 67 66 80 82 69 88 C 60 92 54 76 51 64 Z" fill="rgba(255,214,235,0.55)" stroke="#ffffff" stroke-width="1"/>
        <path d="M30 40 C 36 44 42 48 47 54 M70 40 C 64 44 58 48 53 54" stroke="rgba(255,255,255,0.7)" stroke-width="0.8" fill="none"/></g>
      <path d="M44 64 C 38 67 34 70 31 75" stroke="#ffd9c2" stroke-width="2.8" fill="none" stroke-linecap="round"/>
      <path d="M56 63 C 62 61 66 57 69 52" stroke="#ffd9c2" stroke-width="2.8" fill="none" stroke-linecap="round"/>
      <path d="M69 52 L 75 41" stroke="#fff3b0" stroke-width="1.8" stroke-linecap="round"/>
      <path class="qg-calm-wand" d="M76 33 L 77.8 37.4 L 82.5 37.6 L 78.9 40.6 L 80.1 45.2 L 76 42.6 L 71.9 45.2 L 73.1 40.6 L 69.5 37.6 L 74.2 37.4 Z" fill="#ffe66d" stroke="#fff6c8" stroke-width="0.6"/>
      <path d="M50 53 C 42 64 37 76 39.5 85 C 42 94 58 94 60.5 85 C 63 76 58 64 50 53 Z" fill="url(#calm-dress${k})" stroke="#e8fbff" stroke-width="0.8"/>
      <path d="M44 78 C 47 81 53 81 56 78" stroke="rgba(255,255,255,0.6)" stroke-width="1" fill="none"/>
      <path d="M46 91 L 45 101 M54 91 L 55 101" stroke="#ffd9c2" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="50" cy="41" r="11.5" fill="#ffe2cc"/>
      <path d="M38.5 42 C 37 28 63 26 61.5 42 C 58 34 43 33 38.5 42 Z" fill="#6fd3c1"/>
      <circle cx="50" cy="27.5" r="5.8" fill="#6fd3c1"/>
      <path d="M59 28 C 61.5 31.5 62.5 34 60.2 36 C 58 37.2 55.8 35 56.8 32 Z" fill="#c9f3ff" stroke="#ffffff" stroke-width="0.7"/>
      <path d="M43.5 42 Q 46 39.6 48.5 42 M51.5 42 Q 54 39.6 56.5 42" stroke="#3b2a3f" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      <circle cx="43" cy="46.4" r="2.2" fill="#ffb3c7" opacity="0.75"/><circle cx="57" cy="46.4" r="2.2" fill="#ffb3c7" opacity="0.75"/>
      <path d="M47 47 Q 50 49.6 53 47" stroke="#c0566e" stroke-width="1.3" fill="none" stroke-linecap="round"/>
      <ellipse class="qg-calm-mouth" cx="50" cy="48.2" rx="1.5" ry="1.1" fill="#c0566e"/>
      ${twinkle}
    </svg>`;
  }

  // ---- the faces of the feelings ------------------------------------------------------------------
  const FACES = {
    happy: { c: '#ffd66b', brow: 'up', eye: 'dot', mouth: 'smile' },
    sad: { c: '#8fb7ff', brow: 'sad', eye: 'dot', mouth: 'frown', tear: true },
    angry: { c: '#ff8b7b', brow: 'angry', eye: 'dot', mouth: 'grit', steam: true },
    worried: { c: '#c8b5ff', brow: 'sad', eye: 'dot', mouth: 'wavy', sweat: true },
    scared: { c: '#a9dcff', brow: 'high', eye: 'wide', mouth: 'o' },
    frustrated: { c: '#ffad6b', brow: 'angry', eye: 'squint', mouth: 'wavy' },
    leftout: { c: '#a7bdd0', brow: 'sad', eye: 'down', mouth: 'small-frown' },
    jealous: { c: '#9fdc86', brow: 'tilt', eye: 'side', mouth: 'pout' },
    disappointed: { c: '#9cbde0', brow: 'sad', eye: 'down', mouth: 'flat' },
    embarrassed: { c: '#ffadc4', brow: 'sad', eye: 'shut', mouth: 'wavy', blush: true },
    bored: { c: '#cfcabd', brow: 'flat', eye: 'half', mouth: 'flat' },
    tired: { c: '#bdb6e6', brow: 'flat', eye: 'sleepy', mouth: 'o-small', zzz: true },
    excited: { c: '#ffe45e', brow: 'up', eye: 'star', mouth: 'grin', sparkle: true },
    calm: { c: '#93e4cf', brow: 'soft', eye: 'closed', mouth: 'small-smile' },
    proud: { c: '#ffc782', brow: 'up', eye: 'closed', mouth: 'smile', sparkle: true },
  };
  function face(id) {
    const f = FACES[id] || FACES.calm, ink = '#3a2c3c';
    const st = `stroke="${ink}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
    const brows = {
      up: `<path d="M18 22 Q 24 17 30 21" ${st}/><path d="M34 21 Q 40 17 46 22" ${st}/>`,
      sad: `<path d="M18 24 L 29 19" ${st}/><path d="M35 19 L 46 24" ${st}/>`,
      angry: `<path d="M18 19 L 29 24" ${st}/><path d="M35 24 L 46 19" ${st}/>`,
      high: `<path d="M17 17 Q 23 11 30 16" ${st}/><path d="M34 16 Q 41 11 47 17" ${st}/>`,
      flat: `<path d="M19 22 L 29 22" ${st}/><path d="M35 22 L 45 22" ${st}/>`,
      soft: `<path d="M19 22 Q 24 20 29 22" ${st}/><path d="M35 22 Q 40 20 45 22" ${st}/>`,
      tilt: `<path d="M19 20 L 29 23" ${st}/><path d="M35 22 L 45 21" ${st}/>`,
    };
    const eyes = {
      dot: `<circle cx="24" cy="30" r="3.4" fill="${ink}"/><circle cx="40" cy="30" r="3.4" fill="${ink}"/>`,
      wide: `<circle cx="24" cy="30" r="6" fill="#fff" stroke="${ink}" stroke-width="2"/><circle cx="40" cy="30" r="6" fill="#fff" stroke="${ink}" stroke-width="2"/><circle cx="24" cy="31" r="2.6" fill="${ink}"/><circle cx="40" cy="31" r="2.6" fill="${ink}"/>`,
      down: `<circle cx="24" cy="32" r="3.2" fill="${ink}"/><circle cx="40" cy="32" r="3.2" fill="${ink}"/>`,
      side: `<path d="M19 29 L 29 29" ${st}/><path d="M35 29 L 45 29" ${st}/><circle cx="27" cy="31.6" r="2.6" fill="${ink}"/><circle cx="43" cy="31.6" r="2.6" fill="${ink}"/>`,
      squint: `<path d="M20 27 L 27 30 L 20 33" ${st}/><path d="M44 27 L 37 30 L 44 33" ${st}/>`,
      shut: `<path d="M20 31 Q 24 27 28 31" ${st}/><path d="M36 31 Q 40 27 44 31" ${st}/>`,
      half: `<path d="M19 29 L 29 29" ${st}/><path d="M35 29 L 45 29" ${st}/><path d="M21 29 Q 24 33 27 29" fill="${ink}"/><path d="M37 29 Q 40 33 43 29" fill="${ink}"/>`,
      sleepy: `<path d="M19 31 Q 24 34 29 31" ${st}/><path d="M35 31 Q 40 34 45 31" ${st}/>`,
      star: `<path d="M24 24.5 L 25.6 28.4 L 29.6 28.6 L 26.4 31 L 27.6 35 L 24 32.6 L 20.4 35 L 21.6 31 L 18.4 28.6 L 22.4 28.4 Z" fill="${ink}"/><path d="M40 24.5 L 41.6 28.4 L 45.6 28.6 L 42.4 31 L 43.6 35 L 40 32.6 L 36.4 35 L 37.6 31 L 34.4 28.6 L 38.4 28.4 Z" fill="${ink}"/>`,
      closed: `<path d="M20 30 Q 24 26 28 30" ${st}/><path d="M36 30 Q 40 26 44 30" ${st}/>`,
    };
    const mouths = {
      smile: `<path d="M21 40 Q 32 51 43 40" ${st}/>`,
      'small-smile': `<path d="M25 42 Q 32 47 39 42" ${st}/>`,
      grin: `<path d="M19 39 Q 32 39 45 39 Q 43 53 32 53 Q 21 53 19 39 Z" fill="${ink}"/><path d="M23 40 L 41 40 L 40 43 L 24 43 Z" fill="#fff"/>`,
      frown: `<path d="M22 47 Q 32 37 42 47" ${st}/>`,
      'small-frown': `<path d="M26 46 Q 32 41 38 46" ${st}/>`,
      flat: `<path d="M24 44 L 40 44" ${st}/>`,
      o: `<ellipse cx="32" cy="45" rx="5" ry="6" fill="${ink}"/>`,
      'o-small': `<ellipse cx="32" cy="45" rx="3" ry="3.4" fill="${ink}"/>`,
      wavy: `<path d="M21 45 Q 24.5 41 28 45 T 35 45 T 42 45" ${st}/>`,
      grit: `<rect x="21" y="40" width="22" height="9" rx="3" fill="#fff" stroke="${ink}" stroke-width="2.4"/><path d="M28 40 v9 M36 40 v9 M21 44.5 h22" stroke="${ink}" stroke-width="1.4"/>`,
      pout: `<path d="M27 45 Q 32 41 37 44" ${st}/>`,
    };
    const extra = (f.tear ? `<path d="M19 34 C 16 39 15 42 18 43.5 C 21 44.5 22 41 19 34 Z" fill="#5fb4ff"/>` : '')
      + (f.sweat ? `<path d="M50 14 C 47 19 46 22 49 23.5 C 52 24.5 53 21 50 14 Z" fill="#8fd6ff"/>` : '')
      + (f.blush ? `<ellipse cx="17" cy="38" rx="5" ry="3" fill="#ff6f91" opacity="0.6"/><ellipse cx="47" cy="38" rx="5" ry="3" fill="#ff6f91" opacity="0.6"/>` : '')
      + (f.steam ? `<path d="M8 12 q 3 -4 0 -8 M56 12 q 3 -4 0 -8" stroke="#ff8b7b" stroke-width="2.4" fill="none" stroke-linecap="round"/>` : '')
      + (f.zzz ? `<text x="47" y="16" font-size="11" font-weight="800" fill="#6f6aa8">z</text><text x="53" y="9" font-size="8" font-weight="800" fill="#6f6aa8">z</text>` : '')
      + (f.sparkle ? `<path d="M54 6 L 55.4 10.4 L 60 12 L 55.4 13.6 L 54 18 L 52.6 13.6 L 48 12 L 52.6 10.4 Z" fill="#fff3a6" stroke="#e6b800" stroke-width="0.8"/>` : '');
    return `<svg class="qg-calm-faceart" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="34" r="27" fill="${f.c}" stroke="rgba(0,0,0,0.18)" stroke-width="1.5"/>${brows[f.brow] || brows.flat}${eyes[f.eye] || eyes.dot}${mouths[f.mouth] || mouths.flat}${extra}</svg>`;
  }

  /** The calm jar's own little picture (the emoji for a jar is too new for the tablet). */
  const JAR_ICON = `<svg class="qg-calm-jaricon" viewBox="0 0 40 44" aria-hidden="true"><rect x="11" y="3" width="18" height="6" rx="2" fill="#e9c46a"/><path d="M9 11 h22 q3 0 3 4 v20 q0 6 -6 6 h-16 q-6 0 -6 -6 v-20 q0 -4 3 -4 Z" fill="rgba(170,225,255,0.35)" stroke="#dff4ff" stroke-width="2"/><circle cx="15" cy="32" r="2" fill="#ffd166"/><circle cx="22" cy="35" r="1.8" fill="#ff8fab"/><circle cx="27" cy="31" r="2" fill="#9be7d4"/><circle cx="19" cy="27" r="1.5" fill="#fff"/><circle cx="25" cy="25" r="1.4" fill="#ffd166"/></svg>`;
  const iconOf = tool => (tool.icon === 'jar' ? JAR_ICON : `<span class="qg-calm-emo">${tool.icon}</span>`);

  // ===========================================================================================
  // Scenes, on a canvas: a place, the friends who are there, and the things the story is about
  // ===========================================================================================
  function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function fillRR(c, x, y, w, h, r, f) { rr(c, x, y, w, h, r); c.fillStyle = f; c.fill(); }
  function lin(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
  function circ(c, x, y, r, f) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); c.fillStyle = f; c.fill(); }
  function ell(c, x, y, rx, ry, f, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); c.fillStyle = f; c.fill(); }
  function poly(c, pts, f) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = f; c.fill(); }
  function line(c, x0, y0, x1, y1, col, w) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); }
  function cloud(c, x, y, s, a) {
    c.fillStyle = `rgba(255,255,255,${a == null ? 0.92 : a})`;
    c.beginPath();
    [[0, 0, 15], [15, -9, 19], [34, -3, 15], [22, 5, 15], [8, 6, 13]].forEach(([dx, dy, r]) => { c.moveTo(x + (dx + r) * s, y + dy * s); c.arc(x + dx * s, y + dy * s, r * s, 0, TAU); });
    c.fill();
  }
  function hill(c, W, y, amp, col, ph) {
    c.beginPath(); c.moveTo(0, y);
    for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, y - amp * (0.5 + 0.5 * Math.sin(x / W * 4.2 + ph)));
    c.lineTo(W, y + 4000); c.lineTo(0, y + 4000); c.closePath(); c.fillStyle = col; c.fill();
  }
  function tree(c, x, base, s) {
    fillRR(c, x - 5 * s, base - 46 * s, 10 * s, 48 * s, 3 * s, '#8a5a35');
    circ(c, x, base - 62 * s, 26 * s, '#4f9e58'); circ(c, x - 18 * s, base - 48 * s, 18 * s, '#5aae62'); circ(c, x + 18 * s, base - 50 * s, 19 * s, '#55a85e');
    circ(c, x - 6 * s, base - 70 * s, 12 * s, 'rgba(255,255,255,0.12)');
  }
  function sunAt(c, x, y, r) {
    const g = c.createRadialGradient(x, y, r * 0.4, x, y, r * 2.4); g.addColorStop(0, 'rgba(255,236,150,0.85)'); g.addColorStop(1, 'rgba(255,236,150,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 2.4, 0, TAU); c.fill(); circ(c, x, y, r, '#ffe38a');
  }
  function skyline(c, W, to, top, bottom) { c.fillStyle = lin(c, 0, 0, 0, to, [[0, top], [1, bottom]]); c.fillRect(0, 0, W, to); }
  function flowers(c, W, y0, y1, n, seed) {
    const cols = ['#ffffff', '#ffe066', '#ff9ec0', '#b9a7ff'];
    for (let i = 0; i < n; i++) { const x = rnd(seed + i) * W, y = y0 + rnd(seed + i + 50) * (y1 - y0); circ(c, x, y, 2.6, cols[i % cols.length]); circ(c, x, y, 1, '#f7c948'); }
  }
  function meadowBase(c, W, H, t, grey) {
    skyline(c, W, H * 0.66, grey ? '#7f8fa6' : '#86cdf9', grey ? '#c4ced9' : '#e3f5ff');
    if (!grey) sunAt(c, W * 0.86, H * 0.17, H * 0.07);
    for (let i = 0; i < 3; i++) cloud(c, ((rnd(i + 9) * W + t * (6 + i * 3)) % (W + 160)) - 80, H * (0.12 + 0.08 * i), 0.9 + 0.3 * rnd(i), grey ? 0.75 : 0.92);
    hill(c, W, H * 0.6, H * 0.08, grey ? '#8aa58a' : '#a3d98f', 0.6);
    hill(c, W, H * 0.68, H * 0.06, grey ? '#76997a' : '#86c977', 2.1);
    c.fillStyle = grey ? '#6c9470' : '#71bf62'; c.fillRect(0, H * 0.72, W, H * 0.3);
  }
  const PLACES = {
    meadow(c, W, H, t) { meadowBase(c, W, H, t); tree(c, W * 0.06, H * 0.74, H / 260); tree(c, W * 0.95, H * 0.73, H / 300); flowers(c, W, H * 0.76, H * 0.98, 26, 3); return { feet: H * 0.92 }; },
    park(c, W, H, t) {
      meadowBase(c, W, H, t); tree(c, W * 0.95, H * 0.73, H / 300);
      c.fillStyle = '#e8d3a6'; c.beginPath(); c.moveTo(W * 0.5, H * 0.72); c.quadraticCurveTo(W * 0.62, H * 0.86, W * 0.56, H); c.lineTo(W * 0.78, H); c.quadraticCurveTo(W * 0.76, H * 0.84, W * 0.6, H * 0.72); c.fill();
      const sx = W * 0.83, sb = H * 0.8;                                    // the slide
      line(c, sx + 18, sb, sx + 18, sb - H * 0.34, '#7d8a9a', 5); line(c, sx + 40, sb, sx + 40, sb - H * 0.34, '#7d8a9a', 5);
      for (let i = 1; i < 5; i++) line(c, sx + 18, sb - i * H * 0.068, sx + 40, sb - i * H * 0.068, '#7d8a9a', 3);
      c.strokeStyle = '#ff8a5c'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(sx + 26, sb - H * 0.34); c.quadraticCurveTo(sx - 18, sb - H * 0.2, sx - 52, sb - 6); c.stroke();
      flowers(c, W, H * 0.8, H * 0.98, 14, 7);
      return { feet: H * 0.93 };
    },
    camp(c, W, H, t) {
      meadowBase(c, W, H, t); tree(c, W * 0.05, H * 0.74, H / 250); tree(c, W * 0.97, H * 0.74, H / 280);
      const cols = ['#ff8fab', '#ffd166', '#7fd6c2', '#9fb7ff'];             // bunting across the top
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, H * 0.06); c.quadraticCurveTo(W / 2, H * 0.16, W, H * 0.06); c.stroke();
      for (let i = 0; i < 14; i++) { const x = (i + 0.5) * W / 14, y = H * 0.06 + Math.sin((i + 0.5) / 14 * Math.PI) * H * 0.05; poly(c, [[x - 12, y], [x + 12, y], [x, y + 20]], cols[i % 4]); }
      for (let i = 0; i < 7; i++) ell(c, W * 0.4 + Math.cos(i / 7 * TAU) * 22, H * 0.9 + Math.sin(i / 7 * TAU) * 7, 7, 5, '#9aa3ad');
      return { feet: H * 0.93 };
    },
    rain(c, W, H, t) {
      meadowBase(c, W, H, t, true);
      for (let i = 0; i < 3; i++) { const x = W * (0.16 + 0.3 * i), y = H * 0.9 + (i % 2) * 8; ell(c, x, y, 34, 7, 'rgba(160,190,220,0.8)'); const r = ((t * 30 + i * 13) % 26); c.strokeStyle = `rgba(255,255,255,${0.6 - r / 45})`; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y, r * 1.3, r * 0.28, 0, 0, TAU); c.stroke(); }
      return { feet: H * 0.93, after: (k) => {
        k.strokeStyle = 'rgba(220,235,255,0.75)'; k.lineWidth = 1.6; k.lineCap = 'round';
        for (let i = 0; i < 70; i++) { const x = rnd(i) * (W + 60) - 30 + ((t * 40) % 30), y = ((rnd(i + 200) * (H + 60) + t * 420) % (H + 60)) - 30; k.beginPath(); k.moveTo(x, y); k.lineTo(x - 5, y + 16); k.stroke(); }
      } };
    },
    beach(c, W, H, t) {
      skyline(c, W, H * 0.56, '#7ccbff', '#e6f6ff'); sunAt(c, W * 0.82, H * 0.16, H * 0.07);
      cloud(c, ((W * 0.2 + t * 7) % (W + 160)) - 80, H * 0.18, 1); cloud(c, ((W * 0.6 + t * 5) % (W + 160)) - 80, H * 0.1, 0.8);
      c.fillStyle = lin(c, 0, H * 0.5, 0, H * 0.66, [[0, '#4fb6e8'], [1, '#2b8fd0']]); c.fillRect(0, H * 0.5, W, H * 0.17);
      c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 2;
      for (let r = 0; r < 3; r++) { c.beginPath(); for (let x = 0; x <= W; x += 6) { const y = H * (0.54 + r * 0.04) + Math.sin(x / 26 + t * 1.4 + r) * 2.4; if (x) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); }
      const foam = H * 0.665 + Math.sin(t * 0.9) * 3;
      c.fillStyle = '#e9cf98'; c.fillRect(0, foam, W, H); c.fillStyle = '#f6dfaa'; c.fillRect(0, foam + 16, W, H);
      c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= W; x += 6) { const y = foam + Math.sin(x / 18 + t * 2) * 2; if (x) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke();
      [[0.12, 0.9], [0.6, 0.96], [0.9, 0.86]].forEach(([x, y], i) => { c.save(); c.translate(W * x, H * y); c.rotate(i); ell(c, 0, 0, 7, 5, '#ffc2d1'); c.restore(); });
      return { feet: H * 0.93 };
    },
    room(c, W, H) {
      c.fillStyle = lin(c, 0, 0, 0, H * 0.64, [[0, '#fdebd3'], [1, '#f5d8bb']]); c.fillRect(0, 0, W, H * 0.64);
      for (let i = 0; i < 40; i++) circ(c, (i % 10 + 0.5) * W / 10 + (Math.floor(i / 10) % 2) * W / 20, (Math.floor(i / 10) + 0.6) * H * 0.14, 2.2, 'rgba(230,170,140,0.35)');
      const wx = W * 0.07, wy = H * 0.1, ww = W * 0.22, wh = H * 0.3;      // a window
      fillRR(c, wx - 6, wy - 6, ww + 12, wh + 12, 8, '#fff7ee'); c.fillStyle = lin(c, 0, wy, 0, wy + wh, [[0, '#8fd3ff'], [1, '#d8f1ff']]); c.fillRect(wx, wy, ww, wh);
      cloud(c, wx + ww * 0.35, wy + wh * 0.45, 0.6); line(c, wx + ww / 2, wy, wx + ww / 2, wy + wh, '#fff7ee', 5); line(c, wx, wy + wh / 2, wx + ww, wy + wh / 2, '#fff7ee', 5);
      const bx = W * 0.6, by = H * 0.18;                                    // a shelf of books
      fillRR(c, bx, by + 44, W * 0.3, 7, 3, '#b9814b');
      ['#ff8fab', '#7fd6c2', '#ffd166', '#9fb7ff', '#f4a261', '#b39ddb'].forEach((col, i) => fillRR(c, bx + 8 + i * 18, by + 6 + (i % 2) * 6, 14, 38 - (i % 2) * 6, 2, col));
      c.fillStyle = lin(c, 0, H * 0.64, 0, H, [[0, '#d9a86c'], [1, '#c48f53']]); c.fillRect(0, H * 0.64, W, H * 0.36);
      c.strokeStyle = 'rgba(120,70,30,0.25)'; c.lineWidth = 1.2; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(0, H * (0.64 + i * 0.075)); c.lineTo(W, H * (0.64 + i * 0.075)); c.stroke(); }
      c.fillStyle = '#e8c49a'; c.fillRect(0, H * 0.635, W, 6);
      ell(c, W * 0.5, H * 0.86, W * 0.34, H * 0.08, '#9fd5c9'); ell(c, W * 0.5, H * 0.86, W * 0.28, H * 0.055, '#b8e4da');
      return { feet: H * 0.92 };
    },
    table(c, W, H) {
      PLACES.room(c, W, H);
      return { feet: H * 0.73, top: H * 0.66, after: (k) => {
        fillRR(k, W * 0.06, H * 0.64, W * 0.88, 14, 6, '#c98a4b');
        k.fillStyle = lin(k, 0, H * 0.66, 0, H, [[0, '#b5773d'], [1, '#9c642f']]); k.fillRect(W * 0.08, H * 0.66, W * 0.84, H * 0.2);
        fillRR(k, W * 0.1, H * 0.84, 14, H * 0.16, 3, '#8a5428'); fillRR(k, W * 0.9 - 14, H * 0.84, 14, H * 0.16, 3, '#8a5428');
        k.strokeStyle = 'rgba(255,255,255,0.18)'; k.lineWidth = 2; k.strokeRect(W * 0.12, H * 0.69, W * 0.76, H * 0.13);
      } };
    },
    night(c, W, H, t) {
      c.fillStyle = lin(c, 0, 0, 0, H * 0.66, [[0, '#272b58'], [1, '#353066']]); c.fillRect(0, 0, W, H * 0.66);
      const wx = W * 0.08, wy = H * 0.1, ww = W * 0.3, wh = H * 0.36;
      fillRR(c, wx - 6, wy - 6, ww + 12, wh + 12, 10, '#4a4680'); c.fillStyle = lin(c, 0, wy, 0, wy + wh, [[0, '#0d1236'], [1, '#22285a']]); c.fillRect(wx, wy, ww, wh);
      for (let i = 0; i < 16; i++) circ(c, wx + rnd(i + 30) * ww, wy + rnd(i + 70) * wh, 1 + rnd(i) * 1.4, `rgba(255,255,230,${0.45 + 0.5 * Math.abs(Math.sin(t * 1.3 + i))})`);
      circ(c, wx + ww * 0.72, wy + wh * 0.3, wh * 0.13, '#fff3c4'); circ(c, wx + ww * 0.78, wy + wh * 0.26, wh * 0.12, '#0f1438');
      line(c, wx + ww / 2, wy, wx + ww / 2, wy + wh, '#4a4680', 5);
      c.fillStyle = '#2b2752'; c.fillRect(0, H * 0.66, W, H);
      const glow = c.createRadialGradient(W * 0.06, H * 0.8, 4, W * 0.06, H * 0.8, H * 0.4); glow.addColorStop(0, 'rgba(255,214,140,0.55)'); glow.addColorStop(1, 'rgba(255,214,140,0)');
      c.fillStyle = glow; c.fillRect(0, 0, W, H); circ(c, W * 0.06, H * 0.8, 9, '#ffe3a3');
      const bx = W * 0.44, by = H * 0.6, bw = W * 0.5;                    // the bed
      fillRR(c, bx + bw - 22, by - H * 0.24, 22, H * 0.44, 8, '#8a6bb8');
      fillRR(c, bx, by, bw, H * 0.14, 12, '#eef0ff');
      fillRR(c, bx, by + H * 0.05, bw - 16, H * 0.16, 12, '#7a8be0');
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(bx + i * bw / 6, by + H * 0.06); c.lineTo(bx + i * bw / 6 - 8, by + H * 0.2); c.stroke(); }
      fillRR(c, bx + bw - 90, by - 14, 64, 28, 12, '#fff');
      fillRR(c, bx + 6, by + H * 0.19, 14, H * 0.14, 3, '#6a54a0');
      return { feet: H * 0.94, bed: { x: bx, y: by, w: bw } };
    },
    school(c, W, H) {
      c.fillStyle = lin(c, 0, 0, 0, H * 0.66, [[0, '#e5f3e8'], [1, '#d4eadb']]); c.fillRect(0, 0, W, H * 0.66);
      const bx = W * 0.08, by = H * 0.08, bw = W * 0.56, bh = H * 0.42;
      fillRR(c, bx - 8, by - 8, bw + 16, bh + 16, 8, '#a8743f'); fillRR(c, bx, by, bw, bh, 4, '#2f5d46');
      fillRR(c, bx + bw * 0.08, by + bh + 2, bw * 0.3, 7, 2, '#a8743f'); fillRR(c, bx + bw * 0.12, by + bh - 4, 18, 5, 2, '#fff');
      c.fillStyle = '#c9a87c'; c.fillRect(0, H * 0.66, W, H);
      c.strokeStyle = 'rgba(120,80,40,0.25)'; c.lineWidth = 1; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(0, H * (0.66 + i * 0.09)); c.lineTo(W, H * (0.66 + i * 0.09)); c.stroke(); }
      [[0.12, 0.83], [0.4, 0.86]].forEach(([x, y]) => { fillRR(c, W * x, H * y, W * 0.16, 10, 3, '#e0a458'); line(c, W * x + 8, H * y + 8, W * x + 8, H * y + 44, '#7d6a58', 4); line(c, W * (x + 0.16) - 8, H * y + 8, W * (x + 0.16) - 8, H * y + 44, '#7d6a58', 4); });
      return { feet: H * 0.95, board: { x: bx, y: by, w: bw, h: bh } };
    },
  };

  /** A cuddly bear, sitting: its middle at x, the bottom at y, so tall. */
  function drawBear(c, x, y, h, t, hug) {
    const s = h / 100, fur = '#c98f5b', dark = '#a8713f', light = '#f1d3ae';
    c.save(); c.translate(x, y); c.scale(s, s);
    const sq = hug ? 1 + 0.04 * Math.sin(t * 6) : 1;
    c.scale(1 / sq, sq);
    ell(c, -26, -10, 14, 11, dark); ell(c, 26, -10, 14, 11, dark);                 // feet
    ell(c, -26, -10, 8, 6, light); ell(c, 26, -10, 8, 6, light);
    ell(c, 0, -34, 32, 30, fur); ell(c, 0, -30, 20, 19, light);                     // body, tummy
    c.save(); c.translate(0, -30); c.fillStyle = '#ff7aa2'; c.beginPath(); c.moveTo(0, 6); c.bezierCurveTo(-12, -4, -5, -13, 0, -6); c.bezierCurveTo(5, -13, 12, -4, 0, 6); c.fill(); c.restore();
    ell(c, -31, -40, 10, 17, fur, 0.5); ell(c, 31, -40, 10, 17, fur, -0.5);          // arms
    circ(c, -24, -84, 11, fur); circ(c, 24, -84, 11, fur); circ(c, -24, -84, 6, light); circ(c, 24, -84, 6, light);
    circ(c, 0, -70, 25, fur);                                                           // head
    ell(c, 0, -62, 11, 8, light); ell(c, 0, -66, 4.6, 3.4, '#4a2c1a');
    c.strokeStyle = '#4a2c1a'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(-4, -60); c.quadraticCurveTo(0, -56, 4, -60); c.stroke();
    if (hug) { c.beginPath(); c.moveTo(-14, -75); c.quadraticCurveTo(-10, -79, -6, -75); c.moveTo(6, -75); c.quadraticCurveTo(10, -79, 14, -75); c.stroke(); }
    else { circ(c, -10, -76, 3.2, '#2a1a10'); circ(c, 10, -76, 3.2, '#2a1a10'); circ(c, -9, -77, 1, '#fff'); circ(c, 11, -77, 1, '#fff'); }
    ell(c, -16, -64, 5, 3, 'rgba(255,120,150,0.4)'); ell(c, 16, -64, 5, 3, 'rgba(255,120,150,0.4)');
    c.restore();
  }

  const PROPS = {
    tablet(c, x, g, H, t) {
      const w = H * 0.3, h = H * 0.21, y = g - h - 8;
      ell(c, x, g - 2, w * 0.62, 10, 'rgba(0,0,0,0.15)');
      fillRR(c, x - w * 0.62, g - 26, w * 1.24, 26, 12, '#ffb4c8');
      c.save(); c.translate(x, y + h / 2); c.rotate(-0.06);
      fillRR(c, -w / 2, -h / 2, w, h, 10, '#2d3340'); fillRR(c, -w / 2 + 7, -h / 2 + 7, w - 14, h - 14, 5, '#7fd3ff');
      const sx = -w / 2 + 7, sy = -h / 2 + 7, sw = w - 14, sh = h - 14;
      c.fillStyle = '#5bc26a'; c.fillRect(sx, sy + sh * 0.78, sw, sh * 0.22);
      fillRR(c, sx + sw * 0.55, sy + sh * 0.55, sw * 0.18, sh * 0.08, 2, '#c98a4b');
      const jump = Math.abs(Math.sin(t * 3)) * sh * 0.22;
      fillRR(c, sx + sw * 0.25, sy + sh * 0.62 - jump, sw * 0.09, sh * 0.16, 3, '#ff7a59');
      line(c, sx + sw * 0.86, sy + sh * 0.78, sx + sw * 0.86, sy + sh * 0.36, '#fff', 2); poly(c, [[sx + sw * 0.86, sy + sh * 0.36], [sx + sw * 0.97, sy + sh * 0.42], [sx + sw * 0.86, sy + sh * 0.48]], '#ffd166');
      for (let i = 0; i < 3; i++) circ(c, sx + sw * (0.42 + i * 0.08), sy + sh * 0.4, sh * 0.04, '#ffe066');
      c.restore();
    },
    spaceship(c, x, g, H, t) {
      const s = H / 300;
      ell(c, x, g - 2, 60 * s, 9 * s, 'rgba(0,0,0,0.15)');
      c.save(); c.translate(x, g - 40 * s + Math.sin(t * 2) * 3 * s);
      poly(c, [[-48 * s, 18 * s], [-62 * s, 34 * s], [-30 * s, 22 * s]], '#ff6f61'); poly(c, [[48 * s, 18 * s], [62 * s, 34 * s], [30 * s, 22 * s]], '#ff6f61');
      ell(c, 0, 10 * s, 64 * s, 20 * s, '#c9d3dd'); ell(c, 0, 4 * s, 64 * s, 12 * s, '#e3e9ef');
      ell(c, 0, -8 * s, 26 * s, 22 * s, 'rgba(159,227,255,0.85)'); ell(c, -8 * s, -16 * s, 8 * s, 6 * s, 'rgba(255,255,255,0.7)');
      for (let i = 0; i < 5; i++) circ(c, (-40 + i * 20) * s, 14 * s, 4 * s, (Math.floor(t * 3) + i) % 2 ? '#ffd166' : '#7fd6c2');
      c.restore();
    },
    cups(c, x, g, H, t, how, W) {
      const top = H * 0.645, s = H / 300;
      const cup = (cx, col, star) => {
        c.save(); c.translate(cx, top);
        poly(c, [[-16 * s, -40 * s], [16 * s, -40 * s], [12 * s, 0], [-12 * s, 0]], col);
        ell(c, 0, -40 * s, 16 * s, 4 * s, 'rgba(255,255,255,0.35)');
        if (star) [[-6, -26], [6, -16], [-2, -9]].forEach(([dx, dy]) => { c.save(); c.translate(dx * s, dy * s); c.fillStyle = '#ffe066'; c.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 2.2 * s : 5 * s, a = k / 10 * TAU - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); c.restore(); });
        c.restore();
      };
      cup(W * 0.27, '#3d7be0', true);
      cup(W * 0.5, '#8fd18a', false);
      ell(c, W * 0.62, top - 2 * s, 26 * s, 6 * s, '#ffffff'); [[-10, -6], [0, -8], [10, -6]].forEach(([dx, dy]) => circ(c, W * 0.62 + dx * s, top + dy * s, 6 * s, '#d9a066'));
    },
    board(c, x, g, H, t) {
      const top = H * 0.645, s = H / 300;
      c.save(); c.translate(x, top - 6 * s);
      poly(c, [[-70 * s, 0], [70 * s, 0], [56 * s, -40 * s], [-56 * s, -40 * s]], '#fff4dc');
      const cols = ['#ff8fab', '#ffd166', '#7fd6c2', '#9fb7ff'];
      for (let i = 0; i < 9; i++) { const u = i / 8, px = -48 * s + u * 96 * s, py = -10 * s - Math.sin(u * Math.PI * 2) * 12 * s - 8 * s; fillRR(c, px - 7 * s, py - 5 * s, 14 * s, 10 * s, 3 * s, cols[i % 4]); }
      circ(c, 44 * s, -30 * s, 6 * s, '#9aa3ad'); circ(c, 38 * s, -24 * s, 6 * s, '#5a6b7c');
      c.save(); c.translate(-62 * s, -22 * s); c.rotate(0.3 + Math.sin(t) * 0.05); fillRR(c, -9 * s, -9 * s, 18 * s, 18 * s, 4 * s, '#fff'); circ(c, -3 * s, -3 * s, 2 * s, '#333'); circ(c, 3 * s, 3 * s, 2 * s, '#333'); c.restore();
      c.restore();
    },
    blocks(c, x, g, H) {
      const s = H / 300, cols = ['#ff8fab', '#ffd166', '#7fd6c2', '#9fb7ff', '#f4a261', '#b39ddb'];
      [[-60, 0, 0.5], [-24, 2, -0.3], [18, 0, 0.9], [54, 4, 0.2], [86, 1, -0.6], [-90, 3, 1.2], [0, -22, 0.15]].forEach(([dx, dy, r], i) => {
        c.save(); c.translate(x + dx * s, g - 14 * s + dy * s); c.rotate(r); fillRR(c, -14 * s, -14 * s, 28 * s, 28 * s, 4 * s, cols[i % 6]);
        c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2; c.strokeRect(-9 * s, -9 * s, 18 * s, 18 * s); c.restore();
      });
    },
    castle(c, x, g, H) {
      const s = H / 300, sand = '#e3bf7a', dark = '#c99f56';
      poly(c, [[x - 80 * s, g], [x + 80 * s, g], [x + 70 * s, g - 30 * s], [x - 70 * s, g - 30 * s]], sand);
      const tower = (dx, h) => { fillRR(c, x + dx * s - 18 * s, g - 30 * s - h * s, 36 * s, h * s + 4, 4, sand); for (let k = 0; k < 3; k++) fillRR(c, x + dx * s - 18 * s + k * 13 * s, g - 38 * s - h * s, 10 * s, 10 * s, 2, sand); };
      tower(-46, 46); tower(46, 40);
      ell(c, x, g - 30 * s, 26 * s, 8 * s, dark); ell(c, x + 4 * s, g - 32 * s, 13 * s, 6 * s, '#d8b06b');       // the squished one, a footprint in it
      line(c, x - 46 * s, g - 84 * s, x - 46 * s, g - 110 * s, '#7d6a58', 2); poly(c, [[x - 46 * s, g - 110 * s], [x - 26 * s, g - 104 * s], [x - 46 * s, g - 98 * s]], '#ff8fab');
      fillRR(c, x + 92 * s, g - 30 * s, 26 * s, 30 * s, 4, '#4fb6e8'); line(c, x + 92 * s, g - 30 * s, x + 105 * s, g - 46 * s, '#2b8fd0', 2);
    },
    swing(c, x, g, H, t, how) {
      const top = g - H * 0.62, half = H * 0.3;
      line(c, x - half, g, x - half * 0.6, top, '#8a5a35', 7); line(c, x + half, g, x + half * 0.6, top, '#8a5a35', 7);
      line(c, x - half * 0.75, top, x + half * 0.75, top, '#8a5a35', 8);
      const len = H * 0.44;
      const seat = (px, a, col, who) => {
        const sx = px + Math.sin(a) * len, sy = top + Math.cos(a) * len;
        line(c, px - 13, top, sx - 13, sy, '#cfd8e2', 2); line(c, px + 13, top, sx + 13, sy, '#cfd8e2', 2);
        if (who && window.Whodunit && Whodunit.drawRaccoon) { try { Whodunit.drawRaccoon(c, sx, sy + 2, H * 0.24, t); } catch (e) { /* the swing all the same */ } }
        fillRR(c, sx - 22, sy - 3, 44, 8, 3, col);
      };
      seat(x + half * 0.44, Math.sin(t * 0.9) * 0.04, '#7fd6c2', false);       // the empty one, waiting for you
      seat(x - half * 0.44, Math.sin(t * 1.7) * 0.3, '#ff8a5c', how === 'raccoon');
    },
    drawing(c, x, g, H) {
      const s = H / 300;
      line(c, x - 40 * s, g, x - 10 * s, g - 150 * s, '#a8743f', 5); line(c, x + 40 * s, g, x + 10 * s, g - 150 * s, '#a8743f', 5); line(c, x, g - 2, x, g - 120 * s, '#8a5a35', 4);
      c.save(); c.translate(x, g - 100 * s); c.rotate(-0.03);
      fillRR(c, -50 * s, -52 * s, 100 * s, 86 * s, 3, '#ffffff');
      c.strokeStyle = '#3fae5a'; c.lineWidth = 4 * s; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(-34 * s, 10 * s); c.quadraticCurveTo(-10 * s, -14 * s, 12 * s, 4 * s); c.quadraticCurveTo(24 * s, 12 * s, 28 * s, -6 * s); c.stroke();
      c.beginPath(); c.moveTo(-6 * s, -4 * s); c.lineTo(0, -26 * s); c.lineTo(10 * s, -2 * s); c.stroke();
      circ(c, 30 * s, -10 * s, 4 * s, '#3fae5a'); c.strokeStyle = '#ff7a29'; c.beginPath(); c.moveTo(36 * s, -12 * s); c.lineTo(44 * s, -18 * s); c.moveTo(36 * s, -8 * s); c.lineTo(46 * s, -8 * s); c.stroke();
      c.restore();
      [['#ff6f61', -20], ['#3d7be0', 0], ['#ffd166', 20]].forEach(([col, dx]) => { c.save(); c.translate(x + dx * s, g - 4); c.rotate(0.3); fillRR(c, -14 * s, -3 * s, 28 * s, 6 * s, 2, col); c.restore(); });
    },
    bike(c, x, g, H, t) {
      const s = H / 300, r = 30 * s, ax = x - 46 * s, bx = x + 46 * s, wy = g - r;
      const wheel = (cx) => { c.strokeStyle = '#2d3340'; c.lineWidth = 5 * s; c.beginPath(); c.arc(cx, wy, r, 0, TAU); c.stroke(); c.strokeStyle = '#9aa3ad'; c.lineWidth = 1; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; c.beginPath(); c.moveTo(cx, wy); c.lineTo(cx + Math.cos(a) * r, wy + Math.sin(a) * r); c.stroke(); } };
      wheel(ax); wheel(bx);
      c.strokeStyle = '#e63946'; c.lineWidth = 6 * s; c.lineJoin = 'round'; c.beginPath(); c.moveTo(ax, wy); c.lineTo(x - 6 * s, wy); c.lineTo(x + 20 * s, wy - 40 * s); c.lineTo(x - 18 * s, wy - 40 * s); c.lineTo(ax, wy); c.moveTo(x - 6 * s, wy); c.lineTo(x - 18 * s, wy - 40 * s); c.moveTo(x + 20 * s, wy - 40 * s); c.lineTo(bx, wy); c.stroke();
      fillRR(c, x - 30 * s, wy - 50 * s, 24 * s, 7 * s, 3, '#2d3340');
      line(c, x + 20 * s, wy - 40 * s, x + 24 * s, wy - 58 * s, '#2d3340', 4 * s); line(c, x + 14 * s, wy - 60 * s, x + 36 * s, wy - 58 * s, '#2d3340', 4 * s);
      circ(c, x + 34 * s, wy - 64 * s, 6 * s, '#ffd166');
      const tw = 0.5 + 0.5 * Math.sin(t * 4); c.globalAlpha = tw; poly(c, [[x + 44 * s, wy - 76 * s], [x + 46 * s, wy - 70 * s], [x + 52 * s, wy - 68 * s], [x + 46 * s, wy - 66 * s], [x + 44 * s, wy - 60 * s], [x + 42 * s, wy - 66 * s], [x + 36 * s, wy - 68 * s], [x + 42 * s, wy - 70 * s]], '#fff8c2'); c.globalAlpha = 1;
    },
    picnic(c, x, g, H) {
      const s = H / 300;
      poly(c, [[x - 110 * s, g - 2], [x + 110 * s, g - 2], [x + 80 * s, g - 40 * s], [x - 80 * s, g - 40 * s]], '#ffffff');
      c.fillStyle = 'rgba(230,57,70,0.8)'; for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0) { const u0 = i / 6, u1 = (i + 1) / 6, v0 = j / 2, v1 = (j + 1) / 2; const P = (u, v) => [x + (-110 + 220 * u) * s * (1 - v * 0.27), g - 2 - 38 * s * v]; poly(c, [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], 'rgba(230,57,70,0.8)'); }
      fillRR(c, x - 34 * s, g - 64 * s, 68 * s, 40 * s, 6 * s, '#b5773d'); c.strokeStyle = '#8a5428'; c.lineWidth = 4 * s; c.beginPath(); c.arc(x, g - 64 * s, 24 * s, Math.PI, 0); c.stroke();
      poly(c, [[x + 46 * s, g - 20 * s], [x + 70 * s, g - 20 * s], [x + 58 * s, g - 36 * s]], '#ffe8b0');
    },
    cookies(c, x, g, H) {
      const top = H * 0.645, s = H / 300;
      c.save(); c.translate(x, top);
      fillRR(c, -30 * s, -70 * s, 60 * s, 70 * s, 12 * s, 'rgba(200,235,255,0.55)'); c.strokeStyle = '#eaf7ff'; c.lineWidth = 2; rr(c, -30 * s, -70 * s, 60 * s, 70 * s, 12 * s); c.stroke();
      fillRR(c, -26 * s, -82 * s, 52 * s, 14 * s, 5 * s, '#ff8fab'); circ(c, 0, -86 * s, 6 * s, '#ff6f91');
      [[-12, -14], [10, -18], [-4, -34], [12, -40], [-14, -46]].forEach(([dx, dy]) => { circ(c, dx * s, dy * s, 10 * s, '#d9a066'); circ(c, dx * s - 3 * s, dy * s - 2 * s, 1.8 * s, '#5a3a20'); circ(c, dx * s + 3 * s, dy * s + 2 * s, 1.8 * s, '#5a3a20'); });
      c.restore();
    },
    bear(c, x, g, H, t, how, W, place) {
      const bed = place && place.bed;
      drawBear(c, bed ? bed.x + bed.w * 0.42 : x, bed ? bed.y + 6 : g, H * 0.3, t);
    },
    sum(c, x, g, H, t, how, W, place) {
      const b = place && place.board; if (!b) return;
      c.fillStyle = 'rgba(255,255,255,0.92)'; c.font = `bold ${Math.round(b.h * 0.3)}px "Comic Sans MS", "Chalkboard SE", system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('2 + 2 = ?', b.x + b.w / 2, b.y + b.h * 0.48);
    },
    rocket(c, x, g, H) {
      const s = H / 300;
      c.save(); c.translate(x - 30 * s, g - 14 * s); c.rotate(-0.5);
      fillRR(c, -40 * s, -12 * s, 70 * s, 24 * s, 10 * s, '#e9eef3'); poly(c, [[-40 * s, -12 * s], [-58 * s, -24 * s], [-50 * s, 0]], '#ff6f61'); poly(c, [[-40 * s, 12 * s], [-58 * s, 24 * s], [-50 * s, 0]], '#ff6f61');
      circ(c, 0, 0, 7 * s, '#7fd3ff'); c.restore();
      c.save(); c.translate(x + 40 * s, g - 10 * s); c.rotate(0.7); poly(c, [[-14 * s, -12 * s], [-14 * s, 12 * s], [16 * s, 0]], '#ff6f61'); c.restore();
      [[10, -4, '#e9eef3'], [24, 0, '#ffd166'], [-4, 2, '#7fd3ff']].forEach(([dx, dy, col]) => fillRR(c, x + dx * s, g + dy * s - 6 * s, 7 * s, 5 * s, 1.5, col));
    },
    snack(c, x, g, H) {
      const s = H / 300;
      fillRR(c, x - 70 * s, g - 46 * s, 140 * s, 12 * s, 4, '#a8743f'); line(c, x - 60 * s, g - 36 * s, x - 60 * s, g, '#8a5428', 6 * s); line(c, x + 60 * s, g - 36 * s, x + 60 * s, g, '#8a5428', 6 * s);
      fillRR(c, x - 34 * s, g - 70 * s, 54 * s, 24 * s, 5 * s, '#4fb6e8'); poly(c, [[x - 34 * s, g - 70 * s], [x + 20 * s, g - 70 * s], [x + 12 * s, g - 92 * s], [x - 42 * s, g - 92 * s]], '#7fd3ff');
      for (let i = 0; i < 5; i++) circ(c, x + (30 + rnd(i) * 30) * s, g - 50 * s + rnd(i + 9) * 4 * s, 1.6 * s, '#c48f53');
    },
    tent(c, x, g, H) {
      const s = H / 300;
      poly(c, [[x - 80 * s, g - 4], [x + 80 * s, g - 4], [x, g - 120 * s]], '#ff9f43'); poly(c, [[x - 24 * s, g - 4], [x + 24 * s, g - 4], [x, g - 70 * s]], '#c96b16');
      line(c, x, g - 120 * s, x, g - 142 * s, '#7d6a58', 2); poly(c, [[x, g - 142 * s], [x + 20 * s, g - 136 * s], [x, g - 130 * s]], '#7fd6c2');
      line(c, x - 80 * s, g - 4, x - 104 * s, g + 2, '#e9e2d0', 1.5); line(c, x + 80 * s, g - 4, x + 104 * s, g + 2, '#e9e2d0', 1.5);
    },
  };

  /** One of the friends (or the raccoon, or RoboDad), standing with their feet at (x, feet). */
  function drawWho(c, id, x, feet, h, t) {
    ell(c, x, feet + 2, h * 0.24, h * 0.035, 'rgba(0,0,0,0.16)');
    try {
      if (id === 'robodad' && window.Whodunit && Whodunit.drawRobo) return Whodunit.drawRobo(c, x, feet, h, t);
      if (id === 'raccoon' && window.Whodunit && Whodunit.drawRaccoon) return Whodunit.drawRaccoon(c, x, feet, h, t);
      if (window.CryptidFriends && CryptidFriends.draw) { c.save(); const r = CryptidFriends.draw(c, id, x, feet, h, t, 'portrait'); c.restore(); return r; }
    } catch (e) { /* the scene without them */ }
    return null;
  }
  /** A story's scene at time t: its place, the things in it and who is there. */
  function drawScene(c, W, H, scene, t) {
    c.clearRect(0, 0, W, H);
    const place = (PLACES[scene.place] || PLACES.meadow)(c, W, H, t) || {};
    const feet = place.feet || H * 0.92;
    const onTable = { cups: 1, board: 1, cookies: 1 };
    (scene.props || []).forEach(([kind, x, how]) => { if (!onTable[kind] && PROPS[kind]) PROPS[kind](c, x * W, feet, H, t, how, W, place); });
    (scene.cast || []).forEach(([id, x, h], i) => drawWho(c, id, x * W, feet, h * H, t + i * 1.7));
    if (place.after) place.after(c);
    (scene.props || []).forEach(([kind, x, how]) => { if (onTable[kind] && PROPS[kind]) PROPS[kind](c, x * W, feet, H, t, how, W, place); });
  }

  /** A canvas that keeps itself drawn: sized to its box (sharp on the tablet), redrawn about 24 times a second while `alive()`. */
  function painter(canvas, draw, scope) {
    let W = 0, H = 0, c = null, last = -1;
    const size = () => {
      const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!r.width || !r.height) return false;
      if (Math.round(r.width) !== W || Math.round(r.height) !== H) {
        W = Math.round(r.width); H = Math.round(r.height);
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        c = canvas.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      return true;
    };
    const began = performance.now();
    scope.loop(now => {
      if (!canvas.isConnected) return false;
      if (now - last < 1 / 24 && last >= 0) return true;
      last = now;
      if (!size()) return true;
      draw(c, W, H, (performance.now() - began) / 1000);
      return true;
    });
  }

  // ===========================================================================================
  // A page's own timers and frames: all stopped together when the page goes
  // ===========================================================================================
  function scopeOf() {
    const s = { dead: false, timers: new Set(), frames: new Set(), kids: [], offs: [] };
    s.later = (fn, ms) => { if (s.dead) return 0; const id = setTimeout(() => { s.timers.delete(id); if (!s.dead) fn(); }, Math.max(0, ms)); s.timers.add(id); return id; };
    s.sleep = ms => (s.dead ? never : new Promise(res => s.later(() => res(true), ms)));
    /** fn(seconds, dt) every frame until it returns false. */
    s.loop = fn => {
      let prev = null;
      const step = now => {
        s.frames.delete(id);
        if (s.dead) return;
        const sec = now / 1000, dt = prev == null ? 0 : Math.min(0.1, sec - prev); prev = sec;
        if (fn(sec, dt) === false) return;
        id = requestAnimationFrame(step); s.frames.add(id);
      };
      let id = requestAnimationFrame(step); s.frames.add(id);
    };
    s.on = (el, type, fn, opts) => { el.addEventListener(type, fn, opts); s.offs.push(() => el.removeEventListener(type, fn, opts)); };
    s.child = () => { const k = scopeOf(); s.kids.push(k); return k; };
    s.kill = () => { if (s.dead) return; s.dead = true; s.timers.forEach(clearTimeout); s.timers.clear(); s.frames.forEach(cancelAnimationFrame); s.frames.clear(); s.kids.forEach(k => k.kill()); s.offs.forEach(f => { try { f(); } catch (e) { /* gone */ } }); };
    return s;
  }
  /** The first of these to be tapped (null if the page goes first). */
  function tapOne(P, els) {
    if (P.dead) return never;
    return new Promise(res => {
      let done = false;
      els.forEach(el => P.on(el, 'click', () => { if (done || el.disabled || P.dead) return; done = true; res(el); }));
    });
  }

  // ---- soft sounds: a breath's hum, a sparkle, a pop -----------------------------------------
  function tone(f0, f1, len, level, type) {
    try {
      if (typeof SkyDexAudio === 'undefined' || !SkyDexAudio.init()) return;
      const ac = SkyDexAudio.ctx, t0 = ac.currentTime, vol = typeof getVolume === 'function' ? getVolume() : 0.85;
      const o = ac.createOscillator(), gn = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.linearRampToValueAtTime(f1, t0 + len);
      gn.gain.setValueAtTime(0.0001, t0); gn.gain.linearRampToValueAtTime((level || 0.04) * vol + 0.0001, t0 + Math.min(0.6, len / 3));
      gn.gain.linearRampToValueAtTime(0.0001, t0 + len);
      o.connect(gn); gn.connect(ac.destination); o.start(t0); o.stop(t0 + len + 0.05);
    } catch (e) { /* quiet */ }
  }
  const sparkle = () => [880, 1175, 1568].forEach((f, i) => setTimeout(() => tone(f, f, 0.35, 0.03, 'triangle'), i * 90));

  // ===========================================================================================
  // The practices: each draws itself into `host` and resolves true once it is done
  // ===========================================================================================
  const dotsOf = n => Array.from({ length: n }, () => '<i></i>').join('');
  const PRACTICES = {
    /** Breathe in as the balloon grows, out as it shrinks (slower out). A finger held on it leads instead. */
    balloon(E, host, o) {
      const T = E.tool('balloon'), n = o.breaths || (E.level <= 5 ? 3 : 4);
      const k = ++uid;
      host.innerHTML = `<div class="qg-calm-p qg-calm-bal">
        <svg viewBox="0 0 300 330" class="qg-calm-balsvg" role="img" aria-label="A balloon. Hold your finger on it to breathe in, and lift it to breathe out.">
          <defs><radialGradient id="calm-bal${k}" cx="0.36" cy="0.3" r="0.75"><stop offset="0" stop-color="#ffd6e4"/><stop offset="0.55" stop-color="#ff86ab"/><stop offset="1" stop-color="#e0507c"/></radialGradient></defs>
          <path d="M150 252 C 138 276 164 292 150 328" stroke="#f3f1ff" stroke-width="2.4" fill="none"/>
          <g class="qg-calm-balloon"><ellipse cx="150" cy="148" rx="90" ry="102" fill="url(#calm-bal${k})"/><ellipse cx="116" cy="100" rx="18" ry="30" fill="rgba(255,255,255,0.45)" transform="rotate(-22 116 100)"/><path d="M141 251 L 159 251 L 150 238 Z" fill="#e0507c"/></g>
        </svg>
        <div class="qg-calm-phase" aria-live="polite"></div><div class="qg-calm-count">${dotsOf(n)}</div></div>`;
      const svg = host.querySelector('svg'), bal = host.querySelector('.qg-calm-balloon'), phase = host.querySelector('.qg-calm-phase'), marks = host.querySelectorAll('.qg-calm-count i');
      let s = 0.05, dir = 1, held = false, lastTouch = -99, peak = false, done = 0, t = 0, word = '';
      const IN = 4 * E.pace, OUT = 5 * E.pace;
      E.P.on(svg, 'pointerdown', e => { held = true; lastTouch = t; try { svg.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } });
      const up = () => { if (held) { held = false; lastTouch = t; } };
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => E.P.on(svg, ev, up));
      return new Promise(resolve => {
        E.P.loop((sec, dt) => {
          t += dt;
          const hand = held || t - lastTouch < 2.5 * E.pace;
          const want = hand ? (held ? 1 : -1) : dir;
          s = want > 0 ? Math.min(1, s + dt / IN) : Math.max(0, s - dt / OUT);
          if (!hand) { if (s >= 1 && dir > 0) dir = -1; else if (s <= 0 && dir < 0) dir = 1; }
          if (s > 0.8) peak = true;
          if (peak && s < 0.12) { peak = false; if (marks[done]) marks[done].classList.add('on'); done += 1; E.progress(done / n); if (done >= n) { phase.textContent = ''; resolve(true); return false; } }
          const w = want > 0 ? 'in' : 'out';
          if (w !== word) { word = w; phase.textContent = w === 'in' ? 'Breathe in' : 'Breathe out'; E.cue(T.steps[w]); E.hum(w === 'in'); }
          bal.setAttribute('transform', `translate(150 250) scale(${(0.42 + 0.58 * s).toFixed(3)}) translate(-150 -250)`);
          return true;
        });
      });
    },

    /** Trace the hand: up a finger is a breath in, down the other side a breath out. */
    starfish(E, host) {
      const T = E.tool('starfish');
      const P0 = [200, 306], R = 84, GAP = 12;                              // the palm, and how far outside the hand the path runs
      // each finger: where it starts on the palm (across, up, in palms), its angle, length and width
      const fingers = [[-0.8, -0.05, -60, 78, 50], [-0.46, -0.78, -16, 112, 42], [-0.1, -0.94, -2, 124, 44], [0.27, -0.86, 12, 112, 42], [0.6, -0.64, 28, 86, 38]];
      const pts = [], parts = [];
      const add = (x, y, ph) => pts.push([x, y, ph]);
      const along = (a, b, ph) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(d / 4)); for (let i = 0; i < n; i++) add(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, ph); };
      let shapes = '';
      fingers.forEach(([bx, by, deg, len, w], i) => {
        const a = deg * Math.PI / 180, dir = [Math.sin(a), -Math.cos(a)], per = [Math.cos(a), Math.sin(a)];
        const base = [P0[0] + bx * R, P0[1] + by * R], tip = [base[0] + dir[0] * len, base[1] + dir[1] * len], r = w / 2 + GAP;
        const at = (pt, x, y) => [pt[0] + per[0] * x + dir[0] * y, pt[1] + per[1] * x + dir[1] * y];
        const L0 = at(base, -r, 0), L1 = at(tip, -r, 0), R1 = at(tip, r, 0), R0 = at(base, r, 0);
        if (i) { const prev = pts[pts.length - 1]; along([prev[0], prev[1]], L0, 'out'); }
        along(L0, L1, 'in');
        const N = 14;                                                          // round the fingertip: the top of the breath in, then out
        for (let k = 0; k < N; k++) { const phi = Math.PI - k * Math.PI / N; add(...at(tip, r * Math.cos(phi), r * Math.sin(phi)), k < N / 2 ? 'in' : 'out'); }
        along(R1, R0, 'out');
        parts.push(pts.length);
        shapes += `<rect x="${(-w / 2).toFixed(1)}" y="${(-len - w / 2).toFixed(1)}" width="${w}" height="${(len + w / 2 + 40).toFixed(1)}" rx="${(w / 2).toFixed(1)}" transform="translate(${base[0].toFixed(1)} ${base[1].toFixed(1)}) rotate(${deg})"/>`;
      });
      add(pts[pts.length - 1][0], pts[pts.length - 1][1], 'out');
      shapes += `<ellipse cx="${P0[0]}" cy="${P0[1] + 8}" rx="${R + 4}" ry="${R + 2}"/>`;
      host.innerHTML = `<div class="qg-calm-p qg-calm-star">
        <svg viewBox="0 40 400 380" class="qg-calm-hand" role="img" aria-label="A hand to trace with your finger">
          <g fill="#f0b98f" stroke="#f0b98f" stroke-width="8" stroke-linejoin="round">${shapes}</g><g fill="#ffdcbf">${shapes}</g>
          <polyline class="qg-calm-path" points="${pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/>
          <polyline class="qg-calm-done" points="" fill="none" stroke="#7fe0c8" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
          <circle class="qg-calm-dot" r="15" fill="#fff6c8" stroke="#ffd166" stroke-width="4"/>
        </svg>
        <div class="qg-calm-phase" aria-live="polite"></div><div class="qg-calm-count">${dotsOf(5)}</div></div>`;
      const svg = host.querySelector('svg'), dot = host.querySelector('.qg-calm-dot'), done = host.querySelector('.qg-calm-done'), phase = host.querySelector('.qg-calm-phase'), marks = host.querySelectorAll('.qg-calm-count i');
      let k = 0, idle = 0, down = false, word = '', fingersDone = 0, glided = 0;
      const toSvg = e => { const m = svg.getScreenCTM(); if (!m) return null; const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(m.inverse()); return [q.x, q.y]; };
      const follow = e => {
        if (!down) return;
        const q = toSvg(e); if (!q) return;
        let best = -1, bestD = 46;
        for (let j = k; j < Math.min(pts.length, k + 30); j++) { const d = Math.hypot(pts[j][0] - q[0], pts[j][1] - q[1]); if (d < bestD) { bestD = d; best = j; } }
        if (best > k) { k = best; idle = 0; }
      };
      E.P.on(svg, 'pointerdown', e => { down = true; try { svg.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } follow(e); });
      E.P.on(svg, 'pointermove', follow);
      ['pointerup', 'pointercancel'].forEach(ev => E.P.on(svg, ev, () => { down = false; }));
      return new Promise(resolve => {
        E.P.loop((sec, dt) => {
          idle += dt;
          if (idle > 4 * E.pace) { const was = k; k = Math.min(pts.length - 1, k + dt * 22 / E.pace); glided += k - was; }    // a finger that has stopped: the dot carries on, slowly
          const i = Math.floor(k), p = pts[i];
          dot.setAttribute('cx', p[0].toFixed(1)); dot.setAttribute('cy', p[1].toFixed(1));
          done.setAttribute('points', pts.slice(0, i + 1).map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '));
          if (p[2] !== word) { word = p[2]; phase.textContent = word === 'in' ? 'Breathe in' : 'Breathe out'; E.cue(T.steps[word]); E.hum(word === 'in'); }
          while (fingersDone < parts.length && i >= parts[fingersDone] - 1) { if (marks[fingersDone]) marks[fingersDone].classList.add('on'); fingersDone += 1; E.progress(fingersDone / parts.length); }
          if (i >= pts.length - 1) { phase.textContent = ''; if (glided > pts.length * 0.5) E.helped(); resolve(true); return false; }
          return true;
        });
      });
    },

    /** Hold a lemon until its circle is full (squeeze), then let go and feel the hand go soft. */
    lemons(E, host) {
      const T = E.tool('lemons');
      const lemon = side => `<button type="button" class="qg-calm-lemon" data-side="${side}" aria-label="${side === 'l' ? 'The lemon in your left hand' : 'The lemon in your right hand'}">
        <svg viewBox="0 0 160 160" aria-hidden="true"><circle class="ring-bg" cx="80" cy="80" r="70" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="10"/>
          <circle class="ring" cx="80" cy="80" r="70" fill="none" stroke="#ffe066" stroke-width="10" stroke-linecap="round" stroke-dasharray="440" stroke-dashoffset="440" transform="rotate(-90 80 80)"/>
          <g class="fruit"><ellipse cx="80" cy="82" rx="46" ry="36" fill="#ffe066" stroke="#e8c12f" stroke-width="3"/><path d="M34 82 q -8 0 -10 -4 M126 82 q 8 0 10 -4" stroke="#e8c12f" stroke-width="5" stroke-linecap="round"/>
          <ellipse cx="66" cy="70" rx="12" ry="7" fill="rgba(255,255,255,0.55)"/><path d="M84 46 q 10 -12 22 -8 q -6 10 -22 8 Z" fill="#7cc46c"/></g></svg>
        <span>${side === 'l' ? 'Left hand' : 'Right hand'}</span></button>`;
      host.innerHTML = `<div class="qg-calm-p qg-calm-lemons"><div class="qg-calm-lemonrow">${lemon('l')}${lemon('r')}</div><div class="qg-calm-phase" aria-live="polite"></div></div>`;
      const phase = host.querySelector('.qg-calm-phase'), btns = [...host.querySelectorAll('.qg-calm-lemon')];
      return (async () => {
        for (let i = 0; i < btns.length; i++) {
          const b = btns[i], ring = b.querySelector('.ring'), fruit = b.querySelector('.fruit');
          btns.forEach(x => x.classList.toggle('on', x === b));
          phase.textContent = 'Squeeze!';
          if (i) E.cue(T.steps.other); else E.cue(T.steps.squeeze);
          let p = 0, held = false, told = false, idle = 0, helping = false;
          E.P.on(b, 'pointerdown', e => { held = true; try { b.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } });
          ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => E.P.on(b, ev, () => {
            if (held && p > 0.08 && p < 1 && !told) { told = true; E.cue(T.steps.keep); }
            held = false;
          }));
          await new Promise(res => E.P.loop((sec, dt) => {
            idle = held ? 0 : idle + dt;
            if (E.quest && !helping && idle > 9 * E.pace) { helping = true; E.helped(); E.cue(T.steps.help); }
            p = held || helping ? Math.min(1, p + dt / (5 * E.pace)) : Math.max(0, p - dt / (3 * E.pace));
            ring.setAttribute('stroke-dashoffset', (440 * (1 - p)).toFixed(1));
            fruit.setAttribute('transform', `translate(80 82) scale(${(1 - 0.16 * (held ? p : 0)).toFixed(3)} ${(1 - 0.08 * (held ? p : 0)).toFixed(3)}) translate(-80 -82)`);
            if (p >= 1) { res(true); return false; }
            return true;
          }));
          b.classList.add('done'); b.classList.remove('on'); fruit.removeAttribute('transform');
          E.progress((i + 1) / btns.length);
          phase.textContent = 'Let go...';
          sparkle();
          await E.say(T.steps.go);
          await E.P.sleep(1800 * E.pace);
        }
        phase.textContent = '';
        return true;
      })();
    },

    /** Shake the calm jar, and watch the sparkles settle. */
    jar(E, host) {
      const T = E.tool('jar');
      host.innerHTML = `<div class="qg-calm-p qg-calm-jarp"><canvas class="qg-calm-jar" role="img" aria-label="A calm jar full of sparkles. Tap it to shake it."></canvas><div class="qg-calm-phase" aria-live="polite"></div></div>`;
      const cv = host.querySelector('canvas'), phase = host.querySelector('.qg-calm-phase');
      const N = 160, cols = ['#ffd166', '#ff8fab', '#9be7d4', '#ffffff', '#c3b1ff'];
      const parts = Array.from({ length: N }, (_, i) => ({ u: rnd(i), v: 0.6 + rnd(i + 400) * 0.4, vx: 0, vy: 0, r: 1.6 + rnd(i + 90) * 2.4, col: cols[i % cols.length], tw: rnd(i + 7) * TAU }));
      let shaken = false, since = 0, quiet = 0, box = null;
      const shake = () => { parts.forEach((q, i) => { q.vx += (rnd(i + since * 13) - 0.5) * 2.6; q.vy -= 0.6 + rnd(i * 3 + since) * 1.6; }); shaken = true; since = 0; quiet = 0; sparkle(); phase.textContent = 'Breathe slowly...'; E.cue(T.steps.watch); };
      E.P.on(cv, 'pointerdown', shake);
      E.cue(T.steps.shake); phase.textContent = 'Tap the jar';
      E.P.later(() => { if (!shaken) shake(); }, 5000 * E.pace);
      return new Promise(resolve => {
        painter(cv, (c, W, H, t) => {
          const jw = Math.min(W * 0.62, 300), jh = H * 0.78, jx = (W - jw) / 2, jy = H * 0.16; box = { jx, jy, jw, jh };
          c.clearRect(0, 0, W, H);
          const glow = c.createRadialGradient(W / 2, H * 0.55, 10, W / 2, H * 0.55, W * 0.6); glow.addColorStop(0, 'rgba(155,231,212,0.18)'); glow.addColorStop(1, 'rgba(155,231,212,0)'); c.fillStyle = glow; c.fillRect(0, 0, W, H);
          fillRR(c, jx + jw * 0.16, jy - H * 0.1, jw * 0.68, H * 0.08, 8, '#e9c46a'); fillRR(c, jx + jw * 0.12, jy - H * 0.03, jw * 0.76, H * 0.04, 6, '#d4a73c');
          c.fillStyle = 'rgba(160,215,255,0.16)'; rr(c, jx, jy, jw, jh, 34); c.fill(); c.strokeStyle = 'rgba(225,245,255,0.75)'; c.lineWidth = 4; rr(c, jx, jy, jw, jh, 34); c.stroke();
          parts.forEach(q => { const x = jx + 14 + q.u * (jw - 28), y = jy + 14 + q.v * (jh - 28), a = 0.55 + 0.45 * Math.abs(Math.sin(t * 2 + q.tw)); c.globalAlpha = a; circ(c, x, y, q.r, q.col); });
          c.globalAlpha = 1;
          c.fillStyle = 'rgba(255,255,255,0.18)'; rr(c, jx + jw * 0.1, jy + jh * 0.08, jw * 0.08, jh * 0.6, 8); c.fill();
        }, E.P);
        E.P.loop((sec, dt) => {
          const k = dt / E.pace;
          since += k;
          let still = 0;
          parts.forEach((q, i) => {
            q.vy += 0.16 * k; q.vx += Math.sin(since * 1.3 + i) * 0.02 * k;
            const drag = Math.max(0, 1 - 1.4 * k); q.vx *= drag; q.vy *= drag;
            q.u += q.vx * k * 0.25; q.v += q.vy * k * 0.25;
            if (q.u < 0) { q.u = 0; q.vx = Math.abs(q.vx) * 0.3; } if (q.u > 1) { q.u = 1; q.vx = -Math.abs(q.vx) * 0.3; }
            if (q.v < 0) { q.v = 0; q.vy = Math.abs(q.vy) * 0.3; }
            const floor = 1 - 0.002 * (i % 40);
            if (q.v >= floor) { q.v = floor; q.vy = 0; q.vx *= 0.8; }
            if (q.v > 0.82 && Math.abs(q.vy) < 0.05) still += 1;
          });
          quiet = still >= N * 0.9 ? quiet + k : 0;
          if (shaken && since > 1) E.progress(Math.min(1, 0.2 + 0.8 * still / N));
          if (shaken && since > 6 && quiet > 1.2) { phase.textContent = ''; resolve(true); return false; }
          return true;
        });
      });
    },

    /** Count to ten as each number lights, then blow out the candle. */
    count(E, host) {
      const T = E.tool('count');
      host.innerHTML = `<div class="qg-calm-p qg-calm-countp"><div class="qg-calm-nums">${CalmBook.NUMBERS.map((w, i) => `<button type="button" class="qg-calm-num" aria-label="${w}">${i + 1}</button>`).join('')}</div>
        <button type="button" class="qg-calm-candle" aria-label="The candle: tap the flame to blow it out"><svg viewBox="0 0 120 170" aria-hidden="true"><ellipse cx="60" cy="160" rx="44" ry="8" fill="rgba(0,0,0,0.2)"/><rect x="40" y="70" width="40" height="88" rx="8" fill="#ffb4c8"/><path d="M46 84 h28 M46 100 h28" stroke="rgba(255,255,255,0.5)" stroke-width="4"/><path d="M60 70 v-10" stroke="#3a2c3c" stroke-width="3"/>
          <g class="flame"><path d="M60 16 C 74 34 76 50 60 60 C 44 50 46 34 60 16 Z" fill="#ffb347"/><path d="M60 32 C 67 42 67 52 60 57 C 53 52 53 42 60 32 Z" fill="#fff1a8"/></g>
          <g class="smoke"><path d="M60 56 C 52 46 68 38 60 28 C 54 20 64 12 58 4" stroke="rgba(230,230,240,0.8)" stroke-width="4" fill="none" stroke-linecap="round"/></g></svg></button>
        <div class="qg-calm-phase" aria-live="polite"></div></div>`;
      const nums = [...host.querySelectorAll('.qg-calm-num')], candle = host.querySelector('.qg-calm-candle'), phase = host.querySelector('.qg-calm-phase');
      return (async () => {
        phase.textContent = 'Tap each number as it lights up';
        for (let i = 0; i < 10; i++) {
          const b = nums[i];
          b.classList.add('on');
          E.cue(CalmBook.NUMBERS[i], true);
          const began = Date.now();
          await Promise.race([tapOne(E.P, [b]), E.P.sleep(2600 * E.pace)]);
          b.classList.remove('on'); b.classList.add('done'); E.pop(); E.progress((i + 1) / 11);
          const left = 1100 * E.pace - (Date.now() - began);
          if (left > 0) await E.P.sleep(left);
        }
        candle.classList.add('lit');
        phase.textContent = 'Blow out the candle!';
        E.cue(T.steps.candle);
        await Promise.race([tapOne(E.P, [candle]), E.P.sleep(7000 * E.pace)]);
        candle.classList.remove('lit'); candle.classList.add('out'); tone(520, 300, 0.6, 0.035); E.progress(1);
        phase.textContent = '';
        await E.P.sleep(900 * E.pace);
        return true;
      })();
    },

    /** Name the feeling, then say how big it is. */
    name(E, host) {
      const T = E.tool('name'), little = E.level <= 5;
      const ids = little ? ['happy', 'sad', 'angry', 'worried', 'scared', 'calm'] : (E.level <= 8 ? ['happy', 'sad', 'angry', 'worried', 'scared', 'frustrated', 'jealous', 'leftout', 'calm']
        : ['happy', 'sad', 'angry', 'worried', 'scared', 'frustrated', 'jealous', 'leftout', 'disappointed', 'embarrassed', 'tired', 'calm']);
      host.innerHTML = `<div class="qg-calm-p qg-calm-namep"><div class="qg-calm-faces n${ids.length}">${ids.map(id => `<button type="button" class="qg-calm-face" data-feel="${id}">${face(id)}<b>${esc(CalmBook.feelingOf(id).word)}</b></button>`).join('')}</div>
        <div class="qg-calm-sizes" hidden></div></div>`;
      const sizesEl = host.querySelector('.qg-calm-sizes');
      return (async () => {
        const btns = [...host.querySelectorAll('.qg-calm-face')];
        const b = await tapOne(E.P, btns);
        const id = b.dataset.feel, f = CalmBook.feelingOf(id);
        btns.forEach(x => x.classList.toggle('picked', x === b)); btns.forEach(x => { if (x !== b) x.classList.add('dim'); });
        E.cue(f.says, true);
        await E.P.sleep(700 * E.pace);
        const words = little ? CalmBook.SIZES.little : CalmBook.SIZES.more;
        sizesEl.hidden = false;
        host.querySelector('.qg-calm-faces').classList.add('small');
        sizesEl.innerHTML = `<div class="qg-calm-sizeask">${esc(T.steps.size)}</div><div class="qg-calm-therm n${words.length}">${words.map((w, i) => `<button type="button" class="qg-calm-size" data-i="${i}" aria-label="${esc(w)}"><i style="--k:${((i + 1) / words.length).toFixed(2)}"></i><span>${esc(w.replace(/^A /, ''))}</span></button>`).join('')}</div>`;
        await E.say(T.steps.size);
        const s = await tapOne(E.P, [...sizesEl.querySelectorAll('.qg-calm-size')]);
        sizesEl.querySelectorAll('.qg-calm-size').forEach(x => x.classList.toggle('on', Number(x.dataset.i) <= Number(s.dataset.i)));
        await E.say(CalmBook.fill(CalmBook.SAYS.named, { feeling: f.word, size: words[Number(s.dataset.i)] }));
        return true;
      })();
    },

    /** Calm words: the smallest players hear them and say them; readers build their "I feel" sentence first. */
    words(E, host, o) {
      const T = E.tool('words'), P = CalmBook.PRACTICE;
      const said = (o.choice && o.choice.words) || P.words;
      const calmFace = ['happy', 'calm', 'excited', 'proud'].includes(o.feeling);
      const feel = o.story && (calmFace || !o.feeling) ? o.story.likely[0] : (o.feeling || P.feeling);
      const parts = E.level >= 6 ? CalmBook.feelWords(feel, (o.story && o.story.when) || P.when, (o.choice && o.choice.want) || P.want) : null;
      host.innerHTML = `<div class="qg-calm-p qg-calm-wordsp">
        ${parts ? `<div class="qg-calm-build"><div class="qg-calm-built" aria-live="polite"></div><div class="qg-calm-tiles"></div></div>` : ''}
        <div class="qg-calm-say" ${parts ? 'hidden' : ''}><div class="qg-calm-saybub">${parts ? '' : `"${esc(said)}"`}</div></div>
        <button type="button" class="quiz-big qg-calm-said" hidden>I said it! ✓</button></div>`;
      const sayEl = host.querySelector('.qg-calm-say'), bub = host.querySelector('.qg-calm-saybub'), btn = host.querySelector('.qg-calm-said');
      return (async () => {
        if (parts) {
          const built = host.querySelector('.qg-calm-built'), tilesEl = host.querySelector('.qg-calm-tiles');
          const order = CalmBook.shuffled(parts.map((p, i) => i));
          if (order.every((v, i) => v === i)) order.reverse();
          tilesEl.innerHTML = order.map(i => `<button type="button" class="qg-calm-tile" data-i="${i}">${esc(parts[i])}</button>`).join('');
          E.cue(T.steps.build);
          let next = 0;
          while (next < parts.length) {
            const left = [...tilesEl.querySelectorAll('.qg-calm-tile:not(.used)')];
            const b = await tapOne(E.P, left);
            if (Number(b.dataset.i) === next) { b.classList.add('used'); b.disabled = true; built.innerHTML += `<span>${esc(parts[next])}</span> `; next += 1; E.pop(); }
            else { b.classList.add('nudge'); E.P.later(() => b.classList.remove('nudge'), 500); E.cue(next === 0 ? `Which part starts with "I feel"?` : (next === 1 ? `Which part starts with "when"?` : `Which part starts with "I want"?`), true); }
          }
          await E.say(parts.join(' '));
          sayEl.hidden = false;
          const also = /^I feel/.test(said) ? '' : said;
          bub.textContent = `"${parts.join(' ')}${also ? ' ' + also : ''}"`;
          if (also) await E.say(also);
        } else {
          await E.say(said);
        }
        btn.hidden = false;
        await E.say(T.steps.say);
        await tapOne(E.P, [btn]);
        btn.disabled = true; sparkle();
        await E.say(CalmBook.SAYS.saidIt);
        return true;
      })();
    },

    /** A break in the calm corner until the sand runs out; then back, when ready. */
    break(E, host) {
      const T = E.tool('break'), secs = 15;
      host.innerHTML = `<div class="qg-calm-p qg-calm-breakp">
        <svg viewBox="0 0 400 260" class="qg-calm-corner" aria-hidden="true">
          <rect x="0" y="0" width="400" height="190" fill="#2e3566"/><rect x="0" y="190" width="400" height="70" fill="#3a3270"/>
          <rect x="250" y="30" width="110" height="90" rx="10" fill="#1b2150" stroke="#575fa0" stroke-width="5"/><circle cx="320" cy="62" r="13" fill="#fff3c4"/><circle cx="327" cy="57" r="12" fill="#1b2150"/>
          <circle cx="270" cy="50" r="1.8" fill="#fff"/><circle cx="290" cy="90" r="1.5" fill="#fff"/><circle cx="345" cy="98" r="1.8" fill="#fff"/>
          <ellipse cx="150" cy="212" rx="96" ry="40" fill="#7fd6c2"/><ellipse cx="150" cy="196" rx="70" ry="30" fill="#9be7d4"/>
          <ellipse cx="80" cy="200" rx="30" ry="18" fill="#ff8fab"/><ellipse cx="225" cy="206" rx="28" ry="16" fill="#ffd166"/>
          <path d="M40 190 L 40 70 M 22 70 L 58 70 L 50 40 L 30 40 Z" stroke="#c9b28a" stroke-width="4" fill="#ffe3a3"/>
          <circle class="qg-calm-lamp" cx="40" cy="58" r="40" fill="rgba(255,227,163,0.18)"/>
          <path d="M340 190 q -6 -40 10 -60 q 4 30 -4 60 Z M352 190 q 10 -34 30 -40 q -10 28 -24 40 Z" fill="#6cbf5f"/><rect x="332" y="186" width="36" height="22" rx="5" fill="#c98a4b"/>
        </svg>
        <div class="qg-calm-sand"><svg viewBox="0 0 60 100" aria-hidden="true"><path d="M8 4 h44 M8 96 h44" stroke="#c9a87c" stroke-width="6" stroke-linecap="round"/><path d="M12 8 C 12 38 28 42 30 50 C 32 58 48 62 48 92 L 12 92 C 12 62 28 58 30 50 C 32 42 48 38 48 8 Z" fill="rgba(220,240,255,0.25)" stroke="#dff4ff" stroke-width="2"/>
          <clipPath id="calm-sandtop${++uid}"><rect class="top" x="0" y="8" width="60" height="42"/></clipPath><path clip-path="url(#calm-sandtop${uid})" d="M14 10 C 14 36 28 42 30 49 C 32 42 46 36 46 10 Z" fill="#ffd166"/>
          <rect class="bottom" x="12" y="92" width="36" height="0" fill="#ffd166"/></svg></div>
        <div class="qg-calm-phase" aria-live="polite"></div>
        <button type="button" class="quiz-big qg-calm-ready" hidden>I'm ready ✓</button></div>`;
      const top = host.querySelector('.qg-calm-sand .top'), bottom = host.querySelector('.qg-calm-sand .bottom'), phase = host.querySelector('.qg-calm-phase'), ready = host.querySelector('.qg-calm-ready');
      return (async () => {
        phase.textContent = 'Rest, and breathe slowly';
        E.cue(T.steps.rest);
        let t = 0;
        await new Promise(res => E.P.loop((sec, dt) => {
          t += dt / E.pace;
          const p = Math.min(1, t / secs);
          top.setAttribute('y', (8 + 42 * p).toFixed(1)); top.setAttribute('height', (42 * (1 - p)).toFixed(1));
          bottom.setAttribute('y', (92 - 30 * p).toFixed(1)); bottom.setAttribute('height', (30 * p).toFixed(1));
          if (p >= 1) { res(true); return false; }
          return true;
        }));
        phase.textContent = '';
        ready.hidden = false;
        await E.say(T.steps.ready);
        await tapOne(E.P, [ready]);
        return true;
      })();
    },

    /** Who would you ask? Then the words to ask with, said out loud. */
    help(E, host, o) {
      const T = E.tool('help');
      const feel = CalmBook.feelingOf(o.feeling || '') ;
      const words = CalmBook.fill(CalmBook.SAYS.helpWords, { feeling: feel && !['happy', 'calm', 'excited', 'proud'].includes(feel.id) ? feel.word : 'upset' });
      host.innerHTML = `<div class="qg-calm-p qg-calm-helpp"><div class="qg-calm-helpers">${CalmBook.HELPERS.map(h => `<button type="button" class="qg-calm-helper" data-who="${h.id}"><span class="qg-calm-emo">${h.icon}</span><b>${esc(h.word)}</b></button>`).join('')}</div>
        <div class="qg-calm-say" hidden><div class="qg-calm-saybub">"${esc(words)}"</div></div><button type="button" class="quiz-big qg-calm-said" hidden>I said it! ✓</button></div>`;
      return (async () => {
        const btns = [...host.querySelectorAll('.qg-calm-helper')];
        E.cue(T.steps.who);
        const b = await tapOne(E.P, btns);
        btns.forEach(x => x.classList.toggle('picked', x === b)); btns.forEach(x => { if (x !== b) x.classList.add('dim'); });
        E.cue(b.querySelector('b').textContent, true);
        await E.P.sleep(800 * E.pace);
        host.querySelector('.qg-calm-helpers').classList.add('small');
        host.querySelector('.qg-calm-say').hidden = false;
        await E.say(words);
        const btn = host.querySelector('.qg-calm-said'); btn.hidden = false;
        await E.say(T.steps.say);
        await tapOne(E.P, [btn]);
        sparkle();
        return true;
      })();
    },

    /** A long hug for the cuddly bear: a finger held on it, five seconds in all. */
    hug(E, host) {
      const T = E.tool('hug');
      host.innerHTML = `<div class="qg-calm-p qg-calm-hugp"><canvas class="qg-calm-bear" role="img" aria-label="A cuddly bear. Hold your finger on it to hug it."></canvas><div class="qg-calm-meter"><i></i></div><div class="qg-calm-phase" aria-live="polite"></div></div>`;
      const cv = host.querySelector('canvas'), bar = host.querySelector('.qg-calm-meter i'), phase = host.querySelector('.qg-calm-phase');
      let held = false, p = 0, said = false;
      const hearts = [];
      E.P.on(cv, 'pointerdown', e => { held = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => E.P.on(cv, ev, () => { held = false; }));
      phase.textContent = 'Hold your finger on the bear';
      E.cue(T.steps.hold);
      return new Promise(resolve => {
        painter(cv, (c, W, H, t) => {
          c.clearRect(0, 0, W, H);
          const g = c.createRadialGradient(W / 2, H * 0.6, 10, W / 2, H * 0.6, H * 0.55); g.addColorStop(0, held ? 'rgba(255,170,200,0.45)' : 'rgba(255,214,140,0.2)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          c.fillStyle = g; c.fillRect(0, 0, W, H);
          drawBear(c, W / 2, H * 0.94, H * 0.82, t, held);
          hearts.forEach(h => { c.globalAlpha = Math.max(0, 1 - h.age / 2); c.font = `${Math.round(18 + h.s * 14)}px system-ui`; c.textAlign = 'center'; c.fillText('💗', W / 2 + h.x * W * 0.3, H * 0.5 - h.age * H * 0.22); });
          c.globalAlpha = 1;
        }, E.P);
        E.P.loop((sec, dt) => {
          if (held) { p = Math.min(1, p + dt / (5 * E.pace)); if (Math.random() < dt * 4) hearts.push({ x: Math.random() * 2 - 1, s: Math.random(), age: 0 }); if (!said && p > 0.3) { said = true; phase.textContent = 'Keep hugging...'; E.cue(T.steps.more); } }
          hearts.forEach(h => { h.age += dt; }); while (hearts.length && hearts[0].age > 2) hearts.shift();
          bar.style.width = (p * 100).toFixed(1) + '%';
          if (p >= 1) { phase.textContent = ''; sparkle(); resolve(true); return false; }
          return true;
        });
      });
    },

    /** Pick a happy place, then stay there a while: what there is to see, hear and feel. */
    place(E, host) {
      const T = E.tool('place');
      host.innerHTML = `<div class="qg-calm-p qg-calm-placep"><div class="qg-calm-places">${CalmBook.PLACES.map(p => `<button type="button" class="qg-calm-place" data-place="${p.id}"><canvas aria-hidden="true"></canvas><b>${esc(p.word)}</b></button>`).join('')}</div>
        <canvas class="qg-calm-there" hidden role="img" aria-label="Your happy place"></canvas><div class="qg-calm-phase" aria-live="polite"></div></div>`;
      const btns = [...host.querySelectorAll('.qg-calm-place')], big = host.querySelector('.qg-calm-there'), phase = host.querySelector('.qg-calm-phase');
      btns.forEach(b => painter(b.querySelector('canvas'), (c, W, H, t) => happyPlace(c, W, H, t, b.dataset.place), E.P));
      return (async () => {
        E.cue(T.steps.pick);
        const b = await tapOne(E.P, btns);
        const pl = CalmBook.PLACES.find(p => p.id === b.dataset.place);
        host.querySelector('.qg-calm-places').hidden = true;
        big.hidden = false;
        painter(big, (c, W, H, t) => happyPlace(c, W, H, t, pl.id), E.P);
        phase.textContent = pl.word;
        await E.say(CalmBook.SAYS.placeOff);
        for (const k of ['see', 'hear', 'feel']) { await E.say(pl[k]); await E.P.sleep(2600 * E.pace); }
        return true;
      })();
    },

    /** Little deal or big deal: a card at a time. */
    size(E, host, o) {
      const T = E.tool('size');
      const fit = CalmBook.DEALS.filter(d => CalmBook.fits(d, E.level));
      const own = o.story && o.story.deal ? fit.find(d => d.id === o.story.deal) : null;
      const little = CalmBook.shuffled(fit.filter(d => d.size === 'little' && d !== own)).slice(0, own ? 1 : 2);
      const big = CalmBook.shuffled(fit.filter(d => d.size === 'big')).slice(0, 2);
      const cards = (own ? [own] : []).concat(CalmBook.shuffled(little.concat(big)));
      host.innerHTML = `<div class="qg-calm-p qg-calm-sizep"><div class="qg-calm-deal" aria-live="polite"></div><div class="qg-calm-count">${dotsOf(cards.length)}</div>
        <div class="qg-calm-bins"><button type="button" class="qg-calm-bin" data-size="little"><span class="qg-calm-emo">🤏</span><b>${esc(CalmBook.SAYS.deals.little)}</b></button>
          <button type="button" class="qg-calm-bin" data-size="big"><span class="qg-calm-emo">🚨</span><b>${esc(CalmBook.SAYS.deals.big)}</b></button></div></div>`;
      const deal = host.querySelector('.qg-calm-deal'), marks = host.querySelectorAll('.qg-calm-count i'), bins = [...host.querySelectorAll('.qg-calm-bin')];
      return (async () => {
        E.cue(T.steps.sort);
        for (let i = 0; i < cards.length; i++) {
          const d = cards[i];
          deal.textContent = d.text; deal.classList.remove('in'); void deal.offsetWidth; deal.classList.add('in');
          E.cue(d.text, true);
          for (;;) {
            const b = await tapOne(E.P, bins);
            if (b.dataset.size === d.size) { E.pop(); marks[i].classList.add('on'); await E.say(CalmBook.SAYS.dealSorted); break; }
            b.classList.add('nudge'); E.P.later(() => b.classList.remove('nudge'), 500);
            await E.say(T.steps.wrong);
          }
        }
        deal.textContent = '';
        return true;
      })();
    },

    /** Box breathing: a dot round a square, four counts a side. */
    box(E, host, o) {
      const T = E.tool('box'), rounds = Math.max(1, Math.min(3, Math.round(Number(o && o.boxes) || 3))), side = 4 * E.pace;
      host.innerHTML = `<div class="qg-calm-p qg-calm-boxp"><svg viewBox="0 0 300 300" class="qg-calm-boxsvg" aria-hidden="true">
          <rect x="50" y="50" width="200" height="200" rx="14" fill="rgba(155,231,212,0.08)" stroke="rgba(255,255,255,0.35)" stroke-width="6"/>
          <text x="24" y="156" text-anchor="middle" class="lbl">in</text><text x="150" y="36" text-anchor="middle" class="lbl">hold</text><text x="278" y="156" text-anchor="middle" class="lbl">out</text><text x="150" y="284" text-anchor="middle" class="lbl">hold</text>
          <path d="M24 196 v-20 l-7 9 M24 176 l7 9 M278 116 v20 l-7 -9 M278 136 l7 -9" stroke="rgba(255,255,255,0.55)" stroke-width="3" fill="none" stroke-linecap="round"/>
          <circle class="dot" r="16" fill="#fff6c8" stroke="#ffd166" stroke-width="4" cx="50" cy="250"/></svg>
        <div class="qg-calm-phase" aria-live="polite"></div><div class="qg-calm-count">${dotsOf(rounds)}</div></div>`;
      const dot = host.querySelector('.dot'), phase = host.querySelector('.qg-calm-phase'), marks = host.querySelectorAll('.qg-calm-count i');
      const corners = [[50, 250], [50, 50], [250, 50], [250, 250], [50, 250]];      // up the left (in), across (hold), down (out), back (hold)
      const words = [['Breathe in', 'in'], ['Hold', 'hold'], ['Breathe out', 'out'], ['Hold', 'rest']];
      let t = 0, last = -1;
      return new Promise(resolve => {
        E.P.loop((sec, dt) => {
          t += dt;
          const s = Math.floor(t / side), u = (t % side) / side;
          if (s >= rounds * 4) { phase.textContent = ''; resolve(true); return false; }
          const k = s % 4, a = corners[k], b = corners[k + 1];
          dot.setAttribute('cx', (a[0] + (b[0] - a[0]) * u).toFixed(1)); dot.setAttribute('cy', (a[1] + (b[1] - a[1]) * u).toFixed(1));
          if (s !== last) { last = s; phase.textContent = words[k][0]; E.cue(T.steps[words[k][1]]); E.progress(s / (rounds * 4)); if (k === 0) E.hum(true); if (k === 2) E.hum(false); if (k === 0 && s > 0 && marks[s / 4 - 1]) marks[s / 4 - 1].classList.add('on'); }
          return true;
        });
      }).then(ok => { marks.forEach(m => m.classList.add('on')); return ok; });
    },

    /** 5-4-3-2-1: an eye for each thing seen, an ear for each thing heard ... */
    senses(E, host) {
      const T = E.tool('senses');
      host.innerHTML = `<div class="qg-calm-p qg-calm-sensesp">${CalmBook.SENSES.map(([k, icon, n]) => `<div class="qg-calm-sense" data-sense="${k}"><b>${n}</b>${Array.from({ length: n }, () => `<button type="button" class="qg-calm-senseb" disabled><span class="qg-calm-emo">${icon}</span></button>`).join('')}</div>`).join('')}
        <div class="qg-calm-phase" aria-live="polite"></div></div>`;
      const phase = host.querySelector('.qg-calm-phase');
      let taps = 0;
      return (async () => {
        for (const [k] of CalmBook.SENSES) {
          const row = host.querySelector(`[data-sense="${k}"]`), btns = [...row.querySelectorAll('button')];
          row.classList.add('on'); btns.forEach(b => { b.disabled = false; });
          const line = T.steps[k];
          phase.textContent = line;
          await E.say(line);
          for (let i = 0; i < btns.length; i++) {
            const left = btns.filter(x => !x.classList.contains('used'));
            let b = null;
            if (E.quest) {
              const glow = E.P.later(() => { left[0].classList.add('glow'); E.cue(T.steps.help); }, 8000 * E.pace);
              b = await Promise.race([tapOne(E.P, left), E.P.sleep(16000 * E.pace).then(() => null)]);
              clearTimeout(glow);
              left.forEach(x => x.classList.remove('glow'));
              if (!b) { b = left[0]; E.helped(); }
            } else b = await tapOne(E.P, left);
            b.classList.add('used'); b.disabled = true; E.pop();
            taps += 1; E.progress(taps / 15);
          }
          row.classList.remove('on'); row.classList.add('done');
        }
        phase.textContent = '';
        return true;
      })();
    },

    /** Catch the thinking trap: pick the kinder, truer thought (two traps). */
    traps(E, host, o) {
      const T = E.tool('traps');
      const first = CalmBook.trapOf((o.choice && o.choice.trap) || CalmBook.PRACTICE.trap);
      const other = CalmBook.shuffled(CalmBook.TRAPS.filter(x => x !== first))[0];
      host.innerHTML = `<div class="qg-calm-p qg-calm-trapp"><div class="qg-calm-cloud" aria-live="polite"></div><div class="qg-calm-thoughts"></div><div class="qg-calm-count">${dotsOf(2)}</div></div>`;
      const cloudEl = host.querySelector('.qg-calm-cloud'), list = host.querySelector('.qg-calm-thoughts'), marks = host.querySelectorAll('.qg-calm-count i');
      return (async () => {
        const traps = [first, other];
        for (let r = 0; r < traps.length; r++) {
          const tr = traps[r];
          cloudEl.innerHTML = `<span class="qg-calm-emo">💭</span> <q>${esc(tr.trap)}</q>`;
          const opts = CalmBook.shuffled([tr.better].concat(tr.worse));
          list.innerHTML = opts.map(x => `<button type="button" class="qg-calm-thought">${esc(x)}</button>`).join('');
          await E.say(tr.trap);
          E.cue(T.steps.pick);
          for (;;) {
            const b = await tapOne(E.P, [...list.querySelectorAll('.qg-calm-thought:not(.dim)')]);
            if (b.textContent === tr.better) { b.classList.add('picked'); E.pop(); marks[r].classList.add('on'); await E.say(tr.better); break; }
            b.classList.add('dim'); b.disabled = true;
            await E.say(T.steps.wrong);
          }
          await E.P.sleep(500 * E.pace);
        }
        return true;
      })();
    },
  };

  /** The four happy places, drawn and moving gently. */
  function happyPlace(c, W, H, t, id) {
    c.clearRect(0, 0, W, H);
    if (id === 'beach') { PLACES.beach(c, W, H, t); return; }
    if (id === 'forest') {
      c.fillStyle = lin(c, 0, 0, 0, H, [[0, '#9fd8b0'], [1, '#e9f7e4']]); c.fillRect(0, 0, W, H);
      for (let i = 0; i < 7; i++) { const x = (i + 0.4) * W / 6.5, h = H * (0.7 + 0.2 * rnd(i)); fillRR(c, x - W * 0.018, H - h * 0.55, W * 0.036, h * 0.55, 3, '#7a5536'); poly(c, [[x, H - h], [x - W * 0.09, H - h * 0.45], [x + W * 0.09, H - h * 0.45]], i % 2 ? '#3f8f54' : '#4ea463'); poly(c, [[x, H - h * 0.82], [x - W * 0.11, H - h * 0.3], [x + W * 0.11, H - h * 0.3]], i % 2 ? '#468f58' : '#57ad6a'); }
      c.fillStyle = '#6fb86a'; c.fillRect(0, H * 0.86, W, H);
      for (let i = 0; i < 6; i++) { const y = ((rnd(i) * H + t * 18 * (0.6 + rnd(i + 3))) % (H + 20)) - 10, x = rnd(i + 8) * W + Math.sin(t + i) * 12; ell(c, x, y, 5, 3, '#ffb347', t + i); }
      return;
    }
    if (id === 'stars') {
      c.fillStyle = lin(c, 0, 0, 0, H, [[0, '#0b1033'], [1, '#2a2f6a']]); c.fillRect(0, 0, W, H);
      for (let i = 0; i < 70; i++) circ(c, rnd(i) * W, rnd(i + 99) * H * 0.75, 0.8 + rnd(i + 5) * 1.6, `rgba(255,255,235,${0.35 + 0.6 * Math.abs(Math.sin(t * (0.6 + rnd(i)) + i))})`);
      hill(c, W, H * 0.84, H * 0.08, '#141a3d', 1.2);
      const bx = W * 0.5, by = H * 0.9, bw = Math.min(W * 0.44, 260), bh = H * 0.075;        // a sleeping bag on the hill, a pillow at its head
      fillRR(c, bx - bw / 2, by - bh / 2, bw, bh, bh / 2, '#7a8be0');
      fillRR(c, bx - bw / 2 + bh * 0.2, by - bh / 2 + bh * 0.15, bh * 1.1, bh * 0.7, bh * 0.3, '#eef0ff');
      line(c, bx - bw / 2 + bh * 1.6, by, bx + bw / 2 - bh * 0.4, by, 'rgba(255,255,255,0.45)', 2);
      for (let i = 0; i < 5; i++) circ(c, W * (0.18 + 0.15 * i) + Math.sin(t * 0.8 + i) * 14, H * (0.68 + 0.05 * Math.sin(t * 0.6 + i * 2)), 2.6, `rgba(255,240,140,${0.4 + 0.5 * Math.abs(Math.sin(t * 1.7 + i))})`);
      return;
    }
    c.fillStyle = lin(c, 0, 0, 0, H, [[0, '#4a3b6b'], [1, '#2f2648']]); c.fillRect(0, 0, W, H);      // a blanket fort
    poly(c, [[W * 0.04, H], [W * 0.5, H * 0.08], [W * 0.96, H]], '#ff9fb8'); poly(c, [[W * 0.18, H], [W * 0.5, H * 0.3], [W * 0.82, H]], '#ffc4d4');
    for (let i = 0; i < 14; i++) { const u = i / 13, x = W * (0.1 + 0.8 * u), y = H * (0.94 - 0.82 * (1 - Math.abs(u - 0.5) * 2)); circ(c, x, y, 4.5, `rgba(255,236,160,${0.5 + 0.5 * Math.abs(Math.sin(t * 1.4 + i))})`); }
    ell(c, W * 0.35, H * 0.9, W * 0.1, H * 0.05, '#9be7d4'); ell(c, W * 0.6, H * 0.92, W * 0.12, H * 0.05, '#ffd166');
  }

  // ===========================================================================================
  // The game
  // ===========================================================================================
  const cast = () => {
    try {
      const Q = window.Quest, list = window.Speak && Speak.screenVoices ? Speak.screenVoices() : [];
      let chosen = '';
      try { chosen = localStorage.getItem('quest_her_voice') || ''; } catch (e) { chosen = ''; }
      return Q && typeof Q.castVoices === 'function' ? Q.castVoices(list, chosen) : null;
    } catch (e) { return null; }
  };
  /** Dr. Sasquatch speaks as the professor does (the house's recorded voice, deepened; or the British one where chosen). */
  function docVoice() {
    let v = null;
    try { if (window.Cryptid && typeof Cryptid.voiceOf === 'function') v = Cryptid.voiceOf({ rate: 0.84, wait: 4, asks: 2 }); } catch (e) { v = null; }
    v = v || { lang: 'en-GB', deep: 0.84, pitch: 0.62, rate: 0.84, wait: 4, asks: 2 };
    if (v.own) { const k = cast(); if (k && k.prof) v.voiceName = k.prof; }
    return v;
  }
  /** Dewdrop speaks in a woman's voice of this screen's own, a little higher and slower, as the quest's storyteller does. */
  function fairyVoice() {
    const k = cast();
    return Object.assign({ own: true, lang: 'en-US', pitch: 1.18 + (k && !k.knownShe ? 0.08 : 0), rate: 0.86 }, k && k.she ? { voiceName: k.she } : {});
  }
  const readTime = text => 700 + String(text || '').length * 38;

  if (typeof QuizDex !== 'undefined' && QuizDex && QuizDex.register) QuizDex.register({
    id: 'calm', title: 'Wellness', icon: '🧚', subject: 'world', min: 3, max: 14, steps: [3, 6, 9],
    blurb: 'Dr. Sasquatch and the Calm Fairy: ways to calm down, and what to do when things are hard.',
    start(ctx) {
      const B = window.CalmBook;
      const L = ctx.level, little = L <= 5, who = ctx.player || 'somebody';      // whose calm kit this is, on this screen
      let gone = false, page = null;
      const kept = () => { try { const raw = JSON.parse(localStorage.getItem(KEEP) || '{}'); return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; } catch (e) { return {}; } };
      const mine = B.keptOf(kept(), who);
      const save = () => { try { const all = kept(); all[who] = mine; localStorage.setItem(KEEP, JSON.stringify(all)); } catch (e) { /* this screen only, this time */ } };
      this.stop = () => { gone = true; if (page) page.kill(); try { if (window.Speak) Speak.stop(); } catch (e) { /* quiet */ } };
      const newPage = () => { if (page) page.kill(); try { if (window.Speak) Speak.stop(); } catch (e) { /* quiet */ } page = scopeOf(); return page; };
      const stage = ctx.stage;
      const alive = P => !gone && !P.dead && ctx.alive();

      // ---- who is talking: the bubble, the mouth that moves ----
      let lastLine = null;
      function setTalking(whom) {
        stage.querySelectorAll('.qg-calm-doc').forEach(el => el.classList.toggle('talking', whom === 'doc'));
        stage.querySelectorAll('.qg-calm-fairy').forEach(el => el.classList.toggle('talking', whom === 'fairy'));
      }
      function bubble(whom, text) {
        const b = stage.querySelector('.qg-calm-bubble');
        if (!b) return;
        b.classList.toggle('doc', whom === 'doc'); b.classList.toggle('fairy', whom === 'fairy');
        b.querySelector('span').textContent = text;
        stage.querySelectorAll('.qg-calm-who').forEach(el => el.classList.toggle('on', el.dataset.who === whom));
      }
      /** One of them says it; resolves once said (or, with the voice off, once there was time to read it). */
      async function talk(P, whom, text, quiet) {
        if (!alive(P)) return never;
        if (!quiet) { lastLine = [whom, text]; bubble(whom, text); }
        setTalking(whom);
        const began = Date.now();
        try { await ctx.say(text, whom === 'doc' ? docVoice() : fairyVoice()); } catch (e) { /* said or not */ }
        if (!alive(P)) return never;
        const on = !!(window.Speak && Speak.on && Speak.on());
        if (!on) { const left = readTime(text) * pace() - (Date.now() - began); if (left > 0) await P.sleep(left); }
        setTalking(null);
        return true;
      }
      /** Dewdrop says something short while a practice goes on, without waiting for it. `word`: a single word, shown nowhere. */
      function cue(P, text, word) {
        if (!alive(P)) return;
        if (!word) bubble('fairy', text);
        setTalking('fairy');
        Promise.resolve(ctx.say(text, fairyVoice())).catch(() => false).then(() => { if (alive(P)) setTalking(null); });
      }
      const env = P => ({ P, ctx, level: L, pace: pace(), say: text => talk(P, 'fairy', text), cue: (text, word) => cue(P, text, word), hum: up => tone(up ? 196 : 262, up ? 262 : 196, (up ? 4 : 5) * pace(), 0.03), pop: () => { try { ctx.pop(); } catch (e) { /* quiet */ } },
        tool: id => B.toolOf(id), progress: () => {}, helped: () => {}, quest: false });
      /** "Again": the last line said once more. */
      function hookAgain(P) {
        const b = stage.querySelector('[data-do="again"]');
        if (b) P.on(b, 'click', () => { if (lastLine) { bubble(lastLine[0], lastLine[1]); Promise.resolve(ctx.say(lastLine[1], Object.assign(lastLine[0] === 'doc' ? docVoice() : fairyVoice(), { always: true }))).catch(() => false); } });
      }
      const talkRow = (withDoc = true) => `<div class="qg-calm-talk">${withDoc ? `<div class="qg-calm-who" data-who="doc">${doctor('small')}</div>` : ''}
        <div class="qg-calm-bubble"><span></span></div><div class="qg-calm-who" data-who="fairy">${fairy('small')}</div></div>`;

      // ---- the office: hello, or welcome back -----------------------------------------------
      function officeHTML(hidden) {
        return `<div class="qg-round qg-calm qg-calm-home">
          <div class="qg-calm-office">${officeArt()}
            <div class="qg-calm-who qg-calm-docbig" data-who="doc">${doctor('big')}</div>
            <div class="qg-calm-who qg-calm-fairybig ${hidden ? 'away' : ''}" data-who="fairy">${fairy('big')}</div></div>
          <div class="qg-calm-talk solo"><div class="qg-calm-bubble"><span></span></div></div>
          <div class="qg-calm-acts" ${hidden ? 'hidden' : ''}>
            <button type="button" class="qg-calm-act main" data-go="stories"><span class="qg-calm-emo">📖</span><b>Story time</b></button>
            <button type="button" class="qg-calm-act" data-go="calm"><span class="qg-calm-emo">🎈</span><b>Calm now</b></button>
            <button type="button" class="qg-calm-act" data-go="kit"><span class="qg-calm-emo">🧰</span><b>My calm kit</b><i>${mine.kit.length}</i></button>
          </div>
          <div class="qg-calm-foot"><button type="button" class="qg-again" data-do="again">🔊 Again</button></div>
        </div>`;
      }
      async function office() {
        const P = newPage();
        stage.innerHTML = officeHTML(!mine.met);
        hookAgain(P);
        if (!mine.met) {
          for (const l of B.SAYS.hello) await talk(P, 'doc', l);
          stage.querySelector('.qg-calm-fairybig').classList.remove('away'); sparkle();
          await P.sleep(600 * pace());
          for (const l of B.SAYS.fairyHello) await talk(P, 'fairy', l);
          const ok = await practicePage(B.toolOf('balloon'), { breaths: 3, hello: true });
          if (!ok && gone) return;
          mine.met = true; save();
          return visit(true);
        }
        P.on(stage.querySelector('[data-go="stories"]'), 'click', () => { try { ctx.pop(); } catch (e) { /* quiet */ } visit(false); });
        P.on(stage.querySelector('[data-go="calm"]'), 'click', () => { try { ctx.pop(); } catch (e) { /* quiet */ } calmNow(); });
        P.on(stage.querySelector('[data-go="kit"]'), 'click', () => { try { ctx.pop(); } catch (e) { /* quiet */ } kitPage(); });
        await talk(P, 'doc', B.SAYS.welcome);
        if (little) await talk(P, 'doc', B.SAYS.welcomeLittle);
      }

      // ---- a practice on a page of its own (the first hello, Calm now, the calm kit) -------------
      /** Resolves true once done, false when skipped. `o.free`: from the kit; `o.hello`: Dewdrop's first. */
      async function practicePage(tool, o) {
        const P = newPage();
        stage.innerHTML = `<div class="qg-round qg-calm qg-calm-practise">
          <div class="qg-calm-ptitle">${iconOf(tool)}<b>${esc(tool.name)}</b></div>
          <div class="qg-calm-host"></div>
          ${talkRow(false)}
          <div class="qg-calm-foot"><button type="button" class="qg-again" data-do="again">🔊 Again</button><button type="button" class="qg-skip" data-do="skip">${o.free ? '‹ Back' : 'Skip ›'}</button></div></div>`;
        hookAgain(P);
        return runPractice(P, tool, o, stage.querySelector('.qg-calm-host'), stage.querySelector('[data-do="skip"]'));
      }
      /** Teach (or remind), practise, and say well done; the tool goes in the calm kit. */
      async function runPractice(P, tool, o, host, skipBtn) {
        const isNew = !mine.kit.includes(tool.id);
        const lines = isNew ? tool.teach : [tool.again];
        if (!o.quick) for (const l of lines) await talk(P, 'fairy', l);
        const Q = P.child();
        const skipped = new Promise(res => P.on(skipBtn, 'click', () => res('skip')));
        const result = await Promise.race([Promise.resolve(PRACTICES[tool.id](env(Q), host, o)).catch(() => false), skipped]);
        Q.kill();
        if (!alive(P)) return never;
        if (result !== true) { if (!o.free) await talk(P, 'fairy', B.SAYS.skip); return false; }
        await talk(P, 'fairy', tool.done);
        if (isNew) {
          mine.kit.push(tool.id); save();
          const badge = document.createElement('div');
          badge.className = 'qg-calm-newtool'; badge.innerHTML = `${iconOf(tool)}<b>${esc(tool.name)}</b><small>in your calm kit</small>`;
          host.appendChild(badge); sparkle();
          await talk(P, 'fairy', B.fill(B.SAYS.newTool, { tool: tool.name }));
        }
        return true;
      }

      // ---- a visit: three or four stories, then the score --------------------------------------
      async function visit(fromHello) {
        const stories = B.pick(L, mine, Math.random);
        let stars = 0;
        for (let i = 0; i < stories.length; i++) {
          const got = await storyPage(stories[i], i, stories.length, stars, fromHello && i === 0);
          if (got == null) return;
          stars += got;
        }
        const P = newPage();
        stage.innerHTML = officeHTML(false).replace('qg-calm-acts"', 'qg-calm-acts" hidden');
        hookAgain(P);
        mine.visits += 1; save();
        await talk(P, 'doc', B.SAYS.goodbye);
        await talk(P, 'fairy', B.SAYS.fairyBye);
        if (alive(P)) ctx.finish(B.score(stars, stories.length));
      }

      /** One story: what happens, how you might feel, what could help (practised), how it ends. Resolves the stars won. */
      async function storyPage(st, round, total, starsBefore, hello) {
        const P = newPage();
        let stars = starsBefore, got = 0;
        stage.innerHTML = `<div class="qg-round qg-calm qg-calm-story">
          <div class="qg-calm-head">${ctx.head(round, total, stars)}</div>
          <div class="qg-calm-scenebox"><canvas class="qg-calm-scene" role="img" aria-label="${esc(st.title)}"></canvas><div class="qg-calm-title">${esc(st.title)}</div></div>
          <div class="qg-calm-host" hidden></div>
          ${talkRow(true)}
          <div class="qg-calm-pick"></div>
          <div class="qg-calm-foot"><button type="button" class="qg-again" data-do="again">🔊 Again</button><button type="button" class="qg-skip" data-do="skip" hidden>Skip ›</button><button type="button" class="quiz-big qg-calm-next" data-do="next" hidden></button></div></div>`;
        hookAgain(P);
        const sceneBox = stage.querySelector('.qg-calm-scenebox'), host = stage.querySelector('.qg-calm-host'), pick = stage.querySelector('.qg-calm-pick');
        const head = stage.querySelector('.qg-calm-head'), skip = stage.querySelector('[data-do="skip"]'), next = stage.querySelector('[data-do="next"]');
        painter(stage.querySelector('.qg-calm-scene'), (c, W, H, t) => drawScene(c, W, H, st.scene, t), P);
        const win = () => { stars += 1; got += 1; head.innerHTML = ctx.head(round, total, stars); };
        const offers = B.offered(st, L, Math.random);
        const faces = B.facesFor(st, L, Math.random);
        try { ctx.ahead(B.tellOf(st, L).concat(faces.map(f => B.feelLine(st, f)), offers.filter(c => c.ok).map(c => c.then), [st.end])); } catch (e) { /* the voice makes them as it goes */ }

        if (hello) await talk(P, 'doc', B.SAYS.afterHello);
        for (const l of B.tellOf(st, L)) await talk(P, 'doc', l);

        // how might you feel?
        pick.innerHTML = `<div class="qg-calm-faces n${faces.length}">${faces.map(id => `<button type="button" class="qg-calm-face" data-feel="${id}">${face(id)}<b>${esc(B.feelingOf(id).word)}</b></button>`).join('')}</div>`;
        const faceBtns = [...pick.querySelectorAll('.qg-calm-face')];
        let reading = true;
        const chosenFace = tapOne(P, faceBtns).then(b => { reading = false; return b; });
        await talk(P, 'doc', little ? B.SAYS.feelAskLittle : B.SAYS.feelAsk);
        if (little) {
          for (const b of faceBtns) {
            if (!reading || !alive(P)) break;
            b.classList.add('qg-saying');
            await Promise.race([talk(P, 'fairy', B.feelingOf(b.dataset.feel).says, true), chosenFace]);
            b.classList.remove('qg-saying');
          }
        }
        const fb = await chosenFace;
        faceBtns.forEach(x => x.classList.remove('qg-saying'));
        const feeling = fb.dataset.feel;
        faceBtns.forEach(x => { x.disabled = true; x.classList.toggle('picked', x === fb); if (x !== fb) x.classList.add('dim'); });
        try { ctx.pop(); } catch (e) { /* quiet */ }
        await talk(P, 'doc', B.feelLine(st, feeling));

        // what could help?
        pick.innerHTML = `<div class="qg-calm-ideas n${offers.length}">${offers.map((c, i) => { const tl = c.ok ? B.toolOf(c.tool) : null;
          return `<button type="button" class="qg-calm-idea" data-i="${i}">${tl ? iconOf(tl) : `<span class="qg-calm-emo">${c.icon || '💭'}</span>`}<b>${esc(c.says)}</b></button>`; }).join('')}</div>`;
        const ideaBtns = [...pick.querySelectorAll('.qg-calm-idea')];
        let tries = 0, chosen = null;
        reading = true;
        let firstTap = tapOne(P, ideaBtns).then(b => { reading = false; return b; });
        await talk(P, 'fairy', little ? B.SAYS.helpAskLittle : B.SAYS.helpAsk);
        if (little) {
          for (const b of ideaBtns) {
            if (!reading || !alive(P)) break;
            b.classList.add('qg-saying');
            await Promise.race([talk(P, 'fairy', offers[Number(b.dataset.i)].says, true), firstTap]);
            b.classList.remove('qg-saying');
          }
        }
        for (;;) {
          const b = await firstTap;
          ideaBtns.forEach(x => x.classList.remove('qg-saying'));
          const c = offers[Number(b.dataset.i)];
          if (c.ok) { chosen = c; b.classList.add('picked'); break; }
          tries += 1;
          b.classList.add('dim'); b.disabled = true;
          await talk(P, 'fairy', c.reply);
          firstTap = tapOne(P, ideaBtns.filter(x => !x.disabled));
        }
        ideaBtns.forEach(x => { x.disabled = true; if (!x.classList.contains('picked')) x.classList.add('dim'); });
        ctx.mark('calm', st.id, tries === 0);
        if (tries === 0) win();
        try { ctx.sound(true); } catch (e) { /* quiet */ }
        await talk(P, 'fairy', chosen.reply);

        // the practice, in place of the scene
        const tool = B.toolOf(chosen.tool);
        sceneBox.hidden = true; pick.hidden = true; host.hidden = false; skip.hidden = false;
        stage.querySelector('.qg-calm-story').classList.add('practising');
        host.innerHTML = '';
        const done = await runPractice(P, tool, { story: st, choice: chosen, feeling }, host, skip);
        if (done) win();
        host.hidden = true; host.innerHTML = ''; skip.hidden = true; sceneBox.hidden = false; pick.hidden = false;
        stage.querySelector('.qg-calm-story').classList.remove('practising');
        pick.innerHTML = `<div class="qg-calm-ending">${tool ? iconOf(tool) : ''}<b>${esc(chosen.says)}</b></div>`;

        // how it ends
        await talk(P, 'doc', chosen.then);
        await talk(P, 'doc', st.end);
        mine.heard[st.id] = (mine.heard[st.id] || 0) + 1; save();
        next.textContent = round < total - 1 ? 'Next story ›' : 'Finish ›';
        next.hidden = false;
        if (round < total - 1) talk(P, 'doc', B.SAYS.nextStory);
        await tapOne(P, [next]);
        return got;
      }

      // ---- Calm now: breathe, then the jar; no questions, no score -------------------------------
      async function calmNow() {
        const P = newPage();
        stage.innerHTML = `<div class="qg-round qg-calm qg-calm-practise"><div class="qg-calm-ptitle"><span class="qg-calm-emo">🎈</span><b>Calm now</b></div><div class="qg-calm-host"></div>${talkRow(false)}
          <div class="qg-calm-foot"><button type="button" class="qg-again" data-do="again">🔊 Again</button><button type="button" class="qg-skip" data-do="skip">‹ Back</button></div></div>`;
        hookAgain(P);
        const back = stage.querySelector('[data-do="skip"]');
        P.on(back, 'click', () => office());
        await talk(P, 'fairy', B.SAYS.calmNow);
        const ok = await runPractice(P, B.toolOf('balloon'), { breaths: 5, quick: true, free: true }, stage.querySelector('.qg-calm-host'), back);
        if (!ok) return;
        await talk(P, 'fairy', B.SAYS.calmJar);
        stage.querySelector('.qg-calm-host').innerHTML = '';
        stage.querySelector('.qg-calm-ptitle').innerHTML = `${JAR_ICON}<b>${esc(B.toolOf('jar').name)}</b>`;
        const ok2 = await runPractice(P, B.toolOf('jar'), { quick: true, free: true }, stage.querySelector('.qg-calm-host'), back);
        if (!ok2) return;
        await talk(P, 'fairy', B.SAYS.calmDone);
        const foot = stage.querySelector('.qg-calm-foot');
        foot.innerHTML = `<button type="button" class="quiz-big plain" data-do="more">🎈 Again</button><button type="button" class="quiz-big" data-do="home">Back to Dr. Sasquatch ›</button>`;
        P.on(foot.querySelector('[data-do="more"]'), 'click', () => calmNow());
        P.on(foot.querySelector('[data-do="home"]'), 'click', () => office());
      }

      // ---- the calm kit: every tool for this level; those learned can be practised again ---------
      async function kitPage() {
        const P = newPage();
        const tools = B.toolsFor(L);
        stage.innerHTML = `<div class="qg-round qg-calm qg-calm-kit"><div class="qg-calm-ptitle"><span class="qg-calm-emo">🧰</span><b>My calm kit</b><small>${mine.kit.length} of ${tools.length}</small></div>
          <div class="qg-calm-kitgrid n${tools.length}">${tools.map(t => { const have = mine.kit.includes(t.id);
            return `<button type="button" class="qg-calm-tool ${have ? 'have' : 'not'}" data-tool="${t.id}" aria-label="${esc(have ? t.name : 'Not learned yet')}">${have ? iconOf(t) : '<span class="qg-calm-emo">❔</span>'}${have ? `<b>${esc(t.name)}</b>` : ''}</button>`; }).join('')}</div>
          ${talkRow(false)}
          <div class="qg-calm-foot"><button type="button" class="qg-again" data-do="again">🔊 Again</button><button type="button" class="qg-skip" data-do="home">‹ Back</button></div></div>`;
        hookAgain(P);
        P.on(stage.querySelector('[data-do="home"]'), 'click', () => office());
        stage.querySelectorAll('.qg-calm-tool').forEach(b => P.on(b, 'click', async () => {
          const t = B.toolOf(b.dataset.tool);
          if (!mine.kit.includes(t.id)) { talk(P, 'fairy', B.SAYS.kitLocked); return; }
          try { ctx.pop(); } catch (e) { /* quiet */ }
          await practicePage(t, { free: true });
          if (!gone) kitPage();
        }));
        await talk(P, 'fairy', mine.kit.length ? B.SAYS.kit : B.SAYS.kitEmpty);
      }

      office();
    },
  });

  // ===========================================================================================
  // Cryptid Quest: the calm tools as a challenge. QuestMinis.calm(host, o) answers once, when it is over:
  //   { done: true, first, tries, score, calmed, mood, tool }  (the feelings task: feeling and idea instead of tool)
  //   or { done: false } when the player has left.
  // o.data: { tool: 'balloon'|'starfish'|'lemons'|'jar'|'count'|'box'|'senses'|'auto', who: a cast id (the one who
  // is grumpy, frightened, sad or worried), mood: 'grumpy'|'scared'|'sad'|'worried', theme: 'dream'|'hike'|'lab'|'sign',
  // name and plural (only where the cast has no entry) }, or { task: 'feelings', who, mood, theme }.
  // The storyteller says how they look (o.narrate), they speak in their own voice (o.voice(who, ...)), and Dewdrop,
  // the Calm Fairy, teaches the tool (o.voice('dewdrop', ...)); every line is settled at the start
  // (CalmBook.questPlan) and handed to o.ahead. A challenge always ends: the practices carry on by themselves
  // where a child is stuck (that counts as help: first false, a lower score), and a small player never loses.
  // ===========================================================================================
  const NAMED = { raccoon: 'the raccoon', robodad: 'RoboDad' };
  const cap = text => String(text || '').charAt(0).toUpperCase() + String(text || '').slice(1);
  function whoOf(id, data) {
    if (data && typeof data.name === 'string' && data.name.trim()) return data.name.trim();
    if (NAMED[id]) return NAMED[id];
    try { const F = window.CryptidFriends, f = F && F.byId && id ? F.byId(id) : null; if (f) return f.short || String(f.name || '').split(',')[0] || 'our friend'; } catch (e) { /* no friends file */ }
    return 'our friend';
  }
  function drawable(id) {
    if (!id) return false;
    if (id === 'raccoon') return !!(window.Whodunit && Whodunit.drawRaccoon);
    if (id === 'robodad') return !!(window.Whodunit && Whodunit.drawRobo);
    try { return !!(window.CryptidFriends && CryptidFriends.byId && CryptidFriends.byId(id)); } catch (e) { return false; }
  }
  const hueOf = id => { let h = 7; for (const ch of String(id || 'friend')) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
  const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));

  /** Somebody with no drawing of their own: a round, soft little creature whose face shows how they feel,
   *  and softens into a smile as they calm. */
  function drawBlob(c, x, feet, h, t, mood, calm, hue) {
    const r = h * 0.4, bob = Math.sin(t * 2.2) * h * 0.012, cy = feet - r * 1.02 + bob;
    const body = `hsl(${hue}, 52%, 70%)`, dark = `hsl(${hue}, 42%, 52%)`, ink = '#2e2440';
    ell(c, x - r * 0.48, feet - r * 0.06, r * 0.3, r * 0.13, dark); ell(c, x + r * 0.48, feet - r * 0.06, r * 0.3, r * 0.13, dark);
    circ(c, x - r * 0.62, cy - r * 0.78, r * 0.22, body); circ(c, x + r * 0.62, cy - r * 0.78, r * 0.22, body);
    circ(c, x - r * 0.62, cy - r * 0.78, r * 0.1, 'rgba(255,255,255,0.35)'); circ(c, x + r * 0.62, cy - r * 0.78, r * 0.1, 'rgba(255,255,255,0.35)');
    ell(c, x, cy, r, r * 1.02, body);
    ell(c, x, cy + r * 0.3, r * 0.6, r * 0.52, 'rgba(255,255,255,0.28)');
    ell(c, x - r * 0.95, cy + r * 0.2, r * 0.18, r * 0.3, dark, 0.4); ell(c, x + r * 0.95, cy + r * 0.2, r * 0.18, r * 0.3, dark, -0.4);
    const ey = cy - r * 0.2, ex = r * 0.34, er = r * 0.12;
    const wide = mood === 'scared' ? lerp(1.35, 1, calm) : 1;
    circ(c, x - ex, ey, er * 1.5 * wide, '#fff'); circ(c, x + ex, ey, er * 1.5 * wide, '#fff');
    circ(c, x - ex, ey + er * 0.2, er * 0.8, ink); circ(c, x + ex, ey + er * 0.2, er * 0.8, ink);
    // brows: cross (in and down), frightened (up), sad and worried (in and up): all soften to calm
    const tilt = { grumpy: 0.45, scared: -0.15, sad: -0.4, worried: -0.35 }[mood] || 0, lift = { scared: 0.12, worried: 0.04 }[mood] || 0;
    const tl = lerp(tilt, 0, calm), bl = ey - er * 2.2 - lerp(lift, 0, calm) * r;
    c.strokeStyle = ink; c.lineWidth = Math.max(2, r * 0.07); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - ex - er * 1.4, bl - tl * er * 2); c.lineTo(x - ex + er * 1.4, bl + tl * er * 2); c.stroke();
    c.beginPath(); c.moveTo(x + ex + er * 1.4, bl - tl * er * 2); c.lineTo(x + ex - er * 1.4, bl + tl * er * 2); c.stroke();
    // mouth: a frown (or a small "o" when frightened, a wobble when worried) that becomes a smile
    const my = cy + r * 0.34, mw = r * 0.34;
    if (mood === 'scared' && calm < 0.5) { ell(c, x, my, mw * 0.35, mw * 0.45, ink); }
    else if (mood === 'worried' && calm < 0.5) { c.beginPath(); c.moveTo(x - mw, my); c.quadraticCurveTo(x - mw / 2, my - mw * 0.3, x, my); c.quadraticCurveTo(x + mw / 2, my + mw * 0.3, x + mw, my); c.stroke(); }
    else { const bend = lerp(mood === 'scared' || mood === 'worried' ? 0 : -0.55, 0.6, calm) * mw; c.beginPath(); c.moveTo(x - mw, my); c.quadraticCurveTo(x, my + bend * 1.6, x + mw, my); c.stroke(); }
    if (mood === 'sad' && calm < 0.6) { c.globalAlpha = 1 - calm / 0.6; ell(c, x - ex, ey + er * 2.6 + ((t * 30) % 14), er * 0.45, er * 0.7, '#5fb4ff'); c.globalAlpha = 1; }
    if (calm > 0.7) { c.globalAlpha = (calm - 0.7) / 0.3 * 0.6; ell(c, x - r * 0.55, my - r * 0.08, r * 0.14, r * 0.08, '#ff6f91'); ell(c, x + r * 0.55, my - r * 0.08, r * 0.14, r * 0.08, '#ff6f91'); c.globalAlpha = 1; }
  }

  /** Above the head of the one being calmed, how they feel as weather (a thundercloud, a shiver, a rain cloud, a
   *  whirl of question marks), clearing as they calm; a sun and sparkles once they are calm. */
  function drawMood(c, x, y, s, t, mood, calm) {
    const a = Math.max(0, 1 - calm * 1.15);
    if (a > 0.02) {
      c.save(); c.globalAlpha = a;
      if (mood === 'grumpy') {
        cloud(c, x - s * 0.55, y, s / 34, 1); c.fillStyle = 'rgba(70,74,92,0.92)';
        c.beginPath(); [[0, 0, 15], [15, -9, 19], [34, -3, 15], [22, 5, 15], [8, 6, 13]].forEach(([dx, dy, r]) => { const k = s / 34; c.moveTo(x - s * 0.55 + (dx + r) * k, y + dy * k); c.arc(x - s * 0.55 + dx * k, y + dy * k, r * k, 0, TAU); }); c.fill();
        if (Math.sin(t * 7) > 0.2) poly(c, [[x - s * 0.05, y + s * 0.2], [x + s * 0.1, y + s * 0.2], [x - s * 0.02, y + s * 0.42], [x + s * 0.16, y + s * 0.42], [x - s * 0.12, y + s * 0.8], [x, y + s * 0.5], [x - s * 0.16, y + s * 0.5]], '#ffd84d');
      } else if (mood === 'scared') {
        c.strokeStyle = 'rgba(220,235,255,0.95)'; c.lineWidth = Math.max(2, s * 0.06); c.lineCap = 'round';
        for (const side of [-1, 1]) { c.beginPath(); for (let k = 0; k < 6; k++) { const yy = y + s * 0.15 + k * s * 0.12, xx = x + side * (s * 0.62 + Math.sin(t * 30 + k) * s * 0.05); if (k) c.lineTo(xx, yy); else c.moveTo(xx, yy); } c.stroke(); }
        c.fillStyle = '#fff3a6'; c.font = `900 ${Math.round(s * 0.5)}px system-ui, sans-serif`; c.textAlign = 'center'; c.fillText('!', x + Math.sin(t * 25) * 2, y + s * 0.2);
      } else if (mood === 'sad') {
        c.fillStyle = 'rgba(120,140,170,0.92)';
        c.beginPath(); [[0, 0, 15], [15, -9, 19], [34, -3, 15], [22, 5, 15], [8, 6, 13]].forEach(([dx, dy, r]) => { const k = s / 34; c.moveTo(x - s * 0.55 + (dx + r) * k, y + dy * k); c.arc(x - s * 0.55 + dx * k, y + dy * k, r * k, 0, TAU); }); c.fill();
        for (let i = 0; i < 5; i++) { const dx = (i - 2) * s * 0.2, dy = ((t * 60 + i * 23) % (s * 0.7)); ell(c, x + dx, y + s * 0.3 + dy, s * 0.03, s * 0.06, '#7cc2ff'); }
      } else {
        c.strokeStyle = 'rgba(255,214,140,0.95)'; c.lineWidth = Math.max(2, s * 0.06);
        c.beginPath(); for (let k = 0; k < 60; k++) { const a2 = k / 60 * TAU * 2.2 + t * 2, rr = s * 0.04 + k * s * 0.0065; const xx = x + Math.cos(a2) * rr, yy = y + Math.sin(a2) * rr * 0.7; if (k) c.lineTo(xx, yy); else c.moveTo(xx, yy); } c.stroke();
        c.fillStyle = '#fff3a6'; c.font = `900 ${Math.round(s * 0.34)}px system-ui, sans-serif`; c.textAlign = 'center';
        c.fillText('?', x - s * 0.62, y + Math.sin(t * 3) * 3); c.fillText('?', x + s * 0.62, y + Math.cos(t * 3) * 3);
      }
      c.restore();
    }
    if (calm > 0.85) {
      const b = Math.min(1, (calm - 0.85) / 0.15);
      c.save(); c.globalAlpha = b;
      const g = c.createRadialGradient(x, y, s * 0.05, x, y, s * 0.6); g.addColorStop(0, 'rgba(255,236,150,0.9)'); g.addColorStop(1, 'rgba(255,236,150,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, s * 0.6, 0, TAU); c.fill(); circ(c, x, y, s * 0.2, '#ffe38a');
      c.strokeStyle = '#ffe38a'; c.lineWidth = Math.max(2, s * 0.04); c.lineCap = 'round';
      for (let i = 0; i < 8; i++) { const a2 = i / 8 * TAU + t * 0.6; c.beginPath(); c.moveTo(x + Math.cos(a2) * s * 0.28, y + Math.sin(a2) * s * 0.28); c.lineTo(x + Math.cos(a2) * s * 0.4, y + Math.sin(a2) * s * 0.4); c.stroke(); }
      for (let i = 0; i < 6; i++) { const a2 = i / 6 * TAU - t; circ(c, x + Math.cos(a2) * s * 0.75, y + s * 0.3 + Math.sin(a2) * s * 0.35, 2 + Math.abs(Math.sin(t * 3 + i)) * 2.5, '#fff6c8'); }
      c.restore();
    }
  }

  /** The Dream World: a soft purple sky with a big moon and stars, drifting clouds, floating islands, glowing seeds. */
  function dreamscape(c, W, H, t) {
    c.fillStyle = lin(c, 0, 0, 0, H, [[0, '#241b55'], [0.55, '#5b3f8f'], [1, '#f2a7c9']]); c.fillRect(0, 0, W, H);
    for (let i = 0; i < 46; i++) circ(c, rnd(i + 3) * W, rnd(i + 70) * H * 0.6, 0.8 + rnd(i + 9) * 1.5, `rgba(255,250,225,${0.35 + 0.6 * Math.abs(Math.sin(t * (0.5 + rnd(i)) + i))})`);
    const mg = c.createRadialGradient(W * 0.58, H * 0.17, H * 0.03, W * 0.58, H * 0.17, H * 0.24); mg.addColorStop(0, 'rgba(255,243,196,0.7)'); mg.addColorStop(1, 'rgba(255,243,196,0)');
    c.fillStyle = mg; c.fillRect(0, 0, W, H); circ(c, W * 0.58, H * 0.17, H * 0.09, '#fff3c4'); circ(c, W * 0.565, H * 0.155, H * 0.018, 'rgba(230,214,170,0.7)'); circ(c, W * 0.595, H * 0.195, H * 0.012, 'rgba(230,214,170,0.7)');
    for (let i = 0; i < 4; i++) { const x = ((rnd(i + 31) * W + t * (5 + i * 2)) % (W + 200)) - 100; c.globalAlpha = 0.7; cloud(c, x, H * (0.14 + i * 0.1), 0.7 + 0.25 * rnd(i), 0.85); c.globalAlpha = 1; }
    [[0.12, 0.44, 0.1], [0.6, 0.58, 0.07]].forEach(([fx, fy, fr], i) => {
      const x = W * fx, y = H * fy + Math.sin(t * 0.8 + i * 2) * H * 0.015, r = W * fr;
      poly(c, [[x - r, y], [x + r, y], [x + r * 0.3, y + r * 0.8], [x - r * 0.2, y + r * 0.9]], '#8a6bb8');
      ell(c, x, y, r, r * 0.22, '#9fe0c0'); circ(c, x + r * 0.35, y - r * 0.2, r * 0.18, '#ffb3c7');
    });
    hill(c, W, H * 0.86, H * 0.07, '#9fd9c0', 1.4); c.fillStyle = '#8fcfb5'; c.fillRect(0, H * 0.9, W, H);
    for (let i = 0; i < 9; i++) { const y = H - ((t * 18 * (0.6 + rnd(i + 5)) + rnd(i) * H) % H), x = rnd(i + 44) * W + Math.sin(t + i) * 10; circ(c, x, y, 2.4, `rgba(255,246,200,${0.3 + 0.5 * rnd(i + 2)})`); }
  }

  /** The abandoned lab: dim walls, a pipe, a round window, shelves of glowing jars, blinking lights. */
  function labscape(c, W, H, t) {
    c.fillStyle = lin(c, 0, 0, 0, H, [[0, '#21404a'], [1, '#16303a']]); c.fillRect(0, 0, W, H * 0.8);
    c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 2; for (let i = 1; i < 7; i++) { c.beginPath(); c.moveTo(i * W / 7, 0); c.lineTo(i * W / 7, H * 0.8); c.stroke(); }
    fillRR(c, 0, H * 0.06, W, H * 0.05, 6, '#6c7a86'); for (let i = 0; i < 6; i++) fillRR(c, i * W / 5 + W * 0.04, H * 0.045, W * 0.03, H * 0.08, 3, '#56636e');
    circ(c, W * 0.12, H * 0.32, H * 0.11, '#56636e'); circ(c, W * 0.12, H * 0.32, H * 0.085, '#0d1a24'); for (let i = 0; i < 5; i++) circ(c, W * 0.12 + (rnd(i) - 0.5) * H * 0.12, H * 0.32 + (rnd(i + 3) - 0.5) * H * 0.12, 1.4, 'rgba(255,255,230,0.7)');
    fillRR(c, W * 0.58, H * 0.34, W * 0.38, 8, 3, '#7d6a58');
    ['#7fe0a0', '#7fd3ff', '#c3b1ff', '#ffd166'].forEach((col, i) => {
      const x = W * (0.62 + i * 0.085), y = H * 0.34;
      fillRR(c, x, y - H * 0.13, W * 0.055, H * 0.13, 6, 'rgba(220,240,255,0.25)'); fillRR(c, x + 3, y - H * 0.08, W * 0.055 - 6, H * 0.075, 4, col);
      c.globalAlpha = 0.4 + 0.3 * Math.abs(Math.sin(t * 1.5 + i)); circ(c, x + W * 0.0275, y - H * 0.05, H * 0.06, col); c.globalAlpha = 1;
      circ(c, x + W * 0.02 + Math.sin(t * 2 + i) * 3, y - H * 0.03 - ((t * 20 + i * 9) % (H * 0.06)), 2, 'rgba(255,255,255,0.7)');
    });
    for (let i = 0; i < 5; i++) circ(c, W * (0.4 + i * 0.04), H * 0.18, 4, (Math.floor(t * 2 + i) % 3) ? '#ff6f61' : '#3dd68c');
    c.fillStyle = '#0f2228'; c.fillRect(0, H * 0.8, W, H * 0.2); c.strokeStyle = 'rgba(255,255,255,0.07)'; for (let i = 1; i < 10; i++) { c.beginPath(); c.moveTo(i * W / 10, H * 0.8); c.lineTo(i * W / 10 - 30, H); c.stroke(); }
  }

  /** A tool as the Quest says it: the book's tool, each step line a fresh way of saying it every time it is read. */
  function questTool(id, say) {
    const base = window.CalmBook.toolOf(id) || { steps: {} }, mine = window.CalmBook.QUEST.steps[id] || {}, steps = {};
    new Set(Object.keys(base.steps || {}).concat(Object.keys(mine))).forEach(k => Object.defineProperty(steps, k, { enumerable: true, get: () => say(mine[k] || base.steps[k]) }));
    return Object.assign({}, base, { steps });
  }

  function questMini(host, o) {
    o = o || {};
    const CB = window.CalmBook;
    const data = o.data && typeof o.data === 'object' ? o.data : {};
    const rng = typeof o.rng === 'function' ? o.rng : Math.random;
    const level = Math.max(3, Math.min(14, Math.round(Number(o.level) || 7)));
    const whoId = typeof data.who === 'string' ? data.who : '';
    const groups = window.QuestBook && Array.isArray(window.QuestBook.PLURAL) ? window.QuestBook.PLURAL : [];
    const names = { who: whoOf(whoId, data), plural: CB.plural(whoId, data, groups) };
    const plan = CB.questPlan(data, level, rng, names, typeof o.vary === 'function' ? text => o.vary(text) : null);
    const L = plan.lines, little = level <= 5;
    const P = scopeOf();
    let over = false, settle = null, helped = false, calm = 0, shown = 0, last = '', lastBy = 'dewdrop';
    const done = new Promise(resolve => { settle = resolve; });
    const alive = () => !over && host.isConnected && (typeof o.alive !== 'function' || !!o.alive());
    const watch = setInterval(() => { if (!over && !alive()) end({ done: false }); }, 250);
    function end(result) { if (over) return; over = true; clearInterval(watch); P.kill(); settle(result); }
    const tool = plan.tool ? CB.toolOf(plan.tool) : null;
    host.innerHTML = `
      <div class="qm-calm qg-calm ${plan.theme ? 'theme-' + plan.theme : ''}">
        <div class="qm-calm-top"><span class="qm-calm-title">${tool ? iconOf(tool) : '<span class="qg-calm-emo">💭</span>'}<b>${esc(tool ? tool.name : 'How do they feel?')}</b></span>
          <span class="qm-calm-dots" aria-hidden="true">${plan.task === 'feelings' ? '<i></i><i></i>' : '<i></i>'}</span>
          <button type="button" class="qm-calm-again" aria-label="Say it again">🔊</button></div>
        <div class="qm-calm-scene"><canvas role="img" aria-label="${esc(cap(names.who))}, and Dewdrop the Calm Fairy"></canvas>
          <div class="qm-calm-fairy">${fairy('')}</div><div class="qm-calm-thought" hidden></div></div>
        <div class="qm-calm-play qg-calm-host"></div>
        <div class="qm-calm-say"><b class="qm-calm-by"></b><span aria-live="polite"></span></div>
      </div>`;
    const root = host.querySelector('.qm-calm'), play = root.querySelector('.qm-calm-play'), sayBox = root.querySelector('.qm-calm-say');
    const dots = n => root.querySelectorAll('.qm-calm-dots i').forEach((d, i) => { d.className = i < n ? 'done' : (i === n ? 'here' : ''); });
    const fairyTalking = on => { const f = root.querySelector('.qm-calm-fairy svg'); if (f) f.classList.toggle('talking', !!on); };
    const byName = by => (by === 'dewdrop' ? 'Dewdrop' : (by === 'who' ? cap(names.who) : ''));
    const caption = (by, text) => {
      sayBox.querySelector('b').textContent = byName(by);
      sayBox.querySelector('span').textContent = text;
      sayBox.classList.toggle('by-fairy', by === 'dewdrop'); sayBox.classList.toggle('by-who', by === 'who');
      last = text; lastBy = by;
    };
    const voice = (by, text) => {
      try {
        if (by === 'who' && whoId && typeof o.voice === 'function') return o.voice(whoId, text);
        if (by === 'dewdrop' && typeof o.voice === 'function') return o.voice('dewdrop', text);
        if (typeof o.narrate === 'function') return o.narrate(text);
        if (typeof o.say === 'function') return o.say(text);
      } catch (e) { /* said or not, the challenge goes on */ }
      return Promise.resolve(false);
    };
    /** One of them says it, captioned; resolves once said (or once there was time to read it). */
    async function speak(by, text, quiet) {
      if (!alive()) return never;
      if (!text) return true;
      if (!quiet) caption(by, text);
      fairyTalking(by === 'dewdrop');
      const began = Date.now();
      await Promise.race([Promise.resolve(voice(by, text)).catch(() => false), P.sleep(14000)]);
      if (!alive()) return never;
      const left = readTime(text) * pace() * (quiet ? 0.5 : 1) - (Date.now() - began);
      if (left > 0) await P.sleep(left);
      fairyTalking(false);
      return true;
    }
    root.querySelector('.qm-calm-again').addEventListener('click', () => { if (alive() && last) { try { if (o.pop) o.pop(); } catch (e) { /* quiet */ } speak(lastBy, last); } });
    try { if (typeof o.ahead === 'function') o.ahead(Object.values(L).flat().filter(x => typeof x === 'string' && x).concat((plan.ideas || []).map(i => i.reply))); } catch (e) { /* made when said */ }

    // the scene: the place (or the dream, or the lab), the one being calmed with their feelings as weather, Dewdrop beside them
    const placeArt = (() => {
      if (plan.theme === 'dream' || plan.theme === 'lab') return null;
      try {
        const S = window.Cryptid && window.Cryptid.scene;
        if (!S) return null;
        const art = document.createElement('canvas'); art.width = S.W; art.height = S.H;
        const k = art.getContext('2d'), where = plan.theme === 'hike' || plan.theme === 'sign' ? 'forest' : (o.place || 'forest');
        S.back(k, where, o.when || 'afternoon'); S.front(k, where, o.when || 'afternoon', 0);
        return art;
      } catch (e) { return null; }
    })();
    const hue = hueOf(whoId), own = drawable(whoId);
    painter(root.querySelector('.qm-calm-scene canvas'), (c, W, H, t) => {
      shown += (calm - shown) * 0.05;
      if (plan.theme === 'dream') dreamscape(c, W, H, t);
      else if (plan.theme === 'lab') labscape(c, W, H, t);
      else if (placeArt) { const k = Math.max(W / placeArt.width, H / placeArt.height); c.drawImage(placeArt, (W - placeArt.width * k) / 2, (H - placeArt.height * k) / 2, placeArt.width * k, placeArt.height * k); }
      else meadowBase(c, W, H, t);
      const wide = own && whoId !== 'raccoon' && whoId !== 'robodad' && window.CryptidFriends && CryptidFriends.wide ? CryptidFriends.wide(whoId) : 0.8;
      const h = Math.min(H * 0.6, (W * 0.44) / Math.max(0.5, wide)), feet = H * 0.95;
      const x = W * 0.36 + (plan.mood === 'scared' ? Math.sin(t * 38) * 2.2 * (1 - shown) : 0);
      if (own) drawWho(c, whoId, x, feet, h, t); else drawBlob(c, x, feet, h, t, plan.mood, shown, hue);
      const s = Math.min(H * 0.26, W * 0.16);
      drawMood(c, x + h * 0.08, Math.max(s * 0.5, feet - h - s * 0.55), s, t, plan.mood, shown);
    }, P);

    const E = {
      P, level, pace: pace(), quest: true,
      say: text => speak('dewdrop', text),
      cue: (text, word) => {
        if (!alive()) return;
        if (!word) caption('dewdrop', text);
        fairyTalking(true);
        Promise.resolve(voice('dewdrop', text)).catch(() => false).then(() => { if (alive()) fairyTalking(false); });
      },
      hum: up => tone(up ? 196 : 262, up ? 262 : 196, (up ? 4 : 5) * pace(), 0.03),
      pop: () => { try { if (typeof o.pop === 'function') o.pop(); } catch (e) { /* quiet */ } },
      tool: id => questTool(id, plan.say),
      progress: k => { calm = Math.max(calm, Math.min(1, Number(k) || 0)); },
      helped: () => { helped = true; },
    };
    const sound = right => { try { if (typeof o.sound === 'function') o.sound(right); } catch (e) { /* quiet */ } };
    /** For a player who cannot read yet: each choice said in turn, lit while it is said, until one is tapped. */
    async function readOut(buttons, textOf, tapped) {
      let stop = false;
      tapped.then(() => { stop = true; });
      for (const b of buttons) {
        if (stop || !alive() || b.disabled) break;
        b.classList.add('qg-saying');
        await Promise.race([speak('dewdrop', textOf(b), true), tapped]);
        b.classList.remove('qg-saying');
      }
    }

    (async () => {
      dots(0);
      await speak('story', L.look);
      await speak('who', L.start);
      if (L.theme) await speak('dewdrop', L.theme);
      await speak('dewdrop', L.offer);
      if (plan.task === 'tool') {
        await speak('dewdrop', L.teach);
        const Q = P.child();
        const ok = await Promise.resolve(PRACTICES[plan.tool](Object.assign(E, { P: Q }), play, { breaths: plan.breaths, boxes: plan.boxes })).catch(() => false);
        Q.kill();
        if (!alive()) return;
        if (ok !== true) helped = true;
        calm = 1; dots(1);
        await speak('dewdrop', L.calmer);
        sound(true);
        await speak('who', L.thanks);
        await speak('dewdrop', L.praise);
        end({ done: true, first: !helped, tries: 1, score: CB.questScore({ task: 'tool', helped }), calmed: whoId, mood: plan.mood, tool: plan.tool });
        return;
      }
      // the feelings task: how might they feel (a face), then what could help (an idea)
      play.innerHTML = `<div class="qg-calm-p qm-calm-feel"><div class="qg-calm-faces n${plan.faces.length}">${plan.faces.map(id => `<button type="button" class="qg-calm-face" data-feel="${id}" data-right="${plan.rightFaces.includes(id) ? 1 : 0}">${face(id)}<b>${esc(CB.feelingOf(id).word)}</b></button>`).join('')}</div></div>`;
      const faces = [...play.querySelectorAll('.qg-calm-face')];
      let faceMisses = 0, ideaMisses = 0;
      let tap = tapOne(P, faces);
      await speak('dewdrop', L.ask);
      if (little) await readOut(faces, b => CB.feelingOf(b.dataset.feel).says, tap);
      let picked = null;
      for (;;) {
        const b = await tap;
        if (b.dataset.right === '1') { picked = b; break; }
        faceMisses += 1;
        b.classList.add('dim'); b.disabled = true;
        await speak('dewdrop', L.wrong[(faceMisses - 1) % 2]);
        if (faceMisses >= 2) faces.filter(x => x.dataset.right === '1').forEach(x => x.classList.add('glow'));
        tap = tapOne(P, faces.filter(x => !x.disabled));
      }
      faces.forEach(x => { x.disabled = true; x.classList.remove('glow'); x.classList.toggle('picked', x === picked); if (x !== picked) x.classList.add('dim'); });
      const thought = root.querySelector('.qm-calm-thought');
      thought.innerHTML = face(picked.dataset.feel); thought.hidden = false;
      sound(true);
      await speak('dewdrop', L.right);
      dots(1);
      play.innerHTML = `<div class="qg-calm-p qm-calm-feel"><div class="qg-calm-ideas n${plan.ideas.length}">${plan.ideas.map((i, k) => `<button type="button" class="qg-calm-idea" data-i="${k}" data-right="${i.ok ? 1 : 0}"><span class="qg-calm-emo">${i.icon}</span><b>${esc(i.says)}</b></button>`).join('')}</div></div>`;
      const ideas = [...play.querySelectorAll('.qg-calm-idea')];
      tap = tapOne(P, ideas);
      await speak('dewdrop', L.ideaAsk);
      if (little) await readOut(ideas, b => plan.ideas[Number(b.dataset.i)].says, tap);
      let idea = null;
      for (;;) {
        const b = await tap, it = plan.ideas[Number(b.dataset.i)];
        if (it.ok) { idea = it; b.classList.add('picked'); break; }
        ideaMisses += 1;
        b.classList.add('dim'); b.disabled = true;
        await speak('dewdrop', it.reply);
        tap = tapOne(P, ideas.filter(x => !x.disabled));
      }
      ideas.forEach(x => { x.disabled = true; if (!x.classList.contains('picked')) x.classList.add('dim'); });
      sound(true);
      await speak('dewdrop', idea.reply);
      dots(2);
      calm = 1;
      await P.sleep(1200 * pace());
      await speak('dewdrop', L.calmer);
      await speak('who', L.thanks);
      await speak('dewdrop', L.praise);
      end({ done: true, first: faceMisses === 0 && ideaMisses === 0, tries: 2 + faceMisses + ideaMisses, score: CB.questScore({ task: 'feelings', faceMisses, ideaMisses }),
        calmed: whoId, mood: plan.mood, feeling: picked.dataset.feel, idea: idea.id });
    })().catch(e => { if (window.console) console.error('Wellness: the calm challenge stopped', e); end(alive() ? { done: true, first: false, tries: 1, score: 50 } : { done: false }); });
    return done;
  }
  window.QuestMinis = window.QuestMinis || {};
  window.QuestMinis.calm = questMini;
  /** The two of them for other screens (Dewdrop guides the Quest's Dream World): SVG text, so tall in pixels. */
  const sized = (svg, size) => { const h = Math.max(16, Math.round(Number(size) || 120)); return svg.replace('<svg ', `<svg height="${h}" style="height:${h}px;width:auto" `); };
  window.CalmArt = { fairy: size => sized(fairy(''), size), doctor: size => sized(doctor(''), size) };

  /** Dr. Sasquatch's office, drawn: a round window on a starry evening, books, a lamp, a rug, a plant. */
  function officeArt() {
    const stars = Array.from({ length: 18 }, (_, i) => `<circle cx="${(452 + rnd(i) * 140).toFixed(0)}" cy="${(40 + rnd(i + 40) * 120).toFixed(0)}" r="${(0.8 + rnd(i + 80) * 1.6).toFixed(1)}" fill="#fff8d6" class="qg-calm-tw" style="animation-delay:${(rnd(i + 3) * 3).toFixed(2)}s"/>`).join('');
    return `<svg class="qg-calm-room" viewBox="0 0 632 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="calm-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3f78"/><stop offset="1" stop-color="#4b4384"/></linearGradient>
        <radialGradient id="calm-lampglow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffe3a3" stop-opacity="0.55"/><stop offset="1" stop-color="#ffe3a3" stop-opacity="0"/></radialGradient>
        <linearGradient id="calm-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1338"/><stop offset="1" stop-color="#28306b"/></linearGradient></defs>
      <rect width="632" height="300" fill="url(#calm-wall)"/>
      <rect y="300" width="632" height="120" fill="#5a3f6e"/><rect y="296" width="632" height="8" fill="#6d5384"/>
      <circle cx="522" cy="112" r="92" fill="#6d5384"/><circle cx="522" cy="112" r="82" fill="url(#calm-night)"/>${stars}
      <circle cx="560" cy="80" r="17" fill="#fff3c4"/><circle cx="568" cy="74" r="15" fill="#1a2152"/>
      <path d="M440 190 l 22 -40 l 22 40 Z M470 190 l 18 -32 l 18 32 Z M500 190 l 24 -46 l 24 46 Z M540 190 l 18 -30 l 18 30 Z M566 190 l 20 -38 l 20 38 Z" fill="#141a3f"/>
      <path d="M440 112 h164 M522 30 v164" stroke="#6d5384" stroke-width="6"/>
      <rect x="22" y="60" width="150" height="230" rx="6" fill="#6b4a33"/><rect x="30" y="68" width="134" height="214" fill="#4e3626"/>
      ${[0, 1, 2].map(r => `<rect x="30" y="${136 + r * 72}" width="134" height="7" fill="#6b4a33"/>`).join('')}
      ${[0, 1, 2].map(r => [0, 1, 2, 3, 4, 5].map(i => `<rect x="${36 + i * 21}" y="${86 + r * 72 + (i % 3) * 4}" width="17" height="${50 - (i % 3) * 4}" rx="2" fill="${['#ff8fab', '#7fd6c2', '#ffd166', '#9fb7ff', '#f4a261', '#c3b1ff'][(i + r * 2) % 6]}"/>`).join('')).join('')}
      <ellipse cx="316" cy="378" rx="250" ry="34" fill="#7fd6c2" opacity="0.55"/><ellipse cx="316" cy="378" rx="190" ry="22" fill="#9be7d4" opacity="0.5"/>
      <circle class="qg-calm-lamp" cx="420" cy="196" r="110" fill="url(#calm-lampglow)"/>
      <path d="M420 300 v -90" stroke="#c9b28a" stroke-width="5"/><path d="M394 212 h 52 l -10 -34 h -32 Z" fill="#ffe3a3" stroke="#c9b28a" stroke-width="3"/><ellipse cx="420" cy="300" rx="22" ry="6" fill="#c9b28a"/>
      <path d="M596 300 q -10 -60 14 -92 q 6 48 -6 92 Z M606 300 q 16 -52 26 -60 q -4 40 -20 60 Z M584 300 q -26 -40 -34 -70 q 30 26 38 70 Z" fill="#6cbf5f"/><rect x="570" y="292" width="52" height="34" rx="7" fill="#c98a4b"/>
    </svg>`;
  }

  /** For the tests: what can be practised, drawn and kept. */
  if (typeof window !== 'undefined') window.CalmScreen = { KINDS: Object.keys(PRACTICES), PLACES: Object.keys(PLACES), PROPS: Object.keys(PROPS), FACES: Object.keys(FACES), KEEP, drawScene, face, doctor, fairy };
})();
