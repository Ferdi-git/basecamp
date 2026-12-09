/* ---------- Settings sheet wiring: close, switch tab, draft buttons; everything else goes to the tab on screen ---------- */
function bindModal() {
  const m = $('modal');
  m.addEventListener('click', e => {
    if (e.target === m) {
      closeModal();
      return;
    }
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if ('x' in d) {
      closeModal();
      return;
    }
    if (MODAL.kind === 'wall') {
      wallClick(b, d, e);
      return;
    }
    if (d.tab) {
      MODAL.tab = d.tab;
      MODAL.armed = {};
      MODAL.msg = '';
      renderModal();
      return;
    }
    if ('discard' in d) {
      resetDraft();
      MODAL.imp = null;
      MODAL.msg = '';
      renderModal();
      return;
    }
    if ('saveroute' in d) {
      saveDraft();
      return;
    }
    const t = currentTab();
    if (t && t.click) t.click(b, d, e);
  });
  m.addEventListener('input', e => {
    if (MODAL.kind !== 'settings') return;
    const t = e.target,
      d = t.dataset,
      tab = currentTab();
    if (tab && tab.input && tab.input(t, d, e)) return;
    const u = $('sheet').querySelector('.sfoot .ck');
    if (u) u.textContent = dirtyDraft() ? 'Unsaved changes' : '';
  });
}
function saveDraft() {
  if (!canWrite()) return;
  const d = MODAL.draft.map((s, i) =>
    normSkill(
      Object.assign({}, s, {
        name: (s.name || '').trim() || 'Skill ' + (i + 1),
        camps: s.camps.map(c =>
          Object.assign({}, c, { n: (c.n || '').trim() || 'Untitled camp', w: (c.w || '').trim() })
        ),
      }),
      i
    )
  );
  for (const v of Object.values(MODAL.links))
    if (v && !safeUrl(v)) {
      MODAL.tab = 'guides';
      renderModal();
      toast('Chat links must start with https://');
      return;
    }
  if (JSON.stringify(d) !== JSON.stringify(SK)) Store.put('roadmap', { skills: d, seed: SEED });
  derive();
  saveImportedSteps();
  const links = {};
  for (const [k, v] of Object.entries(MODAL.links)) if (v) links[k] = safeUrl(v);
  if (JSON.stringify(links) !== JSON.stringify(S().links)) putSettings({ links });
  derive();
  renderAll();
  resetDraft();
  renderModal();
  toast('Saved.');
}
