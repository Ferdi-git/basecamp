/* ---------- Things you move with a finger (web app) ----------
   While the finger is down the panel or the photo is where the finger is: no easing, no redraw. When it lifts, a
   spring takes over at the speed the finger had, and it can be caught again before it lands.
   - spring(): the one release motion everything here uses
   - swipeSpeed(): the speed of the last move, zero when the finger rested before lifting
   - sheets: pull the top of a panel down to close it (phones), web/tour.js has the swipe between mountains
   Opening and closing with a button is CSS (web/look.css, "motion"). */

/* a critically damped spring from x (at speed v, px/s) to `to`; returns { stop } and calls step(x) on every frame */
function spring(x, to, v, step, done, ms) {
  const w = (2 * Math.PI * 1000) / (ms || 380),
    A = x - to,
    B = v + w * A,
    t0 = performance.now();
  let raf = 0;
  const tick = now => {
    const t = Math.max(0, now - t0) / 1000,
      e = Math.exp(-w * t),
      d = (A + B * t) * e;
    if (reduced() || (Math.abs(d) < 0.5 && t > 0.05) || t > 1.5) {
      step(to);
      if (done) done();
      return;
    }
    step(to + d);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return { stop: () => cancelAnimationFrame(raf) };
}
/* keeps the last move of a drag; axis is 'clientX' or 'clientY' */
function swipeSpeed(axis) {
  let p = 0,
    t = 0,
    v = 0;
  return {
    start(e) {
      p = e[axis];
      t = performance.now();
      v = 0;
    },
    move(e) {
      const now = performance.now();
      if (e[axis] === p) return;
      v = ((e[axis] - p) / Math.max(now - t, 8)) * 1000;
      p = e[axis];
      t = now;
    },
    get: () => (performance.now() - t > 50 ? 0 : v),
  };
}

/* ---- pull a panel down to close it ----
   root: listens (stays in the page), head: the part you pull, el: what moves, back(p): the shade behind at share p,
   ok(): false when it must not close now, close(): the panel's own close */
function sheetPull({ root, head, el, back, ok, close }) {
  const D = { id: -1, on: false, x0: 0, y0: 0, from: 0, y: 0, end: 0, spr: null, eat: 0 },
    sp = swipeSpeed('clientY');
  const put = y => {
    D.y = y;
    el.style.translate = `0 ${y.toFixed(1)}px`;
    if (back) back(clamp(1 - y / D.end, 0, 1));
  };
  const clean = () => {
    el.style.translate = el.style.transition = '';
    if (back) back(null);
    D.spr = null;
  };
  root.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button > 0 || innerWidth > 760 || !e.target.closest(head)) return;
    Object.assign(D, { id: e.pointerId, on: false, x0: e.clientX, y0: e.clientY });
    sp.start(e);
    /* caught on its way: it stays where it is on the screen, not where it was going */
    if (D.spr) {
      D.spr.stop();
      D.from = D.y;
      D.on = true;
      root.setPointerCapture(e.pointerId);
    } else D.from = parseFloat((getComputedStyle(el).translate || '').split(' ')[1]) || 0;
  });
  root.addEventListener('pointermove', e => {
    if (e.pointerId !== D.id) return;
    const dy = e.clientY - D.y0;
    if (!D.on) {
      if (Math.abs(dy) < 6 || Math.abs(dy) < Math.abs(e.clientX - D.x0)) return;
      D.on = true;
      D.end = innerHeight - el.getBoundingClientRect().top + D.from + 20;
      D.y0 = e.clientY;
      el.style.transition = 'none';
      root.setPointerCapture(e.pointerId);
      return sp.move(e);
    }
    sp.move(e);
    /* up, or when it may not close: it gives a little and no more */
    const y = D.from + dy;
    put(y < 0 ? y * 0.12 : ok && !ok() ? y * 0.2 : y);
  });
  const end = e => {
    if (e.pointerId !== D.id) return;
    D.id = -1;
    if (!D.on) return;
    D.on = false;
    D.eat = performance.now();
    const v = e.type === 'pointercancel' ? 0 : sp.get(),
      may = !ok || ok(),
      go = e.type !== 'pointercancel' && may && v > -200 && (v > 500 || D.y > Math.min(el.offsetHeight * 0.4, 220));
    if (!may && D.y > 24) ok(true);
    D.spr = spring(D.y, go ? D.end : 0, v, put, () => {
      if (go) close();
      /* it is already off the screen: hide it at once, then give it its own transitions back */
      void el.offsetWidth;
      clean();
    });
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  /* the click that ends a pull is not a tap on the button under it */
  root.addEventListener('click', e => performance.now() - D.eat < 350 && e.isTrusted && (e.stopImmediatePropagation(), e.preventDefault()), true);
}

if (FF.on) {
  sheetPull({ root: $('ffsheet'), head: '#ffhead', el: $('ffsheet'), close: () => ffSheet('') });
  const shade = p => ($('modal').style.background = p == null ? '' : `rgba(4,8,12,${(0.45 * p).toFixed(3)})`);
  sheetPull({
    root: $('sheet'),
    head: '.shead',
    el: $('sheet'),
    back: shade,
    /* camps edited and not saved: the window stays, and says why */
    ok: say => {
      const free = MODAL.kind !== 'settings' || !dirtyDraft();
      if (!free && say) toast('Save or discard your changes first.');
      return free;
    },
    close: closeModal,
  });
  sheetPull({ root: $('wv'), head: '.wvhead', el: $('wv'), close: wallClose });
}
