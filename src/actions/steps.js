/* Tick, add and remove the steps of a camp. */
function toggleStep(sid, cid, j) {
  if (!canWrite()) return;
  const arr = clone(stepsFor(sid, cid) || []);
  if (!arr[j]) return;
  arr[j].d = arr[j].d ? 0 : 1;
  putSteps(sid, cid, arr);
  renderCard();
  renderRoute();
  if (arr[j].d) {
    const left = arr.filter(x => !x.d).length;
    toast(
      left
        ? `Step done, ${left} to go. Worked on it today?`
        : 'All steps done. Clear the camp once its done-when is met.',
      IS_WEB ? undefined : { label: `Log session +${SESSION_M} m`, fn: () => logSession(sid, arr[j].t) }
    );
  }
}
function addStep(sid, cid, text) {
  if (!canWrite()) return;
  text = String(text || '')
    .trim()
    .slice(0, 160);
  if (!text) return;
  const arr = clone(stepsFor(sid, cid) || []);
  arr.push({ t: text, d: 0 });
  putSteps(sid, cid, arr);
  UI.keepAdd = true;
  renderCard();
}
function delStep(sid, cid, j) {
  if (!canWrite()) return;
  const prev = clone(stepsFor(sid, cid) || []);
  if (!prev[j]) return;
  const arr = prev.slice();
  arr.splice(j, 1);
  putSteps(sid, cid, arr);
  renderCard();
  toast('Step removed.', {
    label: 'Undo',
    fn: () => {
      putSteps(sid, cid, prev);
      renderCard();
    },
  });
}
