/* General: idle days, weather effects, help */
SETTINGS_TABS.push({
  id: 'general',
  label: 'General',
  /* the parts, also used one by one by the web app's settings (web/settings-tabs.js) */
  parts: {
    layout: () => (IS_WEB && !SC.oneLayout ? `<div class="field"><span>Layout on this device</span><div class="row"><div class="seg"><button data-layout="ff" aria-pressed="${!!UI.ff}">Full screen</button><button data-layout="classic" aria-pressed="${!UI.ff}">Classic</button></div></div><small>Full screen: only the mountain, tap it for the controls. Classic: the page with the skills column.</small></div>` : ''),
    app: () => (IS_WEB ? `${SC.genExtra ? SC.genExtra() : ''}
    <div class="field"><span>Refresh the page</span><div class="row"><button class="ghost" data-reload>Refresh</button></div><small>Saves your changes, then reloads Basecamp with the latest version of the site.</small></div>` : ''),
    rules: () => `<div class="field"><span>Days before a neglected skill blocks you</span><div class="row"><div class="seg"><button data-idle="-1" aria-label="Fewer days">&minus;</button><button disabled aria-live="polite">${LIMIT()} days</button><button data-idle="1" aria-label="More days">+</button></div></div><small>An obstacle blocks the way only if its skill went this many days without a session or a new camp. Default 7.</small></div>`,
    look: () => `<div class="field"><span>Overview theme</span><select data-home aria-label="Theme of the overview">${Object.entries(THEMES)
      .map(([k, v]) => `<option value="${k}" ${S().home === k ? 'selected' : ''}>${v}</option>`)
      .join('')}</select><small>The colours when all skills are shown. Each skill has its own theme in ${IS_WEB ? 'Mountains' : 'Routes'}.</small></div>
    <div class="field"><span>Weather effects on this device</span><div class="row"><div class="seg"><button data-fx="1" aria-pressed="${!UI.noFx}">On</button><button data-fx="0" aria-pressed="${!!UI.noFx}">Off</button></div></div><small>Falling leaves, snow and storms when you zoom in around you. Turn them off on a slow computer.</small></div>${IS_WEB ? `
    <div class="field"><span>Preview a zone's atmosphere</span><div class="row"><div class="seg">${ZN.map((z, i) => `<button data-prevz="${i}">${z}</button>`).join('')}</div></div><small>Shows the mountain around you with that zone's weather. "Around me" brings back your own.</small></div>` : ''}`,
    help: () => `<div class="field"><span>Help</span><div class="row"><button class="ghost" data-open-how>How Basecamp works</button></div></div>
    <div class="field"><span>Shortcuts</span><small>Drag the mountain to look around. Scroll${IS_WEB ? ' or pinch' : ', pinch or use + and −'} to zoom. Esc closes panels.</small></div>`,
  },
  render() {
    const p = this.parts;
    return { body: p.layout() + p.app() + p.rules() + p.look() + p.help(), foot: '' };
  },
  click(b, d, e) {
    if (SC.genClick && SC.genClick(d)) return;
    if ('reload' in d) {
      b.disabled = true;
      b.textContent = 'Refreshing…';
      for (const k of Object.keys(Store.dirty)) if (Store.dirty[k]) Store.schedule(k, 0);
      const t0 = Date.now();
      const go = () => (Store.pending() && Date.now() - t0 < 4000 ? setTimeout(go, 150) : location.reload());
      const sw = navigator.serviceWorker;
      if (sw) sw.getRegistration().then(r => r && r.update()).catch(() => {}).then(go);
      else go();
      return;
    }
    if (d.layout) {
      if ((d.layout === 'ff') === !!UI.ff) return;
      try {
        localStorage.setItem('basecamp:layout', d.layout === 'ff' ? 'full' : 'classic');
      } catch (e) {}
      location.reload();
      return;
    }
    if (d.prevz) {
      closeModal();
      SC.preview = +d.prevz;
      $('atm').value = d.prevz;
      goTo('near');
      return;
    }
    if ('openHow' in d) {
      openModal('how');
      return;
    }
    if (d.fx) {
      UI.noFx = d.fx === '0';
      saveUIPrefs();
      SC.fxKey = '';
      frame();
      renderModal();
      return;
    }
    if (d.idle) {
      if (!canWrite()) return;
      putSettings({ idle: clamp(LIMIT() + +d.idle, 2, 60) });
      renderModal();
      renderAll();
      return;
    }
  },
  input(t, d) {
    if ('home' in d) {
      if (!canWrite()) return true;
      putSettings({ home: t.value });
      renderAll();
      return true;
    }
  },
});
