/* ---------- The guides: one Claude chat per skill ----------
   Claude remembers nothing between calls, so every call sends the rules, the skill's roadmap
   and live progress, then the recent chat. Tools only show cards: you confirm with a click. */
const G = { sample: null, state: 'wait', tools: false, busy: null, err: null, ready: null, offMsg: '' };
const OFF_MSG = {
  not_granted: 'You declined Claude for this page, so the guide is off. Reload the page to be asked again.',
  sampling_disabled: 'Claude is not available for this account, so the guide is off.',
  not_declared: 'The guide is off on this version of the page.',
  capability_disabled: 'The guide cannot run in this view.',
  capability_removed: 'The guide needs a newer Claude app.',
  none: 'The guide needs Claude: open Basecamp in the Claude app while signed in.',
};

function initGuide() {
  G.ready = (async () => {
    try {
      if (window.claude && typeof claude.use === 'function') G.sample = await claude.use('sample');
    } catch (e) {
      G.sample = null;
    }
    if (!G.sample) {
      G.state = 'off';
      G.offMsg = OFF_MSG.none;
      renderChat();
      renderCard();
      return;
    }
    try {
      const lim = await G.sample.limits();
      G.tools = !!(lim && lim.tools);
    } catch (e) {
      G.tools = false;
    }
    G.state = 'ready';
    renderChat();
  })();
}
