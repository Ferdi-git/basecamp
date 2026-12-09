/* ---------- What the mountain shows ----------
   Overview (Basecamp): the whole climb, every skill and session, as before.
   A skill: its own mountain, as tall as its camps. You stand at the metres of its cleared camps, so half of a
   route done is half of the mountain, whatever the other skills do: no obstacle holds you back here (its obstacles
   are shown at its milestones, for information). Sessions count on the overview only. The rules (obstacles that
   block, zones reached, the log) stay on the overview's numbers. */
/* web app: while you visit a friend's mountain, VIEWX.on = {sum, alt, render} replaces your numbers and panels */
const VIEWX = { on: null };
const vSkill = () => (UI.sel !== 'all' && sk(UI.sel)) || null;
const skillSum = s => Math.max(1, s.camps.reduce((a, c) => a + metres(c), 0));
const VSUM = () => (VIEWX.on ? Math.max(1, VIEWX.on.sum) : vSkill() ? skillSum(vSkill()) : SUM);
function skillAlt(p, s) {
  let a = 0;
  for (const c of s.camps) if (p.done[ckey(s.id, c.id)]) a += metres(c);
  return Math.min(a, skillSum(s));
}
/* obstacles on the mountain on screen, with their height on it */
function VOBS() {
  const s = vSkill();
  if (VIEWX.on) return [];
  if (!s) return OBS;
  const out = [];
  let cum = 0;
  for (const c of s.camps) {
    cum += metres(c);
    const o = OBM[ckey(s.id, c.id)];
    if (o) out.push(Object.assign({}, o, { h: cum }));
  }
  return out;
}
/* your altitude on the mountain on screen */
function vAlt(p) {
  const s = vSkill();
  if (VIEWX.on) return clamp(VIEWX.on.alt, 0, VSUM());
  return s ? skillAlt(p, s) : shownOf(p);
}
const vZone = a => Math.min(4, Math.max(0, Math.floor((a / VSUM()) * 5)));
/* a skill's cleared camps, stacked in the order they were cleared: camp id -> height on its mountain */
function vDonePos(p, s) {
  const done = s.camps
    .map((c, i) => ({ c, i, d: p.done[ckey(s.id, c.id)] }))
    .filter(x => x.d)
    .sort((x, y) => (+x.d.a || 0) - (+y.d.a || 0) || x.i - y.i);
  const m = {};
  let acc = 0;
  for (const x of done) m[x.c.id] = Math.min((acc += metres(x.c)), skillSum(s));
  return m;
}
