/* ---------- "How it works" sheet ---------- */
function renderHow(sh) {
  const lim = LIMIT();
  const card = (t, b) => `<div class="how"><h3>${t}</h3><p>${b}</p></div>`;
  sh.innerHTML =
    `<div class="shead"><h2 id="mtitle">How Basecamp works</h2><button class="mini2" data-x aria-label="Close">&times;</button></div><div class="sbody"><div class="howgrid">` +
    card(
      'One mountain',
      `On the Basecamp view, every skill climbs the <b>same mountain</b>: clearing camps${IS_WEB ? '' : ' and logging sessions'} raises your altitude, whatever the skill. Open a skill to see <b>its own mountain</b>: half its route done is half the way up.`
    ) +
    card(
      'Metres',
      `A camp is worth <b>S ${SIZE_M.S} m, M ${SIZE_M.M} m or L ${SIZE_M.L} m</b>, plus ${MS_BONUS} m for a big milestone.${IS_WEB ? '' : ` A logged work session adds <b>${SESSION_M} m</b>.`}`
    ) +
    card(
      'Zones and refuges',
      'Five zones: <b>Forest, Cliffs, Glacier, Storm ridge, Summit ridge</b>. A refuge marks each new one. Zoom in around you to feel its weather.'
    ) +
    card(
      'Obstacles',
      `Each big milestone puts an obstacle on the mountain. It only blocks you if its skill went <b>${lim} days</b> without ${IS_WEB ? 'a' : 'a session or'} new camp. A ${IS_WEB ? '' : 'session or '}new camp in that skill clears it, and the metres you banked meanwhile are released.`
    ) +
    card(
      'Camps and steps',
      `Every camp up to the next big milestone is open at once: clear them in any order. A 42 milestone is its own step: it unlocks once every project of its stage is done. Each camp has steps to tick; add your own${IS_WEB ? '' : ' or let the guide break a camp down'}. Camps further ahead stay hidden until you click them.`
    ) +
    (IS_WEB
      ? ''
      : card(
          'Showcase',
          'Each big milestone has a showcase: attach a <b>render, a video or a link</b> to the repo. The wall (the picture button at the top) gathers them into your portfolio.'
        )) +
    (IS_WEB
      ? card(
          'I just did…',
          'Did something that is not on your route yet? Press <b>I just did…</b> under the altitude (the <b>+</b> on a phone): name it, pick its size, and it goes on the route as a cleared camp.'
        ) +
        card(
          'Saving',
          'Your climb saves to <b>your Basecamp account</b>, private to you, so it is the same on the school computers and on your phone. Offline, changes wait on the device and sync when you are back. The dot at the top shows the save status.'
        )
      : card(
          'Guides',
          'Each skill has a <b>Claude guide</b> that knows your roadmap, camps and steps. It can offer to log a session or clear a camp; you confirm with one click. Your other Claude chats can log sessions here too: Settings, Guides shows what to paste in each project.'
        ) +
        card(
          'Saving',
          'Your climb saves to <b>your Claude account</b>, private to you, so it is the same on the school computers and on your phone. The dot at the top shows the save status.'
        )) +
    card(
      'Moving around',
      'Drag to look around, scroll or pinch to zoom, double-click to zoom in. Click camps, refuges, obstacles and yourself. Arrow keys and + and − work too.'
    ) +
    `</div></div><div class="sfoot"><button class="go" data-x>Start climbing</button></div>`;
}
