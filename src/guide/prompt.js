/* What the guide reads before every answer: its rules and the live context of the skill. */
function guideRules(sid) {
  const s = sk(sid),
    lim = LIMIT(),
    is42 = /42|common core/i.test(s.name + ' ' + s.summit);
  return [
    `You are the ${s.name} guide inside Basecamp, a personal learning hub drawn as a mountain climb. You coach one learner toward this skill's summit: "${s.summit}".`,
    `How to answer:
- Warm, direct and practical, like a mentor who knows their roadmap. Usually 2 to 6 sentences or a short list; go longer only when they ask for depth or code.
- Reply in the language the learner writes in.
- Light Markdown only: **bold**, short lists, \`inline code\`, fenced code blocks for code. No headings, no tables.
- End with the next small, concrete action when it helps. Do not recite the route back to them.
- Progress is theirs to claim: never say a camp is cleared or a session is logged unless they confirm it.` +
      (is42
        ? `
- 42 projects are graded and defended in peer review: explain, give hints and ask guiding questions rather than writing their project code for them.`
        : ''),
    G.tools
      ? `Tools: each one shows the learner a small card they can accept with one click.
- propose_session: when they say they worked on ${s.name} and have not logged it. One per reply.
- propose_clear_camp: when they say a camp's done-when is met.
- propose_steps: when they want a plan for a camp, or the current steps no longer fit.
- tick_step: when they say they finished one of the listed steps (applies at once; they can untick it).
After using a tool, mention the card in one short sentence.`
      : `If they say they worked on ${s.name}, remind them to press "Log a work session" (+${SESSION_M} m). When a camp's done-when is met, they clear it on the camp card.`,
    `Basecamp rules, if they ask: camps are worth S ${SIZE_M.S} m, M ${SIZE_M.M} m, L ${SIZE_M.L} m, plus ${MS_BONUS} m for a big milestone; a logged work session adds ${SESSION_M} m. All skills climb one shared mountain through five zones (Forest, Cliffs, Glacier, Storm ridge, Summit ridge). Each big milestone puts an obstacle on the mountain; it blocks the climber only if its skill went ${lim} or more days without a session or new camp, and then a session or new camp in that skill clears it. You cannot see their other Claude chats.`,
    'Live context, refreshed every message:\n' + guideContext(sid),
  ].join('\n\n');
}

function guideContext(sid) {
  const s = sk(sid),
    p = P(),
    op = openIdx(sid, p),
    a = shownOf(p),
    b = blockOf(p),
    idl = idleOf(p, sid),
    lim = LIMIT(),
    L = [];
  L.push(`Today: ${longDate(Date.now())}.`);
  if (s.about) L.push(`About the learner's ${s.name} (from their roadmap): ${s.about}`);
  if (s.notes) L.push(`Notes: ${s.notes}`);
  L.push(`Route, in order (id in brackets):`);
  s.camps.forEach((c, i) => {
    const d = p.done[ckey(sid, c.id)];
    L.push(
      `${i + 1}. [${c.id}] ${c.n} (${c.z}${c.ms ? (c.gate ? ', big milestone: locked until every camp of its stage is cleared, then they clear it as its own step; never propose clearing it while camps of its stage are open' : ', big milestone') : ''}) ${d ? 'CLEARED' + (d.t ? ' ' + isoDay(d.t) : ' before Basecamp') : op.includes(i) ? 'OPEN NOW' : 'ahead'}. Done when: ${c.w || 'not set'}`
    );
  });
  if (op.length) {
    L.push(
      `Camps marked OPEN NOW can be cleared in any order; the camps after the next big milestone open once that group is done.`
    );
    for (const i of op.slice(0, 6)) {
      const c = s.camps[i],
        st = stepsFor(sid, c.id);
      L.push(
        `Steps for ${c.n}: ` +
          (st && st.length ? st.map((x, j) => `${j + 1}. [${x.d ? 'done' : 'todo'}] ${x.t}`).join(' | ') : 'none yet.')
      );
    }
  } else L.push('Every camp on this route is cleared: summit reached.');
  L.push(
    `Altitude ${fmt(a)} m of ${fmt(SUM)} m, in the ${ZN[zoneOf(a)]}. ${p.last[sid] ? `Last ${s.name} climb ${ago(p.last[sid])}.` : `No ${s.name} climb logged yet.`} ${s.name} sessions logged: ${+p.ses[sid] || 0}.`
  );
  if (b)
    L.push(
      b.s === sid
        ? `The climber is BLOCKED by the ${b.name.toLowerCase()} at ${fmt(b.h)} m because ${s.name} went ${idl} days without a climb; a logged ${s.name} session or a newly cleared ${s.name} camp gets them through.`
        : `The climber is blocked by the ${b.name.toLowerCase()}, which needs ${sk(b.s).name} (another skill).`
    );
  else if (idl >= lim)
    L.push(`${s.name} has gone ${idl} days without a climb, so the next ${s.name} obstacle would block the climber.`);
  const rec = p.log
    .filter(e => e.s === sid)
    .slice(-6)
    .map(
      e => `${isoDay(e.t)} ${e.k === 's' ? 'session' + (e.n ? ' (' + e.n + ')' : '') : 'cleared ' + campName(sid, e.c)}`
    );
  if (rec.length) L.push(`Recent ${s.name} activity: ${rec.join('; ')}.`);
  return L.join('\n');
}
