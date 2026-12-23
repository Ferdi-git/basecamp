/* ---------- 42 projects clear themselves (web app) ----------
   Settings > Account > 42: you sign in on 42's own page, and Basecamp then clears the camps of projects you validated.
   The server side is supabase/functions/intra (it holds the 42 application's secret); it answers {ready:false} until the
   secret is there, and nothing of this shows. A camp is matched by its name ("Exam Rank 02", "Python Modules 00 to 10"
   once every module is validated). Each camp is cleared once: undo it and it stays undone. Milestones stay yours to clear. */
const FT = { ready: false, login: null, at: 0, busy: false };
async function ftCall(what) {
  const r = await SB.api('/functions/v1/intra', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ do: what }) });
  if (!r.ok) throw { code: r.status };
  return r.json();
}
const ftNorm = t =>
  String(t || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
/* when this camp's project was validated, or 0 */
function ftDone(name, by) {
  const m = /^(.*?)s? (\d\d) to (\d\d)$/i.exec(name);
  if (!m) return by[ftNorm(name)] || 0;
  let last = 0;
  for (let i = +m[2]; i <= +m[3]; i++) {
    const t = by[ftNorm(m[1] + String(i).padStart(2, '0'))];
    if (!t) return 0;
    last = Math.max(last, t);
  }
  return last;
}
function ftClear(list) {
  if (!canWrite()) return;
  const by = {},
    had = new Set((Store.get('settings') || {}).ftc || []);
  for (const x of list) if (x && x.n) by[ftNorm(x.n)] = Math.max(+x.at || 1, by[ftNorm(x.n)] || 0);
  const todo = [];
  for (const s of SK.filter(k => k.icon === '42' || /\b42\b/.test(k.name)))
    for (const c of s.camps) {
      const k = s.id + '~' + c.id,
        at = c.gate || had.has(k) ? 0 : ftDone(c.n, by);
      if (at) {
        had.add(k);
        if (!isDone(s.id, c.id)) todo.push([s.id, c.id, at]);
      }
    }
  const l = [...had];
  if (l.length !== ((Store.get('settings') || {}).ftc || []).length) putSettings({ ftc: l });
  /* validated a while ago: it counts as done before, not as a climb of today */
  for (const [s, c, at] of todo) (Date.now() - at > 3 * DAY ? markBefore : clearCamp)(s, c);
}
async function ftSync(force) {
  if (!SB.sess || !Store.ready || !SK.length || FT.busy || document.hidden || (!force && Date.now() - FT.at < 3600e3)) return;
  FT.busy = true;
  FT.at = Date.now();
  try {
    const r = await ftCall('sync');
    FT.ready = !!r.ready;
    FT.login = r.login || null;
    if (Array.isArray(r.done)) ftClear(r.done);
  } catch (e) {
    if (force) toast('42 did not answer. Try again in a moment.');
  }
  FT.busy = false;
  if (MODAL.kind === 'settings' && !$('modal').hidden) renderModal();
}
const ftSettings = () =>
  !FT.ready
    ? ''
    : `<div class="field"><span>42 intra</span><div class="row">${
        FT.login
          ? `<span>Connected as ${esc(FT.login)}</span><button class="ghost" data-ft="sync" ${FT.busy ? 'disabled' : ''}>Check now</button><button class="link" data-ft="off">Disconnect</button>`
          : '<button class="go" data-ft="start">Connect 42</button>'
      }</div><small>Projects you validate clear their camp by themselves. Basecamp only reads which ones are validated.</small></div>`;
document.addEventListener('click', async e => {
  const b = e.target.closest('#modal [data-ft]');
  if (!b) return;
  const w = b.dataset.ft;
  if (w === 'sync') return ftSync(true);
  b.disabled = true;
  try {
    const r = await ftCall(w);
    if (w === 'start' && /^https:\/\/api\.intra\.42\.fr\//.test(r.url || '')) {
      FT.at = 0;
      return void (location.href = r.url);
    }
    if (w === 'off') FT.login = null;
  } catch (x) {
    toast('It did not go through. Try again in a moment.');
  }
  renderModal();
});
/* back from 42's page */
{
  const back = new URLSearchParams(location.search).get('intra');
  if (back) {
    history.replaceState(null, '', location.pathname);
    setTimeout(() => toast(back === 'ok' ? '42 is connected.' : '42 was not connected. Try again from Settings, Account.'), 1500);
  }
}
document.addEventListener('visibilitychange', () => ftSync());
setInterval(() => ftSync(), 5000);
