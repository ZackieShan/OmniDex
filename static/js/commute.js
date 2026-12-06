/* The Road view's first two pages: the household's own drives to work and back, and
 * "fill up now, or wait".
 *
 * The places are named in /admin (Road). The server asks TomTom and the price pages; this
 * script only draws what /api/commute and /api/fuel say:
 *
 *   The Commute   a card for each place: the drive right now against the usual one, when to
 *                 leave (or when you would arrive), the other ways of driving it, what is slow
 *                 on the way, and a row of bars: the usual drive by leaving time on this day
 *                 of the week. Tap a bar to read it.
 *   Fill Up or    what the pump price is likely to do in the next two weeks, why, how often
 *   Wait          that has been right, and the last half year of the two prices it goes by.
 *
 * landdex.js makes room for both at the top of the Road view (RoadHome.shell) and opens them
 * (RoadHome.open); the rest of the view is drawn under them as before.
 */
(function () {
  'use strict';

  var commute = null;       // the last answer of /api/commute
  var gotAt = 0;            // when it came (this screen's clock, ms)
  var fuel = null;          // the last answer of /api/fuel
  var way = 'auto';         // 'auto' until somebody taps To work / Coming home
  var picked = {};          // place name -> the bar somebody tapped
  var timer = null, again = null, fuelAgain = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function hhmm(m) {
    m = ((Math.round(m) % 1440) + 1440) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  }
  function span(n) { return n >= 90 ? Math.floor(n / 60) + ' h ' + (n % 60) + ' min' : n + ' min'; }
  function money(x) { return '$' + Number(x).toFixed(2); }
  function showing() {
    var view = document.getElementById('view-land-road');
    return !!(view && view.classList.contains('active') && !document.hidden);
  }
  // the server's minute of the day when it answered, moved on by the time since
  function nowMin() { return commute ? commute.now_min + (Date.now() - gotAt) / 60000 : 0; }

  // ---- the usual drive by leaving time: a row of bars ---------------------------
  var W = 600, H = 62, TOP = 12, BASE = 48;
  function bars(p, d, close) {
    var H = close ? 44 : 62, BASE = close ? 31 : 48;             // four places: lower bars
    var c = p.curve, n = c.length, most = 1, least = 1e9, i;
    for (i = 0; i < n; i++) { most = Math.max(most, c[i].minutes); least = Math.min(least, c[i].minutes); }
    var step = W / n, wide = step - 2, now = nowMin();
    var at = d.day_is_today ? Math.floor((now - d.window[0]) / d.slot) : -1;
    var leave = p.leave_by ? Math.floor((p.leave_by.m - d.window[0]) / d.slot) : -1;
    var mine = picked[p.name];
    var out = '<svg class="cm-bars" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="The usual drive by leaving time">';
    var saidLow = false, saidHigh = false;
    for (i = 0; i < n; i++) {
      var h = Math.max(3, (BASE - TOP) * c[i].minutes / most), x = i * step + 1, y = BASE - h, r = Math.min(3, wide / 2, h);
      var cls = 'cm-bar' + (i === at ? ' now' : '') + (i === leave ? ' leave' : '') + (i === mine ? ' picked' : '');
      // a bar with a rounded top, standing on the line
      out += '<path class="' + cls + '" d="M' + x.toFixed(1) + ' ' + BASE + 'V' + (y + r).toFixed(1) + 'q0 ' + (-r) + ' ' + r + ' ' + (-r) +
        'h' + (wide - 2 * r).toFixed(1) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + BASE + 'z"/>';
      // the quickest and the slowest are written out; so is the one somebody tapped
      var low = c[i].minutes === least && !saidLow && most > least, high = c[i].minutes === most && !saidHigh && most > least;
      if (low) saidLow = true;
      if (high) saidHigh = true;
      if (low || high || i === mine) out += '<text class="cm-num" x="' + (x + wide / 2).toFixed(1) + '" y="' + (y - 3).toFixed(1) + '">' + c[i].minutes + '</text>';
      if (c[i].m % 60 === 0) out += '<text class="cm-hour" x="' + (x + wide / 2).toFixed(1) + '" y="' + (H - 3) + '">' + hhmm(c[i].m) + '</text>';
    }
    for (i = 0; i < n; i++) out += '<rect class="cm-hit" data-bar="' + i + '" x="' + (i * step).toFixed(1) + '" y="0" width="' + step.toFixed(1) + '" height="' + H + '"/>';
    return out + '</svg>';
  }

  function read(p, d) {
    var c = p.curve, i = picked[p.name];
    if (i != null && c[i]) {
      return 'Leave at <b>' + hhmm(c[i].m) + '</b>: usually ' + span(c[i].minutes) + ', ' + (d.way === 'to' ? 'there' : 'home') + ' by <b>' + hhmm(c[i].m + c[i].minutes) + '</b>';
    }
    if (p.quickest && p.slowest && p.slowest.minutes > p.quickest.minutes) {
      return 'A usual ' + esc(d.day) + ': quickest leaving at <b>' + hhmm(p.quickest.m) + '</b> (' + span(p.quickest.minutes) + '), slowest at <b>' +
        hhmm(p.slowest.m) + '</b> (' + span(p.slowest.minutes) + ')';
    }
    return 'A usual ' + esc(d.day) + ': about ' + span(c[0].minutes) + ' whenever you leave';
  }

  // ---- one place ---------------------------------------------------------------------
  function card(p, d, close) {
    if (p.problem) return '<div class="cm-card"><div class="cm-head"><span class="cm-name">' + esc(p.name) + '</span></div><div class="cm-note">' + esc(p.problem) + '</div></div>';
    var out = '<div class="cm-card" data-place="' + esc(p.name) + '">';
    var right = [];
    if (p.miles != null) right.push(p.miles + ' mi');
    if (p.round_trip) right.push('there and back about ' + money(p.round_trip.dollars) + ' of fuel');
    out += '<div class="cm-head"><span class="cm-name">' + esc(p.name) + '</span><span class="cm-far">' + right.join(' · ') + '</span></div>';

    if (p.minutes != null) {
      var chip = '';
      if (p.against_usual != null) {
        chip = p.against_usual >= 3 ? '<b class="cm-chip slow">+' + p.against_usual + ' min on usual</b>'
          : p.against_usual <= -3 ? '<b class="cm-chip quick">' + (-p.against_usual) + ' min quicker than usual</b>'
          : '<b class="cm-chip">as usual</b>';
      }
      var under = [];
      if (p.usual != null) under.push('usual ' + p.usual);
      if (p.empty != null) under.push('empty road ' + p.empty);
      var when;
      if (p.leave_by) {
        var togo = Math.round(p.leave_by.m - nowMin());
        var count = !d.day_is_today ? 'on ' + esc(d.day) : togo > 90 ? '' : togo >= 1 ? 'in ' + togo + ' min' : togo > -1 ? 'now' : (-togo) + ' min ago';
        when = '<div class="cm-when' + (d.day_is_today && togo < 1 ? ' late' : '') + '"><b>Leave by ' + hhmm(p.leave_by.m) + '</b><span>to be there by ' + esc(p.leave_by.for) +
          (count ? ' · ' + count : '') + (p.leave_by.heavier ? ' · heavier traffic today' : '') + '</span></div>';
      } else if (d.way === 'home' && p.home_by) {
        when = '<div class="cm-when"><b>Home by ' + esc(p.home_by.at) + '</b><span>leaving at ' + esc(p.home_by.leave) + ' on a usual day · ' + esc(p.arrive) + ' if leaving now</span></div>';
      } else {
        when = '<div class="cm-when"><b>' + (d.way === 'to' ? 'There' : 'Home') + ' by ' + esc(p.arrive) + '</b><span>leaving now</span></div>';
      }
      out += '<div class="cm-main"><div class="cm-big">' + p.minutes + '<small> min</small>' + chip + '<span class="cm-under">' + under.join(' · ') + '</span></div>' + when + '</div>';

      var ways = (p.ways || []).map(function (w, i) {
        return '<span class="cm-way' + (i === 0 ? ' best' : '') + '">' + esc(w.via || 'another way') + ' <b>' + w.minutes + '</b></span>';
      });
      if (p.train) {
        ways.push('<span class="cm-way train">&#128646; ' + (window.fmtTimeEST ? window.fmtTimeEST(p.train.depart) : '') + ' <b>' + p.train.minutes + '</b> to ' + esc(p.train.station) + '</span>');
      }
      // what is slow on the way that was chosen, or that nothing is
      var trouble = (p.trouble || []).map(function (t) {
        var where = t.miles != null ? ' ' + t.miles + ' mi, ' + t.in_miles + ' mi in' : '';
        return '<span class="cm-trouble">&#9888; <b>' + esc(t.road || 'On the way') + '</b> ' + esc(t.kind.toLowerCase()) + where + ' · <b>+' + t.delay_min + ' min</b></span>';
      });
      var held = trouble.length ? trouble[0] : '<span class="cm-clear">&#10003; no hold-ups</span>';
      if (!close) out += '<div class="cm-ways">' + ways.join('') + held + '</div>';
    } else {
      out += '<div class="cm-note">' + (d.live ? 'No live time for this drive just now.' : 'Live times need the TomTom key.') + '</div>';
    }

    if (p.curve && p.curve.length) {
      var marks = [];
      if (d.day_is_today && nowMin() >= d.window[0] && nowMin() < d.window[1] + d.slot) marks.push('<i class="now"></i>now');
      if (p.leave_by) marks.push('<i class="leave"></i>leave by');
      // with four places there is one line under the bars: what is slow (or the bar that was tapped), and the way taken
      var below = !close ? '<span>' + read(p, d) + '</span>'
        : picked[p.name] != null ? '<span>' + read(p, d) + '</span>'
        : (p.minutes != null ? held.replace('cm-trouble', 'cm-trouble left').replace('cm-clear', 'cm-clear left') : '<span></span>') + (p.via ? '<span class="cm-marks">by ' + esc(p.via) + '</span>' : '');
      out += bars(p, d, close) + '<div class="cm-read">' + below + (marks.length ? '<span class="cm-marks">' + marks.join(' ') + '</span>' : '') + '</div>';
    } else if (p.learning) {
      out += '<div class="cm-note">Learning the usual drive for a ' + esc(d.day) + '…</div>';
    }
    return out + '</div>';
  }

  function strip() {
    if (!fuel || !fuel.ok || !fuel.headline) return '';
    return '<button type="button" class="cm-fuel ' + esc(fuel.verdict) + '" data-go="fuel">&#9981; ' + money(fuel.price) + ' · <b>' + esc(fuel.headline) + '</b> &rsaquo;</button>';
  }

  function drawCommute() {
    var box = document.getElementById('commute-box');
    if (!box) return;
    var d = commute;
    if (!d) { box.innerHTML = '<div class="ds-empty">Checking your drives…</div>'; return; }
    var title = box.previousElementSibling;
    if (title && title.classList.contains('dex-section-title')) title.textContent = 'The Commute — ' + (d.way === 'to' ? 'to work' : 'coming home');
    var html = '<div class="cm-top"><div class="cm-pick" role="tablist">' +
      '<button type="button" class="rt-btn' + (d.way === 'to' ? ' active' : '') + '" data-way="to">To work</button>' +
      '<button type="button" class="rt-btn' + (d.way === 'home' ? ' active' : '') + '" data-way="home">Coming home</button></div>' +
      (strip() || '<div class="cm-key">Bars: the usual drive by leaving time. Tap one.</div>') + '</div>';
    if (d.note) html += '<div class="cm-note wide">' + esc(d.note) + '</div>';
    var close = (d.places || []).length > 3;
    html += (d.places || []).map(function (p) { return card(p, d, close); }).join('');
    box.innerHTML = html;
    // (its other classes are left alone: on the wall, the page that is not showing is hidden by one)
    for (var n = 1; n <= 4; n++) box.classList.toggle('places-' + n, n === (d.places || []).length);
  }

  // ---- fill up or wait ---------------------------------------------------------------
  var FW = 600, FH = 236, L = 40, R = 92, T = 8, B = 20;
  function chart(f) {
    var pump = f.chart.pump, whole = f.chart.wholesale, all = pump.concat(whole), i;
    if (pump.length < 2) return '';
    var t0 = Date.parse(pump[0][0]), t1 = Math.max(Date.parse(pump[pump.length - 1][0]), whole.length ? Date.parse(whole[whole.length - 1][0]) : 0);
    var lo = 1e9, hi = 0;
    for (i = 0; i < all.length; i++) { lo = Math.min(lo, all[i][1]); hi = Math.max(hi, all[i][1]); }
    lo = Math.floor(lo * 2) / 2; hi = Math.ceil(hi * 2) / 2;
    if (hi - lo < 0.5) hi = lo + 0.5;
    function X(day) { return L + (FW - L - R) * (Date.parse(day) - t0) / Math.max(1, t1 - t0); }
    function Y(v) { return T + (FH - T - B) * (hi - v) / (hi - lo); }
    function line(points) { return points.map(function (p, k) { return (k ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join(''); }
    var out = '<svg class="fu-chart" viewBox="0 0 ' + FW + ' ' + FH + '" role="img" aria-label="The pump price and the wholesale price over the last half year">';
    for (var v = lo; v <= hi + 0.001; v += 0.5) {
      out += '<line class="fu-grid" x1="' + L + '" x2="' + (FW - R) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '"/>' +
        '<text class="fu-tick" x="' + (L - 5) + '" y="' + (Y(v) + 3.5).toFixed(1) + '" text-anchor="end">$' + v.toFixed(2) + '</text>';
    }
    var month = -1;
    pump.forEach(function (p) {
      var day = new Date(p[0] + 'T12:00:00');
      if (day.getMonth() !== month) {
        month = day.getMonth();
        if (X(p[0]) < FW - R - 16) out += '<text class="fu-tick" x="' + X(p[0]).toFixed(1) + '" y="' + (FH - 5) + '">' + day.toLocaleString('en-US', { month: 'short' }) + '</text>';
      }
    });
    out += '<path class="fu-line whole" d="' + line(whole) + '"/><path class="fu-line pump" d="' + line(pump) + '"/>';
    // each line is named where it ends; the two names are kept from sitting on each other
    var pe = pump[pump.length - 1], we = whole.length ? whole[whole.length - 1] : null;
    var py = Y(pe[1]), wy = we ? Y(we[1]) : 0;
    if (we && Math.abs(py - wy) < 26) { var mid = (py + wy) / 2, above = py <= wy; py = mid + (above ? -13 : 13); wy = mid + (above ? 13 : -13); }
    out += '<circle class="fu-end pump" cx="' + X(pe[0]).toFixed(1) + '" cy="' + Y(pe[1]).toFixed(1) + '" r="4"/>' +
      '<text class="fu-name" x="' + (FW - R + 8) + '" y="' + (py - 1).toFixed(1) + '">Pump</text><text class="fu-val" x="' + (FW - R + 8) + '" y="' + (py + 11).toFixed(1) + '">' + money(pe[1]) + '</text>';
    if (we) {
      out += '<circle class="fu-end whole" cx="' + X(we[0]).toFixed(1) + '" cy="' + Y(we[1]).toFixed(1) + '" r="4"/>' +
        '<text class="fu-name" x="' + (FW - R + 8) + '" y="' + (wy - 1).toFixed(1) + '">Wholesale</text><text class="fu-val" x="' + (FW - R + 8) + '" y="' + (wy + 11).toFixed(1) + '">' + money(we[1]) + '</text>';
    }
    out += '<line class="fu-cross" id="fu-cross" x1="0" x2="0" y1="' + T + '" y2="' + (FH - B) + '" style="display:none"/>' +
      '<rect class="fu-hit" id="fu-hit" x="' + L + '" y="' + T + '" width="' + (FW - L - R) + '" height="' + (FH - T - B) + '"/></svg>';
    return out;
  }

  // the week under a finger: its two prices, read out under the picture
  function point(evt) {
    var svg = evt.currentTarget.ownerSVGElement, f = fuel;
    if (!svg || !f || !f.ok) return;
    var box = svg.getBoundingClientRect(), pump = f.chart.pump, whole = f.chart.wholesale;
    var x = (evt.clientX - box.left) / box.width * FW;
    var t0 = Date.parse(pump[0][0]), t1 = Math.max(Date.parse(pump[pump.length - 1][0]), whole.length ? Date.parse(whole[whole.length - 1][0]) : 0);
    var t = t0 + (x - L) / (FW - L - R) * (t1 - t0), best = 0, i;
    for (i = 1; i < pump.length; i++) if (Math.abs(Date.parse(pump[i][0]) - t) < Math.abs(Date.parse(pump[best][0]) - t)) best = i;
    var near = null;
    for (i = 0; i < whole.length; i++) if (whole[i][0] <= pump[best][0] || !near) near = whole[i];
    var cross = document.getElementById('fu-cross'), said = document.getElementById('fu-read');
    var cx = L + (FW - L - R) * (Date.parse(pump[best][0]) - t0) / Math.max(1, t1 - t0);
    if (cross) { cross.setAttribute('x1', cx.toFixed(1)); cross.setAttribute('x2', cx.toFixed(1)); cross.style.display = ''; }
    var day = new Date(pump[best][0] + 'T12:00:00').toLocaleString('en-US', { month: 'short', day: 'numeric' });
    if (said) said.innerHTML = 'Week of <b>' + day + '</b>: pump <b>' + money(pump[best][1]) + '</b>' + (near ? ' · wholesale <b>' + money(near[1]) + '</b> · the gap ' + money(pump[best][1] - near[1]) : '');
  }

  function drawFuel() {
    var box = document.getElementById('fuel-box');
    if (!box) return;
    var f = fuel;
    if (!f || !f.ok) { box.innerHTML = '<div class="ds-empty">' + esc((f && f.why) || 'Reading the price history…') + '</div>'; return; }
    var move = f.change_week, arrow = move > 0 ? '&#9650;' : move < 0 ? '&#9660;' : '';
    var cents = function (x) { return Math.abs(x) >= 0.995 ? money(Math.abs(x)) : Math.round(Math.abs(x) * 100) + '¢'; };
    var run = f.streak && f.streak.weeks >= 2 ? ' · ' + f.streak.weeks + ' weeks ' + (f.streak.way === 'up' ? 'rising' : 'falling') : '';
    var html = '<div class="fu-card ' + esc(f.verdict) + '"><div class="fu-top">' +
      '<div class="fu-word"><div class="fu-head">' + esc(f.headline) + '</div><div class="fu-says">' + esc(f.says) + '</div>' +
      (f.worth && f.verdict !== 'steady' && f.verdict !== 'unknown' ? '<div class="fu-worth">On a ' + f.fill_gallons + '-gallon fill that is about ' + money(f.worth) + '.</div>' : '') + '</div>' +
      '<div class="fu-price"><b>' + money(f.price) + '</b><span>a gallon · ' + esc(f.where) + '</span><span>week of ' + esc(f.week_said) +
      (move ? ' · <i class="' + (move > 0 ? 'up' : 'down') + '">' + arrow + ' ' + cents(move) + '</i> on the week before' : '') + '</span>' +
      (run || f.since ? '<span>' + [run.replace(' · ', ''), f.since ? esc(f.since) : ''].filter(Boolean).join(' · ') + '</span>' : '') + '</div></div>';
    html += '<div class="fu-legend"><span><i class="pump"></i>Pump price, each week</span><span><i class="whole"></i>Wholesale, each trading day' +
      (f.wholesale ? ' (to ' + esc(f.wholesale.day_said) + ')' : '') + '</span></div>' + chart(f) +
      '<div class="fu-read" id="fu-read">Tap the picture to read a week.</div>';
    if ((f.why || []).length) html += '<div class="fu-why"><b>Why.</b> ' + f.why.map(esc).join(' ') + '</div>';
    var r = f.record;
    if (r && (r.wait.said || r.fill.said)) {
      html += '<div class="fu-why"><b>How often is that right?</b> In the last ' + r.years + ' years it said &ldquo;wait&rdquo; ' + r.wait.said + ' times, and the price was lower two weeks on ' +
        r.wait.right + ' times. It said &ldquo;fill up&rdquo; ' + r.fill.said + ' times, and the price was higher ' + r.fill.right + ' times.</div>';
    }
    var drives = ((commute && commute.places) || []).filter(function (p) { return p.round_trip; });
    if (drives.length) {
      html += '<div class="fu-why"><b>What the drives cost at this price.</b> ' + drives.map(function (p) {
        return esc(p.name) + ' there and back: ' + p.round_trip.miles + ' mi, about ' + money(p.round_trip.dollars);
      }).join(' · ') + '.</div>';
    }
    html += '<div class="fu-note">Which station you choose matters more than the day: prices in one town differ by more than a week&rsquo;s move. ' +
      'Prices: ' + esc(f.source) + (f.read ? ', read ' + esc(f.read) : '') + '. Connecticut is not surveyed on its own.</div></div>';
    box.innerHTML = html;
    var hit = document.getElementById('fu-hit');
    if (hit) { hit.addEventListener('pointerdown', point); hit.addEventListener('pointermove', point); }
  }

  // ---- fetching ----------------------------------------------------------------------
  function loadCommute() {
    return fetch('/api/commute?way=' + encodeURIComponent(way)).then(function (r) { return r.json(); }).then(function (d) {
      commute = d; gotAt = Date.now();
      drawCommute();
      if (fuel && fuel.ok) drawFuel();                            // what the drives cost is said on the fuel page
      if (window.RoadHome.onPlaces) window.RoadHome.onPlaces(d);
      // curves still being learnt arrive within a minute: look again soon, a few times
      clearTimeout(again);
      if ((d.places || []).some(function (p) { return p.learning; }) && showing()) again = setTimeout(loadCommute, 12000);
    }).catch(function () { /* the old answer stays up */ });
  }

  function loadFuel() {
    return fetch('/api/fuel').then(function (r) { return r.json(); }).then(function (f) {
      fuel = f;
      drawFuel();
      drawCommute();                                              // the line under the cards
      clearTimeout(fuelAgain);
      if (f && f.reading && showing()) fuelAgain = setTimeout(loadFuel, 6000);
    }).catch(function () { /* the old answer stays up */ });
  }

  /** Make room at the top of the Road view, once: the two titled boxes this script fills. */
  function shell(el) {
    if (!el || document.getElementById('commute-box')) return;
    el.innerHTML = '<div class="dex-section-title">The Commute</div><div id="commute-box" class="cm-box"><div class="ds-empty">Checking your drives…</div></div>' +
      '<div class="dex-section-title" data-wall-break>Fill Up or Wait</div><div id="fuel-box"><div class="ds-empty">Reading the price history…</div></div>' +
      '<div id="road-rest-mark" hidden></div><div class="ds-empty" id="road-wait">Checking the roads…</div>';
    el.addEventListener('click', function (evt) {
      var t = evt.target.closest ? evt.target.closest('[data-way],[data-bar],[data-go]') : null;
      if (!t || !el.contains(t)) return;
      if (t.hasAttribute('data-way')) {
        way = t.getAttribute('data-way'); picked = {};
        if (commute) { commute.way = way; }
        loadCommute();
      } else if (t.hasAttribute('data-bar')) {
        var cardEl = t.closest('.cm-card');
        if (cardEl) { picked[cardEl.getAttribute('data-place')] = parseInt(t.getAttribute('data-bar'), 10); drawCommute(); }
      } else if (t.getAttribute('data-go') === 'fuel') {
        var tabs = document.querySelectorAll('#view-land-road .wall-pages .rt-btn'), found = false;
        for (var i = 0; i < tabs.length; i++) if (/^Fill Up/.test(tabs[i].textContent)) { tabs[i].click(); found = true; }
        var box = document.getElementById('fuel-box');
        if (!found && box) box.scrollIntoView({ block: 'start' });
      }
    });
  }

  /** The Road view has been opened: draw what is known, and ask again. */
  function open() {
    drawCommute();
    drawFuel();
    loadCommute();
    loadFuel();
    if (!timer) {
      timer = setInterval(function () {
        if (!showing()) return;
        loadCommute();                                             // the server decides what is stale
        if (!fuel || !fuel.ok) loadFuel();
      }, 60000);
    }
  }

  window.RoadHome = { shell: shell, open: open, places: function () { return commute; }, onPlaces: null,
                      _state: function () { return { commute: commute, fuel: fuel, way: way }; } };
})();
