# The Bullseye Club

A 1920s game-parlor dart scorekeeper for 301, 501 and cricket, for 1–4 players.
It's a Progressive Web App: plain HTML, CSS and JavaScript modules with no build step.

## Run it on this Mac

```bash
python3 -m http.server 8417 --directory /Users/luke/projects/speakeasy-darts
```

Then open http://localhost:8417. The engine tests are at http://localhost:8417/tests/.

## Put it on an iPhone

Live at **https://lowgravityday.github.io/bullseye-club/** (GitHub Pages,
rebuilt automatically on every push to `main`).

Open it in Safari, tap Share → Add to Home Screen, and it launches full
screen with its own icon. After the first visit it works offline. When you
push changes, bump `VERSION` in `sw.js`.

## How it's built

- `js/engine/game.js` — a game is a config plus a list of throws. `replay()`
  works out scores, turns, busts and the winner from the throws, so undo is
  just removing the last throw.
- `js/engine/x01.js`, `js/engine/cricket.js` — one rules module per game type,
  all with the same `init` / `apply` interface.
- `js/engine/checkout.js` — finish suggestions for 301/501.
- `js/app.js` — screens (setup, play, results, leaderboard) and input
  handling. The game is saved to localStorage after every dart; the last
  players stay on the setup screen for next time.
- `js/stats.js` — leaderboard maths: standings, head-to-head records and the
  "Regulars" quick-add list, all worked out from the finished-games history
  (its own localStorage key, so starting or abandoning a game never touches it).
  Only games with 2+ players are recorded. Names match ignoring case, so
  "Sam" and "sam" are the same player, but renaming someone starts a new record.
- `js/saved.js` — unfinished games. The ✕ during a game offers "Save for
  later", which stores the game's config and throws (up to 12 games, newest
  first); they're listed on the setup screen to resume or delete.
- `js/feedback.js` — synthesized sound effects, vibration, keep-screen-awake
  and confetti, each switchable in Settings. Vibration and keep-awake call
  `window.webkit.messageHandlers.haptic` / `.keepAwake` when the app runs
  inside a native iPhone wrapper (for the App Store version).
- `js/celebrate.js` — seven 1920s win celebrations (newspaper extra, Art Deco
  sunburst, marquee lights, champagne toast, silent film card, ticker tape,
  poker chips), dealt from a shuffled deck so each shows once before repeats.
- `privacy.html`, `support.html` — the privacy policy and support pages the
  App Store listing links to.
- `sw.js` — offline cache. Bump `VERSION` when shipping changes.
- `tools/make_icons.py` — redraws the home-screen icons.

## Rules

- **301 / 501:** straight out or double out (the bull counts as a double), with
  optional double in. Going below zero, or leaving 1 under double out, is a
  bust: the turn's darts don't count.
- **Cricket:** 20–15 and the bull. Three marks close a number; extra marks
  score while an opponent still has it open. Standard: highest points wins.
  Cut-throat: the points go to your open opponents, and lowest wins.
