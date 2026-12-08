/* Cryptid Quest: a quick quiz, as a way through an encounter (QuestMinis.quiz). Math, spelling, reading or
 * science at the player's own level, made by the countdown's question makers (questcountdown.js) and the
 * lessons' (questlessons.js), with no rocket and no clock.
 *
 *   o.data = { kind: 'math' | 'spelling' | 'read' | 'science' | 'auto', theme, n, topic, place }
 *     auto: math for a player who does not read yet, else spelling, reading, science or math in turn;
 *     n: how many questions (1 to 3, 3 if not said); topic: the science asked (light, stars, planets...);
 *     place: the signposts' place for reading (forest, lake, desert...). The countdown's space stories are
 *     only asked where the theme is 'space'.
 *
 * QuestQuiz.questions(kind, level, rng, data) makes the questions as plain data (for the tests):
 *   { kind, form, ask (on the screen), say (said: the answer hidden in the caption with ⟦⟧), pic, n, a, b,
 *     show, choices, answer, tiles, why, help }
 * A small player (level 5 and under) never loses: a wrong tap is named and they try again. */
'use strict';
const QuestQuiz = (function () {
  const C = () => (typeof window !== 'undefined' && window.QuestCountdown) || (typeof QuestCountdown !== 'undefined' ? QuestCountdown : null);
  const L = () => (typeof window !== 'undefined' && window.QuestLessons) || (typeof QuestLessons !== 'undefined' ? QuestLessons : null);
  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));
  const KINDS = ['math', 'spelling', 'read', 'science'];
  const shuffled = (list, rng) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /** Which kind: as asked; 'auto' is math for a player who does not read yet, else one of the four by chance. */
  function kindFor(data, numbers, letters, rng) {
    const want = data && data.kind;
    if (KINDS.includes(want)) return want;
    if (letters < 6) return 'math';
    return KINDS[Math.floor(rng() * KINDS.length) % KINDS.length];
  }

  function questions(kind, level, rng, data) {
    const r = typeof rng === 'function' ? rng : Math.random;
    const lv = clamp(3, 14, Math.round(Number(level) || 7));
    const d = data || {}, n = clamp(1, 3, Math.round(Number(d.n) || 3));
    const cd = C(), ls = L();
    let out = [];
    if (kind === 'math' && cd) {
      // (the countdown's top levels ask only space stories: outside space, the hardest sums below them instead)
      for (let tries = 0, at = lv; out.length < n && tries < 40; tries++, at = tries % 8 === 7 ? Math.max(6, at - 1) : at) {
        cd.math(at, r).forEach(q => {
          if (out.length >= n || (q.form === 'story' && d.theme !== 'space' && at > 6) || out.some(x => x.ask === q.ask)) return;
          out.push({ kind, form: q.form, ask: q.ask, say: q.say, pic: q.pic || '', n: q.n, a: q.a, b: q.b, show: q.show, choices: q.choices, answer: q.answer, help: q.help });
        });
      }
    } else if (kind === 'spelling' && cd) {
      cd.spelling(lv, r).slice(0, n).forEach(q => out.push({ kind, form: q.form, ask: q.ask, say: q.say, pic: q.pic || '', choices: q.choices, tiles: q.tiles, answer: q.answer, help: q.help, word: q.word }));
    } else if (kind === 'read' && ls) {
      const place = d.place && ls.ROUTES[d.place] ? d.place : 'forest';
      ls.signs(lv, r, place).slice(0, n).forEach(q => out.push({ kind, form: 'signs', ask: q.ask === 'Which sign says…' ? 'Which sign says it?' : q.ask, say: q.say, pic: q.showPic ? q.pic : '',
        choices: q.signs.map(x => x.text), answer: (q.signs.find(x => x.right) || {}).text, help: q.help, word: q.word }));
    } else if (kind === 'science' && ls) {
      const topic = d.topic && ls.TOPICS && ls.TOPICS[d.topic] ? d.topic : 'light';
      ls.sciences(lv, r, topic).slice(0, n).forEach(q => out.push({ kind, form: 'pick', ask: q.ask.replace(/…$/, '?'), say: q.ask.replace(/…$/, '?'), pic: '', choices: q.choices, answer: q.right, why: q.why, help: `It is ${q.right}. ${q.why}` }));
    }
    if (!out.length && kind !== 'math') return questions('math', level, r, d);
    return out;
  }

  return { questions, kindFor, KINDS };
})();
if (typeof window !== 'undefined') window.QuestQuiz = QuestQuiz;

// ==================================================================================================
// The quiz on the screen
// ==================================================================================================
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  window.QuestMinis = window.QuestMinis || {};
  const Q = QuestQuiz;
  const esc = text => String(text == null ? '' : text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const shown = text => (window.QuestCountdown && QuestCountdown.shown ? QuestCountdown.shown(text) : String(text || '').replace(/⟦[^|⟧]*\|([^⟧]*)⟧/g, '$1').replace(/⟦[^⟧]*⟧/g, '🔊'));
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const PRAISE = '{Yes!|Right!|Correct!|That is it!} {Well done.|Splendid.|Clever you.|Brilliant.}';
  const AGAIN = '{Not that one.|Hmm, not quite.|Nearly!} {Try again.|Have another go.|Think again.}';

  window.QuestMinis.quiz = function (host, o) {
    o = o || {};
    const rng = typeof o.rng === 'function' ? o.rng : Math.random;
    const say = typeof o.say === 'function' ? o.say : () => Promise.resolve(true);
    const alive = typeof o.alive === 'function' ? o.alive : () => true;
    const vary = typeof o.vary === 'function' ? o.vary : (t => String(t || '').replace(/\{([^{}|]*)\|[^{}]*\}/g, '$1'));
    const levelOf = subject => { try { const v = Number(o.levelOf && o.levelOf(subject)); return v > 0 ? v : Number(o.level) || 7; } catch (e) { return Number(o.level) || 7; } };
    const data = o.data || {};
    const kind = Q.kindFor(data, levelOf('numbers'), levelOf('letters'), rng);
    const level = kind === 'math' ? levelOf('numbers') : (kind === 'science' ? levelOf('science') : levelOf('letters'));
    const list = Q.questions(kind, level, rng, data);
    const little = level <= 5;
    const title = { math: '🔢 Quick sums', spelling: '🔤 Quick spelling', read: '📍 Quick reading', science: '🔬 Quick science' }[kind] || '🧠 Quick quiz';
    host.innerHTML = `<div class="qm-quiz"><div class="qm-quiz-title">${esc(title)}</div><div class="qm-quiz-dots">${list.map(() => '<i></i>').join('')}</div>
        <div class="qm-quiz-ask"><button type="button" class="qm-quiz-hear" aria-label="Hear it again">🔊</button><b></b></div>
        <div class="qm-quiz-show"></div><div class="qm-quiz-play"></div><div class="qm-quiz-say" aria-live="polite"></div></div>`;
    const $ = sel => host.querySelector(sel);
    const tell = async text => { const t = vary(text); $('.qm-quiz-say').textContent = shown(t); return Promise.resolve(say(t)).catch(() => false); };
    let firsts = 0, tries = 0;
    return new Promise(resolve => {
      const finish = () => resolve({ done: true, first: firsts === list.length, tries, score: Math.max(10, Math.round(100 * firsts / Math.max(1, list.length))) });
      if (!list.length) { finish(); return; }
      const ask = async i => {
        if (!alive()) return;
        if (i >= list.length) { finish(); return; }
        const q = list[i];
        host.querySelectorAll('.qm-quiz-dots i').forEach((d, k) => d.classList.toggle('on', k < i));
        $('.qm-quiz-ask b').textContent = q.ask;
        const pics = (n, pic) => Array.from({ length: Math.max(0, n || 0) }, () => `<span>${esc(pic)}</span>`).join('');
        $('.qm-quiz-show').innerHTML = q.form === 'count' ? pics(q.n, q.pic) : (q.form === 'add' ? `${pics(q.a, q.pic)}<em>+</em>${pics(q.b, q.pic)}`
          : (q.form === 'sum' ? `<strong>${esc(String(q.show).replace(/\*/g, '×').replace(/\//g, '÷'))}</strong>` : (q.pic ? `<span class="big">${esc(q.pic)}</span>` : '')));
        let missed = false, over = false, misses = 0;
        const right = async () => {
          over = true;
          if (!missed) firsts += 1;
          if (o.sound) o.sound(true);
          await tell(q.why ? `${PRAISE} ${q.why}` : PRAISE);
          await wait(500);
          ask(i + 1);
        };
        const wrong = async el => {
          missed = true; misses += 1;
          if (o.sound) o.sound(false);
          if (el) el.classList.add('wrong');
          if (!little && misses >= 2) {                     // a bigger player: after a second miss the answer is shown
            over = true;
            host.querySelectorAll('[data-choice]').forEach(b => { if (b.dataset.choice === String(q.answer)) b.classList.add('right'); });
            await tell(q.help || AGAIN);
            await wait(700);
            ask(i + 1);
            return;
          }
          await tell(AGAIN);                                // a small player tries again, as long as it takes
        };
        if (q.form === 'tiles') {                         // spell it, a letter at a time
          let at = 0;
          $('.qm-quiz-play').innerHTML = `<div class="qm-quiz-slots">${q.answer.split('').map(() => '<i></i>').join('')}</div>
            <div class="qm-quiz-tiles">${q.tiles.map((t, k) => `<button type="button" data-tile="${k}" data-letter="${esc(t)}">${esc(t)}</button>`).join('')}</div>`;
          host.querySelectorAll('[data-tile]').forEach(b => b.addEventListener('click', () => {
            if (over || !alive() || b.disabled) return;
            tries += 1;
            if (b.dataset.letter === q.answer.charAt(at)) {
              b.disabled = true; b.classList.add('used');
              host.querySelectorAll('.qm-quiz-slots i')[at].textContent = b.dataset.letter;
              at += 1;
              if (o.pop) o.pop();
              if (at === q.answer.length) right();
            } else {
              missed = true; b.classList.add('wrong');
              if (o.sound) o.sound(false);
              setTimeout(() => b.classList.remove('wrong'), 600);
            }
          }));
        } else {
          $('.qm-quiz-play').innerHTML = `<div class="qm-quiz-choices n${q.choices.length}">${q.choices.map(c => `<button type="button" data-choice="${esc(String(c))}">${esc(String(c))}</button>`).join('')}</div>`;
          host.querySelectorAll('[data-choice]').forEach(b => b.addEventListener('click', () => {
            if (over || !alive() || b.classList.contains('wrong')) return;
            tries += 1;
            if (b.dataset.choice === String(q.answer)) { b.classList.add('right'); right(); } else wrong(b);
          }));
        }
        $('.qm-quiz-hear').onclick = () => { if (alive()) tell(q.say); };
        if (typeof o.ahead === 'function') o.ahead([q.say]);
        tell(q.say);
      };
      ask(0);
    });
  };
})();
