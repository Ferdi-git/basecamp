/* ---------- What only the Windows and Linux apps can do ----------
   Show your camp as your Discord status (native/desktop/discord.js). Off by default, kept on this computer. Older app
   builds, and builds without a Discord application id, don't have basecampDesktop.presence: nothing shows then. */
const DSK = { on: false, sent: '' };
const dskHas = () => !!(window.basecampDesktop && window.basecampDesktop.presence);
try {
  DSK.on = localStorage.getItem('basecamp:discord') === 'on';
} catch (e) {}
function dskSync() {
  if (!dskHas() || (SB.sess && (!Store.ready || !SK.length))) return;
  const c = DSK.on && SB.sess ? climbNow() : null,
    o = c && { details: c.camp ? `Climbing ${c.camp}` : 'At the summit', state: `${fmt(c.alt)} m · ${c.zn}` },
    j = JSON.stringify(o);
  if (j === DSK.sent || (!o && !DSK.sent)) return;
  DSK.sent = j;
  window.basecampDesktop.presence(o);
}
const dskSettings = () =>
  !dskHas()
    ? ''
    : `<h3 class="sset">This computer</h3><div class="field"><span>Show my camp on Discord</span><div class="row"><div class="seg"><button data-dsk="on" aria-pressed="${DSK.on}">On</button><button data-dsk="" aria-pressed="${!DSK.on}">Off</button></div></div><small>Your Discord status shows your next camp and your height while Basecamp is open.</small></div>`;
document.addEventListener('click', e => {
  const b = e.target.closest('#modal [data-dsk]');
  if (!b) return;
  DSK.on = !!b.dataset.dsk;
  try {
    localStorage.setItem('basecamp:discord', DSK.on ? 'on' : 'off');
  } catch (x) {}
  dskSync();
  renderModal();
});
if (dskHas()) setInterval(dskSync, 5000);
