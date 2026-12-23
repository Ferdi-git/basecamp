/* ---------- Milestone pictures (web app) ----------
   A milestone camp can have one picture: a wall picture with m = "<skill>~<camp>". On that skill's own mountain,
   the milestone's card shows it, and zoomed in a small thumbnail stands next to the cleared milestone.
   Adding one uploads it to the wall (same shrinking as the wall); "Pick from your wall" links one already there. */
const MSP = { busy: '' };
const msKey = (sid, cid) => ckey(sid, cid);
const msPic = key => wallItems().find(x => x.m === key) || null;

/* the card's section (card.js calls SC.msCard for milestone camps) */
function msCard(sid, cp) {
  const key = msKey(sid, cp.id),
    pic = msPic(key),
    here = vSkill() && vSkill().id === sid;
  if (!here)
    return `<p class="ck msnote">${pic ? 'This milestone has a picture.' : 'Milestone picture: add it on its own mountain.'} <button class="link" data-msgo="${esc(sid)}" data-c="${esc(cp.id)}">Open the ${esc(sk(sid).name)} mountain</button></p>`;
  if (pic)
    return `<div class="msp-card"><button class="msp-big" data-msview="${esc(pic.id)}" aria-label="Open the picture on the wall"><img src="${esc(wallSrc(pic.id))}" alt="${esc(pic.t || cp.n)}">${pic.up ? '<span class="wspin"></span>' : ''}</button><p class="links"><button class="link" data-msadd="${esc(key)}">Change picture</button><button class="link" data-msunlink="${esc(key)}">Unlink</button></p></div>`;
  const free = wallItems()
    .filter(x => !x.up && !x.m && x.s === sid && !isVid(x.id))
    .slice(0, 8);
  return `<div class="msp-card"><p class="ck" style="margin:10px 0 6px">Milestone picture</p><div class="row"><button class="ghost" data-msadd="${esc(key)}" ${MSP.busy === key ? 'disabled' : ''}>${MSP.busy === key ? 'Uploading…' : 'Add a picture'}</button></div>${
    free.length
      ? `<p class="ck" style="margin:10px 0 6px">Or pick one from your wall</p><div class="msp-pick">${free.map(x => `<button data-mspick="${esc(x.id)}" data-key="${esc(key)}" aria-label="Use ${esc(x.t || 'this picture')}"><img src="${esc(wallSrc(x.id))}" alt="" loading="lazy"></button>`).join('')}</div>`
      : ''
  }</div>`;
}

/* link one wall picture to the milestone (a milestone has one picture at most) */
function msLink(key, id) {
  if (!canWrite()) return;
  wallPut(wallDoc().items.map(x => (x.id === id ? Object.assign({}, x, { m: key }) : x.m === key ? Object.assign({}, x, { m: undefined }) : x)));
  renderAll();
}
function msUnlink(key) {
  if (!canWrite()) return;
  wallPut(wallDoc().items.map(x => (x.m === key ? Object.assign({}, x, { m: undefined }) : x)));
  renderAll();
}
async function msUpload(file, key) {
  if (!SHOWX.ns || !canWrite() || !file) return;
  if (!WALL_TYPES.includes(file.type)) return toast('Use PNG, JPEG, WebP or GIF pictures.');
  const sid = key.slice(0, key.indexOf('~')),
    cid = key.slice(key.indexOf('~') + 1),
    c = (sk(sid) || { camps: [] }).camps.find(x => x.id === cid);
  MSP.busy = key;
  renderAll();
  try {
    const r = await SHOWX.ns.upload(await wallShrink(file));
    if (!r || !r.id) throw { code: 'upstream_error' };
    const id = String(r.id);
    WALL.local[id] = URL.createObjectURL(file);
    const items = wallDoc().items.map(x => (x.m === key ? Object.assign({}, x, { m: undefined }) : x));
    wallPut([{ id, s: sid, t: (c ? c.n : '').slice(0, 80), at: Date.now(), m: key }].concat(items));
    toast('Picture added to this milestone and to your wall.');
  } catch (e) {
    toast((e && SHOW_ERR[e.code]) || 'The picture did not upload. Try again in a moment.');
  }
  MSP.busy = '';
  renderAll();
}

/* zoomed in on a skill's own mountain: a small picture next to each cleared milestone that has one */
function msMarks(C, g, ms, off) {
  const one = vSkill();
  if (!one || SC.lite || VIEWX.on || FR.visit || frFar()) return '';
  const p = P(),
    pos = vDonePos(p, one);
  let o = '';
  one.camps.forEach((c, i) => {
    if (!c.ms || pos[c.id] == null) return;
    const pic = msPic(msKey(one.id, c.id));
    if (!pic) return;
    const [x, y] = C(g.pt(pos[c.id]));
    if (off(x, y)) return;
    const w = 46,
      L = x + 12,
      T = y - w - 10,
      id = 'mspc' + i;
    o += `<g class="msp" data-k="camp:${esc(one.id)}:${esc(c.id)}" tabindex="0" role="button" aria-label="${esc(c.n)}, milestone picture"><clipPath id="${id}"><rect x="${L.toFixed(1)}" y="${T.toFixed(1)}" width="${w}" height="${w}" rx="10"/></clipPath><line x1="${x.toFixed(1)}" y1="${(y - 6).toFixed(1)}" x2="${(L + 8).toFixed(1)}" y2="${(T + w - 4).toFixed(1)}" stroke="${esc(one.col)}" stroke-width="1.5"/><image href="${esc(wallSrc(pic.id))}" x="${L.toFixed(1)}" y="${T.toFixed(1)}" width="${w}" height="${w}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/><rect x="${L.toFixed(1)}" y="${T.toFixed(1)}" width="${w}" height="${w}" rx="10" fill="none" stroke="${esc(one.col)}" stroke-width="2"/></g>`;
  });
  return o;
}

{
  const f = document.createElement('input');
  f.type = 'file';
  f.id = 'msfile';
  f.accept = WALL_TYPES.join(',');
  f.hidden = true;
  document.body.appendChild(f);
  f.addEventListener('change', () => {
    const key = f.dataset.key;
    if (f.files && f.files[0] && key) msUpload(f.files[0], key);
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-msadd],[data-mspick],[data-msunlink],[data-msview]');
    if (!b || !b.closest('#card')) return;
    const d = b.dataset;
    if (d.msadd) {
      f.value = '';
      f.dataset.key = d.msadd;
      f.click();
    } else if (d.mspick) msLink(d.key, d.mspick);
    else if (d.msunlink) msUnlink(d.msunlink);
    else if (d.msview) {
      WALL.f = '';
      wallOpen();
      WALL.view = wallShown().findIndex(x => x.id === d.msview);
      wallRender();
    }
  });
}
/* the wall's big view: which cleared milestone of the picture's skill it belongs to */
function msWallPick(x) {
  const s = sk(x.s);
  if (!s || x.up || isVid(x.id)) return '';
  const p = P(),
    ms = s.camps.filter(c => c.ms && (isDone(s.id, c.id, p) || x.m === msKey(s.id, c.id)));
  if (!ms.length) return `<p class="ck wms-none">Clear a ${esc(s.name)} milestone to link this picture to it.</p>`;
  return `<label class="wms"><span>Milestone</span><select data-wms="${esc(x.id)}"><option value="">Not linked</option>${ms
    .map(c => `<option value="${esc(msKey(s.id, c.id))}"${x.m === msKey(s.id, c.id) ? ' selected' : ''}>${esc(c.n)}</option>`)
    .join('')}</select></label>`;
}
document.addEventListener('change', e => {
  const w = e.target.closest('[data-wms]');
  if (!w) return;
  if (w.value) msLink(w.value, w.dataset.wms);
  else {
    const it = wallItems().find(x => x.id === w.dataset.wms);
    if (it && it.m) msUnlink(it.m);
  }
  if (WALL.open) wallRender();
});
/* "Open the <skill> mountain" on another mountain's card: go there, with the same milestone's card open */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-msgo]');
  if (!b) return;
  selectSkill(b.dataset.msgo);
  UI.focus = { t: 'camp', s: b.dataset.msgo, c: b.dataset.c };
  renderAll();
});
SC.msCard = msCard;
