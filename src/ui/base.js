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
/* icons a skill can pick in Settings, Routes (plus cube, orbit, egg, peak above, an emoji or a few letters) */
const SKILL_ICONS = ['peak', 'cube', 'orbit', 'egg', 'code', 'terminal', 'chip', 'book', 'pen', 'music', 'mic', 'palette', 'camera', 'film', 'gamepad', 'globe', 'flask', 'chart', 'dumbbell', 'heart', 'leaf', 'rocket', 'star', 'trophy'];
{
  const g = d =>
    `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="1" fill="currentColor" stroke="none"/>`;
  Object.assign(ICONS, {
    code: g('<path d="M7 6 3 10l4 4M13 6l4 4-4 4M11 4.5 9 15.5"/>'),
    terminal: g('<rect x="2.5" y="4" width="15" height="12" rx="2"/><path d="M6 8.5 8.5 10.5 6 12.5M10 13h4"/>'),
    chip: g('<rect x="5.5" y="5.5" width="9" height="9" rx="1.5"/><path d="M8 2.5v3M12 2.5v3M8 14.5v3M12 14.5v3M2.5 8h3M2.5 12h3M14.5 8h3M14.5 12h3"/>'),
    book: g('<path d="M3 4.5c2.5-1 5-1 7 .5v11c-2-1.5-4.5-1.5-7-.5ZM17 4.5c-2.5-1-5-1-7 .5v11c2-1.5 4.5-1.5 7-.5Z"/>'),
    pen: g('<path d="M13.5 3.5 16.5 6.5 7 16H4v-3ZM11.5 5.5l3 3"/>'),
    music: g('<path d="M8 15V4.5l9-2V13"/><circle cx="5.8" cy="15" r="2.2"/><circle cx="14.8" cy="13" r="2.2"/>'),
    mic: g('<rect x="7.5" y="2.5" width="5" height="9" rx="2.5"/><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5"/>'),
    palette: g('<path d="M10 2.5a7.5 7.5 0 0 0 0 15c1.2 0 1.6-.9 1.2-1.8-.5-1.1.2-2.2 1.4-2.2h1.6a3.3 3.3 0 0 0 3.3-3.3C17.5 5.6 14.1 2.5 10 2.5Z"/>' + dot(6.5, 9) + dot(9.5, 6) + dot(13.2, 7.3)),
    camera: g('<path d="M3 6.5h3l1.5-2h5l1.5 2h3v9.5H3Z"/><circle cx="10" cy="11" r="3"/>'),
    film: g('<rect x="3" y="3.5" width="14" height="13" rx="2"/><path d="M7 3.5v13M13 3.5v13M3 7.5h4M3 12.5h4M13 7.5h4M13 12.5h4"/>'),
    gamepad: g('<path d="M5.5 6.5h9a3.5 3.5 0 0 1 3.4 4.3l-.7 3a2 2 0 0 1-3.4.9L12 13H8l-1.8 1.7a2 2 0 0 1-3.4-.9l-.7-3A3.5 3.5 0 0 1 5.5 6.5Z"/><path d="M6.5 9v2.5M5.25 10.25h2.5"/>' + dot(13.5, 10)),
    globe: g('<circle cx="10" cy="10" r="7.5"/><path d="M2.5 10h15M10 2.5c2.2 2.2 3 4.7 3 7.5s-.8 5.3-3 7.5c-2.2-2.2-3-4.7-3-7.5s.8-5.3 3-7.5Z"/>'),
    flask: g('<path d="M8 2.5h4M8.5 2.5v5L4 15.5a1.4 1.4 0 0 0 1.2 2h9.6a1.4 1.4 0 0 0 1.2-2L11.5 7.5v-5M6 12h8"/>'),
    chart: g('<path d="M3 17h14M5.5 14v-4M10 14V6M14.5 14V9"/>'),
    dumbbell: g('<path d="M2.5 10h15M5 6.5v7M7.5 5v10M12.5 5v10M15 6.5v7"/>'),
    heart: g('<path d="M10 16.5S3 12.4 3 7.6A3.6 3.6 0 0 1 10 6a3.6 3.6 0 0 1 7 1.6c0 4.8-7 8.9-7 8.9Z"/>'),
    leaf: g('<path d="M4 16c0-7 4.5-11.5 12.5-12-.5 8-5 12.5-12 12ZM4 16l6-6"/>'),
    rocket: g('<path d="M10 2.5c3 2 4.5 5 4.5 8.5l-2 2.5h-5l-2-2.5C5.5 7.5 7 4.5 10 2.5Z"/><circle cx="10" cy="8" r="1.5"/><path d="M7.5 13.5 6 17l2.5-1.2M12.5 13.5 14 17l-2.5-1.2"/>'),
    star: g('<path d="m10 2.8 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7Z"/>'),
    trophy: g('<path d="M6 3.5h8v4a4 4 0 0 1-8 0ZM6 5H3.5a2.5 2.5 0 0 0 2.7 3M14 5h2.5a2.5 2.5 0 0 1-2.7 3M10 11.5V15M7 17h6"/>'),
  });
}
function iconHtml(s) {
  if (!s) return ICONS.peak;
  if (s.icon === '42') return '42';
  if (/^e:./.test(s.icon || '')) return `<span class="emo">${esc(s.icon.slice(2))}</span>`;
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
      JSON.stringify({ cardMin: UI.cardMin, chatMin: UI.chatMin, sel: UI.one ? 'all' : UI.sel, noFx: UI.noFx })
    );
  } catch (e) {}
}

function renderAll() {
  if (UI.sel !== 'all' && !sk(UI.sel)) UI.sel = 'all';
  /* with one skill, its own mountain is the main one (his rule) */
  if (UI.sel === 'all' && SK.length === 1) {
    UI.sel = SK[0].id;
    UI.one = true;
  } else if (UI.one && SK.length > 1) {
    /* a second skill arrived: back to the shared mountain */
    UI.sel = 'all';
    UI.one = false;
  }
  document.documentElement.dataset.mood = (VIEWX.on && VIEWX.on.mood) || (UI.sel === 'all' ? S().home : sk(UI.sel).theme);
  $('app').classList.toggle('chatmin', UI.chatMin);
  $('chat').classList.toggle('min', UI.chatMin);
  if (VIEWX.on) {
    VIEWX.on.render();
    frame();
    return;
  }
  renderSide();
  renderStats();
  renderCard();
  renderRoute();
  renderChat();
  frame();
}
