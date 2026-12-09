/* The showcase: renders, videos and links attached to milestones, so finished milestones build a portfolio.
   Stored in the "showcase" document: {by: {"<skill>~<camp>": [{k: 'img'|'video'|'link', id?, u?, t, at}]}}.
   Uploads live in the artifact's assets and are kept by id (shown from "/_blob/" + id); links are https URLs in u. */
const SHOW_MAX = 12;
/* ns: the assets namespace (undefined while unknown, null when this view cannot upload); urls: display URLs from
   this session's uploads; busy: the camp key uploading; link: the camp key whose link form is open; view: the wall's
   lightbox index or null; pick: where the file being picked goes; srcOf: where uploads are served (web app) */
const SHOWX = { ns: undefined, urls: {}, busy: null, link: null, view: null, pick: null };
const okShow = x =>
  !!x &&
  (x.k === 'img' || x.k === 'video' ? typeof x.id === 'string' && !!x.id : x.k === 'link' && !!safeUrl(x.u));
function showOf(sid, cid) {
  const d = Store.get('showcase'),
    a = d && d.by && d.by[ckey(sid, cid)];
  return Array.isArray(a) ? a.filter(okShow) : [];
}
function putShow(sid, cid, arr) {
  const d = clone(Store.get('showcase') || { by: {} });
  if (!d.by || typeof d.by !== 'object') d.by = {};
  if (arr.length) d.by[ckey(sid, cid)] = arr;
  else delete d.by[ckey(sid, cid)];
  Store.put('showcase', d);
}
const assetSrc = id => SHOWX.urls[id] || (SHOWX.srcOf ? SHOWX.srcOf(id) : '/_blob/' + encodeURIComponent(id));
const cleanTitle = t =>
  String(t || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
function linkHost(u) {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch (e) {
    return '';
  }
}
function linkLabel(u) {
  try {
    const x = new URL(u);
    return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/$/, '')).slice(0, 80);
  } catch (e) {
    return String(u).slice(0, 80);
  }
}
/* every skill with its milestones in route order, each with its pieces */
const wallGroups = () =>
  SK.map(s => ({ s, ms: s.camps.filter(c => c.ms).map(c => ({ c, items: showOf(s.id, c.id) })) }));
/* the pictures and videos of the wall, in the order it shows them (the lightbox steps through these) */
const wallMedia = groups =>
  groups.flatMap(g =>
    g.ms.flatMap(m => m.items.filter(x => x.k !== 'link').map(x => ({ s: g.s, c: m.c, x })))
  );
/* the lightbox's list: the wall's own order, or the web app's (SHOWX.media, with SHOWX.wall drawing the wall) */
const wallList = () => (SHOWX.media ? SHOWX.media() : wallMedia(wallGroups()));
