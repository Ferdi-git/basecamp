/* ---------- First skill (web app): a new account picks what to climb first ----------
   Shown once, on a new account that still has only the starter skill ("My first skill", nothing cleared).
   Step 1: pick an idea (or type your own). Step 2: name and summit, prefilled. "Start climbing" turns the starter
   skill into that one (same camps, renamed). "Not now" or any choice never shows it again on this device. */
const OB_IDEAS = [
  ['Coding', 'code', '#3fa7ff', 'Build and ship an app of my own'],
  ['Game dev', 'gamepad', '#7d86ff', 'Publish a small game people can play'],
  ['3D art', 'cube', '#f5a524', 'Make a 3D render I am proud to show'],
  ['Drawing', 'pen', '#ff6fae', 'Draw a full scene from my imagination'],
  ['Music', 'music', '#4fc96b', 'Play a whole song from start to finish'],
  ['Singing', 'mic', '#ff7a45', 'Sing a song in front of friends'],
  ['A language', 'globe', '#13b8b8', 'Hold a 20-minute conversation'],
  ['Writing', 'book', '#a78bfa', 'Finish a short story'],
  ['Photography', 'camera', '#ff7a45', 'A series of 10 photos worth printing'],
  ['Electronics', 'chip', '#13b8b8', 'Build a gadget that works'],
  ['Fitness', 'dumbbell', '#e0484d', 'Run 10 km without stopping'],
  ['Science', 'flask', '#4fc96b', 'Explain a big idea to someone else'],
];
const OB = { step: 0, pick: null, name: '', summit: '' };
const obKey = 'basecamp:onb';
function obWanted() {
  try {
    if (localStorage.getItem(obKey)) return false;
  } catch (e) {}
  return Store.ready && SK.length === 1 && SK[0].id === 'first' && SK[0].name === 'My first skill' && !doneCount('first') && canWrite();
}
function obDone() {
  try {
    localStorage.setItem(obKey, '1');
  } catch (e) {}
  const o = $('onb');
  if (o) o.remove();
}
function obRender() {
  let o = $('onb');
  if (!o) {
    o = document.createElement('div');
    o.id = 'onb';
    o.setAttribute('role', 'dialog');
    o.setAttribute('aria-modal', 'true');
    o.setAttribute('aria-labelledby', 'onbt');
    document.body.appendChild(o);
  }
  const ic = k => (ICONS[k] ? ICONS[k] : '');
  if (OB.step === 0) {
    o.innerHTML =
      `<div class="onb-card"><p class="onb-k">Welcome to Basecamp</p><h2 id="onbt">What do you want to get better at?</h2>` +
      `<p class="onb-s">Pick your first skill. It becomes your mountain: every camp you clear takes you higher. You can add more skills later.</p>` +
      `<div class="onb-grid">${OB_IDEAS.map(([n, i, c], j) => `<button class="onb-idea" data-obi="${j}" style="--c:${c}"><span class="onb-ic">${ic(i)}</span>${esc(n)}</button>`).join('')}</div>` +
      `<form class="onb-own" data-obown><input name="n" maxlength="24" placeholder="Something else…" aria-label="Your own skill"><button class="go">Next</button></form>` +
      `<button class="link onb-skip" data-obskip>Not now</button></div>`;
  } else {
    const p = OB.pick || ['', 'peak', '#7d86ff', ''];
    o.innerHTML =
      `<div class="onb-card"><button class="link onb-back" data-obback>&lsaquo; Back</button><p class="onb-k">Your first mountain</p>` +
      `<div class="onb-hero" style="--c:${p[2]}"><span class="onb-ic big">${ic(p[1]) || ic('peak')}</span></div>` +
      `<label class="onb-f"><span>Skill</span><input data-obname maxlength="24" value="${esc(OB.name)}"></label>` +
      `<label class="onb-f"><span>Your summit: the big goal</span><input data-obsum maxlength="160" value="${esc(OB.summit)}" placeholder="What does reaching the top look like?"></label>` +
      `<p class="onb-s">You start with three small camps to clear. For a real route made for you, open Settings, then Mountains, then Import from Claude.</p>` +
      `<button class="go onb-go" data-obgo>Start climbing</button></div>`;
  }
  const f = o.querySelector('input');
  if (f && OB.step === 1) setTimeout(() => f.focus({ preventScroll: true }), 50);
}
function obStart() {
  const name = cleanTitle(OB.name || '').slice(0, 24) || 'My first skill',
    summit = cleanTitle(OB.summit || '').slice(0, 160) || 'Your big goal: set it in Settings, Mountains',
    p = OB.pick,
    s0 = SK[0],
    s = Object.assign({}, s0, {
      name,
      summit,
      col: p ? p[2] : s0.col,
      icon: p ? p[1] : 'peak',
      camps: [
        { id: 'goal', n: 'Get set up', w: `What you need for ${name} is ready, and you tried it once`, z: 'S' },
        { id: 'route', n: 'Learn the basics', w: 'You can do the simplest version on your own', z: 'S' },
        { id: 'first', n: 'First milestone', w: 'A first small result you can show', z: 'M', ms: 1, stg: 'Getting started' },
      ],
    });
  Store.put('roadmap', { skills: [normSkill(s, 0)], seed: SEED });
  derive();
  renderAll();
  obDone();
  toast(`Your ${name} mountain is ready. Clear your first camp from Route.`);
}
document.addEventListener('click', e => {
  if (!e.target.closest('#onb')) return;
  const b = e.target.closest('[data-obi],[data-obskip],[data-obback],[data-obgo]');
  if (!b) return;
  const d = b.dataset;
  if (d.obi != null) {
    OB.pick = OB_IDEAS[+d.obi];
    OB.name = OB.pick[0];
    OB.summit = OB.pick[3];
    OB.step = 1;
    obRender();
  } else if (d.obskip != null) obDone();
  else if (d.obback != null) {
    OB.step = 0;
    obRender();
  } else if (d.obgo != null) obStart();
});
document.addEventListener('input', e => {
  if (e.target.matches('#onb [data-obname]')) OB.name = e.target.value;
  else if (e.target.matches('#onb [data-obsum]')) OB.summit = e.target.value;
});
document.addEventListener('submit', e => {
  const f = e.target.closest('#onb [data-obown]');
  if (!f) return;
  e.preventDefault();
  const n = cleanTitle(f.elements.n.value || '').slice(0, 24);
  if (!n) return f.elements.n.focus();
  OB.pick = null;
  OB.name = n;
  OB.summit = '';
  OB.step = 1;
  obRender();
});
/* checked every couple of seconds (cheap): once the account's data is in and no other window is open */
const obTimer = setInterval(() => {
  if (!Store.ready || !$('modal').hidden || $('onb')) return;
  if (obWanted()) obRender();
  else clearInterval(obTimer);
}, 1500);
