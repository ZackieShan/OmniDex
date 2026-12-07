// OmniDex QuizDex — Tune Builder: what a tune is, without a screen.
//
// A tune is a sheet of squares: across is time, in steps of half a beat, and up is how high the
// note is. This file knows the notes there are, how big the sheet is for a level, what makes
// a tune a tune (plain(): what is kept on a screen or sent back by the server is looked at
// before it is played), the songbook of old tunes, the clock that says which step sounds
// when, and Copy Cat, the game of building a phrase that was heard. It draws nothing and
// makes no sound, so tests/quiz_harness.js can run it; the screen is tunebuilder.js.
const Tunes = (function () {
  'use strict';

  const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const NATURALS = [0, 2, 4, 5, 7, 9, 11];
  // one colour for each note name, the same in every octave: the row of a note says which it is
  const COLORS = { C: '#ff6b6b', D: '#ff9f43', E: '#ffd43b', F: '#69db7c', G: '#38d9a9', A: '#4dabf7', B: '#b197fc' };
  const LOW = 60, HIGH = 79;                       // the notes there are: C4 up to G5
  const BAR = 8;                                   // a tune is whole bars of eight steps
  const STEPS_MOST = 128, NOTES_MOST = 640, HITS_MOST = 384;
  const TEMPO = [50, 220];                         // beats a minute; a beat is two steps
  const TEMPOS = [70, 100, 140];                   // slow, walking, fast: the three a small player picks from

  // An instrument is known by its mark (a shape, drawn by the screen) and by how it sounds.
  const VOICES = {
    piano: { name: 'Piano', mark: 'circle' },
    box:   { name: 'Music box', mark: 'diamond' },
    robot: { name: 'Robot', mark: 'plus' },
    wood:  { name: 'Marimba', mark: 'square' },
    flute: { name: 'Flute', mark: 'triangle' },
    pluck: { name: 'Strings', mark: 'hexagon' },
  };
  const VOICE_ORDER = ['piano', 'box', 'robot', 'wood', 'flute', 'pluck'];
  const DRUMS = { clap: { name: 'Clap' }, tick: { name: 'Tick' }, boom: { name: 'Boom' } };
  const DRUM_ORDER = ['clap', 'tick', 'boom'];     // as the rows lie, top to bottom
  // the pictures a kept tune can wear (tapped, never typed)
  const COVERS = ['🎵', '🌈', '🚀', '🦖', '🦊', '🐙', '🦄', '🌙', '⭐', '🌊', '🔥', '🍕', '🎈', '🤖', '🐸', '🐢'];

  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));
  const whole = n => typeof n === 'number' && Number.isInteger(n);

  // ---- the notes ----------------------------------------------------------------------
  const isNatural = midi => NATURALS.includes(((midi % 12) + 12) % 12);
  /** The row a note lies in: its own, or for a sharp the row of the note it is the sharp of. */
  const rowOf = midi => (isNatural(midi) ? midi : midi - 1);
  const letter = midi => NAMES[rowOf(midi) % 12];
  const nameOf = midi => NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
  const colorOf = midi => COLORS[letter(midi)];
  /** Can the note of this row be made sharp (is there a black key above it, and is it a note we have)? */
  const canSharp = row => isNatural(row) && !isNatural(row + 1) && row + 1 <= HIGH;
  const freq = midi => 440 * Math.pow(2, (midi - 69) / 12);
  const naturals = (from, to) => { const out = []; for (let m = from; m <= to; m++) if (isNatural(m)) out.push(m); return out; };

  // ---- how big the sheet is, level by level --------------------------------------------
  // rows are the white-key notes shown, lowest first; `per` is the steps on a page and `pages`
  // how many pages a player may add; `small` is a player who is spoken to and need not read
  const FIVE = [60, 62, 64, 67, 69, 72];           // five notes that never clash, and the C above
  function shape(level) {
    const L = clamp(3, 14, Math.round(Number(level) || 8));
    if (L <= 4) return { level: L, per: 8, pages: 2, rows: FIVE.slice(), drums: ['tick', 'boom'], voices: VOICE_ORDER.slice(0, 3), sharps: false, small: true };
    if (L <= 5) return { level: L, per: 8, pages: 4, rows: naturals(60, 72), drums: ['tick', 'boom'], voices: VOICE_ORDER.slice(0, 3), sharps: false, small: true };
    if (L <= 8) return { level: L, per: 16, pages: 2, rows: naturals(60, 76), drums: DRUM_ORDER.slice(), voices: VOICE_ORDER.slice(0, 5), sharps: false, small: false };
    if (L <= 11) return { level: L, per: 16, pages: 4, rows: naturals(60, 79), drums: DRUM_ORDER.slice(), voices: VOICE_ORDER.slice(), sharps: false, small: false };
    return { level: L, per: 16, pages: 8, rows: naturals(60, 79), drums: DRUM_ORDER.slice(), voices: VOICE_ORDER.slice(), sharps: true, small: false };
  }
  /** Does the sheet of this shape show everything the tune has, in whole pages? */
  function shows(sh, tune) {
    return tune.notes.every(n => sh.rows.includes(rowOf(n[1])) && (sh.sharps || isNatural(n[1]))) &&
      tune.drums.every(d => sh.drums.includes(d[1])) && tune.length % sh.per === 0;
  }
  /** The tune in whole pages of this sheet: a tune of three bars is given a fourth, empty one, where a page is two. */
  function fitted(tune, sh) {
    const out = plain(tune);
    if (out) out.length = Math.min(STEPS_MOST, Math.ceil(out.length / sh.per) * sh.per);
    return out;
  }
  /** The level's sheet, made bigger where the tune needs it: no note of a tune is ever hidden. */
  function widen(sh, tune) {
    const out = Object.assign({}, sh, { rows: sh.rows.slice(), drums: sh.drums.slice() });
    if (!tune.notes.every(n => out.rows.includes(rowOf(n[1])))) {
      const top = Math.max(...tune.notes.map(n => rowOf(n[1])), out.rows[out.rows.length - 1]);
      out.rows = naturals(LOW, top <= 72 ? 72 : (top <= 76 ? 76 : HIGH));
    }
    out.drums = DRUM_ORDER.filter(d => out.drums.includes(d) || tune.drums.some(h => h[1] === d));
    out.pages = Math.max(out.pages, Math.ceil(tune.length / out.per));
    return out;
  }

  // ---- a tune ----------------------------------------------------------------------------
  // { v: 1, tempo, length (steps), notes: [[step, note, instrument]], drums: [[step, drum]] }
  // A note is a MIDI number (60 is middle C). A square holds one note: the plain one or its sharp.
  function blank() { return { v: 1, tempo: TEMPOS[1], length: BAR, notes: [], drums: [] }; }

  /** Whatever was kept or sent, as a tune, or null when it is not one. Nothing but what a
   *  tune is made of comes through: numbers in their ranges, known instruments, one note a square. */
  function plain(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    const length = x.length;
    if (!whole(length) || length < BAR || length > STEPS_MOST || length % BAR) return null;
    if (!Array.isArray(x.notes) || !Array.isArray(x.drums) || x.notes.length > NOTES_MOST || x.drums.length > HITS_MOST) return null;
    const tempo = typeof x.tempo === 'number' && Number.isFinite(x.tempo) ? clamp(TEMPO[0], TEMPO[1], Math.round(x.tempo)) : TEMPOS[1];
    const notes = [], drums = [], seen = new Set();
    for (const n of x.notes) {
      if (!Array.isArray(n) || n.length !== 3 || !whole(n[0]) || !whole(n[1]) || typeof n[2] !== 'string') return null;
      if (n[0] < 0 || n[0] >= length || n[1] < LOW || n[1] > HIGH || !Object.prototype.hasOwnProperty.call(VOICES, n[2])) return null;
      const key = n[0] + ':' + rowOf(n[1]);
      if (seen.has(key)) continue;
      seen.add(key);
      notes.push([n[0], n[1], n[2]]);
    }
    for (const d of x.drums) {
      if (!Array.isArray(d) || d.length !== 2 || !whole(d[0]) || typeof d[1] !== 'string') return null;
      if (d[0] < 0 || d[0] >= length || !Object.prototype.hasOwnProperty.call(DRUMS, d[1])) return null;
      const key = d[0] + ':' + d[1];
      if (seen.has(key)) continue;
      seen.add(key);
      drums.push([d[0], d[1]]);
    }
    notes.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    drums.sort((a, b) => a[0] - b[0] || DRUM_ORDER.indexOf(a[1]) - DRUM_ORDER.indexOf(b[1]));
    return { v: 1, tempo, length, notes, drums };
  }
  const copy = tune => plain(tune);
  const same = (a, b) => JSON.stringify(plain(a)) === JSON.stringify(plain(b));
  const empty = tune => !tune.notes.length && !tune.drums.length;

  /** The note in a square (a step and a row), or null. */
  const at = (tune, step, row) => tune.notes.find(n => n[0] === step && rowOf(n[1]) === row) || null;
  /** Put a note in its square, in place of what was there. False when it cannot be put. */
  function put(tune, step, midi, voice) {
    if (!whole(step) || !whole(midi) || step < 0 || step >= tune.length || midi < LOW || midi > HIGH || !Object.prototype.hasOwnProperty.call(VOICES, voice)) return false;
    const row = rowOf(midi), was = tune.notes.findIndex(n => n[0] === step && rowOf(n[1]) === row);
    if (was >= 0) tune.notes.splice(was, 1);
    else if (tune.notes.length >= NOTES_MOST) return false;
    tune.notes.push([step, midi, voice]);
    return true;
  }
  function take(tune, step, row) {
    const was = tune.notes.findIndex(n => n[0] === step && rowOf(n[1]) === row);
    return was >= 0 ? tune.notes.splice(was, 1)[0] : null;
  }
  const hit = (tune, step, drum) => tune.drums.some(d => d[0] === step && d[1] === drum);
  function putHit(tune, step, drum) {
    if (!whole(step) || step < 0 || step >= tune.length || !Object.prototype.hasOwnProperty.call(DRUMS, drum) || hit(tune, step, drum) || tune.drums.length >= HITS_MOST) return false;
    tune.drums.push([step, drum]);
    return true;
  }
  function takeHit(tune, step, drum) {
    const was = tune.drums.findIndex(d => d[0] === step && d[1] === drum);
    return was >= 0 ? !!tune.drums.splice(was, 1) : false;
  }
  /** One more page, when the sheet may have one. */
  function grow(tune, sh) {
    if (tune.length + sh.per > Math.min(STEPS_MOST, sh.pages * sh.per)) return false;
    tune.length += sh.per;
    return true;
  }
  /** The last page goes, when it is empty and not the only one. */
  function shrink(tune, sh) {
    const from = tune.length - sh.per;
    if (from < sh.per || tune.notes.some(n => n[0] >= from) || tune.drums.some(d => d[0] >= from)) return false;
    tune.length = from;
    return true;
  }
  /** What sounds at each step: [{ notes: [[note, instrument]], drums: [drum] }], one for every step. */
  function columns(tune) {
    const out = Array.from({ length: tune.length }, () => ({ notes: [], drums: [] }));
    tune.notes.forEach(n => out[n[0]].notes.push([n[1], n[2]]));
    tune.drums.forEach(d => out[d[0]].drums.push(d[1]));
    return out;
  }

  // ---- the clock ---------------------------------------------------------------------------
  /** How long a step lasts, in seconds: half a beat. */
  const stepSeconds = tempo => 30 / clamp(TEMPO[0], TEMPO[1], tempo);
  /** Says when each step begins. The screen asks it, a little ahead of time, for every step
   *  that begins before a moment, and gets each step once: [[count, when]]. A change of pace
   *  holds from the next step that has not been handed out. */
  function ticker(startAt, tempo) {
    let base = startAt, since = 0, count = 0, each = stepSeconds(tempo);
    return {
      due(until) {
        const out = [];
        while (base + since * each < until) { out.push([count, base + since * each]); count += 1; since += 1; }
        return out;
      },
      pace(to) { base += since * each; since = 0; each = stepSeconds(to); },
      next: () => [count, base + since * each],
    };
  }

  // ---- the songbook: old tunes everybody may play ---------------------------------------------
  // A tune is written note by note: E:2 is an E for two steps, C5 the C above, F# a sharp,
  // -:4 a rest of four steps, and | ends a bar (read() checks that every bar is full).
  // `from` is the level whose own sheet shows every note of it.
  const SONGS = [
    { id: 'rain', picture: '🌧️', title: 'Rain, Rain, Go Away', from: 3, tempo: 100, voice: 'box',
      tune: 'G:2 E:2 G G E:2 | G G E A G G E:2' },
    { id: 'buns', picture: '🍞', title: 'Hot Cross Buns', from: 3, tempo: 100, voice: 'piano',
      tune: 'E:2 D:2 C:4 | E:2 D:2 C:4 | C C C C D D D D | E:2 D:2 C:4' },
    { id: 'lune', picture: '🌙', title: 'Au clair de la lune', from: 3, tempo: 100, voice: 'box',
      tune: 'C:2 C:2 C:2 D:2 | E:4 D:4 | C:2 E:2 D:2 D:2 | C:8 | C:2 C:2 C:2 D:2 | E:4 D:4 | C:2 E:2 D:2 D:2 | C:8' },
    { id: 'lamb', picture: '🐑', title: 'Mary Had a Little Lamb', from: 3, tempo: 110, voice: 'piano',
      tune: 'E:2 D:2 C:2 D:2 | E:2 E:2 E:4 | D:2 D:2 D:4 | E:2 G:2 G:4 | E:2 D:2 C:2 D:2 | E:2 E:2 E:2 E:2 | D:2 D:2 E:2 D:2 | C:8' },
    { id: 'scale', picture: '🎼', title: 'Up and Down the Scale', from: 5, tempo: 100, voice: 'piano',
      tune: 'C D E F G A B C5 | C5 B A G F E D C' },
    { id: 'star', picture: '⭐', title: 'Twinkle, Twinkle, Little Star', from: 5, tempo: 100, voice: 'box',
      tune: 'C:2 C:2 G:2 G:2 | A:2 A:2 G:4 | F:2 F:2 E:2 E:2 | D:2 D:2 C:4 | G:2 G:2 F:2 F:2 | E:2 E:2 D:4 | G:2 G:2 F:2 F:2 | E:2 E:2 D:4 | C:2 C:2 G:2 G:2 | A:2 A:2 G:4 | F:2 F:2 E:2 E:2 | D:2 D:2 C:4' },
    { id: 'joy', picture: '🎉', title: 'Ode to Joy', from: 5, tempo: 120, voice: 'piano',
      tune: 'E:2 E:2 F:2 G:2 | G:2 F:2 E:2 D:2 | C:2 C:2 D:2 E:2 | E:3 D D:4 | E:2 E:2 F:2 G:2 | G:2 F:2 E:2 D:2 | C:2 C:2 D:2 E:2 | D:3 C C:4' },
    { id: 'bridge', picture: '🌉', title: 'London Bridge Is Falling Down', from: 5, tempo: 110, voice: 'piano',
      tune: 'G:3 A G:2 F:2 | E:2 F:2 G:4 | D:2 E:2 F:4 | E:2 F:2 G:4 | G:3 A G:2 F:2 | E:2 F:2 G:4 | D:4 G:4 | E:2 C:2 -:4' },
    { id: 'farm', picture: '🚜', title: 'Old MacDonald Had a Farm', from: 5, tempo: 110, voice: 'robot',
      tune: 'F:2 F:2 F:2 C:2 | D:2 D:2 C:4 | A:2 A:2 G:2 G:2 | F:6 C:2 | F:2 F:2 F:2 C:2 | D:2 D:2 C:4 | A:2 A:2 G:2 G:2 | F:8' },
    { id: 'sleigh', picture: '🛷', title: 'Jingle Bells', from: 5, tempo: 120, voice: 'box',
      tune: 'E:2 E:2 E:4 | E:2 E:2 E:4 | E:2 G:2 C:3 D | E:8 | F:2 F:2 F:3 F | F:2 E:2 E:2 E E | E:2 D:2 D:2 E:2 | D:4 G:4' },
    { id: 'brother', picture: '🔔', title: 'Frère Jacques', from: 6, tempo: 110, voice: 'wood',
      tune: 'G:2 A:2 B:2 G:2 | G:2 A:2 B:2 G:2 | B:2 C5:2 D5:4 | B:2 C5:2 D5:4 | D5 E5 D5 C5 B:2 G:2 | D5 E5 D5 C5 B:2 G:2 | G:2 D:2 G:4 | G:2 D:2 G:4' },
    { id: 'doodle', picture: '🎩', title: 'Yankee Doodle', from: 12, tempo: 130, voice: 'flute',
      tune: 'G:2 G:2 A:2 B:2 | G:2 B:2 A:2 D:2 | G:2 G:2 A:2 B:2 | G:4 F#:4 | G:2 G:2 A:2 B:2 | C5:2 B:2 A:2 G:2 | F#:2 D:2 E:2 F#:2 | G:4 G:4' },
    // written three steps to the beat, as it is played: its bars are six steps, after two to lead in
    { id: 'elise', picture: '🎹', title: 'Für Elise (how it begins)', from: 12, tempo: 130, voice: 'piano', bar: 6, lead: 2, length: 48,
      tune: 'E5 D#5 | E5 D#5 E5 B D5 C5 | A:3 C E A | B:3 E G# B | C5:3 E E5 D#5 | E5 D#5 E5 B D5 C5 | A:3 C E A | B:3 E C5 B | A:6' },
  ];

  /** A written tune as notes: { notes: [[step, note]], length (steps written), bars: [steps in each bar] }, or null when a word of it cannot be read. */
  function read(text) {
    const notes = [], bars = [];
    let step = 0, bar = 0;
    for (const word of String(text).trim().split(/\s+/)) {
      if (word === '|') { bars.push(bar); bar = 0; continue; }
      const m = /^(?:(-)|([A-G])(#|♯)?(\d)?)(?::(\d+))?$/.exec(word);
      if (!m) return null;
      const long = m[5] ? Number(m[5]) : 1;
      if (long < 1) return null;
      if (!m[1]) {
        const midi = 12 * ((m[4] ? Number(m[4]) : 4) + 1) + [9, 11, 0, 2, 4, 5, 7]['ABCDEFG'.indexOf(m[2])] + (m[3] ? 1 : 0);
        notes.push([step, midi]);
      }
      step += long;
      bar += long;
    }
    bars.push(bar);
    return { notes, length: step, bars };
  }
  /** A tune of the songbook, ready for the sheet. */
  function song(id) {
    const s = SONGS.find(one => one.id === id), got = s ? read(s.tune) : null;
    if (!got) return null;
    // (a tune is as long as its bars, or as long as it says: the last note of one may ring into the first again)
    return plain({ tempo: s.tempo, length: s.length || Math.max(BAR, Math.ceil(got.length / BAR) * BAR), notes: got.notes.map(n => [n[0], n[1], s.voice]), drums: [] });
  }
  /** The songbook for a level: the tunes whose every note that level's own sheet shows. */
  const songsFor = level => SONGS.filter(s => s.from <= clamp(3, 14, Math.round(Number(level) || 8)));

  // ---- a tune that was only built: how much was made of it ---------------------------------------
  /** 0 to 100 for a tune nobody is marking: for trying, for how much there is, for how many
   *  different notes, for a second voice or a drum, and for having listened to it. Never mean. */
  function meter(tune, heard) {
    const count = tune.notes.length + tune.drums.length;
    if (!count) return 0;
    const kinds = new Set(tune.notes.map(n => n[1])).size;
    const voices = new Set(tune.notes.map(n => n[2])).size + (tune.drums.length ? 1 : 0);
    return Math.min(100, 40 + Math.min(25, Math.round(count * 2.5)) + Math.min(15, Math.max(0, kinds - 1) * 5) + (voices >= 2 ? 10 : 0) + (heard ? 10 : 0));
  }

  // ---- Copy Cat: a phrase is played, and built again by ear ---------------------------------------
  // where the notes of a phrase fall, by how many there are (a page of eight steps; sixteen at the top)
  const BEATS = {
    3: [[0, 2, 4]],
    4: [[0, 2, 4, 6]],
    5: [[0, 2, 3, 4, 6], [0, 2, 4, 5, 6], [0, 1, 2, 4, 6]],
    6: [[0, 1, 2, 4, 5, 6], [0, 2, 3, 4, 6, 7], [0, 2, 4, 5, 6, 7]],
    7: [[0, 2, 4, 6, 8, 10, 14], [0, 2, 4, 8, 10, 12, 14], [0, 1, 2, 4, 8, 10, 12], [0, 2, 3, 4, 8, 10, 12]],     // each with a rest in it
    8: [[0, 2, 4, 6, 10, 12, 13, 14], [0, 1, 2, 4, 8, 10, 12, 14], [0, 2, 4, 5, 6, 10, 12, 14]],
  };
  /** How Copy Cat is played at a level: how many notes, how far a note may be from the one
   *  before (in rows), how the phrase is shown ('stay': outlines to fill, lit as they play;
   *  'while': lit only while it plays; 'ear': not at all), and whether the first note is given. */
  function copying(level) {
    const L = clamp(3, 14, Math.round(Number(level) || 8));
    if (L <= 4) return { level: L, count: 3, reach: 1, show: 'stay', given: false, length: 8, tempo: 80, small: true };
    if (L <= 5) return { level: L, count: 4, reach: 1, show: 'stay', given: false, length: 8, tempo: 80, small: true };
    if (L <= 6) return { level: L, count: 4, reach: 2, show: 'while', given: false, length: 8, tempo: 90, small: false };
    if (L <= 8) return { level: L, count: 5, reach: 2, show: 'while', given: false, length: 8, tempo: 90, small: false };
    if (L <= 9) return { level: L, count: 5, reach: 2, show: 'ear', given: true, length: 8, tempo: 100, small: false };
    if (L <= 11) return { level: L, count: 6, reach: 3, show: 'ear', given: true, length: 8, tempo: 100, small: false };
    return { level: L, count: L >= 14 ? 8 : 7, reach: 3, show: 'ear', given: true, length: 16, tempo: 110, small: false, leap: true };
  }
  /** A phrase for a level: { notes: [[step, note]], rows, length, show, given, tempo, voice }.
   *  Every note lies on the sheet it will be built on, and no two at the same step. */
  function phrase(level, rnd) {
    rnd = rnd || Math.random;
    const how = copying(level), rows = shape(how.level).rows.slice(0, 10);
    const pick = n => Math.min(n - 1, Math.floor(rnd() * n));
    const beats = BEATS[how.count][pick(BEATS[how.count].length)];
    const leapAt = how.leap ? 1 + pick(how.count - 1) : -1;          // the note that is far from the one before it
    let row = pick(rows.length);
    const notes = [];
    beats.forEach((step, i) => {
      if (i > 0) {
        let by;
        if (i === leapAt) {
          const far = 4 + pick(3);                                   // a fifth, a sixth or a seventh
          const up = row + far < rows.length, down = row - far >= 0;
          if (up && down) by = rnd() < 0.5 ? far : -far;
          else if (up) by = far;
          else if (down) by = -far;
          else by = row >= rows.length / 2 ? -4 : 4;                 // (of ten rows, a fifth always fits one way)
        } else {
          by = 1 + pick(how.reach);
          if (rnd() < 0.5) by = -by;
          if (!how.small && rnd() < 0.12) by = 0;                    // now and then the same note again
          if (row + by < 0 || row + by >= rows.length) by = -by;
          if (row + by < 0 || row + by >= rows.length) by = 0;
        }
        row += by;
      }
      notes.push([step, rows[row]]);
    });
    return { notes, rows, length: how.length, show: how.show, given: how.given ? notes[0].slice() : null, tempo: how.tempo, voice: 'piano', small: how.small, count: how.count };
  }
  /** What was built against what was played: which squares are right, which are not in the
   *  phrase, and which of the phrase are still to be found. */
  function check(ph, placed) {
    const key = n => n[0] + ':' + n[1];
    const want = new Set(ph.notes.map(key)), have = new Set((placed || []).map(key));
    const hits = ph.notes.filter(n => have.has(key(n)));
    const wrong = (placed || []).filter(n => !want.has(key(n)));
    const missing = ph.notes.filter(n => !have.has(key(n)));
    return { right: !wrong.length && !missing.length, hits, wrong, missing };
  }
  const TRIES = 3;                                  // how often a phrase may be checked before it is shown
  /** The points for a round, out of 100: by the try it came right on, or (given up) by how much was found.
   *  A small player may try as often as it takes, and is never left with nothing. */
  function points(tries, small, found, total) {
    if (tries >= 1 && (small || tries <= TRIES)) return small ? [100, 70, 50][Math.min(tries, 3) - 1] : [100, 70, 40][tries - 1];
    return Math.round(25 * clamp(0, 1, (found || 0) / Math.max(1, total || 1)));
  }
  const score = all => (all.length ? Math.round(all.reduce((sum, p) => sum + p, 0) / all.length) : 0);

  return {
    NAMES, COLORS, LOW, HIGH, BAR, STEPS_MOST, NOTES_MOST, HITS_MOST, TEMPO, TEMPOS, VOICES, VOICE_ORDER, DRUMS, DRUM_ORDER, COVERS, SONGS, TRIES, ROUNDS: 5,
    isNatural, rowOf, letter, nameOf, colorOf, canSharp, freq,
    shape, shows, fitted, widen, blank, plain, copy, same, empty, at, put, take, hit, putHit, takeHit, grow, shrink, columns,
    stepSeconds, ticker, read, song, songsFor, meter, copying, phrase, check, points, score,
  };
})();
window.Tunes = Tunes;
