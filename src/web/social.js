/* ---------- Between friends (web app): cheers, stickers on wall pictures, a public link ----------
   The database part is web/social.sql: closed tables behind functions that check who is asking. Until it has been run,
   the first call answers 404, SOC.on stays false and nothing of this shows.
   - Cheer: a button while visiting a friend; fireworks on their mountain the next time they open Basecamp.
   - Walls: private unless "Let friends see my wall" is on (setting wsh, off by default). Friends can then leave one
     sticker per picture. No comments, no totals.
   - Public link: m/?<token>, a small read-only page (web/m/). You choose what it shows; turning it off kills it. */
const SOC = { on: false, asked: false, mine: [], link: null, wall: null, sent: {}, busy: false };
const SOC_ST = { flag: ['🚩', 'Flag'], fire: ['🔥', 'Fire'], heart: ['❤️', 'Heart'], star: ['⭐', 'Star'], wow: ['🤯', 'Wow'] };
const socShares = () => (Store.get('settings') || {}).wsh === 'on';
async function socCall(fn, args) {
  const r = await SB.api('/rest/v1/rpc/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
  if (!r.ok) throw { code: r.status };
  return r.status === 204 ? null : r.json();
}
/* on start and when you come back: new cheers, stickers on your pictures, your link */
async function socLoad() {
  if (!SB.sess || !Store.ready || !FR.loaded || document.hidden || SOC.busy) return;
  SOC.busy = true;
  SOC.asked = true;
  try {
    const l = await socCall('take_cheers');
    SOC.on = true;
    if (Array.isArray(l) && l.length) socCheered(l);
    SOC.mine = (await socCall('my_reactions')) || [];
    SOC.link = await socCall('my_public_link');
  } catch (e) {
    /* offline, or the database part is not there yet */
  }
  SOC.busy = false;
  frRedraw();
  if (WALL.open) wallRender();
}
function socCheered(l) {
  const names = [...new Set(l.map(x => String(x.name || 'A friend').slice(0, 24)))],
    who = names.length > 2 ? `${names[0]}, ${names[1]} and ${names.length - 2} more` : names.join(' and ');
  toast(`${who} cheered you on.`, null, 9000);
  sound('bell');
  buzz([20, 60, 20]);
  if (reduced()) return;
  /* fireworks over the mountain, in the friends' colours */
  const o = document.createElement('div');
  o.className = 'fworks';
  o.setAttribute('aria-hidden', 'true');
  let h = '';
  for (let i = 0; i < 5; i++) {
    const c = frCol(l[i % l.length].id),
      x = 16 + Math.random() * 68,
      y = 16 + Math.random() * 26;
    for (let k = 0; k < 22; k++) {
      const a = (Math.PI * 2 * k) / 22,
        d = 60 + Math.random() * 70;
      h += `<i style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;background:${k % 4 ? c : '#fff'};--dx:${(Math.cos(a) * d).toFixed(0)}px;--dy:${(Math.sin(a) * d).toFixed(0)}px;animation-delay:${(i * 0.45).toFixed(2)}s"></i>`;
    }
  }
  o.innerHTML = h;
  document.body.appendChild(o);
  setTimeout(() => o.remove(), 4400);
}

/* the two buttons while visiting a friend (web/friends.js, frVisitInfo) */
const socVisit = f =>
  SOC.on
    ? `<div class="socv"><button data-soccheer="${esc(f.id)}" ${SOC.sent[f.id] ? 'disabled' : ''}>${SOC.sent[f.id] ? 'Cheer sent' : '🎉 Cheer'}</button><button data-socwall="${esc(f.id)}">Their wall</button></div>`
    : '';
async function socCheer(id) {
  const f = FR.list.find(x => x.id === id);
  SOC.sent[id] = true;
  FF.key = '';
  ffRender();
  try {
    const r = await socCall('send_cheer', { friend: id });
    if (r === 'no') throw 0;
    sound('bell');
    toast(r === 'wait' ? 'You already cheered them today.' : `Sent. ${(f && f.name) || 'Your friend'} sees fireworks next time they open Basecamp.`);
  } catch (e) {
    delete SOC.sent[id];
    FF.key = '';
    ffRender();
    toast('The cheer did not go through. Try again in a moment.');
  }
}

/* ---- a friend's wall ---- */
{
  const v = document.createElement('div');
  v.id = 'fwall';
  v.className = 'wv';
  v.hidden = true;
  v.setAttribute('role', 'dialog');
  v.setAttribute('aria-modal', 'true');
  v.setAttribute('aria-label', "A friend's wall");
  document.body.appendChild(v);
}
async function socWallOpen(id) {
  const f = FR.list.find(x => x.id === id);
  if (!f) return;
  SOC.wall = { id, name: f.name || 'Friend', items: null, off: false, at: -1 };
  $('fwall').hidden = false;
  document.body.classList.add('walling');
  socWallRender();
  try {
    const l = await socCall('friend_wall', { friend: id });
    if (!SOC.wall || SOC.wall.id !== id) return;
    SOC.wall.off = !Array.isArray(l);
    /* only files in this friend's own folder */
    SOC.wall.items = (l || []).filter(x => x && String(x.id).startsWith(id + '/'));
    socWallRender();
  } catch (e) {
    socWallClose();
    toast('Their wall did not load. Try again in a moment.');
  }
}
function socWallClose() {
  SOC.wall = null;
  $('fwall').hidden = true;
  $('fwall').innerHTML = '';
  document.body.classList.remove('walling');
}
const socMarks = r => (Array.isArray(r) ? r : []).map(x => (SOC_ST[x.s] || [''])[0]).join('');
const socMedia = (x, big) =>
  isVid(String(x.id))
    ? `<video src="${esc(SB.assetUrl(x.id))}" muted loop playsinline preload="metadata" ${big ? 'controls autoplay' : ''} aria-label="${esc(x.t || 'Clip')}"></video>`
    : `<img src="${esc(SB.assetUrl(x.id))}" alt="${esc(x.t || 'Picture')}"${big ? '' : ' loading="lazy"'}>`;
function socWallRender() {
  const w = SOC.wall;
  if (!w) return;
  const x = w.items && w.items[w.at],
    close = `<button class="ffx" data-socx aria-label="Close">&times;</button>`;
  if (x) {
    const my = (x.r || []).find(r => r.me);
    $('fwall').innerHTML =
      `<div class="wvhead"><button class="ffx" data-wback data-socat="-1" aria-label="Back to the wall">&lsaquo;</button><h2>${esc(x.t || w.name)}</h2>${close}</div><div class="wvbig">${socMedia(x, true)}</div>` +
      `<div class="wvedit socst" role="group" aria-label="Leave a sticker">${Object.entries(SOC_ST).map(([k, [e, l]]) => `<button data-socst="${k}" aria-pressed="${!!my && my.s === k}" aria-label="${l}">${e}</button>`).join('')}</div>`;
    return;
  }
  $('fwall').innerHTML =
    `<div class="wvhead"><h2>${esc(w.name)}'s wall</h2>${close}</div><div class="wvbody">` +
    (!w.items
      ? '<p class="wempty">Loading…</p>'
      : w.items.length
        ? `<div class="wgrid">${w.items.map((p, i) => `<figure class="wit"><button data-socat="${i}" aria-label="Open ${esc(p.t || 'picture')}">${socMedia(p)}</button><figcaption>${p.t ? `<b>${esc(p.t)}</b>` : ''}<span>${socMarks(p.r)}</span></figcaption></figure>`).join('')}</div>`
        : `<div class="wempty"><h3>${w.off ? 'Not shared' : 'Nothing here yet'}</h3><p>${w.off ? `${esc(w.name)} keeps their wall private.` : 'Their pictures will show here.'}</p></div>`) +
    '</div>';
}
async function socReact(k) {
  const w = SOC.wall,
    x = w && w.items[w.at];
  if (!x) return;
  const was = x.r || [],
    my = was.find(r => r.me),
    next = my && my.s === k ? null : k;
  x.r = was.filter(r => !r.me).concat(next ? [{ s: next, me: true }] : []);
  socWallRender();
  try {
    if (!(await socCall('react', { friend: w.id, picture: x.id, mark: next }))) throw 0;
    if (next) buzz(15);
  } catch (e) {
    x.r = was;
    socWallRender();
    toast('The sticker did not stick. Try again in a moment.');
  }
}
/* the stickers on one of your own pictures (web/wall.js, the large view) */
const socOn = id => {
  const l = SOC.mine.filter(r => r.pic === id && SOC_ST[r.s]);
  return l.length ? `<p class="socmine">${l.map(r => `<span>${SOC_ST[r.s][0]} ${esc(r.name || 'Friend')}</span>`).join('')}</p>` : '';
};

/* ---- Settings > Account: share the wall, the public link ---- */
const socUrl = () => (NATIVE ? UPD_SITE : location.origin + location.pathname.replace(/[^/]*$/, '')) + 'm/?' + SOC.link.token;
const socSettings = () => {
  if (!SOC.on) return '';
  const l = SOC.link,
    ck = (k, on, t) => `<label class="frchk"><input type="checkbox" data-soc="${k}" ${on ? 'checked' : ''}> <span>${t}</span></label>`;
  return (
    ck('wall', socShares(), 'Let friends see my wall and leave stickers') +
    `<div class="field"><span>Public link</span><div class="row"><div class="seg"><button data-soclink="1" aria-pressed="${!!l}">On</button><button data-soclink="" aria-pressed="${!l}">Off</button></div>${l ? '<button class="ghost" data-soccopy>Copy the link</button>' : ''}</div>` +
    (l ? ck('name', l.name, 'Show my name') + ck('camps', l.camps, 'Show my camps') + `<small>Anyone with the link sees your heights and skills, without an account. Turning it off stops it for good.${frShareCamps() ? '' : ' Your camps stay hidden while "Let friends see my camps" is off.'}</small>` : '<small>A page anyone can open, read only, without an account.</small>') +
    '</div>'
  );
};
const SOC_AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
/* 22 random characters; bytes past the last full 62 are thrown away so every character is as likely */
function socToken() {
  let t = '';
  while (t.length < 22) for (const n of crypto.getRandomValues(new Uint8Array(32))) if (n < 248 && t.length < 22) t += SOC_AZ[n % 62];
  return t;
}
async function socLink(on, name, camps) {
  try {
    SOC.link = await socCall('set_public_link', { is_on: on, with_name: name, with_camps: camps, fresh: socToken() });
  } catch (e) {
    toast('It did not go through. Try again in a moment.');
  }
  renderModal();
}
document.addEventListener('change', e => {
  const t = e.target.closest('#modal [data-soc]');
  if (!t) return;
  if (t.dataset.soc === 'wall') putSettings({ wsh: t.checked ? 'on' : 'off' });
  else if (SOC.link) socLink(true, t.dataset.soc === 'name' ? t.checked : SOC.link.name, t.dataset.soc === 'camps' ? t.checked : SOC.link.camps);
});
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.soccheer) socCheer(d.soccheer);
  else if (d.socwall) socWallOpen(d.socwall);
  else if ('socx' in d) socWallClose();
  else if ('socat' in d) {
    SOC.wall.at = +d.socat;
    socWallRender();
  } else if (d.socst) socReact(d.socst);
  else if ('soclink' in d) {
    if (!!d.soclink !== !!SOC.link) socLink(!!d.soclink, false, false);
  } else if ('soccopy' in d && SOC.link)
    (navigator.clipboard ? navigator.clipboard.writeText(socUrl()) : Promise.reject()).then(
      () => (b.textContent = 'Copied'),
      () => toast(socUrl(), null, 15000)
    );
});
document.addEventListener(
  'keydown',
  e => {
    if (e.key !== 'Escape' || !SOC.wall) return;
    e.stopImmediatePropagation();
    if (SOC.wall.at >= 0) {
      SOC.wall.at = -1;
      socWallRender();
    } else socWallClose();
  },
  true
);
document.addEventListener('visibilitychange', () => !document.hidden && SOC.asked && socLoad());
{
  const t = setInterval(() => {
    if (!SB.sess || !Store.ready || !FR.loaded || document.hidden) return;
    clearInterval(t);
    socLoad();
  }, 1200);
}
