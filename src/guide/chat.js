/* ---------- Chat column: intro, messages, streaming answer, suggestions ---------- */
function introText(s) {
  const nx = nextCamp(s.id),
    oc = openCamps(s.id),
    st = nx && stepsFor(s.id, nx.id);
  const open =
    oc.length > 1
      ? `\n\nOpen now, in any order: ${oc.map(c => '**' + c.n + '**').join(', ')}.`
      : nx
        ? `\n\nYour next camp is **${nx.n}**: ${nx.w}.` +
          (st && st.length ? ` It has ${st.length} steps, ${st.filter(x => x.d).length} done.` : '')
        : '\n\nEvery camp on this route is cleared.';
  return (
    `I'm your **${s.name}** guide. I know your roadmap, your camps and your steps.` +
    open +
    `\n\nAsk me anything about it, or tell me what you worked on.`
  );
}
function renderChat() {
  const all = UI.sel === 'all',
    s = all ? null : sk(UI.sel),
    lg = $('log');
  $('ch').textContent = all ? 'Guides' : s.name + ' guide';
  const link = s ? safeUrl(S().links[s.id]) : '';
  $('csub').innerHTML = all
    ? 'One per skill, each knows its roadmap'
    : link
      ? `<a class="chlink" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Open my ${esc(s.name)} chat in Claude &#8599;</a>`
      : 'Knows your roadmap and progress';
  $('chclear').hidden = all || !chatOf(s.id).length || !!G.busy;
  $('log10').hidden = all;
  if (s) {
    $('log10').innerHTML = `<span>Log a work session</span><b>+${SESSION_M} m</b>`;
    $('log10').setAttribute('aria-label', `Log a work session on ${s.name}, plus ${SESSION_M} metres`);
  }
  const off = G.state === 'off';
  $('f').hidden = all || off;
  $('gate').hidden = all || !off;
  if (off) $('gate').textContent = G.offMsg;
  $('stop').hidden = !G.busy;
  $('send').hidden = !!G.busy;
  if (all) {
    lg.innerHTML =
      `<div class="gcards">` +
      SK.map(k => {
        const ms = chatOf(k.id),
          last = ms.filter(m => m.t && (m.r === 'a' || m.r === 'u')).slice(-1)[0];
        return `<button class="gcard" data-goto="${esc(k.id)}">${tile(k)}<b>${esc(k.name)} guide</b><small>${last ? esc((last.r === 'u' ? 'You: ' : '') + last.t.replace(/[*`#]/g, '').slice(0, 140)) : 'Ask about ' + esc((nextCamp(k.id) || { n: k.summit }).n)}</small></button>`;
      }).join('') +
      `</div>`;
    $('sugg').innerHTML = '';
    return;
  }
  const msgs = chatOf(s.id);
  let h = '';
  if (!msgs.length) h += `<div class="msg">${md(introText(s))}</div>`;
  msgs.forEach((m, mi) => {
    if (m.r === 'u') h += `<div class="msg me">${esc(m.t)}</div>`;
    else if (m.r === 'a') {
      if (m.t) h += `<div class="msg">${md(m.t)}${m.meta ? `<span class="meta">${esc(m.meta)}</span>` : ''}</div>`;
      (m.cards || []).forEach((c, ci) => {
        h += cardHtml(s.id, c, mi, ci);
      });
    }
  });
  if (G.busy && G.busy.sid === s.id) h += `<div id="stream">${streamHtml()}</div>`;
  if (G.err && G.err.sid === s.id)
    h += `<div class="note2" style="color:var(--acc)">${esc(G.err.msg)} ${G.err.retry ? '<button class="link" data-a="retry">Retry</button>' : ''}</div>`;
  const atBottom = lg.scrollHeight - lg.scrollTop - lg.clientHeight < 60;
  lg.innerHTML = h;
  if (atBottom || G.busy) lg.scrollTop = lg.scrollHeight;
  const nx = nextCamp(s.id);
  $('sugg').innerHTML =
    !msgs.length && !G.busy && !off
      ? [
          'What should I do today?',
          nx ? `Help me start ${nx.n}` : 'What could I learn next?',
          `I worked on ${s.name} today`,
        ]
          .map(t => `<button data-q="${esc(t)}">${esc(t)}</button>`)
          .join('')
      : '';
}
function streamHtml() {
  const b = G.busy;
  if (!b) return '';
  return (
    (b.text
      ? `<div class="msg">${md(b.text)}</div>`
      : `<div class="msg"><div class="think" style="margin:0"><span class="dots3"><i></i><i></i><i></i></span> Thinking</div></div>`) +
    b.cards.map((c, ci) => cardHtml(b.sid, c, -1, ci)).join('')
  );
}
let streamRaf = 0;
function paintStream() {
  if (streamRaf) return;
  streamRaf = requestAnimationFrame(() => {
    streamRaf = 0;
    const el = $('stream'),
      lg = $('log');
    if (!el) return;
    const atBottom = lg.scrollHeight - lg.scrollTop - lg.clientHeight < 80;
    el.innerHTML = streamHtml();
    if (atBottom) lg.scrollTop = lg.scrollHeight;
  });
}
function autoGrow() {
  const q = $('q');
  q.style.height = 'auto';
  q.style.height = Math.min(160, q.scrollHeight + 2) + 'px';
}
