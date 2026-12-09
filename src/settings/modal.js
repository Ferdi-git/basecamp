/* ---------- Settings and "How it works" (the modal sheet) ----------
   The settings tabs live in settings/tab-*.js. Each one adds itself to SETTINGS_TABS (the manifest order is the tab order):
     {id, label, render() -> {body, foot}, click(button, dataset, event)?, input(target, dataset, event)?}
   click and input only run for the tab on screen. input returns true to skip the "Unsaved changes" refresh.
   Routes and Guides edit MODAL.draft (a copy of the routes) until "Save changes" (saveDraft in settings/bind.js). */
const SETTINGS_TABS = [];
/* a tab with goto opens another one (the web app folds some tabs together) and is not in the tab bar */
const currentTab = () => {
  const t = SETTINGS_TABS.find(x => x.id === MODAL.tab);
  return t && t.goto ? SETTINGS_TABS.find(x => x.id === t.goto) : t;
};
const MODAL = {
  kind: null,
  tab: 'general',
  draft: null,
  links: null,
  rsel: null,
  armed: {},
  opener: null,
  showBackup: false,
  msg: '',
};
const DOC_NAMES = () =>
  Store.names().filter(n => /^(progress|settings|roadmap|steps|showcase|chat-[\w.~:@+-]+|in-[\w.~:@+-]+)$/.test(n));

function openModal(kind, tab) {
  MODAL.kind = kind;
  MODAL.opener = document.activeElement;
  MODAL.msg = '';
  MODAL.showBackup = false;
  MODAL.armed = {};
  MODAL.rs = '';
  if (kind === 'settings') {
    MODAL.tab = tab || MODAL.tab || 'general';
    resetDraft();
    MODAL.imp = null;
  }
  renderModal();
  $('modal').hidden = false;
  // Only move focus after the person has interacted: the viewer blocks focus before that.
  const ua = navigator.userActivation;
  if (ua && !ua.hasBeenActive) return;
  const f =
    kind === 'how'
      ? $('sheet').querySelector('.go')
      : kind === 'wall'
        ? $('sheet').querySelector('[data-x]')
        : $('sheet').querySelector('[role=tab][aria-selected=true]');
  if (f) f.focus();
}
function resetDraft() {
  MODAL.draft = clone(SK);
  MODAL.links = clone(S().links);
  if (!MODAL.rsel || !MODAL.draft.find(s => s.id === MODAL.rsel)) MODAL.rsel = sk(UI.sel) ? UI.sel : SK[0].id;
}
function closeModal() {
  if (MODAL.kind === 'how' && !S().seen && Store.ready && Store.mode !== 'lost') putSettings({ seen: 1 });
  $('modal').hidden = true;
  MODAL.kind = null;
  $('sheet').dataset.key = '';
  SHOWX.view = null;
  if (MODAL.opener && MODAL.opener.focus) MODAL.opener.focus();
}
function dirtyDraft() {
  return (
    JSON.stringify(MODAL.draft) !== JSON.stringify(SK) || JSON.stringify(MODAL.links) !== JSON.stringify(S().links)
  );
}

function renderModal() {
  const sh = $('sheet');
  sh.classList.toggle('wide', MODAL.kind === 'wall');
  if (MODAL.kind === 'how') return renderHow(sh);
  if (MODAL.kind === 'wall') return renderWall(sh);
  if (MODAL.kind !== 'settings') return;
  const t = currentTab(),
    { body = '', foot = '' } = t ? t.render() : {};
  /* a re-render on the same tab keeps the scroll position (deleting a camp or a skill used to jump to the top) */
  const old = sh.querySelector('.sbody'),
    key = MODAL.tab + ':' + (MODAL.tab === 'routes' ? MODAL.rsel : '') + (MODAL.imp && MODAL.imp.open ? ':imp' : ''),
    keep = old && sh.dataset.key === key ? old.scrollTop : 0;
  sh.dataset.key = key;
  sh.innerHTML = `<div class="shead"><h2 id="mtitle">Settings</h2><button class="mini2" data-x aria-label="Close">&times;</button></div><div class="tabs" role="tablist">${SETTINGS_TABS.filter(x => !x.goto).map(({ id: k, label: v }) => `<button role="tab" data-tab="${k}" aria-selected="${(t && t.id) === k}">${v}</button>`).join('')}</div><div class="sbody">${body}</div>${foot ? `<div class="sfoot">${foot}</div>` : ''}`;
  if (keep) sh.querySelector('.sbody').scrollTop = keep;
}
/* the footer of the tabs that edit the draft */
const draftFoot = () =>
  `<span class="ck" style="margin-right:auto;align-self:center">${dirtyDraft() ? 'Unsaved changes' : ''}</span><button class="ghost" data-discard>Discard</button><button class="go" data-saveroute>Save changes</button>`;

function backupObj() {
  const docs = {};
  for (const n of DOC_NAMES()) docs[n] = Store.get(n);
  return { app: 'basecamp', v: 1, at: new Date().toISOString(), docs };
}
function arm(key) {
  if (MODAL.armed[key]) return true;
  MODAL.armed = { [key]: 1 };
  renderModal();
  setTimeout(() => {
    if (MODAL.armed[key]) {
      MODAL.armed = {};
      if (MODAL.kind) renderModal();
    }
  }, 4500);
  return false;
}
function afterDataChange(msg) {
  starter = null;
  lastUndo = null;
  derive();
  UI.focus = null;
  renderAll();
  MODAL.msg = msg;
  MODAL.armed = {};
  renderModal();
}
