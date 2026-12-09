/* Data: where it is saved, backup and restore, clear chats, start over */
SETTINGS_TABS.push({
  id: 'data',
  label: 'Data',
  render() {
    let body = '',
      foot = '';
    const where =
      {
        cloud: IS_WEB
          ? 'Your climb is saved to your Basecamp account, private to you. It is the same on every device where you sign in.'
          : 'Your climb is saved to your Claude account, private to you. It is the same on every device where you open Basecamp signed in.',
        local:
          'Your climb is saved in this browser only. Open Basecamp in the Claude app while signed in to keep it across devices.',
        memory: 'This view cannot save. Open Basecamp in the Claude app while signed in.',
        lost: 'Saving stopped. Reload the page to reconnect.',
      }[Store.mode] || 'Loading…';
    body = `<div class="field"><span>Where it is saved</span><small style="font-size:14px">${where}</small></div>
    <div class="field"><span>Backup</span><small>A copy of everything: progress, steps, routes, settings and chats.</small><div class="row"><button class="ghost" data-backup>${MODAL.showBackup ? 'Hide backup' : 'Show backup'}</button>${MODAL.showBackup ? '<button class="ghost" data-copy>Copy</button>' : ''}</div>${MODAL.showBackup ? `<textarea class="backup" id="bk" readonly>${esc(JSON.stringify(backupObj()))}</textarea>` : ''}</div>
    <div class="field"><span>Restore a backup</span><textarea class="backup" id="rs" placeholder="Paste a backup here" style="min-height:90px">${esc(MODAL.rs || '')}</textarea><div class="row"><button class="danger${MODAL.armed.restore ? ' armed' : ''}" data-restore>${MODAL.armed.restore ? 'Click again: replace everything with this backup' : 'Restore this backup'}</button></div></div>
    ${IS_WEB ? '' : `<div class="field"><span>Guide chats</span><div class="row"><button class="danger${MODAL.armed.chats ? ' armed' : ''}" data-clearchats>${MODAL.armed.chats ? 'Click again to clear all chats' : 'Clear all guide chats'}</button></div></div>`}
    <div class="field"><span>Start over</span><small>Erases progress, steps, route edits, settings and chats.</small><div class="row"><button class="danger${MODAL.armed.reset ? ' armed' : ''}" data-reset>${MODAL.armed.reset ? 'Click again to erase everything' : 'Erase everything'}</button></div></div>
    ${MODAL.msg ? `<p class="${MODAL.msg.startsWith('!') ? 'errmsg' : 'okmsg'}">${esc(MODAL.msg.replace(/^!/, ''))}</p>` : ''}`;
    return { body, foot };
  },
  click(b, d, e) {
    if ('backup' in d) {
      MODAL.showBackup = !MODAL.showBackup;
      renderModal();
      return;
    }
    if ('copy' in d) {
      const t = $('bk');
      t.select();
      (navigator.clipboard && navigator.clipboard.writeText
        ? navigator.clipboard.writeText(t.value)
        : Promise.reject()
      ).then(
        () => {
          MODAL.msg = 'Backup copied.';
          renderModal();
        },
        () => {
          try {
            document.execCommand('copy');
            MODAL.msg = 'Backup copied.';
          } catch (_) {
            MODAL.msg = '!Select the text and copy it.';
          }
          renderModal();
        }
      );
      return;
    }
    if ('restore' in d) {
      const raw = (MODAL.rs || '').trim();
      let j = null;
      try {
        j = JSON.parse(raw);
      } catch (_) {}
      if (!j || j.app !== 'basecamp' || !j.docs || typeof j.docs !== 'object') {
        MODAL.msg = '!That is not a Basecamp backup.';
        renderModal();
        return;
      }
      if (!canWrite()) return;
      if (!arm('restore')) return;
      /* web app: a backup from the artifact has no routes or steps when they were never edited (they were the
         artifact's built-in ones): keep the ones this account already has */
      const keep = IS_WEB ? ['roadmap', 'steps'] : [];
      for (const n of DOC_NAMES()) if (!(n in j.docs) && !keep.includes(n)) Store.put(n, undefined);
      for (const [n, v] of Object.entries(j.docs))
        if (/^(progress|settings|roadmap|steps|showcase|chat-[\w.~:@+-]+)$/.test(n) && v && typeof v === 'object')
          Store.put(n, v);
      MODAL.rs = '';
      afterDataChange('Backup restored.');
      return;
    }
    if ('clearchats' in d) {
      if (!canWrite()) return;
      if (!arm('chats')) return;
      for (const n of DOC_NAMES()) if (n.startsWith('chat-')) Store.put(n, undefined);
      afterDataChange('Chats cleared.');
      return;
    }
    if ('reset' in d) {
      if (!canWrite()) return;
      if (!arm('reset')) return;
      for (const n of DOC_NAMES()) Store.put(n, undefined);
      UI.sel = 'all';
      afterDataChange('Everything erased. Fresh start.');
      return;
    }
  },
  input(t, d, e) {
    if (t.id === 'rs') {
      MODAL.rs = t.value;
      if (MODAL.armed.restore) {
        MODAL.armed = {};
        renderModal();
        const r = $('rs');
        r.focus();
        r.setSelectionRange(r.value.length, r.value.length);
      }
      return true;
    }
  },
});
