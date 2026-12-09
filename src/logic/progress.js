/* Progress document and the climbing rules: totals, altitude, idle days, obstacles, events from a climb (act). */
let starter = null;
function makeStarter() {
  const p = {
    v: 1,
    seed: 1,
    created: Date.now(),
    done: {},
    ever: {},
    ses: {},
    last: {},
    passed: {},
    block: null,
    log: [],
    wid: '',
  };
  applySeeds(p, 0);
  return p;
}
/* Mark camps done before Basecamp (seeds newer than `from`) without counting a climb:
   no log entry, no idle reset. Obstacles already below the new altitude count as passed. */
function applySeeds(p, from) {
  let a = 0;
  for (const k in p.done) {
    const d = p.done[k];
    if (d && !d.t) a = Math.max(a, +d.a || 0);
  }
  const added = [];
  for (const d of DEFAULT_SKILLS)
    for (const c of d.camps) {
      if (!(c.d0 > from)) continue;
      const s = sk(d.id),
        k = ckey(d.id, c.id);
      if (!s || !s.camps.some(x => x.id === c.id) || p.done[k] || p.ever[k]) continue;
      a += metres(c);
      p.done[k] = { t: 0, a };
      p.ever[k] = 1;
      added.push(k);
    }
  const tot = totalOf(p);
  for (const k of added) p.done[k].a = Math.min(p.done[k].a, tot);
  for (const o of OBS)
    if (o.h <= tot && !p.passed[o.key] && p.block !== o.key) p.passed[o.key] = p.created || Date.now();
  p.seed = SEED;
}
function P() {
  const p = Store.get('progress');
  if (p && typeof p === 'object' && p.done) return normP(p);
  return starter || (starter = makeStarter());
}
function normP(p) {
  for (const k of ['done', 'ever', 'ses', 'last', 'passed']) if (!p[k] || typeof p[k] !== 'object') p[k] = {};
  if (!Array.isArray(p.log)) p.log = [];
  if (!p.created) p.created = Date.now();
  if ((+p.seed || 1) < SEED) applySeeds(p, +p.seed || 1);
  return p;
}
function totalOf(p) {
  let t = 0;
  for (const s of SK) {
    for (const c of s.camps) if (p.done[ckey(s.id, c.id)]) t += metres(c);
    t += SESSION_M * (+p.ses[s.id] || 0);
  }
  return t;
}
function blockOf(p) {
  return p.block && OBM[p.block] ? OBM[p.block] : null;
}
function shownOf(p) {
  const b = blockOf(p);
  return b ? b.h : Math.min(totalOf(p), SUM);
}
const zoneOf = a => Math.min(4, Math.max(0, Math.floor((a / SUM) * 5)));
function idleOf(p, sid) {
  const t = p.last[sid] || p.created || Date.now();
  return Math.max(0, daysBetween(t, Date.now()));
}
const total = () => totalOf(P()),
  shown = () => shownOf(P()),
  idle = sid => idleOf(P(), sid);
const isDone = (sid, cid, p) => !!(p || P()).done[ckey(sid, cid)];

function checkObs(p) {
  if (blockOf(p)) return;
  p.block = null;
  const tot = totalOf(p),
    lim = LIMIT();
  for (const o of OBS) {
    if (p.passed[o.key]) continue;
    if (o.h > tot) break;
    if (p.done[o.key] || idleOf(p, o.s) < lim) {
      p.passed[o.key] = Date.now();
      continue;
    }
    p.block = o.key;
    return;
  }
}
/* A fresh climb (a session, or a camp never cleared before) resets the skill's idle days
   and is the only thing that gets the climber past an obstacle tied to that skill. */
function act(p, sid, fresh, at) {
  const s0 = shownOf(p),
    z0 = zoneOf(s0),
    was = blockOf(p),
    ev = [];
  if (fresh) p.last[sid] = Math.max(+p.last[sid] || 0, at || Date.now());
  if (was && fresh && was.s === sid) {
    p.passed[was.key] = Date.now();
    p.block = null;
    ev.push({ k: 'cleared', o: was });
  }
  checkObs(p);
  const b = blockOf(p);
  if (b && (!was || b.key !== was.key)) ev.push({ k: 'blocked', o: b });
  const s1 = shownOf(p),
    z1 = zoneOf(s1);
  if (z1 > z0) ev.push({ k: 'zone', z: z1 });
  if (s1 >= SUM && s0 < SUM) ev.push({ k: 'top' });
  return ev;
}
function pushLog(p, e) {
  p.log.push(e);
  if (p.log.length > 1 && e.t < p.log[p.log.length - 2].t) p.log.sort((a, b) => a.t - b.t);
  if (p.log.length > 400) p.log.splice(0, p.log.length - 400);
}
/* a skill named by id or by name, any case ("unity", "Unity", "tama", "Tamagotchi") */
function skillByName(x) {
  x = String(x || '')
    .trim()
    .toLowerCase();
  return SK.find(s => s.id.toLowerCase() === x || s.name.toLowerCase() === x) || null;
}

/* stats from the log */
function streak() {
  const days = new Set(P().log.map(e => isoDay(e.t)));
  let n = 0,
    t = Date.now();
  if (!days.has(isoDay(t))) t -= DAY;
  while (days.has(isoDay(t))) {
    n++;
    t -= DAY;
  }
  return n;
}
function weekMetres() {
  const from = dayStart(Date.now()) - 6 * DAY;
  return P()
    .log.filter(e => e.t >= from)
    .reduce((a, e) => a + (e.m || 0), 0);
}
