/* tells the page it runs in the Windows app (and which build), for its update check */
const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('basecampDesktop', { platform: process.platform, appimage: !!process.env.APPIMAGE });
