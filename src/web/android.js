/* ---------- What only the Android app can do ----------
   The phone side is native/android-parts/ (Java); this is the page's side. The page sends its state (height, zone, next
   camps) for the home screen widgets, the Sunday reminder, the lock screen line and the zone icon, and opens the right
   place when the app is started from a shortcut, a widget or a picture shared from another app.
   Older app builds don't have the phone side: andOn() is false there and nothing of this shows.
   The switches are kept on the phone (localStorage), not in the account: each phone has its own. */
function andOn() {
  const C = window.Capacitor;
  return !!(C && C.nativePromise && Array.isArray(C.PluginHeaders) && C.PluginHeaders.some(h => h && h.name === 'Basecamp'));
}
const andCall = (m, o) => window.Capacitor.nativePromise('Basecamp', m, o || {});
const AND_KEY = 'basecamp:android',
  AND = { set: { remind: false, icon: false, live: '', goal: 200, name: '', day: '' }, sent: '' };
try {
  Object.assign(AND.set, JSON.parse(localStorage.getItem(AND_KEY) || '{}'));
} catch (e) {}
const andFile = b64 => new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], '', { type: 'image/jpeg' });
/* the start of the chosen day, in this phone's time */
const andDay = () => (/^\d{4}-\d\d-\d\d$/.test(AND.set.day) ? +new Date(AND.set.day + 'T00:00') : 0);

function andState() {
  if (!SB.sess) return {};
  if (!Store.ready || !SK.length) return null;
  const p = P(),
    s = AND.set,
    a = shownOf(p),
    skills = SK.map(k => {
      const c = nextCamp(k.id);
      return { id: k.id, n: k.name, last: +p.last[k.id] || +p.created || Date.now(), nx: c ? c.n : '' };
    }),
    /* the next camp of the skill climbed last */
    cur = skills.filter(k => k.nx).sort((x, y) => (+p.last[y.id] || 0) - (+p.last[x.id] || 0))[0],
    o = { alt: a, pct: Math.round((a / SUM) * 100), zone: zoneOf(a), zn: ZN[zoneOf(a)], camp: cur ? cur.nx : '', skill: cur && SK.length > 1 ? cur.n : '', skills, idle: LIMIT(), remind: !!s.remind, icon: !!s.icon };
  if (s.live === 'date' && andDay() > Date.now()) o.live = { k: 'date', n: s.name || 'Your date', at: andDay() };
  else if (s.live === 'week') {
    const by = {},
      from = dayStart(Date.now()) - 7 * DAY;
    for (const e of p.log) if (e.t >= from) by[dayStart(e.t)] = (by[dayStart(e.t)] || 0) + (+e.m || 0);
    o.live = { k: 'week', goal: s.goal, days: Object.entries(by).map(([d, m]) => [+d, m]) };
  }
  return o;
}
/* only when something changed */
function andSync() {
  const o = andState(),
    j = o && JSON.stringify(o);
  if (!j || j === AND.sent) return;
  AND.sent = j;
  andCall('sync', o).catch(() => (AND.sent = ''));
}
function andPut(patch) {
  Object.assign(AND.set, patch);
  try {
    localStorage.setItem(AND_KEY, JSON.stringify(AND.set));
  } catch (e) {}
  andSync();
}
/* a switch that shows notifications: Android asks once, then only its own settings can allow them */
async function andNotify(patch) {
  const r = await andCall('askNotify').catch(() => null);
  if (r && r.ok) andPut(patch);
  else toast("Notifications are off for Basecamp. Turn them on in the phone's settings, then try again.");
  if (MODAL.kind === 'settings' && !$('modal').hidden) renderModal();
}

/* ---- started from a shortcut, a widget or a shared picture ---- */
async function andGo() {
  /* what was asked stays with the phone until the climb is loaded */
  if (AND.going || !SB.sess || !Store.ready || !SK.length || !SHOWX.ns) return;
  AND.going = true;
  try {
    const r = await andCall('take');
    if (!r.go) return;
    if (!$('modal').hidden) closeModal();
    if ($('replay')) rpClose();
    if (WALL.open) wallClose();
    if (r.go === 'did') {
      ffSheet('did');
      const i = $('did').querySelector('input[name=n]');
      if (i) i.focus({ preventScroll: true });
    } else if (r.go === 'camp') ffSheet('next');
    else if (r.go === 'photo' || r.go === 'share') {
      wallOpen();
      if (r.error) return toast('That picture could not be read. Save it to the phone first, then add it from here.');
      const image = r.image || (r.go === 'photo' ? (await andCall('pick')).image : '');
      if (image) wallAdd([andFile(image)]);
    }
  } catch (e) {
    toast('That did not open. Try again from inside the app.');
  } finally {
    AND.going = false;
  }
}

/* ---- saying it, saving the replay ---- */
async function andHear() {
  if (FF.on) ffSheet('did');
  else if (!DID.open) didOpen(false);
  try {
    const t = String((await andCall('listen')).text || '').trim().slice(0, 80);
    if (!t) return;
    DID.n = t;
    const i = $('did').querySelector('input[name=n]');
    if (i) i.value = t;
    didReplan();
  } catch (e) {
    toast('This phone has no voice typing. Type it instead.');
  }
}
function andGive(blob, name) {
  const r = new FileReader();
  r.onload = () => andCall('give', { name, type: blob.type, data: String(r.result).split(',')[1] }).catch(() => toast('The file could not be shared. Try again.'));
  r.readAsDataURL(blob);
}

/* ---- Settings > Look ---- */
function andSettings() {
  if (!andOn()) return '';
  const s = AND.set,
    sw = (k, on) => `<div class="seg"><button data-and="${k}" data-on="1" aria-pressed="${on}">On</button><button data-and="${k}" data-on="" aria-pressed="${!on}">Off</button></div>`,
    live = [['', 'Off'], ['week', 'This week'], ['date', 'A date']];
  return (
    `<h3 class="sset">This phone</h3>` +
    `<div class="field"><span>Sunday reminder</span><div class="row">${sw('remind', !!s.remind)}</div><small>Sunday at 18:00, only if a skill has waited ${LIMIT()} days or more. Never more than one a week.</small></div>` +
    `<div class="field"><span>On the lock screen</span><div class="row"><div class="seg">${live.map(([k, l]) => `<button data-and="live" data-on="${k}" aria-pressed="${s.live === k}">${l}</button>`).join('')}</div></div>` +
    (s.live === 'week' ? `<div class="row andgoal"><span>Goal</span><div class="seg"><button data-and="goal" data-on="-50" aria-label="Lower goal">−</button><button disabled>${s.goal} m</button><button data-and="goal" data-on="50" aria-label="Higher goal">+</button></div></div>` : '') +
    (s.live === 'date'
      ? `<div class="row anddate"><input data-andf="name" maxlength="40" placeholder="Exam" aria-label="What is on that date" value="${esc(s.name)}"><input type="date" data-andf="day" aria-label="Date" value="${esc(s.day)}"></div>`
      : '') +
    `<small>${s.live === 'date' ? 'Counts the days left.' : s.live === 'week' ? 'The metres you climbed in the last 7 days.' : 'One quiet line: your week, or the days left before a date.'}</small></div>` +
    `<div class="field"><span>App icon follows your zone</span><div class="row">${sw('icon', !!s.icon)}</div><small>It changes when you leave the app. Some phones move the icon to another spot on the home screen when it does.</small></div>`
  );
}
document.addEventListener('click', e => {
  const b = e.target.closest('#modal [data-and]');
  if (!b) return;
  const k = b.dataset.and,
    v = b.dataset.on;
  if (k === 'goal') andPut({ goal: clamp(AND.set.goal + +v, 50, 2000) });
  else if (k === 'icon') andPut({ icon: !!v });
  else if (!v) andPut({ [k]: k === 'live' ? '' : false });
  else return void andNotify({ [k]: k === 'live' ? v : true });
  renderModal();
});
document.addEventListener('change', e => {
  const t = e.target.closest('#modal [data-andf]');
  if (t) andPut({ [t.dataset.andf]: t.value.trim() });
});

if (andOn()) {
  window.addEventListener('basecampgo', andGo);
  /* leaving the app is when the widgets are looked at */
  document.addEventListener('visibilitychange', () => (document.hidden ? andSync() : andGo()));
  setInterval(() => {
    andSync();
    if (!AND.first && Store.ready && SHOWX.ns) {
      AND.first = true;
      andGo();
    }
  }, 1500);
}
