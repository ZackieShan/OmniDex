/* =============================================================================
   The catch moment
   -----------------------------------------------------------------------------
   When an aircraft enters the catch circle the server marks its contact with
   `caught: {id, at, first}` (one id per sighting). This watches every update —
   on any screen, not only the live view — and celebrates each catch once:

     shiny, Legendary, Epic      a card flips over, full screen, with rays
     Rare                        the same card, without the fireworks
     first catch of an ordinary  a small card slides down from the top and
       aircraft                    leaves again; nothing is interrupted
     an old friend coming back   nothing (the live list shows it)

   The card starts with what the live feed already knows and fills in the rest
   (its nickname from the AI card, why it is this rare) when the plane's page
   answers. One at a time; the rest wait their turn.

   Also here: the frame-rate check that puts `lite` on <html> when the screen
   cannot keep up (a small computer behind a wall display), which switches the
   decorative motion off. ?lite=1 or ?lite=0 in the address forces it either way.
   ============================================================================= */
(function () {
  'use strict';

  var HOLD = { shiny: 10000, legendary: 9000, epic: 7500, rare: 5500 };      // how long a card stays, ms
  var FRESH_SECONDS = 75;                 // a catch older than this when first seen is not celebrated (a page just opened)
  var celebrated = loadSeen();
  var queue = [];
  var showing = null;                     // {timer, catch}
  var miniTimer = null;

  // ── which catches have had their moment (survives a reload) ───────────────
  function loadSeen() {
    try { return new Set(JSON.parse(sessionStorage.getItem('omnidex-celebrated') || '[]')); } catch (e) { return new Set(); }
  }
  function remember(id) {
    celebrated.add(id);
    try { sessionStorage.setItem('omnidex-celebrated', JSON.stringify(Array.from(celebrated).slice(-300))); } catch (e) { /* private mode */ }
  }

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function rarityOf(c) {
    var key = String((c && c.rarity) || 'common').toLowerCase();
    return (window.RARITY && window.RARITY[key]) ? key : (typeof RARITY !== 'undefined' && RARITY[key] ? key : 'common');
  }
  function levelOf(c) {
    var rarity = rarityOf(c);
    if (c.shiny) return 'shiny';
    if (rarity === 'legendary' || rarity === 'epic' || rarity === 'rare') return rarity;
    if (c.caught && c.caught.first) return 'mini';
    return null;
  }
  function covered() {
    // Something more important has the whole screen: a weather warning, an achievement party.
    return !!(document.getElementById('wx-takeover') || document.querySelector('.ach-party'));
  }
  function busy() {
    // Not while a game is being played, a pop-up is open, or the day is being replayed.
    if (window.REPLAY_ACTIVE) return true;
    var modal = document.getElementById('info-modal');
    if (modal && !modal.classList.contains('hidden')) return true;
    var stage = document.getElementById('game-stage');
    if (typeof SkyDex !== 'undefined' && SkyDex.currentView === 'games' && stage && stage.children.length) return true;
    return false;
  }

  // ── watching the feed ─────────────────────────────────────────────────────
  function watch(contacts) {
    if (!Array.isArray(contacts)) return;
    var now = Date.now() / 1000;
    contacts.forEach(function (c) {
      if (!c || !c.caught || c.caught.id == null) return;
      var id = 'air:' + c.caught.id;
      if (celebrated.has(id)) return;
      remember(id);
      if (now - (c.caught.at || 0) > FRESH_SECONDS) return;       // caught before this screen was looking
      var level = levelOf(c);
      if (!level) return;
      if (level === 'mini') { if (!covered()) mini(c, level); return; }
      if (busy() && !covered()) { mini(c, level); return; }        // mid-game: a small card, nothing interrupted
      queue.push({ contact: c, level: level, at: Date.now() });
      if (queue.length > 4) queue.splice(0, queue.length - 4);     // a busy minute: keep the latest few
      next();
    });
  }

  var waiting = null;
  function next() {
    if (showing) return;
    var now = Date.now();
    queue = queue.filter(function (item) { return now - item.at < 120000; });   // too late to cheer
    if (!queue.length) return;
    if (covered()) {                                   // wait for the warning or the party to be put away
      clearTimeout(waiting);
      waiting = setTimeout(next, 2500);
      return;
    }
    var item = queue.shift();
    show(item.contact, item.level);
  }

  // ── building blocks ───────────────────────────────────────────────────────
  var ANTENNA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 13v9M8 22h8"/><circle cx="12" cy="10" r="2"/><path d="M7.2 14.8a6.8 6.8 0 0 1 0-9.6M16.8 5.2a6.8 6.8 0 0 1 0 9.6"/></svg>';
  var GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/></svg>';

  function sourceChip(source, extra) {
    if (source === 'radio') return '<span class="src-chip src-radio ' + (extra || '') + '" title="Heard by our own antenna">' + ANTENNA + 'Our antenna</span>';
    if (source === 'web') return '<span class="src-chip src-web ' + (extra || '') + '" title="Filled in from the web feed">' + GLOBE + 'Web</span>';
    return '';
  }
  function stars(rarity) {
    var info = (typeof RARITY !== 'undefined' && RARITY[rarity]) || { stars: 1, label: 'Common' };
    var html = '<span class="rarity-stars rarity-' + rarity + '" title="' + info.label + '">';
    for (var i = 0; i < 5; i++) html += '<span class="star">' + (i < info.stars ? '★' : '☆') + '</span>';
    return html + '</span><span class="rarity-word">' + esc(info.label) + '</span>';
  }
  function typeBadge(c) {
    try { return renderTypeIcon(primaryType(c)); } catch (e) { return ''; }
  }
  function photoHtml(c, width) {
    var hex = String(c.hex || '').replace(/[^0-9A-Za-z~]/g, '');
    if (c.photo_url && hex) {
      return '<img src="/api/photo/' + hex + '?w=' + (width || 960) + '" alt="" decoding="async" onerror="this.outerHTML=this.dataset.fallback" data-fallback="' + esc(typeBadge(c)) + '">';
    }
    return typeBadge(c);
  }
  var SHINY_WHY = {
    first_of_type: 'The first of its kind ever caught here!',
    milestone: 'A milestone catch for the whole house!',
    first_of_day: 'The first catch of the day!'
  };
  function bannerText(level, c) {
    if (level === 'shiny') return 'Shiny catch';
    if (level === 'legendary') return 'Legendary catch';
    if (level === 'epic') return 'Epic catch';
    if (level === 'rare') return 'Rare catch';
    return 'New to your Dex';
  }
  function nameOf(c) {
    return c.callsign || c.registration || c.hex || 'Unknown';
  }
  function subLine(c, title) {
    var model = c.model || c.type_code || '';
    if (model === title) model = '';                    // already the headline
    var who = c.airline_name || c.operator || '';
    return [c.registration && c.registration !== nameOf(c) ? c.registration : '', model, who].filter(Boolean).join(' · ');
  }
  function routeLine(c) {
    var from = c.origin_city || c.origin_iata || c.origin_icao, to = c.dest_city || c.dest_iata || c.dest_icao;
    return from && to ? from + ' → ' + to : '';
  }

  // ── the full card ─────────────────────────────────────────────────────────
  function stageEl() {
    var el = document.getElementById('catch-stage');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'catch-stage';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-live', 'polite');
    var sparkles = '';
    var spots = [[12, 18], [84, 14], [8, 62], [90, 58], [24, 84], [72, 88], [50, 7], [38, 30], [64, 34]];
    spots.forEach(function (spot, i) { sparkles += '<i style="left:' + spot[0] + '%;top:' + spot[1] + '%;animation-delay:' + (i * 0.21).toFixed(2) + 's"></i>'; });
    el.innerHTML = '<div class="cs-rays"></div><div class="cs-sparkles">' + sparkles + '</div>' +
      '<div class="cs-wrap"><div class="cs-card">' +
      '<div class="cs-face cs-back">CAUGHT</div>' +
      '<div class="cs-face cs-front"></div>' +
      '</div></div>';
    el.addEventListener('click', function (event) {
      if (event.target.closest('.cs-go')) { var hex = showing && showing.hex; close(); if (hex && window.openDex) openDex(hex); return; }
      close();                                        // a tap anywhere puts it away
    });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && showing) close(); });
    document.body.appendChild(el);
    return el;
  }

  function frontHtml(c, level, more) {
    var rarity = rarityOf(c);
    var card = more && more.ai_card;
    var title = (card && card.title) || c.model || nameOf(c);
    var why = [];
    if (c.shiny) why.push('<b>' + esc(SHINY_WHY[c.shiny_reason] || 'A shiny catch!') + '</b>');
    var reason = more && more.airframe && more.airframe.rarity_reason;
    if (reason) why.push(esc(reason));
    var route = routeLine(c);
    return '<div class="cs-banner">' + esc(bannerText(level, c)) + '</div>' +
      '<div class="cs-photo">' + photoHtml(c) +
        (c.dex_number ? '<span class="cs-dexno">#' + esc(c.dex_number) + '</span>' : '') +
        sourceChip(c.source, 'cs-src') + '</div>' +
      '<div class="cs-timer"><i></i></div>' +
      '<div class="cs-body">' +
        '<div class="cs-title">' + esc(title) + '</div>' +
        '<div class="cs-sub">' + esc([nameOf(c), subLine(c, title)].filter(Boolean).join(' · ')) + '</div>' +
        '<div class="cs-meta">' + stars(rarity) + (c.caught && c.caught.first ? '<span class="new-chip">New</span>' : '') +
          (route ? '<span class="cs-route">' + esc(route) + '</span>' : '') + '</div>' +
        (why.length ? '<div class="cs-why">' + why.join(' ') + '</div>' : '') +
        '<div class="cs-actions"><button type="button" class="cs-go">See its card</button><button type="button" class="cs-close">Nice!</button></div>' +
      '</div>';
  }

  function show(c, level) {
    var el = stageEl();
    var hold = HOLD[level] || 5500;
    var hex = String(c.hex || '').replace(/[^0-9A-Za-z~]/g, '');
    el.dataset.rarity = rarityOf(c);
    el.classList.toggle('shiny', level === 'shiny');
    el.classList.toggle('big', level === 'shiny' || level === 'legendary' || level === 'epic');
    el.classList.remove('flipped');
    el.style.setProperty('--cs-hold', (hold / 1000) + 's');
    el.querySelector('.cs-front').innerHTML = frontHtml(c, level, null);
    showing = { hex: hex, level: level, contact: c, timers: [] };
    void el.offsetWidth;                               // let the starting position take hold before it animates
    el.classList.add('on');
    sound(level);
    showing.timers.push(setTimeout(function () { el.classList.add('flipped'); }, 650));
    showing.timers.push(setTimeout(close, 650 + 750 + hold));
    // The rest of the story, when the plane's page answers (and once more if its card was still being written).
    if (hex) fill(hex, c, level, 0);
  }

  function fill(hex, c, level, tries) {
    fetch('/api/airframe/' + hex).then(function (res) { return res.ok ? res.json() : null; }).then(function (more) {
      if (!more || !showing || showing.hex !== hex) return;
      var el = document.getElementById('catch-stage');
      var front = el && el.querySelector('.cs-front');
      if (!front) return;
      var timer = front.querySelector('.cs-timer i');
      var left = timer ? getComputedStyle(timer).transform : '';
      front.innerHTML = frontHtml(c, level, more);
      var fresh = front.querySelector('.cs-timer i');          // keep the countdown where it was
      if (fresh && left && left !== 'none') { fresh.style.transition = 'none'; fresh.style.transform = left; void fresh.offsetWidth; fresh.style.transition = ''; fresh.style.transform = ''; }
      if (more.ai_writing && tries < 1) showing.timers.push(setTimeout(function () { fill(hex, c, level, tries + 1); }, 7000));
    }).catch(function () { /* the card stands as it is */ });
  }

  function close() {
    var el = document.getElementById('catch-stage');
    if (!showing || !el) return;
    var was = showing;
    showing.timers.forEach(clearTimeout);
    showing = null;
    el.classList.remove('on');
    setTimeout(function () {
      el.classList.remove('flipped');
      // Who called it? — asked once the card is out of the way, for the catches worth a credit.
      if ((was.level === 'epic' || was.level === 'legendary' || (was.contact.shiny_reason === 'first_of_type')) && window.askSpotter && !busy()) {
        try { askSpotter(nameOf(was.contact), 'air'); } catch (e) { /* no spotter prompt */ }
      }
      setTimeout(next, 500);
    }, 280);
  }

  function sound(level) {
    try {
      if (typeof SkyDexAudio === 'undefined') return;
      SkyDexAudio.playCatchJingle();
      if (level === 'shiny' || level === 'legendary' || level === 'epic') setTimeout(function () { SkyDexAudio.playShinySparkle(); }, 750);
    } catch (e) { /* sound is optional */ }
  }

  // ── the small card ────────────────────────────────────────────────────────
  function mini(c, level) {
    var el = document.getElementById('catch-mini');
    if (!el) {
      el = document.createElement('div');
      el.id = 'catch-mini';
      el.addEventListener('click', function () { var hex = el.dataset.hex; el.classList.remove('on'); if (hex && window.openDex) openDex(hex); });
      document.body.appendChild(el);
    }
    var kicker = level === 'mini' ? 'New to your Dex' : bannerText(level, c);
    el.dataset.hex = String(c.hex || '').replace(/[^0-9A-Za-z~]/g, '');
    el.dataset.rarity = rarityOf(c);
    el.innerHTML = '<div class="cm-thumb">' + photoHtml(c, 240) + '</div><div class="cm-text">' +
      '<div class="cm-kicker">' + esc(kicker) + (c.dex_number ? ' · #' + esc(c.dex_number) : '') + '</div>' +
      '<div class="cm-title">' + esc(c.model || nameOf(c)) + '</div>' +
      '<div class="cm-sub">' + esc([nameOf(c), c.airline_name || c.operator || ''].filter(Boolean).join(' · ')) + '</div></div>';
    void el.offsetWidth;
    el.classList.add('on');
    try { if (typeof SkyDexAudio !== 'undefined' && level === 'mini') SkyDexAudio.playCatchJingle(); } catch (e) { /* optional */ }
    clearTimeout(miniTimer);
    miniTimer = setTimeout(function () { el.classList.remove('on'); }, 4200);
  }

  // ── can this screen keep up? ──────────────────────────────────────────────
  function decideLite() {
    var root = document.documentElement;
    var asked = new URLSearchParams(location.search).get('lite');
    try {
      if (asked === '1' || asked === '0') localStorage.setItem('omnidex-lite', asked);
      var kept = localStorage.getItem('omnidex-lite');
      if (kept === '1') { root.classList.add('lite'); return; }
      if (kept === '0') return;
    } catch (e) { /* no storage: measure every time */ }
    var frames = 0, started = 0;
    function tick(now) {
      if (!started) started = now;
      frames++;
      if (now - started < 1500) { requestAnimationFrame(tick); return; }
      var fps = frames / ((now - started) / 1000);
      if (document.visibilityState === 'visible' && fps < 40) root.classList.add('lite');
    }
    setTimeout(function () { if (document.visibilityState === 'visible') requestAnimationFrame(tick); }, 4000);   // after the first rush of loading
  }
  decideLite();

  var LEVELS = ['shiny', 'legendary', 'epic', 'rare', 'mini'];

  /** Play the moment with a made-up catch, or with `contact` — to try it out, or to show someone. */
  function demo(level, contact) {
    if (LEVELS.indexOf(level) < 0) level = 'epic';
    var c = contact || { hex: 'DEMO01', callsign: 'DEMO123', registration: 'N123DX', model: 'Grumman Mallard', operator: 'A demo for the screen', dex_number: 1234, source: 'radio' };
    c = Object.assign({}, c, { shiny: level === 'shiny', shiny_reason: level === 'shiny' ? (c.shiny_reason || 'first_of_day') : null,
      caught: { id: 'demo', at: Date.now() / 1000, first: level === 'mini' || !contact } });
    if (level === 'legendary' || level === 'epic' || level === 'rare') c.rarity = level;      // the card says what it is asked to show
    else if (!c.rarity) c.rarity = 'common';
    if (level === 'mini') { mini(c, 'mini'); return; }
    queue.push({ contact: c, level: level, at: Date.now() });
    next();
  }

  // ?demo=shiny in the address (or legendary, epic, rare, mini) plays the moment once, with an
  // aircraft picked from the family's own Dex — a way to see it without waiting for a catch.
  (function () {
    var level = new URLSearchParams(location.search).get('demo');
    if (LEVELS.indexOf(level) < 0) return;
    setTimeout(function () {
      fetch('/api/dex').then(function (res) { return res.json(); }).then(function (dex) {
        var list = (Array.isArray(dex) ? dex : (dex.airframes || [])).filter(function (a) { return a.photo_url; });
        var a = list[Math.floor(Math.random() * list.length)];
        if (!a) { demo(level); return; }
        demo(level, { hex: a.hex, callsign: a.registration || a.hex, registration: a.registration, model: a.model, type_code: a.type_code, operator: a.operator,
          rarity: a.rarity, dex_number: a.dex_number, photo_url: a.photo_url, primary_type: a.primary_type, source: 'radio' });
      }).catch(function () { demo(level); });
    }, 2500);
  })();

  window.CatchCard = { watch: watch, sourceChip: sourceChip, demo: demo, close: close };
})();
