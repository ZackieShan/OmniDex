/* Cryptid Quest, Chapter 4's lab: the teleporter's pin pad (QuestMinis.pinpad). The teleporter hums its code far too
 * high for people to hear; a lab critter with big ears hears it, and beeps it back low enough for us. The child listens
 * and taps the numbers.
 *
 *   by level: up to 5, three numbers of one to four beeps each (count the beeps; a dot lights for every beep, so the
 *   code can be counted with the sound off); 6 to 8, four numbers of one to six beeps; 9 to 11, four numbers of one to
 *   nine; from 12, four numbers from 0 to 9, each a note, higher for a bigger number, matched by ear on the pad's own
 *   notes (the pad plays its note when tapped). Higher pitch is higher frequency: the critter's big ears catch the
 *   highest of all.
 *
 *   QuestLab.codeFor(level, rng) -> { level, way: 'count' | 'pitch', digits, keys }
 *   QuestLab.noteOf(digit) -> its pitch in hertz (C5 to E6: soft notes, never shrill)
 *   QuestLab.scoreOf(misses, helped) -> 10..100
 *   QuestLab.LINES: what is said, in the Vary grammar
 * A small player never loses: a wrong number is named, the code is played again, and after two misses the right key
 * glows. Resolves { done, first, tries, score, code }; { done: false } once the player has left. */
'use strict';
const QuestLab = (function () {
  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));
  // C5 D5 E5 F5 G5 A5 B5 C6 D6 E6: a major scale, the number's own note (0 the lowest, 9 the highest)
  const NOTES = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5, 1174.66, 1318.51];
  function codeFor(level, rng) {
    const r = typeof rng === 'function' ? rng : Math.random;
    const L = clamp(3, 14, Math.round(Number(level) || 7));
    const way = L >= 12 ? 'pitch' : 'count';
    const n = L <= 5 ? 3 : 4;
    const low = way === 'pitch' ? 0 : 1, top = way === 'pitch' ? 9 : (L <= 5 ? 4 : (L <= 8 ? 6 : 9));
    const digits = [];
    for (let i = 0; i < n; i++) {
      let d = low + Math.floor(r() * (top - low + 1));
      for (let guard = 0; i > 0 && d === digits[i - 1] && guard < 20; guard++) d = low + Math.floor(r() * (top - low + 1));
      digits.push(clamp(low, top, d));
    }
    const keys = way === 'pitch' ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 0] : Array.from({ length: top }, (_, i) => i + 1);
    return { level: L, way, digits, keys };
  }
  const noteOf = d => NOTES[clamp(0, 9, Math.round(Number(d) || 0))];
  const scoreOf = (misses, helped) => clamp(10, 100, helped ? 40 : 100 - 25 * (Number(misses) || 0));
  const LINES = {
    count: '{Listen!|Hush, listen.|Ears ready?} {The critter beeps each number of the code.|Each number is a group of beeps.} {Count the beeps, then tap the number.|Count each group of beeps, and tap the numbers.}',
    pitch: '{Listen!|Hush, listen.|Ears ready?} {Each number is a note: the higher the note, the bigger the number.|A high note is a big number, a low note a small one.} {Tap a key to hear its note.|Every key plays its own note.}',
    again: '{Listen again.|Here it is again.|Once more, listen.} {Count carefully.|Nice and slowly.|Ears ready?}',
    againPitch: '{Listen again.|Here it is again.|Once more, listen.} {Match each note on the pad.|Which key sounds the same?}',
    wrong: '{Not quite.|Nearly!|Hmm, not quite.} {Some numbers are right: they are green.|The green ones are right.|Look: the green ones are right.} {Try the others again.|Let us fix the others.}',
    help: '{Here is a clue.|Let me help.|A little help.} {The right key is glowing.|Look for the glowing key.|Tap the glowing key.}',
    right: '{Beep boop!|Ding ding!|Bleep!} {That is the code!|The code is right!|Right first time!}',
    rightLater: '{Beep boop!|Ding ding!|Bleep!} {That is the code!|Got it!|The code is right!}',
    fact: '{Bats and foxes|Some animals, like bats,} can hear sounds far too high for people to hear. {Big ears help.|That is why big ears are so handy.}',
  };
  return { codeFor, noteOf, scoreOf, NOTES, LINES };
})();
if (typeof window !== 'undefined') window.QuestLab = QuestLab;
if (typeof module !== 'undefined' && module.exports) module.exports = QuestLab;

(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  window.QuestMinis = window.QuestMinis || {};
  const Q = QuestLab;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const wait = ms => new Promise(done => setTimeout(done, ms));
  const pickOne = t => String(t || '').replace(/\{([^{}|]*)(\|[^{}]*)?\}/g, '$1');

  const STYLE = `
.qx-pin { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; gap: 10px; padding: 12px 14px 14px; border-radius: 22px;
  background: linear-gradient(180deg, #24323c, #1b252d); color: #eef4f6; box-sizing: border-box; overflow: hidden; }
.qx-pin-title { font: 800 26px/1.1 Georgia, serif; color: #ffe08a; text-align: center; }
.qx-pin-top { display: flex; gap: 12px; align-items: center; min-height: 0; flex: 0 1 auto; }
.qx-pin-critter { position: relative; width: 150px; height: 150px; flex: 0 0 150px; }
.qx-pin-critter svg { width: 100%; height: 100%; }
.qx-pin-critter.hear svg { animation: qx-pin-twitch 0.18s ease-in-out 2; transform-origin: 50% 80%; }
@keyframes qx-pin-twitch { 0%, 100% { transform: rotate(0); } 50% { transform: rotate(-5deg) scale(1.04); } }
.qx-pin-wave { position: absolute; left: 50%; top: 18%; width: 30px; height: 30px; margin-left: -15px; border: 4px solid #8ce99a; border-radius: 50%; opacity: 0; pointer-events: none; }
.qx-pin-critter.hear .qx-pin-wave { animation: qx-pin-wave 0.6s ease-out; }
@keyframes qx-pin-wave { from { opacity: 0.9; transform: scale(0.6); } to { opacity: 0; transform: scale(3.2); } }
.qx-pin-slots { flex: 1 1 auto; display: flex; gap: 10px; justify-content: center; }
.qx-pin-slot { flex: 0 1 108px; min-width: 64px; height: 150px; border-radius: 18px; background: #0f171d; border: 4px solid #3d4f5b;
  display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 8px 4px; box-sizing: border-box; }
.qx-pin-slot.now { border-color: #ffe08a; box-shadow: 0 0 0 4px rgba(255, 224, 138, 0.25); }
.qx-pin-slot.right { border-color: #51cf66; background: #12301c; }
.qx-pin-slot.wrong { border-color: #ff8787; animation: qx-pin-shake 0.4s; }
@keyframes qx-pin-shake { 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
.qx-pin-slot b { font: 900 56px/1 system-ui, sans-serif; color: #fff; min-height: 56px; }
.qx-pin-dots { display: flex; flex-wrap: wrap; gap: 5px; justify-content: center; max-width: 90px; min-height: 40px; align-content: flex-end; }
.qx-pin-dots i { width: 14px; height: 14px; border-radius: 50%; background: #8ce99a; box-shadow: 0 0 8px #8ce99a; }
.qx-pin-dots i.note { width: auto; height: auto; background: none; box-shadow: none; font: 700 26px/1 system-ui, sans-serif; color: #8ce99a; font-style: normal; }
.qx-pin-say { min-height: 52px; font: 600 21px/1.3 system-ui, sans-serif; text-align: center; color: #dfe9ee; }
.qx-pin-pad { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; align-content: stretch; }
.qx-pin-pad button { min-height: 58px; border-radius: 18px; border: 0; background: #eef3f5; color: #1b252d; font: 900 40px/1 system-ui, sans-serif;
  box-shadow: 0 5px 0 #9aa9b1; touch-action: manipulation; }
.qx-pin-pad button:active { transform: translateY(3px); box-shadow: 0 2px 0 #9aa9b1; }
.qx-pin-pad button.glow { background: #fff3bf; box-shadow: 0 0 0 5px #ffd43b, 0 5px 0 #c9a227; }
.qx-pin-pad button[data-key="back"] { background: #c5d0d6; font-size: 30px; }
.qx-pin-pad button[data-key="hear"] { background: #a5d8ff; font-size: 28px; }
.qx-pin-pad button[disabled] { opacity: 0.55; }`;
  function style() {
    if (document.getElementById('qx-pin-style')) return;
    const s = document.createElement('style');
    s.id = 'qx-pin-style';
    s.textContent = STYLE;
    document.head.appendChild(s);
  }
  /** A soft beep (the house's sound, off when its sound effects are off). */
  function beep(freq, len) {
    try {
      if (typeof SkyDexAudio === 'undefined' || !SkyDexAudio.init()) return;
      const ctx = SkyDexAudio.ctx, t0 = ctx.currentTime + 0.01;
      const vol = (typeof getVolume === 'function' ? getVolume() : 0.85) * 0.14;
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol + 0.0001, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t0); osc.stop(t0 + len + 0.03);
    } catch (e) { /* a code is never stopped by its sounds */ }
  }
  /** The big-eared critter, as Mutant Maker draws it (a plain one where it is not on the page). */
  function critter() {
    try {
      if (window.Genes && window.Mutants) return window.Mutants.draw(window.Genes.make('critter', { ears: 'rr', claws: 'rr', feet: 'DD', glow: 'DD', neck: 'rr' }));
    } catch (e) { /* the plain one */ }
    return '<svg viewBox="0 0 120 120" aria-hidden="true"><ellipse cx="60" cy="78" rx="30" ry="28" fill="#7fd1b9"/><ellipse cx="34" cy="34" rx="16" ry="26" fill="#ff9fbf"/><ellipse cx="86" cy="34" rx="16" ry="26" fill="#ff9fbf"/><circle cx="50" cy="70" r="5" fill="#1b252d"/><circle cx="70" cy="70" r="5" fill="#1b252d"/></svg>';
  }

  window.QuestMinis.pinpad = function (host, o) {
    o = o || {};
    style();
    const alive = typeof o.alive === 'function' ? o.alive : () => true;
    const say = typeof o.say === 'function' ? o.say : () => Promise.resolve(true);
    const vary = typeof o.vary === 'function' ? o.vary : pickOne;
    const code = Q.codeFor(o.level, o.rng);
    const n = code.digits.length, little = code.level <= 5;
    host.innerHTML = `<div class="qx-pin">
        <div class="qx-pin-title">🔢 The teleporter's pin pad</div>
        <div class="qx-pin-top"><div class="qx-pin-critter">${critter()}<span class="qx-pin-wave"></span></div>
          <div class="qx-pin-slots">${code.digits.map((d, i) => `<div class="qx-pin-slot" data-slot="${i}"><b></b><span class="qx-pin-dots"></span></div>`).join('')}</div></div>
        <div class="qx-pin-say" aria-live="polite"></div>
        <div class="qx-pin-pad">${code.keys.map(k => `<button type="button" data-key="${k}" aria-label="${k}">${k}</button>`).join('')}
          <button type="button" data-key="hear" aria-label="Listen again">🔊</button><button type="button" data-key="back" aria-label="Take back a number">⌫</button></div></div>`;
    if (window.__questTest) host.querySelector('.qx-pin').dataset.code = code.digits.join('');
    const $ = s => host.querySelector(s), $$ = s => [...host.querySelectorAll(s)];
    const slots = $$('.qx-pin-slot'), keys = $$('.qx-pin-pad button');
    const got = Array(n).fill(null), right = Array(n).fill(false);
    let misses = 0, helped = false, busy = false, over = false, playing = 0;
    const tell = text => { const t = vary(text); $('.qx-pin-say').textContent = t; return Promise.resolve(say(t)).catch(() => false); };
    const show = () => slots.forEach((el, i) => { el.querySelector('b').textContent = got[i] == null ? '' : String(got[i]); });
    const nextEmpty = () => got.findIndex((g, i) => g == null && !right[i]);
    const lock = on => { busy = on; keys.forEach(b => { b.disabled = on; }); };
    const hearIt = () => { const c = $('.qx-pin-critter'); c.classList.remove('hear'); void c.offsetWidth; c.classList.add('hear'); };

    /** The critter beeps the code: each number's beeps (or its note), a dot lit for each. */
    async function play() {
      const mine = ++playing;
      lock(true);
      for (let i = 0; i < n; i++) {
        if (!alive() || mine !== playing) return;
        if (right[i]) continue;
        slots.forEach((el, k) => el.classList.toggle('now', k === i));
        const dots = slots[i].querySelector('.qx-pin-dots');
        dots.innerHTML = '';
        if (code.way === 'count') {
          for (let b = 0; b < code.digits[i]; b++) {
            if (!alive() || mine !== playing) return;
            beep(880, 0.16); hearIt();
            dots.insertAdjacentHTML('beforeend', '<i></i>');
            await wait(420);
          }
        } else {
          beep(Q.noteOf(code.digits[i]), 0.5); hearIt();
          dots.innerHTML = '<i class="note">♪</i>';
          await wait(700);
        }
        await wait(little ? 700 : 520);
      }
      slots.forEach(el => el.classList.remove('now'));
      if (mine === playing) lock(false);
    }

    return new Promise(resolve => {
      const finish = result => { if (over) return; over = true; playing += 1; resolve(result); };
      const watch = setInterval(() => { if (!alive()) { clearInterval(watch); finish({ done: false }); } }, 250);
      async function check() {
        lock(true);
        let wrong = 0;
        code.digits.forEach((d, i) => {
          slots[i].classList.remove('wrong', 'now');
          if (got[i] === d) { right[i] = true; slots[i].classList.add('right'); } else { wrong += 1; slots[i].classList.add('wrong'); }
        });
        if (!wrong) {
          if (o.sound) o.sound(true);
          await tell(misses || helped ? Q.LINES.rightLater : Q.LINES.right);
          if (!alive()) return;
          await tell(Q.LINES.fact);
          await wait(400);
          clearInterval(watch);
          finish({ done: true, first: !misses && !helped, tries: misses + 1, score: Q.scoreOf(misses, helped), code: code.digits.join('') });
          return;
        }
        misses += 1;
        if (o.sound) o.sound(false);
        code.digits.forEach((d, i) => { if (!right[i]) got[i] = null; });
        await wait(500);
        show();
        await tell(Q.LINES.wrong);
        if (!alive()) return;
        if (misses >= 2) {                                   // help: the right key for the first number still wanted glows
          helped = true;
          const at = nextEmpty(), want = code.digits[at];
          keys.forEach(b => b.classList.toggle('glow', b.dataset.key === String(want)));
          await tell(Q.LINES.help);
        }
        if (!alive()) return;
        if (little || misses >= 1) { await tell(code.way === 'count' ? Q.LINES.again : Q.LINES.againPitch); await play(); }
        lock(false);
      }
      keys.forEach(b => b.addEventListener('click', async () => {
        if (busy || over || !alive()) return;
        const k = b.dataset.key;
        if (k === 'hear') { if (o.pop) o.pop(); await tell(code.way === 'count' ? Q.LINES.again : Q.LINES.againPitch); await play(); return; }
        if (k === 'back') {
          for (let i = n - 1; i >= 0; i--) if (got[i] != null && !right[i]) { got[i] = null; break; }
          show();
          return;
        }
        const at = nextEmpty();
        if (at < 0) return;
        const d = Number(k);
        if (code.way === 'pitch') beep(Q.noteOf(d), 0.35); else if (o.pop) o.pop();
        got[at] = d;
        keys.forEach(x => x.classList.remove('glow'));
        show();
        if (nextEmpty() < 0) await check();
      }));
      (async () => {
        await tell(code.way === 'count' ? Q.LINES.count : Q.LINES.pitch);
        if (!alive()) return;
        await play();
      })();
    });
  };
})();
