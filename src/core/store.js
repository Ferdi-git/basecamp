/* ---------- Saving ----------
   Cloud: one private collection per person, data/users/<id>/, one document per subject
   (progress, settings, roadmap, steps, chat-<skill>). Nothing is written on load: only
   after a definitive read, and only when the person changes something.
   Fallbacks: this browser (localStorage), then memory only. */
const Store = {
  mode: 'boot',
  ready: false,
  data: {},
  dirty: {},
  inflight: {},
  timers: {},
  fails: {},
  status: 'loading',
  onData: null,
  onStatus: null,
  col: null,
  unsub: null,
  lsKey: 'basecamp:v1',
  slowTimer: 0,
  resub: 0,

  get(name) {
    return this.data[name];
  },
  busy(name) {
    return !!(this.dirty[name] || this.inflight[name]);
  },
  pending() {
    return Object.keys(this.dirty).some(k => this.dirty[k]) || Object.keys(this.inflight).some(k => this.inflight[k]);
  },
  setStatus(s) {
    if (this.status === s) return;
    this.status = s;
    this.onStatus && this.onStatus(s);
  },

  async start(onData, onStatus) {
    this.onData = onData;
    this.onStatus = onStatus;
    this.slowTimer = setTimeout(() => {
      if (!this.ready) this.setStatus('slow');
    }, 10000);
    let db = null,
      user = null;
    try {
      if (window.claude && typeof claude.use === 'function') {
        db = await claude.use('db');
        user = db ? await claude.use('user') : null;
      }
    } catch (e) {
      db = null;
    }
    let id = null;
    if (db && user) {
      try {
        id = await user.id();
      } catch (e) {
        id = null;
      }
    }
    if (db && id) {
      this.uid = String(id);
      this.mode = 'cloud';
      this.col = db.collection('data/users/' + id);
      this.subscribe();
      return;
    }
    this.startLocal();
  },

  subscribe() {
    this.unsub = this.col.onSnapshot(
      snap => {
        const seen = new Set();
        for (const d of snap.docs) {
          seen.add(d.id);
          if (this.dirty[d.id] || this.inflight[d.id]) continue;
          this.data[d.id] = clone(d.data());
        }
        if (!snap.metadata.fromCache) {
          for (const k of Object.keys(this.data))
            if (!seen.has(k) && !this.dirty[k] && !this.inflight[k]) delete this.data[k];
          if (!this.ready) {
            this.ready = true;
            clearTimeout(this.slowTimer);
          }
          if (!this.pending()) this.setStatus('saved');
        }
        this.onData && this.onData();
      },
      err => {
        const code = err && err.code;
        if (code === 'unavailable' && this.resub < 3) {
          this.resub++;
          setTimeout(() => this.subscribe(), 2500 * this.resub);
          return;
        }
        clearTimeout(this.slowTimer);
        if (!this.ready) {
          this.startLocal(true);
          return;
        }
        this.mode = 'lost';
        this.setStatus('lost');
      }
    );
  },

  startLocal(afterCloud) {
    clearTimeout(this.slowTimer);
    let ok = false;
    try {
      localStorage.setItem('bc_probe', '1');
      localStorage.removeItem('bc_probe');
      ok = true;
    } catch (e) {
      ok = false;
    }
    this.mode = ok ? 'local' : 'memory';
    if (ok) {
      try {
        const raw = localStorage.getItem(this.lsKey);
        if (raw) {
          const j = JSON.parse(raw);
          if (j && typeof j === 'object') this.data = j;
        }
      } catch (e) {}
    }
    this.ready = true;
    this.setStatus(this.mode);
    this.onData && this.onData();
  },

  put(name, obj) {
    if (obj === undefined) delete this.data[name];
    else this.data[name] = obj;
    if (this.mode === 'cloud') {
      this.dirty[name] = true;
      this.fails[name] = 0;
      this.schedule(name, obj === undefined ? 0 : 350);
    } else if (this.mode === 'local') {
      clearTimeout(this.timers._ls);
      this.timers._ls = setTimeout(() => {
        try {
          localStorage.setItem(this.lsKey, JSON.stringify(this.data));
        } catch (e) {
          this.setStatus('memory');
        }
      }, 200);
    }
  },

  schedule(name, ms) {
    clearTimeout(this.timers[name]);
    this.timers[name] = setTimeout(() => this.flush(name), ms);
  },

  async flush(name) {
    if (this.mode !== 'cloud' || this.inflight[name] || !this.dirty[name]) return;
    this.inflight[name] = true;
    this.dirty[name] = false;
    this.setStatus('saving');
    const body = this.data[name];
    try {
      if (body === undefined) await this.col.doc(name).delete();
      else await this.col.doc(name).set(clone(body));
      this.fails[name] = 0;
    } catch (e) {
      this.dirty[name] = true;
      this.fails[name] = (this.fails[name] || 0) + 1;
      const code = e && e.code;
      this.inflight[name] = false;
      if (code === 'unavailable' && this.fails[name] < 2) {
        this.schedule(name, 1200 + Math.random() * 2500);
        return;
      }
      this.setStatus(code === 'quota_exceeded' ? 'full' : 'error');
      return;
    }
    this.inflight[name] = false;
    if (this.dirty[name]) this.schedule(name, 250);
    else if (!this.pending()) this.setStatus('saved');
  },

  retry() {
    for (const k of Object.keys(this.dirty))
      if (this.dirty[k]) {
        this.fails[k] = 0;
        this.schedule(k, 0);
      }
  },

  names() {
    return Object.keys(this.data);
  },
};
window.addEventListener('beforeunload', e => {
  if (Store.mode === 'cloud' && Store.pending()) {
    e.preventDefault();
    e.returnValue = '';
  }
});
