/* Sending a message, streaming the answer, errors, and "Break into steps". */
/* what the chat says when an answer fails, by the error code Claude returns (anything else: GUIDE_ERRORS.other) */
const GUIDE_ERRORS = {
  rate_limited: e =>
    e.reason === 'usage_limit'
      ? 'You have reached your Claude usage limit for now. Try again later.'
      : 'Claude is busy right now. Try again in a minute.',
  session_expired: 'Your Claude sign-in expired. Sign in again, then retry.',
  refused: 'Claude could not help with that one. Try asking another way.',
  empty_completion: 'No answer came back. Try rephrasing.',
  prompt_too_large: 'This chat is too long for the guide. Clear it (bin icon above) and ask again.',
  other: 'The answer was interrupted. Try again.',
};
function guideErrorText(code, e) {
  const m = Object.hasOwn(GUIDE_ERRORS, code) ? GUIDE_ERRORS[code] : GUIDE_ERRORS.other;
  return typeof m === 'function' ? m(e) : m;
}

async function sendGuide(text) {
  const sid = UI.sel;
  text = String(text || '').trim();
  if (!sk(sid) || !text || G.busy) return;
  if (!canWrite()) return;
  const pasted = pastedSessions(text);
  if (pasted.length) {
    $('q').value = '';
    autoGrow();
    for (const x of pasted) logSession(x.s, x.n);
    return;
  }
  const msgs = chatOf(sid).slice();
  msgs.push({ r: 'u', t: text.slice(0, 4000), at: Date.now() });
  putChat(sid, msgs);
  G.err = null;
  $('q').value = '';
  autoGrow();
  renderChat();
  await runGuide(sid);
}

async function runGuide(sid) {
  await G.ready;
  if (G.state !== 'ready') {
    renderChat();
    return;
  }
  const ctl = new AbortController();
  G.busy = { sid, ctl, text: '', cards: [] };
  G.err = null;
  renderChat();
  let hist = chatOf(sid)
    .filter(m => (m.r === 'u' || m.r === 'a') && m.t)
    .slice(-16)
    .map(m => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.t }));
  if (!hist.length || hist[hist.length - 1].role !== 'user') hist.push({ role: 'user', content: 'Please continue.' });
  const input = [{ role: 'user', content: guideRules(sid) }, ...hist];
  const opts = {
    signal: ctl.signal,
    cache: false,
    modelTier: 'default',
    onText: ({ text }) => {
      if (G.busy && G.busy.ctl === ctl) {
        G.busy.text = text;
        paintStream();
      }
    },
  };
  if (G.tools) opts.tools = guideTools(sid);
  try {
    const res = await G.sample(input, opts);
    finishGuide(sid, res.text, res.truncated ? 'Cut short. Ask for less at a time.' : '');
  } catch (e) {
    const code = e && e.code,
      cards = G.busy ? G.busy.cards : [],
      partial = e && e.text ? String(e.text) : '';
    if (code === 'cancelled') {
      if (partial || cards.length) finishGuide(sid, partial, 'Stopped.');
      else {
        G.busy = null;
        renderChat();
      }
      return;
    }
    G.busy = null;
    if (OFF_MSG[code]) {
      G.state = 'off';
      G.offMsg = OFF_MSG[code];
      G.err = null;
      renderChat();
      renderCard();
      return;
    }
    if (cards.length || partial) saveAssistant(sid, code === 'refused' ? '' : partial, cards, 'Interrupted.');
    G.err = {
      sid,
      retry: code !== 'refused' && code !== 'prompt_too_large',
      msg: guideErrorText(code, e),
    };
    if (code === 'invalid_request' || code === 'transform_error') console.warn('Basecamp guide:', e.message);
    renderChat();
  }
}
function saveAssistant(sid, text, cards, meta) {
  const msgs = chatOf(sid).slice();
  msgs.push({
    r: 'a',
    t: text || '',
    at: Date.now(),
    cards: cards && cards.length ? cards : undefined,
    meta: meta || undefined,
  });
  putChat(sid, msgs);
}
function finishGuide(sid, text, meta) {
  const cards = G.busy ? G.busy.cards : [];
  G.busy = null;
  saveAssistant(sid, text, cards, meta);
  renderChat();
}
function stopGuide() {
  if (G.busy) G.busy.ctl.abort();
}

/* "Break into steps" on a camp card: one JSON answer */
async function breakSteps(sid, cid) {
  if (!canWrite()) return;
  await G.ready;
  if (G.state !== 'ready') {
    toast(G.offMsg || OFF_MSG.none);
    return;
  }
  const s = sk(sid),
    c = s.camps.find(x => x.id === cid);
  if (!c) return;
  const k = ckey(sid, cid);
  const ctl = new AbortController();
  UI.stepsBusy = k;
  UI.stepsCtl = ctl;
  renderCard();
  const prompt =
    guideRules(sid) +
    `\n\nTask: break the ${s.name} camp "${c.n}" (done when: ${c.w || 'not set'}) into 3 to 5 concrete steps the learner can do one at a time, in order. Each step is one imperative sentence under 110 characters, specific to what they already know and to this camp. Reply with only a JSON array of strings, for example ["First step","Second step","Third step"].`;
  try {
    const arr = await G.sample.json(prompt, { signal: ctl.signal, modelTier: 'default', cache: false });
    const st = (Array.isArray(arr) ? arr : [])
      .map(x =>
        String(typeof x === 'object' && x ? x.step || x.text || '' : x)
          .trim()
          .slice(0, 160)
      )
      .filter(Boolean)
      .slice(0, 8);
    if (st.length < 2) throw { code: 'invalid_json' };
    const prev = clone(stepsFor(sid, cid) || []);
    putSteps(
      sid,
      cid,
      st.map(t => ({ t, d: 0 }))
    );
    toast(
      `${st.length} steps added to ${c.n}.`,
      prev.length
        ? {
            label: 'Undo',
            fn: () => {
              putSteps(sid, cid, prev);
              renderCard();
            },
          }
        : null
    );
  } catch (e) {
    const code = e && e.code;
    if (code === 'cancelled') {
    } else if (OFF_MSG[code]) {
      G.state = 'off';
      G.offMsg = OFF_MSG[code];
      renderChat();
      toast(G.offMsg);
    } else
      toast(
        code === 'rate_limited'
          ? 'Claude is busy or your usage limit is reached. Try again later.'
          : code === 'session_expired'
            ? 'Your Claude sign-in expired. Sign in again, then retry.'
            : code === 'invalid_json'
              ? 'The steps did not come back in a usable form. Try again.'
              : 'Could not get steps right now. Try again.'
      );
  } finally {
    if (UI.stepsCtl === ctl) {
      UI.stepsBusy = null;
      UI.stepsCtl = null;
    }
    renderCard();
  }
}
