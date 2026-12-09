/* ---------- Weather: only when you look around you ---------- */
function weather(W, H, zn, k) {
  const fxl = $('fx'),
    a = UI.noFx ? 0 : clamp((k - 1.7) / 1.2, 0, 1);
  fxl.style.opacity = a;
  fxl.style.visibility = UI.noFx ? 'hidden' : 'visible';
  if (a === 0) return;
  const key = zn + '|' + W + '|' + H;
  if (key === SC.fxKey) return;
  SC.fxKey = key;
  let seed = 97;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    n0 = v => v.toFixed(0);
  const loop = (inner, dur, dx) =>
    `<g class="fall" style="--fh:${H}px;--fx:${dx}px;animation-duration:${dur}s"><g>${inner}</g><g transform="translate(0,${-H})">${inner}</g></g>`;
  const up = (inner, dur) =>
    `<g class="rise" style="--fh:${H}px;animation-duration:${dur}s"><g>${inner}</g><g transform="translate(0,${H})">${inner}</g></g>`;
  const dots = (n, r0, r1) => {
    let s = '';
    for (let i = 0; i < n; i++)
      s += `<circle cx="${n0(rnd() * W * 1.2 - W * 0.1)}" cy="${n0(rnd() * H)}" r="${(r0 + rnd() * (r1 - r0)).toFixed(1)}"/>`;
    return s;
  };
  const sway = (n, mk) => {
    let s = '';
    for (let i = 0; i < n; i++)
      s += `<g transform="translate(${n0(rnd() * W * 1.15)},${n0(rnd() * H)})"><g class="sway" style="animation-delay:-${(rnd() * 3).toFixed(1)}s;animation-duration:${(2.2 + rnd() * 1.8).toFixed(1)}s">${mk(i)}</g></g>`;
    return s;
  };
  const gusts = (n, op, w) => {
    let s = '';
    for (let i = 0; i < n; i++) {
      const y = H * (0.1 + rnd() * 0.8);
      s += `<path class="gust" style="animation-delay:-${(rnd() * 4).toFixed(1)}s" d="M-60 ${n0(y)}C${n0(W * 0.3)} ${n0(y - 40)} ${n0(W * 0.6)} ${n0(y + 40)} ${n0(W + 60)} ${n0(y - 10)}"/>`;
    }
    return `<g fill="none" stroke="#ffffff" stroke-width="${w}" stroke-linecap="round" opacity="${op}">${s}</g>`;
  };
  const ZT = [
    [
      ['#2f8f5b', 0],
      ['#2f8f5b', 0.26],
    ],
    [
      ['#ffb35c', 0.02],
      ['#ff9a52', 0.14],
    ],
    [
      ['#7cc8ff', 0.24],
      ['#d8f1ff', 0.26],
    ],
    [
      ['#05060f', 0.6],
      ['#1a1f3a', 0.42],
    ],
    [
      ['#06103a', 0.5],
      ['#ffffff', 0],
    ],
  ][zn];
  let o = `<defs><linearGradient id="zt2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ZT[0][0]}" stop-opacity="${ZT[0][1]}"/><stop offset="1" stop-color="${ZT[1][0]}" stop-opacity="${ZT[1][1]}"/></linearGradient><radialGradient id="glow2"><stop offset="0" stop-color="#fff1cf" stop-opacity=".9"/><stop offset="1" stop-color="#fff1cf" stop-opacity="0"/></radialGradient><radialGradient id="frost" cx=".5" cy=".5" r=".72"><stop offset=".5" stop-color="#eaf8ff" stop-opacity="0"/><stop offset="1" stop-color="#eaf8ff" stop-opacity=".8"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#zt2)"/>`;
  if (zn === 0) {
    let ray = '';
    for (let i = 0; i < 6; i++) {
      const x = W * (-0.05 + i * 0.11 + rnd() * 0.04),
        w = 40 + rnd() * 70;
      ray += `<polygon points="${n0(x)},-20 ${n0(x + w)},-20 ${n0(x + w + W * 0.38)},${H} ${n0(x + W * 0.38)},${H}"/>`;
    }
    let mist = '';
    for (let i = 0; i < 7; i++)
      mist += `<ellipse cx="${n0(rnd() * W)}" cy="${n0(H * (0.6 + rnd() * 0.32))}" rx="${n0(W * (0.3 + rnd() * 0.25))}" ry="${n0(40 + rnd() * 50)}"/>`;
    const LC = ['#e9a23b', '#d9663a', '#9cc25a', '#c8a13a', '#b5532f'],
      leaf = sc => i =>
        `<path d="M0 -5Q4.2 0 0 5Q-4.2 0 0 -5Z" transform="scale(${sc})" fill="${LC[i % 5]}"/><path d="M0 -5L0 5" transform="scale(${sc})" stroke="#00000033" stroke-width=".6"/>`;
    let mo = '';
    for (let i = 0; i < 18; i++)
      mo += `<circle cx="${n0(rnd() * W)}" cy="${n0(H * (0.3 + rnd() * 0.65))}" r="${(3 + rnd() * 4).toFixed(1)}"/>`;
    o += `<defs><linearGradient id="ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d0" stop-opacity=".22"/><stop offset="1" stop-color="#fff6d0" stop-opacity="0"/></linearGradient><radialGradient id="mist"><stop offset="0" stop-color="#ffffff" stop-opacity=".42"/><stop offset=".55" stop-color="#ffffff" stop-opacity=".16"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient><radialGradient id="mote"><stop offset="0" stop-color="#fff6b0" stop-opacity=".95"/><stop offset="1" stop-color="#fff6b0" stop-opacity="0"/></radialGradient></defs>`;
    o +=
      `<g class="shimmer" fill="url(#ray)">${ray}</g><g class="drift" fill="url(#mist)">${mist}</g>` +
      loop(sway(18, leaf(0.8)), 20, -60) +
      loop(sway(13, leaf(1.3)), 13, -90) +
      loop(sway(7, leaf(2.2)), 8.5, -130) +
      `<g class="twinkle" fill="url(#mote)">${mo}</g>`;
  }
  if (zn === 1) {
    let ray = '';
    const sx = W * 0.12,
      sy = H * 0.12;
    for (let i = 0; i < 7; i++) {
      const a1 = 0.15 + i * 0.17,
        a2 = a1 + 0.05 + rnd() * 0.05,
        L2 = W * 1.6;
      ray += `<polygon points="${n0(sx)},${n0(sy)} ${n0(sx + Math.cos(a1) * L2)},${n0(sy + Math.sin(a1) * L2)} ${n0(sx + Math.cos(a2) * L2)},${n0(sy + Math.sin(a2) * L2)}"/>`;
    }
    let wind = '';
    for (let i = 0; i < 6; i++) {
      const y = H * (0.12 + rnd() * 0.75),
        amp = 20 + rnd() * 40;
      wind += `<path class="gust" style="animation-delay:-${(rnd() * 6).toFixed(1)}s;animation-duration:${(4 + rnd() * 3).toFixed(1)}s" d="M-80 ${n0(y)}C${n0(W * 0.25)} ${n0(y - amp)} ${n0(W * 0.5)} ${n0(y + amp)} ${n0(W * 0.75)} ${n0(y - amp * 0.5)}S${n0(W + 80)} ${n0(y + amp * 0.3)} ${n0(W + 120)} ${n0(y)}"/>`;
    }
    let du = '';
    for (let i = 0; i < 16; i++)
      du += `<circle cx="${n0(rnd() * W * 1.2)}" cy="${n0(rnd() * H)}" r="${(1.5 + rnd() * 3).toFixed(1)}"/>`;
    let bi = '';
    for (let i = 0; i < 6; i++) {
      const x = -40 - rnd() * 160,
        y = H * (0.12 + rnd() * 0.2),
        sc = 6 + rnd() * 4;
      bi += `<path d="M${n0(x - sc)} ${n0(y - sc * 0.5)}Q${n0(x - sc * 0.4)} ${n0(y - sc * 0.6)} ${n0(x)} ${n0(y)}Q${n0(x + sc * 0.4)} ${n0(y - sc * 0.6)} ${n0(x + sc)} ${n0(y - sc * 0.5)}"/>`;
    }
    o += `<defs><radialGradient id="mote"><stop offset="0" stop-color="#ffe2a6" stop-opacity=".9"/><stop offset="1" stop-color="#ffe2a6" stop-opacity="0"/></radialGradient></defs>`;
    o += `<circle cx="${n0(sx)}" cy="${n0(sy)}" r="${n0(H * 0.38)}" fill="url(#glow2)" opacity=".28"/><g opacity=".035"><g class="shimmer" fill="#ffd9a0">${ray}</g></g>`;
    o += `<g fill="none" stroke="#fff4e0" stroke-width="2" stroke-linecap="round" opacity=".38">${wind}</g><g class="rise" style="--fh:${H}px;--fx:120px;animation-duration:22s" fill="url(#mote)"><g>${du}</g><g transform="translate(0,${H})">${du}</g></g><g class="fly" style="--fw:${W + 260}px" fill="none" stroke="#3a2414" stroke-width="1.8" stroke-linecap="round">${bi}</g>`;
  }
  if (zn === 2) {
    let cr = '';
    for (let i = 0; i < 60; i++) {
      const e = i % 4,
        t = rnd(),
        d = rnd() * 46,
        x = e === 0 ? t * W : e === 1 ? W - d : e === 2 ? t * W : d,
        y = e === 0 ? d : e === 1 ? t * H : e === 2 ? H - d : t * H,
        s = 3 + rnd() * 5;
      cr += `<path d="M${n0(x - s)} ${n0(y)}L${n0(x + s)} ${n0(y)}M${(x - s / 2).toFixed(1)} ${(y - s * 0.87).toFixed(1)}L${(x + s / 2).toFixed(1)} ${(y + s * 0.87).toFixed(1)}M${(x - s / 2).toFixed(1)} ${(y + s * 0.87).toFixed(1)}L${(x + s / 2).toFixed(1)} ${(y - s * 0.87).toFixed(1)}"/>`;
    }
    o += `<g fill="#ffffff" opacity=".65">${loop(dots(80, 0.7, 1.3), 22, -30)}</g><g fill="#ffffff" opacity=".85">${loop(
      sway(40, () => '<circle r="1.9"/>'),
      14,
      -45
    )}</g><g fill="#ffffff" opacity=".95">${loop(
      sway(14, () => '<circle r="3.4"/>'),
      8,
      -70
    )}</g>`;
    o += `<g class="frost"><rect width="${W}" height="${H}" fill="url(#frost)"/><g fill="none" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round">${cr}</g></g><g class="twinkle" fill="#ffffff">${dots(20, 0.8, 1.6)}</g>`;
  }
  if (zn === 3) {
    let cl = '';
    for (let i = 0; i < 8; i++)
      cl += `<ellipse cx="${n0(rnd() * W)}" cy="${n0(H * rnd() * 0.2)}" rx="${n0(W * (0.18 + rnd() * 0.22))}" ry="${n0(26 + rnd() * 22)}"/>`;
    let st2 = '';
    for (let i = 0; i < 130; i++) {
      const x = rnd() * W * 1.4 - W * 0.1,
        y = rnd() * H;
      st2 += `<line x1="${n0(x)}" y1="${n0(y)}" x2="${n0(x - 9)}" y2="${n0(y + 20)}"/>`;
    }
    o +=
      `<g class="drift" fill="#0a0c18" opacity=".6">${cl}</g><g stroke="#ffffff" stroke-width="1.3" opacity=".55">${loop(st2, 1.7, -140)}</g><g fill="#ffffff" opacity=".8">${loop(dots(90, 1, 2.2), 2.6, -200)}</g>` +
      gusts(6, 0.5, 2.2) +
      `<rect class="flash" width="${W}" height="${H}" fill="#eef3ff"/>`;
  }
  if (zn === 4) {
    let cl = '',
      cl2 = '';
    for (let i = 0; i < 18; i++)
      cl += `<ellipse cx="${n0((W * i) / 17)}" cy="${n0(H * 0.97 - rnd() * 20)}" rx="${n0(W * 0.09 + rnd() * 44)}" ry="${n0(26 + rnd() * 22)}"/>`;
    for (let i = 0; i < 12; i++)
      cl2 += `<ellipse cx="${n0((W * i) / 11 + 20)}" cy="${n0(H * 0.9 - rnd() * 16)}" rx="${n0(W * 0.08 + rnd() * 30)}" ry="${n0(18 + rnd() * 14)}"/>`;
    o += `<circle cx="${n0(W * 0.2)}" cy="${n0(H * 0.16)}" r="${n0(H * 0.4)}" fill="url(#glow2)"/><circle cx="${n0(W * 0.2)}" cy="${n0(H * 0.16)}" r="${n0(H * 0.045)}" fill="#fff6dc"/><g class="twinkle" fill="#ffffff">${dots(40, 0.5, 1.2).replace(/cy="(\d+)"/g, (m, v) => `cy="${Math.round(v * 0.5)}"`)}</g><g fill="#ffffff" opacity=".8">${up(dots(26, 0.6, 1.3), 26)}</g><g class="drift" fill="#ffffff" opacity=".7">${cl2}</g><g class="drift slow2" fill="#ffffff" opacity=".95">${cl}</g>`;
  }
  fxl.innerHTML = o;
}
