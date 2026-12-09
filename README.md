# Basecamp (learning hub artifact): code map

**Web app:** `node build.js --web` builds the standalone site (no guide, Supabase) into `dist/web/`; `docs/` is the
published copy (GitHub Pages). See `src/web/README.md`.

Published as the private artifact "Basecamp learning hub" (slug `c4b05bc5-56b4-4351-ac6a-5e1a4791e7b5`), with the
`db`, `user` and `sample` capabilities. `index.html` here is the published build. This file is the map for changing it.

## Commands

| What | Command |
|---|---|
| Build `dist/index.html` (checks syntax and lint first) | `node build.js` |
| Quick check after an edit (build, lint, rule tests: seconds) | `node test/all.js --quick` |
| Everything before publishing (adds 8 browser scenarios and the snapshot: about 3 min) | `node test/all.js` |
| After a change you MEANT to be visible: record the new baseline | `node test/all.js --update-baseline` |

The browser tests need Playwright at `/opt/node22/lib/node_modules/playwright` and Chrome at `/usr/bin/google-chrome`.
There are no npm dependencies; `package.json` only names these commands.

Publish: copy `dist/index.html` over `index.html` here, then `publish_files` with `{as:'index.html'}`, the slug and the
current `base_version` (from `get_artifact`). Pages that use `db` get no automatic thumbnail.

## How the code fits together

- **One scope, no modules.** `build.js` concatenates the JS files listed in `src/manifest.json` into one function, so a
  name defined in any file is visible in all of them. Functions can call each other freely; only code that runs while
  the page loads (top-level `const` values, `DEFAULT_SKILLS.push`, `boot()`) depends on the manifest order.
  The build fails on an undefined name, a duplicate name or a syntax error, and points at `file:line`.
- **Data flow.** `Store` (core/store.js) holds the saved documents. `derive()` turns routes into `SK`, `SUM`, `OBS`.
  `P()` is the progress document (or a starter). `renderAll()` redraws everything from those.
- **A change** (actions/*): `p = normP(clone(P()))`, change `p`, then `commit(p, events, toastText, undoable)`.
  `commit` saves, re-renders and shows the events (actions/events.js). Nothing is ever written on page load.
- **Clicks** are delegated: buttons carry `data-*` attributes and a few tables map them to functions.

## Where things live (`src/`)

| Folder | Holds |
|---|---|
| `page.html` | The page shell: regions with ids (`side`, `stats`, `stage`, `card`, `route`, `chat`, `modal`, ...). |
| `css/` | Styles by area, concatenated in manifest order: base (tokens, top bar), layout, stage, card, route, guide, overlays (toasts, modal), motion, responsive. |
| `core/` | `util.js` (`$`, `esc`, dates, Markdown), `store.js` (saving to the db, this browser, or memory). |
| `data/` | `config.js` (sizes, zones, themes, colours, old camp names, camp format) and `routes/<skill>.js` (one skill each). |
| `logic/` | Pure rules, no HTML: `roadmap.js` (routes, `SEED` migrations), `progress.js` (totals, obstacles, `act`), `stages.js` (open camps, milestone locks), `prefs.js`, `docs.js` (steps, chats), `showcase.js` (milestone pieces). |
| `scene/` | The SVG mountain: `camera.js` (view, zoom, goTo), `draw.js` (sky, far ranges, mountain, foreground; colours from the theme vars), `frame.js` (marks), `weather.js`, `input.js`. |
| `ui/` | `base.js` (UI state, icons, `renderAll`), `side.js`, `card.js`, `showcase.js` (card section, the wall), `route.js`, `feedback.js` (toasts, save chip). |
| `actions/` | `commit.js`, `camps.js`, `steps.js`, `showcase.js` (upload, link, remove), `inbox.js` (sessions from other chats), `events.js` (moments). |
| `guide/` | `state.js`, `prompt.js` (rules and live context), `tools.js`, `run.js` (send, stream, errors, break into steps), `cards.js`, `chat.js`. |
| `settings/` | `modal.js` (sheet, tabs registry), `how.js`, `sync.js`, `tab-*.js` (one per tab), `bind.js`. |
| `app/` | `nav.js` (select, pick, open guide), `bind.js` (click tables), `boot.js` (start, test hook). |

## Recipes

**Change a route's camps.** Edit `data/routes/<skill>.js` (format at the top of `data/config.js`). If the change
marks camps as done before Basecamp (`d0`) or reshapes milestones, bump `SEED` in `logic/roadmap.js` and mark the new
camps `d0:<new SEED>`, so saved progress migrates once (`applySeeds`, `roadmapSkills`). Run the tests, then update the
baseline (routes are visible).

**Add a skill.** New `data/routes/<id>.js` with `DEFAULT_SKILLS.push({...})`, add it to `manifest.json` after the
others, pick a `theme` from `THEMES` and an `icon` from `ICONS` (ui/base.js).

**Add a field to camps or skills.** `normSkill` (logic/roadmap.js) keeps only known fields: add it there, or it
disappears. If people edit it, add it to `settings/tab-routes.js`. If the guide should know, `guide/prompt.js`.

**Add a field to progress.** Default it in `makeStarter` and in `normP` (logic/progress.js) for old documents.

**Add a big event (a moment over the mountain).** Return `{k:'name', ...}` from an action and add `name` to
`EVENTS` in actions/events.js (order = priority). Moment buttons use `data-m` and `MOMENT_ACTIONS` (app/bind.js).

**Add a button to the camp card.** Render it in `ui/card.js` with `data-a="name"`, add `name` to `CARD_ACTIONS`
in app/bind.js.

**Add a setting or a settings tab.** A tab is one file `settings/tab-<id>.js` that pushes
`{id, label, render() -> {body, foot}, click?, input?}` to `SETTINGS_TABS`; add it to the manifest. A stored setting
goes through `S()` and `putSettings()` (logic/prefs.js); per-device view choices go in `UI` + `saveUIPrefs()`.

**Add a guide tool.** Add it to `guideTools` (guide/tools.js), describe it in `guideRules` (guide/prompt.js), and if
it shows a card, add the card's kind to `GUIDE_CARDS` (guide/cards.js) with `html` and `accept`.

**Change the scenery.** `scene/draw.js` draws everything once per size; every colour is a CSS variable of the theme
(`css/base.css`, one line per mood: `--sky0..2`, `--glow`, `--sun`, `--rim`, `--far1/2`, `--mtn`, `--shade`, `--snow`,
`--stars`, `--aurora`). The silhouette and the route come from `geom()` in scene/camera.js: changing them moves every
mark. Look with `node test/snap_mtn.js <name> all,unity,42,blender` and `node test/snap_phone.js <name>`
(test/shots/m/), then update the baseline.

**Add a kind of showcase piece.** Pieces are `{k, id?|u?, t, at}` (logic/showcase.js, `okShow` keeps the valid ones).
Render it in `mediaTag`/`linkTag` (ui/showcase.js) and add it in actions/showcase.js. Uploads need the artifact's
`assets` capability (declared); `SHOWX.ns` is null where the viewer cannot upload, so only links are offered.

**Add a file.** Put it in the right folder and in `manifest.json`. Top-level code runs in manifest order.

## Saved data

Documents in the artifact's db under `data/users/<id>/`: `progress`, `settings`, `roadmap` (only once routes are
edited), `steps`, `showcase`, `chat-<skill>`, and inbox documents. Camp keys are `<skill>~<camp id>`. A new document
name must be added to `DOC_NAMES` (settings/modal.js) and the restore pattern in settings/tab-data.js, or backups skip it.

- **Done before Basecamp:** camps with `d0:N` count as done from the start (no climb logged). `N` is the seed they
  came in; progress and saved routes carry `seed`, and older ones get newer seeds' camps once.
- **Stages:** the camps up to and including each `ms:1` camp form a stage (name in `stg` on the milestone). Open camps
  of the current stage can be cleared in any order. A milestone with `gate:1` (all of 42) stays locked until the rest
  of its stage is done, then is cleared by hand; undoing a stage camp takes its clear back.
- **Showcase:** `showcase` = `{by: {"<skill>~<camp>": [{k: 'img'|'video'|'link', id?, u?, t, at}]}}`, milestones only.
  Uploads (PNG, JPEG, WebP, GIF, MP4, WebM, up to 32 MB) are artifact assets: the doc keeps the id, shown from
  `/_blob/<id>`. Removing a piece deletes its asset 8 s later, after the Undo, unless a piece still points at it.
- **Inbox:** another Claude chat writes `in-<skill>-<YYYY-MM-DD>` = `{s, k:"session", n, t}`; it becomes one session
  (`drainInbox`), applied ids are kept in `progress.inb`, and the document is deleted once saved. The same line can be
  pasted in a guide's box: `Basecamp: <skill> session: <note>`. Settings > Guides shows the text for each project.

## Tests

- `test/unit.js`: the rules in Node with a fake Store (locks, obstacles, migrations, inbox parsing).
- `test/run1.js` to `run9.js`: browser scenarios with the fake runtime `test/stub.js` (db, user, sample, assets). Load the page
  with `window.__BC_TEST=1` to get `window.__bc` for inspection. Screenshots go to `test/shots/`.
- `test/snap/`: `capture.js` records 95 states (desktop and phone: regions' HTML, toasts, guide prompts, saved docs,
  a hash of the mountain) with a fixed clock and randomness; `compare.js` diffs two captures. `SNAP_FULL=1` keeps the
  mountain's full SVG to see where it differs. `real-progress.json` is his progress from 8 Dec 2026.

## Gotchas

- The scene container has the class `stage`: route stage headers use `stghd`.
- Whitespace inside template literals reaches the page: re-indenting a multi-line template changes the DOM.
- The viewer blocks `focus()` before the first click: see the guard in `openModal`.
- Clicks on the mountain are pointer events with a drag threshold (scene/input.js): tests dispatch a click on `[data-k]`.
