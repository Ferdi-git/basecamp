/* ---------- Camps (web app) ----------
   - the camp card: a picture, "Done when", one button to hold, the rest under "More" (SC.campCard, ui/card.js)
   - hold to plant: the button fills while you hold it, then the camp is cleared (a keyboard press clears at once)
   - real days per camp: the start is the day you cleared the camp before it, or the day you set (document "times")
   - drag to reorder the camps ahead in the full route (SC.routeGrip, ui/route.js)
   - the route as a tree (SC.routeView)
   - search over camps, wall pictures and notes */

/* ---- real days per camp ---- */
const tmBy = () => (Store.get('times') || {}).by || {};
function tmStart(s, cp) {
  const k = ckey(s.id, cp.id),
    own = +tmBy()[k] || 0,
    p = P(),
    d = p.done[k],
    end = d && d.t ? d.t : Date.now();
  if (own) return own <= end ? own : end;
  /* the last camp cleared on this route before this one; else the day Basecamp started */
  let t = 0;
  for (const c of s.camps) {
    const x = p.done[ckey(s.id, c.id)];
    if (c.id !== cp.id && x && x.t && x.t <= end) t = Math.max(t, x.t);
  }
  return t || Math.min(p.created || end, end);
}
const tmDays = (a, b) => daysBetween(a, b) + 1;
function tmText(s, cp, d, near) {
  if (d && !d.t) return 'Before Basecamp';
  if (!d && !near) return '';
  const a = tmStart(s, cp),
    b = d ? d.t : Date.now();
  return d ? `${fmtDate(a)} to ${fmtDate(b)} · ${plural(tmDays(a, b), 'day')}` : `Since ${fmtDate(a)} · day ${tmDays(a, b)}`;
}

/* ---- the card ---- */
const CC = { more: '' };
SC.campCard = ({ s, sid, cp, i, d, near, lk, reach, back }) => {
  const key = ckey(sid, cp.id),
    pic = msPic(key),
    /* the photo of the zone where this camp stands on its mountain */
    z = vZone(d ? d.a : reach),
    tm = tmText(s, cp, d, near),
    state = d ? 'Cleared' : near ? 'Open now' : lk.length ? 'Locked' : 'Later',
    sc = cp.gate ? stageCamps(s, i) : [],
    nd = sc.filter(x => isDone(sid, x.id)).length,
    open = CC.more === key;
  let more = `<p class="ck">${esc(s.name)} camp ${i + 1} of ${s.camps.length}${cp.ms ? `, milestone of stage ${stageNum(stageOf(s, i))}` : ''}. Size ${cp.z}, worth ${metres(cp)} m.${d ? '' : ` About ${fmt(reach)} m once you get there.`}</p>`;
  if (cp.gate)
    more += `<p class="ck">This stage: ${nd} of ${sc.length} done.${d ? '' : lk.length ? ` It unlocks when all ${sc.length} are.` : ' It is unlocked.'}</p><ol class="steps" style="--sc:${s.col}">${sc
      .map(x => {
        const dn = isDone(sid, x.id);
        return `<li class="${dn ? 'd' : ''}"><span class="stp" aria-hidden="true">${dn ? '&#10003;' : ''}</span><span>${esc(x.n)}</span></li>`;
      })
      .join('')}</ol>`;
  if (!(d && !d.t) && (d || near)) more += `<label class="cctm"><span>Started on</span><input type="date" data-tmset="${esc(key)}" value="${isoDay(tmStart(s, cp))}" max="${isoDay(d ? d.t : Date.now())}"></label>`;
  if (cp.ms) more += msCard(sid, cp);
  const links = [];
  if (!d && !lk.length) links.push(`<button class="link" data-a="before" title="Counts its metres without counting a climb today">Already done before Basecamp</button>`);
  if (d) links.push(`<button class="link" data-a="undo">Undo camp</button>`);
  if (links.length) more += `<p class="links">${links.join('')}</p>`;
  return (
    `<div class="ccpic${d ? ' done' : ''}" style="background-image:url('${esc(pic ? wallSrc(pic.id) : phSrc(PH_ZONES[z]))}')"><span class="ccst">${cp.ms ? ICONS.flag : ''}${state}</span>${tm ? `<span class="cctd">${tm}</span>` : ''}</div>` +
    `<h3>${esc(cp.n)}</h3><div class="dw"><b>Done when:</b> ${esc(cp.w || 'you decide it is done')}</div>` +
    (d
      ? ''
      : lk.length
        ? `<button class="go cchold" disabled>Unlocks after ${plural(lk.length, 'more camp')}</button>`
        : `<button class="go cchold" data-a="clear" style="--c:${s.col}"><i class="ccfill" aria-hidden="true"></i><span>${ICONS.flag} Hold to plant your flag</span><small>+${metres(cp)} m</small></button>`) +
    `<details class="ccmore" data-k="${esc(key)}" ${open ? 'open' : ''}><summary>More</summary>${more}<div class="acts">${back}</div></details>`
  );
};
document.addEventListener(
  'toggle',
  e => {
    const t = e.target;
    if (t.classList && t.classList.contains('ccmore')) CC.more = t.open ? t.dataset.k : '';
  },
  true
);
document.addEventListener('change', e => {
  const t = e.target.closest('[data-tmset]');
  if (!t || !t.value || !canWrite()) return;
  const at = new Date(t.value + 'T12:00').getTime();
  if (!at) return;
  Store.put('times', { v: 1, by: Object.assign({}, tmBy(), { [t.dataset.tmset]: Math.min(at, Date.now()) }) });
  renderAll();
});

/* ---- hold to plant ---- */
const HOLD = { b: null, t: 0, ok: false, ms: 750 };
function holdEnd() {
  clearTimeout(HOLD.t);
  if (HOLD.b) HOLD.b.classList.remove('on');
  HOLD.b = null;
}
$('card').addEventListener('pointerdown', e => {
  const b = e.target.closest('.cchold[data-a=clear]');
  if (!b || e.button > 0) return;
  holdEnd();
  HOLD.b = b;
  HOLD.ok = false;
  /* the fill always starts empty, so it shows the time that is left */
  const fl = b.querySelector('.ccfill');
  fl.style.transition = 'none';
  void fl.offsetWidth;
  fl.style.transition = '';
  b.classList.add('on');
  sndCtx(); /* a sound may only start from a touch: get it ready now */
  const c = $('card'),
    sid = c.dataset.s,
    cid = c.dataset.c;
  HOLD.t = setTimeout(() => {
    HOLD.ok = true;
    holdEnd();
    buzz(35);
    clearCamp(sid, cid);
  }, HOLD.ms);
});
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, holdEnd);
$('card').addEventListener('pointerleave', holdEnd);
/* a finger that slides off the button cancels (touch sends no pointerleave) */
document.addEventListener('pointermove', e => {
  if (!HOLD.b) return;
  const r = HOLD.b.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) holdEnd();
});
$('card').addEventListener('contextmenu', e => e.target.closest('.cchold') && e.preventDefault());
/* a plain tap only says what to do; Enter or Space (a click with no pointer) clears at once */
$('card').addEventListener(
  'click',
  e => {
    const b = e.target.closest('.cchold[data-a=clear]');
    if (!b || e.detail === 0) return;
    e.stopImmediatePropagation();
    if (HOLD.ok) return;
    b.classList.remove('hint');
    void b.offsetWidth;
    b.classList.add('hint');
  },
  true
);

/* ---- drag to reorder (full route, camps not cleared yet) ---- */
SC.routeGrip = c => (VIEWX.on ? '' : `<button class="rgrip" data-grip="${esc(c.id)}" aria-label="Move ${esc(c.n)}: drag, or use the arrow keys" title="Drag to move">${'<i></i>'.repeat(6)}</button>`);
/* put a camp where another one is; a camp never crosses a locked milestone (42: its stage would change) */
function campMove(sid, cid, toId, after) {
  if (!canWrite() || cid === toId) return false;
  const skills = clone(roadmapSkills()),
    raw = skills.find(x => x && x.id === sid);
  if (!raw || !Array.isArray(raw.camps)) return false;
  const from = raw.camps.findIndex(c => c && c.id === cid),
    to = raw.camps.findIndex(c => c && c.id === toId);
  if (from < 0 || to < 0) return false;
  /* the camps it would jump over */
  const over = to > from ? raw.camps.slice(from + 1, to + (after ? 1 : 0)) : raw.camps.slice(to + (after ? 1 : 0), from);
  if (!over.length) return false;
  if (raw.camps[from].gate || over.some(c => c && c.gate)) {
    toast('A locked milestone keeps its own camps: move this one inside its stage.');
    return false;
  }
  const [c] = raw.camps.splice(from, 1);
  let at = raw.camps.findIndex(x => x && x.id === toId);
  if (after) at++;
  raw.camps.splice(at, 0, c);
  const before = Store.get('roadmap');
  Store.put('roadmap', { skills, seed: SEED });
  derive();
  renderAll();
  toast(`Moved ${c.n}.`, {
    label: 'Undo',
    fn: () => {
      Store.put('roadmap', before);
      derive();
      renderAll();
    },
  });
  return true;
}
const DRAG = { el: null, id: '', y0: 0, to: '', after: false };
$('route').addEventListener('pointerdown', e => {
  const g = e.target.closest('[data-grip]');
  if (!g || e.button > 0) return;
  e.preventDefault();
  Object.assign(DRAG, { el: g.closest('.camp'), id: g.dataset.grip, y0: e.clientY, to: '', after: false });
  DRAG.el.classList.add('drag');
  g.setPointerCapture(e.pointerId);
});
$('route').addEventListener('pointermove', e => {
  if (!DRAG.el) return;
  DRAG.el.style.transform = `translateY(${e.clientY - DRAG.y0}px)`;
  DRAG.to = '';
  for (const r of $('route').querySelectorAll('.camp')) {
    r.classList.remove('dropa', 'dropb');
    if (r === DRAG.el || !r.querySelector('[data-grip]')) continue;
    const q = r.getBoundingClientRect();
    if (e.clientY >= q.top && e.clientY < q.bottom) {
      DRAG.to = r.querySelector('[data-grip]').dataset.grip;
      DRAG.after = e.clientY > q.top + q.height / 2;
      r.classList.add(DRAG.after ? 'dropb' : 'dropa');
    }
  }
  /* near the edge of the panel: scroll it */
  const box = $('ffbody') || document.scrollingElement,
    q = box.getBoundingClientRect();
  if (e.clientY < q.top + 40) box.scrollTop -= 12;
  else if (e.clientY > q.bottom - 40) box.scrollTop += 12;
});
for (const ev of ['pointerup', 'pointercancel'])
  $('route').addEventListener(ev, () => {
    if (!DRAG.el) return;
    const { el, id, to, after } = DRAG;
    DRAG.el = null;
    el.classList.remove('drag');
    el.style.transform = '';
    for (const r of $('route').querySelectorAll('.dropa,.dropb')) r.classList.remove('dropa', 'dropb');
    if (ev === 'pointerup' && to) campMove(UI.sel, id, to, after);
  });
$('route').addEventListener('keydown', e => {
  const g = e.target.closest('[data-grip]');
  if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
  e.preventDefault();
  const all = [...$('route').querySelectorAll('[data-grip]')].map(x => x.dataset.grip),
    j = all.indexOf(g.dataset.grip) + (e.key === 'ArrowUp' ? -1 : 1);
  if (all[j] && campMove(UI.sel, g.dataset.grip, all[j], e.key === 'ArrowDown')) {
    const n = $('route').querySelector(`[data-grip="${CSS.escape(g.dataset.grip)}"]`);
    if (n) n.focus();
  }
});

/* ---- the route as a tree: each stage is a row of camps that joins at its milestone ---- */
const TREE = { on: false };
function treeHtml(s) {
  const W = 340,
    per = 3,
    gapY = 92,
    op = new Set(openIdx(s.id));
  let y = 46,
    links = '',
    nodes = '',
    join = null;
  const at = (x0, y0, x1, y1, on) => `<path d="M${x0} ${y0} C${x0} ${(y0 + y1) / 2} ${x1} ${(y0 + y1) / 2} ${x1} ${y1}" class="${on ? 'on' : ''}"/>`;
  const node = (i, x, yy) => {
    const c = s.camps[i],
      d = isDone(s.id, c.id),
      r = c.ms ? 21 : 15,
      nm = c.n.length > 26 ? c.n.slice(0, 25) + '…' : c.n,
      cut = nm.length > 14 ? nm.lastIndexOf(' ', 15) : -1,
      lines = cut > 0 ? [nm.slice(0, cut), nm.slice(cut + 1)] : [nm.length > 17 ? nm.slice(0, 16) + '…' : nm];
    nodes += `<g class="tn${d ? ' d' : op.has(i) ? ' o' : ''}${c.ms ? ' ms' : ''}" data-open="${esc(c.id)}" role="button" tabindex="0" aria-label="${esc(c.n)}: ${d ? 'cleared' : op.has(i) ? 'open now' : 'later'}"><rect x="${x - 54}" y="${yy - 24}" width="108" height="82" fill="transparent"/><circle cx="${x}" cy="${yy}" r="${r}"/>${d ? `<path class="tk" d="M${x - 6} ${yy} l4.5 5 l8 -10"/>` : c.ms ? `<path class="tf" d="M${x - 4} ${yy + 9} v-18 h11 l-3 4 l3 4 h-11"/>` : ''}<text x="${x}" y="${yy + r + 15}" text-anchor="middle">${lines.map((l, j) => `<tspan x="${x}" dy="${j ? 13 : 0}">${esc(l)}</tspan>`).join('')}</text></g>`;
  };
  /* stages, from the first camp down */
  let i = 0;
  while (i < s.camps.length) {
    const st = [];
    while (i < s.camps.length && !s.camps[i].ms) st.push(i++);
    const m = i < s.camps.length ? i++ : -1;
    let tails = join ? [join] : [];
    for (let k = 0; k < st.length; k += per) {
      const row = st.slice(k, k + per),
        next = [];
      row.forEach((ci, j) => {
        const x = Math.round((W * (j + 1)) / (row.length + 1)),
          done = isDone(s.id, s.camps[ci].id);
        /* the first row fans out from the milestone above; the next rows hang under the camp above them */
        const from = !tails.length ? null : tails.length === 1 ? tails[0] : tails.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
        if (from) links += at(from.x, from.y, x, y - 16, from.d && done);
        node(ci, x, y);
        next.push({ x, y: y + 44, d: done });
      });
      tails = next;
      y += gapY + 10;
    }
    if (m >= 0) {
      const done = isDone(s.id, s.camps[m].id);
      for (const t of tails) links += at(t.x, t.y, W / 2, y - 22, t.d && done);
      node(m, W / 2, y);
      join = { x: W / 2, y: y + 50, d: done };
      y += gapY + 18;
    }
  }
  return `<svg class="tree" viewBox="0 0 ${W} ${y - 20}" style="--c:${s.col}" role="group" aria-label="${esc(s.name)} as a tree"><g class="tl">${links}</g>${nodes}</svg>`;
}
SC.routeView = r => {
  const s = vSkill();
  if (!TREE.on || !s) return false;
  r.innerHTML = treeHtml(s);
  return true;
};
$('route').addEventListener('keydown', e => {
  const n = (e.key === 'Enter' || e.key === ' ') && e.target.closest('.tn');
  if (n) {
    e.preventDefault();
    n.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }
});

/* ---- search ---- */
const FIND = { q: '' };
const findNorm = t =>
  String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
/* every word of the search must be in the text; camps first, then pictures, then notes */
function findAll(q) {
  const ws = findNorm(q).split(/\s+/).filter(Boolean),
    hit = t => ws.every(w => findNorm(t).includes(w)),
    out = [];
  if (!ws.length) return out;
  for (const s of SK)
    for (const c of s.camps) if (hit(c.n + ' ' + c.w + ' ' + s.name)) out.push({ k: 'camp', s, c, r: hit(c.n) ? 0 : 1 });
  for (const x of wallItems()) if (!x.up && hit((x.t || '') + ' ' + wallSkill(x.s).name)) out.push({ k: 'pic', x, r: 2 });
  for (const s of SK) for (const t of [s.summit, s.about, s.notes]) if (t && hit(t)) out.push({ k: 'note', s, t, r: 3 });
  return out.sort((a, b) => a.r - b.r).slice(0, 40);
}
function findRender() {
  const box = $('find');
  if (!box) return;
  const l = findAll(FIND.q),
    row = (attr, pic, t, sub) => `<button class="fr1" ${attr}>${pic}<span><b>${esc(t)}</b><small>${esc(sub)}</small></span></button>`;
  box.querySelector('.fres').innerHTML = !FIND.q.trim()
    ? '<p class="empty">Search your camps, your wall and your notes.</p>'
    : l.length
      ? l
          .map(r =>
            r.k === 'camp'
              ? row(`data-fs="${esc(r.s.id)}" data-fc="${esc(r.c.id)}"`, tile(r.s), r.c.n, `${r.s.name} · ${isDone(r.s.id, r.c.id) ? 'cleared' : 'to climb'}`)
              : r.k === 'pic'
                ? row(`data-fw="${esc(r.x.id)}"`, `<span class="fpic" style="background-image:url('${esc(isVid(r.x.id) ? '' : wallSrc(r.x.id))}')"></span>`, r.x.t || 'Picture', `Wall · ${wallSkill(r.x.s).name}`)
                : row(`data-fn="${esc(r.s.id)}"`, tile(r.s), r.t.length > 90 ? r.t.slice(0, 88) + '…' : r.t, `${r.s.name} · note`)
          )
          .join('')
      : '<p class="empty">Nothing found.</p>';
}
function findInit() {
  const box = document.createElement('div');
  box.id = 'find';
  box.innerHTML = `<input type="search" placeholder="Search" aria-label="Search camps, wall and notes" autocomplete="off"><div class="fres"></div>`;
  $('ffbody').appendChild(box);
  box.querySelector('input').addEventListener('input', e => {
    FIND.q = e.target.value;
    findRender();
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.fc) {
      if (FR.visit) frExit();
      if (vSkill() === null || vSkill().id !== d.fs) selectSkill(d.fs);
      UI.focus = { t: 'camp', s: d.fs, c: d.fc };
      renderAll();
      ffSheet('next');
    } else if (d.fw) {
      ffSheet('');
      WALL.f = '';
      wallOpen();
      WALL.view = wallShown().findIndex(x => x.id === d.fw);
      wallRender();
    } else if (d.fn) {
      ffSheet('');
      openModal('settings', 'routes');
      MODAL.rsel = d.fn;
      renderModal();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.target.closest('input,textarea,select') || !$('modal').hidden || WALL.open) return;
    e.preventDefault();
    ffSheet('find');
  });
}
if (FF.on) findInit();
