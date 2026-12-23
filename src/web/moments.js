/* ---------- Full-screen moments (web app, photo view) ----------
   A new zone: its photo fills the screen for four seconds with its name. A finished route: the sea of clouds, with
   the skill's name, until you close it. Also where a cleared camp gets its sound, and where a skill's own mountain
   gets its zones (the shared rules only know the zones of the whole climb). Hooks: SC.onCommit, SC.moment. */
SC.onCommit = (before, p, ev) => {
  const v = vSkill();
  ev = ev.slice();
  const b = before || { done: {} },
    n0 = Object.keys(b.done || {}).length,
    n1 = Object.keys(p.done).length;
  if (v && phOn()) {
    const T = skillSum(v),
      z = a => Math.min(4, Math.floor((a / T) * 5)),
      z0 = z(skillAlt(b, v)),
      z1 = z(skillAlt(p, v));
    /* on a skill's mountain only its own zones count */
    ev = ev.filter(e => e.k !== 'zone');
    if (z1 > z0 && !ev.some(e => e.k === 'skilltop')) ev.push({ k: 'zone', z: z1, sk: v.id });
  }
  if (n1 > n0) {
    const big = ev.some(e => e.k === 'zone' || e.k === 'skilltop' || e.k === 'top');
    sound('click');
    if (big) {
      setTimeout(() => sound('wind'), 250);
      buzz([30, 70, 60]);
    }
  }
  setTimeout(ptCheck, 300);
  return ev;
};
function arriveClose() {
  const o = $('arrive');
  if (!o || o.classList.contains('out')) return;
  clearTimeout(+o.dataset.t);
  o.classList.add('out');
  setTimeout(() => o.remove(), 600);
}
function arrive(html, img, keep) {
  const old = $('arrive');
  if (old) old.remove();
  const o = document.createElement('div');
  o.id = 'arrive';
  o.className = keep ? 'keep' : '';
  o.setAttribute('role', keep ? 'dialog' : 'status');
  o.innerHTML = `<img src="${phBig(img)}" alt="" style="background-image:url(${phSrc(img)})"><div class="arrtx">${html}</div>`;
  document.body.appendChild(o);
  o.addEventListener('click', e => {
    if (keep && !e.target.closest('button')) return;
    arriveClose();
    if (e.target.closest('[data-arrplay]')) setTimeout(rpOpen, 350);
  });
  if (!keep) o.dataset.t = setTimeout(arriveClose, 4200);
  const b = o.querySelector('button');
  if (b) b.focus({ preventScroll: true });
  return true;
}
SC.moment = e => {
  if (!phOn() || VIEWX.on) return false;
  if (FF.sheet) ffSheet('');
  if (e.k === 'zone') {
    const s = e.sk && sk(e.sk),
      T = s ? skillSum(s) : SUM;
    return arrive(`<p>${s ? esc(s.name) + ' · ' : ''}${fmt((T * e.z) / 5)} m</p><h2>${esc(ZN[e.z])}</h2><small>${esc(ZD[e.z])}</small>`, PH_ZONES[e.z]);
  }
  if (e.k === 'skilltop' || e.k === 'top') {
    const s = e.k === 'skilltop' && sk(e.s),
      ts = P().log.filter(x => x.k === 'c' && (!s || x.s === s.id)).map(x => x.t),
      days = ts.length > 1 ? daysBetween(Math.min(...ts), Math.max(...ts)) + 1 : 0;
    return arrive(
      `<p>100%</p><h2>${esc(s ? s.name : 'Basecamp')}</h2><small>${esc(s ? s.summit : 'Every metre of every route.')}</small><small>${s ? `${plural(s.camps.length, 'camp')} · ${fmt(skillSum(s))} m` : `${fmt(SUM)} m`}${days ? ` · ${plural(days, 'day')}` : ''}</small><div class="acts"><button class="go" data-arrplay>Watch the climb again</button><button class="ghost" data-arrx>Close</button></div>`,
      'alps',
      true
    );
  }
  return false;
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('arrive')) {
    e.stopImmediatePropagation();
    arriveClose();
  }
}, true);
