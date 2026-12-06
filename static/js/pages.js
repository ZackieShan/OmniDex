/* OmniDex pages — on a wall tablet a long page becomes a few screens to tap between,
 * instead of something to scroll.
 *
 * Many views are a stack of titled sections (a map, then cards, then a list, ...), taller
 * than a screen that hangs on a wall. In wall mode this script looks at the view that is
 * showing: when its content does not fit, the sections are dealt out onto pages, as many to a
 * page as fit, and a row of tabs switches between the pages. Each tab is named after the
 * first section on its page.
 *
 * A view that fits is left exactly as it is. A single section that is longer than the screen
 * (a collection, a log) still scrolls: it is one list, not a stack. A section whose title is
 * marked data-wall-break always starts a page of its own, however much room the page before
 * it has left (the commute, then the fuel price, then the rest of the Road view).
 *
 * Nothing is moved or rebuilt. Sections that are not on the page being shown are only hidden,
 * so whatever the other scripts keep hold of (maps, players, timers) stays as it was. The row
 * of tabs is the one thing added, as the view's own child, where a re-drawn section cannot
 * take it along.
 *
 * A view that is used rather than read (a radio: pick a country, then a station) names its own
 * pages instead, with marks on its blocks, so that its tabs stay put while it is used:
 *   data-wall-page="Name"   this block is one page, with that name on its tab
 *   data-wall-order="3"     where its tab goes (lowest first)
 *   data-wall-pin           this block stays on every page (a map, what is playing)
 *   data-wall-alone         on this page the pinned blocks are put away as well
 * A page with nothing in it has no tab. The pinned map takes whatever room a page leaves, and
 * gives room up to a page that needs it. Another script can turn to a page: WallPages.show().
 *
 * Loaded last. Does nothing outside wall mode.
 */
(function () {
  'use strict';
  if (!window.Wall || !window.Wall.on) return;

  // Views that see to their own fit, or are one long list by nature.
  var LEFT_ALONE = { 'view-contacts': true, 'view-atmo-forecast': true, 'view-dex': true,
                     // QuizDex lays these out itself (a game in play is not a page to be split);
                     // its Trophies page is ordinary sections, and is dealt into pages like the rest
                     'view-games': true, 'view-qd-players': true, 'view-qd-progress': true };
  // Where a view's sections are, when they are neither the view's own children nor those of
  // the first block in it that holds a section title.
  var HOLDER = { 'view-land-history': '.gct-main', 'view-daysummary': '#daysummary-content' };
  // Views whose sections are whole blocks rather than what follows a title: which blocks, and
  // where in a block its name is written.
  var BLOCKS = { 'view-daysummary': { each: '.ds-section', name: '.ds-head' } };
  var TAB_ROW = 54;          // the room the row of tabs takes, in the page's own pixels
  var SMALLEST_MAP = 170;    // a pinned map is never squeezed below this
  var chosen = {};           // view id -> the page somebody picked there
  var named = {};            // view id -> the name of the page picked there, where a view names its pages
  var last = null;           // what was laid out last: { view, els, height, at, pages }
  var working = false;
  var waiting = false;

  function isTitle(el) { return !!(el.classList && el.classList.contains('dex-section-title')); }
  function titleIn(el) { return el.querySelector ? el.querySelector('.dex-section-title') : null; }
  function fixed(el) { return el.classList.contains('screen-header') || el.classList.contains('wall-pages'); }

  function holderOf(view) {
    var special = HOLDER[view.id] && view.querySelector(HOLDER[view.id]);
    if (special) return special;
    var marked = view.querySelector('[data-wall-page]');          // a view that names its own pages
    if (marked) return marked.parentNode;
    var kids = view.children, i, j;
    for (i = 0; i < kids.length; i++) if (isTitle(kids[i])) return view;
    for (i = 0; i < kids.length; i++) {
      if (fixed(kids[i])) continue;
      for (j = 0; j < kids[i].children.length; j++) if (isTitle(kids[i].children[j])) return kids[i];
    }
    return null;
  }

  // "Drive Times — FROM home" -> "Drive Times"; a leading picture-character goes too.
  function label(text) {
    var words = String(text || '').replace(/\s+/g, ' ').trim();
    words = words.split(/\s[—–-]\s|\s?\(|:\s/)[0].replace(/^[^A-Za-z0-9]+/, '').trim();
    return words.length > 24 ? words.slice(0, 23).trim() + '…' : (words || 'More');
  }

  // The page's own pixels: a zoomed page reports its boxes in the glass's pixels.
  function scale() { return document.documentElement.currentCSSZoom || 1; }
  function topOf(el) { return el.getBoundingClientRect().top / scale(); }
  function bottomOf(el) { return el.getBoundingClientRect().bottom / scale(); }

  function sectionsOf(holder, view) {
    var out = [], cur = null, kids = holder.children, blocks = BLOCKS[view.id];
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (fixed(el) || el.offsetParent === null) continue;        // not ours, or hidden by the page itself
      var inner = blocks ? el.querySelector(blocks.name) : (isTitle(el) ? el : titleIn(el));
      // A title starts a section. So does a block that carries its own title inside, once the
      // section before it has something in it besides its title.
      var starts = blocks ? el.matches(blocks.each)
        : (isTitle(el) || (inner && cur && cur.els.length > (cur.titled ? 1 : 0)));
      if (!cur || starts) {
        cur = { els: [], name: inner ? inner.textContent : '', titled: isTitle(el), fresh: !!(inner && inner.hasAttribute('data-wall-break')) };
        out.push(cur);
      }
      cur.els.push(el);
    }
    out.forEach(function (section) {
      section.h = bottomOf(section.els[section.els.length - 1]) - topOf(section.els[0]) + 10;
    });
    if (out.length && !out[0].name) {
      var title = view.querySelector('.screen-title');
      out[0].name = title ? title.textContent : 'Start';
    }
    return out;
  }

  function deal(sections, room) {
    var pages = [], page = null;
    sections.forEach(function (section) {
      if (!page || section.fresh || (page.h + section.h > room && page.sections.length)) {
        page = { sections: [], h: 0, name: section.name };
        pages.push(page);
      }
      page.sections.push(section);
      page.h += section.h;
    });
    return pages;
  }

  // Put a view back exactly as the other scripts left it.
  function tidy(view) {
    var row = view.querySelector('.wall-pages');
    if (row) row.remove();
    var off = view.querySelectorAll('.wall-off');
    for (var i = 0; i < off.length; i++) off[i].classList.remove('wall-off');
    var grown = view.querySelectorAll('[data-wall-grown]');
    for (var j = 0; j < grown.length; j++) { grown[j].style.height = ''; grown[j].removeAttribute('data-wall-grown'); }
    view.classList.remove('wall-paged');
  }

  // A page that ends up with a map and a lot of bare screen under it: the map takes the room.
  function fill(page, room) {
    var spare = room - page.h, maps = [];
    if (spare < 60) return;
    page.sections.forEach(function (section) {
      section.els.forEach(function (el) {
        if (el.classList.contains('leaflet-container')) maps.push(el);
        else { var inside = el.querySelectorAll ? el.querySelectorAll('.leaflet-container') : []; for (var i = 0; i < inside.length; i++) maps.push(inside[i]); }
      });
    });
    if (maps.length !== 1) return;
    maps[0].style.height = Math.round(maps[0].offsetHeight + spare - 6) + 'px';
    maps[0].setAttribute('data-wall-grown', '1');
  }

  // Maps redraw themselves when the window changes size; a map that was hidden needs the same.
  function nudge() { try { window.dispatchEvent(new Event('resize')); } catch (e) { /* an old browser */ } }

  // ---- a view that names its own pages ---------------------------------------
  function hasNothing(el) { return !el.firstElementChild && !el.textContent.trim(); }
  function namedPages(holder) {
    var out = [], kids = holder.children;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (!el.hasAttribute('data-wall-page') || hasNothing(el)) continue;
      out.push({ el: el, name: el.getAttribute('data-wall-page'), order: parseFloat(el.getAttribute('data-wall-order')) || 100 + i });
    }
    return out.sort(function (a, b) { return a.order - b.order; });
  }
  // What such a view's layout depends on: which pages have something in them, and which is shown.
  function signature(view, holder) {
    return namedPages(holder).map(function (page) { return page.name; }).join('|') + '@' + (named[view.id] || '');
  }
  function tabRow(view, names, at, pick) {
    var row = document.createElement('div');
    row.className = 'wall-pages';
    row.setAttribute('role', 'tablist');
    names.forEach(function (name, i) {
      var tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'rt-btn' + (i === at ? ' active' : '');
      tab.setAttribute('role', 'tab');
      tab.textContent = name;
      tab.addEventListener('click', function () {
        pick(i);
        if (window.SkyDexAudio && window.SkyDexAudio.playBeep) window.SkyDexAudio.playBeep();
        lay(view);
        view.scrollTop = 0;
        nudge();
      });
      row.appendChild(tab);
    });
    var header = view.querySelector('.screen-header');
    if (header && header.parentNode === view) view.insertBefore(row, header.nextSibling);
    else view.insertBefore(row, view.firstChild);
    return row;
  }
  function layNamed(view, holder) {
    var pages = namedPages(holder);
    if (pages.length < 2) return;
    var names = pages.map(function (page) { return page.name; });
    var at = Math.max(0, names.indexOf(named[view.id]));          // nothing picked yet: the first
    tabRow(view, names, at, function (i) { named[view.id] = names[i]; });
    var alone = pages[at].el.hasAttribute('data-wall-alone');
    var kids = holder.children, map = null;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (el.hasAttribute('data-wall-page')) { if (el !== pages[at].el) el.classList.add('wall-off'); continue; }
      if (!el.hasAttribute('data-wall-pin')) continue;
      if (alone) { el.classList.add('wall-off'); continue; }
      if (!map) map = el.classList.contains('leaflet-container') ? el : el.querySelector('.leaflet-container');
    }
    view.classList.add('wall-paged');
    if (map) {
      // what the page leaves goes to the map; what the page lacks comes out of the map
      var used = bottomOf(holder) - topOf(view) + view.scrollTop + (parseFloat(getComputedStyle(view).paddingBottom) || 0);
      var spare = view.clientHeight - used;
      var height = Math.max(SMALLEST_MAP, Math.round(map.offsetHeight + spare - 4));
      if (Math.abs(height - map.offsetHeight) > 6) { map.style.height = height + 'px'; map.setAttribute('data-wall-grown', '1'); }
      // margins the sum above did not see: whatever still sticks out comes off the map too
      var over = view.scrollHeight - view.clientHeight;
      if (over > 0 && map.offsetHeight - over >= SMALLEST_MAP) { map.style.height = (map.offsetHeight - over) + 'px'; map.setAttribute('data-wall-grown', '1'); }
    }
    last = { view: view, els: [], height: view.clientHeight, at: at, zoom: scale(), needs: view.scrollHeight, sig: signature(view, holder) };
    setTimeout(nudge, 30);
  }

  function lay(view) {
    if (!view || LEFT_ALONE[view.id]) return;
    working = true;
    try {
      tidy(view);
      last = null;
      var holder = holderOf(view);
      if (!holder) return;
      if (view.scrollHeight <= view.clientHeight + 4) return;           // it fits: nothing to do
      if (holder.querySelector('[data-wall-page]')) { layNamed(view, holder); return; }
      var sections = sectionsOf(holder, view);
      if (sections.length < 2) return;
      var above = topOf(sections[0].els[0]) - topOf(view) + view.scrollTop;       // wherever the view is scrolled to
      var room = view.clientHeight - above - TAB_ROW - (parseFloat(getComputedStyle(view).paddingBottom) || 0);
      var pages = deal(sections, room);
      if (pages.length < 2) return;
      var at = Math.min(chosen[view.id] || 0, pages.length - 1);

      var row = document.createElement('div');
      row.className = 'wall-pages';
      row.setAttribute('role', 'tablist');
      pages.forEach(function (page, i) {
        var tab = document.createElement('button');
        tab.type = 'button';
        tab.className = 'rt-btn' + (i === at ? ' active' : '');
        tab.setAttribute('role', 'tab');
        tab.textContent = label(page.name);
        tab.addEventListener('click', function () {
          chosen[view.id] = i;
          if (window.SkyDexAudio && window.SkyDexAudio.playBeep) window.SkyDexAudio.playBeep();
          lay(view);
          view.scrollTop = 0;
          nudge();
        });
        row.appendChild(tab);
      });
      var header = view.querySelector('.screen-header');
      if (header && header.parentNode === view) view.insertBefore(row, header.nextSibling);
      else view.insertBefore(row, view.firstChild);

      var els = [];
      pages.forEach(function (page, i) {
        page.sections.forEach(function (section) {
          section.els.forEach(function (el) {
            els.push(el);
            if (i !== at) el.classList.add('wall-off');
          });
        });
      });
      view.classList.add('wall-paged');
      fill(pages[at], room);
      last = { view: view, els: els, height: view.clientHeight, at: at, zoom: scale(), needs: view.scrollHeight };
      setTimeout(nudge, 30);                    // a map that was hidden, or has just grown, redraws itself
    } finally {
      working = false;
      if (watcher) watcher.takeRecords();
    }
  }

  function showing() { return document.querySelector('#pokedex-screen .view.active'); }

  // The live list on a screen hung upright (wall.css makes that view a frame that does not
  // scroll): comfortable cards while they all fit, closer-set rows on a busy day, and only
  // when even those do not fit does the list scroll inside itself.
  var ROOMY = 94;            // about what one comfortable card takes, with the gap under it
  function density(view) {
    var list = view.querySelector('.live-list'), radar = view.querySelector('.live-radar'), layout = view.querySelector('.live-layout');
    if (!list || !radar || !layout) return;
    if (getComputedStyle(view).display !== 'flex') { view.classList.remove('live-dense'); return; }   // not the upright frame
    if (!view.classList.contains('live-dense')) {
      if (list.scrollHeight > list.clientHeight + 4) view.classList.add('live-dense');
      return;
    }
    // back to comfortable cards once they would all fit beside the smallest map
    var cards = list.querySelectorAll('.contact-row').length;
    var room = layout.clientHeight - (parseFloat(getComputedStyle(radar).minHeight) || 300) - 10;
    if (cards * ROOMY + 40 <= room) view.classList.remove('live-dense');
  }

  // Is the layout that was made still the right one? (Sections the same things, the screen the
  // same size.) A number that ticks inside a section must not shuffle the tabs every second.
  function stillRight(view) {
    if (!last || last.view !== view || last.height !== view.clientHeight || last.zoom !== scale()) return false;
    if (!view.querySelector('.wall-pages')) return false;
    var holder = holderOf(view);
    if (!holder) return false;
    if (last.sig !== undefined) return last.sig === signature(view, holder);
    var n = 0, kids = holder.children;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (fixed(el)) continue;
      if (el.offsetParent === null && !el.classList.contains('wall-off')) continue;
      if (last.els[n] !== el) return false;
      n += 1;
    }
    return n === last.els.length;
  }

  // `grown`: also look whether what is showing has changed height since it was laid out (a
  // list that got longer without being re-drawn).
  function look(grown) {
    waiting = false;
    var view = showing();
    if (view && view.id === 'view-contacts') { density(view); return; }
    if (!view || LEFT_ALONE[view.id]) return;
    // (a view that names its pages is used, not read: what is in it changes height as it is used)
    if (stillRight(view) && !((grown || last.sig !== undefined) && last.needs !== view.scrollHeight)) return;
    if (!last && grown && !view.querySelector('.wall-pages') && view.scrollHeight <= view.clientHeight + 4) return;   // fits, as before
    lay(view);
  }

  function soon() {
    if (waiting) return;
    waiting = true;
    Promise.resolve().then(function () { look(false); });      // before the next frame is drawn
  }

  // ---- when to look ------------------------------------------------------
  var screen = document.getElementById('pokedex-screen');
  var watcher = null;
  if (screen && window.MutationObserver) {
    watcher = new MutationObserver(function () { if (!working) soon(); });
    watcher.observe(screen, { childList: true, subtree: true });
  }
  if (typeof window.showView === 'function') {
    var showView = window.showView;
    window.showView = function () {
      var result = showView.apply(this, arguments);
      soon();
      return result;
    };
  }
  window.addEventListener('resize', function () { setTimeout(function () { look(false); }, 120); });
  // The live map's box follows the list beside it (wall.css): tell the map when its box changes.
  var liveMap = document.getElementById('map');
  if (liveMap && window.ResizeObserver) {
    var told = 0;
    new ResizeObserver(function () { clearTimeout(told); told = setTimeout(nudge, 120); }).observe(liveMap);
  }
  document.addEventListener('load', function (event) {          // a picture that arrives changes heights
    if (event.target && event.target.tagName === 'IMG') soon();
  }, true);
  setInterval(function () { look(true); }, 5000);               // a list that grew without being re-drawn
  soon();

  /** Turn a view that names its pages to one of them (it need not be showing yet). */
  function show(viewId, name) {
    named[viewId] = name;
    var view = showing();
    if (view && view.id === viewId) lay(view);
  }

  window.WallPages = { look: look, show: show, _state: function () { return last ? { view: last.view.id, at: last.at, sections: last.els.length, page: named[last.view.id] || null } : null; } };
})();
