/* Discord status ("Climbing push_swap", "1,925 m"), through the Discord app running on the same computer.
   Off unless the person turns it on in Settings (src/web/desktop.js). The application id is public: discord.json. */
const net = require('net');
const path = require('path');
const spots = () => {
  if (process.platform === 'win32') return Array.from({ length: 10 }, (_, i) => '\\\\?\\pipe\\discord-ipc-' + i);
  const d = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || process.env.TMP || process.env.TEMP || '/tmp';
  /* the usual place, then where the Flatpak and Snap versions of Discord put it */
  return ['', 'app/com.discordapp.Discord', 'snap.discord'].flatMap(s => Array.from({ length: 10 }, (_, i) => path.join(d, s, 'discord-ipc-' + i)));
};
const frame = (op, o) => {
  const b = Buffer.from(JSON.stringify(o)),
    h = Buffer.alloc(8);
  h.writeUInt32LE(op, 0);
  h.writeUInt32LE(b.length, 4);
  return Buffer.concat([h, b]);
};
module.exports = id => {
  let sock = null,
    ready = false,
    want = null,
    busy = false,
    timer = 0,
    since = Math.floor(Date.now() / 1000),
    n = 0;
  const send = () => {
    if (!sock || !ready) return;
    const activity = want && { details: want.details, state: want.state, timestamps: { start: since }, instance: false };
    sock.write(frame(1, { cmd: 'SET_ACTIVITY', nonce: String(++n), args: { pid: process.pid, activity: activity || undefined } }));
  };
  const drop = () => {
    if (sock) sock.destroy();
    sock = null;
    ready = false;
    busy = false;
    clearTimeout(timer);
    /* Discord closed or not started: look again in a minute, only while the status is wanted */
    if (want) timer = setTimeout(open, 60000);
  };
  const open = (l = spots()) => {
    if (!want || (busy && !Array.isArray(l))) return;
    busy = true;
    if (!l.length) return drop();
    const s = net.connect(l[0]);
    let buf = Buffer.alloc(0),
      up = false;
    s.on('connect', () => {
      up = true;
      sock = s;
      s.write(frame(0, { v: 1, client_id: id }));
    });
    s.on('data', d => {
      buf = Buffer.concat([buf, d]);
      while (buf.length >= 8 && buf.length >= 8 + buf.readUInt32LE(4)) {
        const op = buf.readUInt32LE(0),
          len = buf.readUInt32LE(4),
          body = buf.subarray(8, 8 + len);
        buf = buf.subarray(8 + len);
        if (op === 3) s.write(Buffer.concat([Buffer.from([4, 0, 0, 0]), (() => { const h = Buffer.alloc(4); h.writeUInt32LE(len, 0); return h; })(), body]));
        else if (op === 2) return drop();
        else if (op === 1 && !ready) {
          ready = true;
          send();
        }
      }
    });
    s.on('error', () => (up ? drop() : open(l.slice(1))));
    s.on('close', () => up && sock === s && drop());
  };
  return {
    /* {details, state}, or null to remove the status */
    set(a) {
      const clip = t => String(t || '').slice(0, 120).padEnd(2);
      want = a && typeof a === 'object' ? { details: clip(a.details), state: clip(a.state) } : null;
      if (ready) return want ? send() : (send(), setTimeout(() => !want && drop(), 500));
      if (want && !busy) open(spots());
    },
  };
};
