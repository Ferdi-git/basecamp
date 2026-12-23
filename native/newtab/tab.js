/* Draws what read.js copied. Nothing is loaded from the network. */
const $ = id => document.getElementById(id);
function draw(c) {
  const zone = Math.max(0, Math.min(4, Math.floor(c ? +c.zone || 0 : 0)));
  $('go').style.backgroundImage = `url(photos/${['forest', 'cliffs', 'glacier', 'storm', 'summit'][zone]}.jpg)`;
  $('alt').textContent = c ? Math.round(+c.alt || 0).toLocaleString('en-US') + ' m' : 'Basecamp';
  $('where').textContent = c ? `${c.zn} · ${c.pct}%` : 'Open Basecamp once and sign in: your mountain then shows here.';
  $('camp').hidden = !(c && c.camp);
  if (c && c.camp) {
    $('lab').textContent = 'Next camp' + (c.skill ? ' · ' + c.skill : '');
    $('name').textContent = c.camp;
  }
}
chrome.storage.local.get('climb').then(r => draw(r.climb));
chrome.storage.onChanged.addListener(d => d.climb && draw(d.climb.newValue));
