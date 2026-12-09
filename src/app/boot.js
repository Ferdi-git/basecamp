/* Start: load preferences, draw, bind, connect to saving; re-render when data arrives. */
let firstReady = true;
function onData() {
  derive();
  if (UI.sel !== 'all' && !sk(UI.sel)) UI.sel = 'all';
  if (UI.focus && UI.focus.t === 'camp' && !(sk(UI.focus.s) && sk(UI.focus.s).camps.some(c => c.id === UI.focus.c)))
    UI.focus = null;
  renderAll();
  if (MODAL.kind === 'wall') renderModal();
  if (Store.ready && firstReady) {
    firstReady = false;
    if (cam.mode === 'near') goTo('near');
    if (!S().seen && $('modal').hidden) openModal('how');
  }
  if (Store.ready) setTimeout(drainInbox, 0);
}
let today = isoDay(Date.now());
setInterval(() => {
  const t = isoDay(Date.now());
  if (t !== today) {
    today = t;
    renderAll();
  }
}, 60000);
function boot() {
  loadUIPrefs();
  derive();
  buildDefs();
  bindScene();
  bindUI();
  bindModal();
  renderSave('loading');
  renderAll();
  initGuide();
  initShowcase();
  Store.start(onData, renderSave);
}
boot();
if (window.__BC_TEST)
  window.__bc = {
    SK: () => SK,
    P,
    OBS: () => OBS,
    SUM: () => SUM,
    Store,
    UI,
    clearCamp,
    logSession,
    derive,
    renderAll,
    shown,
    total,
    cam,
    SC,
    goTo,
  };
