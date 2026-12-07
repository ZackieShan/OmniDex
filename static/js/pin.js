/* OmniDex pin.js — what a page may know of the grown-ups' PIN, and how it asks about it.
 *
 * The PIN opens the Admin Panel from the menu, wakes a sleeping screen (lock.js) and opens the
 * games (gamelock.js). It is the server's to know: it is kept in the settings, on the machine
 * OmniDex runs on, and is sent to no page. A page may learn two things, whether there is a PIN
 * and how many digits it has (so that a number pad knows when enough have been typed), and it
 * may ask whether what was typed is right. Three wrong answers in a row and the server looks at
 * nothing more from that screen for half a minute; its answer then says for how long.
 *
 * Where the server cannot be reached nothing can be asked, and what waits for the PIN stays
 * shut: there is no way round it in the page.
 *
 * It is a lock for children, not security. This file is loaded in the page's head, before
 * lock.js, so that a screen that was asleep when the page loaded can be woken.
 */
(function () {
  'use strict';

  var FRESH = 15000;                 // ms for which what the server said of the PIN is taken as it stands
  var said = null, at = 0;           // { set, digits, by_date }, and when it was said

  function answer(response) { if (!response.ok) throw new Error('away'); return response.json(); }

  /** Whether there is a PIN and how many digits it has: { set, digits, by_date }.
   *  Null when the server cannot be reached. `again` asks even if it was asked a moment ago. */
  function know(again) {
    if (said && !again && Date.now() - at < FRESH) return Promise.resolve(said);
    return fetch('/api/pin', { cache: 'no-store' }).then(answer).then(function (got) {
      said = { set: got.set === true, digits: Math.max(0, Number(got.digits) || 0), by_date: got.by_date === true };
      at = Date.now();
      return said;
    }).catch(function () { return null; });
  }

  /** Is this the PIN? { ok, wait }: `wait` is for how many seconds nothing more will be looked
   *  at (after three wrong answers). Null when the server cannot be reached. */
  function ask(typed) {
    return fetch('/api/pin/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: String(typed) }) })
      .then(answer).then(function (got) { return { ok: got.ok === true, wait: Math.max(0, Math.ceil(Number(got.wait) || 0)) }; })
      .catch(function () { return null; });
  }

  window.GrownUps = {
    know: know, ask: ask,
    /** What was last learned of the PIN, without asking again (null: nothing yet). */
    last: function () { return said; },
    AWAY: 'OmniDex cannot be reached just now. Try again in a moment.',
    resting: function (seconds) { return 'Not now. Try again in ' + seconds + ' seconds.'; },
  };
})();
