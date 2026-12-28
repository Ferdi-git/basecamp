/* ---------- Replay of the climb (web app) ----------
   The path draws itself on the whole-mountain photo from the first day, with the dates and the camps, in about ten
   seconds. Drawn on a canvas, so it can be saved as a video (where the browser can record) or a picture. */
const RP = { raf: 0, t0: 0, ev: [], dur: 0, img: null, rec: null, url: '', done: false };
/* the climb as a list of [time, altitude after it, camp name], from the shared mountain or the skill on screen */
function rpEvents() {
  const p = P(),
    one = vSkill(),
    T = VSUM(),
    list = [];
  let a = 0;
  for (const s of one ? [one] : SK)
    for (const c of s.camps) {
      const d = p.done[ckey(s.id, c.id)];
      if (!d) continue;
      if (d.t) list.push({ t: d.t, m: metres(c), n: c.n, col: s.col, ms: c.ms });
      else a += metres(c);
    }
  list.sort((x, y) => x.t - y.t);
  const out = [{ t: list.length ? Math.min(p.created || list[0].t, list[0].t) : p.created || Date.now(), a, n: a ? 'Before Basecamp' : 'Day one' }];
  for (const e of list) out.push(Object.assign(e, { a: Math.min(T, (a += e.m)) }));
  return out;
}
function rpClose() {
  cancelAnimationFrame(RP.raf);
  if (RP.rec && RP.rec.state !== 'inactive') {
    RP.rec.onstop = null;
    RP.rec.stop();
  }
  RP.rec = null;
  const o = $('replay');
  if (o) o.remove();
}
function rpOpen() {
  rpClose();
  if (FF.sheet) ffSheet('');
  RP.ev = rpEvents();
  /* more camps, a little longer: 5 to 14 seconds */
  RP.dur = clamp(3500 + RP.ev.length * 450, 5000, 14000);
  const o = document.createElement('div');
  o.id = 'replay';
  o.setAttribute('role', 'dialog');
  o.setAttribute('aria-modal', 'true');
  o.setAttribute('aria-label', 'Your climb, played back');
  const video = typeof window.MediaRecorder === 'function' && (NAT_OS !== 'android' || andOn());
  o.innerHTML = `<canvas></canvas><div class="rpbar"><button class="ghost" data-rpre>Play again</button>${video ? '<button class="go" data-rpvid>Save the video</button>' : ''}${NAT_OS === 'android' && !andOn() ? '' : '<button class="ghost" data-rppic>Save a picture</button>'}<button class="ffx" data-rpx aria-label="Close">&times;</button></div>`;
  document.body.appendChild(o);
  const cv = o.querySelector('canvas'),
    k = innerWidth > innerHeight ? 1280 / innerWidth : 720 / innerWidth;
  cv.width = 2 * Math.round((innerWidth * k) / 2);
  cv.height = 2 * Math.round((innerHeight * k) / 2);
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.onload = () => {
    RP.img = im;
    rpPlay();
  };
  im.onerror = () => {
    rpClose();
    toast('The photo did not load. Try again when you are online.');
  };
  im.src = phBig(phMt());
}
/* one frame, f = 0..1 of the climb */
function rpDraw(f) {
  const o = $('replay');
  if (!o) return;
  const cv = o.querySelector('canvas'),
    x = cv.getContext('2d'),
    W = cv.width,
    H = cv.height,
    m = phMts()[phMt()],
    w = phWindow(m, W, H),
    k = W / w.vw,
    X = p => [(p[0] - w.vx) * k, (p[1] - w.vy) * k],
    u = Math.min(W, H) / 720,
    T = VSUM(),
    tr = phTrack(m.path),
    n = RP.ev.length,
    /* time goes camp by camp, so a quiet month does not stop the film */
    q = f * (n - 1),
    i = Math.min(n - 1, Math.floor(q)),
    e0 = RP.ev[i],
    e1 = RP.ev[Math.min(n - 1, i + 1)],
    r = q - i,
    ez = r < 0.5 ? 2 * r * r : 1 - (2 - 2 * r) ** 2 / 2,
    a = e0.a + (e1.a - e0.a) * ez,
    cur = r > 0.55 ? e1 : e0,
    one = vSkill();
  x.fillStyle = m.pad || '#111';
  x.fillRect(0, 0, W, H);
  x.drawImage(RP.img, -w.vx * k, -w.vy * k, w.iw * k, w.ih * k);
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,.6)');
  g.addColorStop(0.36, 'rgba(0,0,0,.05)');
  g.addColorStop(0.65, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.6)');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  const line = (pts, st, lw, dash) => {
    x.beginPath();
    pts.map(X).forEach((p, j) => (j ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
    x.strokeStyle = st;
    x.lineWidth = lw * u;
    x.lineCap = 'round';
    x.setLineDash(dash ? dash.map(v => v * u) : []);
    x.stroke();
    x.setLineDash([]);
  };
  const acc = one ? one.col : getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#ff7a45',
    me = tr.at(a / T);
  line(tr.pts, 'rgba(255,255,255,.55)', 4, [3, 14]);
  line([...tr.pts.slice(0, me[2]), me], acc, 8);
  const dot = (p, rad, fill, ring) => {
    const [px, py] = X(p);
    x.beginPath();
    x.arc(px, py, rad * u, 0, 7);
    x.fillStyle = fill;
    x.fill();
    if (ring) {
      x.strokeStyle = '#fff';
      x.lineWidth = ring * u;
      x.stroke();
    }
  };
  for (const e of RP.ev.slice(1, i + 1)) dot(tr.at(e.a / T), e.ms ? 9 : 6, e.ms ? e.col : '#fff', e.ms ? 3 : 0);
  dot(me, 15, acc, 5);
  const txt = (s, px, py, size, weight, op) => {
    x.font = `${weight} ${size * u}px ${size > 30 ? "'Barlow Condensed'" : 'Barlow'}, system-ui, sans-serif`;
    x.fillStyle = `rgba(255,255,255,${op == null ? 1 : op})`;
    let t = s;
    while (t.length > 4 && x.measureText(t).width > W - 80 * u) t = t.slice(0, -2).trimEnd() + '…';
    x.fillText(t, px, py);
  };
  txt((one ? one.name : 'Basecamp') + ' · ' + longDate(cur.t).replace(/^\w+ /, ''), 40 * u, 74 * u, 28, 600, 0.9);
  txt(fmt(a) + ' m', 40 * u, 150 * u, 72, 800);
  txt(cur.n, 40 * u, 206 * u, 36, 700);
  txt(`Camp ${Math.max(0, RP.ev.indexOf(cur))} of ${n - 1} · ${Math.round((a / T) * 100)}% of ${fmt(T)} m`, 40 * u, 246 * u, 25, 500, 0.85);
}
function rpPlay(then) {
  cancelAnimationFrame(RP.raf);
  const t0 = performance.now(),
    dur = reduced() && !then ? 1 : RP.dur,
    hold = 1400,
    step = now => {
      const f = clamp((now - t0) / dur, 0, 1);
      rpDraw(f);
      if (now - t0 < dur + (then ? hold : 0)) RP.raf = requestAnimationFrame(step);
      else if (then) then();
    };
  RP.raf = requestAnimationFrame(step);
}
/* share sheet where there is one for files, else a download */
async function rpGive(blob, name) {
  if (andOn()) return andGive(blob, name);
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
function rpVideo(b) {
  const cv = $('replay').querySelector('canvas'),
    type = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  if (!type) return toast('This browser cannot record a video. Save a picture instead.');
  const chunks = [];
  RP.rec = new MediaRecorder(cv.captureStream(30), { mimeType: type, videoBitsPerSecond: 6e6 });
  RP.rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  RP.rec.onstop = () => {
    b.disabled = false;
    b.textContent = 'Save the video';
    rpGive(new Blob(chunks, { type: type.split(';')[0] }), 'my-climb.' + (type.includes('mp4') ? 'mp4' : 'webm'));
  };
  b.disabled = true;
  b.textContent = 'Recording…';
  RP.rec.start();
  rpPlay(() => RP.rec && RP.rec.state !== 'inactive' && RP.rec.stop());
}
document.addEventListener('click', e => {
  const b = e.target.closest('#replay button');
  if (!b) return;
  const d = b.dataset;
  if ('rpx' in d) return rpClose();
  if (!RP.img || (RP.rec && RP.rec.state === 'recording')) return;
  if ('rpre' in d) rpPlay();
  else if ('rppic' in d) {
    cancelAnimationFrame(RP.raf);
    rpDraw(1);
    $('replay').querySelector('canvas').toBlob(x => x && rpGive(x, 'my-climb.jpg'), 'image/jpeg', 0.92);
  } else if ('rpvid' in d) rpVideo(b);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('replay')) {
    e.stopImmediatePropagation();
    rpClose();
  }
}, true);
