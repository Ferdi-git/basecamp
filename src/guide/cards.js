/* ---------- Proposal cards in the guide chat ----------
   A guide tool (guide/tools.js) adds a card {k:'<kind>', st:'open', ...} to the answer; it is saved with the message
   and st becomes 'done' (accepted) or 'no' (dismissed).
   To add a kind of card, add it to GUIDE_CARDS:
     html(x)       the card's inner HTML, x = {s, sid, c, camp, open, btn}; btn(label, 'ok') draws the accept and "Not now"
                   buttons. Return null to draw nothing (for example when its camp no longer exists).
     accept(sid,c) what the accept button does (optional)
     bare: true    html is the whole card: no frame and no buttons (for notes like a ticked step) */
const GUIDE_CARDS = {
  ses: {
    html: ({ s, c, open, btn }) =>
      `<span class="ck">Log a session on ${esc(s.name)}, +${SESSION_M} m</span>${esc(c.n || '')}<div class="acts">${open ? btn('Log it', 'ok') : `<span class="ck">${c.st === 'done' ? 'Logged.' : 'Dismissed.'}</span>`}</div>`,
    accept: (sid, c) => logSession(sid, c.n),
  },
  camp: {
    html: ({ sid, c, camp, open, btn }) =>
      !camp
        ? null
        : `<span class="ck">Clear a camp, +${metres(camp)} m</span><b>${esc(camp.n)}</b><div class="ck">Done when: ${esc(camp.w)}</div><div class="acts">${open && !isDone(sid, camp.id) ? btn('Clear camp', 'ok') : `<span class="ck">${c.st === 'done' || isDone(sid, camp.id) ? 'Cleared.' : 'Dismissed.'}</span>`}</div>`,
    accept: (sid, c) => clearCamp(sid, c.c),
  },
  steps: {
    html: ({ c, camp, open, btn }) =>
      !camp
        ? null
        : `<span class="ck">New steps for ${esc(camp.n)}</span><ol>${(c.s || []).map(t => `<li>${esc(t)}</li>`).join('')}</ol><div class="acts">${open ? btn('Use these steps', 'ok') : `<span class="ck">${c.st === 'done' ? 'Added to the camp card.' : 'Dismissed.'}</span>`}</div>`,
    accept: (sid, c) => {
      const prev = clone(stepsFor(sid, c.c) || []);
      putSteps(
        sid,
        c.c,
        c.s.map(t => ({ t, d: 0 }))
      );
      UI.focus = c.c === (nextCamp(sid) || {}).id ? null : { t: 'camp', s: sid, c: c.c };
      renderCard();
      toast('Steps added to the camp card.', {
        label: 'Undo',
        fn: () => {
          putSteps(sid, c.c, prev);
          renderCard();
        },
      });
    },
  },
  tick: {
    bare: true,
    html: ({ c, camp }) =>
      `<div class="note2">Ticked step ${c.j + 1}${camp ? ' of ' + esc(camp.n) : ''}: ${esc(c.t || '')}</div>`,
  },
};
const guideCardDef = c => (Object.hasOwn(GUIDE_CARDS, c.k) ? GUIDE_CARDS[c.k] : null);

/* one card; mi/ci = message and card index (mi < 0 while the answer is still streaming) */
function cardHtml(sid, c, mi, ci) {
  const s = sk(sid);
  if (!s) return '';
  const camp = c.c ? s.camps.find(x => x.id === c.c) : null;
  const open = c.st === 'open';
  const btn = (label, act) =>
    mi < 0
      ? '<span class="ck">Ready when the answer is done</span>'
      : `<button class="go" data-card="${mi}:${ci}:${act}">${label}</button><button class="ghost" data-card="${mi}:${ci}:no">Not now</button>`;
  const def = guideCardDef(c);
  const h = def ? def.html({ s, sid, c, camp, open, btn }) : '';
  if (h === null) return '';
  if (def && def.bare) return h;
  return `<div class="pcard${open ? '' : ' done'}" style="--sc:${s.col}">${h}</div>`;
}
function onCardClick(mi, ci, act) {
  const sid = UI.sel,
    msgs = clone(chatOf(sid)),
    m = msgs[mi],
    c = m && m.cards && m.cards[ci];
  if (!c || c.st !== 'open') return;
  if (!canWrite()) return;
  if (act === 'ok') {
    const def = guideCardDef(c);
    if (def && def.accept) def.accept(sid, c);
    c.st = 'done';
  } else c.st = 'no';
  putChat(sid, msgs);
  renderChat();
}
