/* ---------- The wall (web app) ----------
   A wall of pictures, each linked to a skill. Add pictures from the wall itself (not from milestones), tap one to
   see it large, give it a caption, change its skill or remove it. Filter by skill with the chips at the top.
   Stored in the "wall" document: { v: 1, items: [{ id, s, t, at }] }; the files go to Supabase storage like the old
   showcase uploads (SHOWX.ns). Pictures already attached to milestones before the wall existed come in on their
   own the first time (from the "showcase" document) and stay where they are in storage. Glass panels, like the
   full screen layout. */
const WALL = { open: false, f: '', view: null, armed: '', pend: [], local: {}, cur: '' };
const WALL_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
/* short clips too: they play by themselves, muted, while they are on screen */
const WALL_VID = ['video/mp4', 'video/webm'];
const WALL_VMAX = 20;
const isVid = id => /\.(mp4|webm)$/i.test(id) || WALL.pend.some(x => x.id === id && x.vid);
const wallShow = (x, alt, big) =>
  isVid(x.id)
    ? `<video src="${esc(wallSrc(x.id))}" muted loop playsinline preload="metadata" ${big ? 'controls autoplay' : 'data-wauto'} aria-label="${esc(alt)}"></video>`
    : `<img src="${esc(wallSrc(x.id))}" alt="${esc(alt)}"${big ? '' : ' loading="lazy"'}>`;

function wallDoc() {
  const d = Store.get('wall');
  if (d && Array.isArray(d.items)) return d;
  /* first time: bring the pictures that were attached to milestones */
  const items = [],
    old = Store.get('showcase'),
    by = (old && old.by) || {};
  for (const k of Object.keys(by)) {
    const s = k.slice(0, k.indexOf('~'));
    for (const x of Array.isArray(by[k]) ? by[k] : [])
      if (x && x.k === 'img' && x.id) items.push({ id: String(x.id), s, t: String(x.t || '').slice(0, 80), at: +x.at || Date.now() });
  }
  return { v: 1, items };
}
function wallPut(items) {
  Store.put('wall', { v: 1, items });
}
/* newest first; a picture whose skill was deleted shows under "Other" */
function wallItems() {
  return wallDoc()
    .items.concat(WALL.pend)
    .sort((a, b) => (+b.at || 0) - (+a.at || 0));
}
const wallShown = () => wallItems().filter(x => !WALL.f || x.s === WALL.f);
const wallSkill = id => sk(id) || { id: '', name: 'Other', col: '#8a809b' };
/* a picture added on this device shows from the device itself: no wait, no download */
const wallSrc = id => WALL.local[id] || (SHOWX.srcOf ? SHOWX.srcOf(id) : '');
function wallDefaultSkill() {
  return (WALL.f && sk(WALL.f) && WALL.f) || (sk(UI.sel) && UI.sel) || (SK[0] && SK[0].id) || '';
}

{
  const v = document.createElement('div');
  v.id = 'wv';
  v.className = 'wv';
  v.hidden = true;
  v.setAttribute('role', 'dialog');
  v.setAttribute('aria-modal', 'true');
  v.setAttribute('aria-label', 'Wall');
  document.body.appendChild(v);
  const f = document.createElement('input');
  f.type = 'file';
  f.id = 'wfile';
  f.accept = WALL_TYPES.concat(WALL_VID).join(',');
  f.multiple = true;
  f.hidden = true;
  document.body.appendChild(f);
}

function wallOpen() {
  WALL.open = true;
  WALL.view = null;
  WALL.armed = '';
  $('wv').hidden = false;
  document.body.classList.add('walling');
  wallRender();
}
function wallClose() {
  WALL.open = false;
  WALL.view = null;
  $('wv').hidden = true;
  document.body.classList.remove('walling');
}

function wallRender() {
  if (!WALL.open) return;
  const all = wallItems(),
    shown = wallShown(),
    used = SK.filter(s => all.some(x => x.s === s.id));
  if (WALL.view != null) return wallRenderView(shown);
  const chips =
    all.length && (used.length > 1 || WALL.f)
      ? `<div class="wchips" role="group" aria-label="Show a skill">${[{ id: '', name: 'All', col: '' }]
          .concat(used)
          .map(
            s =>
              `<button class="wchip2" data-wf="${esc(s.id)}" aria-pressed="${WALL.f === s.id}">${s.col ? `<i style="background:${esc(s.col)}"></i>` : ''}${esc(s.name)}<small>${s.id ? all.filter(x => x.s === s.id).length : all.length}</small></button>`
          )
          .join('')}</div>`
      : '';
  const grid = shown.length
    ? `<div class="wgrid">${shown
        .map((x, i) => {
          const s = wallSkill(x.s);
          return `<figure class="wit${x.up ? ' up' : ''}"><button data-wi="${i}" aria-label="Open ${esc(x.t || 'picture')}">${wallShow(x, x.t || s.name)}</button><figcaption><span class="wdot" style="background:${esc(s.col)}"></span>${esc(s.name)}${x.t ? ` · <b>${esc(x.t)}</b>` : ''}</figcaption></figure>`;
        })
        .join('')}</div>`
    : `<div class="wempty"><div class="wempty-ic">${SHI.pic}</div><h3>${all.length ? 'Nothing for this skill yet' : 'Your wall is empty'}</h3><p>Add pictures or short clips of what you made and link each one to a skill.</p></div>`;
  $('wv').innerHTML =
    `<div class="wvhead"><h2>Wall</h2><span class="wcount">${all.length ? plural(all.length, 'picture') : ''}</span>` +
    `<button class="wvadd" data-wadd ${!SHOWX.ns || !canWrite() ? 'disabled' : ''}>+ Add pictures</button>` +
    `<button class="ffx" data-wclose aria-label="Close the wall">&times;</button></div>` +
    chips +
    `<div class="wvbody">${grid}</div>`;
  wallPlay();
}
function wallRenderView(shown) {
  const n = shown.length;
  if (!n) {
    WALL.view = null;
    return wallRender();
  }
  const i = clamp(WALL.view, 0, n - 1),
    x = shown[i],
    s = wallSkill(x.s);
  WALL.view = i;
  WALL.cur = x.id;
  $('wv').innerHTML =
    `<div class="wvhead"><button class="ffx" data-wback aria-label="Back to the wall">&lsaquo;</button><h2>${esc(x.t || s.name)}</h2><span class="wcount">${i + 1} of ${n}</span><button class="ffx" data-wclose aria-label="Close the wall">&times;</button></div>` +
    `<div class="wvbig">${n > 1 ? `<button class="wnav" data-wstep="-1" aria-label="Previous">&lsaquo;</button>` : ''}${wallShow(x, x.t || s.name, true)}${n > 1 ? `<button class="wnav r" data-wstep="1" aria-label="Next">&rsaquo;</button>` : ''}</div>` +
    `<div class="wvedit"><input class="wcap" data-wcap="${esc(x.id)}" maxlength="80" placeholder="Add a caption" value="${esc(x.t || '')}" aria-label="Caption">` +
    `<div class="wchips" role="group" aria-label="Skill of this picture">${SK.map(k => `<button class="wchip2" data-wset="${esc(k.id)}" data-id="${esc(x.id)}" aria-pressed="${x.s === k.id}"><i style="background:${esc(k.col)}"></i>${esc(k.name)}</button>`).join('')}</div>` +
    `${socOn(x.id)}${msWallPick(x)}<div class="wvfoot"><span class="ck">${x.up ? '<span class="wspin"></span>Uploading…' : x.at ? 'Added ' + esc(fmtDate(x.at)) : ''}</span>${x.up ? '' : `<button class="link wdel" data-wdel="${esc(x.id)}">${WALL.armed === x.id ? 'Click again to remove' : 'Remove from the wall'}</button>`}</div></div>`;
}

/* clips play only while they are visible (and never with reduced motion) */
function wallPlay() {
  if (WALL.io) WALL.io.disconnect();
  const vs = $('wv').querySelectorAll('[data-wauto]');
  if (!vs.length || reduced()) return;
  WALL.io = new IntersectionObserver(
    l => {
      for (const e of l) {
        if (e.isIntersecting) e.target.play().catch(() => {});
        else e.target.pause();
      }
    },
    { root: $('wv').querySelector('.wvbody'), threshold: 0.4 }
  );
  for (const v of vs) WALL.io.observe(v);
}

function wallSet(id, fn) {
  const p = WALL.pend.find(x => x.id === id);
  if (p) return fn(p);
  wallPut(wallDoc().items.map(x => (x.id === id ? fn(Object.assign({}, x)) : x)));
}
/* phone photos are several MB: send a 2048 px WebP (JPEG where WebP can't be made) instead, usually 10 to 30 times
   smaller. GIFs (maybe animated) and pictures already small go as they are. */
async function wallShrink(file) {
  if (file.type === 'image/gif' || WALL_VID.includes(file.type) || file.size < 400 * 1024 || typeof createImageBitmap !== 'function') return file;
  try {
    const bm = await createImageBitmap(file, { imageOrientation: 'from-image' }),
      k = Math.min(1, 2048 / Math.max(bm.width, bm.height)),
      c = document.createElement('canvas');
    c.width = Math.round(bm.width * k);
    c.height = Math.round(bm.height * k);
    c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
    if (bm.close) bm.close();
    const as = t => new Promise(ok => c.toBlob(b => ok(b && b.type === t ? b : null), t, 0.84));
    const b = (await as('image/webp')) || (await as('image/jpeg'));
    return b && b.size < file.size ? b : file;
  } catch (e) {
    return file;
  }
}
async function wallAdd(files) {
  if (!SHOWX.ns || !canWrite()) return;
  const list = [...files].filter(f => {
    if (WALL_VID.includes(f.type)) {
      if (f.size <= WALL_VMAX * 1024 * 1024) return true;
      toast(`That clip is over ${WALL_VMAX} MB. Trim it to a few seconds and try again.`);
    } else if (!WALL_TYPES.includes(f.type)) toast('Use PNG, JPEG, WebP or GIF pictures, or MP4 or WebM clips.');
    else if (f.size > 40 * 1024 * 1024) toast('That picture is over 40 MB. Export a smaller version and try again.');
    else return true;
    return false;
  });
  if (!list.length) return;
  /* every picture shows at once, from the device; it uploads behind and only then goes in the wall document */
  const now = Date.now(),
    pend = list.slice(0, 12).map((file, i) => {
      const id = 'up:' + now + ':' + i;
      WALL.local[id] = URL.createObjectURL(file);
      return { id, s: wallDefaultSkill(), t: cleanTitle(String(file.name || '').replace(/\.[^.]+$/, '')).slice(0, 80), at: now + i, up: true, vid: WALL_VID.includes(file.type), file };
    });
  WALL.pend = WALL.pend.concat(pend);
  WALL.f = '';
  WALL.view = wallShown().findIndex(x => x.id === pend[pend.length - 1].id);
  wallRender();
  toast(pend.length > 1 ? 'Pick the skill of each picture while they upload.' : 'Pick its skill while it uploads.');
  /* two at a time */
  const one = async p => {
    try {
      const small = await wallShrink(p.file);
      let r;
      try {
        r = await SHOWX.ns.upload(small);
      } catch (e) {
        if (!e || e.code !== 'upstream_error') throw e;
        r = await SHOWX.ns.upload(small);
      }
      if (!r || !r.id) throw { code: 'upstream_error' };
      const id = String(r.id);
      WALL.local[id] = WALL.local[p.id];
      wallPut([{ id, s: p.s, t: p.t, at: p.at }].concat(wallDoc().items));
      WALL.pend = WALL.pend.filter(x => x !== p);
      /* a caption being typed is not redrawn: its fields just take the stored id */
      const ae = document.activeElement;
      if (ae && ae.closest && ae.closest('#wv .wcap')) {
        for (const el of $('wv').querySelectorAll(`[data-wcap="${p.id}"]`)) el.dataset.wcap = id;
        for (const el of $('wv').querySelectorAll(`[data-id="${p.id}"]`)) el.dataset.id = id;
        if (WALL.cur === p.id) WALL.cur = id;
        const ck = $('wv').querySelector('.wvfoot .ck');
        if (ck) ck.textContent = 'Uploaded';
        return;
      }
      /* the open picture keeps its place */
      if (WALL.view != null) {
        const v = wallShown().findIndex(x => x.id === id);
        if (v >= 0 && WALL.cur === p.id) WALL.view = v;
      }
    } catch (e) {
      WALL.pend = WALL.pend.filter(x => x !== p);
      toast((e && SHOW_ERR[e.code]) || 'A picture did not upload. Try again in a moment.');
    }
    wallRender();
  };
  const queue = pend.slice();
  await Promise.all([0, 1].map(async () => {
    while (queue.length) await one(queue.shift());
  }));
}
function wallRemove(id) {
  if (!canWrite()) return;
  wallPut(wallDoc().items.filter(x => x.id !== id));
  WALL.armed = '';
  /* the file goes too, unless a milestone of the old showcase still points at it */
  const old = JSON.stringify(Store.get('showcase') || {});
  if (!old.includes(id) && SHOWX.ns && typeof SHOWX.ns.delete === 'function') SHOWX.ns.delete(id).catch(() => {});
  toast('Removed from the wall.');
  wallRender();
}

$('wv').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if ('wclose' in d) return wallClose();
  if ('wback' in d) {
    WALL.view = null;
    WALL.armed = '';
    return wallRender();
  }
  if ('wadd' in d) {
    const f = $('wfile');
    f.value = '';
    return f.click();
  }
  if ('wf' in d) {
    WALL.f = d.wf;
    return wallRender();
  }
  if ('wi' in d) {
    WALL.view = +d.wi;
    WALL.armed = '';
    return wallRender();
  }
  if ('wstep' in d) {
    const n = wallShown().length;
    WALL.view = (WALL.view + +d.wstep + n) % n;
    WALL.armed = '';
    return wallRender();
  }
  if ('wset' in d) {
    if (!canWrite()) return;
    wallSet(d.id, x => Object.assign(x, { s: d.wset }));
    /* the picture may leave the filtered list: follow it */
    if (WALL.f && WALL.f !== d.wset) WALL.f = '';
    WALL.view = Math.max(0, wallShown().findIndex(x => x.id === d.id));
    return wallRender();
  }
  if ('wdel' in d) {
    if (WALL.armed === d.wdel) return wallRemove(d.wdel);
    WALL.armed = d.wdel;
    return wallRender();
  }
});
$('wv').addEventListener('change', e => {
  const c = e.target.closest('[data-wcap]');
  if (c && canWrite()) wallSet(c.dataset.wcap, x => Object.assign(x, { t: cleanTitle(c.value).slice(0, 80) }));
});
$('wv').addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.closest('[data-wcap]')) e.target.blur();
});
$('wfile').addEventListener('change', e => {
  if (e.target.files && e.target.files.length) wallAdd(e.target.files);
});
document.addEventListener(
  'keydown',
  e => {
    if (!WALL.open || !$('modal').hidden) return;
    if (e.key === 'Escape') {
      e.stopImmediatePropagation();
      if (WALL.view != null) {
        WALL.view = null;
        wallRender();
      } else wallClose();
    } else if (WALL.view != null && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.target.closest('input')) {
      const n = wallShown().length;
      WALL.view = (WALL.view + (e.key === 'ArrowLeft' ? -1 : 1) + n) % n;
      wallRender();
    }
  },
  true
);
/* the header's picture button and the phone tab open this wall, not the old milestone showcase */
document.addEventListener(
  'click',
  e => {
    if (e.target.closest('#wall,.tabbar [data-tb=wall]')) {
      e.stopPropagation();
      wallOpen();
    }
  },
  true
);
/* changes from another device redraw the grid (not a picture being edited) */
new MutationObserver(() => WALL.open && WALL.view == null && wallRender()).observe($('stats'), { childList: true });
