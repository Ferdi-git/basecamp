// Every check in one command. Exit code 0 only if everything passes.
//   node test/all.js                    build + lint, unit tests, browser scenarios, snapshot vs baseline (about 4 min)
//   node test/all.js --quick            build + lint and unit tests only (seconds)
//   node test/all.js --no-snap          skip the snapshot comparison
//   node test/all.js --update-baseline  after an INTENDED visible change: run everything, then record the new baseline
// The snapshot (test/snap/) records what 95 states of the page show, desktop and phone. A difference means the
// page looks or behaves differently from the baseline: fine if you meant it (update the baseline), a bug if not.
const { spawnSync } = require('child_process'), path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..'), args = process.argv.slice(2), has = f => args.includes(f);
const results = [];
function step(name, cmd, cmdArgs, ok, opts) {
  const t0 = Date.now();
  const r = spawnSync(cmd, cmdArgs, { cwd: (opts && opts.cwd) || ROOT, encoding: 'utf8', timeout: 300000 });
  const out = (r.stdout || '') + (r.stderr || '');
  const pass = r.status === 0 && (!ok || ok(out));
  results.push([pass, name, ((Date.now() - t0) / 1000).toFixed(1) + 's']);
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  (${results[results.length - 1][2]})`);
  if (!pass) console.log(out.split('\n').slice(-25).map(l => '      ' + l).join('\n'));
  return pass;
}
const node = process.execPath;
if (!step('build and lint', node, ['build.js'])) process.exit(1);
step('unit tests', node, ['test/unit.js']);
if (!has('--quick')) {
  /* scenario scripts: each drives the page and prints what it sees; they pass when nothing errors */
  const clean = out => /ERRORS?: none/.test(out) && !/PAGEERROR|TimeoutError|^ERR (?!none)/m.test(out);
  fs.mkdirSync(path.join(__dirname, 'shots', 'm'), { recursive: true });
  for (const f of fs.readdirSync(__dirname).filter(f => /^run\d+\.js$/.test(f)).sort((a, b) => parseInt(a.slice(3)) - parseInt(b.slice(3))))
    step('scenario ' + f, node, [f], clean, { cwd: __dirname });
  if (!has('--no-snap')) {
    const now = path.join(require('os').tmpdir(), 'basecamp-snap-now.json.gz'), base = path.join(__dirname, 'snap', 'baseline.json.gz');
    if (step('snapshot capture', node, ['test/snap/capture.js', now], out => /page errors: none/.test(out))) {
      if (has('--update-baseline')) {
        if (results.every(r => r[0])) { fs.copyFileSync(now, base); console.log('      baseline updated: ' + path.relative(ROOT, base)); }
        else console.log('      baseline NOT updated: fix the failures first');
      } else step('snapshot matches the baseline', node, ['test/snap/compare.js', base, now]);
    }
  }
}
const failed = results.filter(r => !r[0]);
console.log(failed.length ? `\n${failed.length} of ${results.length} checks failed: ${failed.map(r => r[1]).join(', ')}` : `\nall ${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
