/* ---------- Settings in the web app: three tabs (four on the classic page) instead of five ----------
   Look: layout, themes, weather.  Mountains: your routes, and the rule for obstacles.
   Friends: in Account (your code, adding, requests, your friends); the dock's Friends button only shows or hides them.
   Account: sign-in, the app (version, refresh), your data (backup, restore, start over) and help.
   Built from the tabs' own parts and handlers; the old ids (data) still open the tab that now holds them. */
(() => {
  const T = id => SETTINGS_TABS.find(t => t.id === id),
    gen = T('general'),
    routes = T('routes'),
    acc = T('account'),
    data = T('data'),
    fr = T('friends');
  if (!gen || !routes || !acc || !data) return;
  const sec = (title, html) => (html.trim() ? `<h3 class="sset">${title}</h3>${html}` : '');
  /* one click goes to every tab that makes up the new one: their data-* names don't overlap */
  const many = (...ts) => ({
    click(b, d, e) {
      for (const t of ts) if (t.click) t.click(b, d, e);
    },
    input(t, d, e) {
      for (const x of ts) if (x.input && x.input(t, d, e)) return true;
    },
  });
  const mountains = Object.assign({}, routes, {
    label: 'Mountains',
    render() {
      const r = routes.render();
      return { body: r.body + sec('Obstacles', gen.parts.rules()), foot: r.foot };
    },
    click(b, d, e) {
      if (d.idle) return gen.click(b, d, e);
      return routes.click && routes.click(b, d, e);
    },
  });
  const look = Object.assign(
    {
      id: 'general',
      label: 'Look',
      render: () => ({ body: (SC.lookExtra ? SC.lookExtra() : '') + bigSettings() + sndSettings() + andSettings() + dskSettings() + gen.parts.layout() + gen.parts.look(), foot: '' }),
    },
    many(gen)
  );
  const account = Object.assign(
    {
      id: 'account',
      label: 'Account',
      submit: f => acc.submit(f),
      render() {
        /* the shared message line shows once, under the data buttons */
        const m = MODAL.msg;
        MODAL.msg = '';
        const a = acc.render().body;
        MODAL.msg = m;
        return { body: a + (fr ? sec('Friends', fr.render().body) : '') + (FT.ready ? sec('42', ftSettings()) : '') + sec('App', gen.parts.app()) + sec('Your data', data.render().body) + sec('Help', gen.parts.help().replace('<span>Help</span>', '')), foot: '' };
      },
    },
    many(...[acc, data, gen, fr].filter(Boolean))
  );
  SETTINGS_TABS.length = 0;
  SETTINGS_TABS.push(look, mountains);
  SETTINGS_TABS.push(account, { id: 'data', goto: 'account' }, { id: 'friends', goto: 'account' });
})();
