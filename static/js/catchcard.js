/* =============================================================================
   The catch moment
   -----------------------------------------------------------------------------
   The server marks a contact `caught: {id, at, first, …}` while it is being
   logged (one id per sighting): an aircraft inside the catch circle, a vessel in
   range. This watches every update — on any screen, not only the live view —
   and celebrates each catch once.

   Aircraft
     shiny, Legendary, Epic      a card flips over, full screen, with rays
     Rare                        the same card, without the fireworks
     first catch of an ordinary  a small card slides down from the top and
       aircraft                    leaves again; nothing is interrupted
     an old friend coming back   nothing (the live list shows it)

   Vessels — their rarity comes from what kind of ship they are, so the ferry
   is "Rare" on every crossing. A ship is therefore celebrated the FIRST time it
   is ever seen (card for Rare and above, small card otherwise), and an Epic or
   Legendary one again when it comes back after a week or more away.

   The card starts with what the live feed already knows and fills in the rest
   when the detail page answers: a plane's nickname and what to look for (from
   its written card — the card waits a little while that is being written), a
   ship's fact. One at a time; the rest wait their turn.

   Also here: the frame-rate check that puts `lite` on <html> when the screen
   cannot keep up (a small computer behind a wall display), which switches the
   decorative motion off. ?lite=1 or ?lite=0 in the address forces it either way.
   ============================================================================= */
(function () {
  'use strict';

  var HOLD = { shiny: 10000, legendary: 9000, epic: 7500, rare: 5500, back: 6500 };   // how long a card stays, ms
  var LONGEST = 17000;                    // …however much it is extended while its text is being written
  var FRESH_SECONDS = 75;                 // a catch older than this when first seen is not celebrated (a page just opened)
  var BACK_AFTER_DAYS = 7;                // a great ship is welcomed back after this long away
  var BIG = { rare: 1, epic: 1, legendary: 1 };
  var celebrated = loadSeen();
  var awaitingName = {};                  // vessel sightings first seen before their name came over the radio
  var queue = [];
  var showing = null;                     // { item, timers, closer, began, ends }
  var miniTimer = null;
  var waiting = null;

  // ── which catches have had their moment (survives a reload) ───────────────
  function loadSeen() {
    try { return new Set(JSON.parse(sessionStorage.getItem('omnidex-celebrated') || '[]')); } catch (e) { return new Set(); }
  }
  function remember(key) {
    celebrated.add(key);
    try { sessionStorage.setItem('omnidex-celebrated', JSON.stringify(Array.from(celebrated).slice(-300))); } catch (e) { /* private mode */ }
  }

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function clean(id) { return String(id || '').replace(/[^0-9A-Za-z~]/g, ''); }
  function cap(word) { return word.charAt(0).toUpperCase() + word.slice(1); }
  function rarityKey(value) {
    var key = String(value || 'common').toLowerCase();
    return (typeof RARITY !== 'undefined' && RARITY[key]) ? key : 'common';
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

  // ── small pieces of a card ────────────────────────────────────────────────
  var ANTENNA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 13v9M8 22h8"/><circle cx="12" cy="10" r="2"/><path d="M7.2 14.8a6.8 6.8 0 0 1 0-9.6M16.8 5.2a6.8 6.8 0 0 1 0 9.6"/></svg>';
  var GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/></svg>';
  var EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var BULB = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.3 1.1 2.2h5c.1-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3z"/></svg>';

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
  function image(src, fallback) {
    return '<img src="' + src + '" alt="" decoding="async" onerror="this.outerHTML=this.dataset.fallback" data-fallback="' + esc(fallback) + '">';
  }

  // ── an aircraft's catch ───────────────────────────────────────────────────
  var SHINY_WHY = {
    first_of_type: 'The first of its kind ever caught here!',
    milestone: 'A milestone catch for the whole house!',
    first_of_day: 'The first catch of the day!'
  };

  function planeCatch(c, forced) {
    var rarity = rarityKey(c.rarity);
    var first = !!(c.caught && c.caught.first);
    var level = forced || (c.shiny ? 'shiny' : (BIG[rarity] ? rarity : (first ? 'mini' : null)));
    if (!level) return null;
    var hex = clean(c.hex);
    var name = c.callsign || c.registration || c.hex || 'Unknown';
    var model = c.model || c.type_code || '';
    var who = c.airline_name || c.operator || '';
    var from = c.origin_city || c.origin_iata || c.origin_icao, to = c.dest_city || c.dest_iata || c.dest_icao;
    var badge = '';
    try { badge = renderTypeIcon(primaryType(c)); } catch (e) { /* no icon set */ }
    var item = {
      kind: 'air', id: hex, level: level, rarity: rarity,
      banner: level === 'shiny' ? 'Shiny catch' : (level === 'mini' ? 'New to your Dex' : cap(level) + ' catch'),
      title: model || name, dexno: c.dex_number, source: c.source, isNew: first,
      route: from && to ? from + ' → ' + to : '',
      note: null, writing: false,
      miniTitle: model || name, miniSub: [name, who].filter(Boolean).join(' · '),
      spot: (level === 'epic' || level === 'legendary' || c.shiny_reason === 'first_of_type') ? { name: name, kind: 'air' } : null
    };
    var shinyWhy = c.shiny ? (SHINY_WHY[c.shiny_reason] || 'A shiny catch!') : '';
    var reason = '';
    function words() {
      item.sub = [name, c.registration && c.registration !== name ? c.registration : '', model !== item.title ? model : '', who].filter(Boolean).join(' · ');
      item.why = [shinyWhy ? '<b>' + esc(shinyWhy) + '</b>' : '', esc(reason)].filter(Boolean);
    }
    words();
    item.pictured = function () { return !!(c.photo_url && hex); };
    item.photo = function (width) {
      return item.pictured() ? image('/api/photo/' + hex + '?w=' + width, badge) : badge;
    };
    item.open = function () { if (window.openDex) openDex(hex); };
    // The rest of the story from the plane's page: why it is this rare, and — from its written
    // card — its nickname and what to look for. Asking also starts the card being written.
    item.more = !hex ? null : function () {
      return fetch('/api/airframe/' + hex).then(function (res) { return res.ok ? res.json() : null; }).then(function (more) {
        if (!more || more.error) return null;
        var card = more.ai_card || {};
        var changed = false, fresh = false;
        if (card.title && card.title !== item.title) { item.title = card.title; changed = fresh = true; }
        if (card.look_for && (!item.note || item.note.text !== card.look_for)) { item.note = { icon: EYE, text: card.look_for }; changed = fresh = true; }
        var why = (more.airframe && more.airframe.rarity_reason) || '';
        if (why && why !== reason) { reason = why; changed = true; }
        item.writing = !!more.ai_writing;
        words();
        return changed ? { fresh: fresh } : null;
      });
    };
    return item;
  }

  // ── a vessel's catch ──────────────────────────────────────────────────────
  function shipCatch(v, forced) {
    var rarity = rarityKey(v.rarity);
    var first = !!(v.caught && v.caught.first);
    var away = v.caught ? v.caught.away_days : null;
    var level = forced || (first ? (BIG[rarity] ? rarity : 'mini')
      : ((rarity === 'epic' || rarity === 'legendary') && away >= BACK_AFTER_DAYS ? 'back' : null));
    if (!level) return null;
    var mmsi = clean(v.mmsi);
    var name = String(v.name || '').trim() || v.callsign || ('MMSI ' + mmsi);
    var badge = '';
    try { badge = '<div class="type-badge-container" style="background:' + vesselColor(v) + ';color:#fff;">' + vesselIconSvg(v.icon) + '</div>'; } catch (e) { /* no icon set */ }
    var kid = '';
    try { kid = kidShipLine(v) + '.'; } catch (e) { /* no kid line */ }
    var hasPhoto = !!v.photo_url, flag = '';
    var item = {
      kind: 'sea', id: mmsi, level: level, rarity: rarity,
      banner: level === 'back' ? 'Welcome back' : (level === 'mini' ? 'New to your SeaDex' : cap(level) + ' catch'),
      title: name, dexno: v.dex_number, source: v.source, isNew: first,
      route: v.destination ? '→ ' + String(v.destination).trim() : '',
      note: null, writing: false,
      miniTitle: name, miniSub: [v.category || 'Vessel', kid.replace(/\.$/, '')].filter(Boolean).join(' · '),
      spot: (first && (level === 'epic' || level === 'legendary')) ? { name: name, kind: 'sea' } : null
    };
    function words() {
      var length = Number(v.length) > 0 ? Math.round(v.length) + ' m long' : '';
      item.sub = [v.category || 'Vessel', flag, length].filter(Boolean).join(' · ');
      var lead = first ? 'The first time this one has ever been seen from here!'
        : (away >= 1 ? 'Back after ' + Math.round(away) + ' days away.' : '');
      item.why = [lead ? '<b>' + esc(lead) + '</b>' : '', esc(kid)].filter(Boolean);
    }
    words();
    item.pictured = function () { return !!(hasPhoto && mmsi); };
    item.photo = function (width) {
      return item.pictured() ? image('/api/photo-vessel/' + mmsi + '?w=' + width, badge) : badge;
    };
    item.open = function () { if (window.openVessel) openVessel(mmsi); };
    item.more = !mmsi ? null : function () {
      return fetch('/api/vessel/' + mmsi).then(function (res) { return res.ok ? res.json() : null; }).then(function (more) {
        if (!more || more.error || !more.vessel) return null;
        var changed = false;
        if (more.vessel.photo_url && !hasPhoto) { hasPhoto = true; changed = true; }
        if (more.vessel.flag_name && more.vessel.flag_name !== flag) { flag = more.vessel.flag_name; changed = true; }
        if (more.vessel.dex_number && !item.dexno) { item.dexno = more.vessel.dex_number; changed = true; }
        if (more.type_fact && !item.note) { item.note = { icon: BULB, text: more.type_fact }; changed = true; }
        words();
        return changed ? { fresh: false } : null;
      });
    };
    return item;
  }

  // ── watching the feed ─────────────────────────────────────────────────────
  function watch(contacts, vessels) {
    var now = Date.now() / 1000;
    (Array.isArray(contacts) ? contacts : []).forEach(function (c) {
      if (!c || !c.caught || c.caught.id == null) return;
      var key = 'air:' + c.caught.id;
      if (celebrated.has(key)) return;
      remember(key);
      if (now - (c.caught.at || 0) > FRESH_SECONDS) return;       // caught before this screen was looking
      offer(planeCatch(c));
    });
    (Array.isArray(vessels) ? vessels : []).forEach(function (v) {
      if (!v || !v.caught || v.caught.id == null) return;
      var key = 'sea:' + v.caught.id;
      if (celebrated.has(key)) return;
      var age = now - (v.caught.at || 0);
      var fresh = age <= FRESH_SECONDS || awaitingName[key];
      if (fresh && !String(v.name || '').trim() && age < 600) { awaitingName[key] = true; return; }   // its name has not come over the radio yet
      remember(key);
      delete awaitingName[key];
      if (fresh) offer(shipCatch(v));
    });
  }

  function offer(item) {
    if (!item) return;
    if (item.level === 'mini') { if (!covered()) mini(item); return; }
    if (busy() && !covered()) { mini(item); return; }             // mid-game: a small card, nothing interrupted
    item.at = Date.now();
    queue.push(item);
    if (queue.length > 4) queue.splice(0, queue.length - 4);      // a busy minute: keep the latest few
    next();
  }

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
    show(queue.shift());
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
      var item = showing && showing.item;
      var go = !!event.target.closest('.cs-go');
      close();                                         // a tap anywhere puts it away
      if (go && item) item.open();
    });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && showing) close(); });
    document.body.appendChild(el);
    return el;
  }

  function frontHtml(item) {
    return '<div class="cs-banner">' + esc(item.banner) + '</div>' +
      '<div class="cs-photo' + (item.kind === 'sea' ? ' sea' : '') + (item.pictured() ? '' : ' plain') + '">' + item.photo(960) +
        (item.dexno ? '<span class="cs-dexno">#' + esc(item.dexno) + '</span>' : '') +
        sourceChip(item.source, 'cs-src') + '</div>' +
      '<div class="cs-timer"><i></i></div>' +
      '<div class="cs-body">' +
        '<div class="cs-title">' + esc(item.title) + '</div>' +
        (item.sub ? '<div class="cs-sub">' + esc(item.sub) + '</div>' : '') +
        '<div class="cs-meta">' + stars(item.rarity) + (item.isNew ? '<span class="new-chip">New</span>' : '') +
          (item.route ? '<span class="cs-route">' + esc(item.route) + '</span>' : '') + '</div>' +
        (item.why.length ? '<div class="cs-why">' + item.why.join(' ') + '</div>' : '') +
        (item.note ? '<div class="cs-note">' + item.note.icon + '<span>' + esc(item.note.text) + '</span></div>' : '') +
        '<div class="cs-actions"><button type="button" class="cs-go">See its card</button><button type="button" class="cs-close">Nice!</button></div>' +
      '</div>';
  }

  /** Draw the bar where the countdown stands now, and let it run out. */
  function drawBar() {
    var el = document.getElementById('catch-stage');
    var bar = el && el.querySelector('.cs-timer i');
    if (!bar || !showing || !showing.total) return;
    var left = Math.max(0, showing.ends - Date.now());
    bar.style.transition = 'none';
    bar.style.transform = 'scaleX(' + Math.min(1, left / showing.total).toFixed(3) + ')';
    void bar.offsetWidth;
    bar.style.transition = 'transform ' + left + 'ms linear';
    bar.style.transform = 'scaleX(0)';
  }

  /** Give the card `ms` on screen from now: the bar starts again, and the card goes when it is empty. */
  function countdown(ms) {
    if (!showing) return;
    ms = Math.max(1200, Math.min(ms, LONGEST - (Date.now() - showing.began)));
    clearTimeout(showing.closer);
    showing.total = ms;
    showing.ends = Date.now() + ms;
    showing.closer = setTimeout(close, ms);
    drawBar();
  }

  function show(item) {
    var el = stageEl();
    el.dataset.rarity = item.rarity;
    el.dataset.kind = item.kind;
    el.classList.toggle('shiny', item.level === 'shiny');
    el.classList.toggle('big', item.level === 'shiny' || item.level === 'legendary' || item.level === 'epic');
    el.classList.remove('flipped');
    el.querySelector('.cs-front').innerHTML = frontHtml(item);
    // `wanted`: how long it will stay once it has turned over; `total` stays 0 until that countdown starts.
    showing = { item: item, timers: [], closer: null, began: Date.now(), ends: 0, total: 0, wanted: HOLD[item.level] || 5500 };
    void el.offsetWidth;                               // let the starting position take hold before it animates
    el.classList.add('on');
    sound(item);
    showing.timers.push(setTimeout(function () { el.classList.add('flipped'); }, 650));
    showing.timers.push(setTimeout(function () { if (showing && showing.item === item) countdown(showing.wanted); }, 1400));
    showing.closer = setTimeout(close, LONGEST);       // a backstop until the countdown takes over
    if (item.more) fill(item, 0);
  }

  /** Ask the detail page for the rest and put it on the card — again while a card is still being written. */
  function fill(item, tries) {
    item.more().then(function (changed) {
      if (!showing || showing.item !== item) return;
      var el = document.getElementById('catch-stage');
      var front = el && el.querySelector('.cs-front');
      if (!front) return;
      var running = showing.total > 0;                   // has it turned over and started counting down?
      var left = running ? showing.ends - Date.now() : showing.wanted;
      var needs = left;
      if (changed) {
        front.innerHTML = frontHtml(item);
        if (changed.fresh) {                             // a nickname or a "look for" just arrived: time to read it
          var title = front.querySelector('.cs-title');
          if (title && tries > 0) title.classList.add('cs-pop');
          needs = Math.max(needs, 6500);
        }
      }
      if (item.writing && tries < 5) {                   // its card is being written right now: wait for it
        needs = Math.max(needs, 4200);
        showing.timers.push(setTimeout(function () { if (showing && showing.item === item) fill(item, tries + 1); }, 2500));
      }
      if (!running) showing.wanted = needs;
      else if (needs > left + 50) countdown(needs);      // more time: the bar starts again
      else if (changed) drawBar();                       // the bar was redrawn with the card: carry on from where it stood
    }).catch(function () { /* the card stands as it is */ });
  }

  function close() {
    var el = document.getElementById('catch-stage');
    if (!showing || !el) return;
    var was = showing;
    was.timers.forEach(clearTimeout);
    clearTimeout(was.closer);
    showing = null;
    el.classList.remove('on');
    setTimeout(function () {
      el.classList.remove('flipped');
      // Who called it? — asked once the card is out of the way, for the catches worth a credit.
      if (was.item.spot && window.askSpotter && !busy() && !covered()) {
        try { askSpotter(was.item.spot.name, was.item.spot.kind); } catch (e) { /* no spotter prompt */ }
      }
      setTimeout(next, 500);
    }, 280);
  }

  // ── sound ─────────────────────────────────────────────────────────────────
  /** A ship's horn: one long low note, made here (no sound files). */
  function horn() {
    if (typeof SkyDexAudio === 'undefined' || !SkyDexAudio.init()) return;
    var ctx = SkyDexAudio.ctx, t = ctx.currentTime;
    var out = ctx.createGain(), low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 520;
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.11, t + 0.08);
    out.gain.setValueAtTime(0.11, t + 0.75);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
    [116.5, 146.8].forEach(function (freq) {            // two notes a third apart, like a ferry
      var osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.connect(low);
      osc.start(t);
      osc.stop(t + 1.1);
    });
    low.connect(out);
    out.connect(ctx.destination);
  }

  function sound(item) {
    try {
      if (typeof SkyDexAudio === 'undefined') return;
      if (item.kind === 'sea') { horn(); setTimeout(function () { SkyDexAudio.playCatchJingle(); }, 900); return; }
      SkyDexAudio.playCatchJingle();
      if (item.level === 'shiny' || item.level === 'legendary' || item.level === 'epic') setTimeout(function () { SkyDexAudio.playShinySparkle(); }, 750);
    } catch (e) { /* sound is optional */ }
  }

  // ── the small card ────────────────────────────────────────────────────────
  function mini(item) {
    var el = document.getElementById('catch-mini');
    if (!el) {
      el = document.createElement('div');
      el.id = 'catch-mini';
      el.addEventListener('click', function () { var open = el._open; el.classList.remove('on'); if (open) open(); });
      document.body.appendChild(el);
    }
    el._open = item.open;
    el.dataset.rarity = item.rarity;
    el.innerHTML = '<div class="cm-thumb">' + item.photo(240) + '</div><div class="cm-text">' +
      '<div class="cm-kicker">' + esc(item.banner) + (item.dexno ? ' · #' + esc(item.dexno) : '') + '</div>' +
      '<div class="cm-title">' + esc(item.miniTitle) + '</div>' +
      '<div class="cm-sub">' + esc(item.miniSub) + '</div></div>';
    void el.offsetWidth;
    el.classList.add('on');
    try {
      if (item.level === 'mini' && typeof SkyDexAudio !== 'undefined') { if (item.kind === 'sea') horn(); else SkyDexAudio.playCatchJingle(); }
    } catch (e) { /* optional */ }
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

  // ── trying it out ─────────────────────────────────────────────────────────
  var LEVELS = ['shiny', 'legendary', 'epic', 'rare', 'mini'];

  /** Play the moment with a made-up aircraft, or with `contact` — to try it out, or to show someone. */
  function demo(level, contact) {
    if (LEVELS.indexOf(level) < 0) level = 'epic';
    var c = contact || { hex: 'DEMO01', callsign: 'DEMO123', registration: 'N123DX', model: 'Grumman Mallard', operator: 'A demo for the screen', dex_number: 1234, source: 'radio' };
    c = Object.assign({}, c, { shiny: level === 'shiny', shiny_reason: level === 'shiny' ? (c.shiny_reason || 'first_of_day') : null,
      caught: { id: 'demo', at: Date.now() / 1000, first: level === 'mini' || !contact } });
    if (BIG[level]) c.rarity = level;                    // the card says what it is asked to show
    var item = planeCatch(c, level);
    if (level === 'mini') { mini(item); return; }
    item.at = Date.now();
    queue.push(item);
    next();
  }

  /** The same for a vessel: `how` is 'new' (first catch), 'back' (welcome back) or 'mini'. */
  function demoShip(how, vessel) {
    var v = Object.assign({ mmsi: '366000001', name: 'DEMO PRINCESS', category: 'Superyacht', icon: 'yacht', rarity: 'Epic', length: 72, destination: 'NEWPORT', speed: 11 }, vessel || {});
    v.caught = { id: 'demo', at: Date.now() / 1000, first: how !== 'back', away_days: how === 'back' ? 12 : null };
    var item = shipCatch(v, how === 'mini' ? 'mini' : (how === 'back' ? 'back' : (BIG[rarityKey(v.rarity)] ? rarityKey(v.rarity) : 'rare')));
    if (how === 'mini') { mini(item); return; }
    item.at = Date.now();
    queue.push(item);
    next();
  }

  // ?demo=shiny in the address (or legendary, epic, rare, mini) plays the moment once with an
  // aircraft picked from the family's own Dex; ?demo=ship (ship-back, ship-mini) with one of
  // their vessels — a way to see it without waiting for a catch.
  (function () {
    var asked = new URLSearchParams(location.search).get('demo') || '';
    var ship = /^ship(-(back|mini))?$/.exec(asked);
    if (!ship && LEVELS.indexOf(asked) < 0) return;
    setTimeout(function () {
      if (ship) {
        fetch('/api/vessel-dex?limit=300').then(function (res) { return res.json(); }).then(function (dex) {
          var list = (Array.isArray(dex) ? dex : []).filter(function (v) { return v.name && (ship[2] === 'mini' || /rare|epic|legendary/i.test(v.rarity || '')); });
          var v = list[Math.floor(Math.random() * list.length)];
          demoShip(ship[2] || 'new', v ? { mmsi: v.mmsi, name: v.name, category: v.category, icon: v.icon, rarity: v.rarity, length: v.length, destination: v.destination, dex_number: v.dex_number, photo_url: v.photo_url } : null);
        }).catch(function () { demoShip(ship[2] || 'new'); });
        return;
      }
      fetch('/api/dex').then(function (res) { return res.json(); }).then(function (dex) {
        var list = (Array.isArray(dex) ? dex : (dex.airframes || [])).filter(function (a) { return a.photo_url; });
        var a = list[Math.floor(Math.random() * list.length)];
        if (!a) { demo(asked); return; }
        demo(asked, { hex: a.hex, callsign: a.registration || a.hex, registration: a.registration, model: a.model, type_code: a.type_code, operator: a.operator,
          rarity: a.rarity, dex_number: a.dex_number, photo_url: a.photo_url, primary_type: a.primary_type, source: 'radio' });
      }).catch(function () { demo(asked); });
    }, 2500);
  })();

  window.CatchCard = { watch: watch, sourceChip: sourceChip, demo: demo, demoShip: demoShip, close: close };
})();
