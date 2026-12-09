/* Routes in memory: SK (skills with camps), SUM (mountain height), OBS (obstacles). derive() rebuilds them from the saved or default routes. */
let SK = [],
  SKM = {},
  SUM = 1,
  OBS = [],
  OBM = {};
/* camp keys use '~' so they are safe as field names in the saved documents */
const ckey = (sid, cid) => sid + '~' + cid;
const metres = c => SIZE_M[c.z] + (c.ms ? MS_BONUS : 0);
const sk = id => SKM[id];
const defSkill = id => DEFAULT_SKILLS.find(s => s.id === id);

function normSkill(s, i) {
  const d = defSkill(s && s.id) || {};
  const camps = (Array.isArray(s.camps) ? s.camps : [])
    .filter(c => c && c.id)
    .map(c => ({
      id: String(c.id),
      n: String(c.n || 'Untitled camp').slice(0, 80),
      w: String(c.w || '').slice(0, 240),
      z: SIZE_M[c.z] ? c.z : 'M',
      ms: c.ms ? 1 : 0,
      d0: +c.d0 || 0,
      ...(c.ms && c.stg ? { stg: String(c.stg).slice(0, 40) } : {}),
      ...(c.ms && c.gate ? { gate: 1 } : {}),
    }));
  return {
    id: String(s.id),
    name: String(s.name || d.name || 'Skill').slice(0, 24),
    col: /^#[0-9a-f]{6}$/i.test(s.col) ? s.col : d.col || SKILL_COLS[i % SKILL_COLS.length],
    theme: THEMES[s.theme] ? s.theme : d.theme || 'dawn',
    icon: String(s.icon || d.icon || '').slice(0, 12),
    summit: String(s.summit || d.summit || '').slice(0, 160),
    about: String(s.about == null ? d.about || '' : s.about).slice(0, 1500),
    notes: String(s.notes == null ? d.notes || '' : s.notes).slice(0, 1500),
    camps,
  };
}
/* SEED: version of the "done before Basecamp" starting point. Camps with d0:N were added in seed N.
   A route saved before a seed gets that seed's new camps added at its start (once, in memory until the next save). */
const SEED = 6; /* 6: 42 milestones are their own camps, unlocked once their stage is done; obstacles below the climber count as passed */
function roadmapSkills() {
  const r = Store.get('roadmap');
  if (!(r && Array.isArray(r.skills) && r.skills.length)) return DEFAULT_SKILLS;
  const from = +r.seed || 1;
  if (from >= SEED) return r.skills;
  return r.skills.map(s => {
    const d = defSkill(s && s.id);
    if (!d || !Array.isArray(s.camps)) return s;
    const have = new Set(s.camps.map(c => c && c.id));
    const add = d.camps.filter(c => c.d0 > from && !have.has(c.id));
    return add.length ? Object.assign({}, s, { camps: add.concat(s.camps) }) : s;
  });
}
function derive() {
  SK = roadmapSkills()
    .map(normSkill)
    .filter(s => s.camps.length);
  if (!SK.length) SK = DEFAULT_SKILLS.map(normSkill);
  SKM = Object.fromEntries(SK.map(s => [s.id, s]));
  SUM = Math.max(
    1,
    SK.reduce((a, s) => a + s.camps.reduce((b, c) => b + metres(c), 0), 0)
  );
  OBS = [];
  for (const s of SK) {
    const tot = s.camps.reduce((b, c) => b + metres(c), 0);
    let cum = 0;
    s.camps.forEach((c, i) => {
      cum += metres(c);
      if (c.ms && i < s.camps.length - 1)
        OBS.push({ h: Math.round((cum / tot) * SUM), s: s.id, c: c.id, key: ckey(s.id, c.id) });
    });
  }
  OBS.sort((a, b) => a.h - b.h);
  OBS.forEach((o, k) => {
    if (k && o.h - OBS[k - 1].h < 120) o.h = OBS[k - 1].h + 120;
    o.h = Math.min(o.h, SUM - 40);
    o.name = OBN[Math.min(4, Math.floor((o.h / SUM) * 5))];
  });
  OBM = Object.fromEntries(OBS.map(o => [o.key, o]));
}
