/* ---------- Your climb (web app) ----------
   One sheet (tap your altitude, or the row under the mountains list) with three views: the elevation profile of
   your climb, the days you climbed coloured by skill, and your patches; and the replay. */
const YOU = { tab: 'profile', tip: -1 };
const YOU_TABS = [['profile', 'Profile'], ['days', 'Days'], ['patches', 'Patches']];

/* the climb over time: a filled line like a walk's elevation profile, a dot per milestone, the values on touch */
function youProfile() {
  const ev = rpEvents(),
    T = VSUM(),
    one = vSkill();
  if (ev.length < 2) return '<p class="empty">Clear a camp and your profile starts here.</p>';
  const W = 480,
    H = 210,
    L = 44,
    R0 = 10,
    top = 14,
    bot = 26,
    t0 = ev[0].t,
    t1 = Math.max(Date.now(), t0 + DAY),
    /* nice round scale just above where you are */
    mx = ev[ev.length - 1].a * 1.12,
    pw = 10 ** Math.floor(Math.log10(Math.max(10, mx / 4))),
    st = [1, 2, 2.5, 5, 10].map(k => k * pw).find(s => s * 4 >= mx) || 10 * pw,
    top2 = st * Math.ceil(mx / st),
    X = t => L + ((W - L - R0) * (t - t0)) / (t1 - t0),
    Y = a => H - bot - ((H - top - bot) * a) / top2;
  let g = '';
  for (let v = 0; v <= top2 + 1; v += st) g += `<line x1="${L}" x2="${W - R0}" y1="${Y(v)}" y2="${Y(v)}" class="gr"/><text x="${L - 7}" y="${Y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  const pts = ev.map(e => [X(e.t), Y(e.a)]).concat([[X(t1), Y(ev[ev.length - 1].a)]]),
    d = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
  g += `<path class="ar" d="${d} L${X(t1).toFixed(1)} ${Y(0)} L${L} ${Y(0)}Z"/><path class="ln" d="${d}"/>`;
  ev.forEach((e, i) => {
    if (e.ms) g += `<circle class="ms" cx="${X(e.t)}" cy="${Y(e.a)}" r="4.5"/>`;
    if (i === YOU.tip) g += `<line class="cr" x1="${X(e.t)}" x2="${X(e.t)}" y1="${top}" y2="${H - bot}"/><circle class="pt" cx="${X(e.t)}" cy="${Y(e.a)}" r="5.5"/>`;
  });
  g += `<text x="${L}" y="${H - 6}">${fmtDate(t0)}</text><text x="${W - R0}" y="${H - 6}" text-anchor="end">Today</text>`;
  const e = ev[YOU.tip] || ev[ev.length - 1];
  return (
    `<p class="youh"><b>${fmt(e.a)} m</b><span>${esc(e.n)} · ${fmtDate(e.t)}</span></p>` +
    `<svg class="youp" data-youp viewBox="0 0 ${W} ${H}" data-xs="${ev.map(v => X(v.t).toFixed(1)).join()}" role="img" aria-label="Altitude over time, from ${fmt(ev[0].a)} to ${fmt(ev[ev.length - 1].a)} metres">${g}</svg>` +
    `<p class="ck">Metres climbed${one ? ` on the ${esc(one.name)} mountain` : ''}, of ${fmt(T)} m. Dots are milestones. Touch the line for each camp.</p>` +
    `<details class="youtab"><summary>As a list</summary><ol>${ev
      .slice()
      .reverse()
      .map(v => `<li><span>${fmtDate(v.t)}</span><span>${esc(v.n)}</span><b>${fmt(v.a)} m</b></li>`)
      .join('')}</ol></details>`
  );
}
/* 18 weeks of squares, a column per week; a day with several skills is split between their colours */
function youDays() {
  const by = {},
    one = vSkill(),
    p = P(),
    WK = 18;
  for (const e of p.log) {
    if (!sk(e.s) || (one && !UI.one && e.s !== one.id)) continue;
    const d = isoDay(e.t);
    (by[d] = by[d] || []).push(e);
  }
  const now = new Date(),
    dow = (now.getDay() + 6) % 7,
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow - (WK - 1) * 7),
    C = 21,
    L = 30,
    used = new Set();
  let g = '',
    lastM = -1,
    n = 0;
  for (let i = 0; i < WK * 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    if (d > now) break;
    const x = L + Math.floor(i / 7) * C,
      y = 20 + (i % 7) * C,
      es = by[isoDay(d)] || [],
      ids = [...new Set(es.map(e => e.s))],
      m = es.reduce((a, e) => a + (e.m || 0), 0);
    if (i % 7 === 0 && d.getMonth() !== lastM && d.getDate() <= 7) {
      lastM = d.getMonth();
      g += `<text x="${x}" y="12">${MON[lastM]}</text>`;
    }
    if (ids.length) n++;
    ids.forEach(id => used.add(id));
    const lab = `${fmtDate(d.getTime())}: ${ids.length ? ids.map(id => sk(id).name).join(', ') + ', ' + fmt(m) + ' m' : 'no climb'}`;
    g += `<g data-day="${esc(lab)}"><title>${esc(lab)}</title><rect class="bg" x="${x}" y="${y}" width="${C - 3}" height="${C - 3}" rx="5"/>${ids.length ? `<svg x="${x}" y="${y}" width="${C - 3}" height="${C - 3}">${ids.map((id, j) => `<rect x="${((C - 3) * j) / ids.length}" width="${(C - 3) / ids.length - (j < ids.length - 1 ? 1.5 : 0)}" height="${C - 3}" ${ids.length === 1 ? 'rx="5"' : ''} fill="${sk(id).col}"/>`).join('')}</svg>` : ''}</g>`;
  }
  ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].forEach((t, j) => t && (g += `<text x="0" y="${20 + j * C + 13}">${t}</text>`));
  return (
    `<p class="youh"><b>${plural(n, 'day')}</b><span id="youday">climbed in the last ${WK} weeks${streak() > 1 ? ` · ${streak()} in a row now` : ''}</span></p>` +
    `<svg class="youd" viewBox="0 0 ${L + WK * C} ${20 + 7 * C}" role="img" aria-label="Days climbed, one square per day">${g}</svg>` +
    (used.size ? `<p class="youleg">${SK.filter(s => used.has(s.id)).map(s => `<span><i style="background:${s.col}"></i>${esc(s.name)}</span>`).join('')}</p>` : '')
  );
}
function youRender() {
  const box = $('you');
  if (!box || FF.sheet !== 'you') return;
  box.innerHTML =
    `<div class="fftabs" role="tablist">${YOU_TABS.map(([k, n]) => `<button role="tab" data-youtab="${k}" aria-selected="${YOU.tab === k}">${n}</button>`).join('')}<button data-youplay class="youplay"><svg viewBox="0 0 20 20" width="13" height="13" aria-hidden="true"><path d="M5 3.5v13l11-6.5Z" fill="currentColor"/></svg>Replay</button></div>` +
    `<div class="youb">${YOU.tab === 'profile' ? youProfile() : YOU.tab === 'days' ? youDays() : ptBoard()}</div>`;
}
if (FF.on) {
  const box = document.createElement('div');
  box.id = 'you';
  $('ffbody').appendChild(box);
  box.addEventListener('click', e => {
    const t = e.target.closest('[data-youtab]');
    if (t) {
      YOU.tab = t.dataset.youtab;
      YOU.tip = -1;
      return youRender();
    }
    if (e.target.closest('[data-youplay]')) return rpOpen();
    const d = e.target.closest('[data-day]');
    if (d) $('youday').textContent = d.dataset.day;
  });
  const tip = e => {
    const s = e.target.closest('[data-youp]');
    if (!s) return;
    const m = s.getScreenCTM().inverse(),
      x = e.clientX * m.a + m.e,
      xs = s.dataset.xs.split(',').map(Number),
      i = xs.reduce((b, v, j) => (Math.abs(v - x) <= Math.abs(xs[b] - x) ? j : b), 0);
    if (i !== YOU.tip) {
      YOU.tip = i;
      const open = box.querySelector('.youtab').open;
      youRender();
      box.querySelector('.youtab').open = open;
    }
  };
  box.addEventListener('pointermove', tip);
  box.addEventListener('pointerdown', tip);
  new MutationObserver(youRender).observe($('stats'), { childList: true, subtree: true, characterData: true });
}
