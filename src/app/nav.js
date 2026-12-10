/* Moving around: pick something on the mountain, select a skill, open the guide. */
const phone = () => matchMedia('(max-width:760px)').matches;
function pick(k) {
  const i = k.indexOf(':'),
    ty = i < 0 ? k : k.slice(0, i),
    rest = i < 0 ? '' : k.slice(i + 1);
  UI.cardMin = false;
  if (ty === 'camp') {
    const j = rest.indexOf(':'),
      s = rest.slice(0, j),
      c = rest.slice(j + 1);
    if (UI.sel !== s) {
      UI.sel = s;
      UI.ahead = false;
      G.err = null;
    }
    UI.focus = { t: 'camp', s, c };
  } else if (ty === 'ref') UI.focus = { t: 'ref', i: +rest };
  else if (ty === 'ob') UI.focus = { t: 'ob', k: rest };
  else if (ty === 'x') {
    /* extra marks (web app: friends): SC.extraPick may handle the click itself */
    if (SC.extraPick && SC.extraPick(rest)) return;
    UI.focus = { t: 'x', k: rest };
  }
  else UI.focus = { t: 'me' };
  saveUIPrefs();
  renderAll();
  revealCard();
}
function revealCard() {
  if (matchMedia('(max-width:1239px)').matches) {
    const c = $('card'),
      r = c.getBoundingClientRect();
    if (r.top > innerHeight - 60 || r.bottom < 0)
      c.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'nearest' });
  }
}
function selectSkill(id) {
  if (id !== 'all' && !sk(id)) return;
  UI.one = id === 'all' && SK.length === 1;
  if (UI.one) id = SK[0].id;
  const hadPreview = SC.preview >= 0;
  UI.sel = id;
  UI.focus = null;
  UI.ahead = false;
  UI.before = false;
  SC.preview = -1;
  $('atm').value = '-1';
  G.err = null;
  saveUIPrefs();
  hideMoment();
  renderAll();
  if (hadPreview && cam.mode === 'near') goTo('near');
  const lg = $('log');
  lg.scrollTop = lg.scrollHeight;
}
function setChatOpen(open) {
  UI.chatOpen = open;
  $('chat').classList.toggle('open', open);
  document.body.style.overflow = open ? 'hidden' : '';
  if (open) {
    renderChat();
    const q = $('q');
    if (!q.closest('[hidden]')) setTimeout(() => q.focus(), 250);
  }
}
function openGuideWith(text) {
  if (phone()) setChatOpen(true);
  else if (UI.chatMin) {
    UI.chatMin = false;
    saveUIPrefs();
    renderAll();
  }
  const q = $('q');
  if (q.closest('[hidden]')) return;
  q.value = text;
  autoGrow();
  q.focus();
  q.setSelectionRange(q.value.length, q.value.length);
}
