/* ---------- Wiring: what each click, key and form does ----------
   Buttons are found by their data attributes (event delegation), so re-rendered HTML needs no new listeners.
   To add a button to the camp card: render it with data-a="<name>" in ui/card.js and add <name> to CARD_ACTIONS.
   To add a button to a moment: render it with data-m="<name>" (see momentBtn in actions/events.js) and add it to MOMENT_ACTIONS. */

/* buttons on the camp card (data-a): (sid, cid, button) => void, for the skill and camp the card shows */
const CARD_ACTIONS = {
  min: () => setCardMin(true),
  max: () => setCardMin(false),
  clear: (sid, cid) => clearCamp(sid, cid),
  before: (sid, cid) => markBefore(sid, cid),
  undo: (sid, cid) => undoCamp(sid, cid),
  back: () => {
    UI.focus = null;
    renderAll();
  },
  goto: (sid, cid, b) => selectSkill(b.dataset.s),
  prev: (sid, cid, b) => {
    SC.preview = +b.dataset.z;
    $('atm').value = b.dataset.z;
    goTo('near');
  },
  break: (sid, cid) => breakSteps(sid, cid),
  cancelsteps: () => {
    if (UI.stepsCtl) UI.stepsCtl.abort();
  },
  ask: (sid, cid) => openGuideWith(`Help me with ${campName(sid, cid)}: `),
  /* showcase (ui/showcase.js, actions/showcase.js) */
  shup: (sid, cid) => pickUpload(sid, cid),
  shlink: (sid, cid) => {
    SHOWX.link = ckey(sid, cid);
    SHOWX.focusLink = true;
    renderCard();
  },
  shcancel: () => {
    SHOWX.link = null;
    renderCard();
  },
  shdel: (sid, cid, b) => delShow(sid, cid, +b.dataset.i),
  shview: (sid, cid, b) => openWall(wallIndexOf(sid, cid, +b.dataset.i)),
  wall: () => openWall(),
};
function setCardMin(min) {
  UI.cardMin = min;
  saveUIPrefs();
  renderCard();
  if (cam.mode) goTo(cam.mode);
}

/* buttons on a moment (data-m): the moment closes first, then this runs. "close" only closes. */
const MOMENT_ACTIONS = {
  look: () => {
    SC.preview = -1;
    $('atm').value = '-1';
    goTo('near');
  },
  open: b => selectSkill(b.dataset.s),
  whole: () => goTo('whole'),
};

function bindUI() {
  /* skills column and mountain controls */
  $('side').addEventListener('click', e => {
    const b = e.target.closest('.sk');
    if (b) selectSkill(b.dataset.s);
  });
  $('ctl').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const v = b.dataset.v;
    if (v === 'near' || v === 'whole') goTo(v);
    else if (v === 'in' || v === 'out') zoomAt([SC.W / 2, SC.H * 0.55], v === 'in' ? 1.4 : 1 / 1.4);
  });
  $('atm').addEventListener('change', e => {
    SC.preview = +e.target.value;
    goTo('near');
  });
  /* camp card */
  $('card').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const c = $('card'),
      sid = c.dataset.s,
      cid = c.dataset.c;
    if (b.classList.contains('stp')) {
      toggleStep(sid, cid, +b.dataset.j);
      return;
    }
    if (b.dataset.del !== undefined) {
      delStep(sid, cid, +b.dataset.del);
      return;
    }
    const a = b.dataset.a;
    if (Object.hasOwn(CARD_ACTIONS, a)) CARD_ACTIONS[a](sid, cid, b);
  });
  $('card').addEventListener('submit', e => {
    e.preventDefault();
    const c = $('card'),
      sf = e.target.closest('.shform');
    if (sf) {
      addShowLink(c.dataset.s, c.dataset.c, sf.elements.u.value, sf.elements.t.value);
      return;
    }
    const f = e.target.closest('.addstep');
    if (!f) return;
    addStep(c.dataset.s, c.dataset.c, f.elements.t.value);
  });
  /* route list: check a camp, open it, show more */
  $('route').addEventListener('click', e => {
    const g = e.target.closest('[data-goto]');
    if (g) {
      selectSkill(g.dataset.goto);
      return;
    }
    if (e.target.closest('[data-a=ahead]')) {
      UI.ahead = !UI.ahead;
      renderRoute();
      frame();
      return;
    }
    if (e.target.closest('[data-a=pre]')) {
      UI.before = !UI.before;
      renderRoute();
      return;
    }
    const ck = e.target.closest('.chk');
    if (ck) {
      const sid = UI.sel,
        cid = ck.dataset.c;
      if (isDone(sid, cid)) undoCamp(sid, cid);
      else clearCamp(sid, cid);
      return;
    }
    const op = e.target.closest('[data-open]');
    if (op) {
      UI.focus = { t: 'camp', s: UI.sel, c: op.dataset.open };
      UI.cardMin = false;
      renderAll();
      revealCard();
    }
  });
  /* moment over the mountain */
  $('stage').addEventListener('click', e => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    const m = b.dataset.m;
    hideMoment();
    if (Object.hasOwn(MOMENT_ACTIONS, m)) MOMENT_ACTIONS[m](b);
  });
  /* guide column */
  $('log10').addEventListener('click', () => logSession(UI.sel));
  $('f').addEventListener('submit', e => {
    e.preventDefault();
    sendGuide($('q').value);
  });
  $('q').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      sendGuide($('q').value);
    }
  });
  $('q').addEventListener('input', autoGrow);
  $('stop').addEventListener('click', stopGuide);
  $('log').addEventListener('click', e => {
    const b = e.target.closest('[data-card]');
    if (b) {
      const [mi, ci, act] = b.dataset.card.split(':');
      onCardClick(+mi, +ci, act);
      return;
    }
    if (e.target.closest('[data-a=retry]')) {
      G.err = null;
      runGuide(UI.sel);
      return;
    }
    const g = e.target.closest('[data-goto]');
    if (g) {
      selectSkill(g.dataset.goto);
      if (phone()) setChatOpen(true);
    }
  });
  $('sugg').addEventListener('click', e => {
    const b = e.target.closest('[data-q]');
    if (b) sendGuide(b.dataset.q);
  });
  $('chclear').addEventListener('click', () => {
    const sid = UI.sel;
    if (!sk(sid) || !canWrite()) return;
    const prev = clone(chatOf(sid));
    Store.put('chat-' + sid, undefined);
    G.err = null;
    renderChat();
    toast('Chat cleared.', {
      label: 'Undo',
      fn: () => {
        putChat(sid, prev);
        renderChat();
      },
    });
  });
  $('chmin').addEventListener('click', () => {
    UI.chatMin = true;
    saveUIPrefs();
    renderAll();
  });
  $('chmax').addEventListener('click', () => {
    UI.chatMin = false;
    saveUIPrefs();
    renderAll();
    $('q').focus();
  });
  $('fab').addEventListener('click', () => setChatOpen(true));
  $('chclose').addEventListener('click', () => setChatOpen(false));
  /* top bar */
  $('wall').addEventListener('click', () => openWall());
  $('shfile').addEventListener('change', e => uploadShow(e.target.files && e.target.files[0]));
  /* a showcase file that no longer loads (deleted, or not served here) shows a placeholder */
  document.addEventListener(
    'error',
    e => {
      const t = e.target;
      if (t && t.classList && t.classList.contains('shm') && t.parentNode) t.parentNode.classList.add('broken');
    },
    true
  );
  $('help').addEventListener('click', () => openModal('how'));
  $('gear').addEventListener('click', () => openModal('settings'));
  $('save').addEventListener('click', () => {
    if (Store.status === 'error') Store.retry();
    else openModal('settings', 'data');
  });
  /* Esc closes the top-most thing */
  document.addEventListener('keydown', e => {
    if (MODAL.kind === 'wall' && SHOWX.view != null && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      wallNav(e.key === 'ArrowLeft' ? -1 : 1);
      return;
    }
    if (e.key !== 'Escape') return;
    if (!$('modal').hidden) {
      if (MODAL.kind === 'wall' && SHOWX.view != null) {
        SHOWX.view = null;
        renderModal();
        return;
      }
      closeModal();
      return;
    }
    if (!$('moment').hidden) {
      hideMoment();
      return;
    }
    if (UI.chatOpen) {
      setChatOpen(false);
      return;
    }
    if (G.busy && document.activeElement === $('q')) {
      stopGuide();
      return;
    }
    if (UI.focus) {
      UI.focus = null;
      renderAll();
    }
  });
  matchMedia('(max-width:760px)').addEventListener('change', e => {
    if (!e.matches && UI.chatOpen) setChatOpen(false);
  });
}
