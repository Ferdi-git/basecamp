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
/* "Log a work session" moves from the guide column to under the stats */
$('main').insertBefore($('log10'), $('stage'));
/* offline: the page, icons and fonts come from the service worker */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost'))
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
/* the Account tab's password form */
$('sheet').addEventListener('submit', e => {
  const f = e.target.closest('[data-pwform]');
  if (!f) return;
  e.preventDefault();
  const t = currentTab();
  if (t && t.submit) t.submit(f);
});
