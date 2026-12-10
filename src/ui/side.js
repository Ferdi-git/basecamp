/* Skills column and the altitude line above the mountain. */
function renderSide() {
  const p = P(),
    lim = LIMIT(),
    nd = SK.reduce((t, s) => t + doneCount(s.id), 0),
    nt = SK.reduce((t, s) => t + s.camps.length, 0),
    all = UI.sel === 'all';
  /* progress as a percent of the metres to climb (the same share as the bar and as friends see), camps in the tooltip */
  const pc = m => Math.round((m.got / Math.max(1, m.tot)) * 100),
    tm = SK.reduce((t, s) => {
      const m = skillMetres(s.id);
      return { got: t.got + m.got, tot: t.tot + m.tot };
    }, { got: 0, tot: 0 });
  let h = SK.length === 1 ? '' : `<button class="sk" data-s="all" aria-pressed="${all}" title="${nd} of ${nt} camps">${tile(null)}<b>Basecamp<em>${pc(tm)}%</em></b><small>All skills</small></button>`;
  for (const s of SK) {
    const nx = nextCamp(s.id),
      n = doneCount(s.id),
      d = idle(s.id),
      m = skillMetres(s.id),
      b = blockOf(p),
      blk = b && b.s === s.id,
      warn = d >= lim;
    h += `<button class="sk" data-s="${esc(s.id)}" aria-pressed="${UI.sel === s.id}" title="${n} of ${s.camps.length} camps">${tile(s)}<b>${esc(s.name)}<em>${pc(m)}%</em></b><small>${
      nx
        ? (() => {
            const oc = openCamps(s.id);
            return oc.length > 1 ? 'Open: ' + esc(oc.map(c => c.n).join(', ')) : 'Next: ' + esc(nx.n);
          })()
        : 'Summit reached'
    }</small>
    <span class="pb"><i style="width:${((m.got / m.tot) * 100).toFixed(1)}%;background:${s.col}"></i></span><span class="idle${warn || blk ? ' warn' : ''}">${blk ? 'Blocking you: climb it' : p.last[s.id] ? dayWord(d) : warn ? `${d} days, no climb yet` : 'No climb yet'}</span>${blk ? '<span class="bdg" aria-hidden="true"></span>' : ''}</button>`;
  }
  h += `<div class="sidefoot">A skill left ${lim} days without ${IS_WEB ? 'a' : 'a session or'} new camp makes its obstacles block you.</div>`;
  $('side').innerHTML = h;
}

function renderStats() {
  const p = P(),
    a = vAlt(p),
    z = vZone(a),
    b = blockOf(p),
    one = vSkill(),
    TOP = VSUM(),
    ref = (TOP * (z + 1)) / 5,
    st = streak(),
    wk = weekMetres();
  let sub =
    `of ${fmt(TOP)} m${one ? ` on the ${one.name} mountain (${Math.round((a / TOP) * 100)}%)` : ''}. You're in the ${ZN[z]}` +
    (a >= TOP ? ', at the top.' : `, next refuge at ${fmt(Math.min(ref, TOP))} m.`);
  if (b && !one) sub += ` ${fmt(totalOf(p) - b.h)} m banked behind the ${b.name.toLowerCase()}.`;
  $('stats').innerHTML =
    `<div><div class="alt">${fmt(a)}<small>m</small></div><div class="sub">${esc(sub)}</div></div><div class="badges">${IS_WEB && !st ? '' : `<span class="badge" title="Days in a row with ${IS_WEB ? 'a cleared camp' : 'a session or a camp'}">${ICONS.flame}${st ? `<b>${st}-day</b> streak` : 'Start a streak today'}</span>`}${IS_WEB && !wk ? '' : `<span class="badge" title="Metres climbed in the last 7 days">${ICONS.up}<b>+${fmt(wk)} m</b> this week</span>`}</div>`;
}
