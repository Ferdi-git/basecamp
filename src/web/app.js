/* ---------- Web app: what changes once the shared code has started (runs after boot) ---------- */
Object.assign(SAVE_TXT, {
  saved: ['Saved', 'Saved to your Basecamp account. Private to you, the same on every device where you sign in.'],
  saving: ['Saving', 'Saving to your Basecamp account'],
  offline: ['Offline', 'No connection. Your changes are kept on this device and sync as soon as you are back online.'],
});
/* status chip: "Saved" while changes still wait in the outbox means "Offline" */
const webStatus = s => renderSave(s === 'saved' && SB.pending() ? 'offline' : s);
Store.onStatus = webStatus;
SB.onPending = () => webStatus(Store.status);
window.addEventListener('online', () => SB.flushAll());
/* showcase uploads are served by Supabase storage */
SHOWX.srcOf = id => SB.assetUrl(id);
/* no work sessions in the web app: "I just did…" (web/did.js) takes the place of "Log a work session" */
$('log10').classList.add('gone');
/* the "Where to climb next" card starts minimised (one line); a click on a camp or Expand opens it */
UI.cardMin = true;
/* no Atmosphere menu on the mountain: "Around me" or "Whole mountain" ends a zone preview started in Settings */
$('ctl').addEventListener(
  'click',
  e => {
    if (SC.preview >= 0 && e.target.closest('[data-v=near],[data-v=whole]')) {
      SC.preview = -1;
      $('atm').value = '-1';
    }
  },
  true
);
/* offline: the page, icons and fonts come from the service worker */
/* (not inside the Android app: its files are already on the phone) */
if (!NATIVE && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost'))
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
/* the Account tab's password form */
$('sheet').addEventListener('submit', e => {
  const f = e.target.closest('[data-pwform]');
  if (!f) return;
  e.preventDefault();
  const t = currentTab();
  if (t && t.submit) t.submit(f);
});
/* phone: a tab bar at the bottom (mountain, route, I just did, showcase, settings) */
{
  const g = d => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const bar = document.createElement('nav');
  bar.className = 'tabbar';
  bar.setAttribute('aria-label', 'Sections');
  bar.innerHTML =
    `<button data-tb="mtn">${ICONS.peak}<span>Mountain</span></button>` +
    `<button data-tb="route">${g('<path d="M5 3.5h10M5 10h10M5 16.5h10"/><circle cx="2.5" cy="3.5" r=".6" fill="currentColor"/><circle cx="2.5" cy="10" r=".6" fill="currentColor"/><circle cx="2.5" cy="16.5" r=".6" fill="currentColor"/>')}<span>Route</span></button>` +
    `<button data-tb="did" class="tblog" aria-label="I just did something: add it as a cleared camp">+<small>Did</small></button>` +
    `<button data-tb="wall">${g('<rect x="2.5" y="3.5" width="15" height="13" rx="2.5"/><path d="m4.5 14 4-4.5 3 3 2-2 2.5 3"/>')}<span>Showcase</span></button>` +
    `<button data-tb="gear">${g('<path d="M8.6 2h2.8l.5 2.3 1.6.9 2.2-.8 1.4 2.4-1.7 1.6v1.8l1.7 1.6-1.4 2.4-2.2-.8-1.6.9-.5 2.3H8.6l-.5-2.3-1.6-.9-2.2.8-1.4-2.4 1.7-1.6V8.4L2.9 6.8l1.4-2.4 2.2.8 1.6-.9Z"/><circle cx="10" cy="10" r="2.6"/>')}<span>Settings</span></button>`;
  document.body.appendChild(bar);
  const top = el => {
    const y = el.getBoundingClientRect().top + window.scrollY - 8;
    scrollTo({ top: Math.max(0, y), behavior: reduced() ? 'auto' : 'smooth' });
  };
  bar.addEventListener('click', e => {
    const b = e.target.closest('[data-tb]');
    if (!b) return;
    const t = b.dataset.tb;
    if (t === 'mtn') {
      /* Mountain = the global mountain with every skill (also leaves a friend's mountain) */
      if (FR.visit) frExit();
      if (UI.sel !== 'all') selectSkill('all');
      top($('side'));
    }
    else if (t === 'route') top($('route'));
    else if (t === 'wall') openWall();
    else if (t === 'gear') openModal('settings');
    else if (t === 'did') {
      didOpen(false);
      top($('did'));
      setTimeout(() => {
        const i = $('did').querySelector('input[name=n]');
        if (i) i.focus({ preventScroll: true });
      }, 350);
    }
  });
}
/* friends: their climbers on the mountain, your summary kept up to date */
SC.extraMarks = (C, g, ms, off) => msMarks(C, g, ms, off) + frMarks(C, g, ms, off);
/* no mini steps inside camps in the web app (his rule): a camp is cleared as a whole */
SC.noSteps = true;
/* full screen is the only layout: no Classic choice in Settings */
SC.oneLayout = true;
try {
  if (!window.__BC_TEST) localStorage.removeItem('basecamp:layout');
} catch (e) {}
/* cleared camps fold into one row in the route (his rule) */
SC.foldDone = true;
/* the route shows the camp you are on and the next one; "See full route" shows the rest (his rule) */
SC.shortRoute = true;
SC.extraCard = frCard;
SC.extraBack = frBack;
SC.backKey = frBackKey;
SC.zoneText = () => !UI.ff && frFar();
SB.ready().then(() => setTimeout(frLoad, 1500));
setInterval(() => document.visibilityState === 'visible' && frLoad(), 300000);
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && FR.loaded && frLoad());
{
  const on = Store.onStatus;
  Store.onStatus = s => {
    on(s);
    if (s === 'saved') frPublishSoon();
  };
}
