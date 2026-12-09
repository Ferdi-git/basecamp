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
  `settings/tab-guides.js` replaced by `web/tab-account.js`, `settings/sync.js` dropped, `web/web.css` added.
- `web/shim.js` defines `window.claude.use('db' | 'user' | 'assets')` on top of Supabase's HTTP API (no SDK), so the
  shared code (Store, showcase) runs unchanged. The guide asks for `sample`, gets nothing, and stays off.
- Sign-in: email + password (`/auth/v1/token?grant_type=password`), sign-up confirms the email by link, "Forgot password"
  emails a sign-in link (`/auth/v1/otp`); Settings > Account sets a new password. Supabase's free plan cannot edit email
  templates, so there are no codes.
- Data: table `public.docs (user_id, name, data jsonb)`, one row per document, row level security. Read in full on
  start, when the page comes back into view, when the network returns, and every minute. Offline: a copy of the
  documents and an outbox of changes live in localStorage (`basecamp:cache:<uid>`, `basecamp:outbox:<uid>`).
- Showcase uploads: public bucket `showcase`, path `<uid>/<random>.<ext>`; `SHOWX.srcOf` shows them.
- `IS_WEB` (core/util.js) switches the few texts that talk about Claude.
- `web/page.js` adds the head tags (manifest, icons, `BC_CFG` from `web/config.json`) and writes `sw.js`, the manifest,
  icons, `404.html` and `.nojekyll`. `sw.js` is named after a hash of the page, so each build replaces the cache.
- Database setup: `web/setup.sql` (run once in the Supabase SQL editor).
