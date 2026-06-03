'use strict';

const { contextBridge, ipcRenderer } = require('electron');
const { buildInjectionScript } = require('./chatgpt-inject');

contextBridge.exposeInMainWorld('api', {
  // builds the page-context automation script for the ChatGPT webview
  buildChatGptScript: (dataUrl, prompt) => buildInjectionScript(dataUrl, prompt),

  // capture events from main → renderer
  onCapture: (cb) => ipcRenderer.on('capture:done', (_e, payload) => cb(payload)),
  onCaptureError: (cb) => ipcRenderer.on('capture:error', (_e, msg) => cb(msg)),
  startCapture: () => ipcRenderer.invoke('capture:start'),

  // settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (partial) => ipcRenderer.invoke('settings:set', partial),
});
