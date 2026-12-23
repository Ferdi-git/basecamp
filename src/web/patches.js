/* ---------- Patches (web app) ----------
   Sewn patches for real moments, worked out from what is already saved (progress, wall, friends), so nothing can be
   farmed or lost. The setting pt = { id: day it was won } remembers the date and what was already shown. A new patch
   spins in like a coin, once. The board is in "Your climb" (web/you.js). */
const PT_DEFS = [
  ['first', 'First flag', 'Clear your first camp', 'flag', '#e0484d'],
  ['ten', 'Ten camps', 'Clear 10 camps', 'peak', '#3fa7ff'],
  ['fifty', 'Fifty camps', 'Clear 50 camps', 'peak', '#7d86ff'],
  ['hundred', 'Hundred camps', 'Clear 100 camps', 'trophy', '#f5a524'],
  ['ms', 'Milestone', 'Clear a milestone', 'star', '#f5a524'],
  ['z1', 'Cliffs', 'Reach the cliffs of a mountain', 'peak', '#b98a5a'],
  ['z2', 'Glacier', 'Reach the glacier of a mountain', 'peak', '#5ec5e8'],
  ['z3', 'Storm', 'Reach the storm of a mountain', 'peak', '#5b6b9a'],
  ['z4', 'Summit ridge', 'Reach the last zone of a mountain', 'peak', '#e8e2f2'],
  ['top', 'On the summit', 'Finish a whole route', 'trophy', '#4fc96b'],
  ['week', 'Seven days', 'Climb 7 days in a row', 'flame', '#ff7a45'],
  ['back', 'Welcome back', 'Climb again after two weeks away', 'heart', '#ff6fae'],
  ['night', 'Night climber', 'Clear a camp between 22:00 and 5:00', 'moon', '#4b4f8f'],
  ['dawn', 'Early start', 'Clear a camp between 5:00 and 8:00', 'sun', '#ffb84d'],
  ['trio', 'Three mountains', 'Climb 3 skills in the same week', 'globe', '#13b8b8'],
  ['wall', 'Show and tell', 'Put a picture on your wall', 'camera', '#a78bfa'],
  ['rope', 'Rope team', 'Add a friend', 'heart', '#5ee0a0'],
];
const PT = { q: [], busy: false };
const PT_ART = {
  moon: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M13.6 14.9A7 7 0 0 1 9 3a7.2 7.2 0 1 0 8.3 9.6 7 7 0 0 1-3.7 2.3Z"/></svg>',
  sun: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10" cy="10" r="3.6" fill="currentColor"/><path d="M10 2.2v2M10 15.8v2M2.2 10h2M15.8 10h2M4.5 4.5l1.4 1.4M14.1 14.1l1.4 1.4M4.5 15.5l1.4-1.4M14.1 5.9l1.4-1.4"/></svg>',
};
/* what you have, from a progress document */
function ptHave(p) {
  const h = new Set(),
    done = Object.keys(p.done || {}),
    log = (p.log || []).filter(e => e.k === 'c'),
    n = done.length;
  if (log.length) h.add('first');
  if (n >= 10) h.add('ten');
  if (n >= 50) h.add('fifty');
  if (n >= 100) h.add('hundred');
  for (const s of SK) {
    const a = skillAlt(p, s) / skillSum(s);
    for (let z = 1; z < 5; z++) if (a >= z / 5) h.add('z' + z);
    if (a >= 1) h.add('top');
    if (s.camps.some(c => c.ms && p.done[ckey(s.id, c.id)])) h.add('ms');
  }
  const days = [...new Set(log.map(e => dayStart(e.t)))].sort((a, b) => a - b);
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    const g = daysBetween(days[i - 1], days[i]);
    run = g === 1 ? run + 1 : 1;
    if (run >= 7) h.add('week');
    if (g >= 14) h.add('back');
  }
  for (const e of log) {
    const hr = new Date(e.t).getHours();
    if (hr >= 22 || hr < 5) h.add('night');
    else if (hr < 8) h.add('dawn');
    if (!h.has('trio') && new Set(log.filter(x => x.t <= e.t && e.t - x.t < 7 * DAY).map(x => x.s)).size >= 3) h.add('trio');
  }
  if (wallDoc().items.length) h.add('wall');
  if (FR.list.some(f => f.status === 'accepted')) h.add('rope');
  return h;
}
const ptGot = () => (Store.get('settings') || {}).pt || null;
/* compare with what was already given; the very first time, everything earned so far is given quietly */
function ptCheck() {
  if (!Store.ready || Store.mode === 'lost' || VIEWX.on) return;
  const got = ptGot(),
    have = ptHave(P()),
    now = Date.now(),
    fresh = [...have].filter(id => !got || !got[id]);
  if (got && !fresh.length) return;
  putSettings({ pt: Object.assign({}, got, Object.fromEntries(fresh.map(id => [id, got ? now : 1]))) });
  if (!got) return;
  PT.q.push(...fresh);
  setTimeout(ptShow, 500);
}
const ptDef = id => PT_DEFS.find(x => x[0] === id);
/* one patch: felt disc, stitched edge, sewn icon */
function ptSvg(id, off) {
  const [, name, , ic, col] = ptDef(id),
    art = PT_ART[ic] || (ic === 'flag' ? '<svg viewBox="0 0 24 24"><path d="M6 21V4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M7 4h11l-2.5 4L18 12H7z" fill="currentColor"/></svg>' : ICONS[ic]);
  return `<span class="ptc${off ? ' off' : ''}" style="--c:${col}" role="img" aria-label="${esc(name)}">${art}</span>`;
}
/* the coin: spins in, stays until tapped or 5 seconds */
function ptShow() {
  if (PT.busy || !PT.q.length) return;
  if ($('arrive') || !$('moment').hidden || !$('modal').hidden || $('onb') || $('ownp') || $('replay') || $('tour')) return void setTimeout(ptShow, 900);
  PT.busy = true;
  const id = PT.q.shift(),
    [, name, how] = ptDef(id),
    o = document.createElement('div');
  o.id = 'ptcoin';
  o.setAttribute('role', 'status');
  o.innerHTML = `<div class="ptspin">${ptSvg(id)}</div><p>New patch</p><h3>${esc(name)}</h3><small>${esc(how)}</small>`;
  document.body.appendChild(o);
  sound('bell');
  buzz([20, 60, 20]);
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    o.classList.add('out');
    setTimeout(() => {
      o.remove();
      PT.busy = false;
      ptShow();
    }, 300);
  };
  o.addEventListener('click', end);
  setTimeout(end, 5000);
}
const ptBoard = () => {
  const got = ptGot() || {},
    n = PT_DEFS.filter(d => got[d[0]]).length;
  return `<p class="ck">${n} of ${PT_DEFS.length} patches</p><div class="ptboard">${PT_DEFS.map(
    ([id, name, how]) => `<figure>${ptSvg(id, !got[id])}<figcaption><b>${esc(name)}</b><small>${got[id] ? (got[id] > 1 ? fmtDate(got[id]) : 'Sewn on') : esc(how)}</small></figcaption></figure>`
  ).join('')}</div>`;
};
/* the first look, once the data is there; later after each change of the wall or friends */
setInterval(() => document.hidden || ptCheck(), 5000);
