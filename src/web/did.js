/* ---------- "I just did…" (web app) ----------
   Replaces "Log a work session": type (or say) one line and the app guesses the skill, the size and, when it is a
   camp already waiting on your route, that camp; you check and confirm. Something new goes on the route as a cleared
   camp (never a milestone), just before the skill's next open camp, so it raises your altitude like any camp.
   Holding the round + (or the microphone) listens instead of typing, where the browser can. */
const DID = { open: false, s: '', z: 'S', n: '', sSet: false, zSet: false, fresh: false, hit: null, rec: null };

const didNorm = t =>
  String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
const DID_STOP = new Set('the a an i my me and or of to in on for with from it is was did just done finished made make new some first le la les un une des de du et j ai fait mon ma mes pour avec sur dans'.split(' '));
const didWords = t => [...new Set(didNorm(t).split(/[^a-z0-9+#]+/).filter(w => w.length > 1 && !DID_STOP.has(w)))];
/* two words that mean the same thing: equal, or the same beginning (pointer / pointers, model / modeling) */
const didSame = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a) || a.slice(0, 6) === b.slice(0, 6)));
/* words that point to a kind of skill, by the words in the skill's own name or icon */
const DID_HINTS = [
  [/42|\bc\b|code|coding|dev|program|terminal/, 'code function bug makefile compile malloc pointer struct leak valgrind norminette exam shell git script test parser algorithm'],
  [/unity|game|gamepad/, 'game player level scene prefab script enemy collider ui shader animation controller unity build jam'],
  [/blender|3d|cube|orbit/, 'render model modeling mesh uv texture sculpt rig material light topology blender animation node scene'],
  [/draw|pen|art|palette|paint/, 'drew draw drawing sketch portrait anatomy perspective line colour color paint painting shading'],
  [/music|guitar|piano|drum/, 'chord song riff scale practice played play rhythm solo melody beat'],
  [/sing|voice|\bmic\b/, 'sang sing song note breath warmup karaoke'],
  [/language|globe|english|french|spanish|japanese|german/, 'vocabulary words grammar conversation spoke speak verb lesson listening'],
  [/fit|run|dumbbell|gym|sport/, 'ran run km workout gym pushups squat swim bike training'],
  [/photo|camera/, 'photo photos shot shoot edit lightroom portrait'],
  [/film|video/, 'video edit cut montage filmed clip'],
  [/writ|book|read/, 'wrote write chapter page pages story read essay'],
  [/electro|chip|tama/, 'solder pcb circuit sensor board firmware arduino esp32 sprite screen battery'],
];
function didGuess(text) {
  const ws = didWords(text),
    has = w => ws.some(x => didSame(x, w)),
    out = { s: '', z: 'S', hit: null };
  if (!ws.length) return out;
  /* the skill: its name counts most, then its camps, then the usual words of that kind of skill */
  let best = 0;
  for (const s of SK) {
    let v = didWords(s.name).filter(has).length * 6;
    v += Math.min(6, didWords(s.camps.map(c => c.n).join(' ')).filter(has).length * 2);
    v += Math.min(2, didWords(s.camps.map(c => c.w).join(' ') + ' ' + s.summit).filter(has).length * 0.5);
    const nm = didNorm(s.name),
      id = DID_HINTS.some(([re]) => re.test(nm)) ? nm : didNorm(s.icon);
    for (const [re, l] of DID_HINTS) if (re.test(id)) v += Math.min(5, l.split(' ').filter(has).length * 2.5);
    if (v > best) {
      best = v;
      out.s = s.id;
    }
  }
  /* a camp already waiting: most of its words are in the line */
  let top = 0.49;
  for (const s of SK)
    s.camps.forEach((c, i) => {
      if (isDone(s.id, c.id) || gateLeft(s.id, i).length) return;
      const cw = didWords(c.n),
        n = cw.filter(has).length;
      if (!n || (n === 1 && cw.length > 1 && !cw.some(w => w.length > 4 && ws.includes(w)))) return;
      const v = n / cw.length + (s.id === out.s ? 0.2 : 0) + (openIdx(s.id).includes(i) ? 0.1 : 0);
      if (v > top) {
        top = v;
        out.hit = { s: s.id, c: c.id };
      }
    });
  /* the size: a duration, else words for something big or finished */
  const t = didNorm(text),
    h = /(\d+(?:[.,]\d+)?)\s*(?:h\b|hours?|heures?)/.exec(t),
    d = /(\d+)\s*(?:days?|jours?|weeks?|semaines?)/.exec(t);
  if (h) out.z = parseFloat(h[1].replace(',', '.')) > 5 ? 'L' : parseFloat(h[1].replace(',', '.')) >= 2 ? 'M' : 'S';
  else if (d || /\b(all day|whole day|weekend|published|released|shipped|launched|exam|entire|toute la journee|publie|sorti)\b/.test(t)) out.z = 'L';
  else if (/\b(finished|completed|project|full|chapter|built|validated|fini|termine|projet|complet|valide)\b/.test(t)) out.z = 'M';
  return out;
}

function didSkill() {
  return (sk(UI.sel) && UI.sel) || (sk(DID.s) && DID.s) || (SK[0] && SK[0].id) || '';
}
/* the part under the text field: what the app understood, each piece one tap to change */
function didPlan() {
  const g = didGuess(DID.n);
  if (!DID.sSet) DID.s = g.s || didSkill();
  if (!DID.zSet) DID.z = g.z;
  DID.hit = g.hit && (!DID.sSet || g.hit.s === DID.s) ? g.hit : null;
  const c = DID.hit && !DID.fresh ? sk(DID.hit.s).camps.find(x => x.id === DID.hit.c) : null,
    hc = DID.hit && sk(DID.hit.s).camps.find(x => x.id === DID.hit.c),
    s = sk(c ? DID.hit.s : DID.s);
  let h = '';
  if (hc)
    h += `<div class="didhit"><button type="button" data-didfresh="0" aria-pressed="${!DID.fresh}">${tile(sk(DID.hit.s))}<span><small>A camp on your route</small><b>${esc(hc.n)}</b></span></button><button type="button" data-didfresh="1" aria-pressed="${!!DID.fresh}"><span><small>Or</small><b>Something new</b></span></button></div>`;
  if (!c) {
    if (SK.length > 1) h += `<div class="didsk" role="group" aria-label="Skill">${SK.map(k => `<button type="button" data-dids="${esc(k.id)}" aria-pressed="${k.id === DID.s}">${tile(k)}${esc(k.name)}</button>`).join('')}</div>`;
    h += `<div class="didrow"><div class="seg" role="group" aria-label="Size">${['S', 'M', 'L'].map(z => `<button type="button" data-didz="${z}" aria-pressed="${DID.z === z}">${z} · ${SIZE_M[z]} m</button>`).join('')}</div></div>`;
  }
  return h + `<div class="didrow"><button class="go">${c ? `Clear it, +${metres(c)} m` : `Add to ${esc(s ? s.name : '')}, +${SIZE_M[DID.z]} m`}</button><button type="button" class="ghost" data-didx>Cancel</button></div>`;
}
const DID_MIC = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="7.5" y="2.5" width="5" height="9" rx="2.5"/><path d="M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5"/></svg>';
function renderDid() {
  let box = $('did');
  if (!box) {
    box = document.createElement('div');
    box.id = 'did';
    box.className = 'did';
    $('stage').before(box);
  }
  box.classList.toggle('closed', !DID.open);
  if (!DID.open) {
    box.innerHTML = `<button class="didbtn" data-didopen><span class="didplus" aria-hidden="true">+</span><span>I just did…</span><small>add it as a cleared camp</small></button>`;
    return;
  }
  box.innerHTML =
    `<form class="didform" data-didform><div class="didrow didline"><input name="n" maxlength="80" placeholder="What did you just do?" aria-label="What you did" value="${esc(DID.n)}" autocomplete="off" required>${didCanHear() ? `<button type="button" class="didmic" data-didmic aria-label="Say it" title="Say it">${DID_MIC}</button>` : ''}</div>` +
    `<div class="didplan">${didPlan()}</div></form>`;
}
/* refresh the guess without touching the field being typed in */
function didReplan() {
  const p = $('did').querySelector('.didplan');
  if (p) p.innerHTML = didPlan();
}
function didOpen(focus) {
  Object.assign(DID, { open: true, s: didSkill(), sSet: false, zSet: false, fresh: false, hit: null });
  renderDid();
  if (focus) {
    const i = $('did').querySelector('input[name=n]');
    if (i) i.focus({ preventScroll: true });
  }
}

/* ---- saying it ---- */
const didCanHear = () => andOn() || (!NATIVE && !!(window.SpeechRecognition || window.webkitSpeechRecognition));
function didHear() {
  if (DID.rec) return;
  if (andOn()) return void andHear();
  if (!didCanHear()) return toast('This browser cannot listen. Type it instead.');
  const R = window.SpeechRecognition || window.webkitSpeechRecognition,
    r = new R();
  r.lang = navigator.language || 'en-US';
  r.interimResults = true;
  r.onresult = e => {
    DID.n = [...e.results].map(x => x[0].transcript).join(' ').trim().slice(0, 80);
    const i = $('did').querySelector('input[name=n]');
    if (i) i.value = DID.n;
    didReplan();
  };
  r.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('The microphone is blocked for this site. Allow it in the browser, or type it.');
    else if (e.error === 'no-speech') toast('Nothing heard. Try again, or type it.');
    else if (e.error !== 'aborted') toast('Listening is not available right now. Type it instead.');
  };
  r.onend = () => {
    DID.rec = null;
    document.body.classList.remove('hearing');
    const i = $('did').querySelector('input[name=n]');
    if (i) i.placeholder = 'What did you just do?';
  };
  if (FF.on) ffSheet('did');
  else if (!DID.open) didOpen(false);
  try {
    r.start();
  } catch (e) {
    return;
  }
  DID.rec = r;
  buzz(20);
  document.body.classList.add('hearing');
  const i = $('did').querySelector('input[name=n]');
  if (i) i.placeholder = 'Listening…';
}
/* hold the round +: listen while it is held; a tap still opens the form */
{
  let t = 0,
    held = false;
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('.ffplus') || !didCanHear()) return;
    held = false;
    clearTimeout(t);
    t = setTimeout(() => {
      held = true;
      didHear();
    }, 450);
  });
  for (const ev of ['pointerup', 'pointercancel'])
    document.addEventListener(ev, () => {
      clearTimeout(t);
      if (held && DID.rec) DID.rec.stop();
    });
  document.addEventListener(
    'click',
    e => {
      if (!held) return;
      held = false;
      if (e.target.closest('.ffplus')) e.stopImmediatePropagation(), e.preventDefault();
    },
    true
  );
  document.addEventListener('contextmenu', e => e.target.closest('.ffplus') && e.preventDefault());
}
function didClose() {
  DID.open = false;
  DID.n = '';
  if (DID.rec) DID.rec.abort();
  renderDid();
}
/* add the camp to the route (just before the skill's next open camp) and clear it */
function quickDone(sid, n, z) {
  if (!canWrite()) return false;
  const s = sk(sid);
  n = String(n || '').trim().slice(0, 80);
  if (!s || !n || !SIZE_M[z]) return false;
  const skills = clone(roadmapSkills()),
    raw = skills.find(x => x && x.id === sid);
  if (!raw || !Array.isArray(raw.camps)) return false;
  const nx = nextCamp(sid),
    at = nx ? raw.camps.findIndex(c => c && c.id === nx.id) : -1,
    c = { id: uid(), n, w: 'Done: added with "I just did…"', z, ms: 0 };
  raw.camps.splice(at < 0 ? raw.camps.length : at, 0, c);
  Store.put('roadmap', { skills, seed: SEED });
  derive();
  clearCamp(sid, c.id);
  return true;
}

document.addEventListener('click', e => {
  const b = e.target.closest('#did button');
  if (!b) return;
  const d = b.dataset;
  if ('didopen' in d) didOpen(true);
  else if ('didx' in d) didClose();
  else if ('didmic' in d) DID.rec ? DID.rec.stop() : didHear();
  else {
    if (d.didz) Object.assign(DID, { z: d.didz, zSet: true });
    else if (d.dids) Object.assign(DID, { s: d.dids, sSet: true });
    else if (d.didfresh) DID.fresh = d.didfresh === '1';
    else return;
    didReplan();
  }
});
document.addEventListener('input', e => {
  if (!e.target.closest('#did input[name=n]')) return;
  DID.n = e.target.value;
  didReplan();
});
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-didform]');
  if (!f) return;
  e.preventDefault();
  DID.n = f.elements.n.value;
  didPlan();
  if (DID.hit && !DID.fresh) {
    const h = DID.hit;
    if (!canWrite()) return;
    didClose();
    clearCamp(h.s, h.c);
  } else if (quickDone(DID.s, DID.n, DID.z)) didClose();
});
renderDid();
