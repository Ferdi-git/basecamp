/* Routes: each skill's name, summit, colour, theme and camps. Edits a draft, kept by "Save changes" */
SETTINGS_TABS.push({
  id: 'routes',
  label: 'Routes',
  render() {
    let body = '',
      foot = '';
    const d = MODAL.draft,
      s = d.find(x => x.id === MODAL.rsel) || d[0];
    MODAL.rsel = s.id;
    const note = MODAL.msg
      ? `<p class="${MODAL.msg.startsWith('!') ? 'errmsg' : 'okmsg'}" style="margin:0 0 12px">${esc(MODAL.msg.replace(/^!/, ''))}</p>`
      : '';
    if (MODAL.imp && MODAL.imp.open) return { body: renderImport() + note, foot: draftFoot() };
    body = `${note}<div class="row" style="margin-bottom:14px"><div class="seg" role="group" aria-label="Skill to edit">${d.map(x => `<button data-rsel="${esc(x.id)}" aria-pressed="${x.id === s.id}">${esc(x.name || 'Skill')}</button>`).join('')}</div><button class="ghost" data-addskill>+ Add a skill</button><button class="ghost" data-impopen>Import from Claude</button></div>
    <div class="field"><span>Name</span><input data-sf="name" value="${esc(s.name)}" maxlength="24"></div>
    <div class="field"><span>Summit</span><input data-sf="summit" value="${esc(s.summit)}" maxlength="160" placeholder="The big goal for this skill"></div>
    <div class="row" style="align-items:flex-start;gap:22px;margin-bottom:14px"><div class="field" style="margin:0"><span>Colour</span><div class="cols">${SKILL_COLS.map(c => `<button data-col="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${s.col === c}"></button>`).join('')}</div></div>
    <div class="field" style="margin:0"><span>Window theme</span><select data-sf="theme">${Object.entries(THEMES)
      .map(([k, v]) => `<option value="${k}" ${s.theme === k ? 'selected' : ''}>${v}</option>`)
      .join('')}</select></div></div>
    <div class="field"><span>Icon</span><div class="icpick">${['none'].concat(s.icon === '42' ? ['42'] : [], SKILL_ICONS).map(k => `<button data-icon="${k}" aria-pressed="${k === 'none' ? !s.icon : s.icon === k}" aria-label="${k === 'none' ? 'First letter' : 'Icon ' + k}" title="${k === 'none' ? 'First letter' : k}">${k === 'none' ? esc((s.name || '?').trim().charAt(0).toUpperCase() || '?') : k === '42' ? '42' : ICONS[k]}</button>`).join('')}<input data-emo value="${esc(/^e:/.test(s.icon || '') ? s.icon.slice(2) : '')}" maxlength="4" placeholder="Emoji" aria-label="Or an emoji or 1 to 2 letters" title="Or an emoji, or 1 to 2 letters"></div></div>
    <div class="field" style="margin-bottom:4px"><span>Camps, in order</span><small>Size sets the metres: S ${SIZE_M.S}, M ${SIZE_M.M}, L ${SIZE_M.L}. A big milestone adds ${MS_BONUS} m and puts an obstacle on the mountain. Deleting a camp deletes its progress.</small></div>
    <div class="edl">${s.camps.map((c, i) => `<div class="ed${isDone(s.id, c.id) ? ' isdone' : ''}" data-ci="${i}"><span class="num">${i + 1}</span><input class="en" data-cf="n" value="${esc(c.n)}" maxlength="80" aria-label="Camp ${i + 1} name" placeholder="Camp name"><input class="ew" data-cf="w" value="${esc(c.w)}" maxlength="240" aria-label="Camp ${i + 1} done when" placeholder="Done when…"><select data-cf="z" aria-label="Camp ${i + 1} size">${['S', 'M', 'L'].map(z => `<option ${c.z === z ? 'selected' : ''}>${z}</option>`).join('')}</select><button class="msb" data-ms aria-pressed="${!!c.ms}" title="Big milestone">Milestone</button><span class="tools"><button data-mv="-1" aria-label="Move camp ${i + 1} up" ${i ? '' : 'disabled'}>&uarr;</button><button data-mv="1" aria-label="Move camp ${i + 1} down" ${i < s.camps.length - 1 ? '' : 'disabled'}>&darr;</button><button data-delc aria-label="Delete camp ${i + 1}" ${s.camps.length > 1 ? '' : 'disabled'}>&times;</button></span></div>`).join('')}</div>
    <div class="row"><button class="ghost" data-addcamp>+ Add camp</button><button class="ghost" data-shareskill title="Copies its stages, camps, milestones and steps (not your progress)">Share this skill</button><span style="margin-left:auto"></span>${d.length > 1 ? `<button class="danger${MODAL.armed.delskill ? ' armed' : ''}" data-delskill>${MODAL.armed.delskill ? 'Click again to remove ' + esc(s.name) : 'Remove this skill'}</button>` : ''}</div>`;
    foot = draftFoot();
    return { body, foot };
  },
  click(b, d, e) {
    if (importClick(d, b)) return;
    const draft = MODAL.draft;
    const s = draft && draft.find(x => x.id === MODAL.rsel);
    if (d.rsel) {
      MODAL.rsel = d.rsel;
      MODAL.armed = {};
      renderModal();
      return;
    }
    if ('addskill' in d) {
      const used = new Set(draft.map(x => x.col)),
        col = SKILL_COLS.find(c => !used.has(c)) || SKILL_COLS[0];
      const ns = {
        id: 's' + uid(),
        name: 'New skill',
        col,
        theme: 'dawn',
        icon: '',
        summit: '',
        about: '',
        notes: '',
        camps: [{ id: uid(), n: 'First camp', w: '', z: 'S', ms: 0 }],
      };
      draft.push(ns);
      MODAL.rsel = ns.id;
      renderModal();
      const i = $('sheet').querySelector('[data-sf=name]');
      if (i) {
        i.focus();
        i.select();
      }
      return;
    }
    if (d.icon && s) {
      s.icon = d.icon === 'none' ? '' : d.icon;
      renderModal();
      return;
    }
    if (d.col && s) {
      s.col = d.col;
      renderModal();
      return;
    }
    if ('addcamp' in d && s) {
      s.camps.push({ id: uid(), n: '', w: '', z: 'M', ms: 0 });
      renderModal();
      const ins = $('sheet').querySelectorAll('.ed .en');
      if (ins.length) ins[ins.length - 1].focus();
      return;
    }
    const row = b.closest('.ed'),
      ci = row ? +row.dataset.ci : -1;
    if ('ms' in d && s) {
      s.camps[ci].ms = s.camps[ci].ms ? 0 : 1;
      renderModal();
      return;
    }
    if (d.mv && s) {
      const j = ci + +d.mv;
      if (j < 0 || j >= s.camps.length) return;
      const t = s.camps[ci];
      s.camps[ci] = s.camps[j];
      s.camps[j] = t;
      renderModal();
      const nb = $('sheet').querySelector(`.ed[data-ci="${j}"] [data-mv="${d.mv}"]`);
      if (nb && !nb.disabled) nb.focus();
      return;
    }
    if ('delc' in d && s) {
      if (s.camps.length > 1) {
        s.camps.splice(ci, 1);
        renderModal();
      }
      return;
    }
    if ('delskill' in d && s) {
      if (!arm('delskill')) return;
      MODAL.draft = draft.filter(x => x.id !== s.id);
      MODAL.rsel = MODAL.draft[0].id;
      MODAL.armed = {};
      renderModal();
      return;
    }
  },
  input(t, d, e) {
    if (importInput(t, d)) return true;
    const s = MODAL.draft && MODAL.draft.find(x => x.id === MODAL.rsel);
    if ('emo' in d && s) {
      const v = t.value.trim();
      s.icon = v ? 'e:' + v : '';
      const on = $('sheet').querySelectorAll('.icpick [data-icon]');
      on.forEach(b => b.setAttribute('aria-pressed', String(!v && b.dataset.icon === 'none')));
    } else if (d.sf && s) {
      s[d.sf] = t.value;
      if (d.sf === 'name') {
        const seg = $('sheet').querySelector(`[data-rsel="${CSS.escape(s.id)}"]`);
        if (seg) seg.textContent = t.value || 'Skill';
      }
    } else if (d.cf && s) {
      const ci = +t.closest('.ed').dataset.ci;
      s.camps[ci][d.cf] = t.value;
    }
  },
});
