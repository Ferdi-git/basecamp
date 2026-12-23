/* ---------- Friends (web app) ----------
   Your profile is a short summary that only accepted friends can read (src/web/friends.sql):
   {alt, sum, last, skills: [{n: name, i: icon, c: colour, p: % of its route}]}. Nothing else leaves your account.
   Friends add each other with a 6-letter code. Each friend's mountain stands behind yours (on a skill's mountain:
   only friends with a skill of the same name), with their climber at their share of their own climb. Clicking one
   visits it: their mountain in place of yours, read only (VIEWX in logic/view.js). Zoomed in, their mountains are
   hidden and they climb your own mountain instead; zoomed out too with the setting "frc" (off by default). */
const FR = { pills: [], list: [], me: null, busy: false, msg: '', code: '', loaded: false, timer: 0, sent: '', armed: '', visit: null };
const frOn = () => !!(Store.get('settings') || {}).frc;
/* the dock's Friends button shows or hides their mountains (and climbers) on your view (his pick, 2026-12-10) */
const frHid = () => !!(Store.get('settings') || {}).frh;
/* friends (and the altitude labels, web/app.js) show only when zoomed out: up to 1.6x the "Whole mountain" zoom */
function frFar() {
  if (!SC.W || !SC.g) return true;
  const g = SC.g,
    s0 = SC.H / GH,
    whole = Math.min((SC.W - 40) / (2.2 * g.hb * s0), (SC.H - 40) / (g.sp * 1.14 * s0)); // as target('whole'), without the card
  return cam.k <= whole * 1.6;
}
const frAcc = () => FR.list.filter(f => f.status === 'accepted' && f.summary);
const frSame = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
/* the friend's skill that matches the mountain you're on (or null on the overview) */
const frSkillOf = f => {
  const one = vSkill();
  return one ? (f.summary.skills || []).find(x => frSame(x.n, one.name)) || null : null;
};
/* share of their climb, 0..1: overall, or of one skill */
const frFrac = (s, k) => clamp(k ? (+k.p || 0) / 100 : (+s.alt || 0) / Math.max(1, +s.sum || 1), 0, 1);
const frCols = ['#ffb84d', '#5ee0ff', '#9cff8a', '#ff8ad8', '#c3a6ff', '#ffd36b', '#7ff5d0', '#ff9a7a'];
const frCol = id => frCols[[...String(id)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % frCols.length];
const frLetter = n => esc((String(n || '?').trim().charAt(0) || '?').toUpperCase());

function frSummary() {
  const p = P(),
    last = Math.max(0, ...Object.values(p.last || {}).map(Number).filter(Boolean));
  const o = {
    alt: Math.round(shownOf(p)),
    sum: SUM,
    last: last || null,
    th: S().home,
    skills: SK.map(s => {
      const k = { n: s.name, i: s.icon || '', c: s.col, th: s.theme, p: Math.round((skillAlt(p, s) / skillSum(s)) * 100), a: Math.round(skillAlt(p, s)), t: skillSum(s) };
      /* your camps, in route order, done or not (unless you turned sharing off in Settings > Account) */
      if (frShareCamps()) {
        const cs = s.camps.map(c => [String(c.n || '').slice(0, 32), isDone(s.id, c.id, p) ? 1 : 0]);
        k.cd = cs.filter(c => c[1]).length;
        k.cl = cs.length - k.cd;
        k.cs = cs;
      }
      return k;
    }),
  };
  return frFit(o);
}
/* the database keeps summaries under 4000 bytes: drop the themes, then keep fewer camps around where each one is */
function frFit(o) {
  const fits = () => JSON.stringify(o).length <= 3800;
  if (fits()) return o;
  o.skills.forEach(k => delete k.th);
  const all = o.skills.map(k => k.cs || []);
  for (const [d, l] of [[4, 10], [3, 6], [2, 4], [1, 3], [1, 1], [0, 0]]) {
    if (fits()) break;
    o.skills.forEach((k, i) => {
      if (!k.cs) return;
      const done = all[i].filter(c => c[1]),
        left = all[i].filter(c => !c[1]);
      k.cs = [...done.slice(Math.max(0, done.length - d)), ...left.slice(0, l)];
    });
  }
  if (!fits()) o.skills.forEach(k => delete k.cs);
  return o;
}
/* friends see your camps unless you turn it off (his pick, 2026-12-11) */
const frShareCamps = () => !(Store.get('settings') || {}).frnc;
/* the theme of the mountain you visit: theirs, or (from an app too old to share it) one picked from their id
   that differs from yours, so a visit never looks like home */
function frMood(f) {
  const s = f.summary || {},
    k = FR.visit && FR.visit.si >= 0 ? (s.skills || [])[FR.visit.si] : null,
    th = k ? k.th : s.th;
  if (THEMES[th]) return th;
  const mine = UI.sel === 'all' ? S().home : (sk(UI.sel) || {}).theme,
    ks = Object.keys(THEMES).filter(x => x !== mine),
    h = [...String(f.id) + (k ? k.n : '')].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 11);
  return ks[h % ks.length];
}
const frCode = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

async function frLoad() {
  if (!SB.sess) return;
  try {
    const r = await SB.api('/rest/v1/profiles?select=name,code&user_id=eq.' + encodeURIComponent(SB.sess.uid));
    if (r.ok) FR.me = (await r.json())[0] || null;
    const v = await SB.api('/rest/v1/rpc/friends_view', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    if (v.ok) FR.list = (await v.json()) || [];
    FR.loaded = true;
    if (FR.visit && !frAcc().some(f => f.id === FR.visit.id)) return frExit();
  } catch (e) {}
  frPublish();
  if (FR.visit) renderAll();
  else frame();
  frRedraw();
}
/* keep your summary up to date (only when it changed, at most every few seconds) */
async function frPublish(name) {
  if (!SB.sess || !Store.ready || !FR.loaded) return;
  const summary = frSummary(),
    body = { user_id: SB.sess.uid, name: name != null ? name : (FR.me && FR.me.name) || (SB.sess.email || '').split('@')[0].slice(0, 24), summary, updated_at: new Date().toISOString() };
  const sig = JSON.stringify([body.name, summary]);
  if (sig === FR.sent && name == null) return;
  for (let i = 0; i < 3; i++) {
    const code = (FR.me && FR.me.code) || frCode();
    try {
      const r = await SB.api('/rest/v1/profiles?on_conflict=user_id', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([Object.assign({ code }, body)]),
      });
      if (r.ok) {
        FR.me = { name: body.name, code };
        FR.sent = sig;
        return true;
      }
      if (r.status !== 409) return false; // 409: that code is taken, try another
    } catch (e) {
      return false;
    }
  }
  return false;
}
const frPublishSoon = () => {
  clearTimeout(FR.timer);
  FR.timer = setTimeout(() => frPublish(), 4000);
};

/* climbers on the mountain (called by frame through SC.extraMarks): the friend you visit, or with the setting on,
   every friend at their share of their own climb (on a skill's mountain: of that skill) */
function frMarks(C, g, ms, off) {
  const TOP = VSUM();
  let o = '';
  const one = (f, alt, big) => {
    const [x, y] = C(g.pt(alt));
    if (off(x, y)) return;
    const col = frCol(f.id),
      r = big ? 10 : 9,
      nm = esc(String(f.name || 'Friend').slice(0, 14));
    o += `<g class="frm${big ? ' big' : ''}" data-k="x:fr:${esc(f.id)}" tabindex="0" role="button" aria-label="${nm}"><title>${nm}</title>${big && !reduced() ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" class="pulse" style="fill:${col}"/>` : ''}<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${col}" stroke="var(--panel)" stroke-width="2.5"/><text x="${x.toFixed(1)}" y="${(y + 3.6).toFixed(1)}" text-anchor="middle" class="frl">${frLetter(f.name)}</text><text x="${(x + r + 5).toFixed(1)}" y="${(y + 4).toFixed(1)}" class="frn">${nm}</text></g>`;
  };
  if (FR.visit) return o;
  /* the name pills of the mountains behind (drawn here, above the zone labels, so they stay readable and clickable) */
  if (FR.pills && FR.pills.length && SC.W) {
    const tx = -((cam.c[0] / GW - 0.5) * SC.W) * 0.14,
      ty = -((cam.c[1] / GH - 0.5) * SC.H) * 0.14 * 0.4;
    for (const q of FR.pills)
      o += `<g class="frmt frp" data-k="x:fv:${esc(q.id)}" tabindex="0" role="button" aria-label="Visit ${q.nm}'s mountain"><title>Visit ${q.nm}'s mountain</title><rect class="frpill" x="${(q.x - q.lw / 2 + tx).toFixed(0)}" y="${(q.y + ty).toFixed(0)}" width="${q.lw.toFixed(0)}" height="24" rx="12" style="fill:var(--panel)" stroke="${q.col}" stroke-width="1.5"/><text x="${(q.x + tx).toFixed(0)}" y="${(q.y + 16 + ty).toFixed(0)}" text-anchor="middle" class="frn">${q.lab}</text></g>`;
  }
  /* zoomed in, their mountains step aside and they climb yours; zoomed out, only with the setting on */
  if (SC.lite || frHid() || (frFar() && !frOn())) return o;
  for (const f of frAcc()) {
    const k = frSkillOf(f);
    /* your only skill is your main mountain: friends climb it at their overall share */
    if (vSkill() && !k && !UI.one) continue;
    one(f, frFrac(f.summary, k) * TOP, false);
  }
  return o;
}

/* the friend you visit, with their mountain outlined in their colour (frame calls it through SC.visitMarks) */
function frVisitMarks(C, g, ms, off) {
  let o = '';
  const one = (f, alt) => {
    const [x, y] = C(g.pt(alt));
    if (off(x, y)) return;
    const col = frCol(f.id),
      nm = esc(String(f.name || 'Friend').slice(0, 14));
    o += `<g class="frm big" data-k="x:fr:${esc(f.id)}" tabindex="0" role="button" aria-label="${nm}"><title>${nm}</title>${!reduced() ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" class="pulse" style="fill:${col}"/>` : ''}<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10" fill="${col}" stroke="var(--panel)" stroke-width="2.5"/><text x="${x.toFixed(1)}" y="${(y + 3.6).toFixed(1)}" text-anchor="middle" class="frl">${frLetter(f.name)}</text>${x > (SC.W || 1e4) - 9 * nm.length - 30 ? `<text x="${(x - 15).toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="frn">${nm}</text>` : `<text x="${(x + 15).toFixed(1)}" y="${(y + 4).toFixed(1)}" class="frn">${nm}</text>`}</g>`;
  };
  const f = FR.visit && frAcc().find(x => x.id === FR.visit.id);
  if (!f) return o;
  /* their mountain outlined in their colour, like the small peak you clicked to come here */
  const fs = [];
  for (let j = 0; j <= 48; j++) fs.push(j / 48);
  const pts = [...fs.map(t => C([g.lx(t), g.y(t)])), ...fs.slice().reverse().map(t => C([g.rx(t), g.y(t)]))].map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '),
    col = frCol(f.id);
  o += `<g class="frout" pointer-events="none"><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="9" stroke-linejoin="round" opacity=".22"/><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2.6" stroke-linejoin="round"/></g>`;
  one(f, vAlt(P()));
  return o;
}
SC.visitMarks = frVisitMarks;
/* full screen, while visiting: their skills with their % (tap one to see that mountain) and when they last climbed */
function frVisitInfo(f) {
  const s = f.summary || {},
    sks = s.skills || [],
    si = FR.visit ? FR.visit.si : -1,
    nm = esc(f.name || 'Friend'),
    ok = c => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#888'),
    all = Math.round(frFrac(s, null) * 100);
  let h =
    sks.length === 1
      ? ''
      : `<button data-vs="-1" aria-pressed="${si < 0}"><span class="ic" style="background:${frCol(f.id)}">${ICONS.peak}</span><span class="t"><b>Whole climb</b><small>${fmt(+s.alt || 0)} m</small></span><em>${all}%</em><span class="pb"><i style="width:${all}%;background:${frCol(f.id)}"></i></span></button>`;
  sks.forEach((k, i) => {
    const p = clamp(+k.p || 0, 0, 100);
    h += `<button data-vs="${i}" aria-pressed="${si === i}">${tile({ col: ok(k.c), icon: String(k.i || '').slice(0, 12), name: String(k.n || '') })}<span class="t"><b>${esc(k.n)}</b><small>${fmt(k.a != null ? +k.a : Math.round((p / 100) * (+k.t || 100)))} of ${fmt(+k.t || 100)} m</small></span><em>${p}%</em><span class="pb"><i style="width:${p}%;background:${ok(k.c)}"></i></span></button>`;
  });
  return `<div class="ffvinfo gl" role="group" aria-label="${nm}'s skills"><p>${sks.length} skill${sks.length === 1 ? '' : 's'} · ${s.last ? `last climbed ${esc(ago(+s.last))}` : 'no climb yet'}</p>${socVisit(f)}<div class="ffvl">${h}</div>${frVisitCamps(sks[si])}</div>`;
}
/* the camps of the skill you look at: what they did and what's left (if they share them) */
function frVisitCamps(k) {
  if (!k) return '';
  if (!Array.isArray(k.cs)) return `<p class="ffvnone">${esc(k.n)}: camps not shared.</p>`;
  const cs = k.cs.filter(c => Array.isArray(c)),
    done = cs.filter(c => c[1]),
    left = cs.filter(c => !c[1]),
    cd = +k.cd || done.length,
    cl = +k.cl || left.length,
    li = (c, cls) => `<li class="${cls}">${esc(String(c[0] || 'Camp'))}</li>`;
  let o = '';
  if (cd > done.length) o += `<li class="more">${cd - done.length} more done</li>`;
  o += done.map(c => li(c, 'ok')).join('');
  o += left.map((c, i) => li(c, i ? 'todo' : 'todo nx')).join('');
  if (cl > left.length) o += `<li class="more">${cl - left.length} more to go</li>`;
  return `<details class="ffvc" ${FR.cOpen ? 'open' : ''}><summary><b>Camps</b><span>${cd} done · ${cl} left</span></summary><ol>${o || '<li class="more">No camps yet</li>'}</ol></details>`;
}
document.addEventListener(
  'toggle',
  e => {
    if (e.target.classList && e.target.classList.contains('ffvc')) FR.cOpen = e.target.open;
  },
  true
);
document.addEventListener('click', e => {
  const b = FR.visit && FF.on && e.target.closest('#ffui [data-vs]');
  if (b) frVisitSkill(+b.dataset.vs);
});

/* friends' mountains behind yours (called by buildBack through SC.extraBack, inside the near far range) */
/* [x as a share of the width, height as a share of the view]: small, far peaks, so they read as background */
const FR_SLOTS = [
  [0.14, 0.26],
  [0.87, 0.24],
  [0.96, 0.18],
  [0.26, 0.19],
  [0.76, 0.17],
  [0.04, 0.17]];
function frBack(W, H) {
  FR.pills = [];
  if (FR.visit || !frFar() || frHid()) return '';
  /* full screen at rest: their mountains stay, faint, with no outline, name or climber (his rule) */
  const quiet = !!SC.lite;
  /* your only skill is your main mountain: every friend stands behind it, not only those with the same skill */
  const fs = frAcc().filter(f => !vSkill() || UI.one || frSkillOf(f)).slice(0, FR_SLOTS.length);
  let o = '';
  fs.forEach((f, i) => {
    const [cx, hh] = FR_SLOTS[i],
      col = frCol(f.id),
      k = frSkillOf(f),
      fr = frFrac(f.summary, k),
      base = H * 0.8,
      top = base - H * hh,
      x0 = W * cx,
      pk = frPeak(x0, base, base - top, col, W, i, quiet),
      left = cx < 0.5,
      /* the climber goes up the outer slope */
      [px, py] = pk.at(fr, left),
      nm = esc(String(f.name || 'Friend').slice(0, 14)),
      pc = Math.round(fr * 100),
      lab = `${nm} · ${pc}%`,
      lw = lab.length * 7 + 20,
      /* keep the pill clear of the zone labels on the left and inside the frame */
      lc = clamp(x0, W >= 700 ? 150 + lw / 2 : lw / 2 + 8, W - lw / 2 - 8);
    if (quiet) {
      o += `<g class="frq" opacity=".5" pointer-events="none">${pk.svg}</g>`;
      return;
    }
    /* the name and % sit above the summit, where the peak shows past your mountain; a wide pill is easy to click */
    o += `<g class="frmt" data-k="x:fv:${esc(f.id)}" tabindex="0" role="button" aria-label="Visit ${nm}'s mountain, ${pc}%"><title>Visit ${nm}'s mountain</title>${pk.svg}<line x1="${x0.toFixed(0)}" y1="${top.toFixed(0)}" x2="${x0.toFixed(0)}" y2="${(top - 16).toFixed(0)}" style="stroke:var(--snow)" stroke-width="1.4"/><polygon points="${R([[x0, top - 16], [x0 + 10, top - 12], [x0, top - 8]])}" fill="${col}"/><circle cx="${px.toFixed(0)}" cy="${py.toFixed(0)}" r="7" fill="${col}" stroke="var(--panel)" stroke-width="2.5"/></g>`;
    FR.pills.push({ id: f.id, nm, lab, lw, x: lc, y: top - 46, col });
  });
  return o;
}
/* a friend's mountain: your mountain's own drawing (same outline, lit and shadow faces, snow cap), scaled down and
   a little slimmer, with an outline in the friend's colour */
function frPeak(x0, base, h, col, W, i, plain) {
  const g = SC.g,
    s = h / g.sp,
    sx = Math.min(s * 0.62, (W * 0.26) / g.hb),
    P = (x, f) => [x0 + (x - g.pX) * sx, base - f * h],
    fs = [];
  for (let k = 0; k <= 60; k++) fs.push(k / 60);
  const spine = f => g.pX + g.hw(f) * (0.16 + 0.07 * Math.sin(f * 9 + 0.5) + 0.03 * Math.sin(f * 23)),
    face = (a, b, from = 0) => {
      const ff = fs.filter(f => f >= from);
      return R([...ff.map(f => P(a(f), f)), ...ff.slice().reverse().map(f => P(b(f), f))]);
    },
    sxu = (u, f) => (u < 0 ? g.pX + (g.lx(f) - g.pX) * -u : g.pX + (g.rx(f) - g.pX) * u),
    sfv = u => 0.7 + 0.045 * Math.abs(Math.sin(u * 7.3 + 1)) - 0.08 * Math.exp(-(((u + 0.5) / 0.05) ** 2)) - 0.09 * Math.exp(-(((u - 0.3) / 0.05) ** 2)),
    sb = [];
  for (let k = 0; k <= 40; k++) {
    const u = 1 - k / 20;
    sb.push(P(sxu(u, sfv(u)), sfv(u)));
  }
  const snow = R([...fs.filter(f => f > sfv(-1)).map(f => P(g.lx(f), f)), ...fs.filter(f => f > sfv(1)).reverse().map(f => P(g.rx(f), f)), ...sb]),
    body = face(g.lx, g.rx),
    shadow = face(spine, g.rx),
    mid = face(f => spine(f) - g.hw(f) * 0.22, spine),
    id = 'frsc' + i,
    tint = c => mixc(c, 'var(--far2)', 18);
  return {
    at: (fr, left) => P(left ? g.lx(fr) : g.rx(fr), fr),
    svg:
      `<polygon points="${body}" style="fill:${tint(mixc('var(--mtn)', 'var(--rim,var(--snow))', 20))}"/>` +
      `<polygon points="${shadow}" style="fill:${tint('var(--shade)')}"/><polygon points="${mid}" style="fill:${tint('var(--mtn)')}" opacity=".55"/>` +
      `<clipPath id="${id}"><polygon points="${snow}"/></clipPath><polygon points="${snow}" style="fill:var(--snow)" opacity=".92"/>` +
      `<g clip-path="url(#${id})"><polygon points="${mid}" style="fill:${mixc('var(--snow)', 'var(--shade)', 14)}"/><polygon points="${shadow}" style="fill:${mixc('var(--snow)', 'var(--shade)', 34)}"/></g>` +
      (plain ? '' : `<polyline points="${R([...fs.map(f => P(g.lx(f), f)), ...fs.slice().reverse().map(f => P(g.rx(f), f))])}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>`),
  };
}
const frBackKey = () =>
  FR.visit ? 'v' : [frHid() ? 'h' : '', frFar() ? (SC.lite ? 2 : 1) : 0, vSkill() ? vSkill().name + (UI.one ? '*' : '') : '', frAcc().map(f => f.id + ':' + Math.round(frFrac(f.summary, frSkillOf(f)) * 100) + ':' + f.name).join(',')].join('|');

/* visiting a friend's mountain */
function frEnter(id) {
  const f = frAcc().find(x => x.id === id);
  if (!f) return;
  const k = frSkillOf(f);
  /* one skill: its mountain is their only mountain (same rule as yours) */
  const sks = f.summary.skills || [];
  FR.visit = { id, si: sks.length === 1 ? 0 : k ? sks.indexOf(k) : -1 };
  FR.prevSel = UI.sel;
  VIEWX.on = {
    get sum() {
      const fr = frAcc().find(x => x.id === FR.visit.id),
        sk2 = fr && FR.visit.si >= 0 && fr.summary.skills[FR.visit.si];
      return fr ? (sk2 ? +sk2.t || 100 : +fr.summary.sum || 1) : 1;
    },
    get alt() {
      const fr = frAcc().find(x => x.id === FR.visit.id),
        sk2 = fr && FR.visit.si >= 0 && fr.summary.skills[FR.visit.si];
      return fr ? (sk2 ? (sk2.a != null ? +sk2.a : ((+sk2.p || 0) / 100) * (+sk2.t || 100)) : +fr.summary.alt || 0) : 0;
    },
    get mood() {
      const fr = frAcc().find(x => x.id === FR.visit.id);
      return fr ? frMood(fr) : null;
    },
    render: frVisitRender,
  };
  document.body.style.setProperty('--fvc', frCol(id));
  UI.focus = null;
  UI.cardMin = false;
  document.body.classList.add('visiting');
  renderAll();
  goTo(cam.mode || 'whole');
  window.scrollTo({ top: 0 });
}
function frExit() {
  FR.visit = null;
  VIEWX.on = null;
  UI.focus = null;
  document.body.classList.remove('visiting');
  document.body.style.removeProperty('--fvc');
  const vb = $('visitbar');
  if (vb) vb.remove();
  renderAll();
  goTo(cam.mode || 'whole');
}
function frVisitSkill(si) {
  if (!FR.visit) return;
  FR.visit.si = si;
  renderAll();
  goTo(cam.mode || 'whole');
}
function frVisitRender() {
  const f = frAcc().find(x => x.id === FR.visit.id);
  if (!f) return frExit();
  const s = f.summary,
    sks = s.skills || [],
    nm = esc(f.name || 'Friend'),
    col = frCol(f.id),
    si = FR.visit.si,
    one = si >= 0 ? sks[si] : null,
    a = vAlt(P()),
    T = VSUM(),
    z = vZone(a),
    pc = Math.round((a / T) * 100),
    ok = c => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#888'),
    tl = k => tile({ col: ok(k.c), icon: String(k.i || '').slice(0, 12), name: String(k.n || '') });
  /* the bar above the numbers */
  let vb = $('visitbar');
  if (!vb) {
    vb = document.createElement('div');
    vb.id = 'visitbar';
    vb.className = 'visit';
    $('stats').before(vb);
  }
  vb.innerHTML = `<span class="frdot" style="background:${col}">${frLetter(f.name)}</span><span class="t">You're visiting <b>${nm}</b>'s mountain.<span class="long"> You see what they share: altitudes, % and camps.</span></span><button class="go" data-fvexit><span class="long">Back to my mountain</span><span class="short">Back</span></button>`;
  /* their skills */
  let h = `<button class="sk" data-vs="-1" aria-pressed="${si < 0}"><span class="ic" style="background:${col}">${ICONS.peak}</span><b>${nm}</b><small>Whole climb · ${Math.round(frFrac(s, null) * 100)}%</small></button>`;
  sks.forEach((k, i) => {
    const p = clamp(+k.p || 0, 0, 100);
    h += `<button class="sk" data-vs="${i}" aria-pressed="${si === i}">${tl(k)}<b>${esc(k.n)}<em>${p}%</em></b><small>${p}% of the route</small><span class="pb"><i style="width:${p}%;background:${ok(k.c)}"></i></span></button>`;
  });
  h += `<div class="sidefoot">${s.last ? `${nm} last climbed ${esc(ago(+s.last))}.` : `${nm} has not climbed yet.`}</div>`;
  $('side').innerHTML = h;
  /* their numbers */
  const sub = `of ${fmt(T)} m${one ? ` on the ${one.n} mountain (${pc}%)` : ` (${pc}%)`}. ${f.name || 'Your friend'} is in the ${ZN[z]}` + (a >= T ? ', at the top.' : '.');
  $('stats').innerHTML = `<div><div class="alt">${fmt(a)}<small>m</small></div><div class="sub">${esc(sub)}</div></div>`;
  /* their card */
  $('card').classList.remove('min');
  $('card').innerHTML = frCard('fr:' + f.id);
  $('route').innerHTML = '';
}
SC.extraPick = k => {
  if (k.startsWith('fv:')) {
    frEnter(k.slice(3));
    return true;
  }
  return false;
};

/* the card a click on a friend's climber opens: only what their summary holds */
const frOk = c => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#888');
function frCard(k, back) {
  const f = k.startsWith('fr:') && FR.list.find(x => x.id === k.slice(3) && x.status === 'accepted' && x.summary);
  if (!f) return '';
  const s = f.summary,
    pct = clamp(Math.round(((+s.alt || 0) / Math.max(1, +s.sum || 1)) * 100), 0, 100),
    sks = s.skills || [],
    vis = FR.visit && FR.visit.id === f.id,
    m = vis ? (FR.visit.si >= 0 ? sks[FR.visit.si] : null) : frSkillOf(f),
    my = m && SK.find(x => frSame(x.name, m.n)),
    mine = m ? (my ? Math.round((skillAlt(P(), my) / skillSum(my)) * 100) + '%' : 'not on your route') : Math.round((shownOf(P()) / SUM) * 100) + '%';
  let h = `<p class="ck">Friend</p><div class="frhead"><span class="frdot big" style="background:${frCol(f.id)}">${frLetter(f.name)}</span><div><h3>${esc(f.name || 'Friend')}</h3><p class="ck">${s.last ? 'Climbed ' + ago(+s.last) : 'No climb yet'}</p></div></div>`;
  if (m) {
    const p = clamp(+m.p || 0, 0, 100);
    h += `<p><b>${p}%</b> of their ${esc(m.n)} route. You: ${mine}.</p><div class="prog" style="--sc:${frOk(m.c)}"><i style="width:${p}%"></i></div>`;
  } else h += `<p><b>${fmt(+s.alt || 0)} m</b>, ${pct}% of their own climb. You: ${mine}.</p><div class="prog" style="--sc:${frCol(f.id)}"><i style="width:${pct}%"></i></div>`;
  if (sks.length)
    h += `<p class="ck" style="margin-top:12px">Their skills</p><div class="frbars">${sks
      .map(x => {
        const p = clamp(+x.p || 0, 0, 100),
          hl = m && x === m;
        return `<div class="frbar${hl ? ' hl' : ''}"><span>${tile({ col: frOk(x.c), icon: String(x.i || '').slice(0, 12), name: String(x.n || '') }, 'sm')}<b>${esc(x.n)}</b><em>${p}%</em></span><div class="prog" style="--sc:${frOk(x.c)}"><i style="width:${p}%"></i></div></div>`;
      })
      .join('')}</div>`;
  h += `<p class="ck" style="margin-top:12px">Friends see only names, altitudes and %. Never camps, steps or showcase.</p><div class="acts">${vis ? `<button class="go" data-a="fvexit">Back to my mountain</button>` : `<button class="go" data-a="fvgo" data-id="${esc(f.id)}">Visit their mountain</button><button class="ghost" data-a="back">Close</button>`}</div><p class="links"><button class="link" data-a="frdel" data-id="${esc(f.id)}">${FR.armed === f.id ? 'Click again to remove' : 'Remove friend'}</button></p>`;
  return h;
}
const frCardAgain = () => (FR.visit ? renderAll() : renderCard());
CARD_ACTIONS.fvgo = (sid, cid, b) => frEnter(b.dataset.id);
CARD_ACTIONS.fvexit = () => frExit();
document.addEventListener('click', e => {
  if (e.target.closest('[data-fvexit]')) frExit();
});
$('side').addEventListener('click', e => {
  const b = FR.visit && e.target.closest('[data-vs]');
  if (b) frVisitSkill(+b.dataset.vs);
});
CARD_ACTIONS.frdel = (sid, cid, b) => {
  const id = b.dataset.id;
  if (FR.armed !== id) {
    FR.armed = id;
    frCardAgain();
    setTimeout(() => {
      if (FR.armed === id) {
        FR.armed = '';
        frCardAgain();
      }
    }, 4500);
    return;
  }
  FR.armed = '';
  const u = encodeURIComponent(id),
    me = encodeURIComponent(SB.sess.uid);
  SB.api(`/rest/v1/friends?or=(and(a.eq.${me},b.eq.${u}),and(a.eq.${u},b.eq.${me}))`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
    .then(() => {
      FR.list = FR.list.filter(x => x.id !== id);
      UI.focus = null;
      if (FR.visit && FR.visit.id === id) frExit();
      else renderAll();
      return frLoad();
    })
    .catch(() => {});
};

SETTINGS_TABS.push({
  id: 'friends',
  label: 'Friends',
  render() {
    const me = FR.me,
      inc = FR.list.filter(f => f.status === 'pending' && f.dir === 'in'),
      out = FR.list.filter(f => f.status === 'pending' && f.dir === 'out'),
      acc = FR.list.filter(f => f.status === 'accepted');
    const skl = s =>
      (s.skills || [])
        .map(k => `<span class="frsk"><i style="background:${/^#[0-9a-f]{6}$/i.test(k.c) ? k.c : '#888'}"></i>${esc(k.n)} ${clamp(+k.p || 0, 0, 100)}%</span>`)
        .join('');
    const row = (f, acts) =>
      `<div class="frrow"><span class="frdot" style="background:${frCol(f.id)}">${frLetter(f.name)}</span><div class="frinfo"><b>${esc(f.name || 'Friend')}</b>${f.summary ? `<small>${fmt(+f.summary.alt || 0)} m · ${f.summary.last ? 'climbed ' + ago(+f.summary.last) : 'no climb yet'}</small><div class="frsks">${skl(f.summary)}</div>` : ''}</div><div class="row">${acts}</div></div>`;
    let body = `<p class="ck" style="margin:0 0 14px">Friends see your name, your altitude, each skill's name and %, and when you last climbed${frShareCamps() ? ', plus the names of your camps and which ones are done' : ''}. Never your steps${SOC.on && socShares() ? '. Your wall too, because you share it' : ' or pictures'}.</p>`;
    body += `<label class="frchk"><input type="checkbox" data-frnc ${frShareCamps() ? 'checked' : ''}> <span>Let friends see my camps</span></label>${socSettings()}`;
    body += `<label class="frchk"><input type="checkbox" data-frc ${frOn() ? 'checked' : ''}> <span>Also show their climbers when zoomed out</span></label><p class="ck" style="margin:-6px 0 14px">Zoomed out, their mountains stand behind yours: click one to visit it. Zoomed in, they climb your mountain instead.</p>`;
    body += `<div class="field"><span>Your name for friends</span><div class="row"><input data-frname value="${esc(me ? me.name : '')}" maxlength="24" placeholder="Your name"><button class="ghost" data-frsavename>Save</button></div></div>`;
    body += `<div class="field"><span>Your friend code</span><div class="row"><b class="frcode" id="frcode">${me ? esc(me.code) : '…'}</b><button class="ghost" data-frcopy ${me ? '' : 'disabled'}>Copy</button><button class="ghost" data-qr ${me ? '' : 'disabled'} aria-expanded="${QRX.open}">${QRX.open ? 'Hide QR' : 'Show as QR'}</button></div>${qrPanel()}<small>Give it to a friend: they type it below on their side.</small></div>`;
    body += `<div class="field"><span>Add a friend</span><form class="row" data-fradd><input data-frcode value="${esc(FR.code)}" maxlength="6" placeholder="Their code" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:.15em;max-width:150px"><button class="go" ${FR.busy ? 'disabled' : ''}>Add</button></form></div>`;
    if (FR.msg) body += `<p class="${FR.msg[0] === '!' ? 'errmsg' : 'okmsg'}">${esc(FR.msg.replace(/^!/, ''))}</p>`;
    if (inc.length) body += `<div class="field"><span>Asking to be your friend</span>${inc.map(f => row(f, `<button class="go" data-fracc="${esc(f.id)}">Accept</button><button class="ghost" data-frdel="${esc(f.id)}">Decline</button>`)).join('')}</div>`;
    body += `<div class="field"><span>Friends</span>${acc.length ? acc.map(f => row(f, `<button class="ghost" data-frvisit="${esc(f.id)}">Visit</button><button class="link" data-frdel="${esc(f.id)}">Remove</button>`)).join('') : `<small>No friends yet. Share your code.</small>`}</div>`;
    if (out.length) body += `<div class="field"><span>Waiting for them to accept</span>${out.map(f => row(f, `<button class="link" data-frdel="${esc(f.id)}">Cancel</button>`)).join('')}</div>`;
    return { body, foot: '' };
  },
  click(b, d) {
    frAct(b, d);
  },
  input(t, d) {
    if ('frnc' in d) {
      putSettings({ frnc: !t.checked });
      frPublish();
      return true;
    }
    if ('frc' in d) {
      putSettings({ frc: t.checked });
      frame();
      return true;
    }
    if ('frcode' in d) FR.code = t.value.toUpperCase();
    return true;
  },
});
/* the add form (in Settings > Friends and in the Friends window) */
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-fradd]');
  if (!f) return;
  e.preventDefault();
  const code = FR.code.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code) || FR.busy) {
    FR.msg = '!A friend code has 6 letters or digits.';
    frRedraw();
    return;
  }
  FR.busy = true;
  frRedraw();
  SB.api('/rest/v1/rpc/add_friend', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ friend_code: code }) })
    .then(r => (r.ok ? r.json() : Promise.reject()))
    .then(
      res => {
        FR.msg = { asked: 'Asked. They see your request in their Friends tab.', accepted: 'You are now friends.', self: '!That is your own code.', not_found: '!No one has that code.' }[res] || '!It did not go through.';
        if (res === 'asked' || res === 'accepted') FR.code = '';
      },
      () => (FR.msg = '!It did not go through. Try again in a moment.')
    )
    .then(() => {
      FR.busy = false;
      return frLoad();
    });
});

/* ---------- actions shared by Settings > Friends and the Friends window ---------- */
function frRedraw() {
  if (MODAL.kind === 'settings' && (MODAL.tab === 'friends' || MODAL.tab === 'account') && !$('modal').hidden) renderModal();
  if (FF.on) {
    ffRender();
    phRender();
  }
  frWinRender();
}
function frAct(b, d) {
  if (d.frvisit) {
    if (!$('modal').hidden) closeModal();
    if (FF.sheet) ffSheet('');
    frEnter(d.frvisit);
    return;
  }
  if (('frcopy' in d || 'frshare' in d) && FR.me) {
    const code = FR.me.code,
      text = `Climb with me on Basecamp: my friend code is ${code}`;
    if ('frshare' in d && navigator.share) {
      navigator.share({ title: 'Basecamp', text, url: location.origin + location.pathname }).catch(() => {});
      return;
    }
    (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(
      () => (b.textContent = 'Copied'),
      () => {}
    );
    return;
  }
  if ('frsavename' in d) {
    const v = ((b.closest('.row') || document).querySelector('[data-frname]').value || '').trim().slice(0, 24);
    frPublish(v).then(ok => {
      FR.msg = ok ? 'Name saved.' : '!It did not go through. Try again in a moment.';
      frRedraw();
    });
    return;
  }
  if (d.fracc) {
    SB.api(`/rest/v1/friends?a=eq.${encodeURIComponent(d.fracc)}&b=eq.${encodeURIComponent(SB.sess.uid)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ status: 'accepted' }),
    })
      .then(() => frLoad())
      .catch(() => {});
    return;
  }
  if (d.frdel) {
    if (!arm('frdel' + d.frdel)) {
      frWinRender();
      setTimeout(frWinRender, 4600);
      return;
    }
    const u = encodeURIComponent(d.frdel),
      me = encodeURIComponent(SB.sess.uid);
    SB.api(`/rest/v1/friends?or=(and(a.eq.${me},b.eq.${u}),and(a.eq.${u},b.eq.${me}))`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
      .then(() => frLoad())
      .catch(() => {});
  }
}

/* ---------- the Friends window: a glass sheet from the dock (full-screen layout) ---------- */
/* a little mountain filled up to how far they climbed, outlined in their colour */
function frMini(f, i) {
  const col = frCol(f.id),
    p = frFrac(f.summary || {}, null),
    id = 'frmg' + i,
    shape = 'M3 40 L15 22 L20 26 L28 6 L36 20 L41 17 L53 40 Z';
  return `<svg class="frmini" viewBox="0 0 56 44" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="${p.toFixed(3)}" stop-color="${col}" stop-opacity=".85"/><stop offset="${p.toFixed(3)}" stop-color="#fff" stop-opacity=".1"/></linearGradient></defs><path d="${shape}" fill="url(#${id})" stroke="${col}" stroke-width="1.8" stroke-linejoin="round"/><path d="M24.6 13.5 L28 6 L31.6 13" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/></svg>`;
}
function frWinHtml() {
  const me = FR.me,
    inc = FR.list.filter(f => f.status === 'pending' && f.dir === 'in'),
    out = FR.list.filter(f => f.status === 'pending' && f.dir === 'out'),
    acc = FR.list.filter(f => f.status === 'accepted').sort((a, b) => ((b.summary || {}).last || 0) - ((a.summary || {}).last || 0));
  const chips = s =>
    (s.skills || [])
      .slice(0, 6)
      .map(k => `<span class="frsk"><i style="background:${/^#[0-9a-f]{6}$/i.test(k.c) ? k.c : '#888'}"></i>${esc(k.n)} ${clamp(+k.p || 0, 0, 100)}%</span>`)
      .join('');
  let o = '';
  if (!FR.loaded) o += `<p class="frw-note">Loading your friends…</p>`;
  if (inc.length)
    o += `<section class="frw-sec"><h3>Asking to be your friend</h3>${inc
      .map(f => `<div class="frw-card"><span class="frdot" style="background:${frCol(f.id)}">${frLetter(f.name)}</span><div class="frinfo"><b>${esc(f.name || 'Friend')}</b></div><div class="frw-acts h"><button class="go" data-fracc="${esc(f.id)}">Accept</button><button class="ghost" data-frdel="${esc(f.id)}">Decline</button></div></div>`)
      .join('')}</section>`;
  if (acc.length)
    o += `<section class="frw-sec">${acc
      .map((f, i) => {
        const s = f.summary || {},
          pc = Math.round(frFrac(s, null) * 100);
        return `<div class="frw-card" style="--fc:${frCol(f.id)}">${frMini(f, i)}<div class="frinfo"><b>${esc(f.name || 'Friend')}</b><small>${fmt(+s.alt || 0)} m · ${pc}% of their climb · ${s.last ? 'climbed ' + ago(+s.last) : 'no climb yet'}</small><div class="frsks">${chips(s)}</div></div><div class="frw-acts"><button class="go" data-frvisit="${esc(f.id)}">Visit</button><button class="link" data-frdel="${esc(f.id)}" aria-label="Remove ${esc(f.name || 'friend')}">${MODAL.armed['frdel' + f.id] ? 'Tap again to remove' : 'Remove'}</button></div></div>`;
      })
      .join('')}</section>`;
  else if (FR.loaded) o += `<div class="frw-empty">${ICONS.peak}<b>Climb with friends</b><small>Share your code. When they add you, their mountain appears next to yours.</small></div>`;
  o += `<section class="frw-sec frw-me"><div class="frw-code"><small>Your friend code</small><b class="frcode">${me ? esc(me.code) : '…'}</b></div><div class="frw-acts"><button class="ghost" data-frcopy ${me ? '' : 'disabled'}>Copy</button>${navigator.share ? `<button class="go" data-frshare ${me ? '' : 'disabled'}>Share</button>` : ''}</div></section>`;
  o += `<section class="frw-sec"><form class="frw-add" data-fradd><input data-frcode value="${esc(FR.code)}" maxlength="6" placeholder="Friend's code" autocapitalize="characters" aria-label="Your friend's code"><button class="go" ${FR.busy ? 'disabled' : ''}>Add</button></form>${FR.msg ? `<p class="${FR.msg[0] === '!' ? 'errmsg' : 'okmsg'}">${esc(FR.msg.replace(/^!/, ''))}</p>` : ''}</section>`;
  if (out.length) o += `<section class="frw-sec"><h3>Waiting for them to accept</h3>${out.map(f => `<div class="frw-card"><span class="frdot" style="background:${frCol(f.id)}">${frLetter(f.name)}</span><div class="frinfo"><b>${esc(f.name || 'Friend')}</b></div><div class="frw-acts"><button class="link" data-frdel="${esc(f.id)}">Cancel</button></div></div>`).join('')}</section>`;
  o += `<details class="frw-sec frw-more"><summary>Your name and what friends see</summary><div class="row"><input data-frname value="${esc(me ? me.name : '')}" maxlength="24" placeholder="Your name" aria-label="Your name for friends"><button class="ghost" data-frsavename>Save</button></div><label class="frchk"><input type="checkbox" data-frc ${frOn() ? 'checked' : ''}> <span>Show their climbers when zoomed out</span></label><small>Friends see your name, your altitude, each skill's name and %, and when you last climbed. ${frShareCamps() ? 'Also your camps and which are done. ' : ''}Never your steps${SOC.on && socShares() ? '. Your wall too, because you share it' : ' or pictures'}.</small></details>`;
  return o;
}
function frWinRender() {
  const w = $('frwin');
  if (!w || FF.sheet !== 'friends') return;
  const open = !!w.querySelector('.frw-more[open]'),
    f = document.activeElement && w.contains(document.activeElement) ? document.activeElement.dataset : null;
  w.innerHTML = frWinHtml();
  if (open) w.querySelector('.frw-more').open = true;
  if (f && 'frcode' in f) {
    const i = w.querySelector('[data-frcode]');
    i.focus();
    i.setSelectionRange(i.value.length, i.value.length);
  }
}
function frWinInit() {
  const w = document.createElement('div');
  w.id = 'frwin';
  w.className = 'frwin';
  $('ffbody').appendChild(w);
  w.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b && !b.disabled && !b.closest('form')) frAct(b, b.dataset);
  });
  w.addEventListener('input', e => {
    const d = e.target.dataset;
    if ('frcode' in d) FR.code = e.target.value.toUpperCase();
  });
  w.addEventListener('change', e => {
    if ('frc' in e.target.dataset) {
      putSettings({ frc: e.target.checked });
      frame();
    }
  });
}
