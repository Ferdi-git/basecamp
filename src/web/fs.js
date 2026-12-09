/* ---------- Full screen mountain (web app) ----------
   Only the mountain: the route, the part you climbed, the summit flag and you (SC.lite in scene/frame.js).
   No camps, refuges, obstacles, zone labels, friends or panels; your altitude in small type in a corner.
   The button sits with the view buttons; Esc, the × or leaving the browser's full screen closes it. */
const FS = { on: false };
const FS_ICON =
  '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.5V3h4.5M17 7.5V3h-4.5M3 12.5V17h4.5M17 12.5V17h-4.5"/></svg>';
{
  const b = document.createElement('button');
  b.className = 'zb fsb';
  b.dataset.fs = '';
  b.setAttribute('aria-label', 'Full screen mountain');
  b.title = 'Full screen';
  b.innerHTML = FS_ICON;
  $('ctl').insertBefore(b, $('atm'));
  const bar = document.createElement('div');
  bar.id = 'fsbar';
  bar.hidden = true;
  $('stage').appendChild(bar);
}
function fsInfo() {
  const p = P(),
    a = vAlt(p),
    one = vSkill();
  return `${one ? `<b>${esc(one.name)}</b> · ` : ''}${fmt(a)} m · ${ZN[vZone(a)]}`;
}
function fsRender() {
  const bar = $('fsbar');
  bar.hidden = !FS.on;
  if (FS.on)
    bar.innerHTML = `<span class="fsalt">${fsInfo()}</span><button class="fsx" data-fsx aria-label="Leave full screen" title="Leave full screen (Esc)">&times;</button>`;
}
function fsSet(on) {
  if (FS.on === on) return;
  FS.on = on;
  SC.lite = on;
  document.body.classList.toggle('fs', on);
  if (on) {
    const r = document.documentElement.requestFullscreen;
    if (r && !document.fullscreenElement) r.call(document.documentElement).catch(() => {});
  } else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  fsRender();
  /* the picture changed size: lay it out again, then show the whole mountain */
  requestAnimationFrame(() => {
    resize();
    if (on && SC.H > SC.W * 1.15) fsPortrait();
    else goTo('whole');
  });
}
/* a phone held upright: the whole-mountain fit is limited by the width and leaves the mountain small near the
   bottom, so fill more of the screen and centre it (the flanks may leave the picture a little) */
function fsPortrait() {
  const g = SC.g,
    t = target('whole');
  cancelAnimationFrame(SC.anim);
  setMode('whole');
  cam.k = Math.max(0.45, t.k * 1.85);
  cam.c = [g.pX, (g.pY + g.bY) / 2 + (g.bY - g.pY) * -0.08];
  clampCam();
  frame();
}
$('ctl').addEventListener('click', e => {
  if (e.target.closest('[data-fs]')) fsSet(true);
});
$('stage').addEventListener('click', e => {
  if (e.target.closest('[data-fsx]')) fsSet(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && FS.on && !MODAL.kind) fsSet(false);
});
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && FS.on) fsSet(false);
});
/* keep the corner text current (a camp cleared elsewhere, another device) */
{
  const on = Store.onStatus;
  Store.onStatus = s => {
    on(s);
    if (FS.on) fsRender();
  };
}
