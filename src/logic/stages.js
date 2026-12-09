/* Stages: which camps are open now, the milestone that closes each stage, 42 milestone locks. */
function nextIdx(sid, p) {
  const s = sk(sid);
  return s ? s.camps.findIndex(c => !isDone(sid, c.id, p)) : -1;
}
function nextCamp(sid) {
  const i = nextIdx(sid);
  return i < 0 ? null : sk(sid).camps[i];
}
/* camps open now: from the first open camp up to the next big milestone, to clear in any order */
function openIdx(sid, p) {
  const s = sk(sid);
  if (!s) return [];
  const i0 = nextIdx(sid, p),
    out = [];
  if (i0 < 0) return out;
  for (let i = i0; i < s.camps.length; i++) {
    const c = s.camps[i];
    if (!isDone(sid, c.id, p) && !gateLeft(sid, i, p).length) out.push(i);
    if (c.ms) break;
  }
  return out;
}
/* the camps of the stage a milestone closes (the ones before it, back to the previous milestone) */
function stageCamps(s, i) {
  const out = [];
  for (let j = i - 1; j >= 0 && !s.camps[j].ms; j--) out.unshift(s.camps[j]);
  return out;
}
/* gated milestones (42): locked until every camp of their stage is done, then you clear them yourself */
function gateLeft(sid, i, p) {
  const s = sk(sid),
    c = s && s.camps[i];
  return c && c.gate ? stageCamps(s, i).filter(x => !isDone(sid, x.id, p)) : [];
}
/* undoing a stage camp locks its gated milestone again (its clear is taken back) */
function dropGates(p, sid) {
  const s = sk(sid),
    out = [];
  if (!s) return out;
  s.camps.forEach((c, i) => {
    const k = ckey(sid, c.id);
    if (!c.gate || !p.done[k] || !gateLeft(sid, i, p).length) return;
    delete p.done[k];
    for (let n = p.log.length - 1; n >= 0; n--) {
      const e = p.log[n];
      if (e.k === 'c' && e.s === sid && e.c === c.id) {
        p.log.splice(n, 1);
        break;
      }
    }
    out.push(c);
  });
  return out;
}
const openCamps = sid => openIdx(sid).map(i => sk(sid).camps[i]);
/* stages: the camps up to and including each big milestone (the milestone closes its stage) */
function stageOf(s, i) {
  let n = 1,
    first = 0;
  for (let j = 0; j < i; j++)
    if (s.camps[j].ms) {
      n++;
      first = j + 1;
    }
  let name = '';
  for (let j = i; j < s.camps.length; j++)
    if (s.camps[j].ms) {
      name = s.camps[j].stg || '';
      break;
    }
  return { n, first, name };
}
/* 42 numbers its stages by milestone (Milestone 0 is Libft); other skills count from 1 */
const stageNum = st => (/^Milestone \d+$/.test(st.name) ? +st.name.slice(10) : st.n);
function doneCount(sid) {
  return sk(sid).camps.filter(c => isDone(sid, c.id)).length;
}
function skillMetres(sid) {
  const s = sk(sid);
  let got = 0,
    tot = 0;
  for (const c of s.camps) {
    tot += metres(c);
    if (isDone(sid, c.id)) got += metres(c);
  }
  return { got, tot };
}
