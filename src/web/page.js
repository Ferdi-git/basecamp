/* Build step of the web app (node build.js --web): turns the artifact's page into the installable site in dist/web/.
   - the page: the Supabase settings (config.json), the app manifest, icons and theme colour in <head>;
     the guide column stays in the page but is hidden (web.css), so the shared code finds every element it expects.
   - files(): download/ (the download page), sw.js (offline cache, named after a hash of the page so a new build replaces the old one),
     manifest.webmanifest and the icons. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const HERE = __dirname;

module.exports = (html, { read }) => {
  const cfg = JSON.parse(read('web/config.json'));
  const pub = { url: String(cfg.url || process.env.BC_SUPABASE_URL || ''), key: String(cfg.key || process.env.BC_SUPABASE_KEY || '') };
  const head = `<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#1e1425">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Basecamp">
<meta name="description" content="Basecamp: every skill you practise moves you up one shared mountain.">
<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<script>window.BC_CFG=${JSON.stringify(pub).replace(/</g, '\\u003c')}</script>`;
  return html
    .replace(/<meta name="claude:search"[^>]*>\n?/, '')
    .replace('<title>Basecamp learning hub</title>', '<title>Basecamp</title>')
    .replace('</head>', head + '\n</head>');
};

module.exports.files = (out, html) => {
  const ver = crypto.createHash('sha256').update(html).digest('hex').slice(0, 10);
  fs.writeFileSync(path.join(out, 'sw.js'), fs.readFileSync(path.join(HERE, 'sw.js'), 'utf8').replace('__VERSION__', ver));
  fs.copyFileSync(path.join(HERE, 'manifest.webmanifest'), path.join(out, 'manifest.webmanifest'));
  fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
  for (const f of fs.readdirSync(path.join(HERE, 'icons'))) if (f.endsWith('.png')) fs.copyFileSync(path.join(HERE, 'icons', f), path.join(out, 'icons', f));
  /* the download page (download/): Android, Windows, Linux and browser */
  fs.mkdirSync(path.join(out, 'download'), { recursive: true });
  for (const f of fs.readdirSync(path.join(HERE, 'download'))) fs.copyFileSync(path.join(HERE, 'download', f), path.join(out, 'download', f));
  fs.writeFileSync(path.join(out, '.nojekyll'), '');
  fs.writeFileSync(path.join(out, '404.html'), html);
};
