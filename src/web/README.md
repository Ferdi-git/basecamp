# Basecamp web app

The same Basecamp as the Claude artifact, without the guide, as an installable site (PWA) backed by Supabase.
The artifact stays the model and the backup; both builds come from the same `src/`.

| What | Command |
|---|---|
| Build the site into `dist/web/` | `node build.js --web` |
| Test it against a fake Supabase (sign-up, save, offline outbox, upload, account) | `node build.js --web && node test/web.js` |
| Publish | copy `dist/web/` over `docs/` and push: GitHub Pages serves `docs/` |

## How it works

- `web/manifest.json` says how the web build differs from `src/manifest.json`: `web/shim.js` first, `web/app.js` last,
  `settings/tab-guides.js` replaced by `web/tab-account.js`, `settings/sync.js` dropped, `web/web.css` and `web/look.css` added.
- `web/shim.js` defines `window.claude.use('db' | 'user' | 'assets')` on top of Supabase's HTTP API (no SDK), so the
  shared code (Store, showcase) runs unchanged. The guide asks for `sample`, gets nothing, and stays off.
- Sign-in: email + password (`/auth/v1/token?grant_type=password`), sign-up confirms the email by link, "Forgot password"
  emails a sign-in link (`/auth/v1/otp`); Settings > Account sets a new password. Supabase's free plan cannot edit email
  templates, so there are no codes.
- Data: table `public.docs (user_id, name, data jsonb)`, one row per document, row level security. Checked on start,
  when the page comes back into view, when the network returns, and every 90 s while it's visible: a cheap request
  for names and dates first, then only the documents that changed. Friends: every 5 minutes, your summary at most
  every 4 s and only when it changed. Offline: a copy of the
  documents and an outbox of changes live in localStorage (`basecamp:cache:<uid>`, `basecamp:outbox:<uid>`).
- Showcase uploads: public bucket `showcase`, path `<uid>/<random>.<ext>`; `SHOWX.srcOf` shows them.
- `IS_WEB` (core/util.js) switches the few texts that talk about Claude.
- `web/page.js` adds the head tags (manifest, icons, `BC_CFG` from `web/config.json`) and writes `sw.js`, the manifest,
  icons, `404.html` and `.nojekyll`. `sw.js` is named after a hash of the page, so each build replaces the cache.
- Database setup: `web/setup.sql` (run once in the Supabase SQL editor).
- Cheers, wall stickers, public links: `web/social.sql` (run once, last). `bash test/social-sql.sh` checks its access rules
  on a throwaway Postgres. Until it is run, `web/social.js` hides itself. The public page is `web/m/index.html`.
- 42: `supabase/functions/intra/` (edge function, `verify_jwt` off because it checks the session itself) and `web/intra.sql`. Secrets
  FT_UID and FT_SECRET live only in Supabase. Discord: `native/desktop/discord.js`, application id in `discord.json`.
- Database security fixes: `web/security.sql` (run once after `setup.sql` and `friends.sql`).
- Content Security Policy: `web/page.js` adds a `<meta http-equiv="Content-Security-Policy">` to the page and to
  `download/`, with the SHA-256 of each inline script. Only those scripts run; data goes only to Supabase and
  `api.github.com`; pictures load only from Supabase. A new outside host must be added to `csp()` there, and
  `test/web.js` fails on any CSP violation. The Android build swaps `script-src` for `'self' 'unsafe-inline'`
  (Capacitor injects its bridge inline).
- Minified: when esbuild can be loaded (`npm i --no-save esbuild`, or `BC_ESBUILD=<path>`), the web page ships
  minified JS (about 30% less to download). The artifact, lint and error lines use the readable bundle.

## The web files, and where to add a feature

Each `web/*.js` file is one feature, appended after the shared code in the order of `web/manifest.json`
(friends, did, wall, milestones, native, ff, sound, sky, photo, ownphoto, camps, patches, moments, replay, you, qr, social, newtab, desktop, intra, android, tour, settings-tabs, app). They all share one scope: a file can use what an
earlier file defines. The shared code (scene/, ui/, settings/) never names a web function (lint would fail in the
artifact build): it calls an optional hook on `SC` instead, and the web file sets it.

| Hook | Called by | Set by | For |
|---|---|---|---|
| `SC.extraMarks(C, g, ms, off)` | scene/frame.js | app.js | SVG drawn on the mountain (friends' climbers, milestone pictures) |
| `SC.extraBack(W, H)` / `SC.backKey()` | scene/draw.js | app.js | background layer (friends' mountains); rebuilt only when the key changes |
| `SC.extraPick(k)` / `SC.extraCard(k)` | scene/input.js, ui/card.js | friends.js, app.js | clicks on `data-k="x:…"` marks and their cards |
| `SC.zoneDraw` / `SC.zoneText` / `SC.sunAt` | scene/frame.js, draw.js | ff.js | the full-screen layout's zones and sun |
| `SC.lite` / `SC.fade` | scene/frame.js | ff.js | rest view: details hidden (`lite`) or easing in and out (`fade` 0 to 1) |
| `SC.msCard(sid, camp)` | ui/card.js | milestones.js | the milestone section of a camp card |
| `SC.genExtra()` / `SC.genClick(d)` | settings/tab-general.js | native.js | extra rows (app version, updates) in Settings |
| `SC.onCommit(before, after, ev)` | actions/commit.js | moments.js | change the events of a saved change; sounds; patches |
| `SC.moment(e)` | actions/events.js | moments.js | a full-screen moment instead of the card (true = handled) |
| `SC.campCard({...})` | ui/card.js | camps.js | the short camp card |
| `SC.routeView(el)` / `SC.routeGrip(c)` | ui/route.js | camps.js | the route as a tree / the drag handle |

Recipes:
- A new panel in full screen: add a dock button in `ff.js` (`data-ffd=…`, `FF_TITLES`) and render into `#ffsheet`.
- A new Settings section: `settings-tabs.js` builds the tabs (Look, Mountains, Friends, Account) from parts; add a part
  there and route its clicks with `many(...)`.
- Something new on the mountain: draw it in a function `(C, g, ms, off) => svg` and add it to `SC.extraMarks` in `app.js`.
- New data per user: a new document name in `Store` (one row of `docs`, synced like the others; keep it well under 1 MB).
- Anything shown from another user (friends) is untrusted: `esc()` every text, check colours with `/^#[0-9a-f]{6}$/i`.

## The Android app's own features (web/android.js, native/android-parts/)
Widgets, app shortcuts, "share to wall", Sunday reminder, lock screen line, zone icon and dictation are Java files that
`native/build-android.sh` adds to the project Capacitor makes (`android-parts/apply.js`: copies them and edits the manifest).
The page sends its state with `andSync()`; the phone keeps it, so they work with the app closed. `andOn()` is false in
builds from before (the page updates by itself, the Java part only with a new .apk): keep every use behind it. The
launcher entry is the alias `.MainActivity` (the real screen is `AppActivity`): renaming it would remove people's icons.

## New tab extension (web/newtab.js, native/newtab/)
`node native/newtab/build.js` makes `dist/newtab/`, a Chrome extension to load unpacked. It reads `basecamp:tab`, which the site
leaves in localStorage, and shows the zone photo, the height and the next camp without any network.

## The look (web/look.css)
Loaded last, after `web.css`: lettering (`--fd`, `--ft`; the artifact keeps its own fonts in `css/base.css`), panel and ink colours
(`--rock`, `--rock2`, `--chalk`, `--chalk2`, `--hair`), the altitude, the altimeter, the trail sign, sheets, windows and the sign-in
page. Rules: what belongs to the mountain is written on the photo, without a box; a sheet is one surface with lines between its
parts, no boxes in it; the trail sign (`.phnext`) is the only painted shape. White text on a photo needs the shade of `.phshade`:
check it with `window.__BC_HOUR = 13`, the forest photo is the brightest. Change the look there rather than in `web.css`.

## Motion and touch (web/motion.js, end of web/look.css)
- A finger moves things directly: `sheetPull()` (pull the top of a panel down to close it, phones only) and the swipe between
  mountains (`web/tour.js`). No easing while the finger is down; `spring()` finishes at the finger's speed and can be caught again.
- Panels, windows, the wall and messages open and close with CSS transitions + `@starting-style`, never keyframes, so they can turn
  around halfway. `[hidden]` is set at once; the element stays visible about 0.2 s while it leaves (tests: wait before `isHidden`).
- `page.js` puts every `:hover` rule of the web build behind `@media (hover:hover) and (pointer:fine)`: write plain `:hover`.
- Every control answers `:active`; keyboard shortcuts don't animate. Reduced motion: fades only.

## Photo mountain (web/photo.js)
The default look in full screen (Settings > Look > Mountain: Photo / Drawn, setting `ph`; `phm` picks the whole-mountain photo).
Zone view: `photos/<zone>.jpg` + altimeter; whole view: `PH_MTS[k].path` is a hand-traced ridge route in 1600-wide image
coordinates, the zones and camps sit on it by share of its length. To add a mountain photo: put a ~1280px JPEG in
src/web/photos/, add it to PH_MTS with about 10 points from the foot to the summit (y always going up). Tests keep the drawn
scene with `window.__BC_DRAWN = 1`. Photos: Unsplash (free licence).

## Updates (web/update.js, web/page.js)
Each build writes `version.json` and puts its version in `<meta name="bc-ver">` + the first `<script>` (the loader).
Pages check version.json (start, every 30 min, back on screen). Site: toast "Update" reloads. Apps: download the new
index.html from the site into localStorage `basecamp:ota` ({base, v, html}); on the next start the loader writes it in
place of the bundled page (the rest is swallowed by a hidden `<plaintext>`). A newer app bundle drops an older download.
Both app builds therefore allow inline scripts in their CSP. Manual end-to-end check: /root/scripts/otatest.js.

## December 2026 additions
- `sky.js`: light by time of day (`body[data-sky]`), night camp (`body.bivouac`), moving clouds and snow. `window.__BC_HOUR` fixes the hour in tests.
- `ownphoto.js`: settings `own` = [{k:'own:…', id (storage), name, w, h, path}]; `phs` = {skill: photo key}.
- Photos: `<name>.jpg` (~1280 px) everywhere, `<name>-xl.jpg` (2400 px, `PH_XL`) only on screens 1000 px wide or more, never in the Android app.
- `camps.js`: camp card, hold to clear (keyboard press clears at once), document `times` {by:{key: start}}, reorder, tree, search (`/`).
- `patches.js`: worked out from progress, wall and friends; setting `pt` = {id: day won} (1 = earned before patches existed).
- `replay.js` draws on a canvas: a photo from another host needs CORS (Supabase storage has it).
- `qr.js`: the link `?f=CODE` fills in a friend's code; the person still presses Add.
- `did.js`: `didGuess(text)`; voice needs `SpeechRecognition` (Chrome, Edge, Safari; not Electron, not the Android WebView).
