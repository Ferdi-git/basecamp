/* one frame: move the world, parallax the far ranges, redraw the marks, fade the weather */
function frame() {
  if (!SC.W || !SC.g) return;
  const W = SC.W,
    H = SC.H,
    v = view(),
    k = v.k;
  $('world').setAttribute(
    'transform',
    `matrix(${k.toFixed(5)},0,0,${k.toFixed(5)},${(v.cX - cam.c[0] * k).toFixed(2)},${(v.cY - cam.c[1] * k).toFixed(2)})`
  );
  const px = (cam.c[0] / GW - 0.5) * W,
    py = (cam.c[1] / GH - 0.5) * H;
  /* web app: rebuild the far layer when what it shows changes (friends' mountains) */
  if (SC.backKey) {
    const bk = SC.backKey();
    if (bk !== SC.bk) {
      SC.bk = bk;
      buildBack();
    }
  }
  const r1 = $('r1'),
    r2 = $('r2');
  if (r1) r1.setAttribute('transform', `translate(${(-px * 0.06).toFixed(1)},${(-py * 0.06 * 0.4).toFixed(1)})`);
  if (r2) r2.setAttribute('transform', `translate(${(-px * 0.14).toFixed(1)},${(-py * 0.14 * 0.4).toFixed(1)})`);
  $('marks').innerHTML = marks(v);
  /* the weather of the zone you are looking at (the middle of the view), not the one you stand in */
  let zn = SC.preview;
  if (zn < 0) {
    zn = 0;
    for (let i = 1; i < 5; i++) if (cam.c[1] <= SC.g.y(i / 5)) zn = i;
  }
  weather(W, H, zn, cam.k);
}

function marks(v) {
  const W = SC.W,
    H = SC.H,
    g = SC.g,
    C = v.C,
    p = P(),
    sel = UI.sel,
    foc = UI.focus;
  const S2 = q => q[0].toFixed(1) + ',' + q[1].toFixed(1),
    PP = a => a.map(q => S2(C(q))).join(' ');
  const off = (x, y, m = 40) => x < -m || x > W + m || y < -m || y > H + m;
  const a = vAlt(p),
    TOP = VSUM(),
    one = vSkill(),
    cf = a / TOP,
    ms = clamp(cam.k / 1.4, 0.55, 1);
  let o = '';
  /* zone lines and labels (one line when zoomed far out) */
  /* SC.lite (web app full screen): only the route, the summit flag and you */
  /* SC.fade (web app full screen) eases the details in and out between 0 and 1 instead of switching them */
  const fade = SC.lite ? 0 : SC.fade == null ? 1 : SC.fade,
    lite = fade <= 0,
    fo = fade < 1 ? `<g opacity="${fade.toFixed(2)}">` : '',
    fc = fo ? '</g>' : '';
  const gap = (g.sp * v.k) / 5;
  /* SC.zoneDraw (web app full screen) draws the zones its own way, on the mountain itself */
  o += fo;
  if (!lite && SC.zoneDraw) o += SC.zoneDraw(C, g, W, H, TOP);
  for (let i = 0; i <= 5 && !lite && !SC.zoneDraw; i++) {
    const f = i / 5,
      yy = C([0, g.y(f)])[1];
    if (i > 0 && i < 5 && yy > -2 && yy < H + 2)
      o += `<line x1="0" x2="${W}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}" style="stroke:var(--sink,var(--ink))" stroke-dasharray="2 5" opacity=".28"/>`;
    if (yy < 70 || yy > H - 4 || (SC.zoneText && !SC.zoneText())) continue;
    const nm = i < 5 ? (W < 520 ? ZS : ZN)[i] : 'Summit',
      al = i === 0 ? '0 m' : fmt(TOP * f) + ' m';
    if (gap < 40)
      o += `<text x="12" y="${(i < 5 ? yy - 7 : yy + 4).toFixed(1)}"><tspan class="big" font-weight="600">${nm}</tspan> ${al}</text>`;
    else
      o += `<text x="12" y="${(i < 5 ? yy - 20 : yy + 4).toFixed(1)}" class="big">${nm}</text><text x="12" y="${(i < 5 ? yy - 6 : yy + 18).toFixed(1)}">${al}</text>`;
  }
  o += fc;
  /* route and the part you've climbed */
  const dp = SC.rp.filter((q, i) => i / 600 <= cf);
  dp.push(g.pt(a));
  o += `<polyline points="${PP(SC.rp)}" fill="none" style="stroke:var(--route)" stroke-width="1.6" stroke-dasharray="3 5" opacity=".55"/>`;
  o += `<polyline points="${PP(dp)}" fill="none" style="stroke:var(--acc)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
  /* summit flag */
  const [fx, fy] = C([g.pX, g.pY]),
    fl = 24 * ms;
  if (!off(fx, fy, 80))
    o += `<line x1="${fx.toFixed(1)}" y1="${fy.toFixed(1)}" x2="${fx.toFixed(1)}" y2="${(fy - fl).toFixed(1)}" style="stroke:var(--sink,var(--ink))" stroke-width="1.5"/><polygon points="${R(
      [
        [fx, fy - fl],
        [fx + fl * 0.7, fy - fl * 0.8],
        [fx, fy - fl * 0.58],
      ]
    )}" style="fill:var(--acc)"/>`;
  /* refuges between zones */
  o += fo;
  for (let i = 1; i < 5 && !lite; i++) {
    const [x, y] = C(g.pt((TOP * i) / 5));
    if (off(x, y)) continue;
    o += `<g data-k="ref:${i}" tabindex="0" role="button" aria-label="Refuge ${i}, end of the ${ZN[i - 1]}"><title>Refuge ${i}</title><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="18" fill="transparent"/><polygon class="ring" points="${R(
      [
        [x - 9 * ms, y + 6 * ms],
        [x + 9 * ms, y + 6 * ms],
        [x + 9 * ms, y - 2 * ms],
        [x, y - 11 * ms],
        [x - 9 * ms, y - 2 * ms],
      ]
    )}" style="fill:var(--panel);stroke:var(--sink,var(--ink))" stroke-width="1.5"/></g>`;
  }
  /* obstacles */
  const b = blockOf(p),
    rightRoom = W - sideW();
  for (const ob of lite ? [] : VOBS()) {
    const [x, y] = C(g.pt(ob.h));
    if (off(x, y)) continue;
    const bl = !one && b && b.key === ob.key,
      ps = !!p.passed[ob.key],
      rt = x < rightRoom * 0.6;
    o += `<g data-k="ob:${esc(ob.key)}" tabindex="0" role="button" aria-label="${esc(ob.name)}, an obstacle at ${fmt(ob.h)} m" opacity="${ps ? 0.5 : 1}"><title>${esc(ob.name)}</title><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="18" fill="transparent"/>${obIcon(ob.name, x, y, ms, bl)}</g>`;
    if (bl)
      o += `<text x="${(rt ? x + 18 : x - 18).toFixed(1)}" y="${(y - 10).toFixed(1)}" text-anchor="${rt ? 'start' : 'end'}" class="lbl">${esc(ob.name)}: needs ${esc(sk(ob.s).name)}</text>`;
  }
  /* cleared camps, where you cleared them */
  const fsel = foc && foc.t === 'camp' ? foc : null;
  for (const s of VIEWX.on || lite ? [] : one ? [one] : SK) {
    const pos = one ? vDonePos(p, s) : null;
    for (const c of s.camps) {
      const d = p.done[ckey(s.id, c.id)];
      if (!d) continue;
      const [x, y] = C(g.pt(pos ? pos[c.id] : d.a || 0));
      if (off(x, y)) continue;
      const on = fsel && fsel.s === s.id && fsel.c === c.id;
      o += `<g data-k="camp:${esc(s.id)}:${esc(c.id)}" tabindex="0" role="button" aria-label="Cleared camp: ${esc(c.n)}"><title>${esc(c.n)}</title><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="16" fill="transparent"/><circle class="ring" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${((on ? 8 : 6) * ms).toFixed(1)}" fill="${s.col}" style="stroke:var(--bg)" stroke-width="${ms < 0.8 ? 1.5 : 2}"/></g>`;
      if (on) {
        const rt = x < rightRoom * 0.6;
        o += `<text x="${(rt ? x + 14 : x - 14).toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${rt ? 'start' : 'end'}" class="lbl">${esc(c.n)}</text>`;
      }
    }
  }
  /* camps ahead: anonymous until you click one */
  const mark = (s, c, alt, near) => {
    const [x, y] = C(g.pt(alt));
    if (off(x, y)) return;
    const on = fsel && fsel.s === s.id && fsel.c === c.id,
      r = (near ? 8 : 5) * ms;
    o += `<g data-k="camp:${esc(s.id)}:${esc(c.id)}" tabindex="0" role="button" aria-label="${near ? 'An open ' + esc(s.name) + ' camp' : 'A ' + esc(s.name) + ' camp ahead'}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="16" fill="transparent"/>${near && !reduced() ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" class="pulse" fill="${s.col}"/>` : ''}<circle class="ring" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" style="fill:var(--panel)" stroke="${s.col}" stroke-width="${on ? 4 : 2}" opacity="${near || on ? 1 : 0.75}"/>${
      c.ms
        ? `<g class="ns" opacity="${near || on ? 1 : 0.8}"><line x1="${x.toFixed(1)}" y1="${(y - r).toFixed(1)}" x2="${x.toFixed(1)}" y2="${(y - r - 16 * ms).toFixed(1)}" style="stroke:var(--snow)" stroke-width="1.6"/><polygon points="${R(
            [
              [x, y - r - 16 * ms],
              [x + 11 * ms, y - r - 12 * ms],
              [x, y - r - 8 * ms],
            ]
          )}" fill="${s.col}"/></g>`
        : ''
    }</g>`;
    if (on) {
      const rt = x < rightRoom * 0.6;
      o += `<text x="${(rt ? x + r + 8 : x - r - 8).toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${rt ? 'start' : 'end'}" class="lbl">${esc(c.n)}</text>`;
    }
  };
  if (VIEWX.on || lite) {
    /* a friend's mountain, or full screen: no camps */
  } else if (sel === 'all') {
    for (const s of SK) {
      const i = nextIdx(s.id, p);
      if (i >= 0) mark(s, s.camps[i], Math.min(SUM, a + metres(s.camps[i])), true);
    }
  } else if (sk(sel)) {
    const s = sk(sel),
      op = openIdx(s.id, p);
    let acc = a;
    s.camps.forEach((c, i) => {
      if (isDone(s.id, c.id, p)) return;
      acc = Math.min(TOP, acc + metres(c));
      mark(s, c, acc, op.includes(i));
    });
  }
  /* friends' climbers (web app: SC.extraMarks) */
  if (SC.extraMarks) o += SC.extraMarks(C, g, ms, off);
  o += fc;
  /* you (not while visiting a friend) */
  /* web app: the friend you visit stands where you would (SC.visitMarks), outside the idle fade */
  if (VIEWX.on) return o + (SC.visitMarks ? SC.visitMarks(C, g, ms, off) : '');
  const [cx, cy] = C(g.pt(a));
  o += `<g data-k="me" tabindex="0" role="button" aria-label="You, at ${fmt(a)} m"><title>You, ${fmt(a)} m</title>${reduced() ? '' : `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="7" class="pulse" style="fill:var(--acc)"/>`}<circle class="ring" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(8 * Math.max(ms, 0.7)).toFixed(1)}" style="fill:var(--acc);stroke:var(--bg)" stroke-width="3"/></g>`;
  return o;
}

/* one drawing per kind of obstacle (its name follows the zone): a fallen tree, a rockfall, a crevasse, an ice
   wall, a snow cornice. The outline turns to the accent colour, thicker, when it blocks you. */
function obIcon(name, x, y, ms, bl) {
  const P = a => R(a.map(([u, w]) => [x + u * ms, y + w * ms])),
    st = bl ? 'var(--acc)' : 'var(--snow)',
    sw = bl ? 3 : 1.5,
    ring = `class="ring" style="fill:var(--shade);stroke:${st}" stroke-width="${sw}" stroke-linejoin="round"`,
    line = (a, o) => `<polyline points="${P(a)}" fill="none" style="stroke:${st}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" opacity="${o || 0.85}"/>`;
  switch (name) {
    case 'Fallen tree':
      return (
        `<polygon ${ring} points="${P([[-13, 3], [8, -6], [11, -1], [-10, 8]])}"/>` +
        `<ellipse cx="${(x + 9.5 * ms).toFixed(1)}" cy="${(y - 3.5 * ms).toFixed(1)}" rx="${(2.6 * ms).toFixed(1)}" ry="${(3.4 * ms).toFixed(1)}" transform="rotate(-24 ${(x + 9.5 * ms).toFixed(1)} ${(y - 3.5 * ms).toFixed(1)})" style="fill:var(--snow);stroke:${st}" stroke-width="1.2"/>` +
        line([[-5, 2], [-8, -5], [-11, -6]]) +
        line([[0, 0], [1, -6]])
      );
    case 'Rockfall':
      return (
        `<polygon ${ring} points="${P([[-12, 7], [-9, -3], [-2, -7], [5, -3], [6, 7]])}"/>` +
        `<polygon ${ring} points="${P([[5, 7], [7, 1], [12, 0], [14, 7]])}"/>` +
        `<polygon ${ring} points="${P([[6, -9], [9, -12], [12, -9], [9, -6]])}"/>` +
        line([[-6, -1], [-2, 2], [1, 0]], 0.6)
      );
    case 'Crevasse':
      return (
        `<polygon ${ring} points="${P([[-13, 6], [-9, -4], [9, -6], [13, 6]])}" />` +
        `<polygon points="${P([[-3, -5], [0, -1], [-2, 2], [1, 6], [4, 6], [2, 2], [4, -1], [2, -5.5]])}" style="fill:var(--sink,#1b1230);stroke:${st}" stroke-width="1" stroke-linejoin="round"/>`
      );
    case 'Ice wall':
      return (
        `<polygon ${ring} points="${P([[-12, 7], [-11, -6], [-6, -9], [-1, -7], [4, -10], [10, -7], [12, 7]])}"/>` +
        line([[-6, -6], [-6, 6]], 0.6) +
        line([[-1, -4], [-1, 6]], 0.6) +
        line([[5, -7], [5, 6]], 0.6) +
        line([[-12, 2], [12, 2]], 0.4)
      );
    default:
      /* Cornice: a lip of snow hanging over the drop */
      return (
        `<path ${ring} d="M${(x - 13 * ms).toFixed(1)} ${(y + 7 * ms).toFixed(1)} L${(x - 9 * ms).toFixed(1)} ${(y - 4 * ms).toFixed(1)} Q${(x + 2 * ms).toFixed(1)} ${(y - 14 * ms).toFixed(1)} ${(x + 14 * ms).toFixed(1)} ${(y - 6 * ms).toFixed(1)} Q${(x + 9 * ms).toFixed(1)} ${(y - 2 * ms).toFixed(1)} ${(x + 6 * ms).toFixed(1)} ${(y + 1 * ms).toFixed(1)} L${(x + 7 * ms).toFixed(1)} ${(y + 7 * ms).toFixed(1)} Z"/>` +
        line([[-6, -4], [2, -9], [10, -7]], 0.6)
      );
  }
}

/* confetti in a skill's colour, from a point on the mountain */
function burstAt(alt, col) {
  if (reduced() || !SC.W) return;
  /* web app, photo view: the confetti start from you on the photo (SC.burstPt gives a point on the screen) */
  const sp = SC.burstPt && SC.burstPt(alt),
    [x, y] = sp || view().C(SC.g.pt(alt));
  if (x < 0 || y < 0 || x > SC.W || y > SC.H) return;
  const box = $('burst'),
    cols = [col, 'var(--acc)', 'var(--snow)', col];
  let h = '';
  for (let i = 0; i < 18; i++) {
    const an = (Math.PI * 2 * i) / 18 + Math.random() * 0.3,
      d = 40 + Math.random() * 60;
    h += `<i style="left:${(x - 4).toFixed(0)}px;top:${(y - 4).toFixed(0)}px;background:${cols[i % 4]};--dx:${(Math.cos(an) * d).toFixed(0)}px;--dy:${(Math.sin(an) * d - 20).toFixed(0)}px;animation-delay:${(Math.random() * 0.08).toFixed(2)}s"></i>`;
  }
  box.innerHTML = h;
  clearTimeout(SC.bt);
  SC.bt = setTimeout(() => {
    box.innerHTML = '';
  }, 1400);
}
