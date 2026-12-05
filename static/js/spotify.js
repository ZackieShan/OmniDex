/* OmniDex spotify.js — Spotify inside EtherDex's radio page.
 *
 * Two ways to hear it, and the page offers both:
 *   - this screen is the speaker: Spotify's own browser player runs in the page, so whatever
 *     the screen's sound goes to (a Bluetooth speaker) plays it. Once a screen has been made a
 *     speaker it stays one: it shows up as "OmniDex" in every Spotify app signed in to the same
 *     account, and music can be sent to it from a phone;
 *   - another Spotify device plays (a phone, a speaker of its own), and this page is the remote.
 *
 * The household signs in once (spotify.py keeps the sign-in on the server); a page asks the
 * server for a short-lived token and talks to Spotify itself. Playing here needs Spotify
 * Premium; that is Spotify's rule, as is the list of who may sign in.
 *
 * Nothing here runs until somebody has saved a Client ID in the admin page.
 */
/* global _esc, showToast, getVolume, SkyDex, SkyDexAudio, setMode, showView */
const SpotifyPanel = (function () {
  'use strict';
  const API = 'https://api.spotify.com/v1';
  const SDK = 'https://sdk.scdn.co/spotify-player.js';
  const SPEAKER_KEY = 'omnidex_spotify_speaker';      // this screen was made a speaker: be one again after a reload
  const PER_PAGE = 8;

  let status = null;                 // { configured, connected } as the server says
  let token = null, tokenUntil = 0;
  let sdkLoading = null, player = null, deviceId = null;
  let local = null;                  // the browser player's own state, while it is the one playing
  let remote = null;                 // what Spotify says is playing anywhere (another device)
  let devices = [];
  let lists = null, listsAt = 0;
  let found = null, asked = '';
  let trouble = '';                  // the last thing that went wrong, said in the panel
  let timer = null, drawnOnce = false;

  // the three keys, drawn (a picture-letter would come out in each screen's own emoji style)
  const svg = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="${d}"/></svg>`;
  const KEY = { prev: svg('M6 6h2v12H6zm3.5 6l8.5 6V6z'), next: svg('M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z'),
                play: svg('M8 5v14l11-7z'), pause: svg('M6 19h4V5H6v14zm8-14v14h4V5h-4z'), toggle: svg('M4 18l8.5-6L4 6v12zm9-12v12h3V6h-3zm5 0v12h3V6h-3z') };

  const el = () => document.getElementById('radio-spotify');
  const speaker = () => { try { return localStorage.getItem(SPEAKER_KEY) === '1'; } catch (e) { return false; } };
  const setSpeaker = on => { try { if (on) localStorage.setItem(SPEAKER_KEY, '1'); else localStorage.removeItem(SPEAKER_KEY); } catch (e) { /* this visit only */ } };
  const beep = () => { try { SkyDexAudio.playBeep(); } catch (e) { /* silent */ } };

  // ---- talking to the server and to Spotify ---------------------------------
  async function getToken(fresh) {
    if (!fresh && token && Date.now() < tokenUntil) return token;
    const reply = await fetch('/api/spotify/token', { cache: 'no-store' });
    if (!reply.ok) { token = null; if (reply.status === 401 && status) status.connected = false; return null; }
    const said = await reply.json();
    token = said.access_token;
    tokenUntil = Date.now() + Math.max(30, (said.expires_in || 3600) - 60) * 1000;
    return token;
  }

  /** One call to Spotify's Web API: { ok, status, data }. A worn-out token is replaced once. */
  async function call(method, path, body, again) {
    const t = await getToken(again);
    if (!t) return { ok: false, status: 401, data: null };
    let reply;
    try {
      reply = await fetch(API + path, { method, headers: Object.assign({ Authorization: 'Bearer ' + t }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
    } catch (e) { return { ok: false, status: 0, data: null }; }
    if (reply.status === 401 && !again) return call(method, path, body, true);
    let data = null;
    if (reply.status !== 204) { try { data = await reply.json(); } catch (e) { data = null; } }
    return { ok: reply.ok, status: reply.status, data };
  }

  function why(result) {
    if (result.status === 403) return 'Spotify said no. Playing needs Spotify Premium, and the person signed in must be on the app\'s list of users.';
    if (result.status === 404) return 'Spotify cannot find a device to play on. Tap "This screen" first.';
    if (result.status === 429) return 'Spotify asks us to slow down. Try again in a minute.';
    if (result.status === 0) return 'Spotify cannot be reached. Is the internet up?';
    return 'Spotify answered with an error (' + result.status + ').';
  }

  // ---- the browser's own player ------------------------------------------------
  function loadSdk() {
    if (window.Spotify && window.Spotify.Player) return Promise.resolve();
    if (sdkLoading) return sdkLoading;
    sdkLoading = new Promise((resolve, reject) => {
      window.onSpotifyWebPlaybackSDKReady = resolve;
      const tag = document.createElement('script');
      tag.src = SDK;
      tag.onerror = () => reject(new Error('the player could not be loaded'));
      document.head.appendChild(tag);
      setTimeout(() => reject(new Error('the player took too long to load')), 20000);
    }).catch(e => { sdkLoading = null; throw e; });
    return sdkLoading;
  }

  async function makePlayer() {
    if (player) return player;
    await loadSdk();
    const p = new window.Spotify.Player({
      name: 'OmniDex',
      getOAuthToken: give => { getToken(true).then(t => give(t || '')); },
      volume: typeof getVolume === 'function' ? getVolume() : 0.8,
      enableMediaSession: true,
    });
    p.addListener('ready', ({ device_id }) => { deviceId = device_id; trouble = ''; refresh(); });
    p.addListener('not_ready', () => { deviceId = null; draw(); });
    p.addListener('player_state_changed', state => {
      const was = local && !local.paused;
      local = state || null;
      if (local && !local.paused && !was) quietTheRest();
      draw();
    });
    p.addListener('autoplay_failed', () => { trouble = 'Tap play: this browser will not start music by itself.'; draw(); });
    p.addListener('initialization_error', () => { trouble = 'This browser cannot play Spotify itself. Choose another device below.'; setSpeaker(false); draw(); });
    p.addListener('authentication_error', () => { trouble = 'Spotify did not accept the sign-in. Connect it again.'; draw(); });
    p.addListener('account_error', () => { trouble = 'Playing on this screen needs Spotify Premium.'; setSpeaker(false); draw(); });
    p.addListener('playback_error', () => { trouble = 'That one would not play. Try another.'; draw(); });
    player = p;
    return p;
  }

  /** Make this screen a Spotify speaker. Called from a tap, which is what lets a browser play. */
  async function listenHere() {
    try {
      const p = await makePlayer();
      try { if (p.activateElement) p.activateElement(); } catch (e) { /* not needed here */ }
      const joined = await p.connect();
      if (!joined) { trouble = 'This screen could not join Spotify.'; draw(); return false; }
      setSpeaker(true);
      for (let i = 0; i < 40 && !deviceId; i++) await new Promise(done => setTimeout(done, 250));
      return !!deviceId;
    } catch (e) {
      trouble = 'Spotify\'s player did not load (' + (e && e.message || 'no reason given') + ').';
      draw();
      return false;
    }
  }

  // Radio, tower and scanner go quiet when Spotify starts here (and the other way round).
  function quietTheRest() {
    ['tuner-audio', 'atc-audio', 'scanner-audio'].forEach(id => {
      const a = document.getElementById(id);
      if (a && !a.paused) { a.onerror = null; a.pause(); a.removeAttribute('src'); a.load(); }
    });
    const now = document.getElementById('radio-now');
    if (now && now.querySelector('.pass-card')) now.innerHTML = 'Spotify is playing.';
  }

  // ---- what is playing, and where ---------------------------------------------------
  const playingHere = () => !!(local && !local.paused);
  function nowPlaying() {
    if (local && local.track_window && local.track_window.current_track) {
      const t = local.track_window.current_track;
      return { here: true, paused: !!local.paused, title: t.name, sub: (t.artists || []).map(a => a.name).join(', '),
               art: (((t.album || {}).images || [])[0] || {}).url || '', where: 'this screen' };
    }
    if (remote && remote.item) {
      const t = remote.item;
      return { here: false, paused: !remote.is_playing, title: t.name, sub: (t.artists || []).map(a => a.name).join(', ') || (t.show || {}).name || '',
               art: (((t.album || {}).images || t.images || [])[0] || {}).url || '', where: (remote.device || {}).name || 'another device' };
    }
    return null;
  }

  async function refresh() {
    if (!status || !status.connected) return;
    const [state, list] = await Promise.all([call('GET', '/me/player'), call('GET', '/me/player/devices')]);
    remote = state.ok && state.data ? state.data : null;
    devices = list.ok && list.data ? (list.data.devices || []) : devices;
    draw();
  }

  function watch() {
    clearInterval(timer);
    timer = setInterval(() => {
      const shown = el() && el().offsetParent !== null;
      if (status && status.connected && document.visibilityState === 'visible' && (shown || (remote && remote.is_playing))) refresh();
    }, 6000);
  }

  // ---- doing things -------------------------------------------------------------------
  /** Where music started from here should play: this screen if it is a speaker, else whatever is active. */
  async function target() {
    if (deviceId) return deviceId;
    const active = devices.find(d => d.is_active);
    if (active) return active.id;
    if (await listenHere()) return deviceId;
    return null;
  }

  async function play(what) {
    beep();
    const id = await target();
    if (!id) { trouble = trouble || 'There is nothing to play on yet. Tap "This screen".'; draw(); return; }
    const body = what.uris ? { uris: what.uris } : { context_uri: what.uri };
    const result = await call('PUT', '/me/player/play?device_id=' + encodeURIComponent(id), body);
    trouble = result.ok ? '' : why(result);
    setTimeout(refresh, 900);
    draw();
  }

  async function moveTo(id) {
    beep();
    if (id === 'here') {
      if (!(await listenHere())) return;
      id = deviceId;
    }
    const result = await call('PUT', '/me/player', { device_ids: [id], play: true });
    trouble = result.ok ? '' : why(result);
    setTimeout(refresh, 900);
    draw();
  }

  async function press(what) {
    beep();
    if (playingHere() || (local && what === 'toggle')) {
      if (what === 'toggle') await player.togglePlay();
      else if (what === 'next') await player.nextTrack();
      else await player.previousTrack();
      return;
    }
    const playing = remote && remote.is_playing;
    const result = what === 'toggle' ? await call('PUT', playing ? '/me/player/pause' : '/me/player/play')
      : await call('POST', what === 'next' ? '/me/player/next' : '/me/player/previous');
    trouble = result.ok ? '' : why(result);
    setTimeout(refresh, 700);
  }

  async function search(words) {
    asked = String(words || '').trim();
    if (!asked) { found = null; draw(); return; }
    found = 'looking';
    draw();
    const result = await call('GET', '/search?type=track,album,playlist&limit=6&q=' + encodeURIComponent(asked));
    if (!result.ok || !result.data) { found = null; trouble = why(result); draw(); return; }
    const rows = [];
    ((result.data.tracks || {}).items || []).forEach(t => t && rows.push({ kind: 'Song', name: t.name, sub: (t.artists || []).map(a => a.name).join(', '), art: (((t.album || {}).images || []).slice(-1)[0] || {}).url, uris: [t.uri] }));
    ((result.data.albums || {}).items || []).forEach(a => a && rows.push({ kind: 'Album', name: a.name, sub: (a.artists || []).map(x => x.name).join(', '), art: ((a.images || []).slice(-1)[0] || {}).url, uri: a.uri }));
    ((result.data.playlists || {}).items || []).forEach(p => p && rows.push({ kind: 'Playlist', name: p.name, sub: (p.owner || {}).display_name || '', art: ((p.images || []).slice(-1)[0] || {}).url, uri: p.uri }));
    found = rows;
    trouble = '';
    draw();
  }

  async function loadLists() {
    const result = await call('GET', '/me/playlists?limit=50');
    lists = result.ok && result.data ? (result.data.items || []).filter(Boolean).map(p => ({ name: p.name, uri: p.uri, art: ((p.images || [])[0] || {}).url || '' })) : [];
    if (!result.ok && result.status !== 401) trouble = why(result);
    draw();
  }

  async function playLiked() {
    const result = await call('GET', '/me/tracks?limit=50');
    const uris = result.ok && result.data ? (result.data.items || []).map(i => i && i.track && i.track.uri).filter(Boolean) : [];
    if (!uris.length) { trouble = result.ok ? 'There are no liked songs yet.' : why(result); draw(); return; }
    for (let i = uris.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [uris[i], uris[j]] = [uris[j], uris[i]]; }
    play({ uris });
  }

  function connect() {
    beep();
    if (location.protocol !== 'https:' && location.hostname !== '127.0.0.1') {
      trouble = 'Spotify only signs in over a secure address. Open OmniDex at its https address and try again.';
      draw();
      return;
    }
    location.href = '/api/spotify/login?redirect=' + encodeURIComponent(location.origin);
  }

  async function disconnect() {
    beep();
    try { if (player) player.disconnect(); } catch (e) { /* gone already */ }
    player = null; deviceId = null; local = null; remote = null; lists = null; token = null;
    setSpeaker(false);
    await fetch('/api/spotify/forget', { method: 'POST' }).catch(() => {});
    status = { configured: true, connected: false };
    draw();
  }

  // ---- the panel ------------------------------------------------------------------------
  const art = (url, cls) => (url ? `<img class="${cls}" src="${_esc(url)}" alt="" loading="lazy">` : `<span class="${cls} sp-noart" aria-hidden="true">♪</span>`);

  function draw() {
    const box = el();
    if (!box) return;
    if (!status) { box.innerHTML = ''; return; }
    const head = '<div class="dex-section-title">Spotify</div>';
    if (!status.configured) {
      box.innerHTML = head + `<div class="sp-setup"><b>Not set up yet.</b> A grown-up adds the Spotify Client ID in the admin page
        (the gear, then Admin Panel, then Music). The address to give Spotify as the Redirect URI is<br>
        <code>${_esc(location.origin)}/api/spotify/callback</code></div>`;
      return;
    }
    if (!status.connected) {
      box.innerHTML = head + `<div class="sp-setup"><b>Connect the family's Spotify once</b> and this screen can play it, or steer another speaker.
        ${trouble ? `<div class="sp-trouble">${_esc(trouble)}</div>` : ''}
        <div class="sp-actions"><button class="quiz-big" data-sp="connect">Connect Spotify</button></div>
        <small>Spotify's sign-in page opens, then brings you back here. The Redirect URI it expects is <code>${_esc(location.origin)}/api/spotify/callback</code></small></div>`;
      wire(box);
      return;
    }
    const now = nowPlaying();
    const here = !!deviceId;
    const others = devices.filter(d => d.id !== deviceId);
    // the liked songs are the first tile; then the playlists, so many to a page
    const tiles = lists ? [{ liked: true }].concat(lists) : [];
    const pages = Math.max(1, Math.ceil(tiles.length / PER_PAGE));
    listsAt = Math.min(listsAt, pages - 1);
    const page = tiles.slice(listsAt * PER_PAGE, (listsAt + 1) * PER_PAGE);
    box.innerHTML = head + `
      <div class="sp-now ${now ? '' : 'empty'}">
        ${now ? art(now.art, 'sp-art') : '<span class="sp-art sp-noart" aria-hidden="true">♪</span>'}
        <div class="sp-now-text"><b>${now ? _esc(now.title) : 'Nothing is playing'}</b>
          <small>${now ? _esc(now.sub) + ' · on ' + _esc(now.where) : 'Pick a playlist, or send music here from the Spotify app'}</small></div>
        <div class="sp-keys">
          <button data-sp="prev" aria-label="Previous">${KEY.prev}</button>
          <button data-sp="toggle" class="main" aria-label="${now && !now.paused ? 'Pause' : 'Play'}">${now && !now.paused ? KEY.pause : KEY.play}</button>
          <button data-sp="next" aria-label="Next">${KEY.next}</button>
        </div>
      </div>
      ${trouble ? `<div class="sp-trouble">${_esc(trouble)}</div>` : ''}
      <div class="sp-where"><span>Plays on</span>
        <button class="sp-dev ${here && (playingHere() || !(remote && remote.is_playing)) ? 'on' : ''}" data-sp-dev="here">🔊 This screen${here ? '' : ' (tap to switch on)'}</button>
        ${others.map(d => `<button class="sp-dev ${d.is_active && !playingHere() ? 'on' : ''}" data-sp-dev="${_esc(d.id)}">${_esc(d.name)}</button>`).join('')}
      </div>
      <form class="sp-search" data-sp-form>
        <input type="search" name="q" placeholder="Search songs, albums, playlists" value="${_esc(asked)}" autocomplete="off" enterkeyhint="search">
        <button class="quiz-big" type="submit">Search</button>
        ${found ? '<button class="quiz-big plain" type="button" data-sp="clear">Playlists</button>' : ''}
      </form>
      ${found === 'looking' ? '<div class="ds-empty">Searching…</div>' : (found ? `
        <div class="sp-rows">${found.length ? found.map((r, i) => `<button class="sp-row" data-sp-found="${i}">${art(r.art, 'sp-thumb')}
          <span><b>${_esc(r.name)}</b><small>${_esc(r.kind)}${r.sub ? ' · ' + _esc(r.sub) : ''}</small></span></button>`).join('') : '<div class="ds-empty">Nothing found for that.</div>'}</div>` : `
        <div class="sp-lists-head"><span>Your playlists</span>
          ${pages > 1 ? `<span class="sp-pager"><button data-sp="back" ${listsAt ? '' : 'disabled'} aria-label="Earlier playlists">‹</button> ${listsAt + 1} / ${pages} <button data-sp="more" ${listsAt < pages - 1 ? '' : 'disabled'} aria-label="More playlists">›</button></span>` : ''}</div>
        <div class="sp-lists">
          ${lists === null ? '<div class="ds-empty">Fetching playlists…</div>' : page.map(p => (p.liked
            ? `<button class="sp-list liked" data-sp="liked"><span class="sp-cover sp-noart" aria-hidden="true">♥</span><b>Liked songs</b></button>`
            : `<button class="sp-list" data-sp-list="${_esc(p.uri)}">${art(p.art, 'sp-cover')}<b>${_esc(p.name)}</b></button>`)).join('')}
        </div>`)}
      <div class="sp-foot"><button class="qd-link" data-sp="disconnect">disconnect Spotify from OmniDex</button></div>`;
    wire(box);
  }

  function wire(box) {
    const acts = { connect, disconnect, liked: playLiked, prev: () => press('prev'), next: () => press('next'), toggle: () => press('toggle'),
                   clear: () => { found = null; asked = ''; draw(); },
                   back: () => { listsAt = Math.max(0, listsAt - 1); beep(); draw(); }, more: () => { listsAt += 1; beep(); draw(); } };
    box.querySelectorAll('[data-sp]').forEach(b => b.addEventListener('click', () => acts[b.dataset.sp]()));
    box.querySelectorAll('[data-sp-dev]').forEach(b => b.addEventListener('click', () => moveTo(b.dataset.spDev)));
    box.querySelectorAll('[data-sp-list]').forEach(b => b.addEventListener('click', () => play({ uri: b.dataset.spList })));
    box.querySelectorAll('[data-sp-found]').forEach(b => b.addEventListener('click', () => play(found[Number(b.dataset.spFound)])));
    const form = box.querySelector('[data-sp-form]');
    if (form) form.addEventListener('submit', event => { event.preventDefault(); beep(); search(form.q.value); });
  }

  // ---- starting up -------------------------------------------------------------------------
  /** Draw the panel into the radio page. Called every time that page is drawn. */
  async function mount() {
    draw();
    if (status === null || !drawnOnce) {
      drawnOnce = true;
      try { status = await (await fetch('/api/spotify/status', { cache: 'no-store' })).json(); } catch (e) { status = { configured: false, connected: false }; }
      draw();
    }
    if (status.connected) {
      if (lists === null) loadLists();
      refresh();
      watch();
      makePlayer().catch(() => {});                     // have the player ready for the first tap
    }
  }

  // A screen that was made a speaker is one again after the page loads afresh.
  async function wake() {
    try { status = await (await fetch('/api/spotify/status', { cache: 'no-store' })).json(); } catch (e) { return; }
    if (!status.connected || !speaker()) return;
    try { const p = await makePlayer(); await p.connect(); } catch (e) { /* it will be asked for with a tap */ }
    watch();
  }

  // What the rest of the page asks of a player: is it playing here, stop it, its volume, its name.
  window.SkyDexPlayers = window.SkyDexPlayers || [];
  window.SkyDexPlayers.push({
    id: 'spotify', label: 'SPOTIFY',
    playing: playingHere,
    stop: () => { if (player && playingHere()) player.pause(); },
    setVolume: v => { if (player) player.setVolume(Math.max(0, Math.min(1, v))); },
    now: () => { const n = nowPlaying(); return n ? { title: n.title, sub: n.sub } : { title: 'Spotify' }; },
    keys: [[KEY.prev, 'Previous', () => press('prev')], [KEY.toggle, 'Play or pause', () => press('toggle')], [KEY.next, 'Next', () => press('next')]],
  });

  // Back from Spotify's sign-in page: say how it went, and show the panel.
  function arrived() {
    let how = '';
    try { how = sessionStorage.getItem('omnidex_spotify') || ''; sessionStorage.removeItem('omnidex_spotify'); } catch (e) { how = ''; }
    if (!how) return false;
    const said = { ok: 'Spotify is connected!', refused: 'Spotify was not connected: the sign-in was cancelled.', failed: 'Spotify was not connected: the sign-in did not finish.',
                   setup: 'Save the Spotify Client ID in the admin page first.', address: 'That address is not one Spotify may send a sign-in back to.' }[how] || '';
    setTimeout(() => {
      if (said) showToast(said, how === 'ok' ? 'success' : undefined);
      try { setMode('ether'); showView('ether-tuner'); if (window.WallPages) window.WallPages.show('view-ether-tuner', 'Spotify'); } catch (e) { /* the page will be found by hand */ }
    }, 1200);
    return true;
  }

  if (!arrived()) setTimeout(wake, 4000);

  return { mount, _state: () => ({ status, deviceId, local, remote, devices, lists, found, trouble }) };
})();
window.SpotifyPanel = SpotifyPanel;
