/* ---------- Inbox: sessions logged by your other Claude chats ----------
   Another chat writes a document "in-<skill>-<YYYY-MM-DD>" = {s: skill, k: "session", n: note, t: ISO time}
   into your Basecamp data. Basecamp turns each one into a session (once: applied ids are kept in progress.inb),
   then deletes the document once that is saved. */
const INBOX = /^in-[\w.~:@+-]{1,80}$/;
function drainInbox() {
  if (!Store.ready || Store.mode === 'lost') return;
  const names = Store.names().filter(n => INBOX.test(n));
  if (!names.length) return;
  const cur = P(),
    seen = cur.inb || {},
    saved = !Store.busy('progress');
  for (const n of names) if (seen[n] && saved) Store.put(n, undefined);
  const todo = names.filter(n => !seen[n]).sort((a, b) => tOf(Store.get(a)) - tOf(Store.get(b)));
  if (!todo.length) return;
  const p = normP(clone(cur));
  p.inb = Object.assign({}, p.inb || {});
  const ev = [],
    got = {};
  let bad = 0;
  for (const n of todo) {
    const d = Store.get(n) || {},
      s = skillByName(d.s);
    p.inb[n] = Date.now();
    if (!s || (d.k && d.k !== 'session')) {
      bad++;
      continue;
    }
    const t = tOf(d);
    p.ses[s.id] = (+p.ses[s.id] || 0) + 1;
    ev.push(...act(p, s.id, true, t));
    pushLog(p, { t, s: s.id, k: 's', m: SESSION_M, n: d.n ? String(d.n).slice(0, 140) : undefined, via: 1 });
    got[s.name] = (got[s.name] || 0) + 1;
  }
  const keys = Object.keys(p.inb);
  if (keys.length > 200)
    for (const k of keys.sort((a, b) => p.inb[a] - p.inb[b]).slice(0, keys.length - 200)) delete p.inb[k];
  const parts = Object.entries(got).map(([k, v]) => (v > 1 ? `${v} ${k} sessions` : `a ${k} session`)),
    n = Object.values(got).reduce((a, b) => a + b, 0);
  const msg = n
    ? `Your other chats logged ${parts.join(' and ')}: +${n * SESSION_M} m`
    : 'An update from another chat named a skill Basecamp does not know.';
  commit(p, ev, bad && n ? msg + ` (${plural(bad, 'update')} skipped)` : msg, n > 0);
}
function tOf(d) {
  const t = d && (typeof d.t === 'number' ? d.t : Date.parse(d.t));
  return t && t > 0 ? Math.min(t, Date.now()) : Date.now();
}
/* the same update pasted into a guide's message box: "Basecamp: unity session: what I did" */
function pastedSessions(text) {
  const out = [];
  for (const line of String(text).split(/\n/)) {
    const m = /^\s*basecamp\s*:\s*(.+?)\s+session\b\s*[:\u2014\u2013-]?\s*(.*)$/i.exec(line);
    if (m && skillByName(m[1])) out.push({ s: skillByName(m[1]).id, n: m[2].trim() });
  }
  return out;
}
