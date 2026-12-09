/* ---------- Web app: Supabase in place of the Claude runtime ----------
   The artifact gets window.claude.use('db' | 'user' | 'assets') from Claude. The web app gives the page the same
   three things, backed by the Supabase project in BC_CFG (src/web/config.json), so the rest of the code is unchanged:
   - user:   sign-in with email and password (SB.showSignIn); the session renews itself.
   - db:     one row per document in public.docs (user_id, name, data). onSnapshot reads them all, then, when the page comes
             back into view, the network returns or every 90 s, checks dates and fetches only what changed.
   - assets: uploads go to the public "showcase" bucket under <user id>/<random name>; SB.assetUrl shows them.
   Offline: the last documents are kept in this browser, and changes wait in an outbox (also kept) until they are sent. */
window.BC_WEB = true;
const SB = {
  cfg: window.BC_CFG || {},
  base: '',
  key: '',
  sess: null,
  box: {},
  wseq: 0,
  refreshing: null,
  waiters: [],
  onPending: null,
  AK: 'basecamp:auth',
  CK: 'basecamp:cache:',
  OK: 'basecamp:outbox:',

  init() {
    this.base = String(this.cfg.url || '').replace(/\/+$/, '');
    this.key = String(this.cfg.key || '');
    this.sess = this.load(this.AK);
    if (this.sess && !(this.sess.rt && this.sess.uid)) this.sess = null;
    this.fromLink();
    if (this.sess) this.box = this.load(this.OK + this.sess.uid) || {};
  },
  load(k) {
    try {
      const j = JSON.parse(localStorage.getItem(k) || 'null');
      return j && typeof j === 'object' ? j : null;
    } catch (e) {
      return null;
    }
  },
  keep(k, v) {
    try {
      if (v == null) localStorage.removeItem(k);
      else localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  },
  configured() {
    return /^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(this.base) && !!this.key;
  },
  setSession(j) {
    if (!j || !j.access_token || !j.refresh_token) return false;
    const u = j.user || (this.sess && { id: this.sess.uid, email: this.sess.email }) || {};
    if (!u.id) return false;
    this.sess = {
      at: j.access_token,
      rt: j.refresh_token,
      exp: Date.now() + (+j.expires_in || 3600) * 1000,
      uid: String(u.id),
      email: String(u.email || (this.sess && this.sess.email) || ''),
    };
    this.keep(this.AK, this.sess);
    return true;
  },
  /* a magic link (if the email template sends one) comes back with the session in the address */
  fromLink() {
    const h = location.hash;
    if (!/access_token=/.test(h)) return;
    const q = new URLSearchParams(h.slice(1));
    const at = q.get('access_token');
    let uid = '',
      email = '';
    try {
      const pl = JSON.parse(atob(at.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      uid = pl.sub;
      email = pl.email;
    } catch (e) {}
    this.setSession({
      access_token: at,
      refresh_token: q.get('refresh_token'),
      expires_in: q.get('expires_in'),
      user: { id: uid, email },
    });
    history.replaceState(null, '', location.pathname + location.search);
  },

  /* ---- requests ---- */
  async raw(path, opt) {
    try {
      return await fetch(this.base + path, opt);
    } catch (e) {
      throw { code: 'unavailable' };
    }
  },
  async refresh(force) {
    if (!this.sess) throw { code: 'upstream_auth' };
    if (!force && this.sess.exp - Date.now() > 90000) return;
    if (this.refreshing) return this.refreshing;
    this.refreshing = (async () => {
      const r = await this.raw('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        headers: { apikey: this.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: this.sess.rt }),
      });
      if (r.ok && this.setSession(await r.json())) return;
      if (r.status >= 400 && r.status < 500) {
        this.signedOut();
        throw { code: 'upstream_auth' };
      }
      throw { code: 'unavailable' };
    })().finally(() => (this.refreshing = null));
    return this.refreshing;
  },
  async api(path, opt) {
    opt = opt || {};
    await this.refresh(false);
    const go = () =>
      this.raw(path, {
        method: opt.method || 'GET',
        headers: Object.assign({ apikey: this.key, Authorization: 'Bearer ' + this.sess.at }, opt.headers || {}),
        body: opt.body,
      });
    let r = await go();
    if (r.status === 401) {
      await this.refresh(true);
      r = await go();
      if (r.status === 401) {
        this.signedOut();
        throw { code: 'upstream_auth' };
      }
    }
    return r;
  },
  /* the session cannot be renewed (signed out elsewhere, or revoked): ask for a new code */
  signedOut() {
    this.sess = null;
    this.keep(this.AK, null);
    if (!this.waiters.length) setTimeout(() => location.reload(), 50);
  },

  /* ---- sign-in sheet ---- */
  ready() {
    if (this.sess) return Promise.resolve(this.sess);
    return new Promise(ok => {
      this.waiters.push(ok);
      if (this.waiters.length === 1) this.showSignIn();
    });
  },
  /* email + password (Supabase's free plan cannot send codes, only links). A sign-in link covers a forgotten
     password: it signs you in, then Settings, Account sets a new one. */
  showSignIn() {
    let el = document.getElementById('signin');
    if (!el) {
      el = document.createElement('div');
      el.id = 'signin';
      el.className = 'signin';
      document.body.appendChild(el);
    }
    const st = { mode: 'in', email: localStorage.getItem('basecamp:email') || '', msg: '', busy: false };
    const back = location.origin + location.pathname;
    const draw = () => {
      const logo = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M2 27 13 9l5 8 3-4 9 14Z" fill="var(--acc)"/><path d="M13 9l-2.6 4.3 2.6-1.3 2.4 1.6Z" fill="var(--panel)"/><path d="M13 9v-6l5 2-5 2" fill="none" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
      const email = `<label class="vh" for="si-email">Email</label><input id="si-email" name="email" type="email" autocomplete="username" inputmode="email" required placeholder="Email" value="${esc(st.email)}">`;
      const pw = ac =>
        `<label class="vh" for="si-pw">Password</label><input id="si-pw" name="pw" type="password" autocomplete="${ac}" required minlength="8" placeholder="${ac === 'new-password' ? 'Choose a password (8+ characters)' : 'Password'}">`;
      const B = (lbl, busy) => `<button class="go" ${st.busy ? 'disabled' : ''}>${st.busy ? busy : lbl}</button>`;
      let body;
      if (!this.configured()) body = `<p class="ck">This copy of Basecamp is not connected to its database yet.</p>`;
      else if (st.mode === 'in')
        body = `<form data-f="in">${email}${pw('current-password')}${B('Sign in', 'Signing in…')}</form>
          <p class="links"><button class="link" data-b="up">First time? Create your account</button><button class="link" data-b="link">Forgot password</button></p>`;
      else if (st.mode === 'up')
        body = `<p class="ck">Create your Basecamp account. Your climb is saved to it, private to you.</p>
          <form data-f="up">${email}${pw('new-password')}${B('Create account', 'Creating…')}</form>
          <p class="links"><button class="link" data-b="in">I already have an account</button></p>`;
      else
        body = `<p class="ck">We email you a sign-in link. Open it on this device; then set a new password in Settings, Account.</p>
          <form data-f="link">${email}${B('Email me a link', 'Sending…')}</form>
          <p class="links"><button class="link" data-b="in">Back to sign in</button></p>`;
      el.innerHTML = `<div class="sibox" role="dialog" aria-modal="true" aria-labelledby="si-t"><div class="brand">${logo}<span id="si-t">Basecamp</span></div>${body}${st.msg ? `<p class="${st.msg[0] === '!' ? 'errmsg' : 'okmsg'}" role="status">${esc(st.msg.replace(/^!/, ''))}</p>` : ''}</div>`;
      const f = el.querySelector(st.email ? '#si-pw' : '#si-email') || el.querySelector('input');
      if (f && !st.busy) f.focus();
    };
    const done = () => {
      this.box = this.load(this.OK + this.sess.uid) || {};
      el.remove();
      this.waiters.splice(0).forEach(ok => ok(this.sess));
    };
    const post = (p, body) =>
      this.raw(p, {
        method: 'POST',
        headers: { apikey: this.key, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    const why = async r => {
      try {
        const j = await r.json();
        return String(j.error_code || j.code || j.error || '') + ' ' + String(j.msg || j.message || j.error_description || '');
      } catch (e) {
        return '';
      }
    };
    const go = async (mode, email, pw) => {
      st.busy = true;
      st.msg = '';
      draw();
      try {
        localStorage.setItem('basecamp:email', email);
        if (mode === 'in') {
          const r = await post('/auth/v1/token?grant_type=password', { email, password: pw });
          if (r.ok && this.setSession(await r.json())) return done();
          const w = await why(r);
          st.msg =
            r.status === 429
              ? '!Too many tries. Wait a few minutes.'
              : /not.?confirmed/i.test(w)
                ? '!Confirm your email first: open the link we sent you, then sign in here.'
                : '!Wrong email or password.';
        } else if (mode === 'up') {
          const r = await post('/auth/v1/signup?redirect_to=' + encodeURIComponent(back), { email, password: pw });
          const j = r.ok ? await r.json() : null;
          if (j && this.setSession(j)) return done();
          if (r.ok) {
            st.mode = 'in';
            st.msg = 'Almost there: open the link we just emailed you (check spam), then sign in here.';
          } else {
            const w = await why(r);
            st.msg =
              r.status === 429
                ? '!Too many emails sent. Wait a few minutes, then try again.'
                : /exists|registered/i.test(w)
                  ? '!That email already has an account: sign in instead.'
                  : /password/i.test(w)
                    ? '!Choose a longer password (8 characters or more).'
                    : '!The account could not be created. Try again in a moment.';
          }
        } else {
          const r = await post('/auth/v1/otp?redirect_to=' + encodeURIComponent(back), { email, create_user: false });
          st.msg = r.ok
            ? 'Sent. Open the link in the email on this device (check spam).'
            : r.status === 429
              ? '!Too many emails sent. Wait a few minutes, then try again.'
              : '!No account uses that email.';
        }
      } catch (e) {
        st.msg = '!No connection. Check the network and try again.';
      }
      st.busy = false;
      draw();
    };
    el.onsubmit = e => {
      e.preventDefault();
      const f = e.target;
      st.email = f.email.value.trim().toLowerCase();
      if (!st.busy && st.email) go(f.dataset.f, st.email, f.pw ? f.pw.value : '');
    };
    el.onclick = e => {
      const b = e.target.closest('[data-b]');
      if (!b || st.busy) return;
      const i = el.querySelector('#si-email');
      if (i) st.email = i.value.trim();
      st.mode = b.dataset.b;
      st.msg = '';
      draw();
    };
    draw();
  },
  async setPassword(pw) {
    const r = await this.api('/auth/v1/user', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pw }),
    });
    if (!r.ok) throw { code: r.status === 422 ? 'weak' : 'error' };
  },
  async signOut() {
    const s = this.sess;
    if (s) {
      try {
        await this.api('/auth/v1/logout?scope=local', { method: 'POST' });
      } catch (e) {}
      this.keep(this.CK + s.uid, null);
      this.keep(this.OK + s.uid, null);
    }
    this.sess = null;
    this.keep(this.AK, null);
    location.reload();
  },

  /* ---- documents ---- */
  pending() {
    return Object.keys(this.box).length;
  },
  saveBox() {
    this.keep(this.OK + this.sess.uid, this.pending() ? this.box : null);
    this.onPending && this.onPending(this.pending());
  },
  cache(docs) {
    if (this.sess) this.keep(this.CK + this.sess.uid, { docs, at: Date.now(), ver: this.ver || {} });
  },
  async send(name) {
    if (!(name in this.box)) return;
    const v = this.box[name],
      uid = this.sess.uid;
    const r =
      v === null
        ? await this.api(`/rest/v1/docs?user_id=eq.${encodeURIComponent(uid)}&name=eq.${encodeURIComponent(name)}`, {
            method: 'DELETE',
            headers: { Prefer: 'return=minimal' },
          })
        : await this.api('/rest/v1/docs?on_conflict=user_id,name', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
            body: JSON.stringify([{ user_id: uid, name, data: v, updated_at: new Date().toISOString() }]),
          });
    if (!r.ok) {
      if (r.status >= 500 || r.status === 429) throw { code: 'unavailable' };
      throw { code: r.status === 413 ? 'quota_exceeded' : 'error', status: r.status };
    }
    if (this.box[name] === v) {
      delete this.box[name];
      this.saveBox();
    }
  },
  /* send everything that waits; stops at the first network failure */
  async flushAll() {
    if (!this.sess || this.flushing) return;
    this.flushing = true;
    try {
      for (const n of Object.keys(this.box)) await this.send(n);
    } catch (e) {
    } finally {
      this.flushing = false;
    }
  },
  write(name, v) {
    this.wseq++;
    this.box[name] = v;
    this.saveBox();
    const c = this.load(this.CK + this.sess.uid) || { docs: {} };
    if (v === null) delete c.docs[name];
    else c.docs[name] = v;
    this.cache(c.docs);
    return this.send(name).catch(e => {
      if (e.code === 'unavailable') return; // kept in the outbox, sent when the network is back
      throw e;
    });
  },
  collection() {
    const snap = (docs, fromCache) => ({
      docs: Object.entries(docs).map(([id, d]) => ({ id, data: () => d })),
      metadata: { fromCache },
    });
    return {
      onSnapshot: (cb, onErr) => {
        let alive = true,
          loaded = false,
          retry = 0;
        const cached = this.load(this.CK + this.sess.uid);
        if (cached && cached.docs) cb(snap(cached.docs, true));
        const pull = async () => {
          if (!alive || !this.sess) return;
          clearTimeout(retry);
          await this.flushAll();
          const seq = this.wseq;
          try {
            /* cheap check first (names and dates only); then fetch only the documents that changed */
            const r0 = await this.api('/rest/v1/docs?select=name,updated_at');
            if (!r0.ok) throw { code: r0.status >= 500 ? 'unavailable' : 'error', status: r0.status };
            const heads = await r0.json();
            const prev = this.load(this.CK + this.sess.uid) || { docs: {}, at: 0, ver: {} };
            const ver = {},
              want = [];
            for (const h of heads) {
              if (!h || !h.name) continue;
              ver[h.name] = h.updated_at;
              if (!loaded || !(prev.ver && prev.ver[h.name] === h.updated_at && h.name in prev.docs)) want.push(h.name);
            }
            let rows = [];
            if (want.length) {
              const q = want.length === heads.length ? '' : '&name=in.(' + want.map(n => '"' + n.replace(/"/g, '') + '"').join(',') + ')';
              const r = await this.api('/rest/v1/docs?select=name,data' + q);
              if (!r.ok) throw { code: r.status >= 500 ? 'unavailable' : 'error', status: r.status };
              rows = await r.json();
            }
            if (seq !== this.wseq) return void (retry = setTimeout(pull, 400)); // a change went out meanwhile
            if (loaded && !want.length && Object.keys(prev.docs).every(n => n in ver)) return; // nothing new
            const docs = {};
            for (const n of Object.keys(ver)) if (n in prev.docs && !want.includes(n)) docs[n] = prev.docs[n];
            for (const x of rows) if (x && x.name && x.data && typeof x.data === 'object') docs[x.name] = x.data;
            for (const [n, v] of Object.entries(this.box)) v === null ? delete docs[n] : (docs[n] = v);
            this.ver = ver;
            this.cache(docs);
            loaded = true;
            alive && cb(snap(docs, false));
          } catch (e) {
            if (e.code === 'upstream_auth') return;
            if (!loaded) {
              const c = this.load(this.CK + this.sess.uid);
              if (c && c.docs) {
                loaded = true; // offline with a copy: open it, changes wait in the outbox
                alive && cb(snap(c.docs, false));
              } else if (e.code !== 'unavailable') return void (onErr && onErr(e));
              retry = setTimeout(pull, 5000);
            }
          }
        };
        const onVis = () => document.visibilityState === 'visible' && pull();
        document.addEventListener('visibilitychange', onVis);
        window.addEventListener('online', pull);
        const tick = setInterval(() => document.visibilityState === 'visible' && pull(), 90000);
        pull();
        return () => {
          alive = false;
          clearInterval(tick);
          clearTimeout(retry);
          document.removeEventListener('visibilitychange', onVis);
          window.removeEventListener('online', pull);
        };
      },
      doc: name => ({
        set: v => this.write(name, clone(v)),
        delete: () => this.write(name, null),
      }),
    };
  },

  /* ---- showcase uploads ---- */
  assetUrl(id) {
    return this.base + '/storage/v1/object/public/showcase/' + String(id).split('/').map(encodeURIComponent).join('/');
  },
  async upload(file) {
    const ext = ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm' })[file.type];
    if (!ext) throw { code: 'unsupported_type' };
    const rnd = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
    const id = this.sess.uid + '/' + rnd + '.' + ext;
    let r;
    try {
      r = await this.api('/storage/v1/object/showcase/' + id, {
        method: 'POST',
        headers: { 'Content-Type': file.type, 'Cache-Control': '31536000', 'x-upsert': 'false' },
        body: file,
      });
    } catch (e) {
      throw { code: e.code === 'upstream_auth' ? 'upstream_auth' : 'upstream_error' };
    }
    if (!r.ok) {
      let j = {};
      try {
        j = await r.json();
      } catch (e) {}
      const st = +(j.statusCode || r.status);
      throw {
        code: st === 413 ? 'too_large' : st === 415 ? 'unsupported_type' : st === 429 ? 'rate_limited' : st === 401 || st === 403 ? 'upstream_auth' : 'upstream_error',
      };
    }
    return { id, url: this.assetUrl(id) };
  },
  async remove(id) {
    const r = await this.api('/storage/v1/object/showcase/' + id, { method: 'DELETE' });
    if (!r.ok && r.status !== 404) throw { code: 'upstream_error' };
  },
};
SB.init();
window.claude = {
  use(name) {
    if (name === 'db') return SB.ready().then(() => ({ collection: () => SB.collection() }));
    if (name === 'user') return SB.ready().then(() => ({ id: async () => SB.sess.uid }));
    if (name === 'assets')
      return SB.ready().then(() => ({ upload: f => SB.upload(f), delete: id => SB.remove(id) }));
    return Promise.resolve(null); // no guide in the web app: "sample" is not offered
  },
};
