/* OmniDex namethat.js — QuizDex's Name That!: a board of six kinds of thing and three rows of
   points. A tile gives a fact as a clue, and the answer is tapped, never written. One to four
   players, one at a time: a turn is one tile, then the screen goes to the next player.

   What a tile asks depends on who picked it (see BANDS). A player who cannot read yet hears the
   clue and taps the right picture. A reader sees the thing's picture on the easier tiles and
   picks its name; on the hardest tile the picture stays hidden until the answer is in. The things, their clues
   and their pictures are in static/data/namethat.json, which namethat.py serves. */
(function () {
  'use strict';

  const VALUES = [100, 200, 300];
  // How a player is asked, row by row: how well known the thing is (1 everybody knows it, 3 few
  // do), what is on show ('pictures': the answers are pictures; 'picture': its picture, and
  // names to choose from; 'names': names only, the picture comes with the answer), and how
  // many answers there are to choose from.
  const BANDS = {
    little: [{ rank: 1, show: 'pictures', choices: 3 }, { rank: 1, show: 'pictures', choices: 4 }, { rank: 2, show: 'pictures', choices: 4 }],
    reader: [{ rank: 1, show: 'picture', choices: 3 }, { rank: 2, show: 'picture', choices: 4 }, { rank: 2, show: 'names', choices: 4 }],
    big: [{ rank: 2, show: 'picture', choices: 4 }, { rank: 3, show: 'picture', choices: 4 }, { rank: 3, show: 'names', choices: 4 }],
  };
  // Which of the three a player is: one who cannot read the names yet (a Letters level of 6 or
  // less) taps pictures, however much they know; a reader is asked by how much they know (the
  // level they play this game at). `reads` is left out where only one level is known.
  const band = (level, reads) => ((reads === undefined ? level : reads) <= 6 ? 'little' : (level <= 9 ? 'reader' : 'big'));
  const TURNS = [0, 8, 6, 5, 4];                               // tiles each, by how many play
  const COLORS = ['#30A7D7', '#FF8A3D', '#7BD88F', '#C792EA']; // a player's colour, by place in the order
  const SEEN = 'quiz_namethat_seen';                           // what this screen has asked before, by category
  const KEPT = 60;
  const waits = { arm: 900, again: [1500, 4000] };             // before the next player's button wakes; before a picture that did not come is asked for again
  // Words too common to tell one name from another (namethat.py has the same list).
  const DULL = new Set(['fish', 'bird', 'with', 'that', 'this', 'from', 'great', 'giant']);

  const slug = name => name.toLowerCase().replace(/^(an?|the) /, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  /** 'a Tasmanian devil' as it is written on a button: 'Tasmanian devil'. */
  const plain = name => { const bare = name.replace(/^(an?|the) /i, ''); return bare.charAt(0).toUpperCase() + bare.slice(1); };
  const words = name => name.toLowerCase().match(/[a-z]+/g) || [];
  const telling = name => words(name).filter(w => w.length >= 4 && !DULL.has(w));
  const says = (clue, name) => { const low = clue.toLowerCase(); return telling(name).some(w => new RegExp('\\b' + w + '\\b').test(low)); };

  /** The bank as the game uses it. An entry arrives as [name, how hard, clue, picture stamp]. */
  function ready(sent) {
    return ((sent && sent.categories) || []).map(c => ({
      id: c.id, name: c.name, short: c.short, picture: c.picture, asks: c.asks, kin: c.kin || [],
      entries: c.entries.map(e => ({ name: e[0], slug: slug(e[0]), rank: e[1], clue: e[2], picture: e[3] || '' })),
    }));
  }

  /** Whether two things must never be answers to the same question: their names end in the
   *  same word (two owls), the clue of one speaks of the other, or they are listed as kin. */
  function apart(category) {
    const said = new Map();
    const speaks = (a, b) => {
      const key = a.slug + '\n' + b.slug;
      if (!said.has(key)) said.set(key, says(a.clue, b.name));
      return said.get(key);
    };
    return (a, b) => a.slug === b.slug
      || words(a.name).pop() === words(b.name).pop()
      || speaks(a, b) || speaks(b, a)
      || category.kin.some(group => group.includes(a.name) && group.includes(b.name));
  }

  function shuffle(list, random) {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  }

  /** A board: for every tile, and for each kind of player at the table, the thing asked and
   *  the answers offered. Nothing is asked twice on one board, and what this screen asked
   *  longest ago (or never) comes first. `seen` is { category id: [slug, ...] }, newest last. */
  function deal(bank, bands, seen, random) {
    random = random || Math.random;
    return bank.map(category => {
      const never = apart(category), used = new Set(), mine = (seen && seen[category.id]) || [];
      const last = e => mine.lastIndexOf(e.slug);
      const fresh = pool => shuffle(pool.slice(), random).sort((a, b) => last(a) - last(b));
      const tiles = VALUES.map(() => ({}));
      bands.forEach(b => BANDS[b].forEach((how, row) => {
        const free = category.entries.filter(e => !used.has(e.slug));
        const right = free.filter(e => e.rank === how.rank);
        const entry = fresh(right.filter(e => e.picture || how.show === 'names'))[0] || fresh(right)[0] || fresh(free)[0];
        if (!entry) return;
        used.add(entry.slug);
        const show = entry.picture ? how.show : 'names';       // a thing without a picture is asked by name
        const others = category.entries.filter(e => !never(entry, e) && (show !== 'pictures' || e.picture));
        const near = others.filter(e => Math.abs(e.rank - entry.rank) <= 1);
        const wrong = shuffle((near.length >= how.choices - 1 ? near : others).slice(), random).slice(0, how.choices - 1);
        tiles[row][b] = { entry, show, choices: shuffle([entry].concat(wrong), random) };
      }));
      return { category, tiles };
    });
  }

  const photo = (category, entry, width) => `/api/namethat/picture/${category.id}/${entry.slug}?w=${width}&p=${entry.picture}`;

  function remembered() {
    try { const kept = JSON.parse(localStorage.getItem(SEEN) || '{}'); return kept && typeof kept === 'object' ? kept : {}; } catch (e) { return {}; }
  }
  function remember(category, entry) {
    const kept = remembered();
    const list = (Array.isArray(kept[category.id]) ? kept[category.id] : []).filter(s => s !== entry.slug);
    list.push(entry.slug);
    kept[category.id] = list.slice(-KEPT);
    try { localStorage.setItem(SEEN, JSON.stringify(kept)); } catch (e) { /* this time only */ }
  }

  QuizDex.register({
    id: 'namethat', title: 'Name That!', icon: '🦕', subject: 'science', min: 3, max: 14, steps: [3, 10], party: true,
    blurb: 'Dinosaurs, animals, birds, cats, dogs, fish. Pick a category and how many points, hear a fact, tap the answer. One to four players, one at a time.',
    start(ctx) {
      const stage = ctx.stage, sides = ctx.sides || [];
      const many = sides.length > 1, each = TURNS[Math.min(4, Math.max(1, sides.length))], total = each * Math.max(1, sides.length);
      const totals = sides.map(() => 0), tried = sides.map(() => 0);
      const taken = {};                                         // "column,row" -> { by, right }
      let board = null, turn = 0, timers = [], stopped = false;
      this.stop = () => { stopped = true; timers.forEach(clearTimeout); timers = []; };
      const alive = () => !stopped && ctx.alive();
      const later = (fn, ms) => { timers.push(setTimeout(() => { if (alive()) fn(); }, ms)); };
      const who = () => turn % sides.length;
      const mine = i => COLORS[i % COLORS.length];
      const scores = () => `<div class="qg-nt-scores n${sides.length}">${sides.map((s, i) =>
        `<div class="${i === who() ? 'on' : ''}" style="--mine:${mine(i)}" data-side="${i}"><span class="qd-av">${s.avatar}</span><b>${_esc(s.name)}</b><i>${totals[i]}</i></div>`).join('')}</div>`;

      stage.innerHTML = '<div class="qg-round qg-nt"><div class="qg-nt-wait">Getting the questions ready…</div></div>';
      fetch('/api/namethat').then(r => r.json()).then(sent => {
        if (!alive()) return;
        const bank = ready(sent);
        if (bank.length !== 6 || bank.some(c => !c.entries.length)) throw new Error('no questions');
        const bands = [...new Set(sides.map(s => band(s.level, s.reads)))];
        board = deal(bank, bands, remembered());
        // the pictures this board may need, and the lines it may say, are fetched and made while the first tile is chosen
        try { fetch('/api/namethat/fetch', { method: 'POST' }).catch(() => { /* the game asks for each picture as it needs it */ }); } catch (e) { /* the same */ }
        const lines = [], wanted = [];
        VALUES.forEach((value, row) => board.forEach(column => Object.values(column.tiles[row]).forEach(q => {
          lines.push(q.entry.clue);
          (q.show === 'pictures' ? q.choices : (q.entry.picture ? [q.entry] : [])).forEach(e => wanted.push(photo(column.category, e, q.show === 'pictures' ? 480 : 960)));
        })));
        // one picture after the other: the first time, each has to be fetched from far away, and a crowd is turned back
        (function next() {
          if (!alive() || !wanted.length) return;
          try { const img = new Image(); img.onload = img.onerror = next; img.src = wanted.shift(); } catch (e) { /* it is asked for when it is shown */ }
        })();
        ctx.ahead((many ? sides.map(s => `${s.name}, your turn!`) : []).concat(lines));
        showBoard();
      }).catch(() => {
        if (!alive()) return;
        stage.innerHTML = '<div class="qg-round qg-nt"><div class="qg-nt-wait">The questions could not be fetched. Go back and try once more.</div></div>';
      });

      // ---- the board: whose turn it is, and the tiles left ---------------------------------
      function showBoard() {
        const i = who(), s = sides[i];
        const left = each - Math.floor(turn / sides.length);
        stage.innerHTML = `
          <div class="qg-round qg-nt qg-nt-pick" style="--mine:${mine(i)}" data-side="${i}">
            <div class="qg-nt-turn">
              <span class="qg-nt-av">${s.avatar}</span>
              <div><b>${_esc(s.name)}</b><span>${many ? 'your turn! ' : ''}Pick a category and how many points.</span></div>
              <i>${many ? `${left} ${left === 1 ? 'tile' : 'tiles'} left each` : `Tile ${turn + 1} of ${total}`}</i>
            </div>
            <div class="qg-nt-board">
              ${board.map((column, c) => `<div class="qg-nt-kind k${c}"><span aria-hidden="true">${column.category.picture}</span><b>${_esc(column.category.short)}</b></div>`).join('')}
              ${VALUES.map((value, r) => board.map((column, c) => {
                const was = taken[c + ',' + r];
                return was
                  ? `<div class="qg-nt-tile k${c} gone ${was.right ? 'won' : 'lost'}" style="--mine:${mine(was.by)}"><span class="qd-av">${sides[was.by].avatar}</span><i>${was.right ? '✓' : '✗'}</i></div>`
                  : `<button type="button" class="qg-nt-tile k${c}" data-column="${c}" data-row="${r}" aria-label="${_esc(column.category.name)} for ${value}">${value}</button>`;
              }).join('')).join('')}
            </div>
            ${scores()}
          </div>`;
        stage.querySelectorAll('button.qg-nt-tile').forEach(b => b.addEventListener('click', () => {
          if (!alive() || !stage.contains(b)) return;
          ctx.pop();
          ask(Number(b.dataset.column), Number(b.dataset.row));
        }));
        const view = document.getElementById('view-games');
        if (view) view.scrollTop = 0;
        if (many) ctx.say(`${s.name}, your turn!`);
      }

      // ---- a tile: the clue, and the answers to tap ----------------------------------------
      function ask(c, r) {
        const i = who(), s = sides[i], column = board[c], category = column.category, value = VALUES[r];
        const q = column.tiles[r][band(s.level, s.reads)];
        if (!q) return showBoard();
        const { entry, show, choices } = q;
        const reads = (s.reads === undefined ? s.level : s.reads) === 7 && show !== 'pictures';   // a new reader has each name read out, as in the other games
        let done = false;
        remember(category, entry);
        ctx.ahead([`Yes! It is ${entry.name}.`, `It was ${entry.name}.`]);
        const big = show === 'pictures' ? '' : `
          <div class="qg-nt-photo ${show === 'names' ? 'kept' : ''}">
            ${entry.picture ? `<img alt="" ${show === 'names' ? 'data-' : ''}src="${photo(category, entry, 960)}">` : ''}
            <span class="qg-nt-mystery" aria-hidden="true">${category.picture}<b>?</b></span>
          </div>`;
        const answers = show === 'pictures'
          ? `<div class="qg-nt-pics n${choices.length}">${choices.map(e =>
              `<button type="button" class="qg-nt-pic" data-choice="${e.slug}"><img alt="" src="${photo(category, e, 480)}"><span class="qg-nt-pic-name">${_esc(plain(e.name))}</span></button>`).join('')}</div>`
          : `<div class="qg-nt-names n${choices.length}">${choices.map(e =>
              `<button type="button" class="qg-answer" data-choice="${e.slug}" data-name="${_esc(plain(e.name))}">${_esc(plain(e.name))}</button>`).join('')}</div>`;
        stage.innerHTML = `
          <div class="qg-round qg-nt qg-nt-ask qg-nt-by-${show}" style="--mine:${mine(i)}" data-side="${i}" data-answer="${entry.slug}">
            <div class="qg-nt-head k${c}">
              <span class="qg-nt-what"><span aria-hidden="true">${category.picture}</span> ${_esc(category.asks)}</span>
              <b class="qg-nt-worth">for ${value}</b>
              <span class="qg-nt-whose"><span class="qd-av">${s.avatar}</span>${_esc(s.name)}</span>
            </div>
            ${big}
            <div class="qg-ask qg-nt-clue">${_esc(entry.clue)}</div>
            ${answers}
            <div class="qg-foot"><button type="button" class="qg-again">🔊 Again</button><div class="qg-say qg-nt-told" aria-live="polite"></div></div>
            <div class="qg-nt-after"></div>
          </div>`;
        const round = stage.querySelector('.qg-nt-ask'), told = round.querySelector('.qg-nt-told');
        const buttons = Array.from(round.querySelectorAll('[data-choice]'));
        // a picture that does not come is asked for twice more; if it still does not, its name is
        // shown in its place (or the tile goes without), so the tile can always be played
        const failing = (which, holder, without) => round.querySelectorAll(which).forEach(img => {
          const first = img.getAttribute('src') || img.dataset.src;
          img.addEventListener('error', () => {
            const tries = Number(img.dataset.again || 0);
            if (first && tries < waits.again.length) {
              img.dataset.again = String(tries + 1);
              later(() => { if (stage.contains(img)) img.src = `${first}&again=${tries + 1}`; }, waits.again[tries]);
            } else img.closest(holder).classList.add(without);
          });
        });
        failing('.qg-nt-pic img', '.qg-nt-pic', 'bare');
        failing('.qg-nt-photo img', '.qg-nt-photo', 'none');

        async function read(always) {
          if (!(await ctx.say(entry.clue, { always })) || !reads) return;
          for (const b of buttons) {
            if (done || !alive() || !stage.contains(b)) return;
            b.classList.add('qg-saying');
            const said = await ctx.say(b.dataset.name, { always });
            b.classList.remove('qg-saying');
            if (!said) return;
          }
        }
        round.querySelector('.qg-again').addEventListener('click', () => { if (!done) read(true); else ctx.say(entry.clue, { always: true }); });

        buttons.forEach(b => b.addEventListener('click', () => {
          if (done || !alive() || !stage.contains(b)) return;
          done = true;
          const right = b.dataset.choice === entry.slug;
          tried[i] += value;
          if (right) totals[i] += value;
          taken[c + ',' + r] = { by: i, right };
          turn += 1;
          ctx.sound(right);
          round.classList.add('answered');
          buttons.forEach(o => {
            o.disabled = true;
            o.classList.remove('qg-saying');
            if (o.dataset.choice === entry.slug) o.classList.add('right');
            else if (o === b) o.classList.add('wrong');
            else o.classList.add('dim');
          });
          const kept = round.querySelector('.qg-nt-photo.kept');
          if (kept) {                                           // the picture that was kept back
            const img = kept.querySelector('img');
            if (img && img.dataset.src) img.src = img.dataset.src;
            kept.classList.remove('kept');
          }
          const line = right ? `Yes! It is ${entry.name}.` : `It was ${entry.name}.`;
          told.innerHTML = `<span class="${right ? 'won' : 'lost'}">${right ? '✓' : '✗'} ${_esc(line)}</span>${right ? ` <b>+${value}</b>` : ''}`;
          ctx.say(line);
          const over = turn >= total, next = sides[who()];
          const label = over ? (many ? 'Who won? 🏆' : 'My score ⭐') : (many ? `${_esc(next.name)} is next ▶` : 'Next tile ▶');
          round.querySelector('.qg-nt-after').innerHTML = `
            <button type="button" class="quiz-big qg-nt-next" style="--mine:${over || !many ? 'var(--accent-yellow)' : mine(who())}" disabled>${!over && many ? `<span class="qd-av">${next.avatar}</span>` : ''}${label}</button>`;
          const go = round.querySelector('.qg-nt-next');
          later(() => { if (stage.contains(go)) { go.disabled = false; go.classList.add('awake'); } }, waits.arm);
          go.addEventListener('click', () => {
            if (go.disabled || !alive()) return;
            go.disabled = true;
            ctx.pop();
            if (over) return ctx.finishParty(totals, tried.map(t => Math.max(1, t)));
            showBoard();
          });
          const view = document.getElementById('view-games');
          if (view) later(() => { try { go.scrollIntoView({ block: 'nearest' }); } catch (e) { /* it is on the screen already */ } }, 60);
        }));
        const view = document.getElementById('view-games');
        if (view) view.scrollTop = 0;
        later(() => { if (!done) read(false); }, 250);
      }
    },
  });

  // for the tests
  window.NameThat = { VALUES, BANDS, TURNS, band, slug, plain, ready, apart, deal, says, waits };
})();
