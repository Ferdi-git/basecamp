/* Basecamp for Windows and Linux. The page and its files are inside the app (www/), served from app://basecamp/ so it runs
   offline like any program; your climb syncs with your account when online. Links to other sites open in the
   browser. The page itself checks GitHub for a newer version (web/native.js) and offers the installer. */
const { app, BrowserWindow, ipcMain, protocol, net, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

/* Linux (like the 42 school computers): recent Ubuntu blocks Chromium's sandbox for apps run from a home folder
   without admin rights; the app only shows its own files, so it runs without it there */
if (process.platform === 'linux') app.commandLine.appendSwitch('no-sandbox');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();

/* Discord status: only in builds that carry an application id (discord.json) */
const discordId = String(require('./discord.json').id || '');
if (/^\d{15,22}$/.test(discordId)) {
  const status = require('./discord.js')(discordId);
  ipcMain.on('presence', (e, a) => {
    if (win && e.sender === win.webContents) status.set(a);
  });
}

let win;
function open() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 360,
    minHeight: 560,
    backgroundColor: '#1e1425',
    title: 'Basecamp',
    icon: path.join(__dirname, 'www', 'icons', 'icon-512.png'),
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: process.platform !== 'linux', additionalArguments: /^\d{15,22}$/.test(discordId) ? ['--bc-discord'] : [] },
  });
  win.removeMenu();
  const outside = url => !url.startsWith('app://basecamp/');
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (outside(url)) {
      e.preventDefault();
      if (/^https?:/.test(url)) shell.openExternal(url);
    }
  });
  /* no camera, microphone, location or notifications: the app only asks to copy your friend code */
  win.webContents.session.setPermissionRequestHandler((wc, perm, done) => done(perm === 'clipboard-sanitized-write'));
  win.webContents.on('will-attach-webview', e => e.preventDefault());
  win.loadURL('app://basecamp/index.html');
}
app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});
app.whenReady().then(() => {
  const root = path.join(__dirname, 'www');
  protocol.handle('app', req => {
    let p = decodeURIComponent(new URL(req.url).pathname);
    if (p === '/' || p === '') p = '/index.html';
    const f = path.normalize(path.join(root, p));
    if (!f.startsWith(root + path.sep)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(f).toString());
  });
  open();
});
app.on('window-all-closed', () => app.quit());
