/* The showcase in a milestone's card, and the wall that gathers every piece (a modal sheet, kind 'wall'). */
const SHI = {
  pic: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="2.5"/><path d="m4.5 14 4-4.5 3 3 2-2 2.5 3"/><circle cx="13" cy="7.5" r="1.2"/></svg>',
  link: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M8.5 11.5a3.5 3.5 0 0 0 5 0l2.5-2.5a3.5 3.5 0 0 0-5-5l-1 1"/><path d="M11.5 8.5a3.5 3.5 0 0 0-5 0L4 11a3.5 3.5 0 0 0 5 5l1-1"/></svg>',
  play: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="rgba(0,0,0,.45)"/><path d="M8 6.2v7.6l6-3.8Z" fill="#fff"/></svg>',
  code: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 6-4 4 4 4M13 6l4 4-4 4"/></svg>',
};
const isRepo = u => /^(github\.com|gitlab\.com|bitbucket\.org|codeberg\.org)$/.test(linkHost(u));
const mediaTag = (x, cls, big) =>
  x.k === 'video'
    ? `<video class="${cls}" src="${esc(assetSrc(x.id))}" preload="metadata" playsinline ${big ? 'controls' : 'muted'}></video>`
    : `<img class="${cls}" src="${esc(assetSrc(x.id))}" alt="${big ? esc(x.t) : ''}" loading="lazy" decoding="async">`;
const linkTag = (x, cls) =>
  `<a class="${cls}" href="${esc(safeUrl(x.u) || '#')}" target="_blank" rel="noopener noreferrer">${isRepo(x.u) ? SHI.code : SHI.link}<span>${esc(x.t)}</span><small>${esc(linkHost(x.u))}</small></a>`;

/* the card section, for a milestone */
function showSection(sid, cp) {
  const k = ckey(sid, cp.id),
    items = showOf(sid, cp.id),
    busy = SHOWX.busy === k;
  let h = `<div class="show"><p class="ck shh"><span>Showcase${items.length ? `, ${plural(items.length, 'piece')}` : ''}</span><button class="link" data-a="wall">See the wall</button></p>`;
  if (items.length)
    h += `<div class="shg">${items
      .map(
        (x, i) =>
          `<div class="shc${x.k === 'link' ? ' isl' : ''}">${
            x.k === 'link'
              ? linkTag(x, 'shl')
              : `<button class="sht" data-a="shview" data-i="${i}" aria-label="View ${esc(x.t)}">${mediaTag(x, 'shm')}${x.k === 'video' ? `<i class="shp">${SHI.play}</i>` : ''}</button>`
          }<button class="shx" data-a="shdel" data-i="${i}" aria-label="Remove ${esc(x.t)} from the showcase" title="Remove">&times;</button></div>`
      )
      .join('')}</div>`;
  else
    h += `<p class="ck shempty">Attach a render, a video or a link to the repo: it goes on your showcase wall.</p>`;
  if (busy) h += `<div class="think"><span class="dots3"><i></i><i></i><i></i></span> Uploading</div>`;
  if (SHOWX.link === k)
    h += `<form class="shform"><input name="u" type="url" inputmode="url" maxlength="600" placeholder="https://github.com/you/project" aria-label="Link to add to ${esc(cp.n)}" required><input name="t" maxlength="80" placeholder="Title (optional)" aria-label="Title of the link"><div class="row"><button class="go">Add link</button><button type="button" class="ghost" data-a="shcancel">Cancel</button></div></form>`;
  else
    h += `<div class="shadd">${SHOWX.ns ? `<button class="ghost" data-a="shup" ${busy ? 'disabled' : ''}>${SHI.pic}<span>Render or video</span></button>` : ''}<button class="ghost" data-a="shlink">${SHI.link}<span>Link</span></button></div>`;
  return h + `</div>`;
}

/* the wall */
function renderWall(sh) {
  const groups = wallGroups(),
    media = wallMedia(groups),
    all = groups.reduce((t, g) => t + g.ms.length, 0),
    full = groups.reduce((t, g) => t + g.ms.filter(m => m.items.length).length, 0),
    pieces = groups.reduce((t, g) => t + g.ms.reduce((a, m) => a + m.items.length, 0), 0);
  if (SHOWX.media) {
    const list = wallList();
    if (SHOWX.view != null && !list[SHOWX.view]) SHOWX.view = null;
    return SHOWX.view != null ? renderWallView(sh, list, SHOWX.view) : SHOWX.wall(sh, list);
  }
  if (SHOWX.view != null && !media[SHOWX.view]) SHOWX.view = null;
  if (SHOWX.view != null) return renderWallView(sh, media, SHOWX.view);
  const body = groups
    .filter(g => g.ms.length)
    .map(g => {
      const has = g.ms.filter(m => m.items.length),
        empty = g.ms.filter(m => !m.items.length);
      return (
        `<section class="wgrp" style="--sc:${esc(g.s.col)}"><h3>${tile(g.s)}<span>${esc(g.s.name)}</span><small>${has.length} of ${g.ms.length} milestones</small></h3>` +
        (has.length
          ? `<div class="wgrid">${has
              .map(m =>
                m.items
                  .map(x => {
                    const cap = `<figcaption><b>${esc(m.c.n)}</b><span>${esc(x.t)}${x.at ? ' · ' + fmtDate(x.at) : ''}</span></figcaption>`;
                    if (x.k === 'link') return `<figure class="wt wl">${linkTag(x, 'wm')}${cap}</figure>`;
                    const i = media.findIndex(q => q.x === x);
                    return `<figure class="wt"><button class="wm" data-wview="${i}" aria-label="Open ${esc(x.t)}">${mediaTag(x, 'shm')}${x.k === 'video' ? `<i class="shp">${SHI.play}</i>` : ''}</button>${cap}</figure>`;
                  })
                  .join('')
              )
              .join('')}</div>`
          : '') +
        (empty.length
          ? `<p class="wempty"><span class="ck">${has.length ? 'Still empty:' : 'Nothing yet. Milestones:'}</span>${empty
              .map(
                m =>
                  `<button class="wchip${isDone(g.s.id, m.c.id) ? ' d' : ''}" data-wopen data-s="${esc(g.s.id)}" data-c="${esc(m.c.id)}" title="${isDone(g.s.id, m.c.id) ? 'Cleared: add what you made' : 'Not cleared yet'}">${esc(m.c.n)}</button>`
              )
              .join('')}</p>`
          : '') +
        `</section>`
      );
    })
    .join('');
  sh.innerHTML =
    `<div class="shead"><h2 id="mtitle">Showcase wall</h2><span class="ck">${plural(pieces, 'piece')}, ${full} of ${all} milestones</span><button class="mini2" data-x aria-label="Close">&times;</button></div>` +
    `<div class="sbody wall">${pieces ? '' : `<p class="wintro">Your portfolio builds itself as you climb. Open a milestone and attach a render, a video or a link to the repo: it shows up here. Click a milestone below to start.</p>`}${body}</div>`;
}
function renderWallView(sh, media, i) {
  const m = media[i],
    n = media.length;
  sh.innerHTML =
    `<div class="shead"><button class="mini2" data-wback aria-label="Back to the wall" title="Back to the wall">&lsaquo;</button><h2 id="mtitle">${esc(m.c.n)}</h2><span class="ck">${i + 1} of ${n}</span><button class="mini2" data-x aria-label="Close">&times;</button></div>` +
    `<div class="sbody wview"><div class="wbig">${mediaTag(m.x, 'shm wbm', true)}</div><p class="ck">${esc(m.x.t)} · ${esc(m.s.name)}${m.x.at ? ' · ' + fmtDate(m.x.at) : ''}</p></div>` +
    `<div class="sfoot">${n > 1 ? `<button class="ghost" data-wnav="-1" aria-label="Previous piece">&lsaquo; Previous</button><button class="ghost" data-wnav="1" aria-label="Next piece">Next &rsaquo;</button>` : ''}<a class="ghost" href="${esc(assetSrc(m.x.id))}" target="_blank" rel="noopener">Full size</a><button class="go" data-wopen data-s="${esc(m.s.id)}" data-c="${esc(m.c.id)}">Open the camp</button></div>`;
}
function wallNav(step) {
  const n = wallList().length;
  if (SHOWX.view == null || !n) return;
  SHOWX.view = (SHOWX.view + step + n) % n;
  renderModal();
}
function wallClick(b, d) {
  if ('wview' in d) {
    SHOWX.view = +d.wview;
    renderModal();
  } else if ('wback' in d) {
    SHOWX.view = null;
    renderModal();
  } else if ('wnav' in d) wallNav(+d.wnav);
  else if ('wopen' in d) openCampFromWall(d.s, d.c);
  else if (SHOWX.click) SHOWX.click(b, d);
}
