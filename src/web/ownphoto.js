/* ---------- Your own mountain photo (web app) ----------
   Settings > Look > "Your own photo": pick a picture, then draw the way up with a finger, from the foot to the
   summit. The picture goes to your storage like a wall picture; the setting own keeps [{k, id, name, w, h, path}],
   path in 1600-wide image units like PH_MTS, so the zones and camps sit on it by themselves. */
const OWN = { file: null, url: '', w: 0, h: 0, pts: [], k: '', drag: false, busy: false };
const OWN_MAX = 6;

/* a finger's line -> at most 14 points from foot to summit, evenly spread, always going up a little */
function ownPath(raw) {
  if (raw.length < 2) return null;
  let p = raw.slice();
  if (p[0][1] < p[p.length - 1][1]) p.reverse();
  const len = [0];
  for (let i = 1; i < p.length; i++) len.push(len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const L = len[len.length - 1];
  if (L < 150) return null;
  const out = [];
  for (let j = 0; j < 14; j++) {
    const t = (L * j) / 13;
    let i = 1;
    while (i < len.length - 1 && len[i] < t) i++;
    const u = (t - len[i - 1]) / (len[i] - len[i - 1] || 1);
    out.push([Math.round(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * u), Math.round(p[i - 1][1] + (p[i][1] - p[i - 1][1]) * u)]);
  }
  return out;
}
function ownOpen() {
  let o = $('ownp');
  if (!o) {
    o = document.createElement('div');
    o.id = 'ownp';
    o.setAttribute('role', 'dialog');
    o.setAttribute('aria-modal', 'true');
    o.setAttribute('aria-label', 'Draw the path on your photo');
    document.body.appendChild(o);
    o.addEventListener('pointerdown', ownDown);
    o.addEventListener('pointermove', ownMove);
    for (const ev of ['pointerup', 'pointercancel']) o.addEventListener(ev, () => {
      if (OWN.drag) {
        OWN.drag = false;
        ownRender();
      }
    });
  }
  ownRender();
}
function ownClose() {
  const o = $('ownp');
  if (o) o.remove();
  if (OWN.file && OWN.url) URL.revokeObjectURL(OWN.url);
  Object.assign(OWN, { file: null, url: '', pts: [], k: '', drag: false, busy: false });
}
function ownRender() {
  const o = $('ownp');
  if (!o) return;
  const ih = Math.round((1600 * OWN.h) / OWN.w),
    path = ownPath(OWN.pts),
    line = OWN.drag ? OWN.pts : path ? phTrack(path).pts : [];
  let g = '';
  if (line.length) g += `<path d="${phD(line)}" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-dasharray="4 22"/>`;
  if (path && !OWN.drag) {
    const tr = phTrack(path);
    for (let i = 0; i < 5; i++) {
      const [x, y] = tr.at(i / 5);
      g += `<circle cx="${x}" cy="${y}" r="15" fill="#fff"/><text x="${x + 28}" y="${y + 12}" font-size="34" fill="#fff" stroke="rgba(0,0,0,.6)" stroke-width="7" paint-order="stroke" font-weight="700">${esc(ZN[i])}</text>`;
    }
    const [x, y] = tr.at(1);
    g += `<path d="M${x},${y} v-60 l40,16 l-40,16" fill="#fff" stroke="#fff" stroke-width="5"/>`;
  }
  o.innerHTML =
    `<div class="ownbar"><button class="ffx" data-ownx aria-label="Close">&times;</button><p>${path ? 'The camps will follow this line.' : 'Draw the way up with your finger, from the foot to the summit.'}</p></div>` +
    `<svg class="ownsvg" viewBox="0 0 1600 ${ih}" preserveAspectRatio="xMidYMid meet"><image href="${esc(OWN.url)}" width="1600" height="${ih}" preserveAspectRatio="none"/>${g}</svg>` +
    `<div class="ownbar"><button class="ghost" data-ownre ${path ? '' : 'disabled'}>Draw again</button><button class="go" data-ownsave ${path && !OWN.busy ? '' : 'disabled'}>${OWN.busy ? 'Saving…' : 'Use this mountain'}</button></div>`;
}
const ownPt = e => {
  const s = $('ownp').querySelector('.ownsvg'),
    m = s.getScreenCTM().inverse(),
    ih = Math.round((1600 * OWN.h) / OWN.w);
  return [clamp(e.clientX * m.a + m.e, 0, 1600), clamp(e.clientY * m.d + m.f, 0, ih)];
};
function ownDown(e) {
  if (!e.target.closest('.ownsvg') || OWN.busy) return;
  e.preventDefault();
  OWN.drag = true;
  OWN.pts = [ownPt(e)];
}
function ownMove(e) {
  if (!OWN.drag) return;
  const q = ownPt(e),
    l = OWN.pts[OWN.pts.length - 1];
  if (Math.hypot(q[0] - l[0], q[1] - l[1]) < 8) return;
  OWN.pts.push(q);
  /* only the line changes while drawing */
  const s = $('ownp').querySelector('.ownsvg');
  let p = s.querySelector('path');
  if (!p || OWN.pts.length === 2) {
    for (const x of [...s.children].slice(1)) x.remove();
    p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', '#fff');
    p.setAttribute('stroke-width', '9');
    p.setAttribute('stroke-linecap', 'round');
    s.appendChild(p);
  }
  p.setAttribute('d', phD(OWN.pts));
}
async function ownSave() {
  const path = ownPath(OWN.pts);
  if (!path || !canWrite() || OWN.busy) return;
  const own = phOwn();
  if (OWN.k) {
    putSettings({ own: own.map(o => (o.k === OWN.k ? Object.assign({}, o, { path }) : o)) });
  } else {
    OWN.busy = true;
    ownRender();
    try {
      const r = await SHOWX.ns.upload(await wallShrink(OWN.file));
      if (!r || !r.id) throw { code: 'upstream_error' };
      const k = 'own:' + uid();
      putSettings({ own: phOwn().concat({ k, id: String(r.id), name: 'My mountain', w: OWN.w, h: OWN.h, path }) });
      phSetMt(PH.forS, k);
    } catch (e) {
      OWN.busy = false;
      ownRender();
      return toast((e && SHOW_ERR[e.code]) || 'The picture did not upload. Try again in a moment.');
    }
  }
  ownClose();
  closeModal();
  PH.key = '';
  PH.view = 'whole';
  if (PH.forS && UI.sel !== PH.forS && sk(PH.forS)) selectSkill(PH.forS);
  phRender();
  toast('Your mountain is ready.');
}
{
  const f = document.createElement('input');
  f.type = 'file';
  f.id = 'ownfile';
  f.accept = 'image/png,image/jpeg,image/webp';
  f.hidden = true;
  document.body.appendChild(f);
  f.addEventListener('change', async () => {
    const file = f.files && f.files[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return toast('Use a PNG, JPEG or WebP picture.');
    const url = URL.createObjectURL(file),
      im = new Image();
    im.onload = () => {
      Object.assign(OWN, { file, url, w: im.naturalWidth, h: im.naturalHeight, pts: [], k: '', busy: false });
      ownOpen();
    };
    im.onerror = () => toast('That picture could not be opened.');
    im.src = url;
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ownadd],[data-ownedit],[data-owndel],[data-ownx],[data-ownre],[data-ownsave]');
    if (!b) return;
    const d = b.dataset;
    if ('ownadd' in d) {
      if (phOwn().length >= OWN_MAX) return toast(`You can keep ${OWN_MAX} photos of your own. Remove one first.`);
      f.value = '';
      f.click();
    } else if (d.ownedit) {
      const o = phOwn().find(x => x.k === d.ownedit);
      if (!o) return;
      Object.assign(OWN, { file: null, url: wallSrc(o.id), w: o.w, h: o.h, pts: o.path.slice(), k: o.k, busy: false });
      ownOpen();
    } else if (d.owndel) {
      const o = phOwn().find(x => x.k === d.owndel);
      if (!o || !canWrite()) return;
      putSettings({ own: phOwn().filter(x => x !== o) });
      if (SHOWX.ns && typeof SHOWX.ns.delete === 'function') SHOWX.ns.delete(o.id).catch(() => {});
      renderModal();
      phRender();
    } else if ('ownx' in d) ownClose();
    else if ('ownre' in d) {
      OWN.pts = [];
      ownRender();
    } else ownSave();
  });
}
