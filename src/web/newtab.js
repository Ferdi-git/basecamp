/* ---------- For the new tab extension (native/newtab/) ----------
   climbNow() is the climb in a few values, also used by the Android widgets (web/android.js). The page leaves it in
   localStorage, where the extension reads it. Signing out clears it. */
function climbNow() {
  const p = P(),
    a = shownOf(p),
    /* the next camp of the skill climbed last */
    cur = SK.filter(s => nextCamp(s.id)).sort((x, y) => (+p.last[y.id] || 0) - (+p.last[x.id] || 0))[0];
  return { alt: a, pct: Math.round((a / SUM) * 100), zone: zoneOf(a), zn: ZN[zoneOf(a)], camp: cur ? nextCamp(cur.id).n : '', skill: cur && SK.length > 1 ? cur.name : '' };
}
if (!NATIVE) {
  const put = () => {
    if (SB.sess && (!Store.ready || !SK.length)) return;
    try {
      const j = SB.sess ? JSON.stringify(climbNow()) : '';
      if (j === (localStorage.getItem('basecamp:tab') || '')) return;
      if (j) localStorage.setItem('basecamp:tab', j);
      else localStorage.removeItem('basecamp:tab');
    } catch (e) {}
  };
  setInterval(put, 2000);
  document.addEventListener('visibilitychange', put);
}
