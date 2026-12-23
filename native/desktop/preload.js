/* tells the page it runs in the Windows app (and which build), for its update check */
const { contextBridge, ipcRenderer } = require('electron');
const api = { platform: process.platform, appimage: !!process.env.APPIMAGE };
/* the Discord status (discord.js): {details, state}, or null to remove it */
if (process.argv.includes('--bc-discord')) api.presence = a => ipcRenderer.send('presence', a);
contextBridge.exposeInMainWorld('basecampDesktop', api);
