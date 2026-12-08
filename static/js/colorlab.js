/* OmniDex colorlab.js: Color Lab, on the games' screen. Being built. */
/* global QuizDex */
(function () {
  'use strict';
  if (typeof QuizDex === 'undefined' || !QuizDex || !QuizDex.register) return;
  QuizDex.register({
    id: 'colorlab', title: 'Color Lab', icon: '🎨', subject: 'science', min: 3, max: 14, steps: [3, 5, 7, 9, 11],
    blurb: 'Mix paints and lights. Primary colors, tints and shades, the color wheel, and how eyes see color.',
    start(ctx) {
      ctx.stage.innerHTML = '<div class="qg-round"><div class="qg-ask big">Color Lab is being built.</div></div>';
    },
  });
})();
