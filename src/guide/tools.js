/* Tools the guide can call; each one shows a card (see guide/cards.js) or ticks a step. */
function guideTools(sid) {
  const s = sk(sid),
    cards = () => (G.busy ? G.busy.cards : []);
  const camp = id => {
    const c = s.camps.find(x => x.id === String(id == null ? '' : id).trim());
    if (!c) throw new Error('Unknown camp_id. Use one of: ' + s.camps.map(x => x.id).join(', '));
    return c;
  };
  return [
    {
      name: 'propose_session',
      description: `Shows the learner a card offering to log one ${s.name} work session (+${SESSION_M} m). Use when they say they worked on ${s.name} and have not logged it. Returns "shown".`,
      inputSchema: {
        type: 'object',
        properties: {
          summary: {
            type: 'string',
            description: 'What they did, a few words in their language, under 100 characters.',
          },
        },
        required: ['summary'],
      },
      execute(inp) {
        if (cards().some(c => c.k === 'ses')) return 'already shown';
        cards().push({ k: 'ses', n: String(inp.summary || '').slice(0, 120), st: 'open' });
        paintStream();
        return 'shown';
      },
    },
    {
      name: 'propose_clear_camp',
      description: `Shows a card offering to mark a ${s.name} camp as cleared, when the learner says its done-when is met. camp_id is the id in brackets in the route. Returns "shown".`,
      inputSchema: { type: 'object', properties: { camp_id: { type: 'string' } }, required: ['camp_id'] },
      execute(inp) {
        const c = camp(inp.camp_id);
        if (isDone(sid, c.id)) return 'already cleared';
        if (cards().some(x => x.k === 'camp' && x.c === c.id)) return 'already shown';
        cards().push({ k: 'camp', c: c.id, st: 'open' });
        paintStream();
        return 'shown';
      },
    },
    {
      name: 'propose_steps',
      description: `Shows a card proposing 3 to 6 concrete, ordered steps for a ${s.name} camp; if accepted they replace that camp's steps. Each step is one short imperative sentence. Returns "shown".`,
      inputSchema: {
        type: 'object',
        properties: { camp_id: { type: 'string' }, steps: { type: 'array', items: { type: 'string' } } },
        required: ['camp_id', 'steps'],
      },
      execute(inp) {
        const c = camp(inp.camp_id),
          st = (Array.isArray(inp.steps) ? inp.steps : [])
            .map(x => String(x).trim().slice(0, 160))
            .filter(Boolean)
            .slice(0, 8);
        if (st.length < 2) throw new Error('steps must list at least 2 short sentences');
        cards().push({ k: 'steps', c: c.id, s: st, st: 'open' });
        paintStream();
        return 'shown';
      },
    },
    {
      name: 'tick_step',
      description: `Marks one listed step of a ${s.name} camp as done, when the learner says they finished it. step is its number, from 1. Applies at once. Returns the step.`,
      inputSchema: {
        type: 'object',
        properties: { camp_id: { type: 'string' }, step: { type: 'integer' } },
        required: ['camp_id', 'step'],
      },
      execute(inp) {
        const c = camp(inp.camp_id),
          st = stepsFor(sid, c.id),
          j = Math.round(Number(inp.step)) - 1;
        if (!st || !st[j]) throw new Error('No such step');
        if (!Store.ready) throw new Error('Progress is still loading');
        const arr = clone(st);
        arr[j].d = 1;
        putSteps(sid, c.id, arr);
        cards().push({ k: 'tick', c: c.id, j, t: arr[j].t, st: 'done' });
        renderCard();
        renderRoute();
        paintStream();
        return 'ticked: ' + arr[j].t;
      },
    },
  ];
}
