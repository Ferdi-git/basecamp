/* ---------- Import a route from Claude (Settings, Routes) ----------
   Basecamp writes a prompt; you paste it into any Claude chat; Claude answers with one JSON block; you paste that back.
   The answer becomes a new skill, or more stages for a skill, or replaces a skill's camps, in the Routes draft.
   Its steps wait in MODAL.imp.steps and are written to the "steps" document by "Save changes" (saveDraft).
   Format: {"basecamp":1, "skill", "summit", "stages":[{"name", "camps":[Camp], "milestone":Camp}]}
           Camp = {"n": name, "w": done when, "z": "S"|"M"|"L", "done": true if already done,
                   "steps": ["…" or {"t": "…", "d": true} when already done]}
   Camps marked done are cleared "before Basecamp" once the routes are saved. The same format shares a skill
   (skillShareText, the Share button of Settings, Routes): the friend pastes it in step 3. */
const IMP_MAX = { stages: 12, camps: 12, steps: 12 };
function routePrompt(m) {
  const skill = (m.skill || '').trim() || '<the skill or project>',
    goal = (m.goal || '').trim(),
    now = (m.now || '').trim(),
    more = m.to && m.to.startsWith('add:');
  return `I track my learning in Basecamp, an app where each skill is a route up a mountain, cut into stages.
${more ? 'I already have a route for this and want the NEXT stages, starting from where I am now.' : 'Build me a route.'}
Skill or project: ${skill}
${goal ? `My big goal (the summit): ${goal}\n` : ''}${now ? `Where I am now: ${now}\n` : ''}
Before the route, ask me what I have ALREADY DONE in this skill${now ? ' (beyond what I said above)' : ''}, plus up to 2 other short questions if something important is unclear. Once I have answered, reply with ONLY one JSON code block in exactly this shape, in my language:

{"basecamp":1,"skill":"short name, max 24 characters","summit":"the big goal, one sentence","icon":"one of: ${SKILL_ICONS.join(', ')}",
 "stages":[{"name":"stage name, max 40 characters",
   "camps":[{"n":"camp name, max 60 characters","w":"done when: one concrete, checkable sentence","z":"S","done":false,"steps":["first small action",{"t":"second small action","d":true}]}],
   "milestone":{"n":"a concrete project that proves the stage","w":"done when …","z":"L","steps":["…"]}}]}

Rules:
- ${more ? '2 to 4' : '3 to 6'} stages, in order, from where I am now to the summit. Each stage: 2 to 5 camps, then one milestone (a real project I can show, not a quiz).
- z is the size: S = a few hours, M = a few days, L = a week or more.
- 2 to 5 steps per camp: small, concrete actions, in order.
- Put what I have already done in the route too, so it counts: "done":true on finished camps and milestones, {"t":"…","d":true} for finished steps of a camp I am still on.
- No text outside the code block.`;
}
/* the first {...} in Claude's answer, with or without a code fence; null if it is not a route */
function parseRoute(text) {
  const t = String(text || ''),
    a = t.indexOf('{'),
    b = t.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  let j;
  try {
    j = JSON.parse(t.slice(a, b + 1));
  } catch (e) {
    return null;
  }
  if (!j || typeof j !== 'object') return null;
  const str = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
  const camp = (c, ms, stg) => {
    if (!c || typeof c !== 'object') return null;
    const n = str(c.n || c.name, 80);
    if (!n) return null;
    const steps = (Array.isArray(c.steps) ? c.steps : [])
      .map(x => (typeof x === 'object' && x ? { t: str(x.t, 160), d: x.d ? 1 : 0 } : { t: str(x, 160), d: 0 }))
      .filter(x => x.t)
      .slice(0, IMP_MAX.steps);
    const z = String(c.z || c.size || 'M').toUpperCase();
    return { id: uid(), n, w: str(c.w, 240), z: SIZE_M[z] ? z : 'M', ms: ms ? 1 : 0, ...(ms && stg ? { stg } : {}), steps, _dn: c.done === true || c.d === true };
  };
  const camps = [];
  const stages = Array.isArray(j.stages) ? j.stages.slice(0, IMP_MAX.stages) : [];
  for (const s of stages) {
    if (!s || typeof s !== 'object') continue;
    const stg = str(s.name, 40);
    for (const c of (Array.isArray(s.camps) ? s.camps : []).slice(0, IMP_MAX.camps)) {
      const x = camp(c, 0);
      if (x) camps.push(x);
    }
    const m = camp(s.milestone, 1, stg);
    if (m) camps.push(m);
  }
  /* also accept a flat list of camps */
  if (!stages.length && Array.isArray(j.camps))
    for (const c of j.camps.slice(0, IMP_MAX.camps * 4)) {
      const x = camp(c, c && (c.ms || c.milestone), str(c && c.stg, 40));
      if (x) camps.push(x);
    }
  if (!camps.length) return null;
  return { skill: str(j.skill || j.name, 24), summit: str(j.summit || j.goal, 160), icon: SKILL_ICONS.includes(j.icon) ? j.icon : '', camps };
}
/* put a parsed route into the draft; returns the skill it went to */
function applyImport(r, to) {
  const draft = MODAL.draft,
    [mode, id] = String(to || 'new').split(':'),
    s = draft.find(x => x.id === id);
  const steps = (MODAL.imp.steps = MODAL.imp.steps || {});
  const done = (MODAL.imp.done = MODAL.imp.done || []);
  const camps = r.camps.map(c => {
    const { steps: st, _dn, ...rest } = c;
    return Object.assign(rest, { _st: st, _dn });
  });
  let target;
  if (s && mode === 'add') {
    s.camps = s.camps.concat(camps);
    target = s;
  } else if (s && mode === 'replace') {
    s.camps = camps;
    if (r.summit) s.summit = r.summit;
    if (r.skill) s.name = r.skill;
    if (r.icon) s.icon = r.icon;
    target = s;
  } else {
    const used = new Set(draft.map(x => x.col));
    target = {
      id: 's' + uid(),
      name: r.skill || (MODAL.imp.skill || '').trim().slice(0, 24) || 'New skill',
      col: SKILL_COLS.find(c => !used.has(c)) || SKILL_COLS[draft.length % SKILL_COLS.length],
      theme: Object.keys(THEMES).find(k => !draft.some(x => x.theme === k)) || 'dawndark',
      icon: r.icon,
      summit: r.summit || (MODAL.imp.goal || '').trim().slice(0, 160),
      about: '',
      notes: '',
      camps,
    };
    draft.push(target);
  }
  for (const c of camps) {
    if (c._st && c._st.length) steps[ckey(target.id, c.id)] = c._st.map(x => ({ t: x.t, d: c._dn ? 1 : x.d }));
    if (c._dn) done.push(ckey(target.id, c.id));
    delete c._st;
    delete c._dn;
  }
  return target;
}
/* called by saveDraft once the routes are saved: the imported steps, for camps that are still on a route */
function saveImportedSteps() {
  const st = (MODAL.imp && MODAL.imp.steps) || {};
  const keep = Object.entries(st).filter(([k]) => {
    const [sid, cid] = k.split('~');
    return sk(sid) && sk(sid).camps.some(c => c.id === cid);
  });
  if (keep.length) {
    const doc = clone(Store.get('steps') || { by: {} });
    if (!doc.by || typeof doc.by !== 'object') doc.by = {};
    for (const [k, v] of keep) if (!(doc.by[k] && doc.by[k].length)) doc.by[k] = v;
    Store.put('steps', doc);
  }
  markImportedDone((MODAL.imp && MODAL.imp.done) || []);
  MODAL.imp = null;
}
/* what the imported route says is already done: cleared "before Basecamp" (counts its metres, not a climb today) */
function markImportedDone(keys) {
  const p = normP(clone(P())),
    sids = new Set();
  let n = 0,
    m = 0;
  for (const s of SK)
    for (const c of s.camps) {
      const k = ckey(s.id, c.id);
      if (!keys.includes(k) || p.done[k]) continue;
      p.ever[k] = p.ever[k] || 1;
      p.done[k] = { t: 0, a: 0 };
      p.done[k].a = Math.round(shownOf(p));
      sids.add(s.id);
      n++;
      m += metres(c);
    }
  if (!n) return;
  const ev = [];
  for (const sid of sids) ev.push(...act(p, sid, false));
  commit(p, ev, `${plural(n, 'camp')} already done: +${fmt(m)} m`, true);
}
/* a skill as text a friend can paste into their import box: stages, camps, milestones and steps (no progress) */
function skillShareText(s) {
  const steps = c => (stepsFor(s.id, c.id) || []).map(x => x.t).filter(Boolean);
  const camp = c => ({ n: c.n, w: c.w || '', z: c.z, steps: steps(c) });
  const stages = [];
  let cur = { name: '', camps: [] };
  for (const c of s.camps) {
    if (c.ms) {
      cur.name = c.stg || 'Stage ' + (stages.length + 1);
      cur.milestone = camp(c);
      stages.push(cur);
      cur = { name: '', camps: [] };
    } else cur.camps.push(camp(c));
  }
  if (cur.camps.length) stages.push(Object.assign(cur, { name: 'Stage ' + (stages.length + 1) }));
  const j = { basecamp: 1, skill: s.name, summit: s.summit || '', icon: SKILL_ICONS.includes(s.icon) ? s.icon : '', stages };
  return `Basecamp skill: ${s.name}\nTo add it: Basecamp > Settings > ${IS_WEB ? "Mountains" : "Routes"} > Import from Claude > "A new skill" > paste all of this in step 3.\n\n${JSON.stringify(j)}`;
}
function renderImport() {
  const m = MODAL.imp,
    d = MODAL.draft;
  const opts =
    `<option value="new" ${m.to === 'new' ? 'selected' : ''}>A new skill</option>` +
    d
      .map(
        s =>
          `<option value="add:${esc(s.id)}" ${m.to === 'add:' + s.id ? 'selected' : ''}>More stages for ${esc(s.name)}</option><option value="replace:${esc(s.id)}" ${m.to === 'replace:' + s.id ? 'selected' : ''}>Replace ${esc(s.name)}'s camps</option>`
      )
      .join('');
  return `<div class="imp"><div class="row" style="justify-content:space-between;margin-bottom:10px"><h3 style="margin:0">Import a route from Claude</h3><button class="ghost" data-impclose>Back to routes</button></div>
    <p class="ck" style="margin:0 0 12px">Got a skill a friend shared? Pick "A new skill" and paste it in step 3.</p>
    <div class="field"><span>1. What is it for?</span><select data-imp="to">${opts}</select></div>
    <div class="field"><span>Skill or project</span><input data-imp="skill" value="${esc(m.skill || '')}" maxlength="80" placeholder="e.g. Guitar, Python, a portfolio site"></div>
    <div class="field"><span>Your big goal <em>(optional)</em></span><input data-imp="goal" value="${esc(m.goal || '')}" maxlength="160" placeholder="e.g. Play a full song with friends"></div>
    <div class="field"><span>Where you are now <em>(optional)</em></span><input data-imp="now" value="${esc(m.now || '')}" maxlength="240" placeholder="e.g. Total beginner, or: finished stage 2"></div>
    <div class="field"><span>2. Copy this prompt into a Claude chat</span><textarea class="backup" id="imp-prompt" readonly>${esc(routePrompt(m))}</textarea><div class="row"><button class="ghost" data-copyprompt>Copy the prompt</button><a class="ghost" href="https://claude.ai/new" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;padding:0 14px;min-height:38px">Open Claude &#8599;</a></div></div>
    <div class="field"><span>3. Paste Claude's answer</span><textarea class="backup" data-imp="ans" placeholder="Paste the whole answer: Basecamp finds the route in it" style="min-height:110px">${esc(m.ans || '')}</textarea></div>
    <div class="row"><button class="go" data-impgo>Add these camps</button></div></div>`;
}
/* clicks of the import panel; true if handled */
function importClick(d, b) {
  if ('impopen' in d) {
    const s = MODAL.draft.find(x => x.id === MODAL.rsel);
    MODAL.imp = Object.assign(MODAL.imp || {}, { open: 1, to: (MODAL.imp && MODAL.imp.to) || 'new', skill: (MODAL.imp && MODAL.imp.skill) || '' });
    if (s && !MODAL.imp.skill && MODAL.imp.to !== 'new') MODAL.imp.skill = s.name;
    MODAL.msg = '';
    renderModal();
    return true;
  }
  if ('shareskill' in d) {
    const s = MODAL.draft.find(x => x.id === MODAL.rsel) || MODAL.draft[0];
    if (!s) return true;
    const text = skillShareText(s),
      done = t => {
        b.textContent = t;
        setTimeout(() => b.isConnected && (b.textContent = 'Share this skill'), 2500);
      };
    if (navigator.share && matchMedia('(pointer:coarse)').matches)
      navigator.share({ title: 'Basecamp skill: ' + s.name, text }).catch(() => {});
    else
      (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text) : Promise.reject()).then(
        () => done('Copied: send it to a friend'),
        () => done('Could not copy')
      );
    return true;
  }
  if ('impclose' in d) {
    MODAL.imp.open = 0;
    MODAL.msg = '';
    renderModal();
    return true;
  }
  if ('copyprompt' in d) {
    const t = $('imp-prompt');
    t.select();
    const ok = () => {
      b.textContent = 'Copied';
      setTimeout(() => b.isConnected && (b.textContent = 'Copy the prompt'), 2000);
    };
    (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t.value) : Promise.reject()).then(
      ok,
      () => {
        try {
          if (document.execCommand('copy')) ok();
        } catch (_) {}
      }
    );
    return true;
  }
  if ('impgo' in d) {
    const r = parseRoute(MODAL.imp.ans);
    if (!r) {
      MODAL.msg = "!No route found in that text. Paste Claude's whole answer, with the { } block.";
      renderModal();
      return true;
    }
    const s = applyImport(r, MODAL.imp.to);
    const n = r.camps.length,
      ms = r.camps.filter(c => c.ms).length,
      st = r.camps.reduce((a, c) => a + c.steps.length, 0);
    MODAL.rsel = s.id;
    MODAL.imp.open = 0;
    MODAL.imp.ans = '';
    const dn = r.camps.filter(c => c._dn).length;
    MODAL.msg = `Added ${n} camps (${ms} milestone${ms === 1 ? '' : 's'}) and ${st} steps to ${s.name}${dn ? `, ${dn} already done` : ''}. Check them, then Save changes.`;
    renderModal();
    return true;
  }
  return false;
}
function importInput(t, d) {
  if (!d.imp || !MODAL.imp) return false;
  MODAL.imp[d.imp] = t.value;
  if (d.imp === 'to') {
    const [mode, id] = t.value.split(':'),
      s = MODAL.draft.find(x => x.id === id);
    if (mode !== 'new' && s) MODAL.imp.skill = s.name;
    renderModal();
    return true;
  }
  const p = $('imp-prompt');
  if (p && d.imp !== 'ans') p.value = routePrompt(MODAL.imp);
  return true;
}
