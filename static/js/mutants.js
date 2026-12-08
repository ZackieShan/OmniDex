/* OmniDex mutants.js: Mutant Maker, on the games' screen. Being built. */
/* global QuizDex */
(function () {
  'use strict';
  if (typeof QuizDex === 'undefined' || !QuizDex || !QuizDex.register) return;
  QuizDex.register({
    id: 'mutants', title: 'Mutant Maker', icon: '🧬', subject: 'science', min: 4, max: 14, steps: [4, 6, 8, 10, 12],
    blurb: 'Breed monsters and animals and watch their traits pass down the family tree: dominant and recessive genes.',
    start(ctx) {
      ctx.stage.innerHTML = '<div class="qg-round"><div class="qg-ask big">Mutant Maker is being built.</div></div>';
    },
  });
})();
