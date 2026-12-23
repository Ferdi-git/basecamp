/* 42 intra for Basecamp: "42 projects clear themselves" (src/web/intra.js calls this).
   The person signs in on 42's own page; only their 42 id and login are kept (table ft_logins, closed to the app), never a
   42 token. Later checks use the application's own access to read which of their projects are validated.
   Secrets (Supabase > Edge Functions > Secrets): FT_UID, FT_SECRET. Without them it answers {ready:false}.
   POST {do:'start'|'sync'|'off'} with the Basecamp session; GET ?code&state is where 42 sends people back. */
const API = 'https://api.intra.42.fr';
const SITE = 'https://ferdi-git.github.io';
const HOME = SITE + '/basecamp/';
/* the site, and the Android and computer apps */
const ORIGINS = [SITE, 'https://localhost', 'http://localhost', 'app://basecamp'];
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function sign(text, secret) {
  const k = await crypto.subtle.importKey('raw', enc.encode('basecamp-state:' + secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(text)));
}
const same = (a, b) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
const go = to => new Response(null, { status: 302, headers: { Location: HOME + '?intra=' + to } });

export async function handle(req, env, fetch) {
  const origin = req.headers.get('origin') || '',
    cors = {
      'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : SITE,
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      Vary: 'Origin',
    },
    json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } }),
    url = new URL(req.url),
    uid42 = env.FT_UID,
    secret = env.FT_SECRET,
    base = env.SUPABASE_URL,
    admin = env.SUPABASE_SERVICE_ROLE_KEY,
    back = base + '/functions/v1/intra';
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const db = (path, opt = {}) => fetch(base + '/rest/v1/' + path, { ...opt, headers: { apikey: admin, Authorization: 'Bearer ' + admin, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
  const token = args => fetch(API + '/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_id: uid42, client_secret: secret, ...args }) });

  /* back from 42 */
  if (req.method === 'GET') {
    if (!uid42 || !secret) return go('off');
    const [who, until, mac] = String(url.searchParams.get('state') || '').split('.'),
      code = url.searchParams.get('code');
    if (!code || !mac || !same(mac, await sign(who + '.' + until, secret)) || +until < Date.now()) return go('no');
    try {
      const t = await token({ grant_type: 'authorization_code', code, redirect_uri: back });
      if (!t.ok) return go('no');
      const m = await fetch(API + '/v2/me', { headers: { Authorization: 'Bearer ' + (await t.json()).access_token } });
      if (!m.ok) return go('no');
      const me = await m.json();
      if (!Number.isInteger(me.id)) return go('no');
      const r = await db('ft_logins?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([{ user_id: who, ft_id: me.id, login: String(me.login || '').slice(0, 40) }]) });
      return go(r.ok ? 'ok' : 'no');
    } catch (e) {
      return go('no');
    }
  }
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  /* who is asking: their Basecamp session, checked by Supabase */
  const auth = req.headers.get('authorization') || '',
    u = await fetch(base + '/auth/v1/user', { headers: { apikey: req.headers.get('apikey') || '', Authorization: auth } }),
    id = u.ok ? (await u.json()).id : '';
  if (!/^[0-9a-f-]{36}$/.test(id || '')) return json({ error: 'auth' }, 401);
  if (!uid42 || !secret) return json({ ready: false });
  const what = ((await req.json().catch(() => null)) || {}).do;
  if (what === 'start') {
    const s = id + '.' + (Date.now() + 10 * 60000);
    return json({ ready: true, url: API + '/oauth/authorize?' + new URLSearchParams({ client_id: uid42, redirect_uri: back, response_type: 'code', scope: 'public', state: s + '.' + (await sign(s, secret)) }) });
  }
  if (what === 'off') {
    const r = await db('ft_logins?user_id=eq.' + id, { method: 'DELETE' });
    return json({ ready: true, login: null, ok: r.ok }, r.ok ? 200 : 502);
  }
  if (what !== 'sync') return json({ error: 'do' }, 400);
  const q = await db('ft_logins?select=ft_id,login&user_id=eq.' + id);
  if (!q.ok) return json({ error: 'db' }, 502);
  const row = (await q.json())[0];
  if (!row) return json({ ready: true, login: null });
  const t = await token({ grant_type: 'client_credentials' });
  if (!t.ok) return json({ error: '42' }, 502);
  const at = (await t.json()).access_token,
    done = [];
  for (let page = 1; page <= 5; page++) {
    const r = await fetch(`${API}/v2/users/${row.ft_id}/projects_users?page[size]=100&page[number]=${page}`, { headers: { Authorization: 'Bearer ' + at } });
    if (!r.ok) return json({ error: '42' }, 502);
    const l = await r.json();
    if (!Array.isArray(l)) return json({ error: '42' }, 502);
    for (const p of l) if (p && p['validated?'] === true && p.project) done.push({ n: String(p.project.name || ''), at: Date.parse(p.marked_at) || 0 });
    if (l.length < 100) break;
  }
  return json({ ready: true, login: row.login, done });
}
