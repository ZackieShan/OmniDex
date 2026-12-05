# Spotify, and the screen as a speaker

The radio page (EtherDex, Radio) has a **Spotify** tab beside the world radio. It gives two
ways to hear Spotify, and offers both:

- **This screen is the speaker.** Spotify's own browser player runs in the page, so the music
  comes out of whatever that screen's sound goes to: its own speakers, or a Bluetooth speaker
  paired with it. A screen that has been made a speaker once stays one: it joins again when the
  page loads, and it shows up as **OmniDex** in the device list of every Spotify app signed in
  to the same account. So music can also be sent to it from a phone.
- **Another Spotify device plays** (a phone, a speaker of its own), and the page is its remote.

While Spotify plays on the screen, a bar at the foot of every view says what is playing, with
back, play/pause, next, the volume and Stop. Starting the world radio pauses Spotify, and the
other way round.

## Setting it up, once

Spotify asks three things of whoever sets this up (their rules for small private apps, 2026):
the owner of the app has **Spotify Premium**, every person who signs in is on the app's list of
users (five at most), and the address the sign-in comes back to is an **https** address.

1. At <https://developer.spotify.com/dashboard> create an app. Any name. For "which APIs",
   tick **Web API** and **Web Playback SDK**.
2. As its **Redirect URI** give the address you open OmniDex at, followed by
   `/api/spotify/callback`. The Spotify tab shows the exact line to copy. It must begin with
   `https://`.
3. Copy the app's **Client ID** into OmniDex's admin page, under **Music**, and save. No client
   secret is needed, and none is asked for.
4. If somebody other than the app's owner will sign in, add their Spotify account under the
   app's **User Management** at Spotify.
5. Open Radio, then **Spotify**, and press **Connect Spotify**. Spotify's sign-in page opens and
   brings you back.
6. On the screen that should play, tap **This screen**. That tap is what lets a browser make
   sound; it is needed once per screen.

## What is kept, and where

- The Client ID is a setting like the other keys: saved, used by the server, and never sent
  back to a page.
- The sign-in (a refresh token) is kept in `~/.skydex/spotify.json`, readable by its owner
  alone. It is not in the project folder and is in no reply.
- A page that wants to play asks the server for a **short-lived access token** (an hour at
  most) and talks to Spotify itself. Anybody who can open OmniDex can get such a token, the
  same as they can use every other part of the app: keep OmniDex on your own network.
- "disconnect Spotify from OmniDex" in the tab removes the sign-in here. Access can also be
  taken away at <https://www.spotify.com/account/apps>.

## What it cannot do

Spotify's rules for small private apps took away the browse pages (new releases, categories)
and limit a search to ten results of each kind. Playing in the page needs Premium, and a
browser that can play protected audio (Chrome, Safari, Firefox and Edge can; some kiosk
browsers built on a bare web view cannot, and then the tab says so and the page still works as
a remote).

## For the curious

`spotify.py` (the sign-in: Authorization Code with PKCE), `static/js/spotify.js` (the tab and
the player), routes under `/api/spotify/`. Tests: `tests/test_spotify.py`, with Spotify stood
in for.
