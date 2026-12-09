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
    friends = [{ id: 'f1', name: 'Luka', status: 'accepted', dir: 'in', summary: { alt: 3000, sum: 10000, last: Date.now(), skills: [{ n: 'Blender', i: 'orbit', c: '#f5a524', p: 60, a: 1800, t: 3000 }] } }];
    return json(200, 'accepted');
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
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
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

  /* 5. showcase upload on a milestone */
  const [msid, mcid] = await p.evaluate(() => { for (const s of window.__bc.SK()) { const c = s.camps.find(c => c.ms && !c.gate); if (c) return [s.id, c.id]; } });
  await p.waitForFunction(() => document.querySelector('#shfile'));
  const tmp = path.join(require('os').tmpdir(), 'render.png');
  fs.writeFileSync(tmp, PNG);
  await p.evaluate(([s, c]) => { window.__bc.UI.focus = { t: 'camp', s, c }; window.__bc.UI.sel = s; window.__bc.UI.cardMin = false; window.__bc.renderAll(); }, [msid, mcid]);
  await p.waitForSelector('#card [data-a=shup]', { timeout: 5000 }).catch(() => {});
  check(!!(await p.$('#card [data-a=shup]')), 'upload button offered');
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#card [data-a=shup]')]);
  await fc.setFiles(tmp);
  await p.waitForTimeout(1500);
  const up = Object.keys(files)[0];
  check(!!up && up.startsWith(UID + '/') && up.endsWith('.png'), 'file stored under the user folder');
  check(!!db.showcase && JSON.stringify(db.showcase).includes(up), 'showcase document points at it');
  const src = await p.$eval('#card img.shm', i => i.src).catch(() => '');
  check(src.startsWith(SB + '/storage/v1/object/public/showcase/'), 'picture shown from storage');
  check(await p.$eval('#card img.shm', i => i.complete && i.naturalWidth > 0).catch(() => false), 'picture loads');
  await p.screenshot({ path: shots + '/3-showcase.png' });
  await p.click('#wall');
  await p.waitForSelector('#sheet .wall2');
  check((await p.$$('#sheet .wc')).length === 1 && (await p.textContent('#sheet .whero')).includes('1piece'), 'wall shows the piece');
  check(await p.evaluate(() => [...document.querySelectorAll('#sheet [data-wopen]')].every(b => window.__bc.P().done[b.dataset.s + '~' + b.dataset.c])), 'wall offers only cleared milestones');
  await p.click('#sheet .wc .wcm');
  await p.waitForSelector('#sheet .wbig');
  check(true, 'piece opens full size');
  await p.click('#sheet [data-x]');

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
  await p.click('#gear');
  await p.click('#sheet [data-tab=friends]');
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
  await p.click('#sheet [data-tab=friends]');
  await p.click('#sheet [data-frc]');
  await p.click('#sheet [data-x]');
  await p.click('#ctl [data-v=whole]');
  await p.waitForTimeout(900);
  check(!!(await p.$('#marks .frm[data-k="x:fr:f1"]')) && db.settings.frc === true, 'setting shows their climbers on your mountain');
  await p.click('#ctl [data-v=near]');
  await p.waitForTimeout(900);
  check(!(await p.$('#marks .frm')) && !(await p.$('#back .frmt')) && !(await p.$('#marks .frp')), 'friends hidden when zoomed in');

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

  /* 5c. full screen mountain: only the route and you, small altitude text, Esc leaves */
  await p.click('#ctl [data-fs]');
  await p.waitForTimeout(900);
  check(await p.evaluate(() => document.body.classList.contains('fs')) && (await p.isVisible('#fsbar')) && !(await p.isVisible('#ctl')) && (await p.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return r.top <= 0 && r.left <= 0 && r.width >= innerWidth && r.height >= innerHeight; })), 'full screen shows only the mountain');
  check(!(await p.$('#marks [data-k^="camp:"]')) && !(await p.$('#marks .frm')) && !(await p.$('#back .frmt')) && !!(await p.$('#marks [data-k=me]')), 'full screen: no camps or friends, you are shown');
  check(/\d m · /.test(await p.textContent('#fsbar .fsalt')), 'full screen: altitude in the corner');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(500);
  check(!(await p.evaluate(() => document.body.classList.contains('fs'))) && (await p.isVisible('#ctl')) && !!(await p.$('#marks [data-k^="camp:"]')), 'Esc leaves full screen');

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
  await ph.route(SB + '/**', fake);
  await ph.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const q = await ph.newPage();
  q.on('pageerror', e => errs.push('PAGEERROR phone ' + e.message));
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

  console.log('ERRORS:', errs.join('\n') || 'none');
  await b.close();
  srv.close();
  process.exit(errs.length ? 1 : 0);
})().catch(e => { console.log('ERR', e); process.exit(1); });
