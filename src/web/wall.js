/* ---------- The showcase wall (web app) ----------
   Only what you made: every piece attached to a milestone, newest first, in a gallery you can filter by skill.
   Cleared milestones with nothing attached yet are offered underneath; milestones still ahead are not shown.
   Hooks into ui/showcase.js: SHOWX.media is the lightbox's list (the wall's order, filter included), SHOWX.wall
   draws the wall, SHOWX.click handles the skill filter. */
function wallPieces() {
  const out = [];
  for (const s of SK)
    for (const c of s.camps) {
      if (!c.ms) continue;
      for (const x of showOf(s.id, c.id)) out.push({ s, c, x });
    }
  return out.sort((a, b) => (+b.x.at || 0) - (+a.x.at || 0));
}
const wallShown = () => wallPieces().filter(m => !SHOWX.wf || m.s.id === SHOWX.wf);
SHOWX.media = () => wallShown().filter(m => m.x.k !== 'link');
SHOWX.click = (b, d) => {
  if ('wf' in d) {
    SHOWX.wf = d.wf;
    renderModal();
  }
};
SHOWX.wall = (sh, media) => {
  const all = wallPieces(),
    shown = wallShown(),
    skills = SK.filter(s => all.some(m => m.s.id === s.id)),
    doneMs = SK.flatMap(s => s.camps.filter(c => c.ms && isDone(s.id, c.id)).map(c => ({ s, c }))),
    bare = doneMs.filter(m => !showOf(m.s.id, m.c.id).length && (!SHOWX.wf || m.s.id === SHOWX.wf)),
    first = all.length ? Math.min(...all.map(m => +m.x.at || Date.now())) : 0;
  const card = m => {
    const x = m.x,
      meta = `<span class="wsk" style="--sc:${esc(m.s.col)}"><i></i>${esc(m.s.name)}</span>${x.at ? `<span>${fmtDate(x.at)}</span>` : ''}`;
    if (x.k === 'link')
      return `<figure class="wc wcl" style="--sc:${esc(m.s.col)}"><a href="${esc(x.u)}" target="_blank" rel="noopener noreferrer"><span class="wli">${isRepo(x.u) ? SHI.code : SHI.link}</span><b>${esc(x.t)}</b><small>${esc(linkHost(x.u))}</small></a><figcaption><b>${esc(m.c.n)}</b><div class="wmeta">${meta}</div></figcaption></figure>`;
    const i = media.findIndex(q => q.x === x);
    return `<figure class="wc" style="--sc:${esc(m.s.col)}"><button class="wcm" data-wview="${i}" aria-label="Open ${esc(x.t)}">${mediaTag(x, 'shm')}${x.k === 'video' ? `<i class="shp">${SHI.play}</i>` : ''}</button><figcaption><b>${esc(m.c.n)}</b><div class="wmeta">${meta}</div></figcaption></figure>`;
  };
  let body = '';
  if (!all.length && !doneMs.length)
    body = `<div class="wnone"><div class="wnone-ic">${SHI.pic}</div><h3>Nothing here yet</h3><p>Clear a milestone, then attach a render, a video or a link to what you made: it shows up here, newest first.</p></div>`;
  else {
    if (skills.length > 1)
      body += `<div class="wfilt" role="group" aria-label="Show a skill">${[{ id: '', name: 'All', col: 'var(--acc)' }, ...skills].map(s => `<button class="wfb" data-wf="${esc(s.id)}" aria-pressed="${(SHOWX.wf || '') === s.id}" style="--sc:${esc(s.col)}">${s.id ? '<i></i>' : ''}${esc(s.name)}<small>${s.id ? all.filter(m => m.s.id === s.id).length : all.length}</small></button>`).join('')}</div>`;
    body += shown.length ? `<div class="wmas">${shown.map(card).join('')}</div>` : all.length ? `<p class="ck">Nothing for this skill yet.</p>` : '';
    if (bare.length)
      body += `<div class="wbare"><p class="ck">Cleared, nothing attached yet</p><div>${bare.map(m => `<button class="wchip d" data-wopen data-s="${esc(m.s.id)}" data-c="${esc(m.c.id)}" style="--sc:${esc(m.s.col)}" title="Add what you made">${esc(m.c.n)} <span aria-hidden="true">+</span></button>`).join('')}</div></div>`;
  }
  sh.innerHTML =
    `<div class="shead"><h2 id="mtitle">Showcase</h2><button class="mini2" data-x aria-label="Close">&times;</button></div>` +
    `<div class="sbody wall2"><div class="whero"><div><b>${all.length}</b><span>${all.length === 1 ? 'piece' : 'pieces'}</span></div><div><b>${doneMs.length}</b><span>milestones cleared</span></div><div><b>${skills.length}</b><span>${skills.length === 1 ? 'skill' : 'skills'} shown</span></div>${first ? `<p class="ck">Since ${fmtDate(first)}</p>` : ''}</div>${body}</div>`;
};
