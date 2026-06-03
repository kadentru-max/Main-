'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('overlay', {
  onInit: (cb) => ipcRenderer.on('overlay:init', (_e, origin) => cb(origin)),
  // rect is in screen DIPs (virtual-desktop coords)
  select: (rect) => ipcRenderer.send('overlay:selected', rect),
  cancel: () => ipcRenderer.send('overlay:cancel'),
});
