/* the card next to the mountain: nearest camp by default, or whatever you clicked */
function renderCard() {
  const c = $('card'),
    f = UI.focus,
    p = P();
  c.classList.toggle('min', UI.cardMin);
  if (UI.cardMin) {
    const nx = UI.sel === 'all' ? null : nextCamp(UI.sel);
    c.innerHTML = `<div class="minrow"><span><span class="ck">${UI.sel === 'all' ? 'Where to climb next' : 'Next ' + esc(sk(UI.sel).name) + ' camp'}</span> ${UI.sel === 'all' ? '' : nx ? '<b>' + esc(nx.n) + '</b>' : 'Summit reached'}</span><button class="ghost" data-a="max">Expand</button></div>`;
    return;
  }
  const back = f
    ? `<button class="ghost" data-a="back">${UI.sel === 'all' ? 'Back to overview' : 'Back to open camps'}</button>`
    : '';
  let h = '';
  if (f && f.t === 'x') {
    h = SC.extraCard ? SC.extraCard(f.k, back) : '';
    if (!h) {
      UI.focus = null;
      return renderCard();
    }
  } else if (f && f.t === 'ob' && OBM[f.k]) {
    const o = OBM[f.k],
      s = sk(o.s),
      cp = s.camps.find(x => x.id === o.c),
      l = idle(o.s),
      md = isDone(o.s, o.c),
      b = blockOf(p),
      bl = b && b.key === o.key,
      lim = LIMIT();
    const why = (vSkill() ? 'On the Basecamp mountain: ' : '') + (bl
      ? `It blocks you: ${esc(s.name)} has gone ${plural(l, 'day')} without a climb. ${IS_WEB ? `A new ${esc(s.name)} camp` : `A ${esc(s.name)} session or a new ${esc(s.name)} camp`} gets you through. ${fmt(totalOf(p) - o.h)} m are banked behind it.`
      : p.passed[o.key]
        ? 'Passed.'
        : `It lets you through if its milestone is done or you've climbed ${esc(s.name)} in the last ${lim} days. Right now: ${p.last[o.s] ? ago(p.last[o.s]) : 'no climb yet'}, so it would ${!md && l >= lim ? 'block you' : 'let you through'}.`);
    h = `<p class="ck">Obstacle tied to a ${esc(s.name)} milestone</p><h3>${esc(o.name)}, ${fmt((VOBS().find(x => x.key === o.key) || o).h)} m</h3><p>Milestone: ${esc(cp ? cp.n : '')}${md ? ', done' : ''}.</p><p>${why}</p><div class="acts"><button class="go" data-a="goto" data-s="${esc(o.s)}">Open ${esc(s.name)}</button>${back}</div>`;
  } else if (f && f.t === 'ref') {
    h = `<p class="ck">Refuge ${f.i} of 4</p><h3>End of the ${ZN[f.i - 1]}</h3><p>At ${fmt((VSUM() * f.i) / 5)} m. Past it lies the ${ZN[f.i]}: ${ZD[f.i]}</p><div class="acts"><button class="ghost" data-a="prev" data-z="${f.i}">Preview the ${ZN[f.i]}</button>${back}</div>`;
  } else if (f && f.t === 'me') {
    const a = vAlt(p),
      one = vSkill(),
      np = Object.keys(p.passed).filter(k => OBM[k]).length,
      ns = SK.reduce((t, s) => t + (+p.ses[s.id] || 0), 0);
    h = `<p class="ck">You</p><h3>${fmt(a)} m in the ${ZN[vZone(a)]}</h3>${one ? `<p>${Math.round((a / VSUM()) * 100)}% of the ${esc(one.name)} mountain: the metres of its cleared camps.</p>` : ''}<p>${fmt(totalOf(p))} m climbed in total, ${IS_WEB ? '' : `${plural(ns, 'session')} logged, `}${np} of ${OBS.length} obstacles passed.</p>${p.created && Store.get('progress') ? `<p class="ck">Climbing since ${fmtDate(p.created)}.</p>` : ''}<div class="acts">${back}</div>`;
  } else if (!f && UI.sel === 'all') {
    const b = blockOf(p);
    h =
      `<p class="ck">Basecamp</p><h3>Where to climb next</h3>` +
      (b
        ? `<p class="ck" style="color:var(--acc);font-weight:600">The ${esc(b.name.toLowerCase())} blocks you until you climb ${esc(sk(b.s).name)}.</p>`
        : '') +
      SK.map(s => {
        const nx = nextCamp(s.id),
          l = idle(s.id),
          w = l >= LIMIT();
        const lim = LIMIT(),
          due = !w && lim - l <= 2 && (p.last[s.id] || l > 0) ? `, climb within ${plural(lim - l, 'day')}` : '';
        return `<div class="nrow">${tile(s)}<div><b>${esc(s.name)}</b><div class="ck"${w ? ' style="color:var(--acc)"' : ''}>${nx ? esc(nx.n) : 'Summit reached'}${w ? `, idle ${plural(l, 'day')}` : due}</div></div><button class="ghost" data-a="goto" data-s="${esc(s.id)}">Open</button></div>`;
      }).join('');
  } else {
    const sid = f && f.t === 'camp' ? f.s : UI.sel,
      s = sk(sid);
    if (!s) {
      UI.focus = null;
      return renderCard();
    }
    const ni = nextIdx(sid),
      op = openIdx(sid),
      i = f && f.t === 'camp' ? s.camps.findIndex(x => x.id === f.c) : ni;
    if (i < 0) {
      h = `<p class="ck">${esc(s.name)}</p><h3>Summit reached</h3><p>${esc(s.summit)}</p><p class="ck">Every camp on this route is cleared.</p>`;
    } else {
      const cp = s.camps[i],
        k = ckey(sid, cp.id),
        d = p.done[k],
        near = op.includes(i),
        stp = stepsFor(sid, cp.id),
        busy = UI.stepsBusy === k,
        lk = d ? [] : gateLeft(sid, i);
      let reach = vAlt(p);
      if (!d) {
        if (near) reach += metres(cp);
        else for (let j = 0; j <= i; j++) if (!isDone(sid, s.camps[j].id)) reach += metres(s.camps[j]);
      }
      /* web app: a shorter card (web/camps.js) */
      if (SC.campCard) h = SC.campCard({ s, sid, cp, i, d, near, lk, reach: Math.min(reach, VSUM()), back });
      else {
        h = `<p class="ck">${d ? 'Cleared' : near ? 'Open now' : lk.length ? 'Locked' : 'Later'} · ${esc(s.name)} camp ${i + 1} of ${s.camps.length}${cp.ms ? ` · milestone of stage ${stageNum(stageOf(s, i))}` : ''}${near && op.length > 1 ? ` · ${op.length} open, any order` : ''}</p><h3>${esc(cp.n)}</h3>`;
        h += `<div class="dw"><b>Done when:</b> ${esc(cp.w || 'you decide it is done')}</div>`;
        h += `<p class="ck">Size ${cp.z}, worth ${metres(cp)} m.${d ? (d.t ? ` Cleared ${fmtDate(d.t)}.` : ' Cleared before Basecamp.') : ` About ${fmt(Math.min(reach, VSUM()))} m once you get there.`}</p>`;
        if (cp.gate) {
          const sc = stageCamps(s, i),
            nd = sc.filter(x => isDone(sid, x.id)).length;
          h += `<p class="ck" style="margin-top:10px">This stage: ${nd} of ${sc.length} done.${d ? '' : lk.length ? ` It unlocks when all ${sc.length} are.` : ` It's unlocked: clear it when you're ready.`}</p><div class="prog" style="--sc:${s.col}"><i style="width:${((nd / Math.max(1, sc.length)) * 100).toFixed(0)}%"></i></div><ol class="steps" style="--sc:${s.col}">${sc
            .map(x => {
              const dn = isDone(sid, x.id);
              return `<li class="${dn ? 'd' : ''}"><span class="stp" aria-hidden="true">${dn ? '&#10003;' : ''}</span><span>${esc(x.n)}</span></li>`;
            })
            .join('')}</ol>`;
        } else if (!d && !SC.noSteps) {
          if (stp && stp.length) {
            const n = stp.filter(x => x.d).length;
            h += `<p class="ck" style="margin-top:10px">Steps, ${n} of ${stp.length} done</p><div class="prog" style="--sc:${s.col}"><i style="width:${((n / stp.length) * 100).toFixed(0)}%"></i></div><ol class="steps" style="--sc:${s.col}">${stp.map((x, j) => `<li class="${x.d ? 'd' : ''}"><button class="stp" data-j="${j}" aria-pressed="${!!x.d}" aria-label="Step ${j + 1}: ${esc(x.t)}">${x.d ? '&#10003;' : j + 1}</button><span>${esc(x.t)}</span><button class="sdel" data-del="${j}" aria-label="Remove step ${j + 1}" title="Remove">&times;</button></li>`).join('')}</ol>`;
          } else if (!busy)
            h += `<p class="ck" style="margin:10px 0 6px">${near && G.state !== 'off' ? 'No steps yet. Add your own, or let the guide break this camp down.' : 'No steps yet. Add your own below.'}</p>`;
          if (busy)
            h += `<div class="think"><span class="dots3"><i></i><i></i><i></i></span> The guide is breaking it into steps <button class="link" data-a="cancelsteps">Cancel</button></div>`;
          h += `<form class="addstep" data-add="1"><input name="t" maxlength="160" placeholder="Add a step" aria-label="Add a step to ${esc(cp.n)}"><button class="ghost" aria-label="Add step">Add</button></form>`;
        }
        if (cp.ms) h += SC.msCard ? SC.msCard(sid, cp) : showSection(sid, cp);
        h +=
          `<div class="acts">` +
          (d
            ? `<button class="ghost" data-a="undo">Undo camp</button>`
            : lk.length
              ? `<button class="go" disabled title="Unlocks once every camp of this stage is done">Clear camp</button>`
              : `<button class="go" data-a="clear">Clear camp</button>`) +
          (d || cp.gate || G.state === 'off' || SC.noSteps
            ? ''
            : `<button class="ghost" data-a="${stp && stp.length ? 'ask' : 'break'}" ${busy ? 'disabled' : ''}>${stp && stp.length ? 'Ask the guide' : 'Break into steps'}</button>`) +
          back +
          `</div>`;
        if (!d && !lk.length) {
          const ln = [];
          if (!cp.gate && !SC.noSteps && stp && stp.length && G.state !== 'off')
            ln.push(
              `<button class="link" data-a="break" ${busy ? 'disabled' : ''}>Make new steps with the guide</button>`
            );
          ln.push(
            `<button class="link" data-a="before" title="Counts its metres without counting a climb today">Already done before Basecamp</button>`
          );
          h += `<p class="links">${ln.join('')}</p>`;
        }
      }
      c.dataset.s = sid;
      c.dataset.c = cp.id;
    }
  }
  /* keep a half-typed step (and focus) across re-renders */
  const ae = document.activeElement,
    typing = ae && ae.closest && ae.closest('#card .addstep') ? { v: ae.value } : null,
    sf = c.querySelector('.shform'),
    shTyping = sf ? { u: sf.elements.u.value, t: sf.elements.t.value, f: sf.contains(ae) ? ae.name : '' } : null;
  c.innerHTML =
    `<button class="mini" data-a="min" aria-label="Minimise this panel" title="Minimise">&minus;</button>` + h;
  const inp = c.querySelector('.addstep input');
  if (inp && (typing || UI.keepAdd)) {
    if (typing && !UI.keepAdd) inp.value = typing.v;
    inp.focus();
  }
  UI.keepAdd = false;
  const sf2 = c.querySelector('.shform');
  if (sf2 && shTyping) {
    sf2.elements.u.value = shTyping.u;
    sf2.elements.t.value = shTyping.t;
    if (shTyping.f) sf2.elements[shTyping.f].focus();
  } else if (sf2 && SHOWX.focusLink) sf2.elements.u.focus();
  SHOWX.focusLink = false;
}
