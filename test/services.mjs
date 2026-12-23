/* node test/services.mjs: the 42 edge function against a pretend 42 and Supabase, and the Discord status against a pretend Discord. */
import { handle } from '../supabase/functions/intra/handle.js';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
let bad = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) bad = 1; };
const ME = '11111111-2222-3333-4444-555555555555', env = { SUPABASE_URL: 'https://sb', SUPABASE_SERVICE_ROLE_KEY: 'srk', FT_UID: 'u42', FT_SECRET: 's3cret' };
let row = null, seen = [];
const R = (b, s = 200) => new Response(JSON.stringify(b), { status: s });
const web = async (u, o = {}) => {
  u = String(u); seen.push([u, o]);
  if (u === 'https://sb/auth/v1/user') return o.headers.Authorization === 'Bearer good' ? R({ id: ME }) : R({}, 401);
  if (u.startsWith('https://sb/rest/v1/ft_logins')) {
    if (o.headers.Authorization !== 'Bearer srk') return R({}, 401);
    if (o.method === 'POST') { row = JSON.parse(o.body)[0]; return new Response(null, { status: 201 }); }
    if (o.method === 'DELETE') { row = null; return new Response(null, { status: 204 }); }
    return R(row && u.includes('eq.' + ME) ? [row] : []);
  }
  if (u.endsWith('/oauth/token')) { const b = JSON.parse(o.body); return b.client_secret === 's3cret' && (b.code === 'okcode' || b.grant_type === 'client_credentials') ? R({ access_token: 'T' }) : R({}, 401); }
  if (u.endsWith('/v2/me')) return R({ id: 77, login: 'fmourett' });
  if (u.includes('/v2/users/77/projects_users')) return R([{ 'validated?': true, marked_at: '2026-12-01T10:00:00Z', project: { name: 'Libft' } }, { 'validated?': false, project: { name: 'push_swap' } }, { 'validated?': null, project: { name: 'ft_printf' } }]);
  return R({}, 404);
};
const post = (what, tok = 'good', e = env) => handle(new Request('https://sb/functions/v1/intra', { method: 'POST', headers: { authorization: 'Bearer ' + tok, apikey: 'k', origin: 'https://evil.example' }, body: JSON.stringify({ do: what }) }), e, web);
const get = q => handle(new Request('https://sb/functions/v1/intra?' + q), env, web).then(r => r.headers.get('location'));
let r = await post('sync', 'bad');
check(r.status === 401, '42: no answer without a Basecamp session');
check(r.headers.get('access-control-allow-origin') === 'https://ferdi-git.github.io', '42: other sites get no access');
check((await (await post('sync', 'good', { ...env, FT_SECRET: '' })).json()).ready === false, '42: says it is not ready until the secret is there');
check((await (await post('sync')).json()).login === null, '42: not connected at first');
const url = new URL((await (await post('start')).json()).url), state = url.searchParams.get('state');
check(url.origin === 'https://api.intra.42.fr' && !url.href.includes('s3cret'), "42: sends you to 42's own page, without the secret");
check((await get('code=okcode&state=' + state.replace(/.$/, c => (c === '0' ? '1' : '0')))).endsWith('intra=no') && !row, '42: a forged return is refused');
const [who, , mac] = state.split('.');
check((await get(`code=okcode&state=${who}.${Date.now() + 1e9}.${mac}`)).endsWith('intra=no') && !row, '42: nor one with a changed date');
check((await get('code=okcode&state=' + state)).endsWith('intra=ok') && row.user_id === ME && row.ft_id === 77, '42: the real one connects the account');
check(!JSON.stringify(row).includes('"T"'), '42: no 42 token is kept');
const s = await (await post('sync')).json();
check(s.login === 'fmourett' && s.done.length === 1 && s.done[0].n === 'Libft', '42: only validated projects come back');
await post('off');
check(row === null, '42: disconnecting forgets the account');

/* Discord */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-dc-'));
process.env.XDG_RUNTIME_DIR = dir;
const got = [];
const f = (op, o) => { const b = Buffer.from(JSON.stringify(o)), h = Buffer.alloc(8); h.writeUInt32LE(op, 0); h.writeUInt32LE(b.length, 4); return Buffer.concat([h, b]); };
const srv = net.createServer(c => { let b = Buffer.alloc(0); c.on('error', () => {}); c.on('data', d => { b = Buffer.concat([b, d]); while (b.length >= 8 && b.length >= 8 + b.readUInt32LE(4)) { const n = b.readUInt32LE(4); got.push([b.readUInt32LE(0), JSON.parse(b.subarray(8, 8 + n))]); b = b.subarray(8 + n); if (got.length === 1) c.write(f(1, { evt: 'READY' })); } }); });
await new Promise(ok => srv.listen(path.join(dir, 'discord-ipc-1'), ok));
const wait = ms => new Promise(ok => setTimeout(ok, ms));
const st = createRequire(import.meta.url)('../native/desktop/discord.js')('123456789012345678');
await wait(100);
check(got.length === 0, 'discord: nothing is sent until it is turned on');
st.set({ details: 'Climbing push_swap', state: '1,925 m · Glacier' });
await wait(300);
check(got[0] && got[0][0] === 0 && got[0][1].client_id === '123456789012345678', 'discord: introduces itself');
check(got[1] && got[1][1].cmd === 'SET_ACTIVITY' && got[1][1].args.activity.details === 'Climbing push_swap', 'discord: shows the camp');
st.set(null);
await wait(200);
check(got[2] && !got[2][1].args.activity, 'discord: turned off, the status goes away');
srv.close();
process.exit(bad);
