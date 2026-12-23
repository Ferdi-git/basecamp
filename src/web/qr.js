/* ---------- Your friend code as a QR code (web app) ----------
   Settings > Account > "Show as QR": a friend points their phone's camera at it and Basecamp opens with your code
   already typed (?f=CODE). The encoder is small on purpose: bytes only, level M, versions 1 to 6. */
const QR_V = [null, [16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2], [86, 24, 2], [108, 16, 4]]; /* data bytes, error bytes per block, blocks */
const QR_EXP = [],
  QR_LOG = [];
for (let i = 0, x = 1; i < 255; i++) {
  QR_EXP[i] = x;
  QR_LOG[x] = i;
  x = (x << 1) ^ (x & 128 ? 0x11d : 0);
}
const qrMul = (a, b) => (a && b ? QR_EXP[(QR_LOG[a] + QR_LOG[b]) % 255] : 0);
function qrEcc(data, n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const q = Array(g.length + 1).fill(0);
    g.forEach((c, j) => {
      q[j] ^= c;
      q[j + 1] ^= qrMul(c, QR_EXP[i]);
    });
    g = q;
  }
  const r = Array(n).fill(0);
  for (const d of data) {
    const f = d ^ r.shift();
    r.push(0);
    for (let j = 0; j < n; j++) r[j] ^= qrMul(g[j + 1], f);
  }
  return r;
}
/* text -> rows of booleans */
function qrMake(text) {
  const by = [...new TextEncoder().encode(text)],
    v = QR_V.findIndex((q, i) => i && q[0] >= by.length + 2);
  if (v < 0) return null;
  const [cap, en, nb] = QR_V[v],
    size = 17 + v * 4,
    bits = [];
  const put = (x, n) => {
    for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1);
  };
  put(4, 4);
  put(by.length, 8);
  by.forEach(b => put(b, 8));
  put(0, Math.min(4, cap * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let i = 0; data.length < cap; i++) data.push(i % 2 ? 0x11 : 0xec);
  /* split into blocks and interleave (at these versions all blocks have the same length, except version 5+: checked) */
  const bl = [],
    q = Math.floor(cap / nb),
    long = cap % nb;
  for (let i = 0, at = 0; i < nb; i++) {
    const n = q + (i >= nb - long ? 1 : 0);
    bl.push(data.slice(at, at + n));
    at += n;
  }
  const ec = bl.map(b => qrEcc(b, en)),
    all = [];
  for (let i = 0; i <= q; i++) for (const b of bl) if (i < b.length) all.push(b[i]);
  for (let i = 0; i < en; i++) for (const b of ec) all.push(b[i]);
  const M = Array.from({ length: size }, () => Array(size).fill(null)),
    F = Array.from({ length: size }, () => Array(size).fill(false)),
    set = (r, c, x) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      M[r][c] = !!x;
      F[r][c] = true;
    };
  for (const [r0, c0] of [[0, 0], [0, size - 7], [size - 7, 0]])
    for (let r = -1; r < 8; r++)
      for (let c = -1; c < 8; c++) {
        const d = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        set(r0 + r, c0 + c, d !== 2 && d !== 4);
      }
  for (let i = 8; i < size - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  if (v > 1) for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) set(size - 7 + r, size - 7 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  /* format: level M (00), mask 0 */
  const mask = 0;
  let f = mask << 10;
  for (let i = 14; i >= 10; i--) if ((f >> i) & 1) f ^= 0x537 << (i - 10);
  f = ((mask << 10) | f) ^ 0x5412;
  for (let i = 0; i < 15; i++) {
    const b = (f >> i) & 1;
    if (i < 6) set(i, 8, b);
    else if (i < 8) set(i + 1, 8, b);
    else set(size - 15 + i, 8, b);
    if (i < 8) set(8, size - 1 - i, b);
    else if (i < 9) set(8, 15 - i, b);
    else set(8, 14 - i, b);
  }
  set(size - 8, 8, 1);
  let n = 0;
  for (let c = size - 1, up = true; c > 0; c -= 2, up = !up) {
    if (c === 6) c--;
    for (let j = 0; j < size; j++) {
      const r = up ? size - 1 - j : j;
      for (const cc of [c, c - 1]) {
        if (F[r][cc]) continue;
        const bit = n < all.length * 8 ? (all[n >> 3] >> (7 - (n & 7))) & 1 : 0;
        n++;
        M[r][cc] = !!(bit ^ ((r + cc) % 2 === 0 ? 1 : 0));
      }
    }
  }
  return M;
}
function qrSvg(text) {
  const M = qrMake(text);
  if (!M) return '';
  const n = M.length;
  let d = '';
  M.forEach((row, r) => row.forEach((x, c) => x && (d += `M${c + 4} ${r + 4}h1v1h-1z`)));
  return `<svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="QR code" shape-rendering="crispEdges"><rect width="${n + 8}" height="${n + 8}" fill="#fff"/><path d="${d}" fill="#1a1024"/></svg>`;
}
const QRX = { open: false };
const qrLink = code => 'https://ferdi-git.github.io/basecamp/?f=' + code;
const qrPanel = () => (QRX.open && FR.me ? `<div class="qrbox">${qrSvg(qrLink(FR.me.code))}<small>Point a phone's camera at it: Basecamp opens with your code typed in.</small></div>` : '');
document.addEventListener('click', e => {
  if (!e.target.closest('#modal [data-qr]')) return;
  QRX.open = !QRX.open;
  renderModal();
});
/* opened from a friend's QR code: their code waits in the "Add a friend" box, you press Add */
{
  let code = '';
  try {
    code = String(new URLSearchParams(location.search).get('f') || '').toUpperCase();
    if (/^[A-Z0-9]{6}$/.test(code)) sessionStorage.setItem('basecamp:addf', code);
    if (code) history.replaceState(null, '', location.pathname + location.hash);
    code = sessionStorage.getItem('basecamp:addf') || '';
  } catch (e) {}
  if (/^[A-Z0-9]{6}$/.test(code)) {
    const t = setInterval(() => {
      if (!FR.loaded || !$('modal').hidden || $('onb')) return;
      clearInterval(t);
      try {
        sessionStorage.removeItem('basecamp:addf');
      } catch (e) {}
      FR.code = code;
      openModal('settings', 'account');
      const i = $('sheet').querySelector('[data-frcode]');
      if (i) i.scrollIntoView({ block: 'center' });
      toast('Your friend\'s code is ready: press Add.');
    }, 700);
  }
}
