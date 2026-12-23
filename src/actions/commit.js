/* How every change is saved: canWrite() guard, commit() with undo, and small helpers for camp actions. */
let lastUndo = null;
function canWrite() {
  if (Store.mode === 'lost') {
    toast('Saving stopped. Reload the page to reconnect.');
    return false;
  }
  if (!Store.ready) {
    toast('Loading your climb. One moment.');
    return false;
  }
  return true;
}
function commit(p, ev, msg, undoable) {
  const before = Store.get('progress');
  p.wid = uid();
  Store.put('progress', p);
  lastUndo = undoable ? { wid: p.wid, before: before ? clone(before) : null } : null;
  /* web app: SC.onCommit(before, after, events) may change the events (zones of a skill's own mountain, patches) */
  if (SC.onCommit) ev = SC.onCommit(before, p, ev || []);
  renderAll();
  if (cam.mode === 'near') goTo('near');
  const shownBig = showEvents(ev || []);
  if (msg) toast(msg, undoable ? { label: 'Undo', fn: () => undoLast(p.wid) } : null, shownBig ? 4000 : 6000);
}
function undoLast(wid) {
  if (!lastUndo || lastUndo.wid !== wid || P().wid !== wid) {
    toast('That can no longer be undone.');
    return;
  }
  const b = lastUndo.before;
  lastUndo = null;
  if (b) {
    b.wid = uid();
    Store.put('progress', b);
  } else {
    Store.put('progress', undefined);
    starter = null;
  }
  hideMoment();
  renderAll();
  toast('Undone.');
}
const andList = a => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a.join(''));
/* a gated milestone (42) can only be cleared once every camp of its stage is done */
function locked(sid, c) {
  const left = gateLeft(sid, sk(sid).camps.indexOf(c));
  if (!left.length) return false;
  toast(`${c.n} unlocks once ${andList(left.map(x => x.n))} ${left.length > 1 ? 'are' : 'is'} done.`);
  return true;
}
function campName(sid, cid) {
  const s = sk(sid),
    c = s && s.camps.find(c => c.id === cid);
  return c ? c.n : OLD_CAMPS[ckey(sid, cid)] || 'a camp';
}
