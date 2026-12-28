/* ---------- Full screen first (web app) ----------
   The mountain fills the screen and shows only the route, you and the summit flag (SC.lite in scene/frame.js).
   A tap on the mountain brings the glass controls over it: the skill at the top, your altitude, friends'
   mountains and camps, and a dock at the bottom (Mountain, Route, the round +, Friends, Wall); Settings is the
   round button at the top right. They fade
   again after a few quiet seconds. Panels open as one glass sheet from the bottom; the skills list, the camp card,
   the route and "I just did…" are the page's own elements moved into it, so they keep all their behaviour.
   It is the web app's only layout (the classic page was removed from Settings on 2026-12-10). */
const FF = {
  /* always on: the classic page is no longer offered in the web app (his choice, 2026-12-10) */
  /* (the browser tests can still ask for the classic page, to keep checking the shared panels) */
  on: (() => {
    try {
      return !(window.__BC_TEST && localStorage.getItem('basecamp:layout') === 'classic');
    } catch (e) {
      return true;
    }
  })(),
  show: false,
  sheet: '',
  timer: 0,
  idle: 0,
  moved: 0,
  cam: false,
  key: '',
};
const FFI = {
  route:
    '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M7 5h10M7 10h10M7 15h10"/><circle cx="3.5" cy="5" r=".6" fill="currentColor"/><circle cx="3.5" cy="10" r=".6" fill="currentColor"/><circle cx="3.5" cy="15" r=".6" fill="currentColor"/></svg>',
  friends:
    '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="7.5" cy="7" r="3"/><path d="M2 17c.6-3 2.8-4.5 5.5-4.5S12.4 14 13 17"/><circle cx="14" cy="6" r="2.3"/><path d="M14 11c2.2 0 3.6 1.4 4 4"/></svg>',
  /* symmetric around the centre (the old one sat 0.7 px high in its circle) */
  find: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5"/><path d="m12.6 12.6 4 4"/></svg>',
  gear: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M8.72 2.31L11.28 2.31L11.45 4.18L13.09 4.86L14.54 3.65L16.35 5.46L15.14 6.91L15.82 8.55L17.69 8.72L17.69 11.28L15.82 11.45L15.14 13.09L16.35 14.54L14.54 16.35L13.09 15.14L11.45 15.82L11.28 17.69L8.72 17.69L8.55 15.82L6.91 15.14L5.46 16.35L3.65 14.54L4.86 13.09L4.18 11.45L2.31 11.28L2.31 8.72L4.18 8.55L4.86 6.91L3.65 5.46L5.46 3.65L6.91 4.86L8.55 4.18Z"/><circle cx="10" cy="10" r="2.6"/></svg>',
  down: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg>',
  back: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m12 4-6 6 6 6"/></svg>',
};
/* quiet time before the controls fade and the view recentres (his rule: the same, 10 s) */
const FF_WAIT = 10000;
const FF_TITLES = { skills: 'Mountains', did: 'I just did…', friends: 'Friends', find: 'Search', you: 'Your climb' };

/* the camera: the whole mountain; a phone held upright gets closer so the mountain fills the screen, while
   friends' mountains (shown up to 1.6 times the whole-mountain zoom) stay in view */
function ffTarget() {
  if (SC.H > SC.W * 1.15) {
    const g = SC.g,
      t = target('whole');
    return { k: Math.max(0.45, t.k * 1.47), c: [g.pX, (g.pY + g.bY) / 2 - (g.bY - g.pY) * 0.1] };
  }
  return target('whole');
}
function ffCam(anim) {
  if (!SC.W || !SC.g) return;
  const t = ffTarget();
  cancelAnimationFrame(SC.anim);
  setMode('whole');
  if (!anim || reduced()) {
    cam.k = t.k;
    cam.c = t.c;
    clampCam();
    return frame();
  }
  const k0 = cam.k,
    c0 = cam.c.slice(),
    t0 = performance.now(),
    step = now => {
      const p = Math.min(1, (now - t0) / (anim > 1 ? anim : 900)),
        e = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2;
      cam.k = k0 * Math.pow(t.k / k0, e);
      cam.c = [c0[0] + (t.c[0] - c0[0]) * e, c0[1] + (t.c[1] - c0[1]) * e];
      frame();
      if (p < 1) SC.anim = requestAnimationFrame(step);
    };
  SC.anim = requestAnimationFrame(step);
}
/* left alone for 10 seconds, the view glides back to the middle of the mountain */
function ffIdle() {
  clearTimeout(FF.idle);
  FF.idle = setTimeout(() => {
    if (FF.sheet || WALL.open || !$('modal').hidden) return ffIdle();
    if (SC.drag || SC.ptrs.size) {
      /* a finger still down and moving: wait; a pointer the browser forgot to release: drop it */
      if (performance.now() - FF.moved < 5000) return ffIdle();
      SC.ptrs.clear();
      SC.pinch = SC.drag = null;
    }
    const t = ffTarget();
    if (Math.abs(cam.k / t.k - 1) > 0.02 || Math.hypot(cam.c[0] - t.c[0], cam.c[1] - t.c[1]) > 4) ffCam(1600);
  }, window.__BC_IDLE || FF_WAIT);
}

function ffShow(on) {
  if (on) ffPoke();
  if (FF.show === on) return;
  FF.show = on;
  document.body.classList.toggle('ffon', on);
  ffFade(on);
  if (on) {
    try {
      localStorage.setItem('basecamp:fftap', '1');
    } catch (e) {}
  } else ffSheet('');
  ffRender();
  frame();
  if (on) wideShow();
}
/* the camps, zones and obstacles ease out (slowly, going to rest) and back in (quickly, on a touch) */
function ffFade(on) {
  cancelAnimationFrame(FF.fadeRaf);
  const to = on ? 1 : 0,
    from = SC.lite ? 0 : SC.fade == null ? 1 : SC.fade,
    ms = reduced() ? 0 : on ? 350 : 900,
    t0 = performance.now();
  SC.lite = false;
  const step = now => {
    const p = ms ? Math.min(1, (now - t0) / ms) : 1,
      e = 1 - (1 - p) ** 3;
    SC.fade = from + (to - from) * e;
    if (p >= 1) {
      SC.fade = null;
      SC.lite = !on;
    }
    frame();
    if (p < 1) FF.fadeRaf = requestAnimationFrame(step);
  };
  if (!ms) return step(t0);
  SC.fade = from;
  FF.fadeRaf = requestAnimationFrame(step);
}
/* the controls fade after 10 quiet seconds, unless a sheet or a window is open */
function ffPoke() {
  clearTimeout(FF.timer);
  FF.timer = setTimeout(() => {
    /* on a wide screen the route at the left goes with the controls */
    if ((FF.sheet && !(FF.sheet === 'route' && document.body.classList.contains('wide'))) || WALL.open || !$('modal').hidden || $('moment').hidden === false || $('tour')) return ffPoke();
    ffShow(false);
  }, FF_WAIT);
}

function ffSheet(k) {
  const prev = FF.sheet;
  if (prev === k) return;
  if (prev === 'did' && DID.open) didClose();
  if (prev === 'next' && UI.focus && k !== 'next') {
    UI.focus = null;
    renderAll();
  }
  FF.sheet = k;
  const sh = $('ffsheet');
  /* closing: it keeps what it shows and its size while it leaves (web/look.css) */
  sh.style.height = k || sh.hidden ? '' : sh.offsetHeight + 'px';
  if (k) sh.dataset.k = k;
  sh.hidden = !k;
  document.body.classList.toggle('ffsheet', !!k);
  /* the form first: showing the controls redraws, and a "did" sheet without its form closes */
  if (k === 'did' && !DID.open) didOpen(false);
  if (k) ffShow(true);
  if (k === 'next') {
    UI.cardMin = false;
    renderCard();
  } else if (k === 'friends') {
    FR.msg = '';
    frWinRender();
    frLoad();
  } else if (k === 'you') youRender();
  else if (k === 'find') {
    findRender();
    setTimeout(() => FF.sheet === 'find' && $('find').querySelector('input').focus({ preventScroll: true }), 60);
  }
  if (k) ffHead();
  ffRender();
  if (k) $('ffbody').scrollTop = 0;
}
function ffHead() {
  const k = FF.sheet,
    /* one route view (his rule: no "Next camps" tab); a camp's card has a way back to it */
    tabs =
      k === 'next'
        ? `<button class="ffback" data-ffsheet="route" aria-label="Back to the route">&lsaquo; Route</button>`
        : k === 'route' && vSkill() && !VIEWX.on
          ? `<h2>${esc(vSkill().name)}</h2><div class="seg ffseg" role="group" aria-label="Show the route as"><button data-tree="0" aria-pressed="${!TREE.on}">List</button><button data-tree="1" aria-pressed="${TREE.on}">Tree</button></div>`
        : `<h2>${esc(k === 'route' ? (vSkill() ? vSkill().name + ' route' : 'Route') : FF_TITLES[k] || '')}</h2>`;
  $('ffhead').innerHTML = `<span class="ffgrab" aria-hidden="true"></span>${tabs}${k === 'route' || k === 'skills' || k === 'next' ? `<button class="ffx fffind" data-ffsheet="find" aria-label="Search">${FFI.find}</button>` : ''}<button class="ffx" data-ffclose aria-label="Close">&times;</button>`;
}

function ffRender() {
  if (!FF.on || !SK.length) return;
  const p = P(),
    a = vAlt(p),
    T = VSUM(),
    one = vSkill(),
    vf = FR.visit && frAcc().find(f => f.id === FR.visit.id),
    sel = UI.sel,
    key = [a, T, sel, vf ? vf.id + ':' + FR.visit.si + ':' + JSON.stringify(vf.summary) : '', FF.show, FF.sheet, frHid(), FR.list.filter(f => f.status === 'pending' && f.dir === 'in').length, SK.map(s => s.id + s.name + s.col).join()].join('|');
  if (!FF.sheet && DID.open) didClose();
  if (FF.sheet === 'did' && !DID.open) ffSheet('');
  if (key === FF.key) return;
  FF.key = key;
  if (FF.sheet === 'route') ffHead();
  const cap = vf
    ? `<button class="ffcap gl" data-fvexit aria-label="Back to my mountain">${FFI.back}<span class="frdot" style="background:${frCol(vf.id)}">${frLetter(vf.name)}</span><span class="ffvis"><small>Visiting</small><b>${esc(vf.name || 'Friend')}'s mountain</b></span></button>`
    : `<button class="ffcap gl" data-ffsheet="skills" aria-label="Choose a mountain">${tile(one || null)}<b>${esc(one ? one.name : 'Basecamp')}</b>${FFI.down}</button>`;
  const rail = vf
    ? frVisitInfo(vf)
    : `<div class="ffrail gl" role="group" aria-label="Mountains">${[null]
        .concat(SK)
        .map(s => {
          const id = s ? s.id : 'all';
          return `<button data-s="${esc(id)}" aria-pressed="${sel === id}" title="${esc(s ? s.name : 'Basecamp, all skills')}" aria-label="${esc(s ? s.name : 'Basecamp, all skills')}">${tile(s)}</button>`;
        })
        .join('')}</div>`;
  const inc = FR.list.filter(f => f.status === 'pending' && f.dir === 'in').length;
  $('ffui').innerHTML =
    `<div class="fftop">${cap}</div>` +
    `<${vf ? 'div' : 'button data-ffsheet="you" aria-label="Your climb: profile, days and patches"'} class="ffalt"><b>${fmt(a)}<small>m</small></b><span>of ${fmt(T)} m, ${ZN[vZone(a)]}</span></${vf ? 'div' : 'button'}>` +
    rail +
    `<nav class="ffdock gl" aria-label="Basecamp">` +
    `<button data-ffd="mtn" aria-current="${sel === 'all' && !vf && !FF.sheet}">${ICONS.peak}<span>Mountain</span></button>` +
    `<button data-ffd="route" aria-current="${FF.sheet === 'next' || FF.sheet === 'route'}">${FFI.route}<span>Route</span></button>` +
    `<button class="ffplus" data-ffd="did" aria-label="I just did something: add it as a cleared camp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5v15M4.5 12h15" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>` +
    `<button data-ffd="friends" class="fftog" aria-pressed="${!frHid()}" aria-label="${frHid() ? 'Show' : 'Hide'} your friends' mountains">${FFI.friends}<span>Friends</span></button>` +
    `<button data-ffd="wall">${SHI.pic}<span>Wall</span></button></nav>` +
    `<button class="ffgear gl" data-ffd="gear" aria-label="Settings${inc ? `, ${inc} friend request${inc > 1 ? 's' : ''}` : ''}" title="Settings">${FFI.gear}${inc ? '<i class="ffdot"></i>' : ''}</button>`;
  let seen = '1';
  try {
    seen = localStorage.getItem('basecamp:fftap');
  } catch (e) {}
  /* at rest: the height, big enough for a screenshot, with the zone and how far up the climb is */
  const nm = vf ? `${esc(vf.name || 'Friend')}'s mountain` : one ? esc(one.name) : '';
  $('ffmini').innerHTML =
    `<b>${fmt(a)}<small>m</small></b><span>${nm ? nm + ', ' : ''}${ZN[vZone(a)]}, ${Math.round((a / T) * 100)}% of ${fmt(T)} m</span>` +
    (seen ? '' : '<em>Tap the mountain</em>');
}

UI.ff = FF.on;
/* the zones on the mountain itself (scene/frame.js calls this instead of its full-width lines): every other zone a
   little lighter, a thin line where one ends, and its name and starting height in a pill by the left flank; the
   pill of the zone you are in is outlined */
function ffZones(C, g, W, H, TOP) {
  const P2 = q => q[0].toFixed(1) + ',' + q[1].toFixed(1),
    here = vZone(vAlt(P())),
    far = frFar();
  let o = '<g class="ffz" pointer-events="none">';
  for (let i = 0; i < 5; i++) {
    const f1 = Math.max(0, i / 5),
      f2 = (i + 1) / 5,
      fs = [];
    for (let j = 0; j <= 10; j++) fs.push(f1 + ((f2 - f1) * j) / 10);
    if (i % 2)
      o += `<polygon points="${fs.map(f => P2(C([g.lx(f), g.y(f)]))).join(' ')} ${fs
        .slice()
        .reverse()
        .map(f => P2(C([g.rx(f), g.y(f)])))
        .join(' ')}" fill="#fff" opacity=".07"/>`;
    if (i > 0) {
      const a = C([g.lx(f1), g.y(f1)]),
        b = C([g.rx(f1), g.y(f1)]);
      o += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#fff" stroke-opacity=".38" stroke-width="1.2" stroke-dasharray="5 4"/>`;
    }
    /* a small tag pinned on the mountain, just above the line where the zone starts, inside the left flank;
       zoomed out (where friends' mountains show) only the lines stay, the tags would crowd the view */
    if (far) continue;
    const fb = i ? f1 : 0.03,
      [lx, ly0] = C([g.lx(fb), g.y(fb)]),
      lab = `${(W < 520 ? ZS : ZN)[i]} · ${fmt((TOP * i) / 5)} m`,
      w = lab.length * 5 + 12,
      ly = ly0 - 11;
    let x = Math.max(lx + 10, 6);
    if (ly < 60 || ly > H - 30 || x > W - w - 6) continue;
    /* step aside from a friend's name pill (same parallax as in friends.js) */
    const tx = -((cam.c[0] / GW - 0.5) * W) * 0.14,
      ty = -((cam.c[1] / GH - 0.5) * H) * 0.14 * 0.4;
    for (const q of FR.pills || []) {
      const px = q.x - q.lw / 2 + tx,
        py = q.y + ty;
      if (x < px + q.lw + 4 && x + w > px - 4 && ly - 8 < py + 28 && ly + 8 > py - 4) x = px + q.lw + 6;
    }
    o += `<g class="ffzl${i === here ? ' on' : ''}"><rect x="${x.toFixed(0)}" y="${(ly - 7.5).toFixed(0)}" width="${w.toFixed(0)}" height="15" rx="7.5"/><text x="${(x + w / 2).toFixed(0)}" y="${(ly + 3).toFixed(0)}" text-anchor="middle">${esc(lab)}</text></g>`;
  }
  return o + '</g>';
}

if (FF.on) {
  SC.zoneDraw = ffZones;
  /* on a phone held upright the height sits top centre: the sun (or moon) moves right and lower, clear of it */
  SC.sunAt = (W, H) => (H > W * 1.15 ? [W * 0.76, H * 0.255] : null);
  if (SC.W) buildBack();
  document.body.classList.add('ff');
  SC.lite = true;
  UI.cardMin = false;
  /* the overlay, the corner altitude and the sheet */
  const mk = (id, cls) => {
    const d = document.createElement('div');
    d.id = id;
    if (cls) d.className = cls;
    document.body.appendChild(d);
    return d;
  };
  mk('ffui');
  mk('ffmini');
  const sh = mk('ffsheet', 'gl');
  sh.hidden = true;
  sh.setAttribute('role', 'dialog');
  sh.setAttribute('aria-label', 'Panel');
  sh.innerHTML = '<div id="ffhead"></div><div id="ffbody"></div>';
  renderDid();
  for (const id of ['side', 'card', 'route', 'did']) $('ffbody').appendChild($(id));
  frWinInit();

  /* a tap on the mountain shows or hides the controls; a tap on a camp, an obstacle or you opens its card */
  $('fig').addEventListener(
    'click',
    e => {
      if (SC.moved) return;
      const t = e.target.closest('[data-k]');
      if (!t) return ffShow(!FF.show);
      const k = t.dataset.k;
      if (k.startsWith('x:fv:')) return;
      setTimeout(() => ffSheet('next'));
    },
    true
  );
  for (const ev of ['pointerdown', 'wheel', 'keydown']) document.addEventListener(ev, () => FF.show && ffPoke(), { capture: true, passive: true });
  for (const ev of ['pointerdown', 'wheel', 'keydown']) document.addEventListener(ev, ffIdle, { capture: true, passive: true });
  document.addEventListener('pointermove', e => e.buttons && (FF.moved = performance.now()), { capture: true, passive: true });
  /* back in the app after a while (phone app left in the background): start from the middle again */
  let away = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) away = Date.now();
    else if (away && Date.now() - away > FF_WAIT && !FF.sheet && !WALL.open && $('modal').hidden) ffCam();
    if (!document.hidden) ffIdle();
  });
  ffIdle();
  document.addEventListener('click', e => {
    const tr = e.target.closest('[data-tree]');
    if (tr) {
      TREE.on = tr.dataset.tree === '1';
      renderRoute();
      return ffHead();
    }
    /* a camp opened from the route shows its card */
    if (FF.sheet === 'route' && e.target.closest('[data-open]')) setTimeout(() => ffSheet('next'));
    const s = e.target.closest('[data-ffsheet]');
    if (s) {
      const k = s.dataset.ffsheet;
      return ffSheet(FF.sheet === k && k === 'skills' ? '' : k);
    }
    if (e.target.closest('[data-ffclose]')) return ffSheet('');
    const d = e.target.closest('[data-ffd]');
    if (d) {
      const v = d.dataset.ffd;
      if (v === 'mtn') {
        if (FR.visit) frExit();
        if (UI.sel !== 'all') selectSkill('all');
        ffSheet('');
        ffCam();
      } else if (v === 'route') ffSheet(FF.sheet === 'next' || FF.sheet === 'route' ? '' : 'route');
      else if (v === 'did') ffSheet(FF.sheet === 'did' ? '' : 'did');
      else if (v === 'friends') {
        const hid = !frHid();
        putSettings({ frh: hid });
        frame();
        ffRender();
        if (typeof phRender === 'function') phRender();
        toast(hid ? 'Friends hidden. Tap Friends again to show them.' : 'Friends are back. Add or manage friends in Settings, Account.');
      }
      else if (v === 'gear') openModal('settings');
      else if (v === 'wall') {
        ffSheet('');
        wallOpen();
      }
      return;
    }
    const r = e.target.closest('.ffrail [data-s]');
    if (r) {
      selectSkill(r.dataset.s);
      ffCam();
    }
  });
  /* choosing a mountain in the sheet closes it and frames the new mountain */
  $('side').addEventListener('click', e => {
    if (e.target.closest('.sk')) {
      ffSheet('');
      setTimeout(ffCam);
    }
  });
  $('ffsheet').addEventListener('click', e => {
    if (e.target.closest('[data-didx]')) setTimeout(() => ffSheet(''));
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('modal').hidden) {
      if ($('tour')) $('tour').remove();
      else if (FF.sheet) ffSheet('');
      else if (FF.show) ffShow(false);
    }
  });
  /* the page re-renders its numbers after every change: follow it, and frame the mountain once data is there */
  new MutationObserver(() => {
    ffRender();
    if (!FF.cam && SC.W && SK.length) {
      FF.cam = true;
      ffCam();
    }
  }).observe($('stats'), { childList: true, subtree: true, characterData: true });
  let rw = innerWidth > innerHeight;
  addEventListener('resize', () => {
    const w = innerWidth > innerHeight;
    if (w !== rw) {
      rw = w;
      setTimeout(ffCam, 120);
    }
  });
  ffRender();
}
