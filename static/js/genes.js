/* OmniDex genes.js: Mutant Maker, how traits are handed down. Runs in a browser and under Node (tests). Being built. */
(function () {
  'use strict';
  const Genes = {};
  if (typeof window !== 'undefined') window.Genes = Genes;
  if (typeof module !== 'undefined' && module.exports) module.exports = Genes;
})();
