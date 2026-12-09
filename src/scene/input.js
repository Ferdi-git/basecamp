/* ---------- Pointer, wheel, pinch and keys ---------- */
function bindScene() {
  const svg = svgEl();
  const pos = e => {
    const r = svg.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  svg.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    SC.ptrs.set(e.pointerId, pos(e));
    if (SC.ptrs.size === 2) {
      const [a, b] = [...SC.ptrs.values()];
      SC.pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: cam.k };
      SC.drag = null;
      return;
    }
    if (e.target.closest('[data-k]')) return;
    SC.drag = { x: e.clientX, y: e.clientY, c: cam.c.slice() };
    SC.moved = false;
    try {
      svg.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  svg.addEventListener('pointermove', e => {
    if (!SC.ptrs.has(e.pointerId)) return;
    SC.ptrs.set(e.pointerId, pos(e));
    if (SC.pinch && SC.ptrs.size === 2) {
      const [a, b] = [...SC.ptrs.values()],
        d = Math.hypot(a[0] - b[0], a[1] - b[1]),
        m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const f = (SC.pinch.k * d) / SC.pinch.d / cam.k;
      SC.moved = true;
      zoomAt(m, f);
      return;
    }
    if (!SC.drag) return;
    const mx = e.clientX - SC.drag.x,
      my = e.clientY - SC.drag.y;
    if (Math.abs(mx) + Math.abs(my) > 4) {
      if (!SC.moved) {
        SC.moved = true;
        svg.classList.add('dragging');
        if (cam.mode) setMode(null);
      }
    }
    if (!SC.moved) return;
    const ks = (cam.k * SC.H) / GH;
    cam.c = [SC.drag.c[0] - mx / ks, SC.drag.c[1] - my / ks];
    clampCam();
    requestFrame();
  });
  const end = e => {
    SC.ptrs.delete(e.pointerId);
    if (SC.ptrs.size < 2) SC.pinch = null;
    if (!SC.ptrs.size) {
      SC.drag = null;
      svg.classList.remove('dragging');
    }
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('lostpointercapture', end);
  /* a finger lifted over a panel, or a pin redrawn under it, never reaches the mountain: forget it anyway */
  addEventListener('pointerup', end, true);
  addEventListener('pointercancel', end, true);
  addEventListener('blur', () => {
    SC.ptrs.clear();
    SC.pinch = SC.drag = null;
    svg.classList.remove('dragging');
  });
  svg.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? 300 : 1);
      zoomAt(pos(e), Math.exp(-dy * 0.0015));
    },
    { passive: false }
  );
  svg.addEventListener('dblclick', e => {
    if (e.target.closest('[data-k]')) return;
    zoomAt(pos(e), 1.8);
  });
  svg.addEventListener('click', e => {
    if (SC.moved) {
      SC.moved = false;
      return;
    }
    const t = e.target.closest('[data-k]');
    if (t) pick(t.dataset.k);
  });
  svg.addEventListener('keydown', e => {
    const t = e.target.closest && e.target.closest('[data-k]');
    if ((e.key === 'Enter' || e.key === ' ') && t) {
      e.preventDefault();
      pick(t.dataset.k);
      return;
    }
    const step = 60 / ((cam.k * SC.H) / GH),
      mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (mv) {
      e.preventDefault();
      cam.c = [cam.c[0] + mv[0], cam.c[1] + mv[1]];
      clampCam();
      if (cam.mode) setMode(null);
      requestFrame();
    } else if (e.key === '+' || e.key === '=') {
      zoomAt([SC.W / 2, SC.H * 0.55], 1.3);
    } else if (e.key === '-') {
      zoomAt([SC.W / 2, SC.H * 0.55], 1 / 1.3);
    }
  });
  new ResizeObserver(() => resize()).observe($('fig'));
}
