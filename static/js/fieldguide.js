/* OmniDex fieldguide.js: Field Guide, on the games' screen. Being built. */
/* global QuizDex */
(function () {
  'use strict';
  if (typeof QuizDex === 'undefined' || !QuizDex || !QuizDex.register) return;
  QuizDex.register({
    id: 'fieldguide', title: 'Field Guide', icon: '🔎', subject: 'science', min: 3, max: 14, steps: [3, 5, 7, 9, 11],
    blurb: 'Plant-eaters, meat-eaters and food chains. Rocks, minerals and precious metals.',
    start(ctx) {
      ctx.stage.innerHTML = '<div class="qg-round"><div class="qg-ask big">Field Guide is being built.</div></div>';
    },
  });
})();
