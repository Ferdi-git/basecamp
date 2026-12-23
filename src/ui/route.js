/* the route list (a skill) or the overview (Basecamp) */
function renderRoute() {
  const r = $('route'),
    p = P();
  /* web app: another view of the route (the tree, web/camps.js) */
  if (SC.routeView && SC.routeView(r)) return;
  if (UI.sel === 'all') {
    const bars = SK.map(s => {
      const m = skillMetres(s.id);
      return `<div class="ov"><button data-goto="${esc(s.id)}">${tile(s)}${esc(s.name)}</button><div class="bar" role="img" aria-label="${esc(s.name)}: ${fmt(m.got)} of ${fmt(m.tot)} m"><i style="width:${((m.got / m.tot) * 100).toFixed(1)}%;background:${s.col}"></i></div><span class="ck"${IS_WEB ? ` title="${doneCount(s.id)} of ${s.camps.length} camps"` : ''}>${IS_WEB ? Math.round((m.got / Math.max(1, m.tot)) * 100) + '%' : doneCount(s.id) + '/' + s.camps.length}</span></div>`;
    }).join('');
    const days = [];
    const t0 = dayStart(Date.now());
    for (let i = 13; i >= 0; i--) days.push(t0 - i * DAY);
    const byDay = {};
    for (const e of p.log) {
      const d = isoDay(e.t);
      (byDay[d] = byDay[d] || new Set()).add(e.s);
    }
    const strip = days
      .map((t, i) => {
        const set = byDay[isoDay(t)];
        const dots = set
          ? [...set]
              .filter(sid => sk(sid))
              .map(sid => `<i style="background:${sk(sid).col}" title="${esc(sk(sid).name)}"></i>`)
              .join('')
          : '<i class="e"></i>';
        const wd = new Date(t).getDay();
        return `<div class="${i === 13 ? 'td' : ''}">${dots}<small>${i === 13 ? 'Today' : IS_WEB && i === 12 ? '' : 'SMTWTFS'[wd]}</small></div>`;
      })
      .join('');
    const recent = p.log
      .slice(-8)
      .reverse()
      .filter(e => sk(e.s))
      .map(e => {
        const s = sk(e.s);
        return `<li><span class="dot" style="background:${s.col}"></span><div>${e.k === 's' ? `Session on ${esc(s.name)}${e.via ? ' (from a chat)' : ''}${e.n ? ': ' + esc(e.n) : ''}` : `Cleared ${esc(campName(e.s, e.c))}`}</div><span>+${e.m} m · ${fmtDate(e.t)}</span></li>`;
      })
      .join('');
    r.innerHTML = `<div class="rhead"><div><h2>All skills</h2><p class="goal">The summit is every skill's big goal: ${fmt(SUM)} m in all.</p></div></div><div class="ovgrid"><div class="panel"><h3>Progress by skill</h3>${bars}</div><div class="panel"><h3>Last 14 days</h3><div class="strip">${strip}</div><p class="ck" style="margin:10px 0 0">${streak() ? `${plural(streak(), 'day')} in a row. Keep the streak alive.` : IS_WEB ? 'Clear a camp to start a streak.' : 'Log a session or clear a camp to start a streak.'}</p></div><div class="panel"><h3>Climb log</h3>${recent ? `<ul class="loglist">${recent}</ul>` : '<p class="empty">Nothing yet. ' + (IS_WEB ? 'The camps you clear' : 'Your sessions and camps') + ' will show up here.</p>'}</div></div>`;
    return;
  }
  const s = sk(UI.sel);
  if (!s) return;
  const ni = nextIdx(s.id),
    op = new Set(openIdx(s.id)),
    m = skillMetres(s.id);
  /* camps already cleared fold into one row at the top (his rule: done camps hidden or foldable) */
  /* SC.foldDone (web app): every cleared camp; otherwise the camps cleared before Basecamp at the start, from 3 */
  const pre = [];
  if (SC.foldDone) pre.push(...s.camps.filter(c => isDone(s.id, c.id)));
  else
    for (const c of s.camps) {
      const d = p.done[ckey(s.id, c.id)];
      if (d && !d.t) pre.push(c);
      else break;
    }
  const fold = SC.foldDone ? pre.length > 0 : pre.length >= 3,
    preM = pre.reduce((a, c) => a + metres(c), 0),
    allBefore = pre.every(c => !p.done[ckey(s.id, c.id)].t),
    inPre = new Set(pre.map(c => c.id));
  const inFold = i => fold && inPre.has(s.camps[i].id);
  /* the milestone that closes the current stage stays in view, even while it is locked */
  const cm = ni < 0 ? -1 : s.camps.findIndex((c, i) => i >= ni && c.ms),
    shownNow = i => op.has(i) || i === cm;
  /* SC.shortRoute (web app, his rule): only the camp you're on and the next one; "See full route" shows the rest */
  const todo = s.camps.map((c, i) => i).filter(i => !isDone(s.id, s.camps[i].id)),
    cur = todo.find(i => op.has(i)) ?? todo[0],
    short = !!SC.shortRoute && !UI.ahead;
  const vis = short
    ? [cur, todo.find(i => i !== cur)].filter(i => i != null)
    : s.camps
        .map((c, i) => i)
        .filter(i => (inFold(i) ? UI.before : UI.ahead || isDone(s.id, s.camps[i].id) || shownNow(i)));
  const hid = UI.ahead ? 0 : s.camps.filter((c, i) => !inFold(i) && !isDone(s.id, c.id) && !shownNow(i)).length;
  const headed = new Set();
  const preRow = fold
    ? `<div class="camp pre" style="--c:${s.col}"><span class="pchk" aria-hidden="true">&#10003;</span><button class="open" data-a="pre" aria-expanded="${!!UI.before}"><span class="nm"><span class="n">${allBefore ? 'Done before Basecamp' : 'Done'}</span></span><span class="d">${plural(pre.length, 'camp')}: ${esc(
        pre
          .slice(SC.foldDone ? -3 : 0, SC.foldDone ? undefined : 3)
          .map(c => c.n)
          .join(', ')
      )}${pre.length > 3 ? '…' : ''} · ${UI.before ? 'Hide them' : 'Show them'}</span></button><div class="m">${fmt(preM)} m</div></div>`
    : '';
  r.innerHTML =
    `<div class="rhead"><div><h2>${esc(s.name)} route</h2><p class="goal">Summit: ${esc(s.summit)}</p></div><span class="ck">${doneCount(s.id)} of ${s.camps.length} camps · ${fmt(m.got)} of ${fmt(m.tot)} m</span></div>` +
    (short ? '' : preRow) +
    (short && !vis.length ? `<p class="empty">Every camp is cleared: you reached the summit.</p>` : '') +
    vis
      .map(i => {
        const c = s.camps[i],
          d = p.done[ckey(s.id, c.id)],
          st = stageOf(s, i);
        const head =
          (SC.foldDone || !inFold(i)) && !headed.has(st.n)
            ? (headed.add(st.n),
              `<div class="stghd">${/^Milestone \d+$/.test(st.name) ? esc(st.name) : `Stage ${st.n}${st.name ? ' · ' + esc(st.name) : ''}`}</div>`)
            : '';
        const sc = c.gate && !d ? stageCamps(s, i) : [],
          lk = sc.filter(x => !isDone(s.id, x.id)).length;
        return (
          head +
          `<div class="camp${op.has(i) ? ' next' : ''}${inFold(i) ? ' inner' : ''}${c.ms ? ' msc' : ''}" style="--c:${s.col}"><button class="chk" data-c="${esc(c.id)}" aria-pressed="${!!d}"${lk ? ' data-lock="1"' : ''} aria-label="${d ? 'Undo' : lk ? 'Locked:' : 'Clear'} ${esc(c.n)}" title="${d ? 'Undo this camp' : lk ? 'Unlocks once every camp of its stage is done' : 'Clear this camp'}">${d ? '&#10003;' : c.ms ? ICONS.flag : ''}</button>${SC.routeGrip && !short && !d ? SC.routeGrip(c) : ''}<button class="open" data-open="${esc(c.id)}"><span class="nm">${c.ms ? '<span class="mk">Milestone</span>' : ''}<span class="n">${esc(c.n)}</span>${op.has(i) ? '<span class="nx">Open now</span>' : lk ? `<span class="nx lk">${sc.length - lk} of ${sc.length} done</span>` : ''}</span><span class="d">${d ? (d.t ? 'Cleared ' + fmtDate(d.t) + ' · ' : 'Before Basecamp · ') + esc(c.w) : esc(c.w)}</span></button><div class="m">${c.z}, ${metres(c)} m</div></div>`
        );
      })
      .join('') +
    (SC.shortRoute
      ? `<button class="ghost more" data-a="ahead">${UI.ahead ? 'Show less' : 'See full route'}</button>`
      : hid || UI.ahead
        ? `<button class="ghost more" data-a="ahead">${UI.ahead ? 'Hide the camps ahead' : `Show the ${hid} camps ahead`}</button>`
        : '');
}
