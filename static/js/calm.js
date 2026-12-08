/* OmniDex calm.js: Wellness, on the games' screen. Being built. */
/* global QuizDex */
(function () {
  'use strict';
  if (typeof QuizDex === 'undefined' || !QuizDex || !QuizDex.register) return;
  QuizDex.register({
    id: 'calm', title: 'Wellness', icon: '🧚', subject: 'world', min: 3, max: 14, steps: [3, 6, 9],
    blurb: 'Dr. Sasquatch and the Calm Fairy: ways to calm down, and what to do when things are hard.',
    start(ctx) {
      ctx.stage.innerHTML = '<div class="qg-round"><div class="qg-ask big">Wellness is being built.</div></div>';
    },
  });
})();
