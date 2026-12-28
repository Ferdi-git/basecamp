/* Build step of the web app (node build.js --web): turns the artifact's page into the installable site in dist/web/.
   - the page: the Supabase settings (config.json), the app manifest, icons and theme colour in <head>;
     the guide column stays in the page but is hidden (web.css), so the shared code finds every element it expects.
   - files(): download/ (the download page), sw.js (offline cache, named after a hash of the page so a new build replaces the old one),
     manifest.webmanifest and the icons. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const HERE = __dirname;
/* the live site: the apps fetch new versions (and new photos) from it */
const SITE = 'https://ferdi-git.github.io';

module.exports = (html, { read }) => {
  const cfg = JSON.parse(read('web/config.json'));
  const pub = { url: String(cfg.url || process.env.BC_SUPABASE_URL || ''), key: String(cfg.key || process.env.BC_SUPABASE_KEY || '') };
  const head = `<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#101820">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Basecamp">
<meta name="description" content="Basecamp: every skill you practise moves you up one shared mountain.">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<script>window.BC_CFG=${JSON.stringify(pub).replace(/</g, '\\u003c')}</script>`;
  const out = hoverOnly(html)
    .replace(/<meta name="claude:search"[^>]*>\n?/, '')
    .replace('<title>Basecamp learning hub</title>', '<title>Basecamp</title>')
    /* the web app's own lettering (web/look.css) */
    .replace(/https:\/\/fonts\.googleapis\.com\/css2[^"]*/, 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=Barlow:wght@400;500;600;700&display=swap')
    .replace('</head>', head + '\n</head>');
  /* the version of this page, and the loader that swaps in a newer version downloaded by the apps (web/update.js) */
  const ver = crypto.createHash('sha256').update(out).digest('hex').slice(0, 10);
  const loader = `<meta name="bc-ver" content="${ver}">\n<script>${LOADER.replace('__V__', ver)}</script>`;
  const out2 = out.replace('<meta charset="utf-8">', m => m + '\n' + loader);
  return out2.replace('<meta charset="utf-8">', m => m + '\n' + csp(out2, pub.url));
};
/* Apps (Android, Windows, Linux) carry the page inside them. When web/update.js has downloaded a newer page from the
   site, this first script writes it in place of the bundled one, and the rest of the bundled page is swallowed by a
   hidden <plaintext>. A newer app (another bundle) ignores and drops what an older bundle saved. */
const LOADER = `(function(){var V='__V__';window.BC_BASE=window.BC_BASE||V;window.BC_VER=V;if(window.__bcOta)return;var n=window.basecampDesktop||(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());if(!n)return;try{var o=JSON.parse(localStorage.getItem('basecamp:ota')||'null');if(!o)return;if(o.base!==V){localStorage.removeItem('basecamp:ota');return}if(o.v===V||typeof o.html!=='string')return;window.__bcOta=o.v;document.write(o.html+'<plaintext style="display:none">')}catch(e){}})()`;

/* Content Security Policy: only this page's own two scripts run (by hash), data goes only to Supabase and GitHub's
   releases API, pictures only from Supabase storage. An injected <script> or onclick does nothing, and an injected
   image cannot carry the sign-in token anywhere else. */
function csp(html, sbUrl) {
  const sb = sbUrl ? new URL(sbUrl).origin : '',
    hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`);
  const rules = {
    'default-src': "'self'",
    'script-src': `'self' ${hashes.join(' ')}`,
    'style-src': "'self' 'unsafe-inline' https://fonts.googleapis.com",
    'font-src': "'self' https://fonts.gstatic.com",
    'img-src': `'self' data: blob: ${sb} ${SITE}`,
    'media-src': `'self' blob: ${sb}`,
    'connect-src': `'self' ${sb} https://api.github.com ${SITE}`,
    'worker-src': "'self'",
    'manifest-src': "'self'",
    'object-src': "'none'",
    'base-uri': "'none'",
    'frame-src': "'none'",
    'form-action': "'self'",
  };
  return `<meta http-equiv="Content-Security-Policy" content="${Object.entries(rules).map(([k, v]) => k + ' ' + v.trim()).join('; ')}">`;
}

/* a phone keeps :hover on what was tapped last: every hover rule only applies where a pointer can hover. The other
   selectors of the same rule (:focus-visible and so on) stay as they were. */
function hoverOnly(html) {
  return html.replace(/<style>([\s\S]*?)<\/style>/, (m, css) => {
    const out = css.replace(/([^{}]*:hover[^{}]*)\{([^{}]*)\}/g, (r, head, body) => {
      const note = (/^(?:\s|\/\*[\s\S]*?\*\/)*/.exec(head) || [''])[0],
        all = head.slice(note.length).split(/,(?![^(]*\))/).map(x => x.trim()),
        hov = all.filter(x => x.includes(':hover')),
        rest = all.filter(x => !x.includes(':hover'));
      return `${note}${rest.length ? `${rest.join(',')}{${body}}\n` : ''}@media(hover:hover) and (pointer:fine){${hov.join(',')}{${body}}}`;
    });
    return `<style>${out}</style>`;
  });
}

module.exports.files = (out, html) => {
  const ver = crypto.createHash('sha256').update(html).digest('hex').slice(0, 10);
  fs.writeFileSync(path.join(out, 'sw.js'), fs.readFileSync(path.join(HERE, 'sw.js'), 'utf8').replace('__VERSION__', ver));
  fs.copyFileSync(path.join(HERE, 'manifest.webmanifest'), path.join(out, 'manifest.webmanifest'));
  fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
  for (const f of fs.readdirSync(path.join(HERE, 'icons'))) if (f.endsWith('.png')) fs.copyFileSync(path.join(HERE, 'icons', f), path.join(out, 'icons', f));
  /* the photo mountain's pictures (web/photo.js) */
  fs.mkdirSync(path.join(out, 'photos'), { recursive: true });
  for (const f of fs.readdirSync(path.join(HERE, 'photos'))) if (f.endsWith('.jpg')) fs.copyFileSync(path.join(HERE, 'photos', f), path.join(out, 'photos', f));
  /* the download page (download/): Android, Windows, Linux and browser */
  fs.mkdirSync(path.join(out, 'download'), { recursive: true });
  for (const f of fs.readdirSync(path.join(HERE, 'download'))) {
    const to = path.join(out, 'download', f);
    if (f !== 'index.html') fs.copyFileSync(path.join(HERE, 'download', f), to);
    else {
      const page = fs.readFileSync(path.join(HERE, 'download', f), 'utf8');
      fs.writeFileSync(to, page.replace('<meta charset="utf-8">', m => m + '\n' + csp(page, '')));
    }
  }
  /* the public mountain page (m/?<token>, web/social.js) */
  const cfg = JSON.parse(fs.readFileSync(path.join(HERE, 'config.json'), 'utf8')),
    pub = { url: String(cfg.url || process.env.BC_SUPABASE_URL || ''), key: String(cfg.key || process.env.BC_SUPABASE_KEY || '') },
    pg = fs.readFileSync(path.join(HERE, 'm/index.html'), 'utf8').replace('__CFG__', () => JSON.stringify(pub).replace(/</g, '\\u003c'));
  fs.mkdirSync(path.join(out, 'm'), { recursive: true });
  fs.writeFileSync(path.join(out, 'm/index.html'), pg.replace('<meta charset="utf-8">', m => m + '\n' + csp(pg, pub.url)));
  /* the current version, which open pages and the apps compare with their own (web/update.js) */
  const m = /<meta name="bc-ver" content="([0-9a-f]+)">/.exec(html);
  fs.writeFileSync(path.join(out, 'version.json'), JSON.stringify({ v: m ? m[1] : ver }) + '\n');
  fs.writeFileSync(path.join(out, '.nojekyll'), '');
  fs.writeFileSync(path.join(out, '404.html'), html);
};
