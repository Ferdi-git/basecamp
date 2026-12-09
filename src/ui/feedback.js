/* Toasts and the save status chip. */
function toast(text, action, ms) {
  const box = $('toasts'),
    t = document.createElement('div');
  t.className = 'toast';
  const sp = document.createElement('span');
  sp.textContent = text;
  t.appendChild(sp);
  if (action) {
    const b = document.createElement('button');
    b.textContent = action.label;
    b.onclick = () => {
      close();
      action.fn();
    };
    t.appendChild(b);
  }
  const close = () => {
    if (!t.parentNode) return;
    t.classList.add('out');
    setTimeout(() => t.remove(), 260);
  };
  if (action && action.label === 'Undo') for (const o of [...box.querySelectorAll('.toast.u')]) o.remove();
  if (action && action.label === 'Undo') t.classList.add('u');
  box.appendChild(t);
  while (box.children.length > 2) box.firstChild.remove();
  setTimeout(close, ms || (action ? 7000 : 4500));
}

/* save status chip */
const SAVE_TXT = {
  loading: ['Loading', 'Loading your climb'],
  slow: ['Connecting', 'Your saved climb has not loaded yet. You can look around; changes unlock once it loads.'],
  saved: ['Saved', 'Saved to your Claude account. Private to you, the same on every device where you open Basecamp.'],
  saving: ['Saving', 'Saving to your Claude account'],
  error: ['Not saved · Retry', 'A change has not been saved yet. Click to try again.'],
  full: ['Storage full', 'Your Basecamp storage is full. Clear old chats in Settings, Data.'],
  local: [
    'This browser',
    'Saved in this browser only. Open Basecamp in Claude while signed in to keep it across devices.',
  ],
  memory: ['Not saved', 'This view cannot save. Open Basecamp in the Claude app while signed in.'],
  lost: ['Not saving', 'Changes are not being saved. Reload the page to reconnect.'],
};
function renderSave(s) {
  const b = $('save'),
    t = SAVE_TXT[s] || SAVE_TXT.loading;
  b.dataset.s = s;
  b.querySelector('span').textContent = t[0];
  b.title = t[1];
  b.setAttribute('aria-label', 'Saving status: ' + t[1]);
}
