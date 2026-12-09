/* Screen state (UI), icons, skill tiles, saved view preferences, and renderAll(). */
const UI = {
  sel: 'all',
  focus: null,
  ahead: false,
  before: false,
  cardMin: false,
  chatMin: false,
  chatOpen: false,
  stepsBusy: null,
  stepsCtl: null,
  keepAdd: false,
};
const ICONS = {
  cube: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M10 2.5 17 6.5v7L10 17.5 3 13.5v-7Z"/><path d="M3 6.5 10 10.5l7-4M10 10.5v7"/></svg>',
  orbit:
    '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="3.6"/><ellipse cx="10" cy="10" rx="8.2" ry="3.4" transform="rotate(-28 10 10)"/></svg>',
  egg: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M10 2.4c3.4 0 6.1 5 6.1 8.8a6.1 6.1 0 0 1-12.2 0C3.9 7.4 6.6 2.4 10 2.4Z"/><circle cx="7.9" cy="11.2" r="1" fill="currentColor" stroke="none"/><circle cx="12.1" cy="11.2" r="1" fill="currentColor" stroke="none"/></svg>',
  peak: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M1.5 16.5 8 6l3.2 5 2-2.6 5.3 8.1Z"/></svg>',
  flame:
    '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M10.6 1.8c.4 2.6-1 3.9-2.4 5.4C6.8 8.7 5.4 10.3 5.4 12.6a4.6 4.6 0 0 0 9.2.2c0-1.8-.8-3-1.6-4-.2 1.1-.8 1.9-1.7 2.2.6-3.2-.2-6.6-.7-9.2Z"/></svg>',
  up: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l6-6 6 6"/></svg>',
  flag: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 21V4" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M7 4h11l-2.5 4L18 12H7z" fill="currentColor"/></svg>',
};
function iconHtml(s) {
  if (!s) return ICONS.peak;
  if (s.icon === '42') return '42';
  if (ICONS[s.icon] && s.icon !== 'flame' && s.icon !== 'up') return ICONS[s.icon];
  return esc((s.name || '?').trim().charAt(0).toUpperCase() || '?');
}
const tile = (s, cls) =>
  `<span class="ic${cls ? ' ' + cls : ''}" style="background:${s ? s.col : 'conic-gradient(' + SK.map(k => k.col).join(',') + ',' + (SK[0] ? SK[0].col : '#888') + ')'}">${iconHtml(s)}</span>`;
const dayWord = n => (n <= 0 ? 'Climbed today' : n === 1 ? 'Last climb yesterday' : `${n} days since a climb`);

function loadUIPrefs() {
  try {
    const j = JSON.parse(localStorage.getItem('basecamp:ui') || '{}');
    UI.cardMin = !!j.cardMin;
    UI.chatMin = !!j.chatMin;
    UI.noFx = !!j.noFx;
    if (j.sel) UI.sel = j.sel;
  } catch (e) {}
}
function saveUIPrefs() {
  try {
    localStorage.setItem(
      'basecamp:ui',
      JSON.stringify({ cardMin: UI.cardMin, chatMin: UI.chatMin, sel: UI.sel, noFx: UI.noFx })
    );
  } catch (e) {}
}

function renderAll() {
  if (UI.sel !== 'all' && !sk(UI.sel)) UI.sel = 'all';
  document.documentElement.dataset.mood = UI.sel === 'all' ? 'dawndark' : sk(UI.sel).theme;
  $('app').classList.toggle('chatmin', UI.chatMin);
  $('chat').classList.toggle('min', UI.chatMin);
  renderSide();
  renderStats();
  renderCard();
  renderRoute();
  renderChat();
  frame();
}
