/* ---------- Big events: a moment over the mountain, or a toast ----------
   Actions return events like {k:'zone', z:2} (see act() in logic/progress.js and the camp actions).
   After a change, the most important event becomes a moment over the scene and the others become toasts.

   To add an event: return {k:'name', ...} from an action, then add 'name' to EVENTS below.
   The order of EVENTS is the priority (first = most important). Each entry has:
     toast(e)   the one-line text when it is not the main event
     moment(e)  {kick, title, text, btn, warn} for the moment card (title and text are HTML: escape names)
   A moment button uses data-m="<action>": see MOMENT_ACTIONS in app/bind.js. */
const momentBtn = (m, label, extra) => `<button class="go" data-m="${m}"${extra || ''}>${label}</button>`;
const EVENTS = {
  top: {
    toast: () => 'You reached the summit.',
    moment: () => ({
      kick: 'The top',
      title: 'You reached the summit',
      text: 'Every metre of every route. Look how far you came.',
      btn: momentBtn('whole', 'See the whole mountain'),
    }),
  },
  skilltop: {
    toast: e => `${sk(e.s).name} summit reached.`,
    moment: e => {
      const s = sk(e.s);
      return {
        kick: 'Summit',
        title: `${esc(s.name)} summit reached`,
        text: `${esc(s.summit)}. Every camp on this route is cleared.`,
      };
    },
  },
  blocked: {
    toast: e => `${e.o.name} at ${fmt(e.o.h)} m: it needs ${sk(e.o.s).name}.`,
    moment: e => {
      const s = sk(e.o.s),
        n = idle(e.o.s);
      return {
        warn: true,
        kick: 'Obstacle',
        title: `${e.o.name} at ${fmt(e.o.h)} m`,
        text: `${esc(s.name)} has gone ${plural(n, 'day')} without a climb, so it blocks the way. ${IS_WEB ? `Clear a new ${esc(s.name)} camp (or add one you just did)` : `Log a ${esc(s.name)} session or clear a new ${esc(s.name)} camp`} to get through. Metres you climb meanwhile are banked.`,
        btn: momentBtn('open', `Open ${esc(s.name)}`, ` data-s="${esc(s.id)}"`),
      };
    },
  },
  milestone: {
    toast: e => `${e.c.n}: milestone reached.`,
    moment: e => {
      const s = sk(e.s);
      return {
        kick: 'Milestone',
        title: esc(e.c.n),
        text: `${e.c.w ? esc(e.c.w) + '. ' : ''}This ${esc(s.name)} stage is done, and the next one is open.`,
        btn: momentBtn('look', 'Look around'),
      };
    },
  },
  zone: {
    toast: e => `You reached the ${ZN[e.z]}.`,
    moment: e => ({
      kick: 'New zone',
      title: `The ${ZN[e.z]}`,
      text: `${ZD[e.z]} Refuge ${e.z} reached at ${fmt((SUM * e.z) / 5)} m.`,
      btn: momentBtn('look', 'Look around'),
    }),
  },
  cleared: {
    toast: e => `Past the ${e.o.name.toLowerCase()}: your banked metres are released.`,
    moment: e => ({
      kick: 'Obstacle cleared',
      title: `Past the ${e.o.name.toLowerCase()}`,
      text: `You're back on ${esc(sk(e.o.s).name)}. The metres you banked while blocked are released.`,
      btn: momentBtn('look', 'Look around'),
    }),
  },
};
const eventDef = e => (Object.hasOwn(EVENTS, e.k) ? EVENTS[e.k] : EVENTS.top);

/* show a batch of events: the most important as a moment, the rest as toasts. Returns true if anything showed. */
function showEvents(ev) {
  if (!ev.length) return false;
  const pri = Object.keys(EVENTS);
  ev = ev.slice().sort((a, b) => pri.indexOf(a.k) - pri.indexOf(b.k));
  moment(ev[0]);
  for (const e of ev.slice(1)) toast(eventText(e));
  return true;
}
function eventText(e) {
  return eventDef(e).toast(e);
}
function moment(e) {
  /* web app: a full-screen moment for some events (web/moments.js) */
  if (SC.moment && SC.moment(e)) return;
  const m = $('moment');
  const { kick = '', title = '', text = '', btn = '', warn = false } = eventDef(e).moment(e);
  m.className = 'moment' + (warn ? ' warn' : '');
  m.innerHTML = `<div class="mk">${kick}</div><h3>${title}</h3><p>${text}</p><div class="acts">${btn}<button class="ghost" data-m="close">Close</button></div>`;
  m.hidden = false;
  const st = $('stage').getBoundingClientRect();
  if (st.bottom < 80 || st.top > innerHeight - 120)
    $('stage').scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'nearest' });
  const b = m.querySelector('.go') || m.querySelector('button');
  if (b) b.focus({ preventScroll: true });
}
function hideMoment() {
  $('moment').hidden = true;
}
