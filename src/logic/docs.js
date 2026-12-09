/* Steps and guide chats, stored in their own documents. */
function stepsFor(sid, cid) {
  const st = Store.get('steps'),
    k = ckey(sid, cid);
  if (st && st.by && Array.isArray(st.by[k])) return st.by[k];
  const d = defSkill(sid),
    arr = d && d.steps && d.steps[cid];
  return arr ? arr.map(x => (typeof x === 'string' ? { t: x, d: 0 } : { t: String(x.t), d: x.d ? 1 : 0 })) : null;
}
function putSteps(sid, cid, arr) {
  const st = clone(Store.get('steps') || { by: {} });
  if (!st.by) st.by = {};
  st.by[ckey(sid, cid)] = arr;
  Store.put('steps', st);
}

/* chats */
const chatOf = sid => {
  const c = Store.get('chat-' + sid);
  return c && Array.isArray(c.msgs) ? c.msgs : [];
};
function putChat(sid, msgs) {
  msgs = msgs.slice(-40);
  while (msgs.length > 2 && JSON.stringify(msgs).length > 180000) msgs.shift();
  Store.put('chat-' + sid, { msgs });
}
