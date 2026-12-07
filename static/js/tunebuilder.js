// OmniDex QuizDex — Tune Builder: the sheet on the screen, the sound, and Copy Cat.
//
// tunes.js knows what a tune is. This file draws the sheet of squares, lets a finger put notes
// on it, and plays it: a bar sweeps across and every note sounds as the bar reaches it. The
// instruments are made here, out of plain tones (nothing is recorded or fetched): each has a
// mark of its own (a circle, a diamond, a square…), and the colour of a note is its row's.
// The notes of a tune are handed to the sound a little ahead of time, by the sound's own
// clock, so the beat stays even when the screen is busy.
/* global QuizDex, Tunes, SkyDex, SkyDexAudio, getVolume, _esc */
const TuneBuilder = (function () {
  'use strict';
  const T = Tunes;
  const KEEP = 'quiz_tunes';
  const AHEAD = 0.14;                  // seconds of the tune handed to the sound ahead of time
  const LOOK = 25;                     // ms between two looks at the clock
  const LEFT_ALONE = 4 * 60 * 1000;    // a tune nobody touches stops by itself after this long
  const DRUM_INK = '#dfe6ee';
  const PER_LEAF = 12;                 // kept tunes on a page of the list
  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));
  let made = 0;                        // sounds handed to the audio since the page loaded (the checks count them)

  // ---- the sound ---------------------------------------------------------------------------
  /** The instruments and drums of one game, on the page's own audio. Everything goes out
   *  through one tap, so that hush() makes all of it silent at once, notes still to come included. */
  function sounds() {
    let ac = null, out = null, hiss = null, level = -1;
    const loudness = () => 0.9 * (typeof getVolume === 'function' ? getVolume() : 0.85);
    /** Is there sound (the page's sound switch is on and the audio is awake)? Makes the tap if there is none. */
    function ready() {
      try {
        if (typeof SkyDexAudio === 'undefined' || !SkyDexAudio.init()) return false;
        if (ac !== SkyDexAudio.ctx) { ac = SkyDexAudio.ctx; out = null; hiss = null; }
        if (!out) {
          // a sheet with every square filled must not crackle: the loud is pressed down, and room
          // is left above it (measured: nine sounds on every step, at the fastest pace, peak at 0.73 of full)
          const squash = ac.createDynamicsCompressor(), room = ac.createGain();
          room.gain.value = 0.7;
          out = ac.createGain();
          level = loudness();
          out.gain.value = level;
          out.connect(squash);
          squash.connect(room);
          room.connect(ac.destination);
        } else if (Math.abs(loudness() - level) > 0.01) {
          level = loudness();
          out.gain.setTargetAtTime(level, ac.currentTime, 0.05);
        }
        return true;
      } catch (e) { return false; }
    }
    const now = () => (ac ? ac.currentTime : 0);
    function hush() {
      if (!out || !ac) return;
      try {
        out.gain.cancelScheduledValues(ac.currentTime);
        out.gain.setValueAtTime(out.gain.value, ac.currentTime);
        out.gain.linearRampToValueAtTime(0, ac.currentTime + 0.03);
      } catch (e) { try { out.disconnect(); } catch (e2) { /* gone already */ } }
      out = null;                                                 // what was handed over plays into a shut tap
    }
    const swell = (peak, when, attack, decay) => {
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(peak, when + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, when + attack + decay);
      return g;
    };
    const held = (peak, when, attack, long, release) => {
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(peak, when + attack);
      g.gain.setValueAtTime(peak, when + long);
      g.gain.exponentialRampToValueAtTime(0.0001, when + long + release);
      return g;
    };
    const tone = (type, hz, when, until, into) => {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(hz, when);
      o.connect(into);
      o.start(when);
      o.stop(until);
      return o;
    };
    function noise() {
      if (!hiss) {
        hiss = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.4), ac.sampleRate);
        const data = hiss.getChannelData(0);
        let seed = 22222;
        for (let i = 0; i < data.length; i++) { seed = (seed * 16807) % 2147483647; data[i] = seed / 1073741823.5 - 1; }
      }
      const src = ac.createBufferSource();
      src.buffer = hiss;
      return src;
    }
    const voices = {
      // a struck string: bright at first, dying away; high notes die sooner
      piano(hz, when, long, midi) {
        const ring = Math.max(0.5, 1.25 - (midi - T.LOW) * 0.025);
        const g = swell(0.3, when, 0.006, ring), soft = ac.createBiquadFilter(), second = ac.createGain();
        soft.type = 'lowpass';
        soft.frequency.setValueAtTime(Math.min(8000, hz * 7), when);
        second.gain.value = 0.3;
        tone('triangle', hz, when, when + ring + 0.05, g);
        tone('sine', hz * 2, when, when + ring + 0.05, second);
        second.connect(g); g.connect(soft); soft.connect(out);
      },
      // a comb of metal: an octave up, with a glint that is gone at once
      box(hz, when) {
        const g = swell(0.26, when, 0.003, 1.5), glint = swell(0.1, when, 0.002, 0.3);
        tone('sine', hz * 2, when, when + 1.6, g);
        tone('sine', hz * 5.52, when, when + 0.35, glint);
        g.connect(out); glint.connect(out);
      },
      // a square wave, on for most of its step and off again: the robot
      robot(hz, when, long) {
        const on = Math.max(0.09, long * 0.72), g = held(0.12, when, 0.008, on, 0.04), soft = ac.createBiquadFilter();
        soft.type = 'lowpass';
        soft.frequency.value = 2400;
        tone('square', hz, when, when + on + 0.06, soft);
        soft.connect(g); g.connect(out);
      },
      // a wooden bar: a knock and a short round tone
      wood(hz, when) {
        const g = swell(0.42, when, 0.003, 0.34), knock = swell(0.12, when, 0.001, 0.05);
        tone('sine', hz, when, when + 0.4, g);
        tone('sine', hz * 4, when, when + 0.07, knock);
        g.connect(out); knock.connect(out);
      },
      // breath: it comes in softly, holds for its step, and wavers a little
      flute(hz, when, long) {
        const on = Math.max(0.2, long * 0.95), g = held(0.24, when, 0.05, on, 0.1), air = ac.createGain();
        const o = tone('sine', hz, when, when + on + 0.15, g), waver = ac.createOscillator(), depth = ac.createGain();
        air.gain.value = 0.18;
        tone('triangle', hz * 2, when, when + on + 0.15, air);
        air.connect(g);
        waver.frequency.value = 5;
        depth.gain.value = hz * 0.006;
        waver.connect(depth); depth.connect(o.frequency);
        waver.start(when); waver.stop(when + on + 0.15);
        g.connect(out);
      },
      // a plucked string: all its brightness at the pluck, then it dulls
      pluck(hz, when) {
        const g = swell(0.3, when, 0.003, 0.75), bite = ac.createBiquadFilter();
        bite.type = 'lowpass';
        bite.Q.value = 2;
        bite.frequency.setValueAtTime(Math.min(10000, hz * 9), when);
        bite.frequency.exponentialRampToValueAtTime(hz * 1.4, when + 0.28);
        tone('sawtooth', hz, when, when + 0.85, bite);
        bite.connect(g); g.connect(out);
      },
    };
    const drums = {
      boom(when) {
        const g = swell(0.85, when, 0.004, 0.28), o = ac.createOscillator();
        o.frequency.setValueAtTime(150, when);
        o.frequency.exponentialRampToValueAtTime(46, when + 0.12);
        o.connect(g); g.connect(out);
        o.start(when); o.stop(when + 0.32);
      },
      tick(when) {
        const g = swell(0.3, when, 0.001, 0.05), thin = ac.createBiquadFilter(), src = noise();
        thin.type = 'highpass';
        thin.frequency.value = 7000;
        src.connect(thin); thin.connect(g); g.connect(out);
        src.start(when); src.stop(when + 0.08);
      },
      clap(when) {
        const g = ac.createGain(), band = ac.createBiquadFilter(), src = noise();
        band.type = 'bandpass';
        band.frequency.value = 1500;
        band.Q.value = 0.8;
        [0, 0.011, 0.022].forEach(at => {                      // three hands, a moment apart
          g.gain.setValueAtTime(0.02, when + at);
          g.gain.exponentialRampToValueAtTime(0.75, when + at + 0.002);
          g.gain.exponentialRampToValueAtTime(0.09, when + at + 0.01);
        });
        g.gain.exponentialRampToValueAtTime(0.0001, when + 0.2);
        src.connect(band); band.connect(g); g.connect(out);
        src.start(when); src.stop(when + 0.22);
      },
    };
    function note(voice, midi, when, long) {
      if (!out || !voices[voice]) return;
      made += 1;
      try { voices[voice](T.freq(midi), Math.max(when, ac.currentTime), long, midi); } catch (e) { /* a game is never stopped by its sounds */ }
    }
    function drum(kind, when) {
      if (!out || !drums[kind]) return;
      made += 1;
      try { drums[kind](Math.max(when, ac.currentTime)); } catch (e) { /* as above */ }
    }
    return { ready, now, hush, note, drum };
  }

  // ---- the marks -----------------------------------------------------------------------------
  /** The outline of an instrument's mark, about r in every direction around (x, y). */
  function mark(pen, kind, x, y, r) {
    pen.beginPath();
    if (kind === 'diamond') {
      pen.moveTo(x, y - r * 1.2); pen.lineTo(x + r, y); pen.lineTo(x, y + r * 1.2); pen.lineTo(x - r, y);
    } else if (kind === 'square') {
      const a = r * 0.9, c = r * 0.28;
      pen.moveTo(x - a + c, y - a);
      pen.arcTo(x + a, y - a, x + a, y + a, c); pen.arcTo(x + a, y + a, x - a, y + a, c);
      pen.arcTo(x - a, y + a, x - a, y - a, c); pen.arcTo(x - a, y - a, x + a, y - a, c);
    } else if (kind === 'triangle') {
      pen.moveTo(x, y - r * 1.1); pen.lineTo(x + r * 1.08, y + r * 0.82); pen.lineTo(x - r * 1.08, y + r * 0.82);
    } else if (kind === 'hexagon') {
      for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i; pen[i ? 'lineTo' : 'moveTo'](x + r * 1.08 * Math.cos(a), y + r * 1.08 * Math.sin(a)); }
    } else if (kind === 'plus') {
      const a = r * 0.4, b = r * 1.08;
      [[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]]
        .forEach((p, i) => pen[i ? 'lineTo' : 'moveTo'](x + p[0], y + p[1]));
    } else {
      pen.arc(x, y, r, 0, Math.PI * 2);
    }
    pen.closePath();
  }
  /** A drum's own mark: a boom is a big dot, a tick a small ring, a clap two bars. */
  function beat(pen, kind, x, y, r, ink) {
    pen.fillStyle = ink; pen.strokeStyle = ink;
    if (kind === 'boom') { pen.beginPath(); pen.arc(x, y, r, 0, Math.PI * 2); pen.fill(); return; }
    if (kind === 'tick') { pen.lineWidth = Math.max(2, r * 0.3); pen.beginPath(); pen.arc(x, y, r * 0.55, 0, Math.PI * 2); pen.stroke(); return; }
    const wide = r * 0.5, tall = r * 1.7;
    pen.fillRect(x - wide * 1.4, y - tall / 2, wide, tall);
    pen.fillRect(x + wide * 0.4, y - tall / 2, wide, tall);
  }

  // ---- the sheet -------------------------------------------------------------------------------
  // A view is what the sheet shows: { rows (notes, low to high), drums, per, from (first step
  // on the page), notes, hits, head ({ step, part }: where the bar is), taps (squares just
  // touched), and for Copy Cat: wanted (outlines), lit (sounding now), rings, locked }.
  function layout(view, w, h) {
    const lines = view.rows.slice().reverse().map(midi => ({ midi })).concat(view.drums.map(drum => ({ drum })));
    const gut = clamp(30, 46, w * 0.065);
    return { lines, gut, rh: h / lines.length, cw: (w - gut) / view.per };
  }
  function paint(pen, w, h, view, now) {
    const { lines, gut, rh, cw } = layout(view, w, h);
    const r = Math.min(cw, rh) * 0.37;
    pen.clearRect(0, 0, w, h);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    lines.forEach((line, i) => {
      const y = i * rh;
      if (line.midi !== undefined) {
        const ink = T.colorOf(line.midi);
        pen.globalAlpha = T.letter(line.midi) === 'C' ? 0.22 : 0.12;
        pen.fillStyle = ink;
        pen.fillRect(gut, y, w - gut, rh);
        pen.globalAlpha = 1;
        pen.fillRect(0, y, gut, rh);
        pen.fillStyle = '#10141b';
        pen.font = `800 ${Math.round(Math.min(gut * 0.5, rh * 0.62))}px system-ui, sans-serif`;
        pen.fillText(T.letter(line.midi), gut / 2, y + rh / 2 + 1);
      } else {
        pen.fillStyle = '#171c25';
        pen.fillRect(gut, y, w - gut, rh);
        pen.fillStyle = '#2a3140';
        pen.fillRect(0, y, gut, rh);
        beat(pen, line.drum, gut / 2, y + rh / 2, Math.min(gut, rh) * 0.3, DRUM_INK);
      }
    });
    // the lines between the squares: a bar is plainest, then half a bar, a beat, a step
    for (let i = 1; i < lines.length; i++) {
      const first = lines[i].drum !== undefined && lines[i - 1].midi !== undefined;
      pen.fillStyle = first ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.1)';
      pen.fillRect(0, Math.round(i * rh) - (first ? 1 : 0), w, first ? 2 : 1);
    }
    for (let c = 0; c <= view.per; c++) {
      const step = view.from + c;
      const [ink, wide] = step % 8 === 0 ? ['rgba(255,255,255,0.6)', 2] : (step % 4 === 0 ? ['rgba(255,255,255,0.3)', 1.5] : (step % 2 === 0 ? ['rgba(255,255,255,0.17)', 1] : ['rgba(255,255,255,0.07)', 1]));
      pen.fillStyle = ink;
      pen.fillRect(Math.min(w - wide, gut + c * cw - wide / 2), 0, wide, h);
    }
    const spot = (step, midi) => {
      const c = step - view.from, i = lines.findIndex(l => l.midi === T.rowOf(midi));
      return c < 0 || c >= view.per || i < 0 ? null : [gut + (c + 0.5) * cw, (i + 0.5) * rh];
    };
    // where the bar is: its square is lit, and a line runs through where it is this instant
    const head = view.head && view.head.step >= view.from && view.head.step < view.from + view.per ? view.head : null;
    if (head) {
      pen.fillStyle = 'rgba(255,255,255,0.1)';
      pen.fillRect(gut + (head.step - view.from) * cw, 0, cw, h);
    }
    // Copy Cat: the squares to fill, as dotted outlines
    (view.wanted || []).forEach(n => {
      const at = spot(n[0], n[1]);
      if (!at) return;
      pen.save();
      pen.setLineDash([r * 0.42, r * 0.34]);
      pen.lineWidth = Math.max(2, r * 0.16);
      pen.strokeStyle = 'rgba(255,255,255,0.8)';
      mark(pen, 'circle', at[0], at[1], r);
      pen.stroke();
      pen.restore();
    });
    const pop = (step, key) => {
      let grow = 1;
      if (head && head.step === step) grow += 0.3 * (1 - head.part);
      const tap = view.taps && view.taps.get(key);
      if (tap) grow += 0.35 * Math.max(0, 1 - (now - tap) / 180);
      return grow;
    };
    view.notes.forEach(n => {
      const at = spot(n[0], n[1]);
      if (!at) return;
      const key = n[0] + ':' + T.rowOf(n[1]), big = r * pop(n[0], key);
      mark(pen, (T.VOICES[n[2]] || T.VOICES.piano).mark, at[0], at[1], big);
      pen.fillStyle = T.colorOf(n[1]);
      pen.fill();
      pen.lineWidth = Math.max(1.5, r * 0.14);
      pen.strokeStyle = 'rgba(8,10,14,0.9)';
      pen.stroke();
      if (!T.isNatural(n[1])) {                               // a sharp wears its sign
        pen.fillStyle = '#10141b';
        pen.font = `900 ${Math.round(big * 1.3)}px system-ui, sans-serif`;
        pen.fillText('♯', at[0], at[1] + big * 0.06);
      }
      const ring = view.rings && view.rings.get(key);
      if (ring || (view.locked && view.locked[0] === n[0] && view.locked[1] === n[1])) {
        pen.lineWidth = Math.max(3, r * 0.2);
        pen.strokeStyle = ring === 'wrong' ? '#ff6b6b' : (ring === 'right' ? '#4ade80' : '#ffffff');
        pen.beginPath();
        pen.arc(at[0], at[1], r * 1.38, 0, Math.PI * 2);
        pen.stroke();
      }
    });
    // Copy Cat: a note of the phrase as it sounds
    (view.lit || []).forEach(n => {
      const at = spot(n[0], n[1]);
      if (!at) return;
      pen.save();
      pen.shadowColor = '#fff';
      pen.shadowBlur = r * 0.9;
      mark(pen, 'circle', at[0], at[1], r * 1.2);
      pen.fillStyle = T.colorOf(n[1]);
      pen.fill();
      pen.restore();
    });
    view.hits.forEach(d => {
      const c = d[0] - view.from, i = lines.findIndex(l => l.drum === d[1]);
      if (c < 0 || c >= view.per || i < 0) return;
      beat(pen, d[1], gut + (c + 0.5) * cw, (i + 0.5) * rh, r * pop(d[0], d[0] + ':' + d[1]), DRUM_INK);
    });
    if (head) {
      pen.fillStyle = '#ffcb05';
      pen.fillRect(gut + (head.step - view.from + head.part) * cw - 1.5, 0, 3, h);
    }
  }

  const day = at => { try { return new Date(at * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); } catch (e) { return ''; } };
  /** Is something else of the house playing in this page (the radio, the tower, a music service)? */
  function otherSound() {
    try {
      if ([...document.querySelectorAll('audio')].some(a => !a.paused && a.currentSrc)) return true;
      return (window.SkyDexPlayers || []).some(p => p.playing && p.playing());
    } catch (e) { return false; }
  }

  QuizDex.register({
    id: 'tunes', title: 'Tune Builder', icon: '🎹', subject: 'world', min: 3, max: 14, steps: [3, 6, 9, 12],
    blurb: 'Put notes on a sheet and press Play. Old tunes to change, your own to keep, and Copy Cat.',
    start(ctx) {
      const own = T.shape(ctx.level);                    // the sheet this level has
      const who = ctx.player || 'somebody';
      let kept = {};
      try { kept = JSON.parse(localStorage.getItem(KEEP) || '{}'); } catch (e) { kept = {}; }
      if (!kept || typeof kept !== 'object' || Array.isArray(kept)) kept = {};
      const mine = kept[who] = kept[who] && typeof kept[who] === 'object' ? kept[who] : {};
      const save = () => { try { localStorage.setItem(KEEP, JSON.stringify(kept)); } catch (e) { /* this time only */ } };

      const sound = sounds();
      let tune = T.fitted(T.plain(mine.tune) || T.blank(), own) || T.blank();
      let sh = T.widen(own, tune);
      let voice = own.voices.includes(mine.voice) ? mine.voice : own.voices[0];
      let page = 0, sharp = false, undo = [], heard = false, toldOther = false, nudged = false;
      let mode = 'build', quiz = null, playing = null, listed = false;
      let gone = false, frame = 0, finger = null, stroke = null, touched = Date.now(), dirty = true, watcher = null;
      let root = null, canvas = null, pen = null, sheet = null, say = null, list = null;
      const taps = new Map(), timers = new Set();
      const later = (ms, fn) => { const id = setTimeout(() => { timers.delete(id); if (!gone) fn(); }, ms); timers.add(id); return id; };

      ctx.ahead(['Tap a square to put a note. Then press Play!', 'Now press Play!', 'Listen!', 'Now you. Tap the squares with the dots around them.',
        'Not there. Tap a square with dots around it.', 'You did it!', 'A new page. Your first page is still there.']);

      /** A line for the player: written, and (for a small player, when no tune is playing) said. */
      const tell = (text, aloud) => {
        if (say) say.textContent = text;
        if (aloud && own.small && !playing && !(quiz && quiz.hearing)) ctx.say(text);
      };

      // ---- playing: the clock is asked, a little ahead, which steps are due ----
      const clock = () => (playing && playing.loud ? sound.now() : performance.now() / 1000);
      const look = () => {
        if (!playing) return;
        if (gone || !root || !document.body.contains(root) || !ctx.alive()) { stop(); return; }
        if (Date.now() - touched > LEFT_ALONE) { stop(); tell('The tune stopped by itself. Press Play to hear it again.'); return; }
        const loud = playing.loud && sound.ready();
        if (playing.loud && !loud) sound.hush();              // the page's sound was switched off meanwhile
        const now = clock(), long = T.stepSeconds(tune.tempo);
        playing.tick.due(now + AHEAD).forEach(([count, when]) => {
          const step = (playing.from + count) % tune.length;
          if (loud && when > now - 0.06) {                    // (a look that came late does not play what was missed in a heap)
            const col = playing.cols[step] || { notes: [], drums: [] };
            col.notes.forEach(n => sound.note(n[1], n[0], when, long));
            col.drums.forEach(d => sound.drum(d, when));
          }
          playing.marks.push({ step, when });
        });
        while (playing.marks.length > 2 && playing.marks[1].when <= now) playing.marks.shift();
      };
      const stop = quiet => {
        if (!playing) return;
        clearInterval(playing.timer);
        playing = null;
        sound.hush();
        dirty = true;
        if (!quiet) keys();
      };
      const play = from => {
        stop(true);
        try { if (window.Speak) window.Speak.stop(); } catch (e) { /* no voice */ }
        const loud = sound.ready();
        playing = { loud, from: from || 0, marks: [], cols: T.columns(tune), timer: 0, tick: null };
        playing.tick = T.ticker(clock() + 0.08, tune.tempo);
        playing.timer = setInterval(look, LOOK);
        heard = true;
        touched = Date.now();
        look();
        keys();
        if (!loud) tell('The sound is switched off: the speaker at the top switches it on.');
        else if (!toldOther && otherSound()) { toldOther = true; tell('The radio is playing as well: your tune plays over it.'); }
        else tell('');
      };
      /** Where the bar is now: { step, part (how far through the step) }, or null. */
      const head = () => {
        if (!playing || !playing.marks.length) return null;
        const now = clock();
        let at = null;
        playing.marks.forEach(m => { if (m.when <= now) at = m; });
        if (!at) return null;
        return { step: at.step, part: clamp(0, 0.999, (now - at.when) / T.stepSeconds(tune.tempo)) };
      };

      // ---- the sheet on the screen ----
      const wide = () => (sheet ? sheet.clientWidth : 0), tall = () => (sheet ? sheet.clientHeight : 0);
      const size = () => {
        if (!canvas || !sheet) return;
        const ratio = clamp(1.5, 3, window.devicePixelRatio || 2);
        const w = Math.max(1, Math.round(wide() * ratio)), h = Math.max(1, Math.round(tall() * ratio));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        dirty = true;
      };
      const view = () => {
        if (mode === 'copy' && quiz && quiz.ph) {
          const ph = quiz.ph, hearing = quiz.hearing, now = sound.now();
          let bar = null, lit = [];
          if (hearing) {
            const at = (hearing.loud ? now : performance.now() / 1000) - hearing.from;
            const step = Math.floor(at / hearing.long);
            if (at >= 0 && step < ph.length) bar = { step, part: clamp(0, 0.999, at / hearing.long - step) };
            if (ph.show !== 'ear') lit = ph.notes.filter(n => at >= n[0] * hearing.long && at < (n[0] + 1.6) * hearing.long);
          }
          const rings = new Map(quiz.rings);
          quiz.misses.forEach(n => rings.set(n[0] + ':' + n[1], 'wrong'));       // a square that was not it, for a moment
          return {
            rows: ph.rows, drums: [], per: ph.length, from: 0, notes: quiz.placed.concat(quiz.misses).map(n => [n[0], n[1], ph.voice]), hits: [], head: bar, taps,
            wanted: ph.show === 'stay' || quiz.shown ? ph.notes.filter(n => !quiz.placed.some(p => p[0] === n[0] && p[1] === n[1])) : [],
            lit, rings, locked: ph.given,
          };
        }
        const from = page * sh.per;
        return { rows: sh.rows, drums: sh.drums, per: sh.per, from, notes: tune.notes, hits: tune.drums, head: head(), taps };
      };
      const loop = () => {
        if (gone || !root || !document.body.contains(root)) return;
        const now = performance.now();
        if (mode === 'build' && playing && finger === null) {
          const at = head();
          if (at) {
            const on = Math.floor(at.step / sh.per);
            if (on !== page && on < pages()) { page = on; tabs(); }
          }
        }
        taps.forEach((at, key) => { if (now - at > 200) taps.delete(key); });
        if (pen && (dirty || playing || taps.size || (quiz && quiz.hearing))) {
          dirty = false;
          const w = wide(), h = tall();
          if (w > 0 && h > 0) {
            pen.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
            paint(pen, w, h, view(), now);
          }
        }
        frame = requestAnimationFrame(loop);
      };
      const cellAt = event => {
        const b = canvas.getBoundingClientRect(), w = wide(), h = tall(), v = view();
        const x = (event.clientX - b.left) / b.width * w, y = (event.clientY - b.top) / b.height * h;
        const g = layout(v, w, h);
        return { line: g.lines[clamp(0, g.lines.length - 1, Math.floor(y / g.rh))], col: x < g.gut ? -1 : clamp(0, v.per - 1, Math.floor((x - g.gut) / g.cw)) };
      };

      // ---- building: a finger on the sheet ----
      const pages = () => Math.max(1, Math.ceil(tune.length / sh.per));
      const pitch = row => (sharp && T.canSharp(row) ? row + 1 : row);
      const changed = () => {
        mine.tune = T.copy(tune);
        mine.voice = voice;
        save();
        if (playing) playing.cols = T.columns(tune);
        dirty = true;
      };
      const touch = c => {
        const key = c.col + ':' + (c.line.midi !== undefined ? c.line.midi : c.line.drum);
        if (stroke.last === key) return;
        stroke.last = key;
        const loud = sound.ready(), when = sound.now() + 0.005, long = T.stepSeconds(tune.tempo);
        if (c.col < 0) {                                       // the edge of a row: what that row sounds like
          if (stroke.way === null) stroke.way = 'hear';
          if (stroke.way === 'hear' && loud) { if (c.line.midi !== undefined) sound.note(voice, pitch(c.line.midi), when, long); else sound.drum(c.line.drum, when); }
          return;
        }
        if (stroke.way === 'hear') return;
        const step = page * sh.per + c.col;
        if (c.line.midi !== undefined) {
          const there = T.at(tune, step, c.line.midi);
          if (stroke.way === null) stroke.way = there ? 'take' : 'put';
          if (stroke.way === 'put' && !there) {
            const midi = pitch(c.line.midi);
            if (!T.put(tune, step, midi, voice)) { tell('The sheet is full.'); return; }
            taps.set(step + ':' + c.line.midi, performance.now());
            if (loud) sound.note(voice, midi, when, long);
            stroke.did = true;
          } else if (stroke.way === 'take' && there) { T.take(tune, step, c.line.midi); stroke.did = true; }
        } else {
          const there = T.hit(tune, step, c.line.drum);
          if (stroke.way === null) stroke.way = there ? 'take' : 'put';
          if (stroke.way === 'put' && !there) {
            if (!T.putHit(tune, step, c.line.drum)) { tell('The sheet is full.'); return; }
            taps.set(step + ':' + c.line.drum, performance.now());
            if (loud) sound.drum(c.line.drum, when);
            stroke.did = true;
          } else if (stroke.way === 'take' && there) { T.takeHit(tune, step, c.line.drum); stroke.did = true; }
        }
        if (stroke.did) changed();
      };
      const down = event => {
        if (finger !== null || listed) return;                 // one finger writes at a time
        event.preventDefault();
        touched = Date.now();
        if (mode === 'copy') return copyTap(cellAt(event));    // a tap, not a stroke: a phrase is built square by square
        finger = event.pointerId;
        try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not held */ }
        stroke = { way: null, last: null, did: false, before: T.copy(tune) };
        touch(cellAt(event));
      };
      const move = event => {
        if (finger !== event.pointerId || !stroke) return;
        event.preventDefault();
        touch(cellAt(event));
      };
      const up = event => {
        if (finger !== event.pointerId) return;
        finger = null;
        if (stroke && stroke.did) {
          undo.push(stroke.before);
          if (undo.length > 40) undo.shift();
          keys();
          if (!nudged && !playing && own.small && stroke.way === 'put') { nudged = true; tell('Now press Play!', true); }
          else if (say && !playing) say.textContent = '';
        }
        stroke = null;
      };

      // ---- the rows of buttons ----
      const tabs = () => {
        const el = root && root.querySelector('.qg-tunes-pages');
        if (!el) return;
        const n = pages(), room = tune.length + sh.per <= Math.min(T.STEPS_MOST, sh.pages * sh.per);
        const spare = !own.small && n > 1 && !tune.notes.some(x => x[0] >= tune.length - sh.per) && !tune.drums.some(x => x[0] >= tune.length - sh.per);
        el.innerHTML = (n > 1 || room ? Array.from({ length: n }, (_, i) => `<button type="button" class="qg-tunes-page ${i === page ? 'on' : ''}" data-page="${i}" aria-label="Page ${i + 1}">${i + 1}</button>`).join('') : '') +
          (room ? '<button type="button" class="qg-tunes-page more" data-page="more" aria-label="One more page">＋</button>' : '') +
          (spare ? '<button type="button" class="qg-tunes-page more" data-page="less" aria-label="Take the last page away">−</button>' : '');
        el.querySelectorAll('[data-page]').forEach(b => b.addEventListener('click', () => {
          touched = Date.now();
          const to = b.dataset.page;
          if (to === 'more') {
            undo.push(T.copy(tune));
            if (T.grow(tune, sh)) { page = pages() - 1; changed(); tell('A new page. Your first page is still there.', true); } else undo.pop();
          } else if (to === 'less') {
            undo.push(T.copy(tune));
            if (T.shrink(tune, sh)) { page = Math.min(page, pages() - 1); changed(); } else undo.pop();
          } else {
            page = clamp(0, pages() - 1, Number(to));
            if (playing) play(page * sh.per);                  // the bar goes to the page that was asked for
          }
          tabs(); keys();
          dirty = true;
        }));
      };
      const keys = () => {
        if (!root || mode !== 'build') return;
        const go = root.querySelector('[data-do="play"]');
        if (go) { go.textContent = playing ? '■ Stop' : '▶ Play'; go.classList.toggle('on', !!playing); }
        const back = root.querySelector('[data-do="undo"]');
        if (back) back.disabled = !undo.length;
        root.querySelectorAll('[data-voice]').forEach(b => b.classList.toggle('on', b.dataset.voice === voice));
        root.querySelectorAll('[data-tempo]').forEach(b => b.classList.toggle('on', Number(b.dataset.tempo) === tune.tempo));
        const pace = root.querySelector('.qg-tunes-pace b');
        if (pace) pace.textContent = String(tune.tempo);
        const key = root.querySelector('[data-do="sharp"]');
        if (key) { key.classList.toggle('on', sharp); key.setAttribute('aria-pressed', String(sharp)); }
      };
      const setTempo = to => {
        tune.tempo = clamp(T.TEMPO[0], T.TEMPO[1], Math.round(to));
        if (playing) playing.tick.pace(tune.tempo);
        changed(); keys();
      };
      /** Another tune comes onto the sheet; the one that was there can be had back with Undo. */
      const load = (other, words) => {
        const got = T.fitted(T.plain(other), own);
        if (!got) return;
        stop(true);
        undo.push(T.copy(tune));
        tune = got;
        sh = T.widen(own, tune);
        page = 0;
        changed(); tabs(); keys();
        tell(words);
      };

      // ---- the songbook, and the tunes the household has kept ----
      const shut = () => { listed = false; if (list) { list.hidden = true; list.innerHTML = ''; } };
      const showSongs = async (which, leaf) => {
        listed = true;
        stop();
        list.hidden = false;
        const head_ = `<div class="qg-tunes-choice" role="tablist">
            <button type="button" class="qg-again ${which === 'book' ? 'on' : ''}" data-list="book" role="tab">📖 The songbook</button>
            <button type="button" class="qg-again ${which === 'ours' ? 'on' : ''}" data-list="ours" role="tab">🏠 Our tunes</button></div>`;
        const foot = '<button type="button" class="qg-again" data-shut="">Back to my tune</button>';
        const wire = () => {
          list.querySelectorAll('[data-list]').forEach(b => b.addEventListener('click', () => showSongs(b.dataset.list, 0)));
          list.querySelector('[data-shut]').addEventListener('click', shut);
        };
        if (which === 'book') {
          list.innerHTML = head_ + `<div class="qg-tunes-songs">${T.songsFor(ctx.level).map(s => {
            const made_ = T.song(s.id);
            return `<button type="button" data-song="${s.id}"><span aria-hidden="true">${_esc(s.picture)}</span><b>${_esc(s.title)}</b><small>${made_.length / T.BAR} bars</small></button>`;
          }).join('')}</div>` + foot;
          wire();
          list.querySelectorAll('[data-song]').forEach(b => b.addEventListener('click', () => {
            const s = T.SONGS.find(one => one.id === b.dataset.song);
            shut();
            load(T.song(s.id), `${s.picture} ${s.title}. Press Play! Undo brings your own tune back.`);
            if (own.small) ctx.say('Now press Play!');
          }));
          return;
        }
        list.innerHTML = head_ + '<div class="qg-tunes-ours"><p>Looking…</p></div>' + foot;
        wire();
        let all = null;
        try { all = (await (await fetch('/api/tunes')).json()).tunes; } catch (e) { all = null; }
        if (gone || !listed || !list.querySelector('.qg-tunes-ours')) return;
        const box = list.querySelector('.qg-tunes-ours');
        if (!Array.isArray(all)) { box.innerHTML = '<p>The kept tunes cannot be reached just now.</p>'; return; }
        // what comes back is looked at again before any of it is drawn or played
        const good = all.map(one => ({ one, tune: T.plain(one && one.tune) })).filter(x => x.tune && typeof x.one.name === 'string' && typeof x.one.cover === 'string' && x.one.cover.length <= 16);
        if (!good.length) { box.innerHTML = '<p>No tunes kept yet. Build one, press Keep, and it is here for everybody.</p>'; return; }
        const leaves = Math.ceil(good.length / PER_LEAF);
        leaf = clamp(0, leaves - 1, leaf || 0);
        box.innerHTML = `<div class="qg-tunes-kept">${good.slice(leaf * PER_LEAF, leaf * PER_LEAF + PER_LEAF).map((x, i) =>
          `<button type="button" data-kept="${leaf * PER_LEAF + i}"><span aria-hidden="true">${_esc(x.one.cover)}</span><b>${_esc(x.one.name)}</b><small>${day(x.one.at)} · ${x.tune.length / T.BAR} bars</small></button>`).join('')}</div>` +
          (leaves > 1 ? `<div class="qg-tunes-leaves"><button type="button" class="qg-again" data-leaf="-1" ${leaf > 0 ? '' : 'disabled'}>‹ Newer</button><span>${leaf + 1} of ${leaves}</span><button type="button" class="qg-again" data-leaf="1" ${leaf < leaves - 1 ? '' : 'disabled'}>Older ›</button></div>` : '');
        box.querySelectorAll('[data-kept]').forEach(b => b.addEventListener('click', () => {
          const x = good[Number(b.dataset.kept)];
          shut();
          load(x.tune, `${x.one.cover} A tune by ${x.one.name}. Press Play! Undo brings your own tune back.`);
        }));
        box.querySelectorAll('[data-leaf]').forEach(b => b.addEventListener('click', () => showSongs('ours', leaf + Number(b.dataset.leaf))));
      };
      const showKeep = () => {
        if (T.empty(tune)) { tell('There is nothing on the sheet yet. Tap a square to put a note.', true); return; }
        listed = true;
        stop();
        list.hidden = false;
        list.innerHTML = `<div class="qg-tunes-cover"><b>Pick a picture for your tune</b>
            <div class="qg-tunes-covers">${T.COVERS.map(c => `<button type="button" data-cover="${_esc(c)}">${_esc(c)}</button>`).join('')}</div></div>
          <button type="button" class="qg-again" data-shut="">Back to my tune</button>`;
        list.querySelector('[data-shut]').addEventListener('click', shut);
        list.querySelectorAll('[data-cover]').forEach(b => b.addEventListener('click', async () => {
          const cover = b.dataset.cover;
          list.querySelectorAll('[data-cover]').forEach(o => { o.disabled = true; });
          let said = null;
          try {
            said = await (await fetch('/api/tunes/keep', { method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name: ctx.player, cover, tune: T.copy(tune) }) })).json();
          } catch (e) { said = null; }
          if (gone) return;
          shut();
          if (said && said.ok) { ctx.sound(true); tell(`${cover} Kept! It is under Songs, in Our tunes.`); }
          else tell(said ? 'Tap your name on the games page first, then Keep.' : 'It could not be kept just now. Try again in a moment.');
        }));
      };

      // ---- the builder's screen ----
      const build = () => {
        mode = 'build';
        quiz = null;
        shut();
        const tempo = own.small
          ? `<span class="qg-tunes-pace" role="group" aria-label="How fast">${[['🐢', 'Slow'], ['🐇', 'Quick'], ['🚀', 'Very fast']].map(([sign, name], i) =>
            `<button type="button" class="qg-tunes-page" data-tempo="${T.TEMPOS[i]}" aria-label="${name}">${sign}</button>`).join('')}</span>`
          : `<span class="qg-tunes-pace" role="group" aria-label="How fast, in beats a minute">
              <button type="button" class="qg-tunes-page" data-pace="-10" aria-label="Slower">&minus;</button><b></b><button type="button" class="qg-tunes-page" data-pace="10" aria-label="Faster">+</button></span>`;
        ctx.stage.innerHTML = `
          <div class="qg-round qg-tunes ${own.small ? 'small' : ''}">
            <div class="qg-tunes-top">
              <button type="button" class="qg-again" data-do="songs">📖 Songs</button>
              <span class="qg-tunes-pages" role="group" aria-label="The pages of the tune"></span>
            </div>
            <div class="qg-tunes-sheet"><canvas class="qg-canvas" aria-label="The sheet: tap a square to put a note there, tap a note to take it away"></canvas>
              <div class="qg-tunes-list" hidden></div></div>
            <div class="qg-tunes-voices">
              <span class="qg-tunes-marks" role="group" aria-label="The instrument">${own.voices.map(v =>
                `<button type="button" class="qg-tunes-voice" data-voice="${v}" aria-label="${_esc(T.VOICES[v].name)}"><canvas width="68" height="68" aria-hidden="true"></canvas><small>${_esc(T.VOICES[v].name)}</small></button>`).join('')}
                ${own.sharps ? '<button type="button" class="qg-tunes-voice key" data-do="sharp" aria-pressed="false" aria-label="Sharp: the black key above the note">♯</button>' : ''}</span>
              ${tempo}
            </div>
            <div class="qg-tunes-keys">
              <button type="button" class="quiz-big" data-do="play">▶ Play</button>
              <button type="button" class="qg-again" data-do="undo">↶ Undo</button>
              <button type="button" class="qg-clear" data-do="clear">Start over</button>
              <button type="button" class="qg-again" data-do="keep">💾 Keep</button>
              <button type="button" class="qg-watch" data-do="copy">🎯 Copy Cat</button>
            </div>
            <div class="qg-foot"><div class="qg-say" aria-live="polite"></div><button type="button" class="qg-skip" data-do="done">I am done</button></div>
          </div>`;
        wireSheet();
        root.querySelectorAll('[data-voice]').forEach(b => {
          const c = b.querySelector('canvas').getContext('2d');
          mark(c, T.VOICES[b.dataset.voice].mark, 34, 34, 21);
          c.fillStyle = '#e8edf3';
          c.fill();
          b.addEventListener('click', () => {
            touched = Date.now();
            voice = b.dataset.voice;
            if (sound.ready() && !playing) sound.note(voice, 67, sound.now() + 0.005, 0.3);
            changed(); keys();
            if (!playing) tell(T.VOICES[voice].name);
          });
        });
        root.querySelectorAll('[data-tempo]').forEach(b => b.addEventListener('click', () => { touched = Date.now(); setTempo(Number(b.dataset.tempo)); }));
        root.querySelectorAll('[data-pace]').forEach(b => b.addEventListener('click', () => { touched = Date.now(); setTempo(Math.round(tune.tempo / 10) * 10 + Number(b.dataset.pace)); }));
        const act = {
          songs: () => showSongs('book', 0),
          play: () => { if (playing) { stop(); tell(''); } else { shut(); play(page * sh.per); } },
          undo: () => {
            if (!undo.length) return;
            tune = undo.pop();
            sh = T.widen(own, tune);
            page = clamp(0, pages() - 1, page);
            changed(); tabs(); keys();
          },
          clear: () => {
            undo.push(T.copy(tune));
            const pace = tune.tempo;
            stop(true);
            tune = T.fitted(T.blank(), own);
            tune.tempo = pace;
            sh = T.widen(own, tune);
            page = 0;
            changed(); tabs(); keys();
            tell('An empty sheet. Undo brings the tune back.');
          },
          keep: showKeep,
          sharp: () => { sharp = !sharp; keys(); tell(sharp ? 'Sharp is on: a note goes half a step higher (the black key). Tap ♯ again for plain notes.' : ''); },
          copy: startCopy,
          done: () => finish(T.meter(tune, heard)),
        };
        root.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => { touched = Date.now(); act[b.dataset.do](); }));
        tabs(); keys();
      };
      /** What both screens share: the sheet and its canvas, the line of words, a finger on the sheet. */
      const wireSheet = () => {
        root = ctx.stage.querySelector('.qg-tunes');
        sheet = root.querySelector('.qg-tunes-sheet');
        canvas = sheet.querySelector('canvas');
        pen = canvas.getContext('2d');
        say = root.querySelector('.qg-say');
        list = root.querySelector('.qg-tunes-list');
        canvas.addEventListener('pointerdown', down);
        canvas.addEventListener('pointermove', move);
        canvas.addEventListener('pointerup', up);
        canvas.addEventListener('pointercancel', up);
        if (watcher) watcher.disconnect();
        if (typeof ResizeObserver === 'function') { watcher = new ResizeObserver(size); watcher.observe(sheet); }
        size();
      };

      // ---- Copy Cat: a phrase is played, the player builds it ----
      const copyKeys = () => {
        if (!root || mode !== 'copy' || !quiz) return;
        const dots = root.querySelector('.qg-tunes-round');
        if (dots) dots.innerHTML = ctx.head(Math.min(quiz.round, T.ROUNDS), T.ROUNDS, quiz.stars);
        const busy = !!quiz.hearing || quiz.done || !quiz.ph;
        const again = root.querySelector('[data-do="hear"]'), mark_ = root.querySelector('[data-do="check"]');
        if (again) again.disabled = busy;
        if (mark_) mark_.disabled = busy || quiz.placed.length <= (quiz.ph.given ? 1 : 0);
      };
      /** The phrase is played once, on the sound's own clock; the sheet shows it as the level allows. */
      const hear = (after, all) => {
        if (!quiz || quiz.hearing || (quiz.done && !all)) return;
        try { if (window.Speak) window.Speak.stop(); } catch (e) { /* no voice */ }
        const ph = quiz.ph, loud = sound.ready(), long = T.stepSeconds(ph.tempo);
        const from = (loud ? sound.now() : performance.now() / 1000) + 0.12;
        if (loud) ph.notes.forEach(n => sound.note(ph.voice, n[1], from + n[0] * long, long * 2));
        quiz.hearing = { from, long, loud };
        if (!all) tell(loud ? 'Listen…' : 'The sound is switched off: the speaker at the top switches it on.');
        copyKeys();
        const mine_ = quiz, round_ = quiz.round;
        later((0.12 + ph.length * long + 0.25) * 1000, () => {
          if (quiz !== mine_) return;
          quiz.hearing = null;
          dirty = true;
          copyKeys();
          if (after && quiz.round === round_) after();
        });
      };
      const round = () => {
        const ph = quiz.ph = T.phrase(ctx.level);
        quiz.placed = ph.given ? [ph.given.slice()] : [];
        quiz.tries = 0;
        quiz.slips = 0;
        quiz.rings = new Map();
        quiz.misses = [];
        quiz.shown = false;
        quiz.done = false;
        size();
        copyKeys();
        const mine_ = quiz, round_ = quiz.round;
        const begin = () => hear(() => tell(ph.show === 'stay' ? 'Now you. Tap the squares with the dots around them.'
          : (ph.given ? 'Now you. The first note is there already: build the rest.' : 'Now you. Build what you heard.'), true));
        if (!ph.small) return begin();
        tell('Listen!');                                       // a small player is told first, then the phrase is played
        ctx.say('Listen!').then(() => { if (!gone && quiz === mine_ && quiz.round === round_ && !quiz.hearing) begin(); });
      };
      const won = (pts, first) => {
        quiz.done = true;
        quiz.points.push(pts);
        if (first) quiz.stars += 1;
        quiz.round += 1;
        copyKeys();
        const mine_ = quiz;
        later(1500, () => {
          if (quiz !== mine_) return;
          if (quiz.round >= T.ROUNDS) return finish(T.score(quiz.points));
          round();
        });
      };
      const copyTap = c => {
        if (!quiz || !quiz.ph || quiz.hearing || c.line.midi === undefined) return;
        const ph = quiz.ph, step = c.col, midi = c.line.midi, key = step + ':' + midi;
        if (sound.ready()) sound.note(ph.voice, midi, sound.now() + 0.005, T.stepSeconds(ph.tempo) * 2);     // every square can be heard
        if (quiz.done || step < 0) return;
        if (ph.given && ph.given[0] === step && ph.given[1] === midi) return;      // the note that was given stays
        const at = quiz.placed.findIndex(n => n[0] === step && n[1] === midi);
        dirty = true;
        if (ph.small) {
          // a small player is told at once, square by square, and can never lose the round
          if (at >= 0 || quiz.misses.some(n => n[0] === step && n[1] === midi)) return;
          if (ph.notes.some(n => n[0] === step && n[1] === midi)) {
            quiz.placed.push([step, midi]);
            taps.set(key, performance.now());
            if (T.check(ph, quiz.placed).right) { ctx.sound(true); tell('You did it!', true); won(T.points(1 + quiz.slips, true), quiz.slips === 0); }
            return;
          }
          quiz.slips += 1;
          quiz.misses.push([step, midi]);
          const mine_ = quiz, round_ = quiz.round;
          later(650, () => {
            if (quiz !== mine_ || quiz.round !== round_) return;
            quiz.misses = quiz.misses.filter(n => !(n[0] === step && n[1] === midi));
            dirty = true;
          });
          tell('Not there. Tap a square with dots around it.', true);
          return;
        }
        if (at >= 0) quiz.placed.splice(at, 1); else { quiz.placed.push([step, midi]); taps.set(key, performance.now()); }
        quiz.rings.delete(key);
        copyKeys();
      };
      const checkCopy = () => {
        if (!quiz || !quiz.ph || quiz.hearing || quiz.done) return;
        const ph = quiz.ph, got = T.check(ph, quiz.placed);
        quiz.tries += 1;
        quiz.rings = new Map();
        got.hits.forEach(n => quiz.rings.set(n[0] + ':' + n[1], 'right'));
        got.wrong.forEach(n => quiz.rings.set(n[0] + ':' + n[1], 'wrong'));
        dirty = true;
        if (got.right) {
          ctx.sound(true);
          tell(quiz.tries === 1 ? 'Every note, first time!' : 'That is it!');
          return won(T.points(quiz.tries, false), quiz.tries === 1);
        }
        ctx.sound(false);
        const found = got.hits.length, total = ph.notes.length;
        const mine_ = quiz, round_ = quiz.round;
        if (quiz.tries >= T.TRIES) {
          // after the last try the phrase is shown as it was, and played once more
          quiz.done = true;
          quiz.shown = true;
          copyKeys();
          tell(`It went like this. You found ${found} of its ${total} notes.`);
          later(900, () => {
            if (quiz !== mine_ || quiz.round !== round_) return;
            quiz.placed = ph.notes.map(n => n.slice());
            quiz.rings = new Map();
            dirty = true;
            hear(() => won(T.points(0, false, found, total), false), true);
          });
          return;
        }
        const left = T.TRIES - quiz.tries;
        tell(`${found} of ${total} ${found === 1 ? 'is' : 'are'} right${got.wrong.length ? ', ' + got.wrong.length + ' not' : ''}. Listen again and mend it: ${left} ${left === 1 ? 'try' : 'tries'} left.`);
        later(900, () => {
          if (quiz !== mine_ || quiz.round !== round_) return;
          quiz.placed = quiz.placed.filter(n => !got.wrong.some(w => w[0] === n[0] && w[1] === n[1]));
          got.wrong.forEach(n => quiz.rings.delete(n[0] + ':' + n[1]));
          dirty = true;
          copyKeys();
        });
      };
      function startCopy() {
        stop(true);
        shut();
        mode = 'copy';
        quiz = { round: 0, stars: 0, points: [], ph: null, placed: [], misses: [], rings: new Map(), hearing: null, done: false, tries: 0, slips: 0, shown: false };
        const small = T.copying(ctx.level).small;
        ctx.stage.innerHTML = `
          <div class="qg-round qg-tunes copy ${small ? 'small' : ''}">
            <div class="qg-tunes-top"><b class="qg-tunes-name">🎯 Copy Cat</b><span class="qg-tunes-round"></span></div>
            <div class="qg-tunes-sheet"><canvas class="qg-canvas" aria-label="The sheet: build the tune you heard"></canvas><div class="qg-tunes-list" hidden></div></div>
            <div class="qg-tunes-keys">
              <button type="button" class="quiz-big hear" data-do="hear">👂 Listen again</button>
              ${small ? '' : '<button type="button" class="quiz-big" data-do="check">✓ Check</button>'}
            </div>
            <div class="qg-foot"><div class="qg-say" aria-live="polite"></div><button type="button" class="qg-skip" data-do="back">Back to my tune</button></div>
          </div>`;
        wireSheet();
        const act = { hear: () => hear(), check: checkCopy, back: () => { quiz = null; sound.hush(); build(); tell(''); } };
        root.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => { touched = Date.now(); act[b.dataset.do](); }));
        round();
      }

      // ---- leaving ----
      const shutDown = () => {
        gone = true;
        if (playing) { clearInterval(playing.timer); playing = null; }
        timers.forEach(id => clearTimeout(id));
        timers.clear();
        cancelAnimationFrame(frame);
        if (watcher) { watcher.disconnect(); watcher = null; }
        sound.hush();
      };
      function finish(score) {
        shutDown();                                      // (the end screen does not stop a game: it falls silent by itself)
        ctx.finish(score);
      }
      this.stop = shutDown;

      build();
      tell(T.empty(tune) ? 'Tap a square to put a note. Then press Play!' : 'Your tune is as you left it. Press Play!', T.empty(tune));
      loop();
    },
  });

  return { mark, beat, paint, layout, sounds, made: () => made };
})();
window.TuneBuilder = TuneBuilder;
