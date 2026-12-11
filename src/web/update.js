/* ---------- Updates (his ask 2026-12-11: make updates easier to install) ----------
   Every build writes version.json next to the page (web/page.js). Open pages compare it with their own version
   (window.BC_VER, set by the page's first script) when they start, every 30 minutes, and when they come back on screen.
   - the site (browser, installed web app, Basecamp Lite): "A new version is ready · Update" reloads the page.
   - the apps (Android, Windows, Linux): they download the new page from the site and keep it; "Restart" (or the next
     start) opens it, without installing anything. Only a change of the app itself still needs the installer (web/native.js).
   Settings > Account > App shows the version and a "Check for updates" button. */
const UPD = { busy: false, ready: '', checked: 0, said: '' };
const UPD_SITE = 'https://ferdi-git.github.io/basecamp/';
const updBase = () => (NATIVE ? UPD_SITE : '');
async function updCheck(manual) {
  if (UPD.busy || window.__BC_TEST) return;
  UPD.busy = true;
  let err = false;
  try {
    const j = await (await fetch(updBase() + 'version.json?t=' + Date.now(), { cache: 'no-store' })).json();
    const v = String((j && j.v) || '');
    if (/^[0-9a-f]{6,}$/.test(v) && v !== window.BC_VER && v !== UPD.ready) {
      if (NATIVE) {
        const h = await (await fetch(UPD_SITE + 'index.html?t=' + Date.now(), { cache: 'no-store' })).text();
        if (!h.includes(`name="bc-ver" content="${v}"`)) throw new Error('version mismatch');
        /* the app's own security rules stay in force; the new page's are dropped so the two don't block each other */
        const html = h.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, '');
        localStorage.setItem('basecamp:ota', JSON.stringify({ base: window.BC_BASE, v, html }));
      }
      UPD.ready = v;
    }
    UPD.checked = Date.now();
  } catch (e) {
    err = true;
  }
  UPD.busy = false;
  if (UPD.ready && (manual || UPD.said !== UPD.ready)) {
    UPD.said = UPD.ready;
    toast('A new version of Basecamp is ready.', { label: NATIVE ? 'Restart' : 'Update', fn: updApply }, 30000);
  } else if (manual) toast(err ? 'Could not check for updates. Try again when you are online.' : 'Basecamp is up to date.');
  if (MODAL.kind === 'settings' && !$('modal').hidden) renderModal();
}
/* save what is waiting, then reload (the apps then open the version they downloaded) */
function updApply() {
  for (const k of Object.keys(Store.dirty)) if (Store.dirty[k]) Store.schedule(k, 0);
  const t0 = Date.now(),
    go = () => (Store.pending() && Date.now() - t0 < 4000 ? setTimeout(go, 150) : location.reload());
  const sw = !NATIVE && navigator.serviceWorker;
  if (sw) sw.getRegistration().then(r => r && r.update()).catch(() => {}).then(go);
  else go();
}
(() => {
  const prevX = SC.genExtra,
    prevC = SC.genClick;
  SC.genExtra = () =>
    (prevX ? prevX() : '') +
    `<div class="field"><span>Updates</span><div class="row"><span>Version ${esc(String(window.BC_VER || '…'))}${UPD.ready ? ' · a new version is ready' : ''}</span>${
      UPD.ready ? `<button class="go" data-updgo>${NATIVE ? 'Restart' : 'Update'}</button>` : `<button class="ghost" data-updcheck ${UPD.busy ? 'disabled' : ''}>Check for updates</button>`
    }</div><small>Basecamp checks by itself when it opens and every half hour.${NATIVE ? ' New versions download in the background: no need to reinstall the app.' : ''}</small></div>`;
  SC.genClick = d => ('updcheck' in d ? (updCheck(true), true) : 'updgo' in d ? (updApply(), true) : prevC ? prevC(d) : false);
  setTimeout(() => updCheck(false), 5000);
  setInterval(() => !document.hidden && updCheck(false), 30 * 60e3);
  addEventListener('online', () => updCheck(false));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - UPD.checked > 10 * 60e3) updCheck(false);
  });
})();
