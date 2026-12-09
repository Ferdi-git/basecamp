/* Clear, undo, mark done before Basecamp, log a session. */
function clearCamp(sid, cid) {
  if (!canWrite()) return;
  const s = sk(sid),
    c = s && s.camps.find(x => x.id === cid);
  if (!c) return;
  if (locked(sid, c)) return;
  const p = normP(clone(P())),
    k = ckey(sid, cid);
  if (p.done[k]) return;
  const fresh = !p.ever[k];
  p.ever[k] = Date.now();
  p.done[k] = { t: Date.now(), a: 0 };
  const ev = act(p, sid, fresh);
  p.done[k].a = Math.round(shownOf(p));
  pushLog(p, { t: Date.now(), s: sid, k: 'c', c: cid, m: metres(c), f: fresh ? 1 : 0 });
  if (c.gate && fresh) ev.push({ k: 'milestone', s: sid, c });
  if (s.camps.every(x => p.done[ckey(sid, x.id)])) ev.push({ k: 'skilltop', s: sid });
  UI.focus = null;
  commit(
    p,
    ev,
    fresh
      ? `Cleared ${c.n}: +${metres(c)} m.`
      : `Cleared ${c.n} again: +${metres(c)} m. Only a first clear counts as a new climb.`,
    true
  );
  burstAt(vSkill() && vSkill().id === sid ? vDonePos(p, s)[cid] : p.done[k].a, s.col);
}
/* work done before Basecamp: its metres count, but it is not a climb (no log entry, idle days and obstacles unchanged) */
function markBefore(sid, cid) {
  if (!canWrite()) return;
  const s = sk(sid),
    c = s && s.camps.find(x => x.id === cid);
  if (!c) return;
  if (locked(sid, c)) return;
  const p = normP(clone(P())),
    k = ckey(sid, cid);
  if (p.done[k]) return;
  p.ever[k] = p.ever[k] || 1;
  p.done[k] = { t: 0, a: 0 };
  const ev = act(p, sid, false);
  p.done[k].a = Math.round(shownOf(p));
  if (s.camps.every(x => p.done[ckey(sid, x.id)])) ev.push({ k: 'skilltop', s: sid });
  UI.focus = null;
  commit(p, ev, `${c.n} marked as done before Basecamp: +${metres(c)} m`, true);
}
function undoCamp(sid, cid) {
  if (!canWrite()) return;
  const p = normP(clone(P())),
    k = ckey(sid, cid);
  if (!p.done[k]) return;
  delete p.done[k];
  for (let i = p.log.length - 1; i >= 0; i--) {
    const e = p.log[i];
    if (e.k === 'c' && e.s === sid && e.c === cid) {
      p.log.splice(i, 1);
      break;
    }
  }
  const re = dropGates(p, sid);
  const b = blockOf(p);
  if (b && totalOf(p) < b.h) p.block = null;
  commit(
    p,
    [],
    `${campName(sid, cid)} is open again.` +
      (re.length ? ` ${andList(re.map(x => x.n))} ${re.length > 1 ? 'are' : 'is'} locked again until it's done.` : ''),
    true
  );
}
function logSession(sid, note) {
  if (!canWrite()) return;
  const s = sk(sid);
  if (!s) return;
  const p = normP(clone(P()));
  p.ses[sid] = (+p.ses[sid] || 0) + 1;
  const ev = act(p, sid, true);
  pushLog(p, { t: Date.now(), s: sid, k: 's', m: SESSION_M, n: note ? String(note).slice(0, 140) : undefined });
  commit(p, ev, `Session logged on ${s.name}: +${SESSION_M} m${vSkill() ? ' on the Basecamp mountain' : ''}`, true);
  burstAt(vAlt(p), s.col);
}
