/* ---------- The mountain scene ----------
   Three layers in one SVG: back (sky, stars, far ranges; screen space, rebuilt on resize),
   world (the mountain and ground; world space, built once, moved with one transform),
   marks (route, camps, you; screen space, rebuilt each frame, small).
   A second SVG on top holds the zone's weather, rebuilt only when the zone or size changes. */
const GW = 1100,
  GH = 700;
const cam = { k: 3.2, c: null, mode: 'near' };
const SC = {
  W: 0,
  H: 0,
  g: null,
  backKey: '',
  fxKey: '',
  preview: -1,
  drag: null,
  moved: false,
  ptrs: new Map(),
  pinch: null,
  raf: 0,
  anim: 0,
};
const svgEl = () => $('mtn');

function geom(W, H) {
  const L = W < 520 ? 40 : 70,
    bY = H * 0.84,
    pY = H * 0.1,
    pX = L + (W - L) * 0.52,
    sp = bY - pY,
    hb = Math.min((W - L) * 0.42, sp);
  /* a concave profile: steep and narrow near the summit, flaring into wide shoulders at the foot, like a real peak */
  const hw = f => {
    const u = Math.max(0, 1 - f);
    return hb * (0.7 * Math.pow(u, 1.55) + 0.3 * Math.pow(u, 0.85));
  },
    y = f => bY - f * sp,
    ex = (f, c, w) => Math.exp(-(((f - c) / w) ** 2));
  const lx = f =>
    pX -
    hw(f) * (1 + 0.05 * Math.sin(f * 23) + 0.035 * Math.abs(Math.sin(f * 61 + 1)) + 0.02 * Math.abs(Math.sin(f * 131))) -
    hb * 0.12 * ex(f, 0.3, 0.08) * (1 - f) -
    hb * 0.035 * ex(f, 0.7, 0.035);
  const rx = f =>
    pX +
    hw(f) * (1 + 0.06 * Math.sin(f * 17 + 1) + 0.035 * Math.abs(Math.sin(f * 53)) + 0.02 * Math.abs(Math.sin(f * 117 + 2))) +
    hb * 0.2 * ex(f, 0.52, 0.09) * (1 - f * 0.5) +
    hb * 0.05 * ex(f, 0.8, 0.04);
  const tx = f => pX + Math.sin(f * Math.PI * 7) * hw(f) * 0.5;
  const hill = x => bY - hb * (0.035 + 0.03 * Math.sin(x / 70) + 0.02 * Math.sin(x / 23 + 1));
  return {
    L,
    bY,
    pY,
    pX,
    sp,
    hb,
    hw,
    y,
    lx,
    rx,
    tx,
    hill,
    pt: a => {
      const f = Math.min(1, Math.max(0, a / VSUM()));
      return [tx(f), y(f)];
    },
  };
}

function sideW() {
  const c = $('card');
  return c && getComputedStyle(c).position === 'absolute' && !UI.cardMin ? 364 : 0;
}
function view() {
  const W = SC.W,
    H = SC.H,
    s0 = H / GH,
    cX = W / 2,
    cY = H * 0.55,
    c = cam.c,
    k = cam.k * s0;
  return {
    k,
    cX,
    cY,
    C: p => [(p[0] - c[0]) * k + cX, (p[1] - c[1]) * k + cY],
    inv: q => [(q[0] - cX) / k + c[0], (q[1] - cY) / k + c[1]],
  };
}
function target(mode) {
  const W = SC.W,
    H = SC.H,
    g = SC.g,
    s0 = H / GH,
    sd = sideW();
  if (mode === 'near') {
    const p = g.pt(SC.preview >= 0 ? (VSUM() * (SC.preview + 0.45)) / 5 : vAlt(P()));
    const k = W < 520 ? 2.7 : 3.2;
    return { k, c: [p[0] + (sd * 0.25) / (k * s0), p[1] - (GH * 0.13) / k] };
  }
  /* fit the whole mountain; an open card may cover a little of the right flank */
  const kw = (W - sd * 0.5 - 40) / (2.2 * g.hb * s0),
    kh = (H - 40) / (g.sp * 1.14 * s0),
    k = Math.min(kw, kh);
  /* when the width is what limits (a phone), the spare height goes to the sky, so the foot stays near the bottom */
  const cy = kw < kh ? g.bY - (H * 0.5 - Math.max(48, (H - g.sp * k * s0) * 0.28)) / (k * s0) : (g.pY + g.bY) / 2 + 10 / s0;
  return { k, c: [g.pX + (sd * 0.25) / (k * s0), cy] };
}
function clampCam() {
  cam.k = clamp(cam.k, 0.45, 14);
  if (cam.c) cam.c = [clamp(cam.c[0], -GW * 0.6, GW * 1.6), clamp(cam.c[1], -GH * 0.35, GH * 1.35)];
}
function setMode(m) {
  cam.mode = m;
  for (const b of document.querySelectorAll('#ctl [data-v=near],#ctl [data-v=whole]'))
    b.setAttribute('aria-pressed', String(b.dataset.v === m));
}
function goTo(mode) {
  if (!SC.W) return;
  const t = target(mode),
    k0 = cam.k,
    c0 = cam.c.slice(),
    t0 = performance.now(),
    red = reduced();
  setMode(mode);
  cancelAnimationFrame(SC.anim);
  const step = now => {
    const p = red ? 1 : Math.min(1, (now - t0) / 520),
      e = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2;
    cam.k = k0 * Math.pow(t.k / k0, e);
    cam.c = [c0[0] + (t.c[0] - c0[0]) * e, c0[1] + (t.c[1] - c0[1]) * e];
    frame();
    if (p < 1) SC.anim = requestAnimationFrame(step);
  };
  SC.anim = requestAnimationFrame(step);
}
function zoomAt(m, factor) {
  const v = view(),
    w = v.inv(m);
  cam.k = clamp(cam.k * factor, 0.45, 14);
  const ks = (cam.k * SC.H) / GH;
  cam.c = [w[0] - (m[0] - v.cX) / ks, w[1] - (m[1] - v.cY) / ks];
  clampCam();
  if (cam.mode) setMode(null);
  requestFrame();
}
function requestFrame() {
  if (SC.raf) return;
  SC.raf = requestAnimationFrame(() => {
    SC.raf = 0;
    frame();
  });
}
