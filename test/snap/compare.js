// Compares two capture.js outputs and prints every state and region that differs (exit 1 if any).
const fs = require('fs');
const readSnap = f => { const raw = fs.readFileSync(f); return JSON.parse(f.endsWith('.gz') ? require('zlib').gunzipSync(raw).toString('utf8') : raw.toString('utf8')); };
const [a, b] = process.argv.slice(2).map(readSnap);
let n = 0;
const firstDiff = (x, y) => { let i = 0; while (i < x.length && x[i] === y[i]) i++; return i };
for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
  if (k === '__errors') continue;
  if (!a[k] || !b[k]) { console.log('ONLY IN ONE:', k); n++; continue }
  for (const r of new Set([...Object.keys(a[k]), ...Object.keys(b[k])])) {
    const T = v => JSON.stringify(v).replace(/1[78]\d{11}/g, "T"); /* timestamps differ run to run */
    const x = T(a[k][r]), y = T(b[k][r]);
    if (x === y) continue;
    n++; const i = firstDiff(x, y);
    console.log(`DIFF ${k} :: ${r}\n  a: …${x.slice(Math.max(0, i - 80), i + 120)}\n  b: …${y.slice(Math.max(0, i - 80), i + 120)}`);
  }
}
console.log('errors a:', a.__errors.length, '| errors b:', b.__errors.length);
console.log(n ? `${n} differences` : 'identical'); process.exit(n ? 1 : 0);
