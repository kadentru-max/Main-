'use strict';

const { app, BrowserWindow, globalShortcut, ipcMain, dialog } = require('electron');
const path = require('path');
const { captureRegion } = require('./capture');
const { selectRegion } = require('./overlay');
const settings = require('../settings');

let mainWindow = null;
let capturing = false;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 780,
    minWidth: 720,
    minHeight: 480,
    title: 'Snippet Assistant',
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true, // required for the embedded ChatGPT <webview>
    },
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerHotkey() {
  globalShortcut.unregisterAll();
  const { hotkey } = settings.load();
  const ok = globalShortcut.register(hotkey, startCapture);
  if (!ok) {
    console.error(`Failed to register global shortcut "${hotkey}".`);
  }
  return ok;
}

async function startCapture() {
  if (capturing) return;
  capturing = true;
  try {
    const result = await selectRegion();
    if (!result) return; // user cancelled

    const { selection, display } = result;
    if (selection.width < 3 || selection.height < 3) return; // accidental click

    const { dataUrl, empty } = await captureRegion(display, selection);

    if (empty && process.platform === 'darwin') {
      dialog.showMessageBox(mainWindow, {
        type: 'warning',
        title: 'Screen Recording permission needed',
        message:
          'The capture came back blank. macOS requires Screen Recording permission.',
        detail:
          'Open System Settings → Privacy & Security → Screen Recording, enable ' +
          'Snippet Assistant, then fully quit and reopen the app.',
      });
      return;
    }

    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
      mainWindow.webContents.send('capture:done', {
        dataUrl,
        prompt: settings.load().promptTemplate,
      });
    }
  } catch (err) {
    console.error('Capture failed:', err);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('capture:error', String(err && err.message ? err.message : err));
    }
  } finally {
    capturing = false;
  }
}

// ---- IPC: settings ----------------------------------------------------------
ipcMain.handle('settings:get', () => settings.load());
ipcMain.handle('settings:set', (_e, partial) => {
  const merged = settings.save(partial);
  if (Object.prototype.hasOwnProperty.call(partial, 'hotkey')) {
    registerHotkey();
  }
  return merged;
});

// Allow the renderer to trigger a capture from a button too (not just the hotkey).
ipcMain.handle('capture:start', () => startCapture());

app.whenReady().then(() => {
  createMainWindow();
  registerHotkey();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
