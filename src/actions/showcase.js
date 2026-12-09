/* Add and remove showcase pieces. An upload goes to the artifact's assets and its id into the "showcase" document;
   a removed upload is deleted for good once its Undo has run out (and only if nothing points at it any more). */
const SHOW_TYPES = 'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm';
const SHOW_ERR = {
  too_large: 'That file is over 32 MB. Export a smaller version and try again.',
  unsupported_type: 'That format cannot be stored. Use PNG, JPEG, WebP or GIF for pictures, MP4 or WebM for videos.',
  quota_or_state: 'The showcase storage is full. Remove an old piece and try again.',
  rate_limited: 'Too many uploads at once. Wait a moment and try again.',
  upstream_auth: 'Your sign-in has expired. Reload the page and try again.',
};
const rerenderShow = () => {
  renderCard();
  if (MODAL.kind === 'wall') renderModal();
};
function initShowcase() {
  try {
    if (!(window.claude && typeof claude.use === 'function')) {
      SHOWX.ns = null;
      return;
    }
    claude.use('assets').then(
      a => {
        SHOWX.ns = a || null;
        rerenderShow();
      },
      () => {
        SHOWX.ns = null;
        rerenderShow();
      }
    );
  } catch (e) {
    SHOWX.ns = null;
  }
}
function pickUpload(sid, cid) {
  if (!SHOWX.ns || !canWrite()) return;
  if (showOf(sid, cid).length >= SHOW_MAX) {
    toast(`A milestone holds up to ${SHOW_MAX} pieces. Remove one first.`);
    return;
  }
  SHOWX.pick = { sid, cid };
  const f = $('shfile');
  f.value = '';
  f.click();
}
async function uploadShow(file) {
  const t = SHOWX.pick;
  SHOWX.pick = null;
  if (!t || !file || !SHOWX.ns) return;
  const k = /^video\//.test(file.type) ? 'video' : /^image\//.test(file.type) ? 'img' : '';
  if (!k || !SHOW_TYPES.split(',').includes(file.type)) {
    toast(SHOW_ERR.unsupported_type);
    return;
  }
  if (file.size > 32 * 1024 * 1024) {
    toast(SHOW_ERR.too_large);
    return;
  }
  SHOWX.busy = ckey(t.sid, t.cid);
  rerenderShow();
  try {
    let r;
    try {
      r = await SHOWX.ns.upload(file);
    } catch (e) {
      if (!e || e.code !== 'store_unavailable') throw e;
      await new Promise(ok => setTimeout(ok, 1500));
      r = await SHOWX.ns.upload(file);
    }
    if (!r || !r.id) throw { code: 'upstream_error' };
    const id = String(r.id);
    if (r.url) SHOWX.urls[id] = String(r.url);
    const arr = showOf(t.sid, t.cid).slice();
    arr.push({ k, id, t: cleanTitle(String(file.name || '').replace(/\.[^.]+$/, '')) || 'Untitled', at: Date.now() });
    putShow(t.sid, t.cid, arr);
    toast(`Added to the ${campName(t.sid, t.cid)} showcase.`, { label: 'Open the wall', fn: () => openWall() });
  } catch (e) {
    const code = e && e.code;
    if (code === 'capability_disabled' || code === 'not_granted' || code === 'capability_removed') {
      SHOWX.ns = null;
      toast('Uploads are not available here. You can still add links.');
    } else toast(SHOW_ERR[code] || 'The upload did not go through. Try again in a moment.');
  } finally {
    SHOWX.busy = null;
    rerenderShow();
  }
}
function addShowLink(sid, cid, url, title) {
  if (!canWrite()) return;
  const u = safeUrl(url);
  if (!u || u.length > 600) {
    toast('Paste a full link that starts with https://');
    return;
  }
  const arr = showOf(sid, cid).slice();
  if (arr.length >= SHOW_MAX) {
    toast(`A milestone holds up to ${SHOW_MAX} pieces. Remove one first.`);
    return;
  }
  arr.push({ k: 'link', u, t: cleanTitle(title) || linkLabel(u), at: Date.now() });
  putShow(sid, cid, arr);
  SHOWX.link = null;
  rerenderShow();
  toast('Link added to the showcase.');
}
function delShow(sid, cid, i) {
  if (!canWrite()) return;
  const prev = showOf(sid, cid),
    x = prev[i];
  if (!x) return;
  const arr = prev.slice();
  arr.splice(i, 1);
  putShow(sid, cid, arr);
  SHOWX.view = null;
  rerenderShow();
  let undone = false;
  const tm = x.id ? setTimeout(() => !undone && dropAsset(x.id), 8000) : 0;
  toast('Removed from the showcase.', {
    label: 'Undo',
    fn: () => {
      undone = true;
      clearTimeout(tm);
      const now = showOf(sid, cid).slice();
      now.splice(Math.min(i, now.length), 0, x);
      putShow(sid, cid, now);
      rerenderShow();
    },
  });
}
/* delete an upload for good, unless a piece still points at it (put back by Undo, a backup or another device) */
function dropAsset(id) {
  const d = Store.get('showcase'),
    used = d && d.by && Object.values(d.by).some(a => Array.isArray(a) && a.some(x => x && x.id === id));
  if (used || !SHOWX.ns || typeof SHOWX.ns.delete !== 'function') return;
  SHOWX.ns.delete(id).catch(() => {});
}
function openWall(view) {
  SHOWX.view = view == null ? null : view;
  SHOWX.wf = '';
  openModal('wall');
}
/* the wall's lightbox: index of a piece of a camp, in the wall's media order */
function wallIndexOf(sid, cid, i) {
  const x = showOf(sid, cid)[i];
  return wallList().findIndex(m => m.s.id === sid && m.c.id === cid && m.x.id === x.id && m.x.at === x.at);
}
function openCampFromWall(sid, cid) {
  closeModal();
  if (!sk(sid)) return;
  if (UI.sel !== sid) selectSkill(sid);
  UI.focus = { t: 'camp', s: sid, c: cid };
  UI.cardMin = false;
  renderAll();
  revealCard();
}
