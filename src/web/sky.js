/* ---------- The light on the photo (web app) ----------
   The same photo follows the time of day where you are: dawn, day, dusk, night with stars (setting sky = 'off' keeps
   the photo as it was taken). From 22:00 to 7:00 the night camp adds a lit tent and warm dark panels (setting biv).
   Moving clouds and snow are a switch, off by default (setting liv). All of it is layers over the photo, drawn with
   CSS: nothing to download. The body carries data-sky and .bivouac; web.css does the rest. */
const skySet = () => Store.get('settings') || {};
/* sunrise and sunset, near enough for Europe without asking where you are: about 8:40-16:50 in December, 5:50-21:50 in June */
function skySun(d) {
  const day = (d - new Date(d.getFullYear(), 0, 1)) / DAY,
    c = Math.cos((2 * Math.PI * (day + 10)) / 365);
  return [7.25 + 1.45 * c, 19.35 - 2.5 * c];
}
function skyPhase(d) {
  const h = window.__BC_HOUR != null ? +window.__BC_HOUR : d.getHours() + d.getMinutes() / 60,
    [up, down] = skySun(d);
  if (h < up - 0.8 || h > down + 0.8) return 'night';
  if (h < up + 0.9) return 'dawn';
  if (h > down - 1.1) return 'dusk';
  return 'day';
}
function skyApply() {
  const d = new Date(),
    h = window.__BC_HOUR != null ? +window.__BC_HOUR : d.getHours(),
    st = skySet(),
    b = document.body;
  b.dataset.sky = st.sky === 'off' ? 'day' : skyPhase(d);
  b.classList.toggle('bivouac', st.biv !== 'off' && (h >= 22 || h < 7));
}
/* how much of each photo is open sky from the top, for the stars */
const SKY_TOP = { forest: 30, cliffs: 22, glacier: 16, storm: 44, summit: 22, sierra: 14, ama: 30, night: 0, fuji: 48, annapurna: 40, alps: 26 };
let skyStars = '';
function skyStarsSvg() {
  if (skyStars) return skyStars;
  /* the same sky every night */
  let x = 7,
    o = '';
  const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 130; i++) o += `<circle cx="${(rnd() * 100).toFixed(2)}%" cy="${(rnd() * 100).toFixed(2)}%" r="${(0.45 + rnd() ** 3 * 1.3).toFixed(2)}" opacity="${(0.35 + rnd() * 0.6).toFixed(2)}"/>`;
  return (skyStars = `<svg width="100%" height="100%" fill="#fff" aria-hidden="true">${o}</svg>`);
}
const SKY_TENT =
  '<svg viewBox="0 0 120 70" aria-hidden="true"><defs><radialGradient id="tentg" cx=".5" cy=".85" r=".8"><stop offset="0" stop-color="#ffe2a0"/><stop offset=".5" stop-color="#ff9d43"/><stop offset="1" stop-color="#a8451c"/></radialGradient></defs><path d="M10 62 Q48 6 60 6 Q72 6 110 62Z" fill="url(#tentg)"/><path d="M60 6 Q50 36 44 62 H76 Q70 36 60 6Z" fill="#ffefc4" opacity=".55"/><path d="M10 62 Q48 6 60 6 Q72 6 110 62 M60 6 Q50 36 44 62 M60 6 Q70 36 76 62" fill="none" stroke="#3a1a10" stroke-opacity=".55" stroke-width="1.4"/><path d="M4 63 H116" stroke="#120a10" stroke-width="3" stroke-linecap="round"/></svg>';
/* the layers between the photo and what is drawn on it */
function skyLayers(n, z) {
  const top = SKY_TOP[n] == null ? 20 : SKY_TOP[n],
    live = !!skySet().liv && !reduced();
  return (
    `<div class="phsky" aria-hidden="true"></div>` +
    (top ? `<div class="phstars" style="height:${top}%" aria-hidden="true">${skyStarsSvg()}</div>` : '') +
    (live ? `<div class="phlive" aria-hidden="true"><i class="fog a"></i><i class="fog b"></i>${z == null || z >= 2 ? '<i class="snow a"></i><i class="snow b"></i>' : ''}</div>` : '') +
    (z != null ? `<div class="phtent" aria-hidden="true">${SKY_TENT}</div>` : '')
  );
}
const skySettings = () => {
  const st = skySet(),
    row = (label, key, on, small) => `<div class="field"><span>${label}</span><div class="row"><div class="seg"><button data-skyset="${key}:1" aria-pressed="${on}">On</button><button data-skyset="${key}:0" aria-pressed="${!on}">Off</button></div></div><small>${small}</small></div>`;
  return (
    row('Light follows the time of day', 'sky', st.sky !== 'off', 'Dawn, day, dusk and night with stars, on the same photo.') +
    row('Night camp', 'biv', st.biv !== 'off', 'From 22:00 to 7:00: a lit tent and warm, darker panels.') +
    row('Moving clouds and snow', 'liv', !!st.liv, 'Slow fog, and snow above the cliffs. Uses a little more battery.')
  );
};
document.addEventListener('click', e => {
  const b = e.target.closest('#modal [data-skyset]');
  if (!b) return;
  const [k, v] = b.dataset.skyset.split(':');
  putSettings({ [k]: k === 'liv' ? v === '1' : v === '1' ? 'on' : 'off' });
  skyApply();
  phRender();
  renderModal();
});
skyApply();
setInterval(skyApply, 60000);
document.addEventListener('visibilitychange', () => document.hidden || skyApply());
