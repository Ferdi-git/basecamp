/* ---------- The Android (and later iPhone) app ----------
   The app ships these same files inside it, so it opens without a network (native/build-android.sh, run by GitHub
   on every update). native.json, written at build time, holds its build number. When online, it asks GitHub
   whether a newer build was released and offers to download it. */
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const NAT = { build: 0, latest: 0, url: '', checked: 0, busy: false };
const NAT_REPO = 'Ferdi-git/basecamp';
async function natCheck(manual) {
  if (!NATIVE || NAT.busy) return;
  NAT.busy = true;
  try {
    if (!NAT.build) NAT.build = +((await (await fetch('native.json', { cache: 'no-store' })).json()).build || 0);
    const r = await fetch(`https://api.github.com/repos/${NAT_REPO}/releases?per_page=10`, { headers: { Accept: 'application/vnd.github+json' } });
    if (r.ok) {
      const rel = (await r.json()).find(x => /^android-\d+$/.test(x.tag_name || '') && !x.draft),
        apk = rel && (rel.assets || []).find(a => /\.apk$/i.test(a.name));
      if (rel && apk) {
        NAT.latest = +rel.tag_name.slice(8);
        NAT.url = apk.browser_download_url;
      }
      NAT.checked = Date.now();
    }
  } catch (e) {}
  NAT.busy = false;
  const fresh = NAT.latest > NAT.build;
  if (fresh && (manual || natSeen() !== NAT.latest)) {
    natSeen(NAT.latest);
    toast(`A new version of Basecamp is ready (build ${NAT.latest}).`, { label: 'Download', fn: natGet }, 15000);
  } else if (manual) toast(NAT.checked ? 'Basecamp is up to date.' : 'Could not reach GitHub. Try again when you are online.');
  if (MODAL.kind === 'settings' && MODAL.tab === 'general' && !$('modal').hidden) renderModal();
}
function natSeen(v) {
  try {
    if (v) localStorage.setItem('basecamp:natseen', String(v));
    return +localStorage.getItem('basecamp:natseen') || 0;
  } catch (e) {
    return 0;
  }
}
/* the phone's browser downloads the new .apk; opening it installs it over this one (your data stays in your account) */
function natGet() {
  if (NAT.url) location.href = NAT.url;
}
if (NATIVE) {
  document.documentElement.classList.add('native');
  /* Settings > General: the app's build and a manual check */
  SC.genExtra = () =>
    `<div class="field"><span>App version</span><div class="row"><span>Build ${NAT.build || '…'}${NAT.latest > NAT.build ? ` · build ${NAT.latest} is ready` : ''}</span>${NAT.latest > NAT.build ? `<button class="go" data-natget>Download</button>` : `<button class="ghost" data-natcheck ${NAT.busy ? 'disabled' : ''}>Check for updates</button>`}</div><small>The app works without a connection. When you are online it checks for a new version.</small></div>`;
  SC.genClick = d => ('natcheck' in d ? (natCheck(true), true) : 'natget' in d ? (natGet(), true) : false);
  setTimeout(() => natCheck(false), 4000);
  addEventListener('online', () => natCheck(false));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - NAT.checked > 6 * 3600e3) natCheck(false);
  });
}
