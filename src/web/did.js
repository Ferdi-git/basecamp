/* ---------- "I just did…" (web app) ----------
   Replaces "Log a work session": something you just did goes on a skill's route as a cleared camp (never a
   milestone), placed where you are on that route (before its next open camp), so it raises your altitude like any
   camp. The form sits under the altitude; on a phone the round + of the tab bar opens it. */
const DID = { open: false, s: '', z: 'S', n: '' };

function didSkill() {
  return (sk(UI.sel) && UI.sel) || (sk(DID.s) && DID.s) || (SK[0] && SK[0].id) || '';
}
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
  const sid = DID.s && sk(DID.s) ? DID.s : didSkill();
  DID.s = sid;
  box.innerHTML =
    `<form class="didform" data-didform><div class="didrow"><select name="s" aria-label="Skill">${SK.map(s => `<option value="${esc(s.id)}" ${s.id === sid ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>` +
    `<input name="n" maxlength="80" placeholder="What did you just do?" aria-label="What you did" value="${esc(DID.n)}" required></div>` +
    `<div class="didrow"><div class="seg" role="group" aria-label="Size">${['S', 'M', 'L'].map(z => `<button type="button" data-didz="${z}" aria-pressed="${DID.z === z}">${z} · ${SIZE_M[z]} m</button>`).join('')}</div>` +
    `<button class="go">Add +${SIZE_M[DID.z]} m</button><button type="button" class="ghost" data-didx>Cancel</button></div>` +
    `<small class="ck">It goes on the ${esc(sk(sid) ? sk(sid).name : '')} route as a cleared camp, not a milestone.</small></form>`;
}
function didOpen(focus) {
  DID.open = true;
  DID.s = didSkill();
  renderDid();
  if (focus) {
    const i = $('did').querySelector('input[name=n]');
    if (i) i.focus({ preventScroll: true });
  }
}
function didClose() {
  DID.open = false;
  DID.n = '';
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

$('main').addEventListener('click', e => {
  const b = e.target.closest('#did button');
  if (!b) return;
  const d = b.dataset;
  if ('didopen' in d) didOpen(true);
  else if ('didx' in d) didClose();
  else if (d.didz) {
    DID.z = d.didz;
    const f = $('did').querySelector('form');
    if (f) DID.n = f.elements.n.value;
    renderDid();
  }
});
$('main').addEventListener('change', e => {
  if (e.target.closest('#did select')) {
    DID.s = e.target.value;
    DID.n = $('did').querySelector('input[name=n]').value;
    renderDid();
  }
});
$('main').addEventListener('input', e => {
  if (e.target.closest('#did input[name=n]')) DID.n = e.target.value;
});
$('main').addEventListener('submit', e => {
  const f = e.target.closest('[data-didform]');
  if (!f) return;
  e.preventDefault();
  if (quickDone(f.elements.s.value, f.elements.n.value, DID.z)) {
    DID.s = f.elements.s.value;
    didClose();
  }
});
renderDid();
