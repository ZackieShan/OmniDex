// Makes every quick quiz (static/js/questquiz.js) a player can be asked, at every level and of every kind, and
// prints what the tests look at as JSON. Used by tests/test_questquiz.py. No page: the questions only.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
const load = file => vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'static', 'js', file), 'utf8'), { filename: file });
load('questcountdown.js');
load('questlessons.js');
load('questquiz.js');
const Q = globalThis.QuestQuiz, C = globalThis.QuestCountdown;
let seed = 11;
const rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const out = { errors: [], made: 0, kinds: {}, lines: [], captions: 0, auto: {} };
const bad = (what, detail) => { if (out.errors.length < 40) out.errors.push(what + ': ' + JSON.stringify(detail).slice(0, 300)); };
for (const kind of Q.KINDS) {
  for (let level = 3; level <= 14; level++) {
    for (let s = 0; s < 40; s++) {
      const data = { kind, theme: s % 2 ? 'space' : 'woods', place: ['forest', 'lake', 'desert'][s % 3], topic: ['light', 'stars', 'planets'][s % 3], n: 1 + (s % 3) };
      const list = Q.questions(kind, level, rng, data);
      if (list.length !== data.n && kind !== 'math') bad('not as many questions as asked', { kind, level, n: data.n, got: list.length });
      if (!list.length) bad('no questions', { kind, level });
      list.forEach(q => {
        out.made += 1;
        out.kinds[`${q.kind}:${q.form}`] = (out.kinds[`${q.kind}:${q.form}`] || 0) + 1;
        if (q.kind === 'math' && q.form === 'story' && data.theme !== 'space') bad('a space story outside space', q.ask);
        if (q.form === 'tiles') {
          const left = q.tiles.slice();
          for (const ch of q.answer) { const at = left.indexOf(ch); if (at < 0) { bad('tiles that cannot spell it', q); break; } left.splice(at, 1); }
        } else {
          const right = (q.choices || []).filter(c => String(c) === String(q.answer)).length;
          if (right !== 1) bad('not exactly one right answer', { kind, level, ask: q.ask, choices: q.choices, answer: q.answer });
        }
        if (!q.ask || !q.say) bad('a question without its words', q);
        out.lines.push(C.spoken(q.say));
        if (q.word) {                                           // reading and spelling: the caption never shows the word
          out.captions += 1;
          const whole = new RegExp(`\\b${q.word}\\b`, 'i');
          if (whole.test(C.shown(q.say)) || whole.test(q.ask)) bad('a caption that shows the word', { ask: q.ask, shown: C.shown(q.say) });
        }
      });
    }
  }
}
for (const letters of [3, 5, 6, 9, 12]) {
  const seen = new Set();
  for (let i = 0; i < 60; i++) seen.add(Q.kindFor({ kind: 'auto' }, 7, letters, rng));
  out.auto[letters] = [...seen].sort();
}
out.asked = Q.kindFor({ kind: 'science' }, 3, 3, rng);
out.lines = [...new Set(out.lines)];
process.stdout.write(JSON.stringify(out));
