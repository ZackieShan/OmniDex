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
 * (a collection, a log) still scrolls: it is one list, not a stack.
 *
 * Nothing is moved or rebuilt. Sections that are not on the page being shown are only hidden,
 * so whatever the other scripts keep hold of (maps, players, timers) stays as it was. The row
 * of tabs is the one thing added, as the view's own child, where a re-drawn section cannot
 * take it along.
 *
 * Loaded last. Does nothing outside wall mode.
 */
(function () {
  'use strict';
  if (!window.Wall || !window.Wall.on) return;

  // Views that see to their own fit, or are one long list by nature.
  var LEFT_ALONE = { 'view-contacts': true, 'view-atmo-forecast': true, 'view-dex': true, 'view-quiz': true };
  // Where a view's sections are, when they are neither the view's own children nor those of
  // the first block in it that holds a section title.
  var HOLDER = { 'view-land-history': '.gct-main', 'view-daysummary': '#daysummary-content' };
  // Views whose sections are whole blocks rather than what follows a title: which blocks, and
  // where in a block its name is written.
  var BLOCKS = { 'view-daysummary': { each: '.ds-section', name: '.ds-head' } };
  var TAB_ROW = 54;          // the room the row of tabs takes, in the page's own pixels
  var chosen = {};           // view id -> the page somebody picked there
  var last = null;           // what was laid out last: { view, els, height, at, pages }
  var working = false;
  var waiting = false;

  function isTitle(el) { return !!(el.classList && el.classList.contains('dex-section-title')); }
  function titleIn(el) { return el.querySelector ? el.querySelector('.dex-section-title') : null; }
  function fixed(el) { return el.classList.contains('screen-header') || el.classList.contains('wall-pages'); }

  function holderOf(view) {
    var special = HOLDER[view.id] && view.querySelector(HOLDER[view.id]);
    if (special) return special;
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
        cur = { els: [], name: inner ? inner.textContent : '', titled: isTitle(el) };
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
      if (!page || (page.h + section.h > room && page.sections.length)) {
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

  function lay(view) {
    if (!view || LEFT_ALONE[view.id]) return;
    working = true;
    try {
      tidy(view);
      last = null;
      var holder = holderOf(view);
      if (!holder) return;
      if (view.scrollHeight <= view.clientHeight + 4) return;           // it fits: nothing to do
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
    if (stillRight(view) && !(grown && last.needs !== view.scrollHeight)) return;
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

  window.WallPages = { look: look, _state: function () { return last ? { view: last.view.id, at: last.at, sections: last.els.length } : null; } };
})();
