# OmniDex on the wall

A tablet in a frame that shows OmniDex all day, for the family to walk up to and touch.

## Switch it on

Open this address once, on the tablet:

```
https://<your-server>/wall
```

That tablet's browser remembers the choice, so every later visit there is in wall mode. No
other screen is affected. To switch it off again, open the main page with `?wall=0` on the end.

## What wall mode does

- **Bigger.** The page is laid out at about the old kiosk's width (1024 across) and the browser
  scales it up to the glass, so text and buttons are a size a child can read and hit. The
  smallest buttons grow as well.
- **Size is chosen on the tablet.** Quick Settings (the gear) gets a `Size` row: Small, Medium
  (the default) or Large. It is kept on that tablet. A tablet hung upright gets its own widths.
  The page is only ever scaled up, never down.
- **Stays awake.** The page asks the browser to keep the screen on. This needs an `https://`
  address (or the tablet's own setting for staying awake while charging).
- **Nothing leads out.** The household app drawer is not loaded, links to other sites do
  nothing, there is no long-press menu and no text selection.
- **Looks after itself.** It says "Looking for OmniDex…" while the server cannot be reached and
  carries on when it is back. After the server was restarted it loads the new page as soon as
  nobody is touching it. Left alone for five minutes it closes what was open and returns to the
  main view of the mode it is in. Once a night (between 3 and 4 by the tablet's clock) it starts
  from a fresh page.

## What it does not do

Wall mode is a way of showing the page, not a lock. Keeping people inside the app is the job of
the tablet (a kiosk browser, or the system's own app pinning), and keeping the tablet away from
everything else on your network is the job of the network. The settings page is still behind the
grown-ups' PIN in Quick Settings, which is a child lock and nothing more.

## For the curious

- `static/js/wall.js` runs in `<head>` before the page is drawn; `static/css/wall.css` applies
  only while `<html>` carries the class `wall`.
- `GET /wall` forwards to `/?wall=1`. `GET /api/wall/ping` answers with the server's start
  stamp; the tablet asks it every 20 seconds.
- Tests: `tests/test_wall.py` (the page's script runs against a made-up tablet under Node;
  those tests are skipped where Node is not installed).
