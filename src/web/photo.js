/* ---------- Photo mountain (web app, full screen; his pick 2026-12-11: the default, the drawn one stays in Look) ----------
   Two views over the drawn scene, which stays underneath:
   - zone: the photo of the zone you are in (or one you opened), an altimeter on the right (the 5 zones, the next
     camps, you; a tap on it opens the whole mountain) and, with the controls, your next camp.
   - whole: a real mountain photo with a route hand-traced along a ridge to the summit (PH_MTS, in 1600-wide image
     coordinates), the zones marked on the route, your next camps, you and your friends. Tap a zone to see it.
   Photos: Unsplash (free licence), src/web/photos, about 100 KB each, loaded only when shown.
   Large screens get a 2400 px version (PH_XL). Your own pictures (settings own, web/ownphoto.js) work like PH_MTS.
   Settings: ph = 'drawn' turns it off, phm = the shared mountain's photo, phs = { skill: photo }. Tests keep the drawn scene (window.__BC_DRAWN). */
/* an app running a version it downloaded (web/update.js) takes the photos from the site: they may be new */
const phFile = n => (window.BC_BASE && window.BC_VER !== window.BC_BASE ? 'https://ferdi-git.github.io/basecamp/' : '') + 'photos/' + n + '.jpg';
const PH_XL = new Set(['forest', 'cliffs', 'glacier', 'storm', 'sierra', 'ama', 'night', 'fuji', 'alps']);
const phOwn = () => ((Store.get('settings') || {}).own || []).filter(o => o && o.k && o.id && Array.isArray(o.path) && o.path.length > 1);
const phSrc = n => {
  const o = String(n).startsWith('own:') && phOwn().find(x => x.k === n);
  return o ? wallSrc(o.id) : phFile(n);
};
/* the photo behind everything: the large version on a computer screen, the light one on phones */
const phBig = n => (innerWidth >= 1000 && NAT_OS !== 'android' ? (PH_XL.has(n) ? phFile(n + '-xl') : n === 'annapurna' ? phFile('storm-xl') : phSrc(n)) : phSrc(n));
const PH = { view: 'zone', zone: -1, sel: -1, key: '', forS: '' };
const PH_ZONES = ['forest', 'cliffs', 'glacier', 'storm', 'summit'];
const PH_MTS = {
  sierra: { name: 'Sierra', w: 1280, h: 854, path: [[900, 762], [980, 702], [1080, 642], [1170, 582], [1222, 522], [1180, 448], [1122, 378], [1052, 312], [982, 256], [902, 224], [826, 170]] },
  ama: { name: 'Himalaya', w: 1280, h: 848, pad: '#2b2a30', path: [[640, 920], [700, 860], [760, 800], [820, 742], [866, 682], [880, 622], [866, 566], [836, 528], [798, 494], [758, 458], [716, 416]] },
  night: { name: 'Night ridge', w: 1280, h: 854, pad: '#0a1420', path: [[560, 990], [580, 905], [600, 825], [612, 752], [602, 692], [596, 642], [624, 604], [662, 582], [704, 558], [744, 534], [780, 520]] },
  /* pad: the colour that continues the photo below its edge, so a low mountain can sit higher on the screen */
  fuji: { name: 'Fuji', w: 1280, h: 853, pad: '#0c4f86', path: [[700, 1015], [760, 975], [830, 940], [905, 905], [960, 868], [985, 825], [960, 785], [925, 750], [890, 715], [836, 682]] },
  annapurna: { name: 'Annapurna', w: 1280, h: 848, pad: '#12262d', path: [[640, 960], [700, 925], [770, 890], [845, 850], [920, 815], [985, 775], [1010, 735], [985, 690], [955, 645], [925, 600], [895, 565], [855, 541]] },
  alps: { name: 'Sea of clouds', w: 1280, h: 853, zoom: 0.62, path: [[650, 562], [592, 546], [542, 522], [506, 497], [472, 470], [442, 445], [425, 415], [415, 385], [405, 355], [392, 325], [378, 297]] },
};
const phOn = () => FF.on && !window.__BC_DRAWN && (Store.get('settings') || {}).ph !== 'drawn';
const phMts = () => Object.assign({}, PH_MTS, Object.fromEntries(phOwn().map(o => [o.k, { name: o.name || 'My mountain', w: o.w, h: o.h, path: o.path, pad: '#120c1a' }])));
/* every mountain has its own photo: the shared one (phm), then one per skill (phs, or the next unused photo) */
function phMtOf(sid) {
  const st = Store.get('settings') || {},
    all = phMts(),
    home = all[st.phm] ? st.phm : 'sierra',
    s = sid && sk(sid);
  if (!s) return home;
  const own = st.phs && st.phs[sid];
  if (all[own]) return own;
  if (SK.length === 1) return home;
  const free = Object.keys(PH_MTS).filter(k => k !== home);
  return free[SK.indexOf(s) % free.length];
}
const phMt = () => {
  if (VIEWX.on && FR.visit) {
    /* a friend's mountain: always the same photo for that friend and skill */
    const ks = Object.keys(PH_MTS);
    return ks[[...FR.visit.id + FR.visit.si].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 5) % ks.length];
  }
  return phMtOf(vSkill() ? vSkill().id : '');
};

/* the route as a smooth line, and the point at a share of its length */
function phTrack(P) {
  const pts = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)],
      p1 = P[i],
      p2 = P[i + 1],
      p3 = P[Math.min(P.length - 1, i + 2)];
    for (let t = 0; t < 1; t += 0.05) {
      const t2 = t * t,
        t3 = t2 * t;
      pts.push([0, 1].map(k => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  pts.push(P[P.length - 1]);
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const at = f => {
    const L = clamp(f, 0, 1) * len[len.length - 1];
    let i = 1;
    while (i < len.length - 1 && len[i] < L) i++;
    const u = (L - len[i - 1]) / (len[i] - len[i - 1] || 1);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u, i];
  };
  return { pts, at };
}
const phD = l => 'M' + l.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' L');

/* your next camps, as altitudes on the climb you look at (none while visiting a friend: they share no camps here) */
function phCamps(a, T) {
  if (VIEWX.on) return [];
  const p = P(),
    one = vSkill(),
    out = [];
  if (one) {
    let acc = a;
    for (const c of one.camps) {
      if (isDone(one.id, c.id, p)) continue;
      acc = Math.min(T, acc + metres(c));
      out.push({ a: acc, n: c.n, k: 'camp:' + one.id + ':' + c.id });
    }
  } else
    for (const s of SK) {
      const i = nextIdx(s.id, p);
      if (i >= 0) out.push({ a: Math.min(T, a + metres(s.camps[i])), n: s.camps[i].n, s, k: 'camp:' + s.id + ':' + s.camps[i].id });
    }
  return out;
}
/* the camp to show in the "Next camp" card */
function phNext() {
  if (VIEWX.on) return null;
  const p = P(),
    list = vSkill() ? [vSkill()] : SK;
  for (const s of list) {
    const i = nextIdx(s.id, p);
    if (i >= 0) return { s, c: s.camps[i] };
  }
  return null;
}
const phBounds = T => PH_ZONES.map((z, i) => (T * i) / 5);

function phMeter(a, T, cs) {
  const y = v => `calc(14px + (100% - 28px) * ${(1 - clamp(v / T, 0, 1)).toFixed(4)})`,
    here = vZone(a),
    b = phBounds(T);
  let o = `<button class="phmeter" data-phv="whole" aria-label="See the whole mountain" title="See the whole mountain"><span class="phtop">${ICONS.peak}${fmt(T)} m</span>`;
  PH_ZONES.forEach((z, i) => {
    const a0 = b[i],
      a1 = i < 4 ? b[i + 1] : T;
    o += `<i class="seg${a >= a0 ? ' on' : ''}" style="top:calc(${y(a1)} + 3px);height:calc((100% - 28px) * ${((a1 - a0) / T).toFixed(4)} - 6px)"></i><span class="zl${i === here ? ' here' : ''}" style="top:${y((a0 + a1) / 2)}">${esc(ZN[i])}</span>`;
  });
  for (const c of cs.slice(0, 40)) o += `<i class="cp" style="top:${y(c.a)}"></i>`;
  o += `<i class="me" style="top:${y(a)}"></i></button>`;
  /* your friends beside the altimeter, at their share of their own climb: tap one to visit their mountain */
  if (!VIEWX.on && !frHid())
    for (const f of frAcc()) {
      const kk = frSkillOf(f);
      if (vSkill() && !kk && !UI.one) continue;
      o += `<button class="phfm" data-phfv="${esc(f.id)}" style="--fc:${frCol(f.id)};top:${y(frFrac(f.summary, kk) * T)}" aria-label="Visit ${esc(f.name || 'Friend')}'s mountain" title="${esc(f.name || 'Friend')}">${frLetter(f.name)}</button>`;
    }
  return o;
}

/* the part of a mountain photo that fits a W x H screen, in 1600-wide image units: summit in the upper part, foot
   above the card at the bottom */
function phWindow(m, W, H) {
  const iw = 1600,
    ih = Math.round((1600 * m.h) / m.w),
    xs = m.path.map(p => p[0]),
    ys = m.path.map(p => p[1]),
    cx = (Math.min(...xs) + Math.max(...xs)) / 2,
    top = Math.min(...ys),
    foot = Math.max(...ys);
  let vh = Math.min(ih, (iw * H) / W);
  if (m.zoom) vh *= m.zoom;
  else if (m.pad) vh = Math.min(vh, Math.max(vh * 0.8, (foot - top) / 0.5));
  const vw = (vh * W) / H,
    vy = m.pad || m.zoom ? Math.max(0, foot - vh * 0.75) : clamp(top - vh * 0.18, 0, ih - vh);
  /* on a phone a little to the right of the altitude, with the whole path inside */
  let vx = cx - vw * (H > W ? 0.57 : 0.5);
  if (H > W) vx = Math.max(vx, Math.max(...xs) - vw * 0.95);
  return { iw, ih, vw, vh, vx: clamp(vx, 0, Math.max(0, iw - vw)), vy };
}
function phWhole(a, T, cs, col) {
  const k0 = phMt(),
    m = phMts()[k0],
    W = innerWidth,
    H = innerHeight,
    { iw, ih, vw, vh, vx, vy } = phWindow(m, W, H),
    pk = m.path[m.path.length - 1];
  const k = vw / W,
    tr = phTrack(m.path),
    b = phBounds(T),
    me = tr.at(a / T);
  const box = `viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" preserveAspectRatio="xMidYMid slice"`,
    img = `<image href="${phBig(k0)}" x="0" y="0" width="${iw}" height="${ih}" preserveAspectRatio="none"/>${m.pad ? `<defs><linearGradient id="phpad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${m.pad}" stop-opacity="0"/><stop offset="1" stop-color="${m.pad}"/></linearGradient></defs><rect x="0" y="${ih - 90}" width="${iw}" height="91" fill="url(#phpad)"/><rect x="0" y="${ih}" width="${iw}" height="600" fill="${m.pad}"/>` : ''}`;
  let g = '';
  PH_ZONES.forEach((z, i) => {
    const [x, y] = tr.at(Math.max(b[i], T * 0.015) / T),
      lf = x > vx + vw * 0.55,
      dim = a < b[i];
    g += `<g class="phz${PH.sel === i ? ' sel' : ''}" data-phz="${i}" role="button" tabindex="0" aria-label="${esc(ZN[i])}">`;
    g += `<circle cx="${x}" cy="${y}" r="${(PH.sel === i ? 7 : 3.5) * k}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${22 * k}" fill="transparent"/>`;
    g += `<text text-anchor="${lf ? 'end' : 'start'}" x="${x + (lf ? -16 : 16) * k}" y="${y + 4 * k}" font-size="${17 * k}" style="stroke-width:${3 * k}px" class="${dim ? 'dim' : ''}">${esc(ZN[i])}${i ? ' ' + fmt(Math.round(b[i])) + ' m' : ''}</text></g>`;
  });
  g += `<path d="${phD(tr.pts)}" fill="none" stroke="rgba(255,255,255,.92)" stroke-width="${3 * k}" stroke-dasharray="${2 * k} ${8 * k}" stroke-linecap="round"/>`;
  g += `<path d="${phD([...tr.pts.slice(0, me[2]), me])}" fill="none" style="stroke:${col}" stroke-width="${4.5 * k}" stroke-linecap="round"/>`;
  for (const c of cs.slice(0, 40)) {
    const [x, y] = tr.at(c.a / T);
    g += `<g class="phc" data-phk="${esc(c.k)}" role="button" tabindex="0" aria-label="${esc(c.n)}"><title>${esc(c.n)}</title><circle cx="${x}" cy="${y}" r="${16 * k}" fill="transparent"/><circle cx="${x}" cy="${y}" r="${5.5 * k}" fill="rgba(255,255,255,.95)" stroke="rgba(0,0,0,.35)" stroke-width="${k}"/></g>`;
  }
  g += `<path d="M${pk[0]},${pk[1] - 2 * k} l0,${-18 * k} l${12 * k},${5 * k} l${-12 * k},${5 * k}" fill="#fff" stroke="#fff" stroke-width="${1.5 * k}"/>`;
  /* friends climb your mountain at their share of their own climb (Friends button in the dock hides them) */
  if (!VIEWX.on && !frHid())
    for (const f of frAcc()) {
      const kk = frSkillOf(f);
      if (vSkill() && !kk && !UI.one) continue;
      const [x, y] = tr.at(frFrac(f.summary, kk));
      g += `<g class="phfr" data-phfv="${esc(f.id)}" role="button" tabindex="0" aria-label="Visit ${esc(f.name || 'Friend')}'s mountain"><circle cx="${x}" cy="${y}" r="${9 * k}" fill="${frCol(f.id)}" stroke="#fff" stroke-width="${2 * k}"/><text x="${x}" y="${y + 3.6 * k}" text-anchor="middle" font-size="${12 * k}" class="frl">${frLetter(f.name)}</text><text x="${x + 13 * k}" y="${y + 4 * k}" font-size="${15 * k}" style="stroke-width:${3 * k}px">${esc(String(f.name || 'Friend').slice(0, 14))}</text></g>`;
    }
  g += `<g class="phme"${VIEWX.on ? '' : ' data-phk="me" role="button" tabindex="0" aria-label="You"'}><circle cx="${me[0]}" cy="${me[1]}" r="${17 * k}" style="fill:${col}" opacity=".3"/><circle cx="${me[0]}" cy="${me[1]}" r="${9 * k}" style="fill:${col}" stroke="#fff" stroke-width="${3 * k}"/></g>`;
  return `<svg class="phsvg phbgs" ${box} aria-hidden="true">${img}</svg>${skyLayers(k0)}<svg class="phsvg" ${box} role="img" aria-label="The whole mountain">${g}</svg>`;
}

/* what the photo view shows for the selected mountain, and the key that says when it must be drawn again.
   sel: another mountain, for the one that slides in under a swipe (web/tour.js) */
function phPage(sel) {
  const keep = UI.sel;
  if (sel) UI.sel = sel;
  try {
    return phPageNow();
  } finally {
    UI.sel = keep;
  }
}
function phRender() {
  const box = $('photo');
  document.body.classList.toggle('photo', phOn() && SK.length > 0);
  if (!box) return;
  if (!phOn() || !SK.length) {
    box.innerHTML = '';
    PH.key = '';
    return;
  }
  const pg = phPage();
  if (pg.key === PH.key) return;
  PH.key = pg.key;
  box.innerHTML = pg.html;
  box.dataset.view = PH.view;
}
function phPageNow() {
  const a = vAlt(P()),
    T = VSUM(),
    here = vZone(a),
    vf = FR.visit && frAcc().find(f => f.id === FR.visit.id),
    col = vf ? frCol(vf.id) : 'var(--acc)',
    cs = phCamps(a, T),
    nx = phNext(),
    key = JSON.stringify([PH.view, PH.zone, PH.sel, a, T, phMt(), !!(Store.get('settings') || {}).liv, vf ? vf.id + FR.visit.si : '', cs.map(c => c.a), nx && nx.c.id, frHid(), frAcc().map(f => f.id + frFrac(f.summary, frSkillOf(f))), innerWidth, innerHeight, UI.sel]);
  const b = phBounds(T);
  let h = '';
  if (PH.view === 'whole') {
    const z = PH.sel >= 0 ? PH.sel : here,
      locked = !vf && b[z] > a,
      zc = cs.filter(c => c.a >= b[z] && c.a < (z < 4 ? b[z + 1] : T + 1)).length,
      who = vf ? esc(vf.name || 'Your friend') + ' is' : 'You are';
    h += phWhole(a, T, cs, col);
    h += `<div class="phcard gl"><img src="${phSrc(PH_ZONES[z])}" alt="" class="${locked ? 'lock' : ''}"><div><b>${PH.sel >= 0 && z !== here ? esc(ZN[z]) : `${who} in the ${esc(ZN[here])}`}</b><small>${
      PH.sel >= 0 && z !== here ? `${fmt(Math.round(b[z]))} – ${fmt(Math.round(z < 4 ? b[z + 1] : T))} m${zc ? ` · ${zc} camp${zc > 1 ? 's' : ''}` : ''}` : `${fmt(a)} m · ${Math.round((a / T) * 100)}%${nx ? ' · next camp ' + esc(nx.c.n) : ''}`
    }</small>${locked ? `<span class="phlk">${fmt(Math.round(b[z] - a))} m to go</span>` : `<button class="phgo" data-phopen="${z}">Open the ${esc(ZN[z])}</button>`}</div></div>`;
  } else {
    const z = PH.zone >= 0 ? PH.zone : here,
      locked = !vf && b[z] > a;
    h += `<img class="phbg${locked ? ' lock' : ''}" src="${phBig(PH_ZONES[z])}" style="background-image:url(${phSrc(PH_ZONES[z])})" alt="${esc(ZN[z])}">${skyLayers(PH_ZONES[z], z)}<div class="phshade"></div>`;
    if (locked) h += `<div class="phlock"><b>${esc(ZN[z])}</b><span>From ${fmt(Math.round(b[z]))} m · ${fmt(Math.round(b[z] - a))} m to go</span></div>`;
    h += phMeter(a, T, cs);
    if (nx) h += `<div class="phnext" style="--c:${nx.s.col}" data-phk="camp:${esc(nx.s.id)}:${esc(nx.c.id)}" role="button" tabindex="0"><p>Next camp${SK.length > 1 ? ' in ' + esc(nx.s.name) : ''}</p><b>${esc(nx.c.n)}</b><small>+${fmt(metres(nx.c))} m</small></div>`;
  }
  return { key, html: h };
}

/* Look: photo or drawn, and which mountain */
SC.lookExtra = () => {
  const on = (Store.get('settings') || {}).ph !== 'drawn';
  return `<div class="field"><span>Mountain</span><div class="row"><div class="seg"><button data-ph="photo" aria-pressed="${on}">Photo</button><button data-ph="drawn" aria-pressed="${!on}">Drawn</button></div></div><small>Photo: a real photo for each zone, and a real mountain for the whole climb. Drawn: the illustrated mountain.</small></div>${
    on
      ? `<div class="field"><span>Photo of each mountain</span>${
          SK.length > 1
            ? `<div class="seg" role="group" aria-label="Which mountain">${[{ id: '', name: 'Basecamp' }]
                .concat(SK)
                .map(s => `<button data-phfor="${esc(s.id)}" aria-pressed="${PH.forS === s.id}">${esc(s.name)}</button>`)
                .join('')}</div>`
            : ''
        }<div class="phpick">${Object.entries(phMts())
          .map(([k, m]) => `<button data-phm="${esc(k)}" aria-pressed="${phMtOf(PH.forS) === k}" style="background-image:url('${esc(phSrc(k))}')"><span>${esc(m.name)}</span></button>`)
          .join('')}<button class="phadd" data-ownadd ${SHOWX.ns ? '' : 'disabled'}><b aria-hidden="true">+</b><span>Your own photo</span></button></div>${String(phMtOf(PH.forS)).startsWith('own:') ? `<div class="row"><button class="ghost" data-ownedit="${esc(phMtOf(PH.forS))}">Draw the path again</button><button class="link" data-owndel="${esc(phMtOf(PH.forS))}">Remove this photo</button></div>` : ''}<small>Each photo has its own route to the summit. Photos: Unsplash.</small></div>${skySettings()}`
      : ''
  }`;
};

function phSetMt(sid, k) {
  if (sid && SK.length > 1) putSettings({ phs: Object.assign({}, (Store.get('settings') || {}).phs, { [sid]: k }) });
  else putSettings({ phm: k });
}

function phInit() {
  if (!FF.on || $('photo')) return;
  const box = document.createElement('div');
  box.id = 'photo';
  document.body.appendChild(box);
  box.addEventListener('click', e => {
    const v = e.target.closest('[data-phv]');
    if (v) {
      PH.view = v.dataset.phv;
      PH.sel = -1;
      return phRender();
    }
    const o = e.target.closest('[data-phopen]');
    if (o) {
      PH.view = 'zone';
      PH.zone = +o.dataset.phopen === vZone(vAlt(P())) ? -1 : +o.dataset.phopen;
      PH.sel = -1;
      return phRender();
    }
    const z = e.target.closest('[data-phz]');
    if (z) {
      PH.sel = +z.dataset.phz === PH.sel ? -1 : +z.dataset.phz;
      return phRender();
    }
    const f = e.target.closest('[data-phfv]');
    if (f) return frEnter(f.dataset.phfv);
    const c = e.target.closest('[data-phk]');
    if (c) {
      pick(c.dataset.phk);
      return setTimeout(() => ffSheet('next'));
    }
    if (e.target.closest('.phcard')) return;
    /* anywhere else: show or hide the controls, as a tap on the drawn mountain does; a tap on another zone's photo
       goes back to yours */
    if (PH.view === 'zone' && PH.zone >= 0) {
      PH.zone = -1;
      return phRender();
    }
    ffShow(!FF.show);
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('#modal [data-ph], #modal [data-phm], #modal [data-phfor]');
    if (!b) return;
    if (b.dataset.ph) putSettings({ ph: b.dataset.ph });
    if (b.dataset.phfor != null) {
      PH.forS = b.dataset.phfor;
      return renderModal();
    }
    if (b.dataset.phm) phSetMt(PH.forS, b.dataset.phm);
    PH.view = 'zone';
    PH.zone = PH.sel = -1;
    renderModal();
    phRender();
  });
  /* the Mountain button in the dock brings you back to your own zone */
  document.addEventListener(
    'click',
    e => {
      if (e.target.closest('[data-ffd=mtn]')) {
        PH.view = 'zone';
        PH.zone = PH.sel = -1;
        setTimeout(phRender);
      }
    },
    true
  );
  /* the confetti and the "new camp" moment live in the drawn stage, under the photo: lift them to the page */
  for (const id of ['burst', 'moment']) document.body.appendChild($(id));
  SC.burstPt = alt => {
    if (!phOn()) return null;
    const el = PH.view === 'whole' ? document.querySelector('#photo .phme circle:last-child') : document.querySelector('#photo .phmeter .me'),
      r = el && el.getBoundingClientRect();
    return r && r.width ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 2];
  };
  /* Settings > Look > "Preview a zone's atmosphere": in the photo view, the zone's photo */
  document.addEventListener(
    'click',
    e => {
      const b = phOn() && e.target.closest('#modal [data-prevz]');
      if (b) {
        PH.view = 'zone';
        PH.zone = +b.dataset.prevz === vZone(vAlt(P())) ? -1 : +b.dataset.prevz;
        PH.sel = -1;
        setTimeout(phRender);
      }
    },
    true
  );
  new MutationObserver(phRender).observe($('stats'), { childList: true, subtree: true, characterData: true });
  addEventListener('resize', phRender);
  phRender();
}
phInit();
