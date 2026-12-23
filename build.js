/* Builds dist/index.html, the single file that gets published.
   - src/manifest.json lists the CSS and JS files, in order. Every JS file shares ONE scope (they are
     concatenated into one function), so a name defined in one file is visible in all the others.
     Order only matters for code that runs while the page loads (top-level statements); functions can
     be called from anywhere once boot() runs at the end of app/boot.js.
   - Checks before writing: the JS parses, and ESLint finds no undefined name, duplicate name or
     other real mistake. Errors point at the source file and line, not the bundle.
   usage: node build.js            build and check (the artifact: dist/index.html)
          node build.js --no-lint  build without ESLint (faster, still checks the syntax)
          node build.js --web      build the standalone web app instead (dist/web/): src/web/README.md */
const fs = require('fs'), path = require('path'), vm = require('vm');
const WEB = process.argv.includes('--web');
const SRC = path.join(__dirname, 'src') + '/', OUT = path.join(__dirname, 'dist', WEB ? 'web' : '', 'index.html');
const manifest = JSON.parse(fs.readFileSync(SRC + 'manifest.json', 'utf8'));
const read = f => fs.readFileSync(SRC + f, 'utf8');
/* the web app = the artifact's files, minus what only makes sense inside Claude, plus src/web/ (web/manifest.json) */
let web = null;
if (WEB) {
  web = JSON.parse(read('web/manifest.json'));
  const swap = list => list.flatMap(f => (f in web.replace ? (web.replace[f] ? [web.replace[f]] : []) : [f]));
  manifest.js = [...web.prepend, ...swap(manifest.js), ...web.append];
  manifest.css = [...swap(manifest.css), ...web.css];
}

/* JS: one scope, with a marker before each file so errors can be traced back */
const head = '(()=>{"use strict";\n';
const parts = manifest.js.map(f => ({ f, text: '/* ===== ' + f + ' ===== */\n' + read(f) }));
const js = head + parts.map(p => p.text).join('\n') + '\n})();';
/* bundle line -> [file, line in that file] */
const where = (() => {
  const starts = []; let line = 2; // line 1 is the opening of the scope
  for (const p of parts) { starts.push([line + 1, p.f]); line += p.text.split('\n').length; }
  return n => { let hit = starts[0]; for (const s of starts) if (s[0] <= n) hit = s; return hit[1] + ':' + (n - hit[0] + 1); };
})();

const fail = msg => { console.error(msg); process.exit(1); };
try { new vm.Script(js, { filename: 'bundle.js' }); }
catch (e) { const m = /bundle\.js:(\d+)/.exec(e.stack || ''); fail('Syntax error' + (m ? ' at ' + where(+m[1]) : '') + ': ' + e.message); }
if (js.includes('</script')) fail('A JS file contains "</script", which would end the page\'s script early.');

const css = manifest.css.map(read).join('\n');
/* the web app ships minified JS when esbuild is around (npm i --no-save esbuild, or BC_ESBUILD=<its folder>): about a
   quarter less to download. The artifact stays readable, and lint and error lines always use the readable bundle. */
let shipJs = js;
if (WEB && !process.argv.includes('--no-min')) {
  let esb = null;
  for (const p of [process.env.BC_ESBUILD, 'esbuild', '/root/tools/node_modules/esbuild'].filter(Boolean))
    try { esb = require(p); break; } catch (e) {}
  if (esb) shipJs = esb.transformSync(js, { minify: true, target: 'es2020', legalComments: 'none' }).code;
  else console.warn('esbuild not found: the web app is built unminified.');
  if (shipJs.includes('</script')) fail('The minified JS contains "</script".');
}
let html = read('page.html');
html = html.replace('/*CSS*/', () => css).replace('/*JS*/', () => shipJs);
if (WEB) html = require('./src/web/page.js')(html, { read, root: __dirname, js, css });

/* names the browser provides; anything else must be defined in src/ */
const BROWSER = ['window', 'document', 'navigator', 'location', 'localStorage', 'console', 'matchMedia', 'getComputedStyle',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance',
  'innerWidth', 'innerHeight', 'scrollTo', 'AbortController', 'Blob', 'URL', 'FileReader', 'MouseEvent', 'KeyboardEvent', 'Event',
  'ResizeObserver', 'MutationObserver', 'createImageBitmap', 'Image', 'Intl', 'structuredClone', 'alert', 'confirm', 'prompt', 'atob', 'btoa', 'TextEncoder', 'TextDecoder',
  'HTMLElement', 'Element', 'Node', 'CSS', 'fetch', 'claude', 'addEventListener', 'removeEventListener', 'devicePixelRatio',
  'IntersectionObserver', 'XMLSerializer', 'MediaRecorder', 'File', 'AudioContext', 'crypto', 'sessionStorage', 'history', 'Response', 'Headers', 'URLSearchParams'];

async function lint() {
  let ESLint;
  try { ({ ESLint } = require('/opt/node22/lib/node_modules/eslint')); }
  catch (e) { console.warn('ESLint not found: skipped the lint check.'); return; }
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: [{
      languageOptions: { ecmaVersion: 'latest', sourceType: 'script', globals: Object.fromEntries(BROWSER.map(n => [n, 'readonly'])) },
      rules: {
        'no-undef': 'error', 'no-redeclare': 'error', 'no-dupe-keys': 'error', 'no-dupe-args': 'error', 'no-dupe-else-if': 'error',
        'no-duplicate-case': 'error', 'no-const-assign': 'error', 'no-func-assign': 'error', 'no-unreachable': 'error',
        'no-self-assign': 'error', 'use-isnan': 'error', 'valid-typeof': 'error', 'no-unsafe-negation': 'error',
        'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
      },
    }],
  });
  const [res] = await eslint.lintText(js, { filePath: 'bundle.js' });
  const out = res.messages.map(m => `${m.severity === 2 ? 'error' : 'warn '} ${where(m.line)}  ${m.message}`);
  if (out.length) console.log(out.join('\n'));
  if (res.errorCount) fail(`Lint: ${res.errorCount} error(s). Nothing was written.`);
}

(async () => {
  if (!process.argv.includes('--no-lint')) await lint();
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, html);
  if (WEB) require('./src/web/page.js').files(path.dirname(OUT), html);
  console.log('built', WEB ? 'the web app' : 'the artifact', html.length, 'bytes from', manifest.js.length, 'JS and', manifest.css.length, 'CSS files');
})();
