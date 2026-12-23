/* On the Basecamp site only: copies the few lines the page leaves for the new tab (src/web/newtab.js) into the extension. */
let sent;
function copy() {
  const j = localStorage.getItem('basecamp:tab') || '';
  if (j === sent) return;
  sent = j;
  try {
    if (j) chrome.storage.local.set({ climb: JSON.parse(j) });
    else chrome.storage.local.remove('climb');
  } catch (e) {
    /* the extension was updated or removed while this page stayed open */
    clearInterval(timer);
  }
}
const timer = setInterval(copy, 3000);
document.addEventListener('visibilitychange', copy);
copy();
