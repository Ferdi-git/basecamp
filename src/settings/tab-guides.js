/* Guides: what each guide knows, notes, chat links, sync instructions (same draft as Routes) */
SETTINGS_TABS.push({
  id: 'guides',
  label: 'Guides',
  render() {
    let body = '',
      foot = '';
    body =
      `<p class="ck" style="margin:0 0 14px">Each guide reads this before every answer, along with your live camps and steps. Keep it current as you progress.</p>` +
      MODAL.draft
        .map(
          s => `<div class="panel" style="margin-bottom:12px"><h3 style="display:flex;gap:8px;align-items:center">${tile(s)}${esc(s.name)} guide</h3>
    <div class="field"><span>What the guide knows about you</span><textarea data-gf="about" data-gs="${esc(s.id)}" maxlength="1500">${esc(s.about)}</textarea></div>
    <div class="field"><span>Notes for the guide</span><textarea data-gf="notes" data-gs="${esc(s.id)}" maxlength="1500">${esc(s.notes)}</textarea></div>
    <div class="field"><span>Link to your ${esc(s.name)} chat in Claude</span><input data-link="${esc(s.id)}" value="${esc(MODAL.links[s.id] || '')}" placeholder="https://claude.ai/chat/…" inputmode="url"><small>Optional. Shows an "Open my chat" link in the guide, so you can jump to the long conversation.</small></div>
    <details class="sync"><summary>Let your ${esc(s.name)} chats log sessions here</summary><small>Paste this into the instructions of your ${esc(s.name)} project in Claude. When you work on ${esc(s.name)} there, that chat logs one session a day in Basecamp. If it cannot, it ends its answer with a line you can paste into any guide's message box here.</small><textarea class="backup" id="sync-${esc(s.id)}" readonly>${esc(syncText(s))}</textarea><div class="row"><button class="ghost" data-copyfrom="sync-${esc(s.id)}">Copy instructions</button></div></details></div>`
        )
        .join('');
    foot = draftFoot();
    return { body, foot };
  },
  click(b, d, e) {
    if (d.copyfrom) {
      const t = $(d.copyfrom),
        b = e.target.closest('button');
      if (!t) return;
      t.select();
      const ok = () => {
        b.textContent = 'Copied';
        setTimeout(() => {
          if (b.isConnected) b.textContent = 'Copy instructions';
        }, 2000);
      };
      (navigator.clipboard && navigator.clipboard.writeText
        ? navigator.clipboard.writeText(t.value)
        : Promise.reject()
      ).then(ok, () => {
        try {
          if (document.execCommand('copy')) ok();
          else b.textContent = 'Select and copy the text';
        } catch (_) {
          b.textContent = 'Select and copy the text';
        }
      });
      return;
    }
  },
  input(t, d, e) {
    if (d.gf) {
      const g = MODAL.draft.find(x => x.id === d.gs);
      if (g) g[d.gf] = t.value;
    } else if (d.link !== undefined) {
      MODAL.links[d.link] = t.value.trim();
    }
  },
});
