/* Drawing the mountain once per size: gradients, the world (mountain, forest, ground) and the sky with far ranges.
   Style: layered silhouettes with atmospheric depth, one light from the upper left (lit faces and rim light on the
   left, cool shadow on the right), snow caps with couloirs, mist between layers, stars and clouds in the sky.
   Every colour comes from the window's theme (css/base.css: --sky0..2, --glow, --sun, --rim, --far1/2, --mtn,
   --shade, --snow), so each skill keeps its mood. The silhouette (geom in camera.js) and the route never change here. */
const mixc = (a, b, p) => `color-mix(in srgb,${a},${b} ${p}%)`;
const R = a => a.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/* where the sun (or moon) sits; the weather's glow and rays start from the same place, so there is only one */
const sunPos = (W, H) => (SC.sunAt && SC.sunAt(W, H)) || [W * 0.27, H * 0.17];
function buildDefs() {
  const stop = (o, c, a) => `<stop offset="${o}" style="stop-color:${c}"${a == null ? '' : ` stop-opacity="${a}"`}/>`;
  $('defs').innerHTML =
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stop(0, 'var(--sky0,var(--sky1))')}${stop(0.42, 'var(--sky1)')}${stop(0.8, 'var(--sky2)')}${stop(1, 'var(--glow,var(--sky2))')}</linearGradient>` +
    `<linearGradient id="aur" x1="0" y1="0" x2="1" y2="0">${stop(0, 'var(--aur1)')}${stop(0.5, 'var(--aur2)')}${stop(1, 'var(--aur1)')}</linearGradient>` +
    `<linearGradient id="mg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>` +
    `<radialGradient id="soft">${stop(0, 'var(--snow)', 0.6)}${stop(0.6, 'var(--snow)', 0.25)}${stop(1, 'var(--snow)', 0)}</radialGradient>` +
    `<radialGradient id="hglow">${stop(0, 'var(--glow,var(--sky2))', 0.85)}${stop(0.45, 'var(--glow,var(--sky2))', 0.35)}${stop(1, 'var(--glow,var(--sky2))', 0)}</radialGradient>` +
    `<radialGradient id="halo">${stop(0, 'var(--sun,var(--snow))', 0.55)}${stop(0.25, 'var(--sun,var(--snow))', 0.18)}${stop(1, 'var(--sun,var(--snow))', 0)}</radialGradient>` +
    `<linearGradient id="cloudg" x1="0" y1="0" x2="0" y2="1">${stop(0, mixc('var(--snow)', 'var(--sky2)', 35), 0.95)}${stop(1, mixc('var(--sky1)', 'var(--sky2)', 40), 0.85)}</linearGradient>` +
    `<linearGradient id="mistv" x1="0" y1="0" x2="0" y2="1">${stop(0, 'var(--sky2)', 0)}${stop(0.55, mixc('var(--sky2)', 'var(--snow)', 30), 0.34)}${stop(1, 'var(--sky2)', 0)}</linearGradient>`;
}

/* a pine with three tiers; h is about a third of its height */
const pine = (x, yy, h) =>
  `<polygon points="${R([
    [x - h * 0.5, yy],
    [x - h * 0.16, yy - h * 0.55],
    [x - h * 0.38, yy - h * 0.55],
    [x - h * 0.11, yy - h * 1.1],
    [x - h * 0.27, yy - h * 1.1],
    [x, yy - h * 1.75],
    [x + h * 0.27, yy - h * 1.1],
    [x + h * 0.11, yy - h * 1.1],
    [x + h * 0.38, yy - h * 0.55],
    [x + h * 0.16, yy - h * 0.55],
    [x + h * 0.5, yy],
  ])}"/>`;
/* a stylised cloud bank: a flat base with round tops, as one group of shapes in one colour */
function cloudBank(x, y, w, h, rnd) {
  let s = `<ellipse cx="${x.toFixed(1)}" cy="${(y - h * 0.22).toFixed(1)}" rx="${(w / 2).toFixed(1)}" ry="${(h * 0.24).toFixed(1)}"/>`,
    t = '';
  const n = Math.max(3, Math.round(w / (h * 0.9)));
  for (let i = 0; i < n; i++) {
    const k = 1 - Math.abs(i / (n - 1 || 1) - 0.5) * 1.3,
      cx = x - w / 2 + (w * (i + 0.5)) / n + (rnd() - 0.5) * h * 0.3,
      r = h * (0.3 + rnd() * 0.28) * Math.max(0.35, k),
      cy = y - h * 0.32 - r * 0.35;
    s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}"/>`;
    t += `<circle cx="${(cx - r * 0.18).toFixed(1)}" cy="${(cy - r * 0.22).toFixed(1)}" r="${(r * 0.72).toFixed(1)}"/>`;
  }
  return [s, t];
}

function buildWorld() {
  const g = (SC.g = geom(GW, GH));
  const rnd = seeded(11);
  /* F0<0: the body goes on below the ground line, so the ground swallows its foot instead of it standing on a straight cut */
  const F0 = -0.09,
    N = 160,
    fs = [];
  for (let i = 0; i <= N; i++) fs.push(F0 + ((1 - F0) * i) / N);
  const fsUp = fs.filter(f => f >= 0);
  const band = (f1, f2) => {
    const b = fs.filter(f => f >= f1 - 1e-9 && f <= f2 + 1e-9);
    return R([
      ...b.map(f => [g.lx(f), g.y(f)]),
      ...b
        .slice()
        .reverse()
        .map(f => [g.rx(f), g.y(f)]),
    ]);
  };
  /* the spine: the main ridge from the summit down, a little right of centre. Left of it is lit, right is in shadow. */
  const spine = f => g.pX + g.hw(f) * (0.16 + 0.07 * Math.sin(f * 9 + 0.5) + 0.03 * Math.sin(f * 23));
  const LIT = mixc('var(--mtn)', 'var(--rim,var(--snow))', 20),
    MID = 'var(--mtn)',
    SHD = 'var(--shade)',
    SHD2 = mixc('var(--shade)', '#000', 20);
  let o = '';

  /* far ground behind: rolling hills with a hazy forest */
  const gx = [];
  for (let x = g.pX - GW * 4; x <= g.pX + GW * 4; x += GW / 40) gx.push(x);
  const hillPoly = `<polygon points="${R([[gx[0], g.bY + GH * 6], ...gx.map(x => [x, g.hill(x)]), [gx[gx.length - 1], g.bY + GH * 6]])}" style="fill:${mixc('var(--far2)', 'var(--shade)', 40)}"/>`;
  const behind = (x, yy, h) => {
    const f1 = (g.bY - yy) / g.sp,
      f2 = (g.bY - yy + h * 1.75) / g.sp,
      l = Math.min(g.lx(f1), g.lx(f2)),
      r = Math.max(g.rx(f1), g.rx(f2));
    return x + h * 0.5 > l - 3 && x - h * 0.5 < r + 3;
  };
  let gt = '';
  for (let i = 0; i < 240; i++) {
    const x = g.pX + (rnd() - 0.5) * GW * 1.6,
      yy = g.hill(x) + rnd() * g.hb * 0.06,
      h = 4 + rnd() * 6;
    if (!behind(x, yy, h)) gt += pine(x, yy, h);
  }

  /* mountain body: lit base, then the shadow face right of the spine */
  o += `<polygon points="${band(F0, 1)}" style="fill:${LIT}"/>`;
  const shadowFace = R([
    ...fs.map(f => [spine(f), g.y(f)]),
    ...fs
      .slice()
      .reverse()
      .map(f => [g.rx(f), g.y(f)]),
  ]);
  o += `<polygon points="${shadowFace}" style="fill:${SHD}"/>`;
  /* a mid-tone band between light and shadow, so the turn of the form is soft */
  const midFace = R([
    ...fs.map(f => [spine(f) - g.hw(f) * 0.22, g.y(f)]),
    ...fs
      .slice()
      .reverse()
      .map(f => [spine(f), g.y(f)]),
  ]);
  o += `<polygon points="${midFace}" style="fill:${MID}" opacity=".55"/>`;

  /* secondary ridges: from the spine down to the flanks. Under each one, a wedge of shadow (lit side) or a sliver of
     reflected light (shadow side): this is what makes the rock read as faceted. */
  const ridge = (f0, f1, side, bend) => {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24,
        f = f0 + (f1 - f0) * t,
        edge = side < 0 ? g.lx(f) : g.rx(f),
        x0 = spine(f0),
        x = x0 + (edge - x0) * Math.pow(t, 0.85) * 0.97 + Math.sin(t * Math.PI) * bend * g.hb * 0.04;
      pts.push([x, g.y(f) + Math.sin(t * Math.PI) * g.hb * 0.012]);
    }
    return pts;
  };
  let gul = '',
    refl = '',
    rimL = '';
  const RL = [
    [0.9, 0.62, 0.5],
    [0.78, 0.47, -0.4],
    [0.64, 0.33, 0.6],
    [0.5, 0.2, -0.3],
    [0.36, 0.08, 0.5],
    [0.22, -0.02, -0.2],
  ];
  for (const [a, b, bend] of RL) {
    const p = ridge(a, b, -1, bend);
    const wedge = p.map((q, i) => [q[0] + 2, q[1] + Math.sin((i / 24) * Math.PI * 0.92) * g.hb * 0.05 * (0.6 + a)]); /* thins out before the flank instead of ending in a cut */
    gul += `<polygon points="${R([...p, ...wedge.reverse()])}"/>`;
    rimL += `<polyline points="${R(p.slice(0, 18))}"/>`;
  }
  const RR = [
    [0.86, 0.55, -0.4],
    [0.7, 0.4, 0.5],
    [0.56, 0.26, -0.5],
    [0.42, 0.12, 0.4],
    [0.28, 0.0, -0.3],
  ];
  for (const [a, b, bend] of RR) {
    const p = ridge(a, b, 1, bend);
    const sl = p.map((q, i) => [q[0] - 1.5, q[1] - Math.sin((i / 24) * Math.PI * 0.92) * g.hb * 0.02]);
    refl += `<polygon points="${R([...p, ...sl.reverse()])}"/>`;
  }
  o += `<g style="fill:${mixc('var(--mtn)', 'var(--shade)', 60)}" opacity=".75">${gul}</g>`;
  o += `<g style="fill:${mixc('var(--shade)', 'var(--mtn)', 55)}" opacity=".8">${refl}</g>`;
  /* rock texture: short hatching on the shadow side, sparse strokes on the lit side */
  let hatch = '',
    lhatch = '';
  for (let i = 0; i < 170; i++) {
    const f = 0.02 + rnd() * 0.66,
      u = rnd(),
      x = spine(f) + (g.rx(f) - spine(f)) * (0.08 + u * 0.86),
      yy = g.y(f),
      l = 3 + rnd() * 7;
    hatch += `<line x1="${x.toFixed(1)}" y1="${yy.toFixed(1)}" x2="${(x - l * 0.35).toFixed(1)}" y2="${(yy + l).toFixed(1)}"/>`;
  }
  for (let i = 0; i < 90; i++) {
    const f = 0.02 + rnd() * 0.62,
      x = g.lx(f) + (spine(f) - g.lx(f)) * (0.1 + rnd() * 0.75),
      yy = g.y(f),
      l = 3 + rnd() * 6;
    lhatch += `<line x1="${x.toFixed(1)}" y1="${yy.toFixed(1)}" x2="${(x + l * 0.5).toFixed(1)}" y2="${(yy + l).toFixed(1)}"/>`;
  }
  o += `<g class="ns" style="stroke:${SHD2}" stroke-width="1" stroke-linecap="round" opacity=".55">${hatch}</g>`;
  o += `<g class="ns" style="stroke:${mixc('var(--mtn)', 'var(--shade)', 45)}" stroke-width="1" stroke-linecap="round" opacity=".45">${lhatch}</g>`;
  /* the zones still read on the body: a cold glacier band and a darker storm band */
  const zt = (id, f1, f2, col, a) =>
    `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${g.y(f2).toFixed(0)}" x2="0" y2="${g.y(f1).toFixed(0)}"><stop offset="0" stop-color="${col}" stop-opacity="0"/><stop offset=".3" stop-color="${col}" stop-opacity="${a}"/><stop offset=".7" stop-color="${col}" stop-opacity="${a}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient><polygon points="${band(f1, f2)}" fill="url(#${id})"/>`;
  o += zt('zgl', 0.36, 0.64, '#bfe6ff', 0.15) + zt('zst', 0.57, 0.78, '#0b0d1a', 0.13);
  o += `<polygon points="${band(F0, 1)}" fill="url(#mg)"/>`;

  /* snow cap: a jagged lower edge with couloirs reaching down the gullies; lit and shadow sides */
  const sx = (u, f) => (u < 0 ? g.pX + (g.lx(f) - g.pX) * -u : g.pX + (g.rx(f) - g.pX) * u),
    COUL = [-0.78, -0.5, -0.18, 0.2, 0.46, 0.74],
    sfv = u =>
      0.71 +
      0.045 * Math.abs(Math.sin(u * 7.3 + 1)) -
      0.02 * Math.cos(u * 15) -
      COUL.reduce((a, c, k) => a + (0.07 + (k % 2) * 0.04) * Math.exp(-(((u - c) / 0.035) ** 2)), 0);
  const sb = [];
  for (let i = 0; i <= 200; i++) {
    const u = 1 - i / 100;
    sb.push([sx(u, sfv(u)), g.y(sfv(u))]);
  }
  const fL = sfv(-1),
    fR = sfv(1),
    snowPts = R([
      ...fs.filter(f => f > fL).map(f => [g.lx(f), g.y(f)]),
      ...fs
        .filter(f => f > fR)
        .reverse()
        .map(f => [g.rx(f), g.y(f)]),
      ...sb,
    ]);
  o += `<clipPath id="sc"><polygon points="${snowPts}"/></clipPath><polygon points="${snowPts}" style="fill:var(--snow)"/>`;
  o += `<g clip-path="url(#sc)"><polygon points="${midFace}" style="fill:${mixc('var(--snow)', 'var(--shade)', 14)}"/><polygon points="${shadowFace}" style="fill:${mixc('var(--snow)', 'var(--shade)', 34)}"/><g style="fill:${mixc('var(--snow)', 'var(--shade)', 24)}">${gul}</g><g style="fill:${mixc('var(--snow)', 'var(--shade)', 22)}">${refl}</g></g>`;
  /* snow streaks below the cap along the ridges */
  let streak = '';
  for (const [a, b, bend] of RL.slice(0, 3)) {
    const p = ridge(a, b, -1, bend).slice(2, 11);
    streak += `<polyline points="${R(p)}"/>`;
  }
  o += `<g class="ns" fill="none" style="stroke:var(--snow)" stroke-width="1.6" stroke-linecap="round" opacity=".55">${streak}</g>`;

  /* forest on the lower slopes, darker in front */
  const inMtn = (f1, f2) => {
    const f = f1 + rnd() * (f2 - f1),
      u = 0.06 + rnd() * 0.88;
    return [g.lx(f) + (g.rx(f) - g.lx(f)) * u, g.y(f), f];
  };
  let tr = '',
    tr2 = '';
  for (let i = 0; i < 190; i++) {
    const [x, yy, f] = inMtn(0, 0.21),
      t = pine(x, yy, 3.5 + rnd() * 4.5);
    if (f > 0.1) tr += t;
    else tr2 += t;
  }
  o += `<g style="fill:${mixc('var(--shade)', 'var(--mtn)', 25)}">${tr}</g><g style="fill:${mixc('var(--shade)', '#000', 30)}">${tr2}</g>`;
  o += `<linearGradient id="ao" gradientUnits="userSpaceOnUse" x1="0" y1="${g.y(0.2).toFixed(0)}" x2="0" y2="${g.y(-0.02).toFixed(0)}"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity=".36"/></linearGradient><polygon points="${band(F0, 0.2)}" fill="url(#ao)"/>`;
  /* cliffs: strata and boulders */
  let rk = '',
    ro2 = '';
  for (let i = 0; i < 80; i++) {
    const [x, yy] = inMtn(0.19, 0.41),
      w = 6 + rnd() * 14,
      sl = 0.18 + rnd() * 0.12;
    rk += `<line x1="${x.toFixed(1)}" y1="${yy.toFixed(1)}" x2="${(x + w).toFixed(1)}" y2="${(yy + w * sl).toFixed(1)}"/>`;
  }
  for (let i = 0; i < 26; i++) {
    const [x, yy] = inMtn(0.2, 0.4),
      w = 4 + rnd() * 6;
    ro2 += `<polygon points="${R([
      [x - w, yy + w * 0.4],
      [x - w * 0.6, yy - w * 0.5],
      [x + w * 0.2, yy - w * 0.8],
      [x + w, yy - w * 0.1],
      [x + w * 0.7, yy + w * 0.4],
    ])}"/>`;
  }
  o += `<g style="fill:${mixc('var(--shade)', '#000', 22)}" opacity=".7">${ro2}</g><g class="ns" style="stroke:${mixc('var(--shade)', '#000', 30)}" stroke-width="1.2" stroke-linecap="round" opacity=".55">${rk}</g>`;
  /* glacier: crevasses */
  let cv = '';
  for (let i = 0; i < 34; i++) {
    const [x, yy] = inMtn(0.41, 0.59),
      w = 8 + rnd() * 14;
    cv += `<polyline points="${R([
      [x, yy],
      [x + w * 0.25, yy + 0.6],
      [x + w * 0.5, yy + 0.1],
      [x + w * 0.75, yy + 0.8],
      [x + w, yy + 0.3],
    ])}"/>`;
  }
  o += `<g class="ns" fill="none" stroke="#4f86b0" stroke-width="2" stroke-linecap="round" opacity=".45">${cv}</g><g class="ns" fill="none" stroke="#f2fbff" stroke-width="1" stroke-linecap="round" opacity=".7" transform="translate(0,-.5)">${cv}</g>`;
  /* volume: the light falls off across the body */
  o += `<linearGradient id="vol" gradientUnits="userSpaceOnUse" x1="${(g.pX - g.hb).toFixed(0)}" y1="0" x2="${(g.pX + g.hb).toFixed(0)}" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient><polygon points="${band(F0, 1)}" fill="url(#vol)"/>`;
  /* rim light: the lit edge, the spine near the top and the ridges catch the low sun */
  o += `<g class="ns" fill="none" style="stroke:var(--rim,var(--snow))" stroke-linecap="round" stroke-linejoin="round"><polyline points="${R(fsUp.map(f => [g.lx(f) + 0.6, g.y(f)]))}" stroke-width="2" opacity=".55"/><polyline points="${R(fs.filter(f => f > 0.45).map(f => [spine(f) - 0.6, g.y(f)]))}" stroke-width="1.4" opacity=".45"/><g stroke-width="1" opacity=".35">${rimL}</g></g>`;
  o += `<g class="ns"><polyline points="${R(fsUp.map(f => [g.rx(f), g.y(f)]))}" fill="none" stroke="#000" stroke-width="2" opacity=".2"/></g>`;
  /* soft clouds on the flanks */
  let mc = '';
  for (const [f, side, w] of [
    [0.47, -1, 0.9],
    [0.63, 1, 0.8],
    [0.3, 1, 1.1],
  ]) {
    const x = side < 0 ? g.lx(f) : g.rx(f),
      yy = g.y(f);
    for (let q = 0; q < 4; q++) {
      mc += `<ellipse cx="${(x + side * (q * 14 - 20) * w).toFixed(1)}" cy="${(yy + (q % 2 ? -4 : 3)).toFixed(1)}" rx="${(34 * w + 8).toFixed(1)}" ry="${(11 * w + 3).toFixed(1)}"/>`;
    }
  }
  o += `<g class="wdrift" fill="url(#soft)">${mc}</g>`;

  /* foothills in front of the foot: irregular mounds that overlap the base, with a forest on their crests */
  const BU = [
    [-1.02, 0.075, 0.2],
    [-0.72, 0.11, 0.24],
    [-0.4, 0.08, 0.2],
    [-0.08, 0.12, 0.26],
    [0.25, 0.085, 0.2],
    [0.55, 0.115, 0.25],
    [0.88, 0.08, 0.22],
    [1.12, 0.06, 0.18],
  ];
  const foot = x =>
    g.bY +
    g.hb * 0.055 -
    BU.reduce((a, [c, h, w]) => a + g.hb * h * Math.exp(-(((x - g.pX - c * g.hb) / (w * g.hb)) ** 2)), 0) +
    2.2 * Math.sin(x / 9) +
    1.6 * Math.sin(x / 23 + 2);
  const fx = [];
  for (let x = g.pX - GW * 4; x <= g.pX + GW * 4; x += Math.abs(x - g.pX) < g.hb * 1.5 ? 3 : GW / 30) fx.push(x);
  let ft = '';
  for (let i = 0; i < 300; i++) {
    const x = g.pX + (rnd() * 2.7 - 1.35) * g.hb,
      yy = foot(x) + 2 + rnd() * g.hb * 0.05;
    ft += pine(x, yy, 4.5 + rnd() * 7);
  }
  /* mist at the foot: it sits between the mountain and the foothills */
  const mistFoot = `<rect x="${(g.pX - GW * 2).toFixed(0)}" y="${(g.bY - g.hb * 0.16).toFixed(0)}" width="${GW * 4}" height="${(g.hb * 0.22).toFixed(0)}" fill="url(#mistv)"/>`;
  const foothills = `<linearGradient id="fh" gradientUnits="userSpaceOnUse" x1="0" y1="${(g.bY - g.hb * 0.08).toFixed(0)}" x2="0" y2="${(g.bY + g.hb * 0.07).toFixed(0)}"><stop offset="0" style="stop-color:${mixc('var(--shade)', 'var(--mtn)', 30)}"/><stop offset="1" style="stop-color:${mixc('var(--shade)', '#000', 38)}"/></linearGradient><polygon points="${R([[fx[0], g.bY + GH * 6], ...fx.map(x => [x, foot(x)]), [fx[fx.length - 1], g.bY + GH * 6]])}" fill="url(#fh)"/><g class="ns"><polyline points="${R(fx.filter(x => Math.abs(x - g.pX) < g.hb * 1.5).map(x => [x, foot(x)]))}" fill="none" style="stroke:var(--rim,var(--snow))" stroke-width="1" opacity=".3"/></g><g style="fill:${mixc('var(--shade)', '#000', 48)}">${ft}</g>`;
  const ground = `<linearGradient id="gd" gradientUnits="userSpaceOnUse" x1="0" y1="${g.bY.toFixed(0)}" x2="0" y2="${(g.bY + 130).toFixed(0)}"><stop offset="0" style="stop-color:${mixc('var(--far2)', 'var(--shade)', 60)}"/><stop offset="1" style="stop-color:${mixc('var(--shade)', '#000', 45)}"/></linearGradient><polygon points="${R([[gx[0], g.bY + GH * 6], ...gx.map(x => [x, g.bY + g.hb * 0.085 + g.hb * 0.012 * Math.sin(x / 37) + g.hb * 0.007 * Math.sin(x / 13 + 1)]), [gx[gx.length - 1], g.bY + GH * 6]])}" fill="url(#gd)"/>`;
  let gt2 = '';
  for (let i = 0; i < 110; i++) {
    const x = g.pX + (rnd() - 0.5) * GW * 1.4,
      yy = g.bY + g.hb * 0.1 + rnd() * g.hb * 0.2;
    gt2 += pine(x, yy, 5 + rnd() * 8);
  }
  let tf = '';
  for (let i = 0; i < 160; i++) {
    const x = g.pX + (rnd() - 0.5) * GW * 1.4,
      yy = g.bY + g.hb * 0.1 + rnd() * g.hb * 0.28;
    tf += `<polyline points="${R([
      [x - 2, yy],
      [x - 1, yy - 3],
      [x, yy],
      [x + 1, yy - 3.5],
      [x + 2, yy],
    ])}"/>`;
  }
  /* the near foreground: a dark rise with tall pines on both sides of the foot, framing the scene */
  const nearY = x => {
    const d = Math.abs(x - g.pX) / g.hb;
    return g.bY + g.hb * 0.25 + g.hb * 0.06 * Math.exp(-((d / 0.5) ** 2)) - g.hb * 0.17 * Math.exp(-(((d - 1.4) / 0.38) ** 2)) - g.hb * 0.04 * Math.exp(-(((d - 0.98) / 0.12) ** 2)) + 1.8 * Math.sin(x / 7) + 1.2 * Math.sin(x / 17 + 1);
  };
  let np = '';
  for (let i = 0; i < 90; i++) {
    const side = i % 2 ? 1 : -1,
      d = 0.82 + rnd() * 1.1,
      x = g.pX + side * d * g.hb;
    np += pine(x, nearY(x) + 4 + rnd() * 8, (8 + rnd() * 16) * Math.min(1, 0.35 + (d - 0.82) * 2.4));
  }
  const nearFg = `<polygon points="${R([[fx[0], g.bY + GH * 6], ...fx.map(x => [x, nearY(x)]), [fx[fx.length - 1], g.bY + GH * 6]])}"/>` + np;
  $('world').innerHTML =
    hillPoly +
    `<g style="fill:${mixc('var(--far2)', 'var(--shade)', 70)}">${gt}</g>` +
    o +
    mistFoot +
    foothills +
    ground +
    `<g style="fill:${mixc('var(--shade)', '#000', 55)}">${gt2}</g><g class="ns" fill="none" style="stroke:${mixc('var(--far2)', '#fff', 15)}" stroke-width="1" opacity=".5">${tf}</g>` +
    `<g style="fill:${mixc('var(--shade)', '#000', 64)}">${nearFg}</g>`;
  /* the route, sampled once */
  SC.rp = [];
  for (let i = 0; i <= 600; i++) {
    const f = i / 600;
    SC.rp.push([g.tx(f), g.y(f)]);
  }
}

/* the sky and the far ranges, in screen space (rebuilt when the size changes). r1 and r2 move with parallax. */
function buildBack() {
  const W = SC.W,
    H = SC.H,
    rnd = seeded(7);
  let o = `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;
  /* the low sun (or moon in the dark themes) and the glow it leaves on the horizon */
  const sp = sunPos(W, H),
    sunX = sp[0],
    sunY = sp[1];
  o += `<ellipse cx="${(W * 0.32).toFixed(0)}" cy="${(H * 0.7).toFixed(0)}" rx="${(W * 0.75).toFixed(0)}" ry="${(H * 0.45).toFixed(0)}" fill="url(#hglow)"/>`;
  o += `<circle cx="${sunX.toFixed(0)}" cy="${sunY.toFixed(0)}" r="${(H * 0.3).toFixed(0)}" fill="url(#halo)"/><circle cx="${sunX.toFixed(0)}" cy="${sunY.toFixed(0)}" r="${(H * 0.042).toFixed(1)}" style="fill:var(--sun,var(--snow))" opacity=".92"/>`;
  /* stars: fade out toward the horizon; a few twinkle */
  let stars = '';
  for (let i = 0; i < 170; i++) {
    const y = rnd() * H * 0.62,
      x = rnd() * W,
      r = 0.4 + rnd() * rnd() * 1.6,
      a = Math.max(0, 1 - y / (H * 0.62)) ** 1.2,
      tw = rnd() < 0.14;
    stars += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" opacity="${a.toFixed(2)}"${tw ? ` class="twinkle" style="animation-delay:-${(rnd() * 2.2).toFixed(2)}s"` : ''}/>`;
  }
  o += `<g style="fill:var(--snow);opacity:var(--stars)">${stars}</g>`;
  let rib = '';
  for (const [ph, yb, amp] of [
    [0, 0.16, 0.07],
    [1.7, 0.26, 0.05],
  ]) {
    const pts = [];
    for (let i = 0; i <= 40; i++) pts.push([(W * i) / 40, H * yb + Math.sin((i / 40) * Math.PI * 2.2 + ph) * H * amp]);
    const q = R(pts);
    rib += `<polyline points="${q}" fill="none" stroke="url(#aur)" stroke-width="46" opacity=".18" stroke-linecap="round"/><polyline points="${q}" fill="none" stroke="url(#aur)" stroke-width="18" opacity=".3" stroke-linecap="round"/><polyline points="${q}" fill="none" stroke="url(#aur)" stroke-width="4" opacity=".55" stroke-linecap="round"/>`;
  }
  o += `<g style="opacity:var(--aurora)">${rib}</g>`;

  /* a mountain range: sharp peaks, lit left faces, shaded right faces, snow on the tallest peaks */
  const range = (base, amp, s, fill, snow, shadeA, dx = 0) => {
    const yb = H * (0.78 - base),
      pts = [];
    for (let i = -30; i <= 150; i++) {
      const u = i / 120 - dx,
        h =
          0.62 * Math.pow(1 - Math.abs(Math.sin(u * 4.2 + s)), 1.5) +
          0.26 * Math.pow(1 - Math.abs(Math.sin(u * 10.5 + 2 * s)), 2) +
          0.08 * Math.sin(u * 29 + 3 * s);
      /* a shifted range keeps one tall peak where it was moved; its neighbours stay low */
      const env = dx ? 0.5 + 0.5 * Math.exp(-(((u - 0.51) / 0.3) ** 2)) : 1;
      pts.push([(u + dx) * W, yb - amp * H * h * env]);
    }
    let r = `<polygon points="${R([[-W * 0.3, H * 3], ...pts, [W * 1.3, H * 3]])}" style="fill:${fill}"/>`;
    const peaks = [];
    for (let i = 1; i < pts.length - 1; i++) if (pts[i][1] < pts[i - 1][1] && pts[i][1] <= pts[i + 1][1]) peaks.push(i);
    let sn = '',
      sh = '';
    for (const i of peaks) {
      let j = i + 1;
      while (j < pts.length - 1 && pts[j + 1][1] >= pts[j][1]) j++;
      const top = pts[i],
        dep = yb - top[1];
      if (dep < amp * H * 0.18) continue;
      /* shadow face: from the peak down its right side to the foot */
      sh += `<polygon points="${R([...pts.slice(i, j + 1), [pts[j][0], yb], [top[0] + (pts[j][0] - top[0]) * 0.25, yb]])}"/>`;
      if (snow && dep > amp * H * 0.45) {
        const cap = dep * 0.3,
          lim = top[1] + cap;
        let a = i,
          b = i;
        while (a > 0 && pts[a - 1][1] < lim) a--;
        while (b < pts.length - 1 && pts[b + 1][1] < lim) b++;
        const edge = [];
        const x0 = pts[a][0],
          x1 = pts[b][0];
        for (let k = 0; k <= 6; k++) edge.push([x1 + ((x0 - x1) * k) / 6, lim + (k % 2 ? cap * 0.35 : -cap * 0.1)]);
        sn += `<polygon points="${R([...pts.slice(a, b + 1), ...edge])}"/>`;
      }
    }
    r += `<g style="fill:var(--snow)" opacity=".85">${sn}</g>`;
    const gid = 'rs' + Math.round(base * 100);
    r += `<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="0" y1="${(yb - amp * H).toFixed(0)}" x2="0" y2="${yb.toFixed(0)}"><stop offset="0" style="stop-color:${mixc('var(--shade)', 'var(--sky1)', 35)}" stop-opacity="${shadeA}"/><stop offset=".55" style="stop-color:${mixc('var(--shade)', 'var(--sky1)', 35)}" stop-opacity="${(shadeA * 0.7).toFixed(2)}"/><stop offset="1" style="stop-color:${mixc('var(--shade)', 'var(--sky1)', 35)}" stop-opacity="0"/></linearGradient>`;
    r += `<g fill="url(#${gid})">${sh}</g>`;
    return r;
  };
  const haze = (id, a, y0) =>
    `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${(H * y0).toFixed(0)}" x2="0" y2="${(H * 0.92).toFixed(0)}"><stop offset="0" style="stop-color:var(--sky2)" stop-opacity="0"/><stop offset="1" style="stop-color:var(--glow,var(--sky2))" stop-opacity="${a}"/></linearGradient><rect x="${-W * 0.3}" width="${W * 1.6}" height="${H}" fill="url(#${id})"/>`;
  /* clouds between the layers: some behind the far range, some in front of it */
  const c1 = ['', ''],
    c2 = ['', ''],
    add = (c, b) => ((c[0] += b[0]), (c[1] += b[1]));
  for (let i = 0; i < 4; i++) add(c1, cloudBank(W * (0.05 + i * 0.3 + rnd() * 0.08), H * (0.4 + rnd() * 0.08), W * (0.16 + rnd() * 0.1), H * (0.05 + rnd() * 0.025), rnd));
  for (let i = 0; i < 3; i++) add(c2, cloudBank(W * (0.12 + i * 0.38 + rnd() * 0.1), H * (0.56 + rnd() * 0.06), W * (0.2 + rnd() * 0.12), H * (0.045 + rnd() * 0.02), rnd));
  const cl = (c, a) => `<g fill="url(#cloudg)" opacity="${a}">${c[0]}</g><g style="fill:${mixc('var(--sun,var(--snow))', 'var(--sky2)', 30)}" opacity="${(a * 0.55).toFixed(2)}">${c[1]}</g>`;
  const far0 = mixc('var(--far1)', 'var(--sky1)', 45);
  o +=
    `<g id="r1"><g class="drift slow2">${cl(c1, 0.75)}</g>${range(0.36, 0.3, 2.3, far0, 1, 0.22)}${haze('hz0', 0.5, 0.25)}${range(0.28, 0.24, 1, 'var(--far1)', 1, 0.3, -0.45)}<g class="drift">${cl(c2, 0.8)}</g></g>` +
    `${haze('hz1', 0.45, 0.3)}<g id="r2">${range(0.12, 0.15, 4, 'var(--far2)', 0, 0.32)}${SC.extraBack ? SC.extraBack(W, H) : ''}</g>${haze('hz2', 0.28, 0.4)}`;
  $('back').innerHTML = o;
}

function resize() {
  const s = svgEl(),
    W = s.clientWidth,
    H = s.clientHeight;
  if (!W || !H) return;
  const first = !SC.W;
  SC.W = W;
  SC.H = H;
  if (!SC.g) buildWorld();
  buildBack();
  /* only the first layout picks the view: later resizes keep the same scale, so the mountain never shrinks when panels open or close */
  if (first || !cam.c) {
    const t = target(cam.mode || 'near');
    cam.k = t.k;
    cam.c = t.c;
  }
  SC.fxKey = '';
  frame();
}
