// A bridge for every place of Bridge Builder that carries all five of its loads, for the tests
// (tests/quiz_harness.js builds each one and runs the loads over it) and for tuning the numbers
// in static/js/bridgephys.js. Each is a list of straight lines to draw: [kind, from, to].
// They are thrifty, not the cheapest there is: a place's `par` is a little above what its
// bridge here costs.
'use strict';

module.exports = function solutions(P) {
  // a place along the road, as a share of the gap from the left bank
  const at = (site, share) => [site.gap[0] + (site.gap[1] - site.gap[0]) * share, site.deck + (P.rightOf(site) - site.deck) * share];
  const road = site => ['road', [site.gap[0], site.deck], [site.gap[1], P.rightOf(site)]];
  const fan = (site, kind, from, shares) => shares.map(share => [kind, from, at(site, share)]);

  return {
    // a prop from the rock under each end
    creek: s => [road(s), ...fan(s, 'wood', s.anchors[2], [1 / 3]), ...fan(s, 'wood', s.anchors[3], [2 / 3])],
    // two props from each side
    river: s => [road(s), ...fan(s, 'wood', s.anchors[2], [0.2, 0.4]), ...fan(s, 'wood', s.anchors[3], [0.6, 0.8])],
    // props fan out from the rock in the middle, and from both banks
    canyon: s => [road(s), ...fan(s, 'wood', s.anchors[4], [0.24, 0.37, 0.5, 0.63, 0.76]), ...fan(s, 'wood', s.anchors[2], [0.13]), ...fan(s, 'wood', s.anchors[3], [0.87])],
    // the road hangs from the bolts on the towers
    gorge: s => [road(s), ...fan(s, 'rope', s.anchors[4], [0.15, 0.3, 0.45]), ...fan(s, 'rope', s.anchors[5], [0.55, 0.7, 0.85])],
    towers: s => [road(s), ...fan(s, 'rope', s.anchors[2], [0.17, 0.33, 0.5]), ...fan(s, 'rope', s.anchors[3], [0.67, 0.83])],
    // two props from each bank, up the slope
    step: s => [road(s), ...fan(s, 'wood', s.anchors[2], [0.2, 0.4]), ...fan(s, 'wood', s.anchors[3], [0.6, 0.8])],
    // a prop every tenth of the way: one from each bank, the rest fanning out from the two rocks
    twins: s => [road(s), ...fan(s, 'wood', s.anchors[2], [0.1]), ...fan(s, 'wood', s.anchors[4], [0.2, 0.3, 0.4, 0.5]),
      ...fan(s, 'wood', s.anchors[5], [0.6, 0.7, 0.8]), ...fan(s, 'wood', s.anchors[3], [0.9])],
    // props of steel to the edges of the ship's room, and over it two rafters with the road hung from where they meet
    harbor: s => {
      const y = s.deck, top = [320, 96], ll = s.anchors[2], lr = s.anchors[3];
      return [road(s), ['wood', ll, [190, y]], ['steel', ll, [250, y]], ['wood', lr, [450, y]], ['steel', lr, [390, y]],
        ['wood', [250, y], top], ['wood', [390, y], top], ['rope', top, [285, y]], ['rope', top, [320, y]], ['rope', top, [355, y]]];
    },
    // a chord of steel slung under the road from bolt to bolt, posts of wood up to the road, and wood across every bay
    works: s => {
      const y = s.deck, ll = s.anchors[2], lr = s.anchors[3], n = 6;
      const chord = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [ll[0] + (lr[0] - ll[0]) * t, ll[1] + 50 * 4 * t * (1 - t)]; });
      const out = [road(s)];
      chord.slice(1).forEach((p, i) => out.push(['steel', chord[i], p]));
      chord.slice(1, -1).forEach(p => out.push(['wood', p, [p[0], y]]));
      [[1, 2], [2, 3], [4, 3], [5, 4]].forEach(([from, to]) => out.push(['wood', chord[from], [chord[to][0], y]]));
      out.push(['wood', chord[3], [chord[2][0], y]], ['wood', chord[3], [chord[4][0], y]]);
      return out;
    },
    // steel where the herd stands longest, wood at the ends
    circus: s => [road(s), ...fan(s, 'wood', s.anchors[2], [0.14]), ...fan(s, 'steel', s.anchors[2], [0.3, 0.46]),
      ...fan(s, 'steel', s.anchors[3], [0.54, 0.7]), ...fan(s, 'wood', s.anchors[3], [0.86])],
    // two stays of rope to each side of the mast, and two props from the rock under it
    rush: s => [road(s), ...fan(s, 'rope', s.anchors[3], [0.15, 0.3, 0.7, 0.85]), ...fan(s, 'wood', s.anchors[2], [0.42, 0.58])],
    // props from the left bank, the rock and the right bank up to the edges of the ship's room, and two stays from the
    // tower over it (more stays than that, and their pull along the road is more than the road's last piece takes)
    chasm: s => [road(s), ...fan(s, 'wood', s.anchors[2], [0.07]), ...fan(s, 'wood', s.anchors[4], [0.16, 0.28, 0.4, 0.52]),
      ...fan(s, 'rope', s.anchors[5], [0.6, 0.7]), ...fan(s, 'wood', s.anchors[3], [0.8, 0.9])],
  };
};
