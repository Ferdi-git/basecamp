/* The web app (dist/web/, node build.js --web) against a fake Supabase: sign in with a code, save, reload, offline
   outbox, showcase upload, account tab, sign out. Prints "ERRORS: none" when everything held.
   usage: node build.js --web && node test/web.js */
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const DIST = path.join(__dirname, '..', 'dist', 'web');
const CFG = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'web', 'config.json'), 'utf8'));
const SB = new URL(CFG.url || 'https://example.supabase.co').origin;
const shots = path.join(__dirname, 'shots', 'web');
fs.mkdirSync(shots, { recursive: true });

/* ---- fake Supabase ---- */
const UID = '11111111-2222-3333-4444-555555555555';
const db = {}, dbAt = {}, files = {}, calls = [];
let down = false, tokenN = 0, profile = null;
let friends = [{ id: 'f1', name: 'Luka', status: 'pending', dir: 'in', summary: null }];
const users = {};
const social = { on: false, cheers: [], link: null };
const intra = { on: false, login: 'tester', done: [] };
const jwt = () => 'h.' + Buffer.from(JSON.stringify({ sub: UID, email: 'me@test.dev' })).toString('base64url') + '.s' + ++tokenN;
const sess = () => ({ access_token: jwt(), refresh_token: 'r' + tokenN, expires_in: 3600, user: { id: UID, email: 'me@test.dev' } });
async function fake(route) {
  const r = route.request(), u = new URL(r.url()), m = r.method(), p = u.pathname;
  if (down) return route.abort('internetdisconnected');
  calls.push(m + ' ' + p);
  const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  const authed = () => /^Bearer h\./.test(r.headers()['authorization'] || '');
  if (!r.headers()['apikey'] && !p.startsWith('/storage/v1/object/public/')) return json(401, { msg: 'no apikey' });
  if (p === '/auth/v1/otp') return json(200, {});
  if (p === '/auth/v1/signup') { const b = JSON.parse(r.postData()); if (users[b.email]) return json(422, { error_code: 'user_already_exists' }); users[b.email] = b.password; return json(200, { id: UID, email: b.email }); }
  if (p === '/auth/v1/token' && u.searchParams.get('grant_type') === 'password') { const b = JSON.parse(r.postData()); return users[b.email] === b.password ? json(200, sess()) : json(400, { error_code: 'invalid_credentials' }); }
  if (p === '/auth/v1/token') return json(200, sess());
  if (p === '/auth/v1/user' && m === 'PUT') { users['me@test.dev'] = JSON.parse(r.postData()).password; return json(200, { id: UID }); }
  if (p === '/auth/v1/logout') return route.fulfill({ status: 204 });
  if (p === '/rest/v1/docs') {
    if (!authed()) return json(401, {});
    if (m === 'GET') {
      const sel = u.searchParams.get('select'), inn = u.searchParams.get('name');
      calls.push('GET ' + sel + (inn ? ' ' + inn : ''));
      if (sel === 'name,updated_at') return json(200, Object.keys(db).map(name => ({ name, updated_at: dbAt[name] })));
      const only = inn ? JSON.parse('[' + inn.replace(/^in\.\(|\)$/g, '') + ']') : null;
      return json(200, Object.entries(db).filter(([n]) => !only || only.includes(n)).map(([name, data]) => ({ name, data })));
    }
    if (m === 'POST') { for (const row of JSON.parse(r.postData())) { if (row.user_id !== UID) return json(403, {}); db[row.name] = row.data; dbAt[row.name] = row.updated_at; } return route.fulfill({ status: 201 }); }
    if (m === 'DELETE') { delete db[u.searchParams.get('name').replace(/^eq\./, '')]; return route.fulfill({ status: 204 }); }
  }
  /* friends (src/web/friends.sql) */
  if (p === '/rest/v1/profiles') {
    if (!authed()) return json(401, {});
    if (m === 'GET') return json(200, profile ? [{ name: profile.name, code: profile.code }] : []);
    if (m === 'POST') { const row = JSON.parse(r.postData())[0]; if (row.user_id !== UID || !/^[A-Z0-9]{6}$/.test(row.code)) return json(400, {}); profile = row; return route.fulfill({ status: 201 }); }
  }
  if (p === '/rest/v1/rpc/friends_view') return authed() ? json(200, friends) : json(401, {});
  if (p === '/rest/v1/rpc/add_friend') {
    const c = JSON.parse(r.postData()).friend_code;
    if (c !== 'LUKA22') return json(200, 'not_found');
    friends = [{ id: 'f1', name: 'Luka', status: 'accepted', dir: 'in', summary: { alt: 3000, sum: 10000, last: Date.now(), skills: [{ n: 'Blender', i: 'orbit', c: '#f5a524', p: 60, a: 1800, t: 3000, cd: 1, cl: 2, cs: [['Intro', 1], ['Modeling', 0], ['Render', 0]] }] } }];
    return json(200, 'accepted');
  }
  /* cheers, stickers, public link (src/web/social.sql; its rules are checked by test/social-sql.sh) */
  /* the 42 edge function (its own rules are checked by test/services.mjs) */
  if (intra.on && p === '/functions/v1/intra') {
    if (!authed()) return json(401, {});
    const w = JSON.parse(r.postData()).do;
    if (w === 'off') intra.login = null;
    return json(200, w === 'sync' ? { ready: true, login: intra.login, done: intra.login ? intra.done : undefined } : { ready: true, login: null });
  }
  if (social.on && p.startsWith('/rest/v1/rpc/')) {
    const fn = p.slice(13), a = JSON.parse(r.postData() || '{}');
    if (fn === 'public_climb') return json(200, social.link && a.link === social.link.token ? { name: social.link.name ? 'Me <b>' : '', alt: 3000, sum: 10000, skills: [{ n: 'Blender', c: '#f5a524', p: 60, a: 1800, t: 3000, ...(social.link.camps ? { cd: 1, cl: 1, cs: [['Intro', 1], ['Render', 0]] } : {}) }] } : null);
    if (!authed()) return json(401, {});
    if (fn === 'take_cheers') { const c = social.cheers; social.cheers = []; return json(200, c); }
    if (fn === 'my_reactions') return json(200, []);
    if (fn === 'my_public_link') return json(200, social.link);
    if (fn === 'set_public_link') { social.link = a.is_on ? { token: (social.link && social.link.token) || a.fresh, name: a.with_name, camps: a.with_camps } : null; return json(200, social.link); }
    if (fn === 'send_cheer') { social.sent = a.friend; return json(200, 'sent'); }
    if (fn === 'friend_wall') return json(200, [{ id: 'f1/a.png', t: 'First render', at: 1, r: [{ s: 'star', me: false }] }, { id: 'evil/b.png', t: 'x', at: 2, r: [] }]);
    if (fn === 'react') { social.react = a; return json(200, true); }
  }
  if (p === '/rest/v1/friends' && m === 'DELETE') { friends = []; return route.fulfill({ status: 204 }); }
  if (p.startsWith('/storage/v1/object/public/showcase/')) {
    const f = files[decodeURIComponent(p.slice('/storage/v1/object/public/showcase/'.length))];
    return f ? route.fulfill({ status: 200, contentType: f.type, body: f.body }) : json(404, {});
  }
  if (p.startsWith('/storage/v1/object/showcase/')) {
    if (!authed()) return json(401, {});
    const id = decodeURIComponent(p.slice('/storage/v1/object/showcase/'.length));
    if (!id.startsWith(UID + '/')) return json(403, {});
    if (m === 'POST') { files[id] = { type: r.headers()['content-type'], body: r.postDataBuffer() }; return json(200, { Key: 'showcase/' + id }); }
    if (m === 'DELETE') { delete files[id]; return json(200, {}); }
  }
  return json(404, { p });
}

/* ---- static server for dist/web ---- */
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, s) => {
  let f = path.join(DIST, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(DIST) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});

const errs = [];
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) errs.push(what); };
const PNG = fs.readFileSync(path.join(__dirname, '..', 'src', 'web', 'icons', 'icon-192.png'));

(async () => {
  await new Promise(ok => srv.listen(0, ok));
  const URL0 = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  await ctx.route(SB + '/**', fake);
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  await ctx.addInitScript('window.__BC_TEST=1');
  /* most checks use the classic page; the full screen layout (the default) has its own section at the end */
  await ctx.addInitScript("localStorage.setItem('basecamp:layout','classic')");
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  p.on('console', m => /Content Security Policy/i.test(m.text()) && errs.push('CSP ' + m.text().slice(0, 160)));
  const chip = () => p.$eval('#save', e => e.dataset.s);

  /* 1. create an account (email confirmation on), then sign in */
  await p.goto(URL0);
  await p.waitForSelector('#signin #si-email');
  await p.screenshot({ path: shots + '/1-signin.png' });
  await p.click('#signin [data-b=up]');
  await p.fill('#si-email', 'Me@Test.dev');
  await p.fill('#si-pw', 'climbing123');
  await p.click('#signin .go');
  await p.waitForSelector('#signin .okmsg');
  check((await p.textContent('#signin .okmsg')).includes('link'), 'sign-up asks to confirm the email');
  await p.fill('#si-pw', 'wrongpass1');
  await p.click('#signin .go');
  await p.waitForSelector('#signin .errmsg');
  check((await p.textContent('#signin .errmsg')).includes('Wrong'), 'a wrong password is refused');
  await p.fill('#si-pw', 'climbing123');
  await p.click('#signin .go');
  await p.waitForSelector('#signin', { state: 'detached' });
  await p.waitForFunction(() => window.__bc.Store.ready);
  check(await p.evaluate(() => window.__bc.Store.mode) === 'cloud', 'signed in: saving to the cloud');
  check(!(await p.isVisible('#chat')) && !(await p.isVisible('#fab')), 'no guide');
  await p.keyboard.press('Escape'); // first visit opens "How it works"
  if (await p.isVisible('#modal')) await p.click('#sheet [data-x]');

  /* 2. a change is saved */
  const [sid, cid] = await p.evaluate(() => { const s = window.__bc.SK()[0]; return [s.id, s.camps.find(x => !x.d0 && !x.ms && !x.gate).id]; });
  await p.click(`.sk[data-s=${sid}]`);
  check(!(await p.isVisible('#log10')) && await p.isVisible('#did [data-didopen]'), 'no work sessions: "I just did…" instead');
  await p.evaluate(([s, c]) => window.__bc.clearCamp(s, c), [sid, cid]);
  await p.waitForTimeout(1200);
  check(!!db.progress && JSON.stringify(db.progress).includes(sid + '~' + cid), 'cleared camp reaches the database');
  check(await chip() === 'saved', 'chip says saved');
  await p.screenshot({ path: shots + '/2-desktop.png' });

  /* 3. reload: still signed in, same data */
  await p.reload();
  await p.waitForFunction(() => window.__bc && window.__bc.Store.ready);
  check(!(await p.$('#signin')), 'still signed in after reload');
  check(await p.evaluate(([s, c]) => JSON.stringify(window.__bc.P()).includes(s + '~' + c), [sid, cid]), 'progress loaded back');

  /* 3b. a change made on another device arrives, fetched alone */
  db.settings = Object.assign({}, db.settings, { idle: 9 }); dbAt.settings = new Date(Date.now() + 5000).toISOString();
  calls.length = 0;
  await p.evaluate(() => window.dispatchEvent(new Event('online')));
  await p.waitForTimeout(900);
  check(await p.evaluate(() => window.__bc.Store.get('settings').idle) === 9, 'change from another device shows up');
  check(calls.some(c => c === 'GET name,data in.("settings")') && !calls.some(c => c === 'GET name,data'), 'only the changed document is fetched');

  /* 4. offline: kept in the outbox, sent when back */
  down = true;
  const nCamps = await p.evaluate(s => window.__bc.SK().find(x => x.id === s).camps.length, sid);
  await p.click('#did [data-didopen]');
  await p.fill('#did input[name=n]', 'Fixed a bug');
  await p.click('#did [data-didz=M]');
  await p.click('#did .go');
  await p.waitForTimeout(800);
  check(await p.evaluate(([s, n]) => { const k = window.__bc.SK().find(x => x.id === s), c = k.camps.find(c => c.n === 'Fixed a bug'); return k.camps.length === n + 1 && !!c && !c.ms && c.z === 'M' && JSON.stringify(window.__bc.P().done).includes(s + '~' + c.id); }, [sid, nCamps]), '"I just did…" adds a cleared camp (not a milestone)');
  check(await chip() === 'offline', 'offline chip while the change waits');
  const before = JSON.stringify(db.progress);
  down = false;
  await p.evaluate(() => window.dispatchEvent(new Event('online')));
  await p.waitForTimeout(1200);
  check(JSON.stringify(db.progress) !== before && await chip() === 'saved', 'outbox sent once online');

  /* 4b. offline start with a cached copy */
  down = true;
  await p.reload().catch(() => {});
  down = false; // the page itself comes from the local server; only Supabase is "down" for the data
  await p.waitForFunction(() => window.__bc && window.__bc.Store.ready, null, { timeout: 15000 });
  check(await p.evaluate(([s, c]) => JSON.stringify(window.__bc.P()).includes(s + '~' + c), [sid, cid]), 'opens with data after reload');

  /* 5. no showcase in the web app: no upload on a milestone, no wall button */
  const [msid, mcid] = await p.evaluate(() => { for (const s of window.__bc.SK()) { const c = s.camps.find(c => c.ms && !c.gate); if (c) return [s.id, c.id]; } });
  await p.evaluate(([s, c]) => { window.__bc.UI.focus = { t: 'camp', s, c }; window.__bc.UI.sel = s; window.__bc.UI.cardMin = false; window.__bc.renderAll(); }, [msid, mcid]);
  await p.waitForTimeout(300);
  check(!(await p.isVisible('#card [data-a=shup]')) && !(await p.isVisible('#card .show')), 'no showcase on milestones');
  await p.click('#wall');
  check(await p.isVisible('#wv') && !(await p.isVisible('#modal')), 'the picture button opens the wall');
  await p.keyboard.press('Escape');

  /* 5b. new accounts start almost empty; import a route from Claude; overview theme */
  check(await p.evaluate(() => window.__bc.SK().map(s => s.id).join()) !== '', 'has a starter skill');
  await p.click('#gear');
  await p.click('#sheet [data-tab=routes]');
  await p.click('#sheet [data-impopen]');
  await p.fill('#sheet [data-imp=skill]', 'Guitar');
  check((await p.inputValue('#imp-prompt')).includes('Skill or project: Guitar'), 'prompt follows the form');
  check((await p.inputValue('#imp-prompt')).includes('ALREADY DONE'), 'prompt asks what is already done');
  const answer = 'Sure! Here is your route:\n```json\n' + JSON.stringify({ basecamp: 1, skill: 'Guitar', summit: 'Play a full song', icon: 'music', stages: [
    { name: 'Basics', camps: [{ n: 'Hold the guitar', w: 'Posture feels natural', z: 'S', done: true, steps: ['Watch a posture video', 'Practise 10 minutes'] }, { n: 'First chords', w: 'G, C, D clean', z: 'M', steps: [{ t: 'Learn G', d: true }, 'Learn C', 'Learn D'] }], milestone: { n: 'First song', w: 'Play Knockin on Heaven\'s Door', z: 'L', steps: ['Learn the pattern'] } },
    { name: 'Rhythm', camps: [{ n: 'Strumming', w: 'Four patterns', z: 'M' }], milestone: { n: 'Play with a friend', w: 'One full song together', z: 'M' } }] }) + '\n```\nGood luck!';
  await p.fill('#sheet [data-imp=ans]', answer);
  await p.click('#sheet [data-impgo]');
  check((await p.textContent('#sheet .okmsg')).includes('Added 5 camps (2 milestones) and 6 steps to Guitar, 1 already done'), 'answer imported into the draft');
  await p.screenshot({ path: shots + '/3b-import.png' });
  await p.click('#sheet [data-saveroute]');
  await p.waitForTimeout(1200);
  const gs = db.roadmap && db.roadmap.skills.find(x => x.name === 'Guitar');
  check(!!gs && gs.icon === 'music' && gs.camps.length === 5 && gs.camps.filter(c => c.ms).length === 2 && gs.camps[2].stg === 'Basics', 'route saved with stages');
  check(!!gs && !!db.steps && Object.keys(db.steps.by).filter(k => k.startsWith(gs.id + '~')).length === 3, 'imported steps saved');
  check(!!gs && !!db.progress.done[gs.id + '~' + gs.camps[0].id] && !db.progress.done[gs.id + '~' + gs.camps[1].id], 'camp already done is cleared');
  check(!!gs && db.steps.by[gs.id + '~' + gs.camps[1].id][0].d === 1 && db.steps.by[gs.id + '~' + gs.camps[1].id][1].d === 0, 'steps already done are ticked');
  /* share a skill, then import it back as a new skill */
  await p.evaluate(() => { navigator.clipboard.writeText = t => { window.__shared = t; return Promise.resolve(); }; });
  await p.click('#sheet [data-shareskill]');
  const shared = await p.evaluate(() => window.__shared || '');
  check(shared.includes('Basecamp skill: Guitar') && shared.includes('Learn the pattern') && !shared.includes('"done"'), 'share copies stages, camps and steps, not progress');
  await p.click('#sheet [data-impopen]');
  await p.selectOption('#sheet [data-imp=to]', 'new');
  await p.fill('#sheet [data-imp=ans]', shared);
  await p.click('#sheet [data-impgo]');
  check((await p.textContent('#sheet .okmsg')).includes('Added 5 camps (2 milestones) and 6 steps'), 'a shared skill imports as a new skill');
  await p.click('#sheet [data-discard]').catch(() => {});
  await p.click('#sheet [data-tab=general]');
  await p.selectOption('#sheet [data-home]', 'ocean');
  await p.waitForTimeout(600);
  await p.click('#sheet [data-x]');
  await p.click('.sk[data-s=all]').catch(() => {});
  await p.evaluate(() => { window.__bc.UI.sel = 'all'; window.__bc.renderAll(); });
  check(await p.evaluate(() => document.documentElement.dataset.mood) === 'ocean' && db.settings.home === 'ocean', 'overview theme saved');
  await p.screenshot({ path: shots + '/3c-ocean.png' });

  /* 5b. friends: profile, add by code, their mountain behind yours, visit it, climbers setting */
  await p.waitForTimeout(1800);
  check(!!profile && /^[A-Z0-9]{6}$/.test(profile.code) && Array.isArray(profile.summary.skills), 'profile published with a friend code');
  check(!!profile && !JSON.stringify(profile.summary).includes('"camps"') && !JSON.stringify(profile.summary).includes('steps'), 'profile holds no camps or steps');
  check(!!profile && profile.summary.skills.every(k => Array.isArray(k.cs) && k.cs.every(c => typeof c[0] === 'string' && (c[1] === 0 || c[1] === 1))), 'profile shares camp names and done/left, nothing more');
  await p.click('#gear');
  await p.click('#sheet [data-tab=account]');
  check((await p.textContent('#sheet')).includes('Asking to be your friend'), 'incoming request listed');
  await p.fill('#sheet [data-frcode]', 'luka22');
  await p.click('#sheet [data-fradd] button');
  await p.waitForSelector('#sheet .okmsg');
  check((await p.textContent('#sheet .okmsg')).includes('now friends'), 'adding by code accepts');
  check(!!(await p.$('#sheet [data-frvisit=f1]')), 'friend listed with a Visit button');
  await p.click('#sheet [data-x]');
  await p.click('.sk[data-s=all]');
  await p.click('#ctl [data-v=whole]');
  await p.waitForTimeout(900);
  check(!!(await p.$('#back .frmt[data-k="x:fv:f1"]')), "friend's mountain stands behind yours");
  check(!(await p.$('#marks .frm')), 'no friend climbers on your mountain by default');
  await p.evaluate(() => { window.__bc.cam.k *= 2.2; window.__bc.renderAll(); });
  await p.waitForTimeout(300);
  check(!!(await p.$('#marks .frm[data-k="x:fr:f1"]')) && !(await p.$('#back .frmt')), 'zoomed in: they climb your mountain, their mountains step aside');
  await p.click('#ctl [data-v=whole]');
  await p.waitForTimeout(900);
  await p.click('#marks .frp[data-k="x:fv:f1"] .frpill');
  await p.waitForTimeout(600);
  check(await p.evaluate(() => document.body.classList.contains('visiting')), 'clicking it visits their mountain');
  check((await p.textContent('#stats')).includes('3,000') && (await p.textContent('#stats')).includes('Luka is in'), 'their altitude shown');
  check(!(await p.$('#marks [data-k^="camp:"]')) && (await p.textContent('#route')) === '', 'no camps while visiting');
  await p.click('#side [data-vs="0"]');
  await p.waitForTimeout(400);
  check((await p.textContent('#stats')).includes('1,800') && (await p.textContent('#stats')).includes('Blender'), "their skill's mountain");
  await p.screenshot({ path: shots + '/3b-visit.png' });
  await p.click('#visitbar [data-fvexit]');
  await p.waitForTimeout(400);
  check(!(await p.evaluate(() => document.body.classList.contains('visiting'))) && !!(await p.$('#marks [data-k^="camp:"]')), 'back on your own mountain');
  await p.click('#gear');
  await p.click('#sheet [data-tab=account]');
  await p.click('#sheet [data-frc]');
  await p.click('#sheet [data-x]');
  await p.click('#ctl [data-v=whole]');
  await p.waitForTimeout(900);
  check(!!(await p.$('#marks .frm[data-k="x:fr:f1"]')) && db.settings.frc === true, 'setting shows their climbers on your mountain');
  await p.click('#ctl [data-v=near]');
  await p.waitForTimeout(900);
  check(!(await p.$('#back .frmt')) && !(await p.$('#marks .frp')), 'their mountains hidden when zoomed in');

  /* 5b2. lighter screen: no +/- or Atmosphere on the mountain, no help button, atmosphere preview from Settings */
  check(!(await p.isVisible('#ctl [data-v=in]')) && !(await p.isVisible('#atm')) && !(await p.isVisible('#help')), 'no zoom buttons, Atmosphere menu or help button');
  check(!(await p.isVisible('#save span')) && !(await p.isVisible('.sidefoot')), 'Saved is a dot; no rule text under the skills');
  await p.click('#gear');
  await p.click('#sheet [data-tab=general]');
  await p.click('#sheet [data-prevz="2"]');
  await p.waitForTimeout(700);
  check(!(await p.isVisible('#modal')) && (await p.evaluate(() => document.getElementById('atm').value)) === '2', 'zone preview starts from Settings');
  await p.click('#ctl [data-v=near]');
  await p.waitForTimeout(700);
  check((await p.evaluate(() => document.getElementById('atm').value)) === '-1', 'Around me ends the preview');

  /* 6. account tab, sign out */
  await p.click('#gear');
  await p.click('#sheet [data-tab=account]');
  check((await p.textContent('#sheet')).includes('me@test.dev'), 'account tab shows the email');
  check(!(await p.$('#sheet [data-tab=guides]')), 'no Guides tab');
  await p.fill('#acc-pw', 'newsummit99');
  await p.click('[data-pwform] button');
  await p.waitForSelector('#sheet .okmsg');
  check(users['me@test.dev'] === 'newsummit99', 'password changed from the account tab');
  await p.screenshot({ path: shots + '/4-account.png' });
  await p.click('#sheet [data-signout]');
  await Promise.all([p.waitForNavigation(), p.click('#sheet [data-signout]')]);
  await p.waitForSelector('#signin #si-email');
  check(await p.evaluate(() => !localStorage.getItem('basecamp:auth') && !Object.keys(localStorage).some(k => k.startsWith('basecamp:cache:'))), 'sign out clears this device');

  /* 7. phone */
  const ph = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await ph.addInitScript("window.__BC_TEST=1;localStorage.getItem('basecamp:layout') || localStorage.setItem('basecamp:layout','classic')");
  await ph.route(SB + '/**', fake);
  await ph.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const q = await ph.newPage();
  q.on('pageerror', e => errs.push('PAGEERROR phone ' + e.message));
  q.on('console', m => /Content Security Policy/i.test(m.text()) && errs.push('CSP phone ' + m.text().slice(0, 160)));
  await q.goto(URL0);
  await q.screenshot({ path: shots + '/5-phone-signin.png' });
  await q.fill('#si-email', 'me@test.dev'); await q.fill('#si-pw', 'newsummit99'); await q.click('#signin .go');
  await q.waitForSelector('#signin', { state: 'detached' });
  await q.waitForTimeout(800);
  if (await q.isVisible('#modal')) await q.click('#sheet [data-x]');
  await q.click(`.sk[data-s=${sid}]`);
  await q.waitForTimeout(500);
  await q.screenshot({ path: shots + '/6-phone.png', fullPage: true });
  check(!(await q.isVisible('#fab')), 'no guide button on phone');
  check(await q.evaluate(() => document.getElementById('card').classList.contains('min')), 'next-climb card starts minimised');
  await q.click('.tabbar [data-tb=mtn]');
  await q.waitForTimeout(400);
  check(!!(await q.$('.sk[data-s=all][aria-pressed=true]')), 'Mountain tab shows the global mountain');
  check(!(await q.isVisible('#did')) && (await q.isVisible('.tabbar [data-tb=did]')), 'phone: I just did lives in the tab bar only');

  /* 8. full screen first (the default layout): the mountain alone, glass controls on a tap, one sheet at a time */
  const fc2 = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await fc2.route(SB + '/**', fake);
  await fc2.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  await fc2.addInitScript('window.__BC_TEST = 1; window.__BC_DRAWN = 1');
  const f = await fc2.newPage();
  f.on('pageerror', e => errs.push('PAGEERROR full screen ' + e.message));
  f.on('console', m => /Content Security Policy/i.test(m.text()) && errs.push('CSP full screen ' + m.text().slice(0, 160)));
  await f.goto(URL0);
  await f.fill('#si-email', 'me@test.dev'); await f.fill('#si-pw', 'newsummit99'); await f.click('#signin .go');
  await f.waitForSelector('#signin', { state: 'detached' });
  await f.waitForTimeout(1000);
  if (await f.isVisible('#modal')) await f.click('#sheet [data-x]');
  check(await f.evaluate(() => document.body.classList.contains('ff')) && !(await f.isVisible('header.top')) && !(await f.isVisible('.ffdock')) && /\d+m/.test(await f.textContent('#ffmini b')), 'opens on the mountain alone, altitude in the corner');
  check(!(await f.$('#marks [data-k^="camp:"]')), 'no camps at rest');
  await f.mouse.click(195, 230);
  await f.waitForTimeout(400);
  check(await f.isVisible('.ffdock') && (await f.evaluate(() => { const sk = window.__bc.SK(), t = document.querySelector('.ffcap').textContent; return sk.length === 1 ? t.includes(sk[0].name) && window.__bc.UI.sel === sk[0].id : t.includes('Basecamp'); })) && !!(await f.$('#marks [data-k^="camp:"]')), 'a tap shows the glass controls and the camps (one skill: its own mountain is the main one)');
  {
    const r = await f.evaluate(() => ({ n: window.__bc.SK().length, names: window.__bc.SK().map(x => x.name), peaks: document.querySelectorAll('#back .frmt, #r2 .frmt').length }));
    console.log('one-skill friends check', JSON.stringify(r));
    check(r.n !== 1 || r.peaks > 0, "with one skill, friends' mountains still stand behind yours (any skill)");
  }
  check((await f.$$('#marks .ffz line')).length >= 3 && !(await f.$('#marks .ffz .ffzl')), 'zoomed out, the zones show as lines only');
  await f.evaluate(() => { const b = window.__bc; b.cam.k *= 2.2; b.renderAll(); });
  await f.waitForTimeout(200);
  check((await f.$$('#marks .ffz .ffzl')).length >= 2, 'zoomed in, the zones are named on the mountain');
  await f.evaluate(() => document.querySelector('[data-ffd=mtn]').click());
  await f.waitForTimeout(200);
  await f.click('[data-ffd=did]');
  await f.waitForTimeout(300);
  check(await f.isVisible('#ffsheet #did input[name=n]'), 'the + opens I just did in a sheet');
  await f.fill('#ffsheet #did input[name=n]', 'Read the ft_printf man page');
  await f.click('#ffsheet #did .go');
  await f.waitForTimeout(600);
  check(!(await f.isVisible('#ffsheet')) && JSON.stringify(db.roadmap).includes('Read the ft_printf man page'), 'adding it closes the sheet and saves the camp');
  await f.click('[data-ffd=route]');
  await f.waitForTimeout(300);
  check(await f.isVisible('#ffsheet #route') && !(await f.isVisible('#ffsheet #card')) && !(await f.$('#ffsheet [role=tab]')), 'Route opens the full route, no Next camps tab');
  await f.click('[data-ffclose]');
  await f.click('.ffcap');
  await f.waitForTimeout(300);
  const other = await f.evaluate(() => { const b = document.querySelector('#ffsheet #side .sk:not([data-s=all])'); return b ? [b.dataset.s, b.querySelector('b').firstChild.textContent] : null; });
  check(!!other && (await f.isVisible('#ffsheet #side')), 'the skill button lists the mountains');
  await f.click(`#ffsheet #side .sk[data-s="${other[0]}"]`);
  await f.waitForTimeout(400);
  check(!(await f.isVisible('#ffsheet')) && (await f.textContent('.ffcap')).includes(other[1]), 'picking one shows its mountain');
  await f.click('[data-ffd=route]');
  await f.waitForTimeout(300);
  check((await f.$$('#ffsheet #route .camp')).length <= 2 && /See full route/.test(await f.textContent('#ffsheet #route .more')), 'the route shows the camp you are on and the next one, then See full route');
  await f.click('#ffsheet #route [data-open]');
  await f.waitForTimeout(400);
  check(await f.isVisible('#ffsheet #card') && !(await f.$('#ffsheet #card .addstep')) && (await f.isVisible('#ffsheet .ffback')), 'a camp opens its card, with no mini steps and a way back');
  await f.click('#ffsheet .ffback');
  await f.waitForTimeout(300);
  check(await f.isVisible('#ffsheet #route'), 'back to the route');
  await f.click('[data-ffclose]');
  await f.click('[data-ffd=mtn]');
  await f.waitForTimeout(400);
  check((await f.textContent('.ffcap')).includes('Basecamp'), 'Mountain goes back to the global mountain');
  /* the wall: pictures linked to a skill */
  await f.click('[data-ffd=wall]');
  await f.waitForSelector('#wv:not([hidden])');
  const tmp = path.join(require('os').tmpdir(), 'render.png');
  fs.writeFileSync(tmp, PNG);
  const [wfc] = await Promise.all([f.waitForEvent('filechooser'), f.click('#wv [data-wadd]')]);
  await wfc.setFiles(tmp);
  await f.waitForSelector('#wv .wvbig img', { timeout: 8000 }).catch(() => {});
  await f.waitForTimeout(900);
  const wid = db.wall && db.wall.items && db.wall.items[0] && db.wall.items[0].id;
  check(!!wid && !!files[wid] && (await f.$eval('#wv .wvbig img', i => i.complete && i.naturalWidth > 0).catch(() => false)), 'a picture added to the wall is stored and shown');
  const sk2 = await f.$eval('#wv [data-wset]:not([aria-pressed=true])', b => b.dataset.wset).catch(() => '');
  if (sk2) await f.click(`#wv [data-wset="${sk2}"]`);
  await f.fill('#wv .wcap', 'My first render');
  await f.press('#wv .wcap', 'Enter');
  await f.waitForTimeout(700);
  check(!!sk2 && db.wall.items[0].s === sk2 && db.wall.items[0].t === 'My first render', 'its skill and caption are saved');
  await f.click('#wv [data-wback]');
  check((await f.$$('#wv .wit')).length === 1 && (await f.textContent('#wv .wit figcaption')).includes('My first render'), 'the wall lists it with its skill');
  await f.keyboard.press('Escape');
  await f.waitForTimeout(300);
  check(await f.isHidden('#wv'), 'Esc closes the wall');
  await f.keyboard.press('Escape');
  await f.waitForTimeout(1100);
  check(!(await f.isVisible('.ffdock')) && !(await f.$('#marks [data-k^="camp:"]')), 'Esc hides the controls again');
  await f.mouse.click(195, 230);
  await f.waitForTimeout(300);
  {
    const n0 = (await f.$$('#r2 .frmt, #r2 .frq')).length;
    await f.click('[data-ffd=friends]');
    await f.waitForTimeout(500);
    const hid = (await f.getAttribute('[data-ffd=friends]', 'aria-pressed')) === 'false' && !(await f.$('#ffsheet:not([hidden])')) && (await f.$$('#r2 .frmt, #r2 .frq')).length === 0;
    await f.click('[data-ffd=friends]');
    await f.waitForTimeout(500);
    check(n0 > 0 && hid && (await f.$$('#r2 .frmt, #r2 .frq')).length === n0, "the Friends button hides and shows friends' mountains, no window");
  }
  await f.evaluate(() => document.querySelector('[data-ffd=gear]').click());
  await f.click('#sheet [data-tab=account]');
  await f.waitForTimeout(300);
  check(/[A-Z0-9]{6}/.test(await f.textContent('#sheet .frcode')) && !!(await f.$('#sheet [data-frvisit=f1]')) && !!(await f.$('#sheet [data-fradd]')), 'Settings > Account holds the friend code, adding and your friends');
  const mood0 = await f.evaluate(() => document.documentElement.dataset.mood);
  await f.click('#sheet [data-frvisit=f1]');
  await f.waitForTimeout(600);
  check(await f.evaluate(() => document.body.classList.contains('visiting')) && (await f.isHidden('#modal')), 'Visit from Settings goes to their mountain');
  {
    const v = await f.evaluate(() => ({ mood: document.documentElement.dataset.mood, out: !!document.querySelector('#marks .frout, svg .frout'), fvc: document.body.style.getPropertyValue('--fvc'), n: document.querySelectorAll('#ffui .ffvinfo [data-vs]').length }));
    check(v.mood !== mood0 && v.out && !!v.fvc && v.n === 1, "a visit shows their theme, their mountain outlined in their colour and their skill with %");
    check(await f.evaluate(() => !document.querySelector('#ffui [data-vs="-1"]') && document.querySelector('#ffui .ffvinfo [data-vs="0"]').getAttribute('aria-pressed') === 'true' && /Blender/.test(document.querySelector('.ffalt').textContent + document.querySelector('.ffvinfo').textContent)), 'a friend with one skill has one mountain: no "Whole climb", their skill is the mountain');
    await f.evaluate(() => document.querySelector('#ffui .ffvc summary').click());
    await f.waitForTimeout(200);
    check(await f.evaluate(() => /1 done · 2 left/.test(document.querySelector('#ffui .ffvc summary').textContent) && document.querySelector('#ffui .ffvc').open && document.querySelector('#ffui .ffvc li.nx').textContent === 'Modeling' && document.querySelectorAll('#ffui .ffvc li.ok').length === 1), "their camps: what they did and what's left, the next one first");
  }
  await f.evaluate(() => document.querySelector('[data-ffd=mtn]').click());
  await f.waitForTimeout(400);
  check(!(await f.evaluate(() => document.body.classList.contains('visiting'))) && (await f.evaluate(() => document.documentElement.dataset.mood)) === mood0 && !(await f.evaluate(() => document.body.style.getPropertyValue('--fvc'))), 'Mountain brings you home, in your own theme');
  await f.keyboard.press('Escape');
  await f.waitForTimeout(300);
  {
    const k0 = await f.evaluate(() => window.__bc.cam.k);
    await f.evaluate(() => {
      window.__BC_IDLE = 1500;
      const b = window.__bc, svg = document.getElementById('mtn');
      b.cam.k = 3; b.renderAll();
      /* a finger that lands on the mountain and is lifted over a panel */
      svg.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 77, bubbles: true, clientX: 200, clientY: 400, isPrimary: true }));
      document.body.dispatchEvent(new PointerEvent('pointerup', { pointerId: 77, bubbles: true }));
    });
    await f.waitForTimeout(3600);
    check(Math.abs((await f.evaluate(() => window.__bc.cam.k)) / k0 - 1) < 0.02, 'left alone, the view glides back to the middle (even after a finger lifted over a panel)');
    await f.evaluate(() => (window.__BC_IDLE = 0));
  }
  await f.evaluate(() => document.querySelector('[data-ffd=gear]').click());
  check((await f.$$eval('#sheet [data-tab]', x => x.map(e => e.textContent).join(','))) === 'Look,Mountains,Account', 'Settings has three tabs: Look, Mountains, Account');
  await f.click('#sheet [data-tab=account]');
  check(!!(await f.$('#sheet [data-backup]')) && !!(await f.$('#sheet [data-open-how]')) && !!(await f.$('#sheet [data-signout]')), 'Account holds sign-in, your data and help');
  await f.evaluate(() => (window.__mark = 1));
  await Promise.all([f.waitForNavigation(), f.click('#sheet [data-reload]')]);
  await f.waitForTimeout(1200);
  check((await f.evaluate(() => !window.__mark)) && (await f.evaluate(() => document.body.classList.contains('ff'))), 'Settings > Account > Refresh reloads the page');
  await f.evaluate(() => document.querySelector('[data-ffd=gear]').click());
  await f.click('#sheet [data-tab=general]');
  check(!(await f.$('#sheet [data-layout]')), 'no Classic layout choice: full screen is the only layout');

  /* 9. the photo mountain (the default look): a photo per zone, the altimeter, the whole mountain, Look > Drawn */
  {
    const pc = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await pc.route(SB + '/**', fake);
    await pc.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    await pc.addInitScript('window.__BC_TEST = 1');
    const g = await pc.newPage();
    g.on('pageerror', e => errs.push('PAGEERROR photo ' + e.message));
    g.on('console', m => /Content Security Policy/i.test(m.text()) && errs.push('CSP photo ' + m.text().slice(0, 160)));
    await g.goto(URL0);
    if (await g.isVisible('#si-email')) {
      await g.fill('#si-email', 'me@test.dev'); await g.fill('#si-pw', 'newsummit99'); await g.click('#signin .go');
      await g.waitForSelector('#signin', { state: 'detached' });
    }
    await g.waitForTimeout(1500);
    if (await g.isVisible('#modal')) await g.click('#sheet [data-x]');
    const st = () => g.evaluate(() => ({ on: document.body.classList.contains('photo'), img: (document.querySelector('#photo .phbg') || {}).naturalWidth || 0, meter: !!document.querySelector('#photo .phmeter .me'), whole: !!document.querySelector('#photo .phsvg path'), card: (document.querySelector('#photo .phcard b') || {}).textContent || '' }));
    let s0 = await st();
    const restHidden = await g.evaluate(() => ['.phmeter'].every(q => getComputedStyle(document.querySelector('#photo ' + q)).opacity === '0'));
    check(s0.on && s0.img > 0 && s0.meter && restHidden, 'photo look by default: at rest only the photo of your zone shows');
    await g.mouse.click(150, 400);
    await g.waitForTimeout(500);
    check(await g.evaluate(() => document.body.classList.contains('ffon') && getComputedStyle(document.querySelector('#photo .phmeter')).opacity === '1'), 'a tap shows the altimeter with the controls');
    {
      const nf = await g.$$eval('#photo .phfm', x => x.length);
      await g.evaluate(() => document.querySelector('[data-ffd=friends]').click());
      await g.waitForTimeout(300);
      const hid = await g.$$eval('#photo .phfm', x => x.length);
      await g.evaluate(() => document.querySelector('[data-ffd=friends]').click());
      await g.waitForTimeout(300);
      check(nf > 0 && hid === 0 && (await g.$$eval('#photo .phfm', x => x.length)) === nf, "photo view: friends beside the altimeter, and the Friends button hides and shows them");
      if (await g.$('#photo .phnext')) {
        await g.click('#photo .phnext');
        await g.waitForTimeout(400);
        check(await g.evaluate(() => !document.getElementById('ffsheet').hidden && !!document.querySelector('#ffsheet #card h3, #ffsheet #card b, #ffsheet #card')), 'photo view: the next camp opens its card');
        await g.evaluate(() => document.querySelector('[data-ffclose]').click());
        await g.waitForTimeout(300);
      }
    }
    /* back to the shared mountain (opening a camp chose its skill) */
    await g.evaluate(() => document.querySelector('[data-ffd=mtn]').click());
    await g.waitForTimeout(400);
    await g.click('#photo .phmeter', { position: { x: 20, y: 30 } });
    await g.waitForTimeout(400);
    s0 = await st();
    check(s0.whole && /You are in the/.test(s0.card) && (await g.$$('#photo [data-phz]')).length === 5, 'the whole mountain: a route to the summit with the 5 zones marked');
    await g.evaluate(() => document.querySelector('#photo [data-phz="2"]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
    await g.waitForTimeout(300);
    s0 = await st();
    check(/Glacier/.test(s0.card) && !!(await g.$('#photo .phlk')), 'tapping a zone shows it, with what is left to climb');
    {
      const fv = await g.$('#photo .phfr');
      check(!!fv && !!(await g.$('#photo [data-phk^="camp:"]')), 'whole mountain: your next camps and your friends are on the route');
    }
    await g.evaluate(() => document.querySelector('#photo [data-phz="0"]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
    await g.waitForTimeout(200);
    await g.click('#photo .phgo');
    await g.waitForTimeout(400);
    s0 = await st();
    check(s0.img > 0 && !s0.whole, 'Open goes back to the photo of the zone');
    await g.evaluate(() => document.querySelector('[data-ffd=gear]').click());
    await g.waitForTimeout(300);
    await g.click('#sheet [data-phm=ama]');
    await g.waitForTimeout(300);
    check((await g.evaluate(() => window.__bc.Store.get('settings').phm)) === 'ama' && !!(await g.$('#sheet [data-phm=ama][aria-pressed=true]')), 'Look: choose the whole mountain photo');
    await g.click('#sheet [data-ph=drawn]');
    await g.waitForTimeout(400);
    check(!(await g.evaluate(() => document.body.classList.contains('photo'))) && !(await g.$('#sheet [data-phm]')), 'Look: Drawn brings the illustrated mountain back');
    await g.click('#sheet [data-ph=photo]');
    await g.waitForTimeout(400);
    check(await g.evaluate(() => document.body.classList.contains('photo')), 'Look: Photo again');
    await pc.close();
  }

  /* 12. between friends: cheers, stickers on walls, public link */
  {
    social.on = true;
    social.cheers = [{ id: 'f1', name: 'Luka <i>', at: '2026-12-23T10:00:00Z' }];
    const keep = friends;
    friends = [{ id: 'f1', name: 'Luka', status: 'accepted', dir: 'in', summary: { alt: 3000, sum: 10000, last: Date.now(), skills: [{ n: 'Blender', i: 'orbit', c: '#f5a524', p: 60, a: 1800, t: 3000 }] } }];
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await c.route(SB + '/**', fake);
    await c.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    await c.addInitScript('window.__BC_TEST = 1');
    const g = await c.newPage();
    g.setDefaultTimeout(8000);
    g.on('pageerror', e => errs.push('PAGEERROR social ' + e.message));
    g.on('console', m => /Content Security Policy/i.test(m.text()) && errs.push('CSP social ' + m.text().slice(0, 160)));
    const shot = async (q, n) => { if (process.env.BC_SHOTS) await q.screenshot({ path: process.env.BC_SHOTS + '/' + n + '.png' }); };
    await g.goto(URL0);
    await g.fill('#si-email', 'me@test.dev'); await g.fill('#si-pw', 'newsummit99'); await g.click('#signin .go');
    await g.waitForSelector('.fworks', { state: 'attached' });
    check((await g.textContent('#toasts')).includes('Luka <i> cheered you on'), 'a cheer: fireworks and who sent it');
    await g.waitForTimeout(500);
    await shot(g, 'cheer');
    const ds = s => g.evaluate(x => document.querySelector(x).click(), s);
    await ds('[data-ffd=gear]');
    await g.click('#sheet [data-tab=account]');
    check(!(await g.isChecked('[data-soc=wall]')) && !!(await g.$('[data-soclink=""][aria-pressed=true]')), 'the wall and the public link are off at first');
    await g.click('[data-soclink="1"]');
    await g.waitForSelector('[data-soccopy]');
    check(/^[A-Za-z0-9]{22}$/.test(social.link.token) && !social.link.name && !social.link.camps, 'public link: on, without name or camps');
    await g.locator('[data-soc=name]').scrollIntoViewIfNeeded();
    await shot(g, 'link');
    const pub = await c.newPage();
    pub.on('pageerror', e => errs.push('PAGEERROR public ' + e.message));
    pub.on('console', m => /Content Security Policy/i.test(m.text()) && errs.push('CSP public ' + m.text().slice(0, 200)));
    await pub.goto(URL0 + 'm/?' + social.link.token);
    await pub.waitForSelector('.k');
    check((await pub.textContent('#alt')) === '3,000 m' && !(await pub.$('details')) && !/Me/.test(await pub.textContent('#who')), 'the public page shows heights only');
    await g.click('[data-soc=name]');
    await g.waitForTimeout(300);
    await g.click('[data-soc=camps]');
    await g.waitForTimeout(300);
    await pub.reload();
    await pub.waitForSelector('.k details');
    check((await pub.textContent('#who')) === "Me <b>'s mountain", 'then the name and camps, as plain text');
    await shot(pub, 'public');
    await g.click('[data-soclink=""]');
    await g.waitForTimeout(300);
    await pub.reload();
    await pub.waitForFunction(() => /turned off/.test(document.getElementById('who').textContent));
    check(social.link === null, 'turned off, the link shows nothing');
    await g.click('[data-soc=wall]');
    await g.waitForTimeout(1200);
    check(db.settings.wsh === 'on', 'sharing the wall is a choice');
    await g.click('[data-frvisit=f1]');
    await g.waitForTimeout(500);
    await g.mouse.click(195, 560);
    await g.waitForSelector('.socv [data-soccheer]', { state: 'visible' });
    await g.waitForTimeout(500);
    await shot(g, 'visit');
    await ds('[data-soccheer]');
    await g.waitForTimeout(300);
    check(social.sent === 'f1' && !!(await g.$('[data-soccheer][disabled]')), 'cheering a friend, once');
    await ds('[data-socwall]');
    await g.waitForSelector('#fwall .wit');
    check((await g.$$('#fwall .wit')).length === 1, "a friend's wall: only pictures from their own folder");
    await g.click('#fwall .wit button');
    await g.click('[data-socst=fire]');
    await g.waitForTimeout(200);
    check(social.react.mark === 'fire' && !!(await g.$('[data-socst=fire][aria-pressed=true]')), 'one sticker on a picture');
    await shot(g, 'sticker');
    await g.click('[data-socst=fire]');
    await g.waitForTimeout(200);
    check(social.react.mark === null, 'tapped again, it comes off');
    await c.close();
    friends = keep;
    social.on = false;
  }

  /* 13. 42 projects clear themselves, and the Discord status of the computer apps */
  {
    const keep = db.roadmap, keepP = db.progress;
    db.roadmap = { seed: (keep && keep.seed) || 1, skills: [{ id: 'q42', name: '42', icon: '42', col: '#13b8b8', theme: 'alpine', summit: 'Core', camps: [
      { id: 'a', n: 'Libft', w: 'x', z: 'M' }, { id: 'b', n: 'get_next_line', w: 'x', z: 'S' }, { id: 'c', n: 'Python Modules 00 to 02', w: 'x', z: 'S' }, { id: 'd', n: 'push_swap', w: 'x', z: 'M' }] }] };
    dbAt.roadmap = new Date().toISOString();
    intra.on = true;
    const now = new Date().toISOString();
    intra.done = [{ n: 'Libft', at: Date.parse('2026-01-01') }, { n: 'Get Next Line', at: Date.now() }, { n: 'Python Module 00', at: Date.now() }, { n: 'Python Module 01', at: Date.now() }];
    const c = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
    await c.route(SB + '/**', fake);
    await c.route(/fonts\.(googleapis|gstatic)\.com|api\.github\.com/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await c.addInitScript(() => {
      window.__BC_TEST = 1;
      window.__pres = [];
      window.basecampDesktop = { platform: 'linux', presence: a => window.__pres.push(a) };
    });
    const g = await c.newPage();
    g.setDefaultTimeout(9000);
    g.on('pageerror', e => errs.push('PAGEERROR 42 ' + e.message));
    await g.goto(URL0 + '?intra=ok');
    await g.fill('#si-email', 'me@test.dev'); await g.fill('#si-pw', 'newsummit99'); await g.click('#signin .go');
    await g.waitForSelector('#signin', { state: 'detached' });
    const done = () => g.evaluate(() => Object.keys(window.__bc.P().done).filter(k => k.startsWith('q42~')).sort().join());
    await g.waitForFunction(() => window.__bc.P().done['q42~b'], null, { timeout: 15000 });
    check((await done()) === 'q42~a,q42~b', '42: validated projects clear their camps, unfinished ones do not');
    check(await g.evaluate(() => { const p = window.__bc.P(); return p.done['q42~a'].t === 0 && p.done['q42~b'].t > 0; }), '42: an old project counts as done before, a new one as a climb');
    check(!/intra/.test(g.url()), '42: the address is clean again');
    check((await g.evaluate(() => window.__pres.length)) === 0, 'discord: nothing is sent while it is off');
    await g.evaluate(() => { const a = document.getElementById('arrive'); if (a) a.remove(); document.querySelector('[data-ffd=gear]').click(); });
    await g.click('[data-dsk=on]');
    check(/^Climbing /.test(await g.evaluate(() => window.__pres[0].details)), 'discord: turned on, it shows the next camp');
    await g.click('[data-dsk=""]');
    check((await g.evaluate(() => window.__pres[1])) === null, 'discord: turned off, it goes away');
    await g.click('#sheet [data-tab=account]');
    check((await g.textContent('#sheet')).includes('Connected as tester'), '42: Settings shows the connected account');
    await g.click('[data-ft=off]');
    await g.waitForSelector('[data-ft=start]');
    check(intra.login === null, '42: it can be disconnected');
    await c.close();
    intra.on = false;
    db.roadmap = keep; db.progress = keepP;
    if (!keep) delete db.roadmap;
    dbAt.roadmap = dbAt.progress = now;
  }

  /* 11. the Android app's page side (web/android.js), with a pretend phone */
  {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await c.route(SB + '/**', fake);
    await c.route(/fonts\.(googleapis|gstatic)\.com|api\.github\.com/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await c.addInitScript(() => {
      window.__BC_TEST = 1;
      const calls = (window.__calls = []);
      window.__go = { go: 'did' };
      window.Capacitor = {
        isNativePlatform: () => true,
        PluginHeaders: [{ name: 'Basecamp' }],
        nativePromise: async (p, m, o) => {
          calls.push([m, JSON.parse(JSON.stringify(o))]);
          if (m === 'take') { const g = window.__go; window.__go = { go: '' }; return g; }
          return m === 'askNotify' ? { ok: window.__allow !== false } : m === 'listen' ? { text: 'zzqx for 3 hours' } : m === 'pick' ? { image: '' } : {};
        },
      };
    });
    const g = await c.newPage();
    g.setDefaultTimeout(8000);
    g.on('pageerror', e => errs.push('PAGEERROR android ' + e.message));
    await g.goto(URL0);
    await g.waitForTimeout(1800);
    check(!(await g.evaluate(() => window.__calls.some(x => x[0] === 'take'))), 'android: a shortcut waits until you are signed in');
    await g.fill('#si-email', 'me@test.dev'); await g.fill('#si-pw', 'newsummit99'); await g.click('#signin .go');
    await g.waitForSelector('#signin', { state: 'detached' });
    await g.waitForFunction(() => window.__calls.some(x => x[0] === 'take'));
    await g.waitForTimeout(400);
    check(await g.isVisible('#did input[name=n]'), 'android: the shortcut opens "I just did…"');
    const last = () => g.evaluate(() => { const l = window.__calls.filter(x => x[0] === 'sync'); return l[l.length - 1][1]; });
    let st = await last();
    check(st.alt >= 0 && st.zn && st.skills.length > 0 && !st.remind && !st.icon && !st.live, 'android: the phone gets the height and camps, every switch off at first');
    await g.click('[data-didmic]');
    await g.waitForTimeout(300);
    check((await g.inputValue('#did input[name=n]')) === 'zzqx for 3 hours' && !!(await g.$('[data-didz=M][aria-pressed=true]')), 'android: dictation fills the line');
    const go = x => g.evaluate(v => { window.__go = v; window.dispatchEvent(new Event('basecampgo')); }, x);
    const px = await g.evaluate(() => { const k = document.createElement('canvas'); k.width = k.height = 40; return k.toDataURL('image/jpeg').split(',')[1]; });
    await go({ go: 'share', image: px });
    await g.waitForSelector('#wv .wvbig img');
    check((await g.$$('#wv [data-wset]')).length > 0, 'android: a shared picture lands on the wall, ready to pick its skill');
    await g.waitForTimeout(800);
    await go({ go: 'camp' });
    await g.waitForTimeout(400);
    check(!(await g.isVisible('#wv')) && (await g.evaluate(() => document.getElementById('ffsheet').dataset.k)) === 'next', "android: today's camp opens its card");
    await g.evaluate(() => { document.querySelector('[data-ffclose]').click(); document.querySelector('[data-ffd=gear]').click(); });
    await g.evaluate(() => { window.__allow = false; });
    await g.click('[data-and=remind][data-on="1"]');
    await g.waitForTimeout(200);
    check(!(await last()).remind, 'android: no reminder when notifications are refused');
    await g.evaluate(() => { window.__allow = true; });
    await g.click('[data-and=remind][data-on="1"]');
    await g.waitForTimeout(200);
    await g.click('[data-and=live][data-on=week]');
    await g.waitForTimeout(200);
    await g.click('[data-and=goal][data-on="50"]');
    st = await last();
    check(st.remind === true && st.live.k === 'week' && st.live.goal === 250 && Array.isArray(st.live.days), 'android: reminder and weekly line reach the phone');
    await g.click('[data-and=live][data-on=date]');
    await g.waitForTimeout(200);
    await g.fill('[data-andf=name]', 'Exam');
    await g.fill('[data-andf=day]', '2099-06-01');
    await g.dispatchEvent('[data-andf=day]', 'change');
    await g.waitForTimeout(200);
    st = await last();
    check(st.live.k === 'date' && st.live.n === 'Exam' && st.live.at > Date.now(), 'android: a date to count down to');
    if (process.env.BC_SHOT) { await g.locator('[data-and=live]').first().scrollIntoViewIfNeeded(); await g.screenshot({ path: process.env.BC_SHOT }); }
    await c.close();
  }

  /* 10. December 2026: hold to plant, tree, order, search, guess, your climb, replay, light, own photo, swipe, QR, wide */
  {
    const open = async (w, h, mob, hour, q) => {
      const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mob, hasTouch: mob, serviceWorkers: 'block' });
      await c.route(SB + '/**', fake);
      await c.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
      await c.addInitScript(`window.__BC_TEST = 1; window.__BC_HOUR = ${hour}`);
      const g = await c.newPage();
      g.setDefaultTimeout(8000);
      g.on('pageerror', e => errs.push('PAGEERROR dec ' + e.message));
      g.on('console', m => /Content Security Policy/i.test(m.text()) && errs.push('CSP dec ' + m.text().slice(0, 160)));
      await g.goto(URL0 + (q || ''));
      await g.fill('#si-email', 'me@test.dev'); await g.fill('#si-pw', 'newsummit99'); await g.click('#signin .go');
      await g.waitForSelector('#signin', { state: 'detached' });
      await g.waitForTimeout(1300);
      return g;
    };
    const ds = (g, s) => g.evaluate(x => document.querySelector(x).click(), s),
      doneN = g => g.evaluate(() => Object.keys(window.__bc.P().done).length);
    const g = await open(390, 844, true, 13);
    if (await g.isVisible('#modal')) await g.click('#sheet [data-x]');
    const gid = await g.evaluate(() => window.__bc.SK().find(s => s.camps.filter(c => !window.__bc.P().done[s.id + '~' + c.id]).length > 2).id);
    check(!(await g.$('#ptcoin')) && !!db.settings.pt, 'patches: what was already earned is given quietly');
    await g.mouse.click(150, 400);
    await g.waitForTimeout(400);
    await g.click('.ffcap');
    await g.click(`#side [data-s="${gid}"]`);
    await g.waitForTimeout(400);
    await ds(g, '[data-ffd=route]');
    await ds(g, '#route .more');
    check((await g.$$('#route .rgrip')).length > 1, 'full route: camps ahead can be moved');
    const ids = () => g.evaluate(s => window.__bc.SK().find(x => x.id === s).camps.map(c => c.id).join(), gid);
    const o0 = await ids();
    await g.focus('#route .rgrip');
    await g.keyboard.press('ArrowDown');
    await g.waitForTimeout(300);
    check((await ids()) !== o0, 'moving a camp changes the order');
    await g.click('.toast button');
    await g.waitForTimeout(300);
    check((await ids()) === o0, 'and Undo puts it back');
    {
      /* the same with a finger */
      const [a, z] = await g.$$eval('#route .rgrip', x => x.slice(0, 2).map(e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
      await g.mouse.move(a[0], a[1]); await g.mouse.down(); await g.mouse.move(z[0], z[1], { steps: 4 }); await g.mouse.move(z[0], z[1] + 14); await g.mouse.up();
      await g.waitForTimeout(300);
      check((await ids()) !== o0, 'dragging a camp below another moves it');
      await ds(g, '.toast button');
      await g.waitForTimeout(300);
    }
    await g.click('[data-tree="1"]');
    check((await g.$$('#route .tn')).length === o0.split(',').length, 'the tree shows every camp');
    await g.click('[data-tree="0"]');
    await ds(g, '#route .chk[aria-pressed=false] ~ [data-open]');
    await g.waitForTimeout(400);
    let n0 = await doneN(g);
    const hold = async ms => {
      const r = await (await g.$('.cchold')).boundingBox();
      await g.mouse.move(r.x + 60, r.y + 20); await g.mouse.down(); await g.waitForTimeout(ms); await g.mouse.up(); await g.waitForTimeout(250);
    };
    await hold(150);
    check((await doneN(g)) === n0 && (await g.isVisible('.cchold')), 'a short tap does not clear a camp');
    await ds(g, '.ccmore summary');
    await g.fill('[data-tmset]', '2026-01-05');
    await g.dispatchEvent('[data-tmset]', 'change');
    await g.waitForTimeout(900);
    check(!!db.times && Object.keys(db.times.by).length === 1 && /Since 5 Jan/.test(await g.textContent('.cctd')), 'the start date of a camp is kept');
    await hold(1000);
    check((await doneN(g)) === n0 + 1, 'holding the button clears it');
    await g.waitForTimeout(700);
    if (await g.$('#arrive')) { await g.keyboard.press('Escape'); await g.waitForTimeout(700); }
    if (await g.$('#ptcoin')) { await g.click('#ptcoin'); await g.waitForTimeout(500); }
    /* one line, guessed */
    const open1 = await g.evaluate(() => { const b = window.__bc, p = b.P(); for (const s of b.SK()) for (const c of s.camps) if (!p.done[s.id + '~' + c.id] && !c.gate && c.n.length > 7) return [s.id, c.id, c.n]; });
    await ds(g, '[data-ffclose]').catch(() => {});
    await g.waitForTimeout(200);
    await ds(g, '[data-ffd=did]');
    await g.fill('#did input[name=n]', 'I just finished ' + open1[2].toLowerCase());
    check((await g.textContent('.didhit')).includes(open1[2]) && /Clear it/.test(await g.textContent('.didplan .go')), 'the + recognises a camp already on the route');
    await g.fill('#did input[name=n]', 'zzqx for 3 hours');
    check(!(await g.$('.didhit')) && !!(await g.$('[data-didz=M][aria-pressed=true]')), 'a new thing: the size is guessed from the time spent');
    await g.click('[data-didx]');
    await g.waitForTimeout(300);
    /* search, your climb, replay */
    await g.keyboard.press('/');
    await g.waitForTimeout(200);
    await g.fill('#find input', open1[2].slice(0, 6));
    check((await g.textContent('.fres')).includes(open1[2]), 'search finds a camp');
    await g.click('[data-ffclose]');
    await ds(g, '.ffalt');
    check(!!(await g.$('#you .youp .ln')), 'your altitude opens the profile');
    await g.click('[data-youtab=days]');
    check((await g.$$('#you [data-day]')).length > 100, 'days: a square per day');
    await g.click('[data-youtab=patches]');
    check((await g.$$('#you .ptc:not(.off)')).length > 0 && (await g.$$('#you .ptc.off')).length > 0, 'patches: won and still to win');
    await g.click('[data-youplay]');
    await g.waitForTimeout(900);
    check(await g.evaluate(() => { const c = document.querySelector('#replay canvas'); return c.width >= 700 && c.getContext('2d').getImageData(100, c.height / 2, 1, 1).data[3] === 255; }), 'the replay draws the climb');
    await g.click('[data-rpx]');
    /* swipe to the next mountain */
    const s1 = await g.evaluate(() => window.__bc.UI.sel);
    await g.evaluate(() => {
      const f = (t, x) => document.querySelector('#photo .phshade').parentNode.dispatchEvent(new PointerEvent(t, { bubbles: true, isPrimary: true, pointerId: 5, pointerType: 'touch', clientX: x, clientY: 420 }));
      f('pointerdown', 300); f('pointerup', 120);
    });
    check((await g.evaluate(() => window.__bc.UI.sel)) !== s1, 'a swipe goes to the next mountain');
    /* a finger moves the photo and the panels (web/tour.js, web/motion.js) */
    {
      const cdp = await g.context().newCDPSession(g);
      const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      const drag = async (x, y, dx, dy, rest) => {
        await touch('touchStart', x, y);
        for (let i = 1; i <= 8; i++) { await touch('touchMove', x + (dx * i) / 8, y + (dy * i) / 8); await g.waitForTimeout(12); }
        await g.waitForTimeout(rest);
      };
      const sel = () => g.evaluate(() => window.__bc.UI.sel);
      const s2 = await sel();
      await drag(300, 420, -120, 0, 120);
      const under = await g.evaluate(() => [new DOMMatrix(getComputedStyle(document.getElementById('photo')).transform).m41, !!document.querySelector('.phpeek .phmeter')]);
      check(under[0] < -90 && under[0] > -121 && under[1], 'the photo follows the finger, with the next mountain beside it');
      await touch('touchEnd');
      await g.waitForTimeout(900);
      check((await sel()) === s2 && !(await g.$('.phpeek')), 'let go early: it comes back');
      await drag(340, 420, -260, 0, 120);
      await touch('touchEnd');
      await g.waitForTimeout(900);
      check((await sel()) !== s2 && !(await g.$('.phpeek')) && !!(await g.$('#photo .phmeter')), 'past half the screen: it goes there');
      await drag(60, 420, 260, 0, 120);
      await touch('touchEnd');
      await g.waitForTimeout(900);
      check((await sel()) === s2, 'and back the other way');
      await ds(g, '[data-ffd=route]');
      await g.waitForTimeout(500);
      const hb = await (await g.$('#ffhead')).boundingBox();
      await drag(hb.x + 150, hb.y + 14, 0, 50, 120);
      const y1 = (await (await g.$('#ffhead')).boundingBox()).y;
      await touch('touchEnd');
      await g.waitForTimeout(700);
      check(y1 > hb.y + 30 && Math.abs((await (await g.$('#ffhead')).boundingBox()).y - hb.y) < 2, 'a small pull moves the panel, and it comes back');
      await drag(hb.x + 150, hb.y + 14, 0, 320, 120);
      await touch('touchEnd');
      await g.waitForTimeout(900);
      check(await g.isHidden('#ffsheet'), 'pulled down, the panel closes');
    }
    /* own photo: pick, draw, saved as this mountain's photo */
    await ds(g, '[data-ffd=gear]');
    await g.click('#sheet [data-tab=general]');
    const pick = path.join(require('os').tmpdir(), 'mount.png');
    fs.writeFileSync(pick, PNG);
    const [fc] = await Promise.all([g.waitForEvent('filechooser'), ds(g, '#sheet [data-ownadd]')]);
    await fc.setFiles(pick);
    await g.waitForSelector('#ownp .ownsvg');
    const r = await (await g.$('#ownp .ownsvg')).boundingBox();
    await g.mouse.move(r.x + 60, r.y + r.height * 0.6); await g.mouse.down(); await g.mouse.move(r.x + 150, r.y + r.height * 0.5, { steps: 6 }); await g.mouse.move(r.x + 200, r.y + r.height * 0.4, { steps: 6 }); await g.mouse.up();
    await g.click('[data-ownsave]');
    await g.waitForTimeout(1200);
    check((db.settings.own || []).length === 1 && db.settings.own[0].path.length === 14 && (await g.evaluate(() => !!document.querySelector('#photo .phbgs image[href*="showcase"]') || !!document.querySelector('#photo .phbgs image[href^="blob:"]'))), 'your own photo with the path you drew');
    await ds(g, '[data-ffd=gear]');
    await ds(g, '#sheet [data-big="1"]');
    check(await g.evaluate(() => document.documentElement.classList.contains('big')), 'A+ makes the text bigger');
    await g.context().close();
    /* night on a computer, opened from a friend's QR code */
    const w = await open(1440, 900, false, 23, '?f=LUKA22');
    check(await w.evaluate(() => document.body.dataset.sky === 'night' && document.body.classList.contains('bivouac') && !!document.querySelector('.phstars circle')), 'at 23:00: stars and the night camp');
    await w.waitForTimeout(1500);
    check((await w.inputValue('#sheet [data-frcode]').catch(() => '')) === 'LUKA22' && !(await w.evaluate(() => location.search)), "a friend's QR code fills in their code");
    await w.click('#sheet [data-qr]');
    check(!!(await w.$('.qr path')), 'your own code as a QR code');
    await w.click('#sheet [data-x]');
    await w.mouse.click(800, 350);
    await w.waitForTimeout(400);
    check(await w.evaluate(() => { const r = document.getElementById('ffsheet').getBoundingClientRect(); return r.left < 40 && r.width < 450 && getComputedStyle(document.querySelector('#ffsheet #route')).display === 'block'; }), 'a wide screen opens the route at the left');
    check(await w.evaluate(() => /-xl\.jpg$/.test(document.querySelector('#photo .phbg').src) || /summit/.test(document.querySelector('#photo .phbg').src)), 'and shows the detailed photo');
    await w.context().close();
  }

  console.log('ERRORS:', errs.join('\n') || 'none');
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
})().catch(e => { console.log('ERR', e); process.exit(1); });
