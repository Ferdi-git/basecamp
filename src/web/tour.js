/* ---------- Small things around the full screen (web app) ----------
   - text size: A / A+ in Settings > Look, kept on this device
   - first visit: three short bubbles, once, right after the first skill is picked (web/onboard.js calls tourStart)
   - swipe left or right on the photo to go to the next mountain
   - wide screens: the route opens at the left when the controls come up */
const bigOn = () => {
  try {
    return localStorage.getItem('basecamp:big') === '1';
  } catch (e) {
    return false;
  }
};
document.documentElement.classList.toggle('big', bigOn());
const bigSettings = () => `<div class="field"><span>Text size on this device</span><div class="row"><div class="seg"><button data-big="0" aria-pressed="${!bigOn()}">A</button><button data-big="1" aria-pressed="${bigOn()}" style="font-size:19px" aria-label="A, larger">A+</button></div></div></div>`;
document.addEventListener('click', e => {
  const b = e.target.closest('#modal [data-big]');
  if (!b) return;
  try {
    localStorage.setItem('basecamp:big', b.dataset.big);
  } catch (x) {}
  document.documentElement.classList.toggle('big', b.dataset.big === '1');
  renderModal();
});

/* ---- first visit ---- */
const TOUR = [
  ['.phmeter .me', 'This is you. Every camp you clear moves you up. Tap this bar to see the whole mountain.', 'left'],
  ['[data-ffd=route]', 'Your next camps are here. Open one, then hold its button to plant your flag.', 'up'],
  ['[data-ffd=did]', 'Did something that was not planned? Add it here, it counts too.', 'up'],
];
function tourStart() {
  if (!phOn()) return;
  try {
    if (localStorage.getItem('basecamp:tour')) return;
    localStorage.setItem('basecamp:tour', '1');
  } catch (e) {
    return;
  }
  setTimeout(() => tourStep(0), 700);
}
function tourStep(i) {
  const old = $('tour');
  if (old) old.remove();
  if (i >= TOUR.length) return;
  ffShow(true);
  phRender();
  const [sel, text, side] = TOUR[i],
    el = document.querySelector(sel),
    r = el && el.getBoundingClientRect();
  if (!r || !r.width) return tourStep(i + 1);
  const o = document.createElement('div');
  o.id = 'tour';
  o.setAttribute('role', 'dialog');
  o.setAttribute('aria-label', 'First steps');
  o.innerHTML = `<i class="trring" style="left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;width:${Math.max(r.width, r.height) + 22}px"></i><div class="trbub ${side}"><p>${esc(text)}</p><div><small>${i + 1} of ${TOUR.length}</small><button class="link" data-trx>Skip</button><button class="go" data-trn="${i + 1}">${i + 1 < TOUR.length ? 'Next' : 'Start climbing'}</button></div></div>`;
  document.body.appendChild(o);
  const b = o.querySelector('.trbub'),
    q = b.getBoundingClientRect(),
    x = side === 'left' ? r.left - q.width - 26 : r.left + r.width / 2 - q.width / 2,
    y = side === 'left' ? r.top + r.height / 2 - q.height / 2 : r.top - q.height - 26;
  b.style.left = clamp(x, 12, innerWidth - q.width - 12) + 'px';
  b.style.top = clamp(y, 12, innerHeight - q.height - 12) + 'px';
  o.querySelector('.go').focus({ preventScroll: true });
  o.addEventListener('click', e => {
    const n = e.target.closest('[data-trn]');
    if (n) tourStep(+n.dataset.trn);
    else if (e.target.closest('[data-trx]')) o.remove();
  });
}

/* ---- swipe between mountains ---- */
const SWIPE = { x: 0, y: 0, t: 0, id: -1, done: 0 };
function swipeTo(dir) {
  const ids = SK.length > 1 ? ['all'].concat(SK.map(s => s.id)) : [];
  if (!ids.length || FR.visit) return false;
  const n = ids[(ids.indexOf(UI.sel) + dir + ids.length) % ids.length],
    box = $('photo');
  PH.zone = PH.sel = -1;
  selectSkill(n);
  phRender();
  ffShow(true);
  if (!reduced()) {
    box.classList.remove('swl', 'swr');
    void box.offsetWidth;
    box.classList.add(dir > 0 ? 'swl' : 'swr');
  }
  buzz(12);
  return true;
}
if ($('photo')) {
  const box = $('photo');
  box.addEventListener('pointerdown', e => {
    if (!e.isPrimary) return void (SWIPE.id = -1);
    Object.assign(SWIPE, { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerType === 'mouse' ? -1 : e.pointerId });
  });
  box.addEventListener('pointerup', e => {
    if (e.pointerId !== SWIPE.id) return;
    const dx = e.clientX - SWIPE.x,
      dy = e.clientY - SWIPE.y;
    SWIPE.id = -1;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6 && performance.now() - SWIPE.t < 700 && swipeTo(dx < 0 ? 1 : -1)) SWIPE.done = performance.now();
  });
  /* the click that may follow a swipe is not a tap */
  box.addEventListener('click', e => performance.now() - SWIPE.done < 350 && e.stopImmediatePropagation(), true);
  document.addEventListener('keydown', e => {
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.target.closest('input,textarea,select,[role=tab]') || FF.sheet || WALL.open || !$('modal').hidden || !phOn() || $('arrive') || $('replay')) return;
    swipeTo(e.key === 'ArrowRight' ? 1 : -1);
  });
}

/* ---- wide screens ---- */
const WIDE = { q: matchMedia('(min-width:1100px) and (min-height:620px)'), off: false };
const wideOn = () => FF.on && phOn() && WIDE.q.matches;
function wideApply() {
  document.body.classList.toggle('wide', wideOn());
}
wideApply();
WIDE.q.addEventListener('change', wideApply);
/* the route comes with the controls, unless you closed it; closing it keeps it closed until you open it again */
function wideShow() {
  wideApply();
  if (wideOn() && !WIDE.off && !FF.sheet && !FR.visit && !WALL.open) ffSheet('route');
}
document.addEventListener(
  'click',
  e => {
    if (e.target.closest('[data-ffclose]')) WIDE.off = true;
    else if (e.target.closest('[data-ffd=route]')) WIDE.off = FF.sheet === 'route';
  },
  true
);
