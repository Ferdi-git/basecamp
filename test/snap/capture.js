// Records what the page shows (DOM of every region, the mountain SVG, toasts, guide prompts, saved docs)
// across a fixed set of scenarios, so a refactor can be checked for "nothing visible changed".
// usage: node test/snap/capture.js <out.json[.gz]> [page.html]   then   node test/snap/compare.js baseline.json.gz out.json
// (test/all.js does both against test/snap/baseline.json.gz; `node test/all.js --update-baseline` records a new baseline)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const OUT = process.argv[2] || '/tmp/snap.json';
const PAGE = 'file://' + path.resolve(process.argv[3] || path.join(__dirname, '../../dist/index.html'));
const STUB = path.join(__dirname, '../stub.js');
const DAY = 86400000;
const ctx = require('../lib/data.js');
const REAL = JSON.parse(fs.readFileSync(path.join(__dirname, 'real-progress.json'), 'utf8'));
// fixed randomness, and a clock that starts at the same moment every run (Wed 9 Dec 2026, 12:00 Paris) and then ticks normally
const FIXED = Date.UTC(2026, 11, 9, 11, 0, 0);
const seeded = 'let __s=12345;Math.random=()=>(__s=(__s*16807)%2147483647)/2147483647;'
  + `(()=>{const RD=Date,off=${FIXED}-RD.now();class FD extends RD{constructor(...a){if(a.length===0)super(RD.now()+off);else super(...a)}static now(){return RD.now()+off}}FD.parse=RD.parse;FD.UTC=RD.UTC;window.Date=FD})();`;
const out = {}, NOW = FIXED;
async function open(b, name, vp, seed, extra) {
  const c = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: vp.width < 600, isMobile: vp.width < 600, reducedMotion: 'reduce', timezoneId: 'Europe/Paris', locale: 'en-US' });
  const p = await c.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()) });
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  await p.addInitScript(seeded + `window.__BC_SEED=${JSON.stringify(seed || {})};window.__BC_TEST=1;` + (extra || ''));
  await p.addInitScript({ path: STUB });
  await p.goto(PAGE); await p.waitForTimeout(900);
  const snap = async (label) => {
    await p.waitForTimeout(250);
    await p.waitForFunction(() => !window.__bc.Store.pending(), null, { timeout: 2000 }).catch(() => {});
    const got = await p.evaluate(() => {
      const g = id => { const e = document.getElementById(id); return e ? e.outerHTML : '' };
      const regions = {};
      for (const id of ['side', 'stats', 'card', 'route', 'moment', 'ch', 'csub', 'chclear', 'log10', 'log', 'sugg', 'f', 'gate', 'modal', 'mtn', 'fx', 'ctl', 'save', 'fab', 'chmax']) regions[id] = g(id);
      regions.__big = ['mtn', 'fx'];
      regions.toasts = [...document.querySelectorAll('#toasts .toast')].map(t => { const x = t.textContent; t.remove(); return x }); /* each snapshot shows only the toasts since the last one */
      regions.root = document.documentElement.dataset.mood + '|' + document.getElementById('app').className + '|' + document.getElementById('chat').className + '|' + document.body.style.cssText + '|' + document.getElementById('atm').value;
      regions.calls = (window.__calls || []).map(c => JSON.stringify(c));
      regions.docs = JSON.stringify([...window.__docs.entries()].filter(([k]) => !/progress$/.test(k)).map(([k, v]) => [k, v]));
      const pr = window.__bc.P(); regions.progress = JSON.stringify({ ...pr, wid: undefined, created: undefined });
      return regions;
    });
    /* the mountain SVG is large: keep a hash of it unless SNAP_FULL=1 (to see where two builds differ) */
    for (const k of got.__big) if (!process.env.SNAP_FULL) got[k] = 'sha1:' + require('crypto').createHash('sha1').update(got[k]).digest('hex') + ' len ' + got[k].length;
    delete got.__big;
    out[name + ' / ' + label] = got;
  };
  const misses = [];
  // a click that never hangs: a missing element is recorded in the next snapshot instead
  const click = async (sel) => { try { await p.click(sel, { timeout: 2500 }); return true } catch (e) { misses.push(sel); return false } };
  const snap0 = snap;
  return { p, click, snap: async l => { await snap0(l); out[name + ' / ' + l].misses = misses.splice(0) }, errs, close: () => c.close() };
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'] });
  const allErrs = [];
  for (const [vpName, vp] of [['desk', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    // 1. first visit: intro, overview, every skill, settings tabs
    let t = await open(b, vpName + ' fresh', vp, {});
    await t.snap('intro');
    await t.click('#modal [data-x]'); await t.snap('overview');
    for (const s of ['42', 'unity', 'blender', 'tama']) { await t.click(`.sk[data-s="${s}"]`); await t.snap('skill ' + s) }
    await t.click('#route [data-a=ahead]'); await t.snap('tama ahead');
    await t.click('#route [data-a=pre]'); await t.snap('tama before');
    await t.click('#ctl [data-v=whole]'); await t.snap('whole');
    await t.click('#ctl [data-v=in]'); await t.snap('zoom in');
    await t.click('#ctl [data-v=near]'); await t.p.selectOption('#atm', '2'); await t.snap('preview glacier');
    await t.click('#gear'); await t.snap('settings');
    for (const tab of ['routes', 'guides', 'data', 'general']) { await t.click(`[data-tab=${tab}]`); await t.snap('tab ' + tab) }
    await t.p.keyboard.press('Escape'); await t.click('#help'); await t.snap('how'); await t.p.keyboard.press('Escape');
    allErrs.push(...t.errs); await t.close();
    // 2. his real progress: 42 route, locked milestone, clear and undo, guide
    t = await open(b, vpName + ' real', vp, { 'data/users/u_test/settings': { seen: 1 }, 'data/users/u_test/progress': REAL });
    await t.snap('load');
    await t.click('.sk[data-s="42"]'); await t.snap('42');
    await t.click('#route .chk[data-c=ms1]'); await t.snap('locked click');
    await t.click('#route [data-open=ms1]'); await t.snap('ms1 card');
    await t.click('#route .chk[data-c=printf]'); await t.snap('clear printf');
    await t.click('#route .chk[data-c=pushswap]'); await t.snap('clear pushswap');
    await t.click('#moment [data-m=close]');
    await t.click('#route [data-open=ms1]'); await t.click('#card [data-a=clear]'); await t.snap('clear ms1');
    await t.click('#moment [data-m=look]'); await t.snap('look');
    await t.click('#route .chk[data-c=printf]'); await t.snap('undo printf');
    await t.click('#route [data-a=ahead]'); await t.click('#route [data-open=python]'); await t.snap('python card');
    await t.click('#card [data-a=before]'); await t.snap('python before');
    if (vp.width < 600) { await t.click('#fab'); await t.snap('chat open') }
    await t.p.fill('#q', 'I worked on the buffer today'); await t.p.press('#q', 'Enter'); await t.p.waitForTimeout(1500); await t.snap('guide reply');
    const cardBtn = await t.p.$('#log [data-card]'); if (cardBtn) { await cardBtn.click(); await t.snap('guide card click') }
    await t.p.fill('#q', 'Basecamp: blender session: lighting test'); await t.p.press('#q', 'Enter'); await t.snap('pasted session');
    await t.p.evaluate(() => window.__ext('data/users/u_test/in-unity-2026-12-09', { s: 'unity', k: 'session', n: 'camera rig', t: new Date().toISOString() })); await t.p.waitForTimeout(800); await t.snap('inbox');
    if (vp.width < 600) await t.click('#chclose');
    await t.click('.sk[data-s=blender]'); await t.click('#card [data-a=break]'); await t.p.waitForTimeout(1500); await t.snap('blender steps');
    const stp = await t.p.$('#card .stp'); if (stp) { await stp.click(); await t.snap('tick step') }
    await t.p.fill('#card .addstep input', 'My own step').catch(() => {}); await t.p.press('#card .addstep input', 'Enter').catch(() => {}); await t.snap('add step');
    await t.click('#card [data-del]'); await t.snap('del step');
    await t.click('#card [data-a=min]'); await t.snap('card min');
    await t.click('#card [data-a=max]'); await t.snap('card max');
    if (vp.width < 600) await t.click('#fab'); await t.click('#log10'); await t.snap('log session');
    await t.click('#chclear'); await t.snap('chat cleared');
    allErrs.push(...t.errs); await t.close();
    // 3. an obstacle blocks, then a session clears it
    const done = {}; let a = 0; for (const s of ctx.DEFAULT_SKILLS) for (const c of s.camps) if (c.d0) { a += ctx.SIZE_M[c.z] + (c.ms ? 25 : 0); done[s.id + '~' + c.id] = { t: 0, a } }
    done['42~gnl'] = { t: NOW - 15 * DAY, a: a += 50 }; done['42~printf'] = { t: NOW - 12 * DAY, a: a += 50 }; done['42~pushswap'] = { t: NOW - 3 * DAY, a: a += 150 };
    t = await open(b, vpName + ' obstacle', vp, { 'data/users/u_test/settings': { seen: 1 }, 'data/users/u_test/progress': { v: 1, seed: 4, created: NOW - 20 * DAY, done, ever: Object.fromEntries(Object.keys(done).map(k => [k, 1])), ses: {}, last: { '42': NOW - DAY }, passed: {}, block: null, log: [] } });
    await t.click('.sk[data-s="42"]'); await t.click('#card [data-a=clear]'); await t.snap('ms1');
    await t.click('#moment [data-m=close]'); await t.click('#card [data-a=clear]'); await t.snap('blocked');
    await t.click('#moment [data-m=open]'); await t.snap('open blender');
    if (vp.width < 600) await t.click('#fab'); await t.click('#log10'); await t.snap('cleared');
    await t.p.evaluate(() => { const e = document.querySelector('#mtn [data-k^="ob:"]'); if (e) e.dispatchEvent(new MouseEvent('click', { bubbles: true })) }); await t.snap('obstacle card');
    allErrs.push(...t.errs); await t.close();
    // 4. no database (local) and guide errors
    t = await open(b, vpName + ' local', vp, {}, 'window.__noDb=1;window.__noSample=1;');
    await t.click('#modal [data-x]'); await t.click('.sk[data-s=tama]'); await t.snap('local tama');
    allErrs.push(...t.errs); await t.close();
    t = await open(b, vpName + ' err', vp, { 'data/users/u_test/settings': { seen: 1 } }, "window.__sampleError={code:'rate_limited',message:'x'};");
    await t.click('.sk[data-s=blender]'); if (vp.width < 600) await t.click('#fab'); await t.p.fill('#q', 'hello'); await t.p.press('#q', 'Enter'); await t.p.waitForTimeout(800); await t.snap('guide error');
    allErrs.push(...t.errs); await t.close();
  }
  out.__errors = allErrs;
  const body = JSON.stringify(out);
  fs.writeFileSync(OUT, OUT.endsWith('.gz') ? require('zlib').gzipSync(body) : body);
  console.log('captured', Object.keys(out).length - 1, 'states →', OUT, '| page errors:', allErrs.length ? allErrs.join(' ; ') : 'none');
  await b.close();
})().catch(e => { console.error('ERR', e); process.exit(1) });
